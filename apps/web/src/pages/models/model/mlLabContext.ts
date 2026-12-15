import type {
  FootwearCategory,
  MLAlgorithm,
  MLModelMetrics,
  MLStudy,
  PopulationDetail,
  PopulationListItem,
  ScenarioDetail,
  ScenarioListItem,
} from '@/shared/api'
import { CATEGORY_LABELS, CHANNEL_LABELS, GENDER_LABELS } from '@/shared/lib'

export interface AlgorithmInfo {
  value: MLAlgorithm
  label: string
  short: string
  purpose: string
  technicalClass: string
  needsScaling: boolean
}

export const ALGORITHM_CATALOG: AlgorithmInfo[] = [
  {
    value: 'dummy',
    label: 'Línea base',
    short: 'Línea base',
    purpose: 'Predice siempre la clase mayoritaria para fijar el mínimo exigible.',
    technicalClass: 'DummyClassifier(strategy="most_frequent")',
    needsScaling: false,
  },
  {
    value: 'logistic_regression',
    label: 'Regresión logística',
    short: 'Logística',
    purpose: 'Modelo lineal interpretable que estima probabilidades calibradas por clase.',
    technicalClass: 'LogisticRegression(max_iter=1000)',
    needsScaling: true,
  },
  {
    value: 'knn',
    label: 'K-Vecinos cercanos (KNN)',
    short: 'KNN',
    purpose: 'Clasifica comparando cada perfil con los k consumidores más similares.',
    technicalClass: 'KNeighborsClassifier(n_neighbors=k)',
    needsScaling: true,
  },
  {
    value: 'decision_tree',
    label: 'Árbol de decisión',
    short: 'Árbol',
    purpose: 'Aprende reglas jerárquicas no lineales sobre atributos del consumidor.',
    technicalClass: 'DecisionTreeClassifier(min_samples_leaf=2)',
    needsScaling: false,
  },
]

export interface PredictorFieldSpec {
  key: string
  label: string
  kind: 'number' | 'proportion' | 'select'
  unit?: string
  min?: number
  max?: number
  step?: number
  options?: Array<{ value: string; label: string }>
  defaultValue: number | string
}

export const PREDICTOR_SPECS: Record<string, PredictorFieldSpec> = {
  edad: { key: 'edad', label: 'Edad', kind: 'number', unit: 'años', min: 18, max: 74, step: 1, defaultValue: 30 },
  ingreso_mensual: {
    key: 'ingreso_mensual',
    label: 'Ingreso mensual',
    kind: 'number',
    unit: 'S/',
    min: 950,
    max: 15000,
    step: 50,
    defaultValue: 2800,
  },
  presupuesto_calzado: {
    key: 'presupuesto_calzado',
    label: 'Presupuesto de calzado',
    kind: 'number',
    unit: 'S/',
    min: 85,
    max: 1500,
    step: 10,
    defaultValue: 260,
  },
  talla: { key: 'talla', label: 'Talla', kind: 'number', unit: 'EU', min: 35, max: 46, step: 1, defaultValue: 40 },
  sensibilidad_precio: {
    key: 'sensibilidad_precio',
    label: 'Sensibilidad al precio',
    kind: 'proportion',
    min: 0.05,
    max: 0.98,
    step: 0.05,
    defaultValue: 0.55,
  },
  importancia_comodidad: {
    key: 'importancia_comodidad',
    label: 'Importancia de comodidad',
    kind: 'proportion',
    min: 0.05,
    max: 0.98,
    step: 0.05,
    defaultValue: 0.7,
  },
  importancia_durabilidad: {
    key: 'importancia_durabilidad',
    label: 'Importancia de durabilidad',
    kind: 'proportion',
    min: 0.05,
    max: 0.98,
    step: 0.05,
    defaultValue: 0.65,
  },
  importancia_diseno: {
    key: 'importancia_diseno',
    label: 'Importancia de diseño',
    kind: 'proportion',
    min: 0.05,
    max: 0.98,
    step: 0.05,
    defaultValue: 0.6,
  },
  importancia_marca: {
    key: 'importancia_marca',
    label: 'Importancia de marca',
    kind: 'proportion',
    min: 0.05,
    max: 0.98,
    step: 0.05,
    defaultValue: 0.45,
  },
  genero: {
    key: 'genero',
    label: 'Género declarado',
    kind: 'select',
    options: Object.entries(GENDER_LABELS).map(([value, label]) => ({ value, label })),
    defaultValue: 'femenino',
  },
  estilo_vida: {
    key: 'estilo_vida',
    label: 'Estilo de vida',
    kind: 'select',
    options: [
      { value: 'urbano', label: 'Urbano' },
      { value: 'deportivo', label: 'Deportivo' },
      { value: 'oficina', label: 'Oficina' },
      { value: 'outdoor', label: 'Outdoor' },
      { value: 'operativo', label: 'Operativo' },
    ],
    defaultValue: 'urbano',
  },
  frecuencia_compra: {
    key: 'frecuencia_compra',
    label: 'Frecuencia de compra',
    kind: 'select',
    options: [
      { value: 'baja', label: 'Baja' },
      { value: 'media', label: 'Media' },
      { value: 'alta', label: 'Alta' },
    ],
    defaultValue: 'media',
  },
  canal_preferido: {
    key: 'canal_preferido',
    label: 'Canal comercial',
    kind: 'select',
    options: Object.entries(CHANNEL_LABELS).map(([value, label]) => ({ value, label })),
    defaultValue: 'comercio_electronico',
  },
  estilo_principal: {
    key: 'estilo_principal',
    label: 'Categoría preferida',
    kind: 'select',
    options: (Object.keys(CATEGORY_LABELS) as FootwearCategory[]).map((value) => ({
      value,
      label: CATEGORY_LABELS[value],
    })),
    defaultValue: 'casual',
  },
  expuesto_publicidad: {
    key: 'expuesto_publicidad',
    label: 'Expuesto a publicidad',
    kind: 'select',
    options: [
      { value: 'si', label: 'Sí' },
      { value: 'no', label: 'No' },
    ],
    defaultValue: 'si',
  },
}

