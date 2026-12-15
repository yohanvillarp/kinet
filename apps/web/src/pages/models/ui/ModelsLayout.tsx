import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { BarChart3, Crosshair, Info, Lock, SlidersHorizontal, Users } from 'lucide-react'
import { kinetApi, type MLAlgorithm, type MLModelMetrics, type MLStudy } from '@/shared/api'
import { EmptyState, LabLoader, notify } from '@/shared/ui'
import { getModuleAccess, useWorkspaceStore } from '@/entities/workspace'
import type { MLLabContextValue } from '../model/mlLabContext'

const SUB_TABS = [
  { to: '/modelos/entrenamiento', label: 'Entrenamiento', icon: SlidersHorizontal },
  { to: '/modelos/evaluacion', label: 'Evaluación', icon: BarChart3 },
  { to: '/modelos/prediccion', label: 'Predicción', icon: Crosshair },
]

export function ModelsLayout() {
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const {
    activePopulationId,
    activeScenarioId,
    preferences,
    setActivePopulationId,
    setActiveScenarioId,
    updateMlConfig,
  } = useWorkspaceStore()

  const [studyOverride, setStudyOverride] = useState<MLStudy | null>(null)
  const {
    algorithms: selectedAlgorithms,
    testSize,
    seed,
    knnK,
    treeDepth,
    logisticC,
    useCv,
  } = preferences.mlConfig
  const setSelectedAlgorithms = (updater: (prev: MLAlgorithm[]) => MLAlgorithm[]) =>
    updateMlConfig({ algorithms: updater(selectedAlgorithms) })
  const setTestSize = (v: number) => updateMlConfig({ testSize: v })
  const setSeed = (v: number) => updateMlConfig({ seed: v })
  const setKnnK = (v: number) => updateMlConfig({ knnK: v })
  const setTreeDepth = (v: number) => updateMlConfig({ treeDepth: v })
  const setLogisticC = (v: number) => updateMlConfig({ logisticC: v })
  const setUseCv = (v: boolean) => updateMlConfig({ useCv: v })

  const [sessionModels, setSessionModels] = useState<MLModelMetrics[]>([])
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)

  const populationsQuery = useQuery({
    queryKey: ['populations'],
    queryFn: kinetApi.listPopulations,
  })
  const populations = useMemo(() => populationsQuery.data ?? [], [populationsQuery.data])
  const effectivePopId = activePopulationId ?? populations[0]?.id ?? null

  const scenariosQuery = useQuery({
    queryKey: ['scenarios', effectivePopId],
    queryFn: () => kinetApi.listScenarios(effectivePopId ?? undefined),
    enabled: Boolean(effectivePopId),
  })
  const scenarios = useMemo(() => scenariosQuery.data ?? [], [scenariosQuery.data])
  const effectiveScenarioId = activeScenarioId ?? scenarios[0]?.id ?? null

  // Default to category preference when no simulation exists yet, otherwise binary purchase
  const study: MLStudy = studyOverride ?? (effectiveScenarioId ? 'compra_binaria' : 'preferencia_categoria')

  const popDetailQuery = useQuery({
    queryKey: ['population', effectivePopId],
    queryFn: () => kinetApi.getPopulation(effectivePopId!),
    enabled: Boolean(effectivePopId),
  })
  const scenarioDetailQuery = useQuery({
    queryKey: ['scenario', effectiveScenarioId],
    queryFn: () => kinetApi.getScenario(effectiveScenarioId!),
    enabled: Boolean(effectiveScenarioId),
  })
  const persistedModelsQuery = useQuery({
    queryKey: ['ml-models'],
    queryFn: kinetApi.listMLModels,
  })

  // Hydrate latest compatible batch from backend when sessionModels is empty
  const trainedModels = useMemo(() => {
    if (sessionModels.length > 0) return sessionModels
    const saved = persistedModelsQuery.data ?? []
    const compatible = saved.filter(
      (item) =>
        item.estudio === study &&
        item.poblacion_id === effectivePopId &&
        (study === 'preferencia_categoria' || item.escenario_id === effectiveScenarioId),
    )
    if (compatible.length === 0) return []
    // Keep most recent run per algorithm
    const byAlg = new Map<string, MLModelMetrics>()
    for (const item of compatible) {
      if (!byAlg.has(item.algoritmo)) {
        byAlg.set(item.algoritmo, item.metricas)
      }
    }
    return Array.from(byAlg.values())
  }, [sessionModels, persistedModelsQuery.data, study, effectivePopId, effectiveScenarioId])

  const selectedModel = useMemo(() => {
    if (trainedModels.length === 0) return null
    if (selectedModelId) {
      const found = trainedModels.find((m) => m.modelo_id === selectedModelId)
      if (found) return found
    }
    // Prefer best CV non-dummy model by default
    const nonDummy = trainedModels.filter((m) => m.algoritmo !== 'dummy')
    if (nonDummy.length > 0) {
      return [...nonDummy].sort(
        (a, b) => (b.cv_f1_macro_media ?? b.f1_macro) - (a.cv_f1_macro_media ?? a.f1_macro),
      )[0]
    }
    return trainedModels[0]
  }, [trainedModels, selectedModelId])

  const trainMutation = useMutation({
    mutationFn: kinetApi.trainModels,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['ml-models'] })
      setSessionModels(res.modelos)
      const nonDummy = res.modelos.filter((m) => m.algoritmo !== 'dummy')
      const best =
        nonDummy.length > 0
          ? [...nonDummy].sort(
              (a, b) => (b.cv_f1_macro_media ?? b.f1_macro) - (a.cv_f1_macro_media ?? a.f1_macro),
            )[0]
          : res.modelos[0]
      setSelectedModelId(best?.modelo_id ?? null)
      notify({
        message: 'Modelos entrenados',
        detail: `${res.modelos.length} algoritmos evaluados en Scikit-learn.`,
      })
      if (location.pathname.endsWith('/entrenamiento')) {
        navigate('/modelos/evaluacion')
      }
    },
  })

  const toggleAlgorithm = (alg: MLAlgorithm) => {
    setSelectedAlgorithms((prev) => {
      if (prev.includes(alg)) return prev.length > 1 ? prev.filter((a) => a !== alg) : prev
      return [...prev, alg]
    })
  }

  const canTrain =
    !trainMutation.isPending &&
    Boolean(effectivePopId) &&
    (study === 'preferencia_categoria' || Boolean(effectiveScenarioId))

  const runTraining = () => {
    if (!effectivePopId) return
    trainMutation.mutate({
      estudio: study,
      poblacion_id: effectivePopId,
      escenario_id: study === 'compra_binaria' ? effectiveScenarioId : null,
      algoritmos: selectedAlgorithms,
      proporcion_prueba: testSize,
      semilla: seed,
      knn_vecinos: knnK,
      arbol_profundidad_maxima: treeDepth,
      logistica_c: logisticC,
      usar_validacion_cruzada: useCv,
    })
  }

  const moduleAccess = getModuleAccess('modelos', {
    hasPopulations: populations.length > 0,
    hasScenarios: scenarios.length > 0,
  })

  if (populationsQuery.isPending) {
    return (
      <div className="flex flex-1 p-4">
        <LabLoader label="Cargando laboratorio predictivo…" detail="Preparando poblaciones, escenarios y modelos guardados" />
      </div>
    )
  }

  if (!moduleAccess.unlocked) {
    return (
      <div className="flex flex-1 p-4">
        <EmptyState
          icon={Lock}
          title="Laboratorio predictivo bloqueado"
          description={moduleAccess.reason ?? 'Genera primero una población para entrenar modelos.'}
          action={
            <Link
              to="/poblaciones"
              className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Ir a poblaciones
            </Link>
          }
        />
      </div>
    )
  }

  const contextValue: MLLabContextValue = {
    study,
    setStudy: (nextStudy) => {
      setStudyOverride(nextStudy)
      setSessionModels([])
      setSelectedModelId(null)
    },
    populations,
    scenarios,
    effectivePopId,
    effectiveScenarioId,
    setPopulationId: (id) => {
      setActivePopulationId(id)
      setActiveScenarioId(null)
      setSessionModels([])
      setSelectedModelId(null)
    },
    setScenarioId: (id) => {
      setActiveScenarioId(id)
      setSessionModels([])
      setSelectedModelId(null)
    },
    populationDetail: popDetailQuery.data ?? null,
    scenarioDetail: scenarioDetailQuery.data ?? null,
    selectedAlgorithms,
    toggleAlgorithm,
    testSize,
    setTestSize,
    seed,
    setSeed,
    knnK,
    setKnnK,
    treeDepth,
    setTreeDepth,
    logisticC,
    setLogisticC,
    useCv,
    setUseCv,
    trainedModels,
    selectedModelId: selectedModel?.modelo_id ?? null,
    setSelectedModelId,
    selectedModel,
    isTraining: trainMutation.isPending,
    trainError: trainMutation.isError ? (trainMutation.error as Error).message : null,
    runTraining,
    canTrain,
  }

  const hasModels = trainedModels.length > 0

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper">
      {/* Compact studio sub-navigation bar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-panel px-3 py-2 lg:px-4">
        <div className="flex items-center gap-3">
          <nav aria-label="Flujo del laboratorio predictivo" className="flex items-center gap-1 rounded-md border border-rule bg-surface p-0.5 text-xs">
            {SUB_TABS.map(({ to, label, icon: Icon }) => {
              const needsModels = to !== '/modelos/entrenamiento' && !hasModels
              return (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors ${
                      isActive
                        ? 'bg-stage text-panel'
                        : needsModels
                          ? 'text-ink-muted/70 hover:text-ink'
                          : 'text-ink-muted hover:bg-tray hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                  {to === '/modelos/evaluacion' && hasModels ? (
                    <span className="font-data rounded bg-panel/20 px-1 text-[11px]">{trainedModels.length}</span>
                  ) : null}
                </NavLink>
              )
            })}
          </nav>

          <span className="hidden text-xs text-ink-muted md:inline">
            {study === 'compra_binaria'
              ? '¿Compraría el consumidor?'
              : '¿Qué categoría de calzado preferiría?'}
          </span>
        </div>

        {/* Discreet synthetic note + on-demand methodological popover */}
        <div className="relative flex items-center gap-1.5 text-xs text-ink-muted">
          <span className="hidden sm:inline">Dataset sintético</span>
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-label="Documentación metodológica del laboratorio predictivo"
            aria-expanded={infoOpen}
            className="rounded p-1 text-ink-muted transition-colors hover:bg-tray hover:text-ink"
          >
            <Info className="h-3.5 w-3.5" />
          </button>

          {infoOpen ? (
            <div
              role="dialog"
              aria-label="Metodología predictiva"
              className="absolute top-8 right-0 z-40 w-80 rounded-lg border border-rule bg-panel p-3.5 text-xs text-ink shadow-lg"
            >
              <div className="font-semibold text-ink">Alcance y prevención de fuga</div>
              <p className="mt-1 leading-relaxed text-ink-muted">
                Los modelos aprenden patrones del mercado sintético de Kinet mediante Scikit-learn. Sus resultados no demuestran validez predictiva en mercados reales.
              </p>
              <p className="mt-2 leading-relaxed text-ink-muted">
                El preprocesamiento (imputación, escalado y codificación) se ajusta exclusivamente sobre entrenamiento y dentro de cada pliegue de validación cruzada, excluyendo identificadores y atributos posteriores a la compra.
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* Active sub-view */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Outlet context={contextValue} />
      </div>
    </div>
  )
}
