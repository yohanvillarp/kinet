from __future__ import annotations

import io
import time
import uuid
from collections import Counter
from datetime import datetime, timezone
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_fscore_support,
    precision_score,
    recall_score,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedKFold, cross_val_score, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

from app.schemas.models import (
    AlgoritmoML,
    DetalleEscenario,
    DetallePoblacion,
    EstudioML,
    MetricasModeloML,
    MetricasPorClaseML,
    RegistroPruebaML,
    SolicitudEntrenamientoML,
)

ETIQUETAS_ALGORITMOS: dict[AlgoritmoML, str] = {
    "dummy": "Línea base (DummyClassifier)",
    "logistic_regression": "Regresión logística",
    "knn": "K-Vecinos más cercanos (KNN)",
    "decision_tree": "Árbol de decisión",
}

VARIABLES_NUMERICAS_PRE_DECISION = [
    "edad",
    "ingreso_mensual",
    "presupuesto_calzado",
    "talla",
    "sensibilidad_precio",
    "importancia_comodidad",
    "importancia_durabilidad",
    "importancia_diseno",
    "importancia_marca",
]

VARIABLES_CATEGORICAS_COMPRA = [
    "genero",
    "estilo_vida",
    "frecuencia_compra",
    "canal_preferido",
    "estilo_principal",
    "expuesto_publicidad",
]

VARIABLES_CATEGORICAS_CATEGORIA = [
    "genero",
    "estilo_vida",
    "frecuencia_compra",
    "canal_preferido",
]

COLUMNAS_EXCLUIDAS_COMPRA = [
    "consumidor_id",
    "nombre_completo",
    "dni",
    "estado_final",
    "compro",
    "producto_id",
    "categoria_producto",
    "precio_efectivo",
    "costo_unitario",
    "margen",
    "puntaje_afinidad",
    "probabilidad_compra",
]

COLUMNAS_EXCLUIDAS_CATEGORIA = [
    "consumidor_id",
    "nombre_completo",
    "dni",
    "estilo_principal",
    "preferencias_estilo",
    "estado_final",
    "compro",
    "producto_id",
    "categoria_producto",
    "puntaje_afinidad",
    "probabilidad_compra",
]

ADVERTENCIA_VALIDEZ_ML = (
    "Los modelos entrenados aprenden patrones del mercado sintético generado por Kinet. "
    "Sus métricas no demuestran validez predictiva en mercados reales."
)


