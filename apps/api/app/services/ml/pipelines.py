"""Construcción de preprocesadores y pipelines de clasificación en Scikit-learn."""

from __future__ import annotations

from typing import Any

from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

from app.schemas.models import AlgoritmoML, SolicitudEntrenamientoML
from app.services.ml.constantes import ALGORITMOS_CON_ESCALADO


def construir_preprocesador(
    cols_num: list[str],
    cols_cat: list[str],
    requiere_escalado: bool,
) -> ColumnTransformer:
    """Recibe columnas numéricas/categóricas y flag de escalado; devuelve un ColumnTransformer sin ajustar.

    Anti-fuga: imputación, escalado (solo KNN/Logística) y One-Hot se ajustan únicamente sobre entrenamiento
    tras la partición previa; remainder='drop' descarta toda columna no declarada.
    """
    pasos_num: list[tuple[str, Any]] = [("imputador", SimpleImputer(strategy="median"))]
    if requiere_escalado:
        pasos_num.append(("escalador", StandardScaler()))

    pasos_cat: list[tuple[str, Any]] = [
        ("imputador", SimpleImputer(strategy="most_frequent")),
        ("codificador", OneHotEncoder(handle_unknown="ignore")),
    ]

    return ColumnTransformer(
        transformers=[
            ("num", Pipeline(pasos_num), cols_num),
            ("cat", Pipeline(pasos_cat), cols_cat),
        ],
        remainder="drop",
    )


def construir_estimador(
    algoritmo: AlgoritmoML,
    solicitud: SolicitudEntrenamientoML,
    filas_entrenamiento: int,
) -> tuple[Any, list[str]]:
    """Recibe algoritmo, hiperparámetros y filas de entrenamiento; devuelve (estimador, advertencias).

    Ajusta k al límite de entrenamiento en KNN y usa alpha = 1 / C en LogisticRegression (sklearn >= 1.10).
    """
    advertencias: list[str] = []

    if algoritmo == "dummy":
        # Línea base: siempre predice la clase mayoritaria para contrastar el aporte real de los modelos.
        return DummyClassifier(strategy="most_frequent"), advertencias

    if algoritmo == "logistic_regression":
        # En scikit-learn >= 1.10, la regularización L2 se configura con alpha = 1 / C.
        estimador = LogisticRegression(
            alpha=1.0 / solicitud.logistica_c,
            max_iter=1000,
            random_state=solicitud.semilla,
        )
        return estimador, advertencias

    if algoritmo == "knn":
        k_maximo = max(1, filas_entrenamiento - 1)
        k_seguro = max(1, min(solicitud.knn_vecinos, k_maximo))
        if solicitud.knn_vecinos >= filas_entrenamiento:
            advertencias.append(
                f"k={solicitud.knn_vecinos} superaba el conjunto de entrenamiento; se ajustó automáticamente a k={k_seguro}."
            )
        return KNeighborsClassifier(n_neighbors=k_seguro), advertencias

    if algoritmo == "decision_tree":
        estimador = DecisionTreeClassifier(
            max_depth=solicitud.arbol_profundidad_maxima,
            min_samples_leaf=2,
            random_state=solicitud.semilla,
        )
        return estimador, advertencias

    raise ValueError(f"Algoritmo no soportado: {algoritmo}")


def construir_pipeline(
    algoritmo: AlgoritmoML,
    cols_num: list[str],
    cols_cat: list[str],
    solicitud: SolicitudEntrenamientoML,
    filas_entrenamiento: int,
) -> tuple[Pipeline, list[str]]:
    """Recibe algoritmo, columnas y configuración; devuelve (Pipeline, advertencias).

    Encapsula preprocesador y clasificador para ajustar transformadores solo dentro de pipeline.fit().
    """
    preprocesador = construir_preprocesador(
        cols_num=cols_num,
        cols_cat=cols_cat,
        requiere_escalado=algoritmo in ALGORITMOS_CON_ESCALADO,
    )
    estimador, advertencias = construir_estimador(algoritmo, solicitud, filas_entrenamiento)
    pipeline = Pipeline(
        steps=[
            ("preprocesador", preprocesador),
            ("clasificador", estimador),
        ]
    )
    return pipeline, advertencias
