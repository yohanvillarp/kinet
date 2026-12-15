import type {
  ConsumerEditResponse,
  ConsumerUpdateInput,
  DatasetResponse,
  DatasetType,
  MLPredictRequest,
  MLPredictResponse,
  MLTrainRequest,
  MLTrainResponse,
  PopulationConfig,
  PopulationDetail,
  PopulationListItem,
  Product,
  ProductInput,
  ScenarioComparison,
  ScenarioDetail,
  ScenarioListItem,
  SimulationRequest,
} from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

function buildApiUrl(path: string): string {
  return `${API_BASE_URL}${path}`
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(buildApiUrl(url), {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`
    try {
      const payload = (await response.json()) as { detail?: string }
      if (payload.detail) detail = payload.detail
    } catch {
      // keep fallback detail
    }
    throw new Error(detail)
  }
  return (await response.json()) as T
}

export const kinetApi = {
  checkHealth: () => requestJson<{ estado: string; version_modelo: string }>('/api/salud'),

  loadDemo: () =>
    requestJson<{
      poblacion_id: string
      escenario_base_id: string
      escenario_experimento_id: string
      mensaje: string
    }>('/api/demo/cargar', { method: 'POST' }),

  // Poblaciones
  getPresets: () => requestJson<Record<string, PopulationConfig>>('/api/poblaciones/presets'),
  listPopulations: () => requestJson<PopulationListItem[]>('/api/poblaciones'),
  getPopulation: (id: string) => requestJson<PopulationDetail>(`/api/poblaciones/${id}`),
  createPopulation: (config: PopulationConfig) =>
    requestJson<PopulationDetail>('/api/poblaciones', {
      method: 'POST',
      body: JSON.stringify(config),
    }),
  deletePopulation: (id: string) =>
    requestJson<{ eliminada: boolean; id: string }>(`/api/poblaciones/${id}`, {
      method: 'DELETE',
    }),
  updateConsumer: (populationId: string, consumerId: string, payload: ConsumerUpdateInput) =>
    requestJson<ConsumerEditResponse>(
      `/api/poblaciones/${populationId}/consumidores/${consumerId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  // Productos
  listProducts: () => requestJson<Product[]>('/api/productos'),
  createProduct: (input: ProductInput) =>
    requestJson<Product>('/api/productos', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateProduct: (id: string, input: ProductInput) =>
    requestJson<Product>(`/api/productos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  duplicateProduct: (id: string) =>
    requestJson<Product>(`/api/productos/${id}/duplicar`, { method: 'POST' }),
  archiveProduct: (id: string) =>
    requestJson<{ archivado: boolean; id: string }>(`/api/productos/${id}`, {
      method: 'DELETE',
    }),

  // Escenarios y simulación
  listScenarios: (populationId?: string) => {
    const q = populationId ? `?poblacion_id=${encodeURIComponent(populationId)}` : ''
    return requestJson<ScenarioListItem[]>(`/api/escenarios${q}`)
  },
  getScenario: (id: string) => requestJson<ScenarioDetail>(`/api/escenarios/${id}`),
  runScenario: (payload: SimulationRequest) =>
    requestJson<ScenarioDetail>('/api/escenarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteScenario: (id: string) =>
    requestJson<{ eliminado: boolean; id: string }>(`/api/escenarios/${id}`, {
      method: 'DELETE',
    }),
  compareScenarios: (scenarioAId: string, scenarioBId: string) =>
    requestJson<ScenarioComparison>(
      `/api/escenarios/comparar?escenario_a_id=${encodeURIComponent(scenarioAId)}&escenario_b_id=${encodeURIComponent(scenarioBId)}`,
    ),

  // Datasets
  getDataset: (type: DatasetType, populationId?: string | null, scenarioId?: string | null) => {
    const params = new URLSearchParams()
    if (populationId) params.set('poblacion_id', populationId)
    if (scenarioId) params.set('escenario_id', scenarioId)
    const qs = params.toString()
    return requestJson<DatasetResponse>(`/api/datasets/${type}${qs ? `?${qs}` : ''}`)
  },
  getExportUrl: (
    type: DatasetType,
    format: 'csv' | 'json',
    populationId?: string | null,
    scenarioId?: string | null,
  ) => {
    const params = new URLSearchParams({ formato: format })
    if (populationId) params.set('poblacion_id', populationId)
    if (scenarioId) params.set('escenario_id', scenarioId)
    return buildApiUrl(`/api/datasets/${type}/exportar?${params.toString()}`)
  },

  // Machine Learning
  listMLModels: () =>
    requestJson<
      Array<{
        id: string
        estudio: string
        poblacion_id: string
        escenario_id: string | null
        algoritmo: string
        metricas: MLTrainResponse['modelos'][number]
        creado_en: string
      }>
    >('/api/ml/modelos'),
  trainModels: (payload: MLTrainRequest) =>
    requestJson<MLTrainResponse>('/api/ml/entrenar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictSingle: (payload: MLPredictRequest) =>
    requestJson<MLPredictResponse>('/api/ml/predecir', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}
