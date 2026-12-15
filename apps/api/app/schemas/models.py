from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

Genero = Literal["femenino", "masculino", "no_binario"]
FrecuenciaCompra = Literal["baja", "media", "alta"]
CanalComercial = Literal["tienda_fisica", "comercio_electronico", "marketplace", "omnicanal"]
CategoriaCalzado = Literal[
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
Temporada = Literal["todo_el_ano", "verano", "invierno", "media_estacion"]
EstadoSimulacion = Literal[
    "sin_exposicion",
    "expuesto",
    "interesado",
    "considerando",
    "compra",
    "abandono",
]
TipoExperimento = Literal["base", "precio", "lanzamiento", "publicidad", "exploratorio"]
TipoDataset = Literal[
    "consumidores",
    "productos",
    "exposicion",
    "interacciones",
    "decisiones",
    "transacciones",
    "resultados",
]
EstudioML = Literal["compra_binaria", "preferencia_categoria"]
AlgoritmoML = Literal["logistic_regression", "knn", "decision_tree", "dummy"]


class ConfiguracionPoblacion(BaseModel):
    nombre: str = Field(default="Población sintética", min_length=2, max_length=80)
    preset: Literal["personalizado", "general", "joven", "deportivo"] = "general"
    tamano: int = Field(default=260, ge=20, le=5000)
    semilla: int = Field(default=42, ge=0, le=2_147_483_647)
    distribucion_genero: dict[Genero, float] = Field(
        default_factory=lambda: {"femenino": 0.49, "masculino": 0.48, "no_binario": 0.03}
    )
    edad_media: float = Field(default=32.0, ge=18.0, le=65.0)
    edad_desviacion: float = Field(default=10.5, ge=2.0, le=22.0)
    ingreso_mediano: float = Field(default=2800.0, ge=900.0, le=25000.0)
    dispersion_ingreso: float = Field(default=0.48, ge=0.15, le=1.0)
    sensibilidad_precio_media: float = Field(default=0.55, ge=0.1, le=0.9)
    pesos_frecuencia_compra: dict[FrecuenciaCompra, float] = Field(
        default_factory=lambda: {"baja": 0.30, "media": 0.50, "alta": 0.20}
    )
    pesos_estilo_vida: dict[str, float] = Field(
        default_factory=lambda: {
            "urbano": 0.34,
            "deportivo": 0.24,
            "oficina": 0.22,
            "outdoor": 0.12,
            "operativo": 0.08,
        }
    )
    pesos_canal: dict[CanalComercial, float] = Field(
        default_factory=lambda: {
            "tienda_fisica": 0.36,
            "comercio_electronico": 0.28,
            "marketplace": 0.16,
            "omnicanal": 0.20,
        }
    )


class Consumidor(BaseModel):
    id: str
    nombre_completo: str = ""
    dni: str = ""
    edad: int
    genero: Genero
    ocupacion: str
    ingreso_mensual: float
    presupuesto_calzado: float
    talla: int
    estilo_principal: CategoriaCalzado
    preferencias_estilo: list[CategoriaCalzado]
    estilo_vida: str
    actividades: list[str]
    frecuencia_compra: FrecuenciaCompra
    sensibilidad_precio: float
    importancia_comodidad: float
    importancia_durabilidad: float
    importancia_diseno: float
    importancia_marca: float
    canal_preferido: CanalComercial


class ResumenPoblacion(BaseModel):
    tamano: int
    semilla: int
    edad_media: float
    edad_mediana: float
    ingreso_medio: float
    ingreso_mediano: float
    presupuesto_medio: float
    sensibilidad_precio_media: float
    conteo_genero: dict[str, int]
    conteo_estilo: dict[str, int]
    conteo_canal: dict[str, int]
    conteo_frecuencia: dict[str, int]


class ElementoPoblacion(BaseModel):
    id: str
    nombre: str
    preset: str
    semilla: int
    tamano: int
    creado_en: str
    resumen: ResumenPoblacion


class DetallePoblacion(ElementoPoblacion):
    configuracion: ConfiguracionPoblacion
    consumidores: list[Consumidor]


class ActualizacionConsumidor(BaseModel):
    edad: int = Field(..., ge=18, le=74)
    genero: Genero
    presupuesto_calzado: float = Field(..., ge=50.0, le=5000.0)
    estilo_principal: CategoriaCalzado
    preferencias_estilo: list[CategoriaCalzado] = Field(..., min_length=1, max_length=5)
    sensibilidad_precio: float = Field(..., ge=0.05, le=0.98)
    importancia_comodidad: float = Field(..., ge=0.05, le=0.98)
    importancia_durabilidad: float = Field(..., ge=0.05, le=0.98)
    importancia_diseno: float = Field(..., ge=0.05, le=0.98)
    importancia_marca: float = Field(..., ge=0.05, le=0.98)
    canal_preferido: CanalComercial


class RespuestaEdicionConsumidor(BaseModel):
    poblacion: DetallePoblacion
    revision_creada: bool
    mensaje: str


class EntradaProducto(BaseModel):
    nombre: str = Field(..., min_length=2, max_length=90)
    categoria: CategoriaCalzado
    marca: str = Field(..., min_length=2, max_length=60)
    precio: float = Field(..., gt=0, le=5000)
    costo_unitario: float = Field(..., gt=0, le=4000)
    material: str = Field(..., min_length=2, max_length=60)
    color: str = Field(..., min_length=2, max_length=40)
    tallas_disponibles: list[int] = Field(default_factory=lambda: [37, 38, 39, 40, 41, 42, 43])
    comodidad: float = Field(..., ge=0.0, le=1.0)
    durabilidad: float = Field(..., ge=0.0, le=1.0)
    estetica: float = Field(..., ge=0.0, le=1.0)
    resistencia: float = Field(..., ge=0.0, le=1.0)
    sostenibilidad: float = Field(..., ge=0.0, le=1.0)
    temporada: Temporada = "todo_el_ano"
    canal: CanalComercial = "omnicanal"


class Producto(EntradaProducto):
    id: str
    activo: bool = True
    creado_en: str
    actualizado_en: str


class SolicitudSimulacion(BaseModel):
    nombre: str = Field(default="Escenario base", min_length=2, max_length=90)
    poblacion_id: str
    productos_ids: list[str] = Field(..., min_length=1)
    semilla: int = Field(default=101, ge=0, le=2_147_483_647)
    precios_personalizados: dict[str, float] = Field(default_factory=dict)
    descuentos: dict[str, float] = Field(default_factory=dict)
    alcance_publicidad: float = Field(default=0.45, ge=0.0, le=1.0)
    influencia_publicidad: float = Field(default=0.25, ge=0.0, le=1.0)
    categorias_objetivo_publicidad: list[CategoriaCalzado] = Field(default_factory=list)
    tipo_experimento: TipoExperimento = "base"
    escenario_padre_id: str | None = None


class EventoSimulacion(BaseModel):
    paso: int
    consumidor_id: str
    estado: EstadoSimulacion
    producto_id: str | None = None
    precio_efectivo: float | None = None
    expuesto_publicidad: bool = False


class ResultadoConsumidor(BaseModel):
    consumidor_id: str
    estado_final: EstadoSimulacion
    compro: bool
    expuesto_publicidad: bool
    producto_id: str | None = None
    categoria_producto: CategoriaCalzado | None = None
    precio_efectivo: float | None = None
    costo_unitario: float | None = None
    margen: float | None = None
    puntaje_afinidad: float
    probabilidad_compra: float


class MetricaProducto(BaseModel):
    producto_id: str
    nombre_producto: str
    categoria: CategoriaCalzado
    precio_efectivo: float
    unidades_vendidas: int
    ingresos: float
    costos: float
    margen_bruto: float
    interesados: int
    considerando: int


class MetricasSimulacion(BaseModel):
    tamano_poblacion: int
    expuestos: int
    interesados: int
    considerando: int
    compradores: int
    abandonos: int
    sin_exposicion: int
    tasa_conversion: float
    unidades_vendidas: int
    ingresos: float
    costos_totales: float
    margen_bruto: float
    porcentaje_margen_bruto: float
    embudo: list[dict[str, Any]]
    por_producto: list[MetricaProducto]
    por_segmento: list[dict[str, Any]]
    por_grupo_edad: list[dict[str, Any]]


class ElementoEscenario(BaseModel):
    id: str
    nombre: str
    poblacion_id: str
    escenario_padre_id: str | None = None
    tipo_experimento: TipoExperimento
    semilla: int
    version_modelo: str
    creado_en: str
    metricas: MetricasSimulacion


class DetalleEscenario(ElementoEscenario):
    configuracion: SolicitudSimulacion
    eventos: list[EventoSimulacion]
    resultados: list[ResultadoConsumidor]


class ComparacionEscenarios(BaseModel):
    misma_poblacion: bool
    es_exploratoria: bool
    parametros_modificados: list[str]
    advertencia: str
    escenario_a: ElementoEscenario
    escenario_b: ElementoEscenario
    diferencias: dict[str, float]


class EntradaDiccionarioDatos(BaseModel):
    columna: str
    tipo_dato: str
    unidad: str
    significado: str
    origen: Literal["pre_decision", "post_decision", "catalogo", "metadato"]


class RespuestaDataset(BaseModel):
    tipo_dataset: TipoDataset
    metadatos: dict[str, Any]
    diccionario: list[EntradaDiccionarioDatos]
    valores_faltantes: dict[str, int]
    estadisticas: list[dict[str, Any]]
    correlaciones: dict[str, Any] | None = None
    filas: list[dict[str, Any]]


class SolicitudEntrenamientoML(BaseModel):
    estudio: EstudioML
    poblacion_id: str
    escenario_id: str | None = None
    algoritmos: list[AlgoritmoML] = Field(
        default_factory=lambda: ["dummy", "logistic_regression", "knn", "decision_tree"],
        min_length=1,
    )
    proporcion_prueba: float = Field(default=0.25, ge=0.15, le=0.40)
    semilla: int = Field(default=42, ge=0, le=2_147_483_647)
    knn_vecinos: int = Field(default=7, ge=1, le=35)
    arbol_profundidad_maxima: int = Field(default=6, ge=2, le=20)
    logistica_c: float = Field(default=1.0, gt=0.01, le=20.0)
    usar_validacion_cruzada: bool = True


class RegistroPruebaML(BaseModel):
    consumidor_id: str
    real: str
    predicho: str


class MetricasPorClaseML(BaseModel):
    precision: float
    recall: float
    f1: float
    soporte: int


class MetricasModeloML(BaseModel):
    modelo_id: str
    estudio: EstudioML
    algoritmo: AlgoritmoML
    etiqueta_algoritmo: str
    accuracy: float
    precision_ponderada: float
    recall_ponderado: float
    f1_ponderado: float
    f1_macro: float
    matriz_confusion: list[list[int]]
    etiquetas: list[str]
    distribucion_clases: dict[str, int]
    tamano_entrenamiento: int
    tamano_prueba: int
    tiempo_entrenamiento_ms: float
    cv_f1_macro_media: float | None = None
    cv_f1_macro_desviacion: float | None = None
    metricas_por_clase: dict[str, MetricasPorClaseML] = Field(default_factory=dict)
    registros_prueba: list[RegistroPruebaML] = Field(default_factory=list)
    ids_entrenamiento: list[str] = Field(default_factory=list)
    ids_prueba: list[str] = Field(default_factory=list)
    advertencias: list[str]
    columnas_variables: list[str]
    columnas_excluidas: list[str]
    creado_en: str


class RespuestaEntrenamientoML(BaseModel):
    estudio: EstudioML
    poblacion_id: str
    escenario_id: str | None = None
    total_registros: int
    advertencia_validez: str
    modelos: list[MetricasModeloML]


class SolicitudPrediccionML(BaseModel):
    modelo_id: str
    consumidor_id: str | None = None
    perfil: dict[str, Any] | None = None


class RespuestaPrediccionML(BaseModel):
    modelo_id: str
    estudio: EstudioML
    algoritmo: AlgoritmoML
    etiqueta_algoritmo: str
    clase_predicha: str
    probabilidades: dict[str, float]
    variables_utilizadas: dict[str, Any]
    referencia_entrenamiento: dict[str, Any]
    advertencia_validez: str
