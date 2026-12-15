from __future__ import annotations

import io
from typing import Any

import numpy as np
import pandas as pd

from app.core.config import SIMULATION_MODEL_VERSION
from app.schemas.models import (
    DetalleEscenario,
    DetallePoblacion,
    ElementoEscenario,
    EntradaDiccionarioDatos,
    Producto,
    RespuestaDataset,
    TipoDataset,
)

DICCIONARIO_BASE: dict[str, EntradaDiccionarioDatos] = {
    "id": EntradaDiccionarioDatos(columna="id", tipo_dato="texto", unidad="—", significado="Identificador estable del registro.", origen="metadato"),
    "consumidor_id": EntradaDiccionarioDatos(columna="consumidor_id", tipo_dato="texto", unidad="—", significado="Identificador estable del consumidor sintético.", origen="metadato"),
    "nombre_completo": EntradaDiccionarioDatos(columna="nombre_completo", tipo_dato="texto", unidad="—", significado="Nombre completo ficticio auxiliar del consumidor sintético.", origen="metadato"),
    "dni": EntradaDiccionarioDatos(columna="dni", tipo_dato="texto", unidad="8 dígitos", significado="Documento nacional de identidad ficticio generado para simulación.", origen="metadato"),
    "producto_id": EntradaDiccionarioDatos(columna="producto_id", tipo_dato="texto", unidad="—", significado="Identificador del producto de calzado.", origen="catalogo"),
    "edad": EntradaDiccionarioDatos(columna="edad", tipo_dato="entero", unidad="años", significado="Edad declarada del consumidor sintético.", origen="pre_decision"),
    "genero": EntradaDiccionarioDatos(columna="genero", tipo_dato="categórico", unidad="—", significado="Género declarado del consumidor.", origen="pre_decision"),
    "ocupacion": EntradaDiccionarioDatos(columna="ocupacion", tipo_dato="categórico", unidad="—", significado="Ocupación asociada al perfil.", origen="pre_decision"),
    "ingreso_mensual": EntradaDiccionarioDatos(columna="ingreso_mensual", tipo_dato="decimal", unidad="S/", significado="Ingreso mensual simulado en soles.", origen="pre_decision"),
    "presupuesto_calzado": EntradaDiccionarioDatos(columna="presupuesto_calzado", tipo_dato="decimal", unidad="S/", significado="Presupuesto estimado para compra de calzado.", origen="pre_decision"),
    "talla": EntradaDiccionarioDatos(columna="talla", tipo_dato="entero", unidad="talla EU", significado="Talla de calzado del consumidor.", origen="pre_decision"),
    "estilo_principal": EntradaDiccionarioDatos(columna="estilo_principal", tipo_dato="categórico", unidad="—", significado="Categoría de calzado preferida principal.", origen="pre_decision"),
    "estilo_vida": EntradaDiccionarioDatos(columna="estilo_vida", tipo_dato="categórico", unidad="—", significado="Segmento de estilo de vida del consumidor.", origen="pre_decision"),
    "frecuencia_compra": EntradaDiccionarioDatos(columna="frecuencia_compra", tipo_dato="categórico", unidad="—", significado="Frecuencia habitual de compra de calzado.", origen="pre_decision"),
    "sensibilidad_precio": EntradaDiccionarioDatos(columna="sensibilidad_precio", tipo_dato="decimal", unidad="0–1", significado="Sensibilidad individual al precio.", origen="pre_decision"),
    "importancia_comodidad": EntradaDiccionarioDatos(columna="importancia_comodidad", tipo_dato="decimal", unidad="0–1", significado="Peso asignado a la comodidad.", origen="pre_decision"),
    "importancia_durabilidad": EntradaDiccionarioDatos(columna="importancia_durabilidad", tipo_dato="decimal", unidad="0–1", significado="Peso asignado a la durabilidad.", origen="pre_decision"),
    "importancia_diseno": EntradaDiccionarioDatos(columna="importancia_diseno", tipo_dato="decimal", unidad="0–1", significado="Peso asignado al diseño.", origen="pre_decision"),
    "importancia_marca": EntradaDiccionarioDatos(columna="importancia_marca", tipo_dato="decimal", unidad="0–1", significado="Peso asignado a la marca.", origen="pre_decision"),
    "canal_preferido": EntradaDiccionarioDatos(columna="canal_preferido", tipo_dato="categórico", unidad="—", significado="Canal comercial preferido.", origen="pre_decision"),
    "nombre": EntradaDiccionarioDatos(columna="nombre", tipo_dato="texto", unidad="—", significado="Nombre del producto o escenario.", origen="catalogo"),
    "categoria": EntradaDiccionarioDatos(columna="categoria", tipo_dato="categórico", unidad="—", significado="Categoría de calzado.", origen="catalogo"),
    "marca": EntradaDiccionarioDatos(columna="marca", tipo_dato="texto", unidad="—", significado="Marca ficticia del producto.", origen="catalogo"),
    "precio": EntradaDiccionarioDatos(columna="precio", tipo_dato="decimal", unidad="S/", significado="Precio de lista en soles.", origen="catalogo"),
    "costo_unitario": EntradaDiccionarioDatos(columna="costo_unitario", tipo_dato="decimal", unidad="S/", significado="Costo unitario estimado en soles.", origen="catalogo"),
    "material": EntradaDiccionarioDatos(columna="material", tipo_dato="texto", unidad="—", significado="Material principal del calzado.", origen="catalogo"),
    "color": EntradaDiccionarioDatos(columna="color", tipo_dato="texto", unidad="—", significado="Combinación de color.", origen="catalogo"),
    "comodidad": EntradaDiccionarioDatos(columna="comodidad", tipo_dato="decimal", unidad="0–1", significado="Índice de comodidad del producto.", origen="catalogo"),
    "durabilidad": EntradaDiccionarioDatos(columna="durabilidad", tipo_dato="decimal", unidad="0–1", significado="Índice de durabilidad del producto.", origen="catalogo"),
    "estetica": EntradaDiccionarioDatos(columna="estetica", tipo_dato="decimal", unidad="0–1", significado="Índice de estética del producto.", origen="catalogo"),
    "resistencia": EntradaDiccionarioDatos(columna="resistencia", tipo_dato="decimal", unidad="0–1", significado="Índice de resistencia física.", origen="catalogo"),
    "sostenibilidad": EntradaDiccionarioDatos(columna="sostenibilidad", tipo_dato="decimal", unidad="0–1", significado="Índice de sostenibilidad percibida.", origen="catalogo"),
    "temporada": EntradaDiccionarioDatos(columna="temporada", tipo_dato="categórico", unidad="—", significado="Temporada sugerida del calzado.", origen="catalogo"),
    "canal": EntradaDiccionarioDatos(columna="canal", tipo_dato="categórico", unidad="—", significado="Canal principal de distribución.", origen="catalogo"),
    "expuesto_publicidad": EntradaDiccionarioDatos(columna="expuesto_publicidad", tipo_dato="booleano", unidad="—", significado="Indica si recibió impacto publicitario en el escenario.", origen="pre_decision"),
    "paso": EntradaDiccionarioDatos(columna="paso", tipo_dato="entero", unidad="etapa", significado="Etapa discreta del embudo de simulación (0 a 4).", origen="post_decision"),
    "estado": EntradaDiccionarioDatos(columna="estado", tipo_dato="categórico", unidad="—", significado="Estado comercial alcanzado en la etapa.", origen="post_decision"),
    "estado_final": EntradaDiccionarioDatos(columna="estado_final", tipo_dato="categórico", unidad="—", significado="Estado comercial final del consumidor.", origen="post_decision"),
    "compro": EntradaDiccionarioDatos(columna="compro", tipo_dato="booleano", unidad="—", significado="Indica si concretó la compra simulada.", origen="post_decision"),
    "categoria_producto": EntradaDiccionarioDatos(columna="categoria_producto", tipo_dato="categórico", unidad="—", significado="Categoría del producto evaluado o comprado.", origen="post_decision"),
    "precio_efectivo": EntradaDiccionarioDatos(columna="precio_efectivo", tipo_dato="decimal", unidad="S/", significado="Precio efectivo tras descuentos aplicados.", origen="post_decision"),
    "margen": EntradaDiccionarioDatos(columna="margen", tipo_dato="decimal", unidad="S/", significado="Margen bruto unitario de la transacción.", origen="post_decision"),
    "tasa_conversion": EntradaDiccionarioDatos(columna="tasa_conversion", tipo_dato="decimal", unidad="%", significado="Porcentaje de compradores sobre la población total.", origen="post_decision"),
    "compradores": EntradaDiccionarioDatos(columna="compradores", tipo_dato="entero", unidad="consumidores", significado="Cantidad de compradores simulados.", origen="post_decision"),
    "ingresos": EntradaDiccionarioDatos(columna="ingresos", tipo_dato="decimal", unidad="S/", significado="Ingresos totales simulados en soles.", origen="post_decision"),
    "margen_bruto": EntradaDiccionarioDatos(columna="margen_bruto", tipo_dato="decimal", unidad="S/", significado="Margen bruto total simulado en soles.", origen="post_decision"),
    "tipo_experimento": EntradaDiccionarioDatos(columna="tipo_experimento", tipo_dato="categórico", unidad="—", significado="Tipo de experimento comercial.", origen="metadato"),
    "semilla": EntradaDiccionarioDatos(columna="semilla", tipo_dato="entero", unidad="—", significado="Semilla aleatoria utilizada para reproducibilidad.", origen="metadato"),
}


