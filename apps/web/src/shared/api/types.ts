export type Gender = 'femenino' | 'masculino' | 'no_binario'
export type PurchaseFrequency = 'baja' | 'media' | 'alta'
export type Channel = 'tienda_fisica' | 'comercio_electronico' | 'marketplace' | 'omnicanal'
export type FootwearCategory =
  | 'deportivo'
  | 'running'
  | 'casual'
  | 'urbano'
  | 'formal'
  | 'outdoor'
  | 'botas'
  | 'sandalias'
  | 'trabajo'
  | 'especializado'
export type Season = 'todo_el_ano' | 'verano' | 'invierno' | 'media_estacion'
export type SimulationState =
  | 'sin_exposicion'
  | 'expuesto'
  | 'interesado'
  | 'considerando'
  | 'compra'
  | 'abandono'
export type ExperimentType = 'base' | 'precio' | 'lanzamiento' | 'publicidad' | 'exploratorio'
export type DatasetType =
  | 'consumidores'
  | 'productos'
  | 'exposicion'
  | 'interacciones'
  | 'decisiones'
  | 'transacciones'
  | 'resultados'
export type MLStudy = 'compra_binaria' | 'preferencia_categoria'
export type MLAlgorithm = 'logistic_regression' | 'knn' | 'decision_tree' | 'dummy'

export interface PopulationConfig {
  nombre: string
  preset: 'personalizado' | 'general' | 'joven' | 'deportivo'
  tamano: number
  semilla: number
  distribucion_genero: Record<Gender, number>
  edad_media: number
  edad_desviacion: number
  ingreso_mediano: number
  dispersion_ingreso: number
  sensibilidad_precio_media: number
  pesos_frecuencia_compra: Record<PurchaseFrequency, number>
  pesos_estilo_vida: Record<string, number>
  pesos_canal: Record<Channel, number>
}

export interface Consumer {
  id: string
  nombre_completo: string
  dni: string
  edad: number
  genero: Gender
  ocupacion: string
  ingreso_mensual: number
  presupuesto_calzado: number
  talla: number
  estilo_principal: FootwearCategory
  preferencias_estilo: FootwearCategory[]
  estilo_vida: string
  actividades: string[]
  frecuencia_compra: PurchaseFrequency
  sensibilidad_precio: number
  importancia_comodidad: number
  importancia_durabilidad: number
  importancia_diseno: number
  importancia_marca: number
  canal_preferido: Channel
}

export interface PopulationSummary {
  tamano: number
  semilla: number
  edad_media: number
  edad_mediana: number
  ingreso_medio: number
  ingreso_mediano: number
  presupuesto_medio: number
  sensibilidad_precio_media: number
  conteo_genero: Record<string, number>
  conteo_estilo: Record<string, number>
  conteo_canal: Record<string, number>
  conteo_frecuencia: Record<string, number>
}

export interface PopulationListItem {
  id: string
  nombre: string
  preset: string
  semilla: number
  tamano: number
  creado_en: string
  resumen: PopulationSummary
}

export interface PopulationDetail extends PopulationListItem {
  configuracion: PopulationConfig
  consumidores: Consumer[]
}

export interface ConsumerUpdateInput {
  edad: number
  genero: Gender
  presupuesto_calzado: number
  estilo_principal: FootwearCategory
  preferencias_estilo: FootwearCategory[]
  sensibilidad_precio: number
  importancia_comodidad: number
  importancia_durabilidad: number
  importancia_diseno: number
  importancia_marca: number
  canal_preferido: Channel
}

export interface ConsumerEditResponse {
  poblacion: PopulationDetail
  revision_creada: boolean
  mensaje: string
}

export interface ProductInput {
  nombre: string
  categoria: FootwearCategory
  marca: string
  precio: number
  costo_unitario: number
  material: string
  color: string
  tallas_disponibles: number[]
  comodidad: number
  durabilidad: number
  estetica: number
  resistencia: number
  sostenibilidad: number
  temporada: Season
  canal: Channel
}

export interface Product extends ProductInput {
  id: string
  activo: boolean
  creado_en: string
  actualizado_en: string
}

export interface SimulationRequest {
  nombre: string
  poblacion_id: string
  productos_ids: string[]
  semilla: number
  precios_personalizados: Record<string, number>
  descuentos: Record<string, number>
  alcance_publicidad: number
  influencia_publicidad: number
  categorias_objetivo_publicidad: FootwearCategory[]
  tipo_experimento: ExperimentType
  escenario_padre_id?: string | null
}

export interface SimulationEvent {
  paso: number
  consumidor_id: string
  estado: SimulationState
  producto_id: string | null
  precio_efectivo: number | null
  expuesto_publicidad: boolean
}

