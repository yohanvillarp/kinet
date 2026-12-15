from __future__ import annotations

from collections import Counter
from typing import Any

import numpy as np

from app.schemas.models import (
    CanalComercial,
    CategoriaCalzado,
    ConfiguracionPoblacion,
    Consumidor,
    FrecuenciaCompra,
    Genero,
    ResumenPoblacion,
)

TODAS_LAS_CATEGORIAS: list[CategoriaCalzado] = [
    "deportivo",
    "running",
    "casual",
    "urbano",
    "formal",
    "outdoor",
    "botas",
    "sandalias",
    "trabajo",
    "especializado",
]

NOMBRES_FEMENINOS = [
    "Camila", "Valeria", "Lucía", "Sofía", "Mariana", "Andrea", "Fernanda", "Gabriela",
    "Paula", "Daniela", "Natalia", "Claudia", "Alejandra", "Fiorella", "Milagros",
    "Ximena", "Romina", "Karla", "Diana", "Jimena", "Brenda", "Paola", "Carla", "Adriana",
]

NOMBRES_MASCULINOS = [
    "Mateo", "Sebastián", "Diego", "Alejandro", "Carlos", "Luis", "Andrés", "Rodrigo",
    "Gabriel", "Martín", "Renato", "Joaquín", "Nicolás", "Bruno", "Miguel", "Jorge",
    "Fernando", "Ricardo", "César", "Gustavo", "Álvaro", "Humberto", "Sergio", "Daniel",
]

NOMBRES_NEUTROS = [
    "Alex", "Ariadna", "Cris", "Gael", "Noa", "Sasha", "Andrea", "Morgan", "Robin", "Sam",
]

APELLIDOS_PERU = [
    "Quispe", "Flores", "Sánchez", "García", "Rodríguez", "Rojas", "Vargas", "Mendoza",
    "Chávez", "Torres", "Castillo", "Salazar", "Huamán", "Gutiérrez", "Díaz", "Romero",
    "Paredes", "Espinoza", "Ramos", "Medina", "Cárdenas", "Navarro", "Delgado", "Palacios",
    "Morales", "Silva", "Cruz", "Herrera", "Vásquez", "Reyes", "Poma", "Alvarado",
]


def generar_identidad_ficticia(rng: np.random.Generator, genero: Genero, dnis_usados: set[str]) -> tuple[str, str]:
    if genero == "femenino":
        nombre = NOMBRES_FEMENINOS[int(rng.integers(0, len(NOMBRES_FEMENINOS)))]
    elif genero == "masculino":
        nombre = NOMBRES_MASCULINOS[int(rng.integers(0, len(NOMBRES_MASCULINOS)))]
    else:
        nombre = NOMBRES_NEUTROS[int(rng.integers(0, len(NOMBRES_NEUTROS)))]

    n_ap = len(APELLIDOS_PERU)
    idx1 = int(rng.integers(0, n_ap))
    idx2 = (idx1 + int(rng.integers(1, n_ap))) % n_ap
    nombre_completo = f"{nombre} {APELLIDOS_PERU[idx1]} {APELLIDOS_PERU[idx2]}"

    # DNI ficticio de 8 dígitos (rango sintético 10000000..89999999, único dentro de la población)
    while True:
        dni = f"{int(rng.integers(10_000_000, 90_000_000)):08d}"
        if dni not in dnis_usados:
            dnis_usados.add(dni)
            break
    return nombre_completo, dni

OCUPACIONES_POR_ESTILO_VIDA: dict[str, list[str]] = {
    "urbano": ["Diseñador", "Estudiante universitario", "Comunicador", "Desarrollador", "Emprendedor"],
    "deportivo": ["Entrenador", "Estudiante", "Fisioterapeuta", "Analista", "Profesional independiente"],
    "oficina": ["Contador", "Administrador", "Ingeniero", "Abogado", "Consultor"],
    "outdoor": ["Arquitecto", "Fotógrafo", "Ingeniero ambiental", "Docente", "Guía turístico"],
    "operativo": ["Técnico industrial", "Supervisor de planta", "Logística", "Electricista", "Chef"],
}

ACTIVIDADES_POR_ESTILO_VIDA: dict[str, list[str]] = {
    "urbano": ["Caminata diaria", "Transporte público", "Salidas sociales", "Trabajo híbrido"],
    "deportivo": ["Carrera 5K/10K", "Gimnasio", "Fútbol recreativo", "Ciclismo urbano"],
    "oficina": ["Jornada de oficina", "Reuniones presenciales", "Caminata moderada", "Eventos formales"],
    "outdoor": ["Senderismo", "Viajes de fin de semana", "Caminata en terreno mixto", "Campamento"],
    "operativo": ["Turnos de pie prolongados", "Trabajo en almacén", "Desplazamiento técnico", "Seguridad industrial"],
}