export function formatTargetClass(cls: string): string {
  if (cls === 'compra') return 'Compra'
  if (cls === 'no_compra') return 'No compra'
  return CATEGORY_LABELS[cls] ?? cls
}

export interface ModelRecommendation {
  model: MLModelMetrics | null
  basis: 'cv' | 'none'
  conclusive: boolean
  summary: string
}

/**
 * Recommends a model strictly using training cross-validation F1 macro when available,
 * never cherry-picking on the test set, and avoids overclaiming small differences (< 2 pp).
 */
export function selectRecommendedModel(models: MLModelMetrics[]): ModelRecommendation {
  const candidates = models.filter((m) => m.algoritmo !== 'dummy')
  if (candidates.length === 0) {
    return {
      model: null,
      basis: 'none',
      conclusive: false,
      summary: 'Incluye al menos un algoritmo además de la línea base para comparar.',
    }
  }

  const withCv = candidates.filter((m) => m.cv_f1_macro_media !== null)
  if (withCv.length === 0) {
    return {
      model: null,
      basis: 'none',
      conclusive: false,
      summary: 'Activa validación cruzada en Entrenamiento para seleccionar el modelo sin sesgar el conjunto de prueba.',
    }
  }

  const sorted = [...withCv].sort((a, b) => (b.cv_f1_macro_media ?? 0) - (a.cv_f1_macro_media ?? 0))
  const best = sorted[0]
  const runnerUp = sorted[1] ?? null
  const bestScore = best.cv_f1_macro_media ?? 0
  const gap = runnerUp ? bestScore - (runnerUp.cv_f1_macro_media ?? 0) : 1

  const dummy = models.find((m) => m.algoritmo === 'dummy')
  const dummyScore = dummy?.cv_f1_macro_media ?? dummy?.f1_macro ?? 0
  if (bestScore <= dummyScore + 0.01) {
    return {
      model: best,
      basis: 'cv',
      conclusive: false,
      summary: `Ningún algoritmo supera con claridad la línea base en validación cruzada (mejor CV F1 macro ${(bestScore * 100).toFixed(1)}%).`,
    }
  }

  if (runnerUp && gap < 0.02) {
    return {
      model: best,
      basis: 'cv',
      conclusive: false,
      summary: `${best.etiqueta_algoritmo} y ${runnerUp.etiqueta_algoritmo} obtienen desempeño muy cercano en CV F1 macro (diferencia ${(gap * 100).toFixed(1)} pp); no hay superioridad concluyente.`,
    }
  }

  return {
    model: best,
    basis: 'cv',
    conclusive: true,
    summary: `${best.etiqueta_algoritmo} lidera en validación cruzada con CV F1 macro ${(bestScore * 100).toFixed(1)}%${best.cv_f1_macro_desviacion !== null ? ` (±${(best.cv_f1_macro_desviacion * 100).toFixed(1)} pp)` : ''}.`,
  }
}

export interface StatisticalFinding {
  id: string
  tone: 'neutral' | 'attention' | 'positive'
  title: string
  detail: string
}

