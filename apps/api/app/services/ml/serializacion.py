"""Serialización y carga binaria de pipelines entrenados con joblib."""

from __future__ import annotations

import io
from typing import Any

import joblib
from sklearn.pipeline import Pipeline

from app.schemas.models import AlgoritmoML, EstudioML


def serializar_modelo(
    pipeline: Pipeline,
    columnas_variables: list[str],
    etiquetas: list[str],
    estudio: EstudioML,
    algoritmo: AlgoritmoML,
) -> bytes:
    """Recibe pipeline ajustado y metadatos; devuelve bytes (joblib) con columnas_variables exactas."""
    buffer = io.BytesIO()
    joblib.dump(
        {
            "pipeline": pipeline,
            "columnas_variables": columnas_variables,
            "etiquetas": etiquetas,
            "estudio": estudio,
            "algoritmo": algoritmo,
        },
        buffer,
    )
    return buffer.getvalue()


def deserializar_modelo(modelo_binario: bytes) -> dict[str, Any]:
    """Recibe bytes persistidos con joblib; devuelve el diccionario con pipeline y metadatos."""
    return joblib.load(io.BytesIO(modelo_binario))
