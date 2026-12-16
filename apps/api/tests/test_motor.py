from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import crear_aplicacion
from app.schemas.models import ConfiguracionPoblacion, SolicitudEntrenamientoML, SolicitudSimulacion
from app.services.catalog import CATALOGO_INICIAL
from app.services.ml import COLUMNAS_EXCLUIDAS_COMPRA, entrenar_modelos
from app.services.population import generar_consumidores
from app.services.simulation import ejecutar_simulacion_mercado


def test_reproducibilidad_poblacion_por_semilla() -> None:
    cfg = ConfiguracionPoblacion(nombre="Prueba semilla", tamano=120, semilla=777)
    consumidores_a, resumen_a = generar_consumidores(cfg)
    consumidores_b, resumen_b = generar_consumidores(cfg)

    assert len(consumidores_a) == 120
    assert consumidores_a == consumidores_b
    assert resumen_a == resumen_b
    dnis = [c.dni for c in consumidores_a]
    assert len(set(dnis)) == 120
    for c in consumidores_a:
        assert len(c.nombre_completo.split()) >= 3
        assert len(c.dni) == 8 and c.dni.isdigit()
        assert 18 <= c.edad <= 74
        assert 35 <= c.talla <= 46
        assert c.presupuesto_calzado > 0
        assert 0.0 <= c.sensibilidad_precio <= 1.0


def test_simulacion_reproducible_y_sensible_a_descuento() -> None:
    cfg = ConfiguracionPoblacion(nombre="Base sim", tamano=180, semilla=55)
    consumidores, _ = generar_consumidores(cfg)

    from app.schemas.models import Producto

    productos = [
        Producto(id=pid, activo=True, creado_en="2026-01-01", actualizado_en="2026-01-01", **p.model_dump())
        for pid, p in CATALOGO_INICIAL[:5]
    ]

    sol_base = SolicitudSimulacion(
        nombre="Base",
        poblacion_id="pop-test",
        productos_ids=[p.id for p in productos],
        semilla=202,
    )
    ev1, res1, met1 = ejecutar_simulacion_mercado(consumidores, productos, sol_base)
    ev2, res2, met2 = ejecutar_simulacion_mercado(consumidores, productos, sol_base)

    assert ev1 == ev2
    assert res1 == res2
    assert met1 == met2
    assert met1.tamano_poblacion == 180
    assert met1.expuestos + met1.sin_exposicion == 180
    assert met1.compradores == met1.unidades_vendidas

    sol_desc = sol_base.model_copy(
        update={
            "nombre": "Descuento agresivo",
            "descuentos": {p.id: 0.35 for p in productos},
        }
    )
    _, _, met_desc = ejecutar_simulacion_mercado(consumidores, productos, sol_desc)
    assert met_desc.compradores >= met1.compradores


def test_ml_sin_fuga_de_datos_y_pipelines_reales(tmp_path: Path) -> None:
    app = crear_aplicacion(ruta_bd=tmp_path / "test_kinet.db")
    with TestClient(app) as client:
        r_demo = client.post("/api/demo/cargar")
        assert r_demo.status_code == 200
        datos_demo = r_demo.json()

        pop_id = datos_demo["poblacion_id"]
        esc_id = datos_demo["escenario_base_id"]

        r_ml = client.post(
            "/api/ml/entrenar",
            json=SolicitudEntrenamientoML(
                estudio="compra_binaria",
                poblacion_id=pop_id,
                escenario_id=esc_id,
                algoritmos=["dummy", "logistic_regression", "knn", "decision_tree"],
                semilla=42,
            ).model_dump(),
        )
        assert r_ml.status_code == 200
        body = r_ml.json()
        assert len(body["modelos"]) == 4

        for modelo in body["modelos"]:
            assert 0.0 <= modelo["accuracy"] <= 1.0
            assert 0.0 <= modelo["f1_macro"] <= 1.0
            assert modelo["tamano_entrenamiento"] + modelo["tamano_prueba"] == 260
            # Verifica ausencia de data leakage
            for col_prohibida in COLUMNAS_EXCLUIDAS_COMPRA:
                assert col_prohibida not in modelo["columnas_variables"]

        # Predicción individual usando consumidor existente
        modelo_log = next(m for m in body["modelos"] if m["algoritmo"] == "logistic_regression")
        r_pred = client.post(
            "/api/ml/predecir",
            json={"modelo_id": modelo_log["modelo_id"], "consumidor_id": "c-0001"},
        )
        assert r_pred.status_code == 200
        pred = r_pred.json()
        assert pred["clase_predicha"] in ("compra", "no_compra")
        assert abs(sum(pred["probabilidades"].values()) - 1.0) < 0.01


