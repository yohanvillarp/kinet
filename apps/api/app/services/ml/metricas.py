"""Cálculo explícito de matriz de confusión, métricas de clasificación y validación cruzada."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Callable

import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline

from app.schemas.models import MetricasPorClaseML
from app.services.ml.constantes import MAX_PLIEGUES_CV, MIN_PLIEGUES_CV


@dataclass(frozen=True)
class ResumenEvaluacion:
    """Métricas agregadas y detalladas calculadas sobre un conjunto de evaluación."""

    accuracy: float
    precision_ponderada: float
    recall_ponderado: float
    f1_ponderado: float
    f1_macro: float
    matriz_confusion: list[list[int]]
    metricas_por_clase: dict[str, MetricasPorClaseML]


def _division_segura(numerador: float, denominador: float) -> float:
    return numerador / denominador if denominador > 0 else 0.0


def calcular_matriz_confusion(
    y_real: list[str],
    y_pred: list[str],
    etiquetas: list[str],
) -> list[list[int]]:
    """Recibe etiquetas reales, predichas y orden de clases; devuelve la matriz K x K en O(n).

    Convención: filas = clase real, columnas = clase predicha.
    """
    indice_por_etiqueta = {etiqueta: i for i, etiqueta in enumerate(etiquetas)}
    k = len(etiquetas)
    matriz = [[0] * k for _ in range(k)]

    for real, predicho in zip(y_real, y_pred):
        fila = indice_por_etiqueta.get(real)
        columna = indice_por_etiqueta.get(predicho)
        if fila is not None and columna is not None:
            matriz[fila][columna] += 1

    return matriz


def calcular_metricas_por_clase(
    matriz: list[list[int]],
    etiquetas: list[str],
) -> dict[str, MetricasPorClaseML]:
    """Recibe matriz de confusión y clases; devuelve precision, recall, F1 y soporte por etiqueta.

    Deriva TP de la diagonal, soporte de cada fila y predichos de cada columna con división segura.
    """
    k = len(etiquetas)
    totales_columna = [sum(matriz[fila][col] for fila in range(k)) for col in range(k)]
    resultado: dict[str, MetricasPorClaseML] = {}

    for i, etiqueta in enumerate(etiquetas):
        tp = matriz[i][i]
        soporte = sum(matriz[i])
        predichos_como_clase = totales_columna[i]

        precision = _division_segura(tp, predichos_como_clase)
        recall = _division_segura(tp, soporte)
        f1 = _division_segura(2.0 * precision * recall, precision + recall)

        resultado[etiqueta] = MetricasPorClaseML(
            precision=round(precision, 4),
            recall=round(recall, 4),
            f1=round(f1, 4),
            soporte=soporte,
        )

    return resultado


def evaluar_predicciones(
    y_real: list[str],
    y_pred: list[str],
    etiquetas: list[str],
) -> ResumenEvaluacion:
    """Recibe valores reales, predichos y clases; devuelve ResumenEvaluacion desde la matriz de confusión.

    Calcula promedios ponderados y macro con precisión completa antes de redondear a 4 decimales.
    """
    # Paso 1: matriz de confusión y métricas detalladas por clase.
    matriz = calcular_matriz_confusion(y_real, y_pred, etiquetas)
    por_clase = calcular_metricas_por_clase(matriz, etiquetas)

    # Paso 2: acumular métricas sin redondeo previo para los promedios globales.
    total = sum(m.soporte for m in por_clase.values())
    aciertos = sum(matriz[i][i] for i in range(len(etiquetas)))
    k = len(etiquetas)

    totales_columna = [sum(matriz[fila][col] for fila in range(k)) for col in range(k)]
    precisiones = []
    recalls = []
    f1s = []
    soportes = []

    for i in range(k):
        tp = matriz[i][i]
        soporte = sum(matriz[i])
        prec = _division_segura(tp, totales_columna[i])
        rec = _division_segura(tp, soporte)
        f1 = _division_segura(2.0 * prec * rec, prec + rec)
        precisiones.append(prec)
        recalls.append(rec)
        f1s.append(f1)
        soportes.append(soporte)

    accuracy = _division_segura(aciertos, total)
    precision_ponderada = _division_segura(sum(p * s for p, s in zip(precisiones, soportes)), total)
    recall_ponderado = _division_segura(sum(r * s for r, s in zip(recalls, soportes)), total)
    f1_ponderado = _division_segura(sum(f * s for f, s in zip(f1s, soportes)), total)
    f1_macro = _division_segura(sum(f1s), k)

    return ResumenEvaluacion(
        accuracy=round(accuracy, 4),
        precision_ponderada=round(precision_ponderada, 4),
        recall_ponderado=round(recall_ponderado, 4),
        f1_ponderado=round(f1_ponderado, 4),
        f1_macro=round(f1_macro, 4),
        matriz_confusion=matriz,
        metricas_por_clase=por_clase,
    )


def ejecutar_validacion_cruzada(
    construir_pipe_fold: Callable[[int], Pipeline],
    X_train: pd.DataFrame,
    y_train: pd.Series,
    etiquetas: list[str],
    semilla: int,
) -> tuple[float | None, float | None]:
    """Recibe fábrica de pipelines y partición de entrenamiento; devuelve (media, desviación) de F1 macro.

    Anti-fuga: reconstruye y ajusta un Pipeline nuevo por pliegue en StratifiedKFold sobre X_train.
    """
    # Paso 1: determinar número válido de pliegues según la clase minoritaria.
    min_clase_train = min(Counter(y_train.tolist()).values())
    n_pliegues = min(MAX_PLIEGUES_CV, min_clase_train)
    if n_pliegues < MIN_PLIEGUES_CV:
        return None, None

    # Paso 2: entrenar y evaluar un pipeline independiente en cada pliegue.
    skf = StratifiedKFold(n_splits=n_pliegues, shuffle=True, random_state=semilla)
    puntajes_f1_macro: list[float] = []

    for idx_ent, idx_val in skf.split(X_train, y_train):
        X_fold_train = X_train.iloc[idx_ent]
        y_fold_train = y_train.iloc[idx_ent]
        X_fold_val = X_train.iloc[idx_val]
        y_fold_val = y_train.iloc[idx_val]

        pipe_fold = construir_pipe_fold(len(X_fold_train))
        pipe_fold.fit(X_fold_train, y_fold_train)
        pred_val = [str(v) for v in pipe_fold.predict(X_fold_val).tolist()]

        eval_fold = evaluar_predicciones(
            y_real=[str(v) for v in y_fold_val.tolist()],
            y_pred=pred_val,
            etiquetas=etiquetas,
        )
        puntajes_f1_macro.append(eval_fold.f1_macro)

    # Paso 3: resumir estabilidad de F1 macro entre pliegues.
    media = round(float(np.mean(puntajes_f1_macro)), 4)
    desviacion = round(float(np.std(puntajes_f1_macro)), 4)
    return media, desviacion