def _preparar_tabla_entrenamiento(
    estudio: EstudioML,
    poblacion: DetallePoblacion,
    escenario: DetalleEscenario | None,
) -> tuple[pd.DataFrame, pd.Series, pd.Series, list[str], list[str], list[str]]:
    if estudio == "compra_binaria":
        if escenario is None:
            raise ValueError("El Estudio A (decisión de compra) requiere un escenario simulado.")
        mapa_c = {c.id: c for c in poblacion.consumidores}
        registros: list[dict[str, Any]] = []
        for res in escenario.resultados:
            c = mapa_c.get(res.consumidor_id)
            if not c:
                continue
            registros.append({
                "consumidor_id": c.id,
                "edad": c.edad,
                "genero": c.genero,
                "ingreso_mensual": c.ingreso_mensual,
                "presupuesto_calzado": c.presupuesto_calzado,
                "talla": c.talla,
                "estilo_principal": c.estilo_principal,
                "estilo_vida": c.estilo_vida,
                "frecuencia_compra": c.frecuencia_compra,
                "sensibilidad_precio": c.sensibilidad_precio,
                "importancia_comodidad": c.importancia_comodidad,
                "importancia_durabilidad": c.importancia_durabilidad,
                "importancia_diseno": c.importancia_diseno,
                "importancia_marca": c.importancia_marca,
                "canal_preferido": c.canal_preferido,
                "expuesto_publicidad": "si" if res.expuesto_publicidad else "no",
                "objetivo": "compra" if res.compro else "no_compra",
            })
        df = pd.DataFrame(registros)
        cols_num = list(VARIABLES_NUMERICAS_PRE_DECISION)
        cols_cat = list(VARIABLES_CATEGORICAS_COMPRA)
        excluidas = list(COLUMNAS_EXCLUIDAS_COMPRA)
    else:
        registros = []
        for c in poblacion.consumidores:
            registros.append({
                "consumidor_id": c.id,
                "edad": c.edad,
                "genero": c.genero,
                "ingreso_mensual": c.ingreso_mensual,
                "presupuesto_calzado": c.presupuesto_calzado,
                "talla": c.talla,
                "estilo_vida": c.estilo_vida,
                "frecuencia_compra": c.frecuencia_compra,
                "sensibilidad_precio": c.sensibilidad_precio,
                "importancia_comodidad": c.importancia_comodidad,
                "importancia_durabilidad": c.importancia_durabilidad,
                "importancia_diseno": c.importancia_diseno,
                "importancia_marca": c.importancia_marca,
                "canal_preferido": c.canal_preferido,
                "objetivo": c.estilo_principal,
            })
        df = pd.DataFrame(registros)
        cols_num = list(VARIABLES_NUMERICAS_PRE_DECISION)
        cols_cat = list(VARIABLES_CATEGORICAS_CATEGORIA)
        excluidas = list(COLUMNAS_EXCLUIDAS_CATEGORIA)

    if len(df) < 20:
        raise ValueError("Se requieren al menos 20 registros para entrenar y evaluar modelos.")

    columnas_variables = cols_num + cols_cat
    X = df[columnas_variables].copy()
    y = df["objetivo"].astype(str).copy()
    grupos = df["consumidor_id"].astype(str).copy()
    return X, y, grupos, cols_num, cols_cat, excluidas


def _construir_pipeline(
    algoritmo: AlgoritmoML,
    cols_num: list[str],
    cols_cat: list[str],
    solicitud: SolicitudEntrenamientoML,
    filas_entrenamiento: int,
) -> Pipeline:
    requiere_escalado = algoritmo in ("logistic_regression", "knn")

    pasos_num: list[tuple[str, Any]] = [("imputador", SimpleImputer(strategy="median"))]
    if requiere_escalado:
        pasos_num.append(("escalador", StandardScaler()))

    pasos_cat: list[tuple[str, Any]] = [
        ("imputador", SimpleImputer(strategy="most_frequent")),
        ("codificador", OneHotEncoder(handle_unknown="ignore")),
    ]

    preprocesador = ColumnTransformer(
        transformers=[
            ("num", Pipeline(pasos_num), cols_num),
            ("cat", Pipeline(pasos_cat), cols_cat),
        ],
        remainder="drop",
    )

    if algoritmo == "dummy":
        estimador: Any = DummyClassifier(strategy="most_frequent")
    elif algoritmo == "logistic_regression":
        estimador = LogisticRegression(
            alpha=1.0 / solicitud.logistica_c,
            max_iter=1000,
            random_state=solicitud.semilla,
        )
    elif algoritmo == "knn":
        k_seguro = max(1, min(solicitud.knn_vecinos, max(1, filas_entrenamiento - 1)))
        estimador = KNeighborsClassifier(n_neighbors=k_seguro)
    elif algoritmo == "decision_tree":
        estimador = DecisionTreeClassifier(
            max_depth=solicitud.arbol_profundidad_maxima,
            min_samples_leaf=2,
            random_state=solicitud.semilla,
        )
    else:
        raise ValueError(f"Algoritmo no soportado: {algoritmo}")

    return Pipeline([("preprocesador", preprocesador), ("clasificador", estimador)])


