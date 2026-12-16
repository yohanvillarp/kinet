from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import PlainTextResponse

from app.core.config import SIMULATION_MODEL_VERSION
from app.repositories.sqlite_repo import RepositorioSQLite
from app.schemas.models import (
    ActualizacionConsumidor,
    ComparacionEscenarios,
    ConfiguracionPoblacion,
    DetalleEscenario,
    DetallePoblacion,
    ElementoEscenario,
    ElementoPoblacion,
    EntradaProducto,
    Producto,
    RespuestaDataset,
    RespuestaEdicionConsumidor,
    RespuestaEntrenamientoML,
    RespuestaPrediccionML,
    SolicitudEntrenamientoML,
    SolicitudPrediccionML,
    SolicitudSimulacion,
    TipoDataset,
)
from app.services.datasets import construir_dataset, exportar_dataset_csv
from app.services.experiments import comparar_escenarios
from app.services.ml import (
    ADVERTENCIA_VALIDEZ_ML,
    ETIQUETAS_ALGORITMOS,
    entrenar_modelos,
    predecir_individual,
)
from app.services.population import PRESETS_POBLACION, calcular_resumen_poblacion, generar_consumidores
from app.services.simulation import ejecutar_simulacion_mercado


def crear_router(repositorio: RepositorioSQLite) -> APIRouter:
    router = APIRouter(prefix="/api")

    @router.get("/salud")
    def verificar_salud() -> dict[str, Any]:
        return {
            "estado": "ok",
            "version_modelo": SIMULATION_MODEL_VERSION,
        }

    @router.post("/demo/cargar")
    def cargar_escenario_demostracion() -> dict[str, Any]:
        """Genera un flujo reproducible de demostración (población + escenario base + escenario con descuento)."""
        config_demo = ConfiguracionPoblacion.model_validate(PRESETS_POBLACION["general"])
        consumidores, resumen = generar_consumidores(config_demo)
        poblacion = repositorio.guardar_poblacion(config_demo, consumidores, resumen)

        productos = repositorio.listar_productos()
        productos_activos = productos[:6]
        productos_ids = [p.id for p in productos_activos]

        sol_base = SolicitudSimulacion(
            nombre="Escenario base (demo reproducible)",
            poblacion_id=poblacion.id,
            productos_ids=productos_ids,
            semilla=101,
            alcance_publicidad=0.45,
            influencia_publicidad=0.25,
            tipo_experimento="base",
        )
        ev_base, res_base, met_base = ejecutar_simulacion_mercado(poblacion.consumidores, productos_activos, sol_base)
        esc_base = repositorio.guardar_escenario(sol_base, ev_base, res_base, met_base)

        prod_desc = productos_activos[0]
        sol_desc = SolicitudSimulacion(
            nombre=f"Descuento 20% en {prod_desc.nombre}",
            poblacion_id=poblacion.id,
            productos_ids=productos_ids,
            semilla=101,
            descuentos={prod_desc.id: 0.20},
            alcance_publicidad=0.45,
            influencia_publicidad=0.25,
            tipo_experimento="precio",
            escenario_padre_id=esc_base.id,
        )
        ev_desc, res_desc, met_desc = ejecutar_simulacion_mercado(poblacion.consumidores, productos_activos, sol_desc)
        esc_desc = repositorio.guardar_escenario(sol_desc, ev_desc, res_desc, met_desc)

        return {
            "poblacion_id": poblacion.id,
            "escenario_base_id": esc_base.id,
            "escenario_experimento_id": esc_desc.id,
            "mensaje": "Escenario de demostración generado de forma reproducible con semilla 42 y 101.",
        }

    # --- Poblaciones ---
    @router.get("/poblaciones/presets")
    def obtener_presets_poblacion() -> dict[str, Any]:
        return PRESETS_POBLACION

    @router.get("/poblaciones", response_model=list[ElementoPoblacion])
    def listar_poblaciones() -> list[ElementoPoblacion]:
        return repositorio.listar_poblaciones()

    @router.post("/poblaciones", response_model=DetallePoblacion)
    def crear_poblacion(config: ConfiguracionPoblacion) -> DetallePoblacion:
        consumidores, resumen = generar_consumidores(config)
        return repositorio.guardar_poblacion(config, consumidores, resumen)

    @router.get("/poblaciones/{poblacion_id}", response_model=DetallePoblacion)
    def obtener_poblacion(poblacion_id: str) -> DetallePoblacion:
        poblacion = repositorio.obtener_poblacion(poblacion_id)
        if not poblacion:
            raise HTTPException(status_code=404, detail="No se encontró la población solicitada.")
        return poblacion

    @router.delete("/poblaciones/{poblacion_id}")
    def eliminar_poblacion(poblacion_id: str) -> dict[str, Any]:
        eliminada = repositorio.eliminar_poblacion(poblacion_id)
        if not eliminada:
            raise HTTPException(status_code=404, detail="No se encontró la población a eliminar.")
        return {"eliminada": True, "id": poblacion_id}

    @router.patch(
        "/poblaciones/{poblacion_id}/consumidores/{consumidor_id}",
        response_model=RespuestaEdicionConsumidor,
    )
    def editar_consumidor(
        poblacion_id: str,
        consumidor_id: str,
        cambios: ActualizacionConsumidor,
    ) -> RespuestaEdicionConsumidor:
        poblacion = repositorio.obtener_poblacion(poblacion_id)
        if not poblacion:
            raise HTTPException(status_code=404, detail="No se encontró la población solicitada.")

        indice = next((i for i, c in enumerate(poblacion.consumidores) if c.id == consumidor_id), None)
        if indice is None:
            raise HTTPException(status_code=404, detail="No se encontró el consumidor indicado.")

        preferencias = list(dict.fromkeys([cambios.estilo_principal, *cambios.preferencias_estilo]))[:3]
        actualizado = poblacion.consumidores[indice].model_copy(
            update={
                "edad": cambios.edad,
                "genero": cambios.genero,
                "presupuesto_calzado": round(cambios.presupuesto_calzado, 2),
                "estilo_principal": cambios.estilo_principal,
                "preferencias_estilo": preferencias,
                "sensibilidad_precio": round(cambios.sensibilidad_precio, 3),
                "importancia_comodidad": round(cambios.importancia_comodidad, 3),
                "importancia_durabilidad": round(cambios.importancia_durabilidad, 3),
                "importancia_diseno": round(cambios.importancia_diseno, 3),
                "importancia_marca": round(cambios.importancia_marca, 3),
                "canal_preferido": cambios.canal_preferido,
            }
        )
        nuevos_consumidores = list(poblacion.consumidores)
        nuevos_consumidores[indice] = actualizado
        nuevo_resumen = calcular_resumen_poblacion(nuevos_consumidores, poblacion.semilla)

        if repositorio.poblacion_tiene_escenarios(poblacion_id):
            nombre_rev = (
                poblacion.nombre
                if "(rev.)" in poblacion.nombre
                else f"{poblacion.nombre} (rev.)"
            )
            nueva_config = poblacion.configuracion.model_copy(update={"nombre": nombre_rev, "preset": "personalizado"})
            nueva_pob = repositorio.guardar_poblacion(nueva_config, nuevos_consumidores, nuevo_resumen)
            return RespuestaEdicionConsumidor(
                poblacion=nueva_pob,
                revision_creada=True,
                mensaje="Se creó una nueva revisión de la población para preservar los experimentos históricos existentes.",
            )

        guardada = repositorio.actualizar_consumidores_poblacion(poblacion_id, nuevos_consumidores, nuevo_resumen)
        if not guardada:
            raise HTTPException(status_code=500, detail="No se pudo actualizar la población.")
        return RespuestaEdicionConsumidor(
            poblacion=guardada,
            revision_creada=False,
            mensaje="Atributos del consumidor actualizados.",
        )

    # --- Productos ---
    @router.get("/productos", response_model=list[Producto])
    def listar_productos(incluir_inactivos: bool = False) -> list[Producto]:
        return repositorio.listar_productos(incluir_inactivos=incluir_inactivos)

    @router.post("/productos", response_model=Producto)
    def crear_producto(entrada: EntradaProducto) -> Producto:
        if entrada.costo_unitario >= entrada.precio:
            raise HTTPException(
                status_code=422,
                detail="El costo unitario debe ser menor al precio de venta para mantener coherencia comercial.",
            )
        return repositorio.crear_producto(entrada)

    @router.put("/productos/{producto_id}", response_model=Producto)
    def actualizar_producto(producto_id: str, entrada: EntradaProducto) -> Producto:
        if entrada.costo_unitario >= entrada.precio:
            raise HTTPException(
                status_code=422,
                detail="El costo unitario debe ser menor al precio de venta.",
            )
        actualizado = repositorio.actualizar_producto(producto_id, entrada)
        if not actualizado:
            raise HTTPException(status_code=404, detail="No se encontró el producto solicitado.")
        return actualizado

    @router.post("/productos/{producto_id}/duplicar", response_model=Producto)
    def duplicar_producto(producto_id: str) -> Producto:
        copia = repositorio.duplicar_producto(producto_id)
        if not copia:
            raise HTTPException(status_code=404, detail="No se encontró el producto a duplicar.")
        return copia

    @router.delete("/productos/{producto_id}")
    def eliminar_producto(producto_id: str) -> dict[str, Any]:
        desactivado = repositorio.desactivar_producto(producto_id)
        if not desactivado:
            raise HTTPException(status_code=404, detail="No se encontró el producto a archivar.")
        return {"archivado": True, "id": producto_id}

    # --- Simulaciones y Escenarios ---
    @router.get("/escenarios", response_model=list[ElementoEscenario])
    def listar_escenarios(poblacion_id: str | None = None) -> list[ElementoEscenario]:
        return repositorio.listar_escenarios(poblacion_id=poblacion_id)

    @router.post("/escenarios", response_model=DetalleEscenario)
    def ejecutar_y_guardar_escenario(solicitud: SolicitudSimulacion) -> DetalleEscenario:
        poblacion = repositorio.obtener_poblacion(solicitud.poblacion_id)
        if not poblacion:
            raise HTTPException(status_code=404, detail="La población seleccionada no existe.")

        todos_productos = {p.id: p for p in repositorio.listar_productos(incluir_inactivos=True)}
        productos_seleccionados = [todos_productos[pid] for pid in solicitud.productos_ids if pid in todos_productos]
        if not productos_seleccionados:
            raise HTTPException(status_code=422, detail="Debes seleccionar al menos un producto válido.")

        eventos, resultados, metricas = ejecutar_simulacion_mercado(
            consumidores=poblacion.consumidores,
            productos=productos_seleccionados,
            solicitud=solicitud,
        )
        return repositorio.guardar_escenario(solicitud, eventos, resultados, metricas)

    @router.get("/escenarios/comparar", response_model=ComparacionEscenarios)
    def comparar_dos_escenarios(
        escenario_a_id: str = Query(...),
        escenario_b_id: str = Query(...),
    ) -> ComparacionEscenarios:
        esc_a = repositorio.obtener_escenario(escenario_a_id)
        esc_b = repositorio.obtener_escenario(escenario_b_id)
        if not esc_a or not esc_b:
            raise HTTPException(status_code=404, detail="Uno o ambos escenarios solicitados no existen.")
        return comparar_escenarios(esc_a, esc_b)

    @router.get("/escenarios/{escenario_id}", response_model=DetalleEscenario)
    def obtener_escenario(escenario_id: str) -> DetalleEscenario:
        escenario = repositorio.obtener_escenario(escenario_id)
        if not escenario:
            raise HTTPException(status_code=404, detail="No se encontró el escenario solicitado.")
        return escenario

    @router.delete("/escenarios/{escenario_id}")
    def eliminar_escenario(escenario_id: str) -> dict[str, Any]:
        eliminado = repositorio.eliminar_escenario(escenario_id)
        if not eliminado:
            raise HTTPException(status_code=404, detail="No se encontró el escenario a eliminar.")
        return {"eliminado": True, "id": escenario_id}

    # --- Datasets y Exportación ---
    @router.get("/datasets/{tipo_dataset}", response_model=RespuestaDataset)
    def obtener_dataset(
        tipo_dataset: TipoDataset,
        poblacion_id: str | None = None,
        escenario_id: str | None = None,
    ) -> RespuestaDataset:
        poblacion = repositorio.obtener_poblacion(poblacion_id) if poblacion_id else None
        escenario = repositorio.obtener_escenario(escenario_id) if escenario_id else None
        if escenario and not poblacion:
            poblacion = repositorio.obtener_poblacion(escenario.poblacion_id)
        productos = repositorio.listar_productos(incluir_inactivos=False)
        todos_escenarios = repositorio.listar_escenarios(poblacion_id=poblacion.id if poblacion else None)
        return construir_dataset(tipo_dataset, poblacion, productos, escenario, todos_escenarios)

    @router.get("/datasets/{tipo_dataset}/exportar")
    def exportar_dataset(
        tipo_dataset: TipoDataset,
        formato: str = Query(default="csv", pattern="^(csv|json)$"),
        poblacion_id: str | None = None,
        escenario_id: str | None = None,
    ) -> Any:
        dataset = obtener_dataset(tipo_dataset, poblacion_id=poblacion_id, escenario_id=escenario_id)
        if formato == "csv":
            contenido_csv = exportar_dataset_csv(dataset)
            return PlainTextResponse(
                content=contenido_csv,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": f'attachment; filename="kinet_{tipo_dataset}.csv"'},
            )
        return dataset.model_dump()

    # --- Machine Learning ---
    def _resolver_entrada_prediccion(
        solicitud: SolicitudPrediccionML,
        registro_modelo: dict[str, Any],
    ) -> dict[str, Any]:
        """Recibe solicitud de inferencia y registro del modelo; devuelve el dict de variables de entrada.

        Prioriza consumidor_id (inyectando expuesto_publicidad si aplica) sobre perfil manual.
        """
        # Rama 1: inferencia sobre un consumidor existente en la población del modelo.
        if solicitud.consumidor_id:
            poblacion = repositorio.obtener_poblacion(registro_modelo["poblacion_id"])
            if not poblacion:
                raise HTTPException(status_code=404, detail="No se encontró la población asociada al modelo.")
            consumidor = next((c for c in poblacion.consumidores if c.id == solicitud.consumidor_id), None)
            if not consumidor:
                raise HTTPException(status_code=404, detail="No se encontró el consumidor en la población.")

            valores = consumidor.model_dump()
            if registro_modelo["escenario_id"]:
                escenario = repositorio.obtener_escenario(registro_modelo["escenario_id"])
                if escenario:
                    res = next((o for o in escenario.resultados if o.consumidor_id == consumidor.id), None)
                    valores["expuesto_publicidad"] = "si" if (res and res.expuesto_publicidad) else "no"
            return valores

        # Rama 2: inferencia sobre un perfil manual proporcionado por el usuario.
        if solicitud.perfil:
            return dict(solicitud.perfil)

        raise HTTPException(
            status_code=422,
            detail="Debes proporcionar un consumidor_id existente o un perfil manual.",
        )

    @router.get("/ml/modelos")
    def listar_modelos_entrenados() -> list[dict[str, Any]]:
        """Devuelve el historial de ejecuciones ML persistidas (sin el binario del modelo)."""
        return repositorio.listar_ejecuciones_ml()

    @router.post("/ml/entrenar", response_model=RespuestaEntrenamientoML)
    def entrenar_modelos_ml(solicitud: SolicitudEntrenamientoML) -> RespuestaEntrenamientoML:
        """Valida población/escenario, entrena los algoritmos solicitados y persiste métricas y binarios."""
        # Paso 1: cargar población y escenario requerido por el estudio.
        poblacion = repositorio.obtener_poblacion(solicitud.poblacion_id)
        if not poblacion:
            raise HTTPException(status_code=404, detail="No se encontró la población seleccionada.")

        escenario = repositorio.obtener_escenario(solicitud.escenario_id) if solicitud.escenario_id else None
        if solicitud.estudio == "compra_binaria" and not escenario:
            raise HTTPException(
                status_code=422,
                detail="El estudio de decisión de compra requiere seleccionar un escenario simulado.",
            )

        # Paso 2: ejecutar entrenamiento y evaluación comparativa.
        try:
            entrenados = entrenar_modelos(solicitud, poblacion, escenario)
        except ValueError as err:
            raise HTTPException(status_code=422, detail=str(err)) from err

        # Paso 3: persistir cada modelo entrenado y devolver resumen.
        lista_metricas = []
        for metricas, binario in entrenados:
            repositorio.guardar_ejecucion_ml(
                metricas=metricas,
                poblacion_id=poblacion.id,
                escenario_id=escenario.id if escenario else None,
                config_dict=solicitud.model_dump(),
                modelo_binario=binario,
            )
            lista_metricas.append(metricas)

        return RespuestaEntrenamientoML(
            estudio=solicitud.estudio,
            poblacion_id=poblacion.id,
            escenario_id=escenario.id if escenario else None,
            total_registros=len(poblacion.consumidores),
            advertencia_validez=ADVERTENCIA_VALIDEZ_ML,
            modelos=lista_metricas,
        )

    @router.post("/ml/predecir", response_model=RespuestaPrediccionML)
    def realizar_prediccion_individual(solicitud: SolicitudPrediccionML) -> RespuestaPrediccionML:
        """Recupera un modelo persistido, resuelve el perfil de entrada y devuelve clase y probabilidades."""
        # Paso 1: recuperar modelo entrenado y resolver variables de entrada.
        registro = repositorio.obtener_ejecucion_ml(solicitud.modelo_id)
        if not registro:
            raise HTTPException(status_code=404, detail="No se encontró el modelo entrenado solicitado.")

        valores_entrada = _resolver_entrada_prediccion(solicitud, registro)

        # Paso 2: ejecutar inferencia con el pipeline serializado.
        modelo_binario = registro.get("modelo_blob") or registro["modelo_binario"]
        clase, probabilidades, variables_usadas = predecir_individual(modelo_binario, valores_entrada)
        algoritmo = registro["algoritmo"]

        return RespuestaPrediccionML(
            modelo_id=registro["id"],
            estudio=registro["estudio"],
            algoritmo=algoritmo,
            etiqueta_algoritmo=ETIQUETAS_ALGORITMOS[algoritmo],
            clase_predicha=clase,
            probabilidades=probabilidades,
            variables_utilizadas=variables_usadas,
            referencia_entrenamiento={
                "poblacion_id": registro["poblacion_id"],
                "escenario_id": registro["escenario_id"],
                "creado_en": registro["creado_en"],
            },
            advertencia_validez=ADVERTENCIA_VALIDEZ_ML,
        )

    return router