def _describir_dataframe(df: pd.DataFrame) -> tuple[dict[str, int], list[dict[str, Any]], dict[str, Any] | None]:
    if df.empty:
        return {}, [], None

    faltantes = {str(col): int(df[col].isna().sum()) for col in df.columns}
    estadisticas: list[dict[str, Any]] = []
    columnas_numericas: list[str] = []

    for col in df.columns:
        serie = df[col]
        if pd.api.types.is_bool_dtype(serie):
            pct_verdadero = round(float(serie.mean() * 100.0), 1)
            estadisticas.append({
                "columna": str(col),
                "tipo": "booleano",
                "conteo": int(serie.notna().sum()),
                "unicos": int(serie.nunique(dropna=True)),
                "detalle": f"Verdadero: {pct_verdadero}%",
            })
        elif pd.api.types.is_numeric_dtype(serie):
            columnas_numericas.append(str(col))
            limpia = serie.dropna()
            if len(limpia) > 0:
                estadisticas.append({
                    "columna": str(col),
                    "tipo": "numérico",
                    "conteo": int(len(limpia)),
                    "media": round(float(limpia.mean()), 2),
                    "desviacion": round(float(limpia.std(ddof=0)), 2),
                    "minimo": round(float(limpia.min()), 2),
                    "mediana": round(float(limpia.median()), 2),
                    "maximo": round(float(limpia.max()), 2),
                })
        else:
            moda = serie.mode().iloc[0] if not serie.mode().empty else "—"
            estadisticas.append({
                "columna": str(col),
                "tipo": "categórico",
                "conteo": int(serie.notna().sum()),
                "unicos": int(serie.nunique(dropna=True)),
                "detalle": f"Moda: {moda}",
            })

    correlaciones: dict[str, Any] | None = None
    cols_corr = [c for c in columnas_numericas if df[c].nunique(dropna=True) > 1 and c not in ("semilla", "paso")]
    if len(cols_corr) >= 2:
        seleccion = cols_corr[:8]
        matriz = df[seleccion].corr().fillna(0.0)
        valores: list[list[Any]] = []
        for i, fila_nombre in enumerate(seleccion):
            for j, col_nombre in enumerate(seleccion):
                valores.append([j, i, round(float(matriz.loc[fila_nombre, col_nombre]), 3)])
        correlaciones = {"columnas": seleccion, "valores": valores}

    return faltantes, estadisticas, correlaciones