def entrenar_modelos(
    solicitud: SolicitudEntrenamientoML,
    poblacion: DetallePoblacion,
    escenario: DetalleEscenario | None,
) -> list[tuple[MetricasModeloML, bytes]]:
    X, y, grupos, cols_num, cols_cat, excluidas = _preparar_tabla_entrenamiento(
        estudio=solicitud.estudio,
        poblacion=poblacion,
        escenario=escenario,
    )

    conteo_clases = Counter(y.tolist())
    if len(conteo_clases) < 2:
        raise ValueError(
            "La variable objetivo contiene una sola clase en este escenario. "
            "Ajusta el escenario o genera una población más diversa para entrenar."
        )

    advertencias_base: list[str] = []
    min_clase = min(conteo_clases.values())
    max_clase = max(conteo_clases.values())

    if len(X) < 80:
        advertencias_base.append(
            f"Conjunto de datos pequeño (n={len(X)}): las métricas de prueba pueden presentar alta variabilidad."
        )
    if min_clase < 5:
        advertencias_base.append(
            f"Existen clases con muy pocos ejemplos (mínimo={min_clase}); la evaluación por clase puede ser inestable."
        )
    if max_clase / max(min_clase, 1) >= 3.0:
        advertencias_base.append(
            "Clases desbalanceadas: prioriza F1 macro y la matriz de confusión sobre la exactitud (accuracy)."
        )

    hay_grupos_duplicados = grupos.nunique() < len(grupos)
    if hay_grupos_duplicados:
        divisor = GroupShuffleSplit(
            n_splits=1,
            test_size=solicitud.proporcion_prueba,
            random_state=solicitud.semilla,
        )
        idx_train, idx_test = next(divisor.split(X, y, grupos))
        X_train, X_test = X.iloc[idx_train], X.iloc[idx_test]
        y_train, y_test = y.iloc[idx_train], y.iloc[idx_test]
        grupos_train, grupos_test = grupos.iloc[idx_train], grupos.iloc[idx_test]
    else:
        puede_estratificar = min_clase >= 2
        if not puede_estratificar:
            advertencias_base.append(
                "No fue posible estratificar la partición entrenamiento/prueba por existir una clase con menos de 2 registros."
            )
        X_train, X_test, y_train, y_test, grupos_train, grupos_test = train_test_split(
            X,
            y,
            grupos,
            test_size=solicitud.proporcion_prueba,
            random_state=solicitud.semilla,
            stratify=y if puede_estratificar else None,
        )

    ids_entrenamiento = [str(g) for g in grupos_train.tolist()]
    ids_prueba = [str(g) for g in grupos_test.tolist()]

    etiquetas = sorted(conteo_clases.keys())
    resultados: list[tuple[MetricasModeloML, bytes]] = []
    ahora_iso = datetime.now(timezone.utc).isoformat()

    for alg in solicitud.algoritmos:
        advertencias_alg = list(advertencias_base)
        pipeline = _construir_pipeline(alg, cols_num, cols_cat, solicitud, len(X_train))

        if alg == "knn" and solicitud.knn_vecinos >= len(X_train):
            advertencias_alg.append(
                f"k={solicitud.knn_vecinos} superaba el conjunto de entrenamiento; se ajustó automáticamente."
            )

        t0 = time.perf_counter()
        pipeline.fit(X_train, y_train)
        tiempo_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        y_pred = pipeline.predict(X_test)
        acc = round(float(accuracy_score(y_test, y_pred)), 4)
        prec = round(float(precision_score(y_test, y_pred, average="weighted", zero_division=0)), 4)
        rec = round(float(recall_score(y_test, y_pred, average="weighted", zero_division=0)), 4)
        f1_w = round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4)
        f1_m = round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4)
        matriz_conf = confusion_matrix(y_test, y_pred, labels=etiquetas).tolist()

        prec_cls, rec_cls, f1_cls, sup_cls = precision_recall_fscore_support(
            y_test,
            y_pred,
            labels=etiquetas,
            zero_division=0,
        )
        metricas_por_clase = {
            etiqueta: MetricasPorClaseML(
                precision=round(float(prec_cls[i]), 4),
                recall=round(float(rec_cls[i]), 4),
                f1=round(float(f1_cls[i]), 4),
                soporte=int(sup_cls[i]),
            )
            for i, etiqueta in enumerate(etiquetas)
        }
        registros_prueba = [
            RegistroPruebaML(
                consumidor_id=cid,
                real=str(y_real),
                predicho=str(y_p),
            )
            for cid, y_real, y_p in zip(ids_prueba, y_test.tolist(), y_pred.tolist())
        ]

        if acc >= 0.99 and alg != "dummy":
            advertencias_alg.append(
                "Resultado sospechosamente cercano a perfecto (accuracy ≥ 99%): revisa la complejidad del escenario."
            )

        cv_media: float | None = None
        cv_desv: float | None = None
        if solicitud.usar_validacion_cruzada and not hay_grupos_duplicados:
            min_clase_train = min(Counter(y_train.tolist()).values())
            n_pliegues = min(5, min_clase_train)
            if n_pliegues >= 3:
                pipe_cv = _construir_pipeline(
                    alg,
                    cols_num,
                    cols_cat,
                    solicitud,
                    int(len(X_train) * (n_pliegues - 1) / n_pliegues),
                )
                skf = StratifiedKFold(n_splits=n_pliegues, shuffle=True, random_state=solicitud.semilla)
                puntajes_cv = cross_val_score(pipe_cv, X_train, y_train, cv=skf, scoring="f1_macro")
                cv_media = round(float(np.mean(puntajes_cv)), 4)
                cv_desv = round(float(np.std(puntajes_cv)), 4)

        buf = io.BytesIO()
        joblib.dump(
            {
                "pipeline": pipeline,
                "columnas_variables": cols_num + cols_cat,
                "etiquetas": etiquetas,
                "estudio": solicitud.estudio,
                "algoritmo": alg,
            },
            buf,
        )
        modelo_binario = buf.getvalue()

        modelo_id = f"ml-{uuid.uuid4().hex[:8]}"
        metricas = MetricasModeloML(
            modelo_id=modelo_id,
            estudio=solicitud.estudio,
            algoritmo=alg,
            etiqueta_algoritmo=ETIQUETAS_ALGORITMOS[alg],
            accuracy=acc,
            precision_ponderada=prec,
            recall_ponderado=rec,
            f1_ponderado=f1_w,
            f1_macro=f1_m,
            matriz_confusion=matriz_conf,
            etiquetas=etiquetas,
            distribucion_clases=dict(conteo_clases),
            tamano_entrenamiento=len(X_train),
            tamano_prueba=len(X_test),
            tiempo_entrenamiento_ms=tiempo_ms,
            cv_f1_macro_media=cv_media,
            cv_f1_macro_desviacion=cv_desv,
            metricas_por_clase=metricas_por_clase,
            registros_prueba=registros_prueba,
            ids_entrenamiento=ids_entrenamiento,
            ids_prueba=ids_prueba,
            advertencias=advertencias_alg,
            columnas_variables=cols_num + cols_cat,
            columnas_excluidas=excluidas,
            creado_en=ahora_iso,
        )
        resultados.append((metricas, modelo_binario))

    return resultados


def predecir_individual(
    modelo_binario: bytes,
    valores_variables: dict[str, Any],
) -> tuple[str, dict[str, float], dict[str, Any]]:
    paquete = joblib.load(io.BytesIO(modelo_binario))
    pipeline: Pipeline = paquete["pipeline"]
    columnas_variables: list[str] = paquete["columnas_variables"]

    fila = {col: valores_variables.get(col) for col in columnas_variables}
    X_unico = pd.DataFrame([fila])
    clase_predicha = str(pipeline.predict(X_unico)[0])

    probabilidades: dict[str, float] = {}
    if hasattr(pipeline, "predict_proba"):
        probs_brutas = pipeline.predict_proba(X_unico)[0]
        clases = [str(c) for c in pipeline.classes_]
        probabilidades = {cls: round(float(p), 4) for cls, p in zip(clases, probs_brutas)}

    return clase_predicha, probabilidades, fila