export interface ConsumerOutcome {
  consumidor_id: string
  estado_final: SimulationState
  compro: boolean
  expuesto_publicidad: boolean
  producto_id: string | null
  categoria_producto: FootwearCategory | null
  precio_efectivo: number | null
  costo_unitario: number | null
  margen: number | null
  puntaje_afinidad: number
  probabilidad_compra: number
}

export interface ProductMetric {
  producto_id: string
  nombre_producto: string
  categoria: FootwearCategory
  precio_efectivo: number
  unidades_vendidas: number
  ingresos: number
  costos: number
  margen_bruto: number
  interesados: number
  considerando: number
}

export interface SimulationMetrics {
  tamano_poblacion: number
  expuestos: number
  interesados: number
  considerando: number
  compradores: number
  abandonos: number
  sin_exposicion: number
  tasa_conversion: number
  unidades_vendidas: number
  ingresos: number
  costos_totales: number
  margen_bruto: number
  porcentaje_margen_bruto: number
  embudo: Array<{ etapa: string; cantidad: number }>
  por_producto: ProductMetric[]
  por_segmento: Array<{
    segmento: string
    consumidores: number
    compradores: number
    tasa_conversion: number
    ingresos: number
  }>
  por_grupo_edad: Array<{
    grupo_edad: string
    consumidores: number
    compradores: number
    tasa_conversion: number
    ingresos: number
  }>
}

export interface ScenarioListItem {
  id: string
  nombre: string
  poblacion_id: string
  escenario_padre_id: string | null
  tipo_experimento: ExperimentType
  semilla: number
  version_modelo: string
  creado_en: string
  metricas: SimulationMetrics
}

export interface ScenarioDetail extends ScenarioListItem {
  configuracion: SimulationRequest
  eventos: SimulationEvent[]
  resultados: ConsumerOutcome[]
}

export interface ScenarioComparison {
  misma_poblacion: boolean
  es_exploratoria: boolean
  parametros_modificados: string[]
  advertencia: string
  escenario_a: ScenarioListItem
  escenario_b: ScenarioListItem
  diferencias: Record<string, number>
}

export interface DataDictionaryEntry {
  columna: string
  tipo_dato: string
  unidad: string
  significado: string
  origen: 'pre_decision' | 'post_decision' | 'catalogo' | 'metadato'
}

export interface DatasetResponse {
  tipo_dataset: DatasetType
  metadatos: Record<string, string | number | null>
  diccionario: DataDictionaryEntry[]
  valores_faltantes: Record<string, number>
  estadisticas: Array<Record<string, string | number>>
  correlaciones: { columnas: string[]; valores: Array<[number, number, number]> } | null
  filas: Array<Record<string, string | number | boolean | null>>
}

export interface MLTrainRequest {
  estudio: MLStudy
  poblacion_id: string
  escenario_id?: string | null
  algoritmos: MLAlgorithm[]
  proporcion_prueba: number
  semilla: number
  knn_vecinos: number
  arbol_profundidad_maxima: number
  logistica_c: number
  usar_validacion_cruzada: boolean
}

export interface MLTestRecord {
  consumidor_id: string
  real: string
  predicho: string
}

export interface MLClassMetrics {
  precision: number
  recall: number
  f1: number
  soporte: number
}

export interface MLModelMetrics {
  modelo_id: string
  estudio: MLStudy
  algoritmo: MLAlgorithm
  etiqueta_algoritmo: string
  accuracy: number
  precision_ponderada: number
  recall_ponderado: number
  f1_ponderado: number
  f1_macro: number
  matriz_confusion: number[][]
  etiquetas: string[]
  distribucion_clases: Record<string, number>
  tamano_entrenamiento: number
  tamano_prueba: number
  tiempo_entrenamiento_ms: number
  cv_f1_macro_media: number | null
  cv_f1_macro_desviacion: number | null
  metricas_por_clase?: Record<string, MLClassMetrics>
  registros_prueba?: MLTestRecord[]
  ids_entrenamiento?: string[]
  ids_prueba?: string[]
  advertencias: string[]
  columnas_variables: string[]
  columnas_excluidas: string[]
  creado_en: string
}

export interface MLTrainResponse {
  estudio: MLStudy
  poblacion_id: string
  escenario_id: string | null
  total_registros: number
  advertencia_validez: string
  modelos: MLModelMetrics[]
}

export interface MLPredictRequest {
  modelo_id: string
  consumidor_id?: string | null
  perfil?: Record<string, unknown> | null
}

export interface MLPredictResponse {
  modelo_id: string
  estudio: MLStudy
  algoritmo: MLAlgorithm
  etiqueta_algoritmo: string
  clase_predicha: string
  probabilidades: Record<string, number>
  variables_utilizadas: Record<string, unknown>
  referencia_entrenamiento: Record<string, string | null>
  advertencia_validez: string
}
