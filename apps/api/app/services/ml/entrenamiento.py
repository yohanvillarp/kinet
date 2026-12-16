"""Orquestación de entrenamiento comparativo e inferencia individual de modelos."""

from __future__ import annotations

import time
import uuid
from collections import Counter
from datetime import datetime, timezone
from typing import Any

import pandas as pd
from sklearn.pipeline import Pipeline

from app.schemas.models import (
    DetalleEscenario,
    DetallePoblacion,
    MetricasModeloML,
    RegistroPruebaML,
    SolicitudEntrenamientoML,
)
from app.services.ml.constantes import (
    ETIQUETAS_ALGORITMOS,
    UMBRAL_ACCURACY_SOSPECHOSO,
)
from app.services.ml.datos import (
    dividir_entrenamiento_prueba,
    evaluar_calidad_muestra,
    preparar_tabla_entrenamiento,
)
from app.services.ml.metricas import (
    ejecutar_validacion_cruzada,
    evaluar_predicciones,
)
from app.services.ml.pipelines import construir_pipeline
from app.services.ml.serializacion import deserializar_modelo, serializar_modelo


def entrenar_modelos(
    solicitud: SolicitudEntrenamientoML,
    poblacion: DetallePoblacion,
    escenario: DetalleEscenario | None,
) -> list[tuple[MetricasModeloML, bytes]]:
    """Recibe configuración, población y escenario; devuelve pares (métricas, binario) por algoritmo.

    Separa entrenamiento y prueba antes de ajustar cualquier transformador para evitar fuga de datos.
    """
    # Paso 1: construir tabla tabular con variables pre-decisión y validar muestra.
    tabla = preparar_tabla_entrenamiento(
        estudio=solicitud.estudio,
        poblacion=poblacion,
        escenario=escenario,
    )
    conteo_clases = Counter(tabla.y.tolist())
    advertencias_muestra = evaluar_calidad_muestra(len(tabla.X), conteo_clases)

    # Paso 2: dividir entrenamiento y prueba antes de cualquier preprocesamiento.
    particion, advertencias_division = dividir_entrenamiento_prueba(
        tabla=tabla,
        conteo_clases=conteo_clases,
        proporcion_prueba=solicitud.proporcion_prueba,
        semilla=solicitud.semilla,
    )
    advertencias_base = advertencias_muestra + advertencias_division

    etiquetas = sorted(conteo_clases.keys())
    columnas_variables = tabla.cols_num + tabla.cols_cat
    y_test_lista = [str(v) for v in particion.y_test.tolist()]
    ahora_iso = datetime.now(timezone.utc).isoformat()
    resultados: list[tuple[MetricasModeloML, bytes]] = []

    # Paso 3: entrenar, evaluar y serializar cada algoritmo sobre la misma partición.
    for alg in solicitud.algoritmos:
        pipeline, advertencias_pipe = construir_pipeline(
            algoritmo=alg,
            cols_num=tabla.cols_num,
            cols_cat=tabla.cols_cat,
            solicitud=solicitud,
            filas_entrenamiento=len(particion.X_train),
        )
        advertencias_alg = list(advertencias_base) + advertencias_pipe

        # Paso 4: ajustar solo con entrenamiento y evaluar sobre prueba intacta.
        inicio = time.perf_counter()
        pipeline.fit(particion.X_train, particion.y_train)
        tiempo_ms = round((time.perf_counter() - inicio) * 1000.0, 2)

        y_pred_lista = [str(v) for v in pipeline.predict(particion.X_test).tolist()]
        evaluacion = evaluar_predicciones(
            y_real=y_test_lista,
            y_pred=y_pred_lista,
            etiquetas=etiquetas,
        )

        if evaluacion.accuracy >= UMBRAL_ACCURACY_SOSPECHOSO and alg != "dummy":
            advertencias_alg.append(
                "Resultado sospechosamente cercano a perfecto (accuracy ≥ 99%): revisa la complejidad del escenario."
            )

        # Paso 5: validación cruzada estratificada sobre X_train (sin grupos duplicados).
        cv_media: float | None = None
        cv_desv: float | None = None
        if solicitud.usar_validacion_cruzada and not particion.hay_grupos_duplicados:
            cv_media, cv_desv = ejecutar_validacion_cruzada(
                construir_pipe_fold=lambda n_ent: construir_pipeline(
                    algoritmo=alg,
                    cols_num=tabla.cols_num,
                    cols_cat=tabla.cols_cat,
                    solicitud=solicitud,
                    filas_entrenamiento=n_ent,
                )[0],
                X_train=particion.X_train,
                y_train=particion.y_train,
                etiquetas=etiquetas,
                semilla=solicitud.semilla,
            )

        registros_prueba = [
            RegistroPruebaML(consumidor_id=cid, real=y_real, predicho=y_pred)
            for cid, y_real, y_pred in zip(particion.ids_prueba, y_test_lista, y_pred_lista)
        ]

        # Paso 6: serializar el pipeline ajustado junto con sus metadatos de evaluación.
        modelo_binario = serializar_modelo(
            pipeline=pipeline,
            columnas_variables=columnas_variables,
            etiquetas=etiquetas,
            estudio=solicitud.estudio,
            algoritmo=alg,
        )

        metricas = MetricasModeloML(
            modelo_id=f"ml-{uuid.uuid4().hex[:8]}",
            estudio=solicitud.estudio,
            algoritmo=alg,
            etiqueta_algoritmo=ETIQUETAS_ALGORITMOS[alg],
            accuracy=evaluacion.accuracy,
            precision_ponderada=evaluacion.precision_ponderada,
            recall_ponderado=evaluacion.recall_ponderado,
            f1_ponderado=evaluacion.f1_ponderado,
            f1_macro=evaluacion.f1_macro,
            matriz_confusion=evaluacion.matriz_confusion,
            etiquetas=etiquetas,
            distribucion_clases=dict(conteo_clases),
            tamano_entrenamiento=len(particion.X_train),
            tamano_prueba=len(particion.X_test),
            tiempo_entrenamiento_ms=tiempo_ms,
            cv_f1_macro_media=cv_media,
            cv_f1_macro_desviacion=cv_desv,
            metricas_por_clase=evaluacion.metricas_por_clase,
            registros_prueba=registros_prueba,
            ids_entrenamiento=particion.ids_entrenamiento,
            ids_prueba=particion.ids_prueba,
            advertencias=advertencias_alg,
            columnas_variables=columnas_variables,
            columnas_excluidas=tabla.excluidas,
            creado_en=ahora_iso,
        )
        resultados.append((metricas, modelo_binario))

    return resultados


def predecir_individual(
    modelo_binario: bytes,
    valores_variables: dict[str, Any],
) -> tuple[str, dict[str, float], dict[str, Any]]:
    """Recibe binario serializado y atributos de un perfil; devuelve (clase, probabilidades, fila usada).

    Aplica el mismo Pipeline ajustado y restringe la entrada a las columnas exactas del entrenamiento.
    """
    paquete = deserializar_modelo(modelo_binario)
    pipeline: Pipeline = paquete["pipeline"]
    columnas_variables: list[str] = paquete["columnas_variables"]

    # Filtrar solo las columnas exactas usadas en el entrenamiento.
    fila = {col: valores_variables.get(col) for col in columnas_variables}
    X_unico = pd.DataFrame([fila])
    clase_predicha = str(pipeline.predict(X_unico)[0])

    probabilidades: dict[str, float] = {}
    if hasattr(pipeline, "predict_proba"):
        probs_brutas = pipeline.predict_proba(X_unico)[0]
        clases = [str(c) for c in pipeline.classes_]
        probabilidades = {cls: round(float(p), 4) for cls, p in zip(clases, probs_brutas)}

    return clase_predicha, probabilidades, fila