# Pesos probabilísticos suaves por estilo de vida (combinados con ruido individual para evitar estereotipos)
PESOS_ESTILO_POR_VIDA: dict[str, dict[CategoriaCalzado, float]] = {
    "urbano": {
        "urbano": 0.28, "casual": 0.24, "deportivo": 0.16, "sandalias": 0.08,
        "running": 0.07, "botas": 0.06, "formal": 0.05, "outdoor": 0.03,
        "trabajo": 0.02, "especializado": 0.01,
    },
    "deportivo": {
        "running": 0.30, "deportivo": 0.28, "urbano": 0.13, "casual": 0.09,
        "outdoor": 0.07, "especializado": 0.05, "sandalias": 0.04, "botas": 0.02,
        "formal": 0.01, "trabajo": 0.01,
    },
    "oficina": {
        "formal": 0.28, "casual": 0.25, "urbano": 0.14, "botas": 0.10,
        "deportivo": 0.09, "running": 0.05, "sandalias": 0.04, "outdoor": 0.02,
        "trabajo": 0.02, "especializado": 0.01,
    },
    "outdoor": {
        "outdoor": 0.32, "botas": 0.22, "running": 0.14, "deportivo": 0.11,
        "casual": 0.08, "urbano": 0.05, "sandalias": 0.03, "trabajo": 0.03,
        "especializado": 0.01, "formal": 0.01,
    },
    "operativo": {
        "trabajo": 0.35, "botas": 0.20, "deportivo": 0.13, "casual": 0.11,
        "urbano": 0.07, "outdoor": 0.06, "especializado": 0.04, "running": 0.02,
        "sandalias": 0.01, "formal": 0.01,
    },
}

PRESETS_POBLACION: dict[str, dict[str, Any]] = {
    "general": {
        "nombre": "Población general urbana (supuesto base)",
        "preset": "general",
        "tamano": 260,
        "semilla": 42,
        "distribucion_genero": {"femenino": 0.49, "masculino": 0.48, "no_binario": 0.03},
        "edad_media": 33.0,
        "edad_desviacion": 11.0,
        "ingreso_mediano": 2800.0,
        "dispersion_ingreso": 0.48,
        "sensibilidad_precio_media": 0.56,
        "pesos_frecuencia_compra": {"baja": 0.30, "media": 0.50, "alta": 0.20},
        "pesos_estilo_vida": {
            "urbano": 0.34, "deportivo": 0.22, "oficina": 0.22, "outdoor": 0.12, "operativo": 0.10,
        },
        "pesos_canal": {
            "tienda_fisica": 0.36, "comercio_electronico": 0.28, "marketplace": 0.16, "omnicanal": 0.20,
        },
    },
    "joven": {
        "nombre": "Población joven y digital (supuesto sintético)",
        "preset": "joven",
        "tamano": 260,
        "semilla": 108,
        "distribucion_genero": {"femenino": 0.48, "masculino": 0.47, "no_binario": 0.05},
        "edad_media": 23.5,
        "edad_desviacion": 4.2,
        "ingreso_mediano": 1950.0,
        "dispersion_ingreso": 0.42,
        "sensibilidad_precio_media": 0.67,
        "pesos_frecuencia_compra": {"baja": 0.20, "media": 0.48, "alta": 0.32},
        "pesos_estilo_vida": {
            "urbano": 0.48, "deportivo": 0.27, "oficina": 0.12, "outdoor": 0.08, "operativo": 0.05,
        },
        "pesos_canal": {
            "tienda_fisica": 0.18, "comercio_electronico": 0.42, "marketplace": 0.22, "omnicanal": 0.18,
        },
    },
    "deportivo": {
        "nombre": "Consumidores activos y deportivos (supuesto sintético)",
        "preset": "deportivo",
        "tamano": 260,
        "semilla": 204,
        "distribucion_genero": {"femenino": 0.46, "masculino": 0.51, "no_binario": 0.03},
        "edad_media": 29.0,
        "edad_desviacion": 8.0,
        "ingreso_mediano": 3400.0,
        "dispersion_ingreso": 0.44,
        "sensibilidad_precio_media": 0.45,
        "pesos_frecuencia_compra": {"baja": 0.15, "media": 0.47, "alta": 0.38},
        "pesos_estilo_vida": {
            "urbano": 0.18, "deportivo": 0.50, "oficina": 0.10, "outdoor": 0.18, "operativo": 0.04,
        },
        "pesos_canal": {
            "tienda_fisica": 0.26, "comercio_electronico": 0.34, "marketplace": 0.14, "omnicanal": 0.26,
        },
    },
}