def test_flujo_completo_api_y_comparacion_escenarios(tmp_path: Path) -> None:
    app = crear_aplicacion(ruta_bd=tmp_path / "test_flujo.db")
    with TestClient(app) as client:
        assert client.get("/api/salud").status_code == 200

        productos = client.get("/api/productos").json()
        assert len(productos) == 10

        # Duplicar y archivar producto sin romper integridad
        dup = client.post(f"/api/productos/{productos[0]['id']}/duplicar")
        assert dup.status_code == 200
        dup_id = dup.json()["id"]
        assert client.delete(f"/api/productos/{dup_id}").status_code == 200

        # Cargar demo y comparar escenarios
        demo = client.post("/api/demo/cargar").json()
        comp = client.get(
            "/api/escenarios/comparar",
            params={
                "escenario_a_id": demo["escenario_base_id"],
                "escenario_b_id": demo["escenario_experimento_id"],
            },
        )
        assert comp.status_code == 200
        comp_data = comp.json()
        assert comp_data["misma_poblacion"] is True
        assert comp_data["es_exploratoria"] is False
        assert comp_data["parametros_modificados"] == ["descuentos"]

        # Dataset y exportación CSV
        ds = client.get(
            "/api/datasets/decisiones",
            params={"poblacion_id": demo["poblacion_id"], "escenario_id": demo["escenario_base_id"]},
        )
        assert ds.status_code == 200
        assert ds.json()["metadatos"]["total_filas"] == 260

        csv_resp = client.get(
            "/api/datasets/consumidores/exportar",
            params={"formato": "csv", "poblacion_id": demo["poblacion_id"]},
        )
        assert csv_resp.status_code == 200
        assert "consumidor_id,nombre_completo,dni,edad,genero" in csv_resp.text


def test_rendimiento_escala_260_1000_5000() -> None:
    import time
    from app.schemas.models import Producto

    productos = [
        Producto(id=pid, activo=True, creado_en="2026-01-01", actualizado_en="2026-01-01", **p.model_dump())
        for pid, p in CATALOGO_INICIAL[:6]
    ]
    for tamano in (260, 1000, 5000):
        t0 = time.perf_counter()
        consumidores, resumen = generar_consumidores(
            ConfiguracionPoblacion(nombre=f"Escala {tamano}", tamano=tamano, semilla=99)
        )
        assert len(consumidores) == tamano
        assert resumen.tamano == tamano
        sol = SolicitudSimulacion(
            nombre=f"Sim {tamano}",
            poblacion_id=f"pop-{tamano}",
            productos_ids=[p.id for p in productos],
            semilla=99,
        )
        _, resultados, metricas = ejecutar_simulacion_mercado(consumidores, productos, sol)
        elapsed = time.perf_counter() - t0
        assert len(resultados) == tamano
        assert metricas.tamano_poblacion == tamano
        assert elapsed < 5.0