export function detectStatisticalFindings(
  models: MLModelMetrics[],
  selectedModel: MLModelMetrics | null,
): StatisticalFinding[] {
  if (!selectedModel) return []
  const findings: StatisticalFinding[] = []

  const dummy = models.find((m) => m.algoritmo === 'dummy')
  const perClass = selectedModel.metricas_por_clase ?? {}

  // 1. Model fails to identify buyers in binary study
  if (selectedModel.estudio === 'compra_binaria' && perClass.compra && perClass.compra.recall === 0) {
    findings.push({
      id: 'no-buyers',
      tone: 'attention',
      title: 'Sin compradores identificados',
      detail: `${selectedModel.etiqueta_algoritmo} obtuvo recall 0% en la clase Compra sobre el conjunto de prueba (${perClass.compra.soporte} casos reales).`,
    })
  }

  // 2. Performance below or equal to DummyClassifier
  if (dummy && selectedModel.algoritmo !== 'dummy') {
    const selMetric = selectedModel.cv_f1_macro_media ?? selectedModel.f1_macro
    const dummyMetric = dummy.cv_f1_macro_media ?? dummy.f1_macro
    const metricLabel = selectedModel.cv_f1_macro_media !== null ? 'CV F1 macro' : 'F1 macro'
    if (selMetric <= dummyMetric) {
      findings.push({
        id: 'below-dummy',
        tone: 'attention',
        title: 'Por debajo o igual a la línea base',
        detail: `${selectedModel.etiqueta_algoritmo} (${(selMetric * 100).toFixed(1)}%) no supera a la línea base (${(dummyMetric * 100).toFixed(1)}%) en ${metricLabel}.`,
      })
    } else if (selMetric - dummyMetric >= 0.08) {
      findings.push({
        id: 'above-dummy',
        tone: 'positive',
        title: 'Ganancia clara sobre la línea base',
        detail: `+${((selMetric - dummyMetric) * 100).toFixed(1)} pp en ${metricLabel} respecto a la línea base.`,
      })
    }
  }

  // 3. Low recall classes
  const lowRecallClasses = Object.entries(perClass)
    .filter(([, m]) => m.soporte >= 3 && m.recall > 0 && m.recall < 0.35)
    .map(([cls, m]) => `${formatTargetClass(cls)} (${(m.recall * 100).toFixed(0)}%)`)
  if (lowRecallClasses.length > 0) {
    findings.push({
      id: 'low-recall',
      tone: 'attention',
      title: 'Clases con recall bajo',
      detail: `Menor recuperación en: ${lowRecallClasses.slice(0, 4).join(', ')}.`,
    })
  }

  // 4. Notable spread across non-dummy algorithms
  const nonDummy = models.filter((m) => m.algoritmo !== 'dummy')
  if (nonDummy.length >= 2) {
    const scores = nonDummy.map((m) => m.cv_f1_macro_media ?? m.f1_macro)
    const spread = Math.max(...scores) - Math.min(...scores)
    if (spread >= 0.08) {
      findings.push({
        id: 'algo-spread',
        tone: 'neutral',
        title: 'Diferencia marcada entre algoritmos',
        detail: `Brecha de ${(spread * 100).toFixed(1)} pp entre el mejor y el menor algoritmo evaluado.`,
      })
    }
  }

  return findings
}

export interface MLLabContextValue {
  // Study & dataset selection
  study: MLStudy
  setStudy: (study: MLStudy) => void
  populations: PopulationListItem[]
  scenarios: ScenarioListItem[]
  effectivePopId: string | null
  effectiveScenarioId: string | null
  setPopulationId: (id: string | null) => void
  setScenarioId: (id: string | null) => void
  populationDetail: PopulationDetail | null
  scenarioDetail: ScenarioDetail | null

  // Training parameters
  selectedAlgorithms: MLAlgorithm[]
  toggleAlgorithm: (alg: MLAlgorithm) => void
  testSize: number
  setTestSize: (v: number) => void
  seed: number
  setSeed: (v: number) => void
  knnK: number
  setKnnK: (v: number) => void
  treeDepth: number
  setTreeDepth: (v: number) => void
  logisticC: number
  setLogisticC: (v: number) => void
  useCv: boolean
  setUseCv: (v: boolean) => void

  // Training execution & persisted models
  trainedModels: MLModelMetrics[]
  selectedModelId: string | null
  setSelectedModelId: (id: string | null) => void
  selectedModel: MLModelMetrics | null
  isTraining: boolean
  trainError: string | null
  runTraining: () => void
  canTrain: boolean
}