def _normalizar_pesos(pesos: dict[str, float]) -> tuple[list[str], np.ndarray]:
    claves = list(pesos.keys())
    valores = np.array([max(0.0, float(pesos[k])) for k in claves], dtype=float)
    suma = float(valores.sum())
    if suma <= 0:
        valores = np.ones(len(claves), dtype=float) / len(claves)
    else:
        valores = valores / suma
    return claves, valores


def _acotar_proporcion(valor: float) -> float:
    return round(float(np.clip(valor, 0.05, 0.98)), 3)


def generar_consumidores(config: ConfiguracionPoblacion) -> tuple[list[Consumidor], ResumenPoblacion]:
    rng = np.random.default_rng(config.semilla)

    claves_g, probs_g = _normalizar_pesos(config.distribucion_genero)
    claves_f, probs_f = _normalizar_pesos(config.pesos_frecuencia_compra)
    claves_v, probs_v = _normalizar_pesos(config.pesos_estilo_vida)
    claves_c, probs_c = _normalizar_pesos(config.pesos_canal)

    generos = rng.choice(claves_g, size=config.tamano, p=probs_g)
    estilos_vida = rng.choice(claves_v, size=config.tamano, p=probs_v)
    frecuencias = rng.choice(claves_f, size=config.tamano, p=probs_f)
    canales = rng.choice(claves_c, size=config.tamano, p=probs_c)

    edades = np.clip(
        np.round(rng.normal(config.edad_media, config.edad_desviacion, size=config.tamano)),
        18,
        74,
    ).astype(int)

    factor_edad = 1.0 + 0.008 * np.clip(edades - 26, -8, 25)
    ingresos_brutos = rng.lognormal(
        mean=np.log(config.ingreso_mediano),
        sigma=config.dispersion_ingreso,
        size=config.tamano,
    ) * factor_edad
    ingresos = np.clip(np.round(ingresos_brutos / 10.0) * 10.0, 950.0, 28000.0)

    consumidores: list[Consumidor] = []
    dnis_usados: set[str] = set()
    n_cats = len(TODAS_LAS_CATEGORIAS)
    indices_cat = np.arange(n_cats)
    probs_estilo_por_vida: dict[str, np.ndarray] = {}
    for ev, mapa_ev in PESOS_ESTILO_POR_VIDA.items():
        arr = np.array(
            [0.70 * mapa_ev[cat] + 0.30 * (1.0 / n_cats) for cat in TODAS_LAS_CATEGORIAS],
            dtype=float,
        )
        arr /= arr.sum()
        probs_estilo_por_vida[ev] = arr

    for idx in range(config.tamano):
        cid = f"c-{idx + 1:04d}"
        genero: Genero = str(generos[idx])  # type: ignore[assignment]
        nombre_completo, dni = generar_identidad_ficticia(rng, genero, dnis_usados)
        estilo_vida = str(estilos_vida[idx])
        frecuencia: FrecuenciaCompra = str(frecuencias[idx])  # type: ignore[assignment]
        canal: CanalComercial = str(canales[idx])  # type: ignore[assignment]
        edad = int(edades[idx])
        ingreso = float(ingresos[idx])

        centro_talla = 38.2 if genero == "femenino" else (41.4 if genero == "masculino" else 39.8)
        talla = int(np.clip(round(rng.normal(centro_talla, 1.45)), 35, 46))

        proporcion_presupuesto = float(np.clip(rng.normal(0.095, 0.028), 0.04, 0.22))
        if frecuencia == "alta":
            proporcion_presupuesto *= 1.15
        elif frecuencia == "baja":
            proporcion_presupuesto *= 0.88
        presupuesto_calzado = round(float(np.clip(ingreso * proporcion_presupuesto, 85.0, 2200.0)), 2)

        efecto_ingreso = -0.14 * np.tanh((ingreso - config.ingreso_mediano) / max(config.ingreso_mediano, 1.0))
        sensibilidad_precio = _acotar_proporcion(
            rng.normal(config.sensibilidad_precio_media + efecto_ingreso, 0.16)
        )

        base_comodidad = 0.66 + (0.08 if estilo_vida in ("deportivo", "operativo", "outdoor") else 0.0)
        base_durabilidad = 0.60 + (0.12 if estilo_vida in ("outdoor", "operativo") else 0.0)
        base_diseno = 0.56 + (0.10 if estilo_vida in ("urbano", "oficina") else 0.0)
        base_marca = 0.44 + (0.08 if frecuencia == "alta" else 0.0)

        imp_comodidad = _acotar_proporcion(rng.normal(base_comodidad, 0.16))
        imp_durabilidad = _acotar_proporcion(rng.normal(base_durabilidad, 0.17))
        imp_diseno = _acotar_proporcion(rng.normal(base_diseno, 0.18))
        imp_marca = _acotar_proporcion(rng.normal(base_marca, 0.19))

        probs_estilo = probs_estilo_por_vida.get(estilo_vida, probs_estilo_por_vida["urbano"])
        idx_estilos = rng.choice(indices_cat, size=3, replace=False, p=probs_estilo)
        estilos_elegidos = [TODAS_LAS_CATEGORIAS[int(i)] for i in idx_estilos]
        estilo_principal: CategoriaCalzado = estilos_elegidos[0]

        ocupaciones = OCUPACIONES_POR_ESTILO_VIDA.get(estilo_vida, OCUPACIONES_POR_ESTILO_VIDA["urbano"])
        ocupacion = ocupaciones[int(rng.integers(0, len(ocupaciones)))]

        grupo_actividades = ACTIVIDADES_POR_ESTILO_VIDA.get(estilo_vida, ACTIVIDADES_POR_ESTILO_VIDA["urbano"])
        n_act = len(grupo_actividades)
        a1 = int(rng.integers(0, n_act))
        a2 = int(rng.integers(0, n_act - 1))
        if a2 >= a1:
            a2 += 1
        actividades = [grupo_actividades[a1], grupo_actividades[a2]]

        consumidores.append(
            Consumidor(
                id=cid,
                nombre_completo=nombre_completo,
                dni=dni,
                edad=edad,
                genero=genero,
                ocupacion=ocupacion,
                ingreso_mensual=round(ingreso, 2),
                presupuesto_calzado=presupuesto_calzado,
                talla=talla,
                estilo_principal=estilo_principal,
                preferencias_estilo=estilos_elegidos,
                estilo_vida=estilo_vida,
                actividades=actividades,
                frecuencia_compra=frecuencia,
                sensibilidad_precio=sensibilidad_precio,
                importancia_comodidad=imp_comodidad,
                importancia_durabilidad=imp_durabilidad,
                importancia_diseno=imp_diseno,
                importancia_marca=imp_marca,
                canal_preferido=canal,
            )
        )

    resumen = calcular_resumen_poblacion(consumidores, config.semilla)
    return consumidores, resumen