def construir_dataset(
    tipo_dataset: TipoDataset,
    poblacion: DetallePoblacion | None,
    productos: list[Producto],
    escenario: DetalleEscenario | None,
    todos_escenarios: list[ElementoEscenario],
) -> RespuestaDataset:
    filas: list[dict[str, Any]] = []

    if tipo_dataset == "consumidores" and poblacion:
        for c in poblacion.consumidores:
            filas.append({
                "consumidor_id": c.id,
                "nombre_completo": c.nombre_completo,
                "dni": c.dni,
                "edad": c.edad,
                "genero": c.genero,
                "ocupacion": c.ocupacion,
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
            })
    elif tipo_dataset == "productos":
        for p in productos:
            filas.append({
                "producto_id": p.id,
                "nombre": p.nombre,
                "categoria": p.categoria,
                "marca": p.marca,
                "precio": p.precio,
                "costo_unitario": p.costo_unitario,
                "material": p.material,
                "color": p.color,
                "comodidad": p.comodidad,
                "durabilidad": p.durabilidad,
                "estetica": p.estetica,
                "resistencia": p.resistencia,
                "sostenibilidad": p.sostenibilidad,
                "temporada": p.temporada,
                "canal": p.canal,
            })
    elif tipo_dataset == "exposicion" and poblacion and escenario:
        mapa_c = {c.id: c for c in poblacion.consumidores}
        for res in escenario.resultados:
            c = mapa_c.get(res.consumidor_id)
            if not c:
                continue
            filas.append({
                "consumidor_id": c.id,
                "edad": c.edad,
                "estilo_vida": c.estilo_vida,
                "canal_preferido": c.canal_preferido,
                "expuesto_publicidad": res.expuesto_publicidad,
                "estado_final": res.estado_final,
            })
    elif tipo_dataset == "interacciones" and escenario:
        for ev in escenario.eventos:
            if ev.paso == 0:
                continue
            filas.append({
                "paso": ev.paso,
                "consumidor_id": ev.consumidor_id,
                "estado": ev.estado,
                "producto_id": ev.producto_id,
                "precio_efectivo": ev.precio_efectivo,
                "expuesto_publicidad": ev.expuesto_publicidad,
            })
    elif tipo_dataset == "decisiones" and poblacion and escenario:
        mapa_c = {c.id: c for c in poblacion.consumidores}
        for res in escenario.resultados:
            c = mapa_c.get(res.consumidor_id)
            if not c:
                continue
            filas.append({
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
                "expuesto_publicidad": res.expuesto_publicidad,
                "estado_final": res.estado_final,
                "compro": res.compro,
                "producto_id": res.producto_id,
                "categoria_producto": res.categoria_producto,
                "precio_efectivo": res.precio_efectivo,
            })
    elif tipo_dataset == "transacciones" and poblacion and escenario:
        mapa_c = {c.id: c for c in poblacion.consumidores}
        for res in escenario.resultados:
            if not res.compro:
                continue
            c = mapa_c.get(res.consumidor_id)
            filas.append({
                "consumidor_id": res.consumidor_id,
                "edad": c.edad if c else None,
                "estilo_vida": c.estilo_vida if c else None,
                "producto_id": res.producto_id,
                "categoria_producto": res.categoria_producto,
                "precio_efectivo": res.precio_efectivo,
                "costo_unitario": res.costo_unitario,
                "margen": res.margen,
                "expuesto_publicidad": res.expuesto_publicidad,
            })
    elif tipo_dataset == "resultados":
        for sc in todos_escenarios:
            filas.append({
                "id": sc.id,
                "nombre": sc.nombre,
                "tipo_experimento": sc.tipo_experimento,
                "semilla": sc.semilla,
                "compradores": sc.metricas.compradores,
                "tasa_conversion": sc.metricas.tasa_conversion,
                "ingresos": sc.metricas.ingresos,
                "margen_bruto": sc.metricas.margen_bruto,
            })

    df = pd.DataFrame(filas)
    valores_faltantes, estadisticas, correlaciones = _describir_dataframe(df)

    diccionario: list[EntradaDiccionarioDatos] = []
    for col in df.columns:
        entrada = DICCIONARIO_BASE.get(
            str(col),
            EntradaDiccionarioDatos(
                columna=str(col),
                tipo_dato=str(df[col].dtype),
                unidad="—",
                significado="Atributo del conjunto de datos.",
                origen="metadato",
            ),
        )
        diccionario.append(entrada)

    filas_limpias = df.replace({np.nan: None}).to_dict(orient="records") if not df.empty else []

    metadatos = {
        "tipo_dataset": tipo_dataset,
        "origen": "Dato sintético / resultado simulado",
        "version_modelo": escenario.version_modelo if escenario else SIMULATION_MODEL_VERSION,
        "poblacion_id": poblacion.id if poblacion else None,
        "semilla_poblacion": poblacion.semilla if poblacion else None,
        "escenario_id": escenario.id if escenario else None,
        "semilla_escenario": escenario.semilla if escenario else None,
        "total_filas": len(filas_limpias),
        "total_columnas": len(df.columns),
    }

    return RespuestaDataset(
        tipo_dataset=tipo_dataset,
        metadatos=metadatos,
        diccionario=diccionario,
        valores_faltantes=valores_faltantes,
        estadisticas=estadisticas,
        correlaciones=correlaciones,
        filas=filas_limpias,
    )


def exportar_dataset_csv(dataset: RespuestaDataset) -> str:
    df = pd.DataFrame(dataset.filas)
    buffer = io.StringIO()
    df.to_csv(buffer, index=False)
    return buffer.getvalue()