def test_edicion_consumidor_y_preservacion_historica(tmp_path: Path) -> None:
    app = crear_aplicacion(ruta_bd=tmp_path / "test_edit.db")
    with TestClient(app) as client:
        # 1) Población sin escenarios: edita en sitio
        pob = client.post(
            "/api/poblaciones",
            json=ConfiguracionPoblacion(nombre="Sin escenarios", tamano=20, semilla=11).model_dump(),
        ).json()
        c0 = pob["consumidores"][0]
        r_edit = client.patch(
            f"/api/poblaciones/{pob['id']}/consumidores/{c0['id']}",
            json={
                "edad": 45,
                "genero": c0["genero"],
                "presupuesto_calzado": 650.0,
                "estilo_principal": "outdoor",
                "preferencias_estilo": ["outdoor", "botas"],
                "sensibilidad_precio": 0.35,
                "importancia_comodidad": 0.85,
                "importancia_durabilidad": 0.90,
                "importancia_diseno": 0.60,
                "importancia_marca": 0.50,
                "canal_preferido": "omnicanal",
            },
        )
        assert r_edit.status_code == 200
        body = r_edit.json()
        assert body["revision_creada"] is False
        assert body["poblacion"]["id"] == pob["id"]
        assert body["poblacion"]["consumidores"][0]["edad"] == 45
        assert body["poblacion"]["consumidores"][0]["estilo_principal"] == "outdoor"

        # 2) Población usada en demo (con escenarios): crea revisión sin alterar la original
        demo = client.post("/api/demo/cargar").json()
        pob_demo = client.get(f"/api/poblaciones/{demo['poblacion_id']}").json()
        orig_age = pob_demo["consumidores"][0]["edad"]
        new_age = 52 if orig_age != 52 else 39

        r_rev = client.patch(
            f"/api/poblaciones/{demo['poblacion_id']}/consumidores/{pob_demo['consumidores'][0]['id']}",
            json={
                "edad": new_age,
                "genero": pob_demo["consumidores"][0]["genero"],
                "presupuesto_calzado": 520.0,
                "estilo_principal": "running",
                "preferencias_estilo": ["running", "deportivo"],
                "sensibilidad_precio": 0.40,
                "importancia_comodidad": 0.88,
                "importancia_durabilidad": 0.72,
                "importancia_diseno": 0.75,
                "importancia_marca": 0.45,
                "canal_preferido": "comercio_electronico",
            },
        )
        assert r_rev.status_code == 200
        rev_body = r_rev.json()
        assert rev_body["revision_creada"] is True
        assert rev_body["poblacion"]["id"] != demo["poblacion_id"]
        assert rev_body["poblacion"]["consumidores"][0]["edad"] == new_age

        # La población histórica original sigue intacta
        pob_orig_after = client.get(f"/api/poblaciones/{demo['poblacion_id']}").json()
        assert pob_orig_after["consumidores"][0]["edad"] == orig_age

        # Eliminar un escenario y verificar 404 posterior
        r_del = client.delete(f"/api/escenarios/{demo['escenario_experimento_id']}")
        assert r_del.status_code == 200
        assert r_del.json()["eliminado"] is True
        assert client.get(f"/api/escenarios/{demo['escenario_experimento_id']}").status_code == 404


def test_equivalencia_metricas_manuales_con_sklearn() -> None:
    from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score

    from app.services.ml.metricas import evaluar_predicciones

    etiquetas = ["casual", "formal", "running"]
    y_real = ["casual", "casual", "formal", "running", "running", "running", "formal", "casual"]
    y_pred = ["casual", "running", "formal", "running", "casual", "running", "formal", "casual"]

    resumen = evaluar_predicciones(y_real=y_real, y_pred=y_pred, etiquetas=etiquetas)

    assert resumen.matriz_confusion == confusion_matrix(y_real, y_pred, labels=etiquetas).tolist()
    assert resumen.accuracy == round(float(accuracy_score(y_real, y_pred)), 4)
    assert resumen.precision_ponderada == round(
        float(precision_score(y_real, y_pred, average="weighted", zero_division=0)), 4
    )
    assert resumen.recall_ponderado == round(
        float(recall_score(y_real, y_pred, average="weighted", zero_division=0)), 4
    )
    assert resumen.f1_ponderado == round(
        float(f1_score(y_real, y_pred, average="weighted", zero_division=0)), 4
    )
    assert resumen.f1_macro == round(
        float(f1_score(y_real, y_pred, average="macro", zero_division=0)), 4
    )



