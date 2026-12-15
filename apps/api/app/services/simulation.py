from __future__ import annotations

import hashlib
import math
from collections import defaultdict

import numpy as np

from app.schemas.models import (
    Consumidor,
    EventoSimulacion,
    MetricaProducto,
    MetricasSimulacion,
    Producto,
    ResultadoConsumidor,
    SolicitudSimulacion,
)


def _generador_por_consumidor(semilla_escenario: int, consumidor_id: str) -> np.random.Generator:
    """Números aleatorios comunes (CRN) por consumidor para aislar el efecto entre escenarios."""
    resumen = hashlib.sha256(f"{semilla_escenario}:{consumidor_id}".encode("utf-8")).digest()
    semilla_entera = int.from_bytes(resumen[:8], "little")
    return np.random.default_rng(semilla_entera)


def _sigmoide(x: float) -> float:
    x_acotado = -12.0 if x < -12.0 else (12.0 if x > 12.0 else x)
    return 1.0 / (1.0 + math.exp(-x_acotado))


def _grupo_edad(edad: int) -> str:
    if edad < 25:
        return "18-24"
    if edad < 35:
        return "25-34"
    if edad < 45:
        return "35-44"
    if edad < 55:
        return "45-54"
    return "55+"


def _calcular_precio_efectivo(producto: Producto, solicitud: SolicitudSimulacion) -> float:
    precio_base = float(solicitud.precios_personalizados.get(producto.id, producto.precio))
    descuento = float(np.clip(solicitud.descuentos.get(producto.id, 0.0), 0.0, 0.8))
    return round(max(1.0, precio_base * (1.0 - descuento)), 2)


def _calcular_afinidad_producto(
    consumidor: Consumidor,
    producto: Producto,
    precio_efectivo: float,
    expuesto_publicidad: bool,
    influencia_publicidad: float,
) -> tuple[float, float]:
    """
    Función probabilística de utilidad comercial (supuesto de simulación, no evidencia empírica real).
    Combina afinidad de estilo, atributos percibidos, disponibilidad de talla, presión de precio
    sobre presupuesto individual, canal y exposición publicitaria.
    """
    if producto.categoria == consumidor.estilo_principal:
        puntaje_estilo = 0.36
    elif producto.categoria in consumidor.preferencias_estilo:
        puntaje_estilo = 0.21
    else:
        puntaje_estilo = 0.04

    suma_pesos = (
        consumidor.importancia_comodidad
        + consumidor.importancia_durabilidad
        + consumidor.importancia_diseno
        + 0.4 * consumidor.importancia_marca
    )
    puntaje_atributos = (
        consumidor.importancia_comodidad * producto.comodidad
        + consumidor.importancia_durabilidad * producto.durabilidad
        + consumidor.importancia_diseno * producto.estetica
        + 0.4 * consumidor.importancia_marca * ((producto.resistencia + producto.sostenibilidad) / 2.0)
    ) / max(suma_pesos, 0.01)

    bono_canal = (
        0.07
        if (
            producto.canal == consumidor.canal_preferido
            or producto.canal == "omnicanal"
            or consumidor.canal_preferido == "omnicanal"
        )
        else 0.0
    )

    talla_disponible = consumidor.talla in producto.tallas_disponibles
    penalizacion_talla = 0.0 if talla_disponible else -0.55

    razon_precio = precio_efectivo / max(consumidor.presupuesto_calzado, 50.0)
    presion_precio = -0.68 * consumidor.sensibilidad_precio * max(0.0, razon_precio - 0.85)
    bono_valor = 0.14 * max(0.0, 1.0 - razon_precio) * (0.5 + 0.5 * consumidor.sensibilidad_precio)
    bono_publicidad = (0.18 * influencia_publicidad) if expuesto_publicidad else 0.0

    afinidad_bruta = (
        0.45 * puntaje_estilo
        + 0.45 * puntaje_atributos
        + bono_canal
        + bono_valor
        + bono_publicidad
        + penalizacion_talla
    )
    afinidad = 0.02 if afinidad_bruta < 0.02 else (0.98 if afinidad_bruta > 0.98 else afinidad_bruta)

    ajuste_frecuencia = (
        0.22 if consumidor.frecuencia_compra == "alta" else (-0.22 if consumidor.frecuencia_compra == "baja" else 0.0)
    )
    logit = 3.1 * (afinidad - 0.44) + presion_precio + ajuste_frecuencia
    prob_bruta = _sigmoide(logit)
    probabilidad_compra = 0.02 if prob_bruta < 0.02 else (0.92 if prob_bruta > 0.92 else prob_bruta)
    return round(afinidad, 4), round(probabilidad_compra, 4)


