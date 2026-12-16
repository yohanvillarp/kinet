"""Constantes de dominio, selección de variables y umbrales del motor ML."""

from __future__ import annotations

from app.schemas.models import AlgoritmoML

ETIQUETAS_ALGORITMOS: dict[AlgoritmoML, str] = {
    "dummy": "Línea base (DummyClassifier)",
    "logistic_regression": "Regresión logística",
    "knn": "K-Vecinos más cercanos (KNN)",
    "decision_tree": "Árbol de decisión",
}

# Solo variables disponibles ANTES de la decisión de compra para evitar fuga de datos.
VARIABLES_NUMERICAS_PRE_DECISION: tuple[str, ...] = (
    "edad",
    "ingreso_mensual",
    "presupuesto_calzado",
    "talla",
    "sensibilidad_precio",
    "importancia_comodidad",
    "importancia_durabilidad",
    "importancia_diseno",
    "importancia_marca",
)

VARIABLES_CATEGORICAS_COMPRA: tuple[str, ...] = (
    "genero",
    "estilo_vida",
    "frecuencia_compra",
    "canal_preferido",
    "estilo_principal",
    "expuesto_publicidad",
)

VARIABLES_CATEGORICAS_CATEGORIA: tuple[str, ...] = (
    "genero",
    "estilo_vida",
    "frecuencia_compra",
    "canal_preferido",
)

# Columnas excluidas explícitamente por ser identificadores, resultados post-decisión
# o variables internas del simulador que revelarían la clase objetivo.
COLUMNAS_EXCLUIDAS_COMPRA: tuple[str, ...] = (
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
)

COLUMNAS_EXCLUIDAS_CATEGORIA: tuple[str, ...] = (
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
)

# Algoritmos sensibles a la escala de las variables numéricas (distancias o gradientes).
ALGORITMOS_CON_ESCALADO: frozenset[AlgoritmoML] = frozenset({"logistic_regression", "knn"})

# Umbrales de validación estadística y diagnóstico de muestra.
MINIMO_REGISTROS_ENTRENAMIENTO = 20
UMBRAL_MUESTRA_PEQUENA = 80
MINIMO_EJEMPLOS_POR_CLASE = 5
UMBRAL_RAZON_DESBALANCE = 3.0
UMBRAL_ACCURACY_SOSPECHOSO = 0.99
MIN_PLIEGUES_CV = 3
MAX_PLIEGUES_CV = 5

ADVERTENCIA_VALIDEZ_ML = (
    "Los modelos entrenados aprenden patrones del mercado sintético generado por Kinet. "
    "Sus métricas no demuestran validez predictiva en mercados reales."
)
