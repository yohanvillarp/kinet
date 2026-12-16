"""Preparación de tablas de entrenamiento, validación de muestra y partición de datos."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Any

import pandas as pd
from sklearn.model_selection import GroupShuffleSplit, train_test_split

from app.schemas.models import DetalleEscenario, DetallePoblacion, EstudioML
from app.services.ml.constantes import (
    COLUMNAS_EXCLUIDAS_CATEGORIA,
    COLUMNAS_EXCLUIDAS_COMPRA,
    MINIMO_EJEMPLOS_POR_CLASE,
    MINIMO_REGISTROS_ENTRENAMIENTO,
    UMBRAL_MUESTRA_PEQUENA,
    UMBRAL_RAZON_DESBALANCE,
    VARIABLES_CATEGORICAS_CATEGORIA,
    VARIABLES_CATEGORICAS_COMPRA,
    VARIABLES_NUMERICAS_PRE_DECISION,
)


@dataclass(frozen=True)
class TablaEntrenamiento:
    """Dataset tabular listo para el pipeline de clasificación."""

    X: pd.DataFrame
    y: pd.Series
    grupos: pd.Series
    cols_num: list[str]
    cols_cat: list[str]
    excluidas: list[str]


@dataclass(frozen=True)
class ParticionDatos:
    """Resultado de separar entrenamiento y prueba preservando identificadores."""

    X_train: pd.DataFrame
    X_test: pd.DataFrame
    y_train: pd.Series
    y_test: pd.Series
    ids_entrenamiento: list[str]
    ids_prueba: list[str]
    hay_grupos_duplicados: bool


def _extraer_atributos_base(consumidor: Any) -> dict[str, Any]:
    """Extrae los atributos pre-decisión comunes a ambos estudios predictivos."""
    return {
        "consumidor_id": consumidor.id,
        "edad": consumidor.edad,
        "genero": consumidor.genero,
        "ingreso_mensual": consumidor.ingreso_mensual,
        "presupuesto_calzado": consumidor.presupuesto_calzado,
        "talla": consumidor.talla,
        "estilo_vida": consumidor.estilo_vida,
        "frecuencia_compra": consumidor.frecuencia_compra,
        "sensibilidad_precio": consumidor.sensibilidad_precio,
        "importancia_comodidad": consumidor.importancia_comodidad,
        "importancia_durabilidad": consumidor.importancia_durabilidad,
        "importancia_diseno": consumidor.importancia_diseno,
        "importancia_marca": consumidor.importancia_marca,
        "canal_preferido": consumidor.canal_preferido,
    }


def _registros_compra_binaria(
    poblacion: DetallePoblacion,
    escenario: DetalleEscenario | None,
) -> list[dict[str, Any]]:
    if escenario is None:
        raise ValueError("El estudio de decisión de compra requiere un escenario simulado.")

    consumidores_por_id = {c.id: c for c in poblacion.consumidores}
    registros: list[dict[str, Any]] = []
    for resultado in escenario.resultados:
        consumidor = consumidores_por_id.get(resultado.consumidor_id)
        if not consumidor:
            continue
        fila = _extraer_atributos_base(consumidor)
        fila["estilo_principal"] = consumidor.estilo_principal
        fila["expuesto_publicidad"] = "si" if resultado.expuesto_publicidad else "no"
        fila["objetivo"] = "compra" if resultado.compro else "no_compra"
        registros.append(fila)
    return registros


def _registros_preferencia_categoria(poblacion: DetallePoblacion) -> list[dict[str, Any]]:
    registros: list[dict[str, Any]] = []
    for consumidor in poblacion.consumidores:
        fila = _extraer_atributos_base(consumidor)
        fila["objetivo"] = consumidor.estilo_principal
        registros.append(fila)
    return registros


def preparar_tabla_entrenamiento(
    estudio: EstudioML,
    poblacion: DetallePoblacion,
    escenario: DetalleEscenario | None,
) -> TablaEntrenamiento:
    """Recibe estudio, población y escenario; devuelve TablaEntrenamiento (X, y, grupos y columnas).

    Incluye solo variables pre-decisión y registra columnas excluidas para prevenir fuga de datos.
    """
    # Rama 1: decisión de compra (requiere escenario simulado).
    if estudio == "compra_binaria":
        registros = _registros_compra_binaria(poblacion, escenario)
        cols_cat = list(VARIABLES_CATEGORICAS_COMPRA)
        excluidas = list(COLUMNAS_EXCLUIDAS_COMPRA)
    # Rama 2: preferencia de categoría (usa solo atributos de población).
    else:
        registros = _registros_preferencia_categoria(poblacion)
        cols_cat = list(VARIABLES_CATEGORICAS_CATEGORIA)
        excluidas = list(COLUMNAS_EXCLUIDAS_CATEGORIA)

    if len(registros) < MINIMO_REGISTROS_ENTRENAMIENTO:
        raise ValueError(
            f"Se requieren al menos {MINIMO_REGISTROS_ENTRENAMIENTO} registros para entrenar y evaluar modelos."
        )

    df = pd.DataFrame(registros)
    cols_num = list(VARIABLES_NUMERICAS_PRE_DECISION)
    columnas_variables = cols_num + cols_cat

    return TablaEntrenamiento(
        X=df[columnas_variables].copy(),
        y=df["objetivo"].astype(str).copy(),
        grupos=df["consumidor_id"].astype(str).copy(),
        cols_num=cols_num,
        cols_cat=cols_cat,
        excluidas=excluidas,
    )


def evaluar_calidad_muestra(total_filas: int, conteo_clases: Counter[str]) -> list[str]:
    """Recibe tamaño muestral y conteo por clase; devuelve advertencias de tamaño o desbalance.

    Exige al menos dos clases distintas en la variable objetivo antes de entrenar.
    """
    if len(conteo_clases) < 2:
        raise ValueError(
            "La variable objetivo contiene una sola clase en este escenario. "
            "Ajusta el escenario o genera una población más diversa para entrenar."
        )

    advertencias: list[str] = []
    min_clase = min(conteo_clases.values())
    max_clase = max(conteo_clases.values())

    if total_filas < UMBRAL_MUESTRA_PEQUENA:
        advertencias.append(
            f"Conjunto de datos pequeño (n={total_filas}): las métricas de prueba pueden presentar alta variabilidad."
        )
    if min_clase < MINIMO_EJEMPLOS_POR_CLASE:
        advertencias.append(
            f"Existen clases con muy pocos ejemplos (mínimo={min_clase}); la evaluación por clase puede ser inestable."
        )
    if max_clase / max(min_clase, 1) >= UMBRAL_RAZON_DESBALANCE:
        advertencias.append(
            "Clases desbalanceadas: prioriza F1 macro y la matriz de confusión sobre la exactitud (accuracy)."
        )

    return advertencias


def dividir_entrenamiento_prueba(
    tabla: TablaEntrenamiento,
    conteo_clases: Counter[str],
    proporcion_prueba: float,
    semilla: int,
) -> tuple[ParticionDatos, list[str]]:
    """Recibe tabla y proporción de prueba; devuelve (ParticionDatos, advertencias).

    Anti-fuga: separa entrenamiento y prueba antes del ajuste de transformadores y agrupa por
    consumidor_id (GroupShuffleSplit) cuando existen registros duplicados.
    """
    advertencias: list[str] = []
    hay_grupos_duplicados = tabla.grupos.nunique() < len(tabla.grupos)

    # Rama 1: agrupar por consumidor_id para evitar que el mismo sujeto aparezca en train y test.
    if hay_grupos_duplicados:
        divisor = GroupShuffleSplit(
            n_splits=1,
            test_size=proporcion_prueba,
            random_state=semilla,
        )
        idx_train, idx_test = next(divisor.split(tabla.X, tabla.y, tabla.grupos))
        X_train, X_test = tabla.X.iloc[idx_train], tabla.X.iloc[idx_test]
        y_train, y_test = tabla.y.iloc[idx_train], tabla.y.iloc[idx_test]
        grupos_train, grupos_test = tabla.grupos.iloc[idx_train], tabla.grupos.iloc[idx_test]
    # Rama 2: partición estratificada estándar cuando cada consumidor es único.
    else:
        puede_estratificar = min(conteo_clases.values()) >= 2
        if not puede_estratificar:
            advertencias.append(
                "No fue posible estratificar la partición entrenamiento/prueba por existir una clase con menos de 2 registros."
            )
        X_train, X_test, y_train, y_test, grupos_train, grupos_test = train_test_split(
            tabla.X,
            tabla.y,
            tabla.grupos,
            test_size=proporcion_prueba,
            random_state=semilla,
            stratify=tabla.y if puede_estratificar else None,
        )

    particion = ParticionDatos(
        X_train=X_train,
        X_test=X_test,
        y_train=y_train,
        y_test=y_test,
        ids_entrenamiento=[str(g) for g in grupos_train.tolist()],
        ids_prueba=[str(g) for g in grupos_test.tolist()],
        hay_grupos_duplicados=hay_grupos_duplicados,
    )
    return particion, advertencias