def ejecutar_simulacion_mercado(
    consumidores: list[Consumidor],
    productos: list[Producto],
    solicitud: SolicitudSimulacion,
) -> tuple[list[EventoSimulacion], list[ResultadoConsumidor], MetricasSimulacion]:
    """
    Ejecuta una simulación comercial en 5 etapas discretas:
      Paso 0: sin_exposicion
      Paso 1: expuesto (orgánico o publicitario)
      Paso 2: interesado o abandono
      Paso 3: considerando o abandono
      Paso 4: compra o abandono
    """
    eventos: list[EventoSimulacion] = []
    resultados: list[ResultadoConsumidor] = []

    mapa_productos = {p.id: p for p in productos}
    precios_efectivos = {p.id: _calcular_precio_efectivo(p, solicitud) for p in productos}

    interesados_prod: dict[str, int] = defaultdict(int)
    considerando_prod: dict[str, int] = defaultdict(int)
    unidades_prod: dict[str, int] = defaultdict(int)

    stats_segmento: dict[str, dict[str, float]] = defaultdict(
        lambda: {"consumidores": 0, "compradores": 0, "ingresos": 0.0}
    )
    stats_edad: dict[str, dict[str, float]] = defaultdict(
        lambda: {"consumidores": 0, "compradores": 0, "ingresos": 0.0}
    )

    expuestos = 0
    interesados = 0
    considerando = 0
    compradores = 0
    abandonos = 0
    sin_exposicion = 0

    for consumidor in consumidores:
        rng = _generador_por_consumidor(solicitud.semilla, consumidor.id)
        u_pub = float(rng.random())
        u_org = float(rng.random())
        u_int = float(rng.random())
        u_cons = float(rng.random())
        u_comp = float(rng.random())
        ruido_productos = rng.normal(0.0, 0.045, size=len(productos))

        eventos.append(
            EventoSimulacion(
                paso=0,
                consumidor_id=consumidor.id,
                estado="sin_exposicion",
                producto_id=None,
                precio_efectivo=None,
                expuesto_publicidad=False,
            )
        )

        coincide_objetivo = (
            not solicitud.categorias_objetivo_publicidad
            or consumidor.estilo_principal in solicitud.categorias_objetivo_publicidad
            or any(s in solicitud.categorias_objetivo_publicidad for s in consumidor.preferencias_estilo)
        )
        alcance_efectivo = solicitud.alcance_publicidad * (1.15 if coincide_objetivo else 0.45)
        expuesto_publicidad = u_pub < min(0.98, alcance_efectivo)

        base_organica = 0.42 + min(0.28, 0.04 * len(productos))
        if consumidor.frecuencia_compra == "alta":
            base_organica += 0.12
        elif consumidor.frecuencia_compra == "baja":
            base_organica -= 0.10
        esta_expuesto = expuesto_publicidad or (u_org < np.clip(base_organica, 0.15, 0.92))

        stats_segmento[consumidor.estilo_vida]["consumidores"] += 1
        grupo = _grupo_edad(consumidor.edad)
        stats_edad[grupo]["consumidores"] += 1

        if not esta_expuesto:
            sin_exposicion += 1
            resultados.append(
                ResultadoConsumidor(
                    consumidor_id=consumidor.id,
                    estado_final="sin_exposicion",
                    compro=False,
                    expuesto_publicidad=False,
                    puntaje_afinidad=0.0,
                    probabilidad_compra=0.0,
                )
            )
            continue

        expuestos += 1

        mejor_producto = productos[0]
        mejor_afinidad = -1.0
        mejor_prob = 0.0
        mejor_ruidoso = -99.0

        for idx_p, prod in enumerate(productos):
            afin, prob = _calcular_afinidad_producto(
                consumidor=consumidor,
                producto=prod,
                precio_efectivo=precios_efectivos[prod.id],
                expuesto_publicidad=expuesto_publicidad,
                influencia_publicidad=solicitud.influencia_publicidad,
            )
            valor_ruidoso = afin + float(ruido_productos[idx_p])
            if valor_ruidoso > mejor_ruidoso:
                mejor_ruidoso = valor_ruidoso
                mejor_producto = prod
                mejor_afinidad = afin
                mejor_prob = prob

        precio_ef = precios_efectivos[mejor_producto.id]

        eventos.append(
            EventoSimulacion(
                paso=1,
                consumidor_id=consumidor.id,
                estado="expuesto",
                producto_id=mejor_producto.id,
                precio_efectivo=precio_ef,
                expuesto_publicidad=expuesto_publicidad,
            )
        )

        prob_interes = float(np.clip(0.25 + 0.85 * mejor_afinidad, 0.08, 0.95))
        if u_int >= prob_interes:
            abandonos += 1
            eventos.append(
                EventoSimulacion(
                    paso=2,
                    consumidor_id=consumidor.id,
                    estado="abandono",
                    producto_id=mejor_producto.id,
                    precio_efectivo=precio_ef,
                    expuesto_publicidad=expuesto_publicidad,
                )
            )
            resultados.append(
                ResultadoConsumidor(
                    consumidor_id=consumidor.id,
                    estado_final="abandono",
                    compro=False,
                    expuesto_publicidad=expuesto_publicidad,
                    producto_id=mejor_producto.id,
                    categoria_producto=mejor_producto.categoria,
                    precio_efectivo=precio_ef,
                    costo_unitario=mejor_producto.costo_unitario,
                    margen=None,
                    puntaje_afinidad=mejor_afinidad,
                    probabilidad_compra=mejor_prob,
                )
            )
            continue

        interesados += 1
        interesados_prod[mejor_producto.id] += 1
        eventos.append(
            EventoSimulacion(
                paso=2,
                consumidor_id=consumidor.id,
                estado="interesado",
                producto_id=mejor_producto.id,
                precio_efectivo=precio_ef,
                expuesto_publicidad=expuesto_publicidad,
            )
        )

        prob_consideracion = float(np.clip(0.32 + 0.72 * mejor_prob, 0.12, 0.95))
        if u_cons >= prob_consideracion:
            abandonos += 1
            eventos.append(
                EventoSimulacion(
                    paso=3,
                    consumidor_id=consumidor.id,
                    estado="abandono",
                    producto_id=mejor_producto.id,
                    precio_efectivo=precio_ef,
                    expuesto_publicidad=expuesto_publicidad,
                )
            )
            resultados.append(
                ResultadoConsumidor(
                    consumidor_id=consumidor.id,
                    estado_final="abandono",
                    compro=False,
                    expuesto_publicidad=expuesto_publicidad,
                    producto_id=mejor_producto.id,
                    categoria_producto=mejor_producto.categoria,
                    precio_efectivo=precio_ef,
                    costo_unitario=mejor_producto.costo_unitario,
                    margen=None,
                    puntaje_afinidad=mejor_afinidad,
                    probabilidad_compra=mejor_prob,
                )
            )
            continue

        considerando += 1
        considerando_prod[mejor_producto.id] += 1
        eventos.append(
            EventoSimulacion(
                paso=3,
                consumidor_id=consumidor.id,
                estado="considerando",
                producto_id=mejor_producto.id,
                precio_efectivo=precio_ef,
                expuesto_publicidad=expuesto_publicidad,
            )
        )

        if u_comp < mejor_prob:
            compradores += 1
            unidades_prod[mejor_producto.id] += 1
            margen = round(precio_ef - mejor_producto.costo_unitario, 2)
            stats_segmento[consumidor.estilo_vida]["compradores"] += 1
            stats_segmento[consumidor.estilo_vida]["ingresos"] += precio_ef
            stats_edad[grupo]["compradores"] += 1
            stats_edad[grupo]["ingresos"] += precio_ef

            eventos.append(
                EventoSimulacion(
                    paso=4,
                    consumidor_id=consumidor.id,
                    estado="compra",
                    producto_id=mejor_producto.id,
                    precio_efectivo=precio_ef,
                    expuesto_publicidad=expuesto_publicidad,
                )
            )
            resultados.append(
                ResultadoConsumidor(
                    consumidor_id=consumidor.id,
                    estado_final="compra",
                    compro=True,
                    expuesto_publicidad=expuesto_publicidad,
                    producto_id=mejor_producto.id,
                    categoria_producto=mejor_producto.categoria,
                    precio_efectivo=precio_ef,
                    costo_unitario=mejor_producto.costo_unitario,
                    margen=margen,
                    puntaje_afinidad=mejor_afinidad,
                    probabilidad_compra=mejor_prob,
                )
            )
        else:
            abandonos += 1
            eventos.append(
                EventoSimulacion(
                    paso=4,
                    consumidor_id=consumidor.id,
                    estado="abandono",
                    producto_id=mejor_producto.id,
                    precio_efectivo=precio_ef,
                    expuesto_publicidad=expuesto_publicidad,
                )
            )
            resultados.append(
                ResultadoConsumidor(
                    consumidor_id=consumidor.id,
                    estado_final="abandono",
                    compro=False,
                    expuesto_publicidad=expuesto_publicidad,
                    producto_id=mejor_producto.id,
                    categoria_producto=mejor_producto.categoria,
                    precio_efectivo=precio_ef,
                    costo_unitario=mejor_producto.costo_unitario,
                    margen=None,
                    puntaje_afinidad=mejor_afinidad,
                    probabilidad_compra=mejor_prob,
                )
            )

    por_producto: list[MetricaProducto] = []
    ingresos_totales = 0.0
    costos_totales = 0.0

    for pid, prod in mapa_productos.items():
        unidades = unidades_prod[pid]
        pe = precios_efectivos[pid]
        ing = round(unidades * pe, 2)
        cos = round(unidades * prod.costo_unitario, 2)
        mb = round(ing - cos, 2)
        ingresos_totales += ing
        costos_totales += cos
        por_producto.append(
            MetricaProducto(
                producto_id=pid,
                nombre_producto=prod.nombre,
                categoria=prod.categoria,
                precio_efectivo=pe,
                unidades_vendidas=unidades,
                ingresos=ing,
                costos=cos,
                margen_bruto=mb,
                interesados=interesados_prod[pid],
                considerando=considerando_prod[pid],
            )
        )

    ingresos_totales = round(ingresos_totales, 2)
    costos_totales = round(costos_totales, 2)
    margen_bruto = round(ingresos_totales - costos_totales, 2)
    n_pob = max(len(consumidores), 1)
    tasa_conversion = round((compradores / n_pob) * 100.0, 2)
    porcentaje_margen = round((margen_bruto / ingresos_totales) * 100.0, 2) if ingresos_totales > 0 else 0.0

    por_segmento = [
        {
            "segmento": seg,
            "consumidores": int(vals["consumidores"]),
            "compradores": int(vals["compradores"]),
            "tasa_conversion": round((vals["compradores"] / max(vals["consumidores"], 1)) * 100.0, 2),
            "ingresos": round(vals["ingresos"], 2),
        }
        for seg, vals in sorted(stats_segmento.items())
    ]

    orden_edad = ["18-24", "25-34", "35-44", "45-54", "55+"]
    por_grupo_edad = [
        {
            "grupo_edad": g,
            "consumidores": int(stats_edad[g]["consumidores"]),
            "compradores": int(stats_edad[g]["compradores"]),
            "tasa_conversion": round((stats_edad[g]["compradores"] / max(stats_edad[g]["consumidores"], 1)) * 100.0, 2),
            "ingresos": round(stats_edad[g]["ingresos"], 2),
        }
        for g in orden_edad
        if g in stats_edad
    ]

    embudo = [
        {"etapa": "Población total", "cantidad": len(consumidores)},
        {"etapa": "Expuestos", "cantidad": expuestos},
        {"etapa": "Interesados", "cantidad": interesados},
        {"etapa": "Considerando", "cantidad": considerando},
        {"etapa": "Compradores", "cantidad": compradores},
    ]

    metricas = MetricasSimulacion(
        tamano_poblacion=len(consumidores),
        expuestos=expuestos,
        interesados=interesados,
        considerando=considerando,
        compradores=compradores,
        abandonos=abandonos,
        sin_exposicion=sin_exposicion,
        tasa_conversion=tasa_conversion,
        unidades_vendidas=compradores,
        ingresos=ingresos_totales,
        costos_totales=costos_totales,
        margen_bruto=margen_bruto,
        porcentaje_margen_bruto=porcentaje_margen,
        embudo=embudo,
        por_producto=sorted(por_producto, key=lambda x: x.unidades_vendidas, reverse=True),
        por_segmento=por_segmento,
        por_grupo_edad=por_grupo_edad,
    )

    return eventos, resultados, metricas