def calcular_resumen_poblacion(consumidores: list[Consumidor], semilla: int) -> ResumenPoblacion:
    if not consumidores:
        return ResumenPoblacion(
            tamano=0,
            semilla=semilla,
            edad_media=0.0,
            edad_mediana=0.0,
            ingreso_medio=0.0,
            ingreso_mediano=0.0,
            presupuesto_medio=0.0,
            sensibilidad_precio_media=0.0,
            conteo_genero={},
            conteo_estilo={},
            conteo_canal={},
            conteo_frecuencia={},
        )

    edades = np.array([c.edad for c in consumidores], dtype=float)
    ingresos = np.array([c.ingreso_mensual for c in consumidores], dtype=float)
    presupuestos = np.array([c.presupuesto_calzado for c in consumidores], dtype=float)
    sensibilidades = np.array([c.sensibilidad_precio for c in consumidores], dtype=float)

    return ResumenPoblacion(
        tamano=len(consumidores),
        semilla=semilla,
        edad_media=round(float(np.mean(edades)), 1),
        edad_mediana=round(float(np.median(edades)), 1),
        ingreso_medio=round(float(np.mean(ingresos)), 2),
        ingreso_mediano=round(float(np.median(ingresos)), 2),
        presupuesto_medio=round(float(np.mean(presupuestos)), 2),
        sensibilidad_precio_media=round(float(np.mean(sensibilidades)), 3),
        conteo_genero=dict(Counter(c.genero for c in consumidores)),
        conteo_estilo=dict(Counter(c.estilo_principal for c in consumidores)),
        conteo_canal=dict(Counter(c.canal_preferido for c in consumidores)),
        conteo_frecuencia=dict(Counter(c.frecuencia_compra for c in consumidores)),
    )
