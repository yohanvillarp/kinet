from __future__ import annotations

from app.schemas.models import ComparacionEscenarios, DetalleEscenario, ElementoEscenario


def comparar_escenarios(
    escenario_a: DetalleEscenario,
    escenario_b: DetalleEscenario,
) -> ComparacionEscenarios:
    misma_poblacion = escenario_a.poblacion_id == escenario_b.poblacion_id
    modificados: list[str] = []

    if not misma_poblacion:
        modificados.append("poblacion")
    if set(escenario_a.configuracion.productos_ids) != set(escenario_b.configuracion.productos_ids):
        modificados.append("catalogo_productos")
    if escenario_a.configuracion.precios_personalizados != escenario_b.configuracion.precios_personalizados:
        modificados.append("precios")
    if escenario_a.configuracion.descuentos != escenario_b.configuracion.descuentos:
        modificados.append("descuentos")
    if escenario_a.configuracion.alcance_publicidad != escenario_b.configuracion.alcance_publicidad:
        modificados.append("alcance_publicitario")
    if escenario_a.configuracion.influencia_publicidad != escenario_b.configuracion.influencia_publicidad:
        modificados.append("influencia_publicitaria")
    if set(escenario_a.configuracion.categorias_objetivo_publicidad) != set(
        escenario_b.configuracion.categorias_objetivo_publicidad
    ):
        modificados.append("segmentacion_publicitaria")
    if escenario_a.semilla != escenario_b.semilla:
        modificados.append("semilla")

    es_exploratoria = (not misma_poblacion) or (len(modificados) > 1)

    if es_exploratoria:
        advertencia = (
            "Comparación exploratoria: se modificaron múltiples condiciones o la población base. "
            "Las diferencias simuladas no deben atribuirse exclusivamente a un solo parámetro ni "
            "interpretarse como efecto causal comprobado en mercados reales."
        )
    else:
        advertencia = (
            "Comparación controlada sobre la misma población sintética con números aleatorios comunes (CRN). "
            "Los resultados reflejan el comportamiento del modelo de simulación, no evidencia empírica real."
        )

    ma = escenario_a.metricas
    mb = escenario_b.metricas
    diferencias = {
        "tasa_conversion": round(mb.tasa_conversion - ma.tasa_conversion, 2),
        "compradores": float(mb.compradores - ma.compradores),
        "unidades_vendidas": float(mb.unidades_vendidas - ma.unidades_vendidas),
        "ingresos": round(mb.ingresos - ma.ingresos, 2),
        "costos_totales": round(mb.costos_totales - ma.costos_totales, 2),
        "margen_bruto": round(mb.margen_bruto - ma.margen_bruto, 2),
        "porcentaje_margen_bruto": round(mb.porcentaje_margen_bruto - ma.porcentaje_margen_bruto, 2),
    }

    elem_a = ElementoEscenario(
        id=escenario_a.id,
        nombre=escenario_a.nombre,
        poblacion_id=escenario_a.poblacion_id,
        escenario_padre_id=escenario_a.escenario_padre_id,
        tipo_experimento=escenario_a.tipo_experimento,
        semilla=escenario_a.semilla,
        version_modelo=escenario_a.version_modelo,
        creado_en=escenario_a.creado_en,
        metricas=escenario_a.metricas,
    )
    elem_b = ElementoEscenario(
        id=escenario_b.id,
        nombre=escenario_b.nombre,
        poblacion_id=escenario_b.poblacion_id,
        escenario_padre_id=escenario_b.escenario_padre_id,
        tipo_experimento=escenario_b.tipo_experimento,
        semilla=escenario_b.semilla,
        version_modelo=escenario_b.version_modelo,
        creado_en=escenario_b.creado_en,
        metricas=escenario_b.metricas,
    )

    return ComparacionEscenarios(
        misma_poblacion=misma_poblacion,
        es_exploratoria=es_exploratoria,
        parametros_modificados=modificados,
        advertencia=advertencia,
        escenario_a=elem_a,
        escenario_b=elem_b,
        diferencias=diferencias,
    )
