import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { Activity, Lock, PanelLeftClose, PanelLeftOpen, Pause, Play, RotateCcw, SkipForward, Trash2, Users } from 'lucide-react'
import { kinetApi, type SimulationState } from '@/shared/api'
import { STATE_LABELS, formatPercent, formatSoles } from '@/shared/lib'
import { EmptyState, LabLoader, ProvenanceTag, notify } from '@/shared/ui'
import { useWorkspaceStore } from '@/entities/workspace'
import { MarketStageCanvas } from './MarketStageCanvas'

const TIMELINE_STEPS = [
  { step: 0, short: 'Inicio', title: 'Paso 0 · Población inicial' },
  { step: 1, short: 'Exposición', title: 'Paso 1 · Alcance orgánico y publicitario' },
  { step: 2, short: 'Interés', title: 'Paso 2 · Interés por afinidad de producto' },
  { step: 3, short: 'Consideración', title: 'Paso 3 · Evaluación de precio y talla' },
  { step: 4, short: 'Decisión', title: 'Paso 4 · Compra o abandono final' },
]

export function MarketPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { id: routeScenarioId } = useParams()
  const {
    activePopulationId,
    activeScenarioId,
    compareScenarioId,
    selectedConsumerId,
    preferences,
    setActivePopulationId,
    setActiveScenarioId,
    setCompareScenarioId,
    setSelectedConsumerId,
    updatePreferences,
    setMarketScenarioStep,
    clearMarketScenarioStep,
  } = useWorkspaceStore()

  const showConfig = preferences.marketShowConfig
  const setShowConfig = (updater: boolean | ((v: boolean) => boolean)) => {
    const next = typeof updater === 'function' ? updater(showConfig) : updater
    updatePreferences({ marketShowConfig: next })
  }
  const [scenarioName, setScenarioName] = useState('Escenario de mercado')
  const [seed, setSeed] = useState(101)
  const adReach = preferences.marketAdReach
  const setAdReach = (v: number) => updatePreferences({ marketAdReach: v })
  const adInfluence = preferences.marketAdInfluence
  const setAdInfluence = (v: number) => updatePreferences({ marketAdInfluence: v })
  const selectedProductIds = preferences.marketSelectedProductIds
  const setSelectedProductIds = (ids: string[]) => updatePreferences({ marketSelectedProductIds: ids })

  const [isPlaying, setIsPlaying] = useState(false)
  const speedMs = preferences.marketSpeedMs
  const setSpeedMs = (ms: number) => updatePreferences({ marketSpeedMs: ms })
  const stateFilter = preferences.marketStateFilter
  const setStateFilter = (st: SimulationState | 'todos') => updatePreferences({ marketStateFilter: st })

  const populationsQuery = useQuery({ queryKey: ['populations'], queryFn: kinetApi.listPopulations })
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: kinetApi.listProducts })
  const routeScenarioQuery = useQuery({
    queryKey: ['scenario', routeScenarioId],
    queryFn: () => kinetApi.getScenario(routeScenarioId!),
    enabled: Boolean(routeScenarioId),
  })

  const effectivePopId = routeScenarioQuery.data?.poblacion_id ?? activePopulationId ?? populationsQuery.data?.[0]?.id ?? null

  const populationQuery = useQuery({
    queryKey: ['population', effectivePopId],
    queryFn: () => kinetApi.getPopulation(effectivePopId!),
    enabled: Boolean(effectivePopId),
  })

  const scenariosQuery = useQuery({
    queryKey: ['scenarios', effectivePopId],
    queryFn: () => kinetApi.listScenarios(effectivePopId ?? undefined),
  })

  const scenariosForPop = scenariosQuery.data ?? []
  const validActiveScenarioId =
    activeScenarioId && scenariosForPop.some((s) => s.id === activeScenarioId)
      ? activeScenarioId
      : null
  const effectiveScenarioId = routeScenarioId ?? validActiveScenarioId ?? scenariosForPop[0]?.id ?? null

  const currentStep =
    effectiveScenarioId && preferences.marketStepByScenario[effectiveScenarioId] !== undefined
      ? preferences.marketStepByScenario[effectiveScenarioId]
      : 4

  const setCurrentStep = (updater: number | ((prev: number) => number)) => {
    if (!effectiveScenarioId) return
    const prev = preferences.marketStepByScenario[effectiveScenarioId] ?? 4
    const next = typeof updater === 'function' ? updater(prev) : updater
    setMarketScenarioStep(effectiveScenarioId, next)
  }

  const scenarioDetailQuery = useQuery({
    queryKey: ['scenario', effectiveScenarioId],
    queryFn: () => kinetApi.getScenario(effectiveScenarioId!),
    enabled: Boolean(effectiveScenarioId),
  })

  const activeProducts = useMemo(() => {
    const all = productsQuery.data ?? []
    if (selectedProductIds.length > 0) return all.filter((p) => selectedProductIds.includes(p.id))
    return all.slice(0, 6)
  }, [productsQuery.data, selectedProductIds])

  const runMutation = useMutation({
    mutationFn: kinetApi.runScenario,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['scenarios'] })
      setActiveScenarioId(created.id)
      setMarketScenarioStep(created.id, 0)
      setIsPlaying(true)
      notify({
        message: 'Simulación ejecutada',
        detail: `${created.nombre} · ${created.metricas.compradores} compras`,
      })
      navigate(`/mercado/${created.id}`)
    },
  })

  const deleteScenarioMutation = useMutation({
    mutationFn: kinetApi.deleteScenario,
    onSuccess: (_res, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['scenarios'] })
      queryClient.removeQueries({ queryKey: ['scenario', deletedId] })
      clearMarketScenarioStep(deletedId)
      if (activeScenarioId === deletedId) setActiveScenarioId(null)
      if (compareScenarioId === deletedId) setCompareScenarioId(null)
      if (routeScenarioId === deletedId) {
        setIsPlaying(false)
        navigate('/mercado')
      }
      notify({ message: 'Escenario eliminado', tone: 'info' })
    },
  })

  // Keyboard shortcuts for timeline: Space (play/pause), ArrowLeft / ArrowRight (step)
  useEffect(() => {
    if (!effectiveScenarioId) return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        const cur = useWorkspaceStore.getState().preferences.marketStepByScenario[effectiveScenarioId] ?? 4
        if (cur >= 4) {
          setMarketScenarioStep(effectiveScenarioId, 0)
          setIsPlaying(true)
        } else {
          setIsPlaying((p) => !p)
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setIsPlaying(false)
        const cur = useWorkspaceStore.getState().preferences.marketStepByScenario[effectiveScenarioId] ?? 4
        setMarketScenarioStep(effectiveScenarioId, Math.min(4, cur + 1))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setIsPlaying(false)
        const cur = useWorkspaceStore.getState().preferences.marketStepByScenario[effectiveScenarioId] ?? 4
        setMarketScenarioStep(effectiveScenarioId, Math.max(0, cur - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [effectiveScenarioId, setMarketScenarioStep])

  useEffect(() => {
    if (!isPlaying || !effectiveScenarioId) return
    const timer = window.setInterval(() => {
      const current = useWorkspaceStore.getState().preferences.marketStepByScenario[effectiveScenarioId] ?? 4
      if (current >= 4) {
        setIsPlaying(false)
        setMarketScenarioStep(effectiveScenarioId, 4)
        return
      }
      setMarketScenarioStep(effectiveScenarioId, current + 1)
    }, speedMs)
    return () => window.clearInterval(timer)
  }, [isPlaying, speedMs, effectiveScenarioId, setMarketScenarioStep])

  const scenario = scenarioDetailQuery.data ?? null
  const population = populationQuery.data ?? null

  // Cumulative funnel metrics strictly derived from backend events up to currentStep
  const liveStats = useMemo(() => {
    if (!scenario || !population) return null
    const reachedExposed = new Set<string>()
    const reachedInterested = new Set<string>()
    const reachedConsidering = new Set<string>()
    const buyers = new Map<string, { price: number; productId: string | null }>()
    const costMap = new Map((productsQuery.data ?? []).map((p) => [p.id, p.costo_unitario]))

    for (const ev of scenario.eventos) {
      if (ev.paso > currentStep) continue
      if (ev.estado === 'expuesto') reachedExposed.add(ev.consumidor_id)
      if (ev.estado === 'interesado') reachedInterested.add(ev.consumidor_id)
      if (ev.estado === 'considerando') reachedConsidering.add(ev.consumidor_id)
      if (ev.estado === 'compra') {
        buyers.set(ev.consumidor_id, { price: ev.precio_efectivo ?? 0, productId: ev.producto_id })
      }
    }

    let revenue = 0
    let cost = 0
    for (const b of buyers.values()) {
      revenue += b.price
      cost += b.productId ? (costMap.get(b.productId) ?? 0) : 0
    }

    const total = Math.max(population.consumidores.length, 1)
    return {
      total: population.consumidores.length,
      exposed: reachedExposed.size,
      interested: reachedInterested.size,
      considering: reachedConsidering.size,
      buyers: buyers.size,
      conversionTotal: (buyers.size / total) * 100,
      revenue,
      cost,
      margin: revenue - cost,
    }
  }, [scenario, population, currentStep, productsQuery.data])

  const inspectedOutcome = useMemo(() => {
    if (!scenario || !selectedConsumerId) return null
    return scenario.resultados.find((r) => r.consumidor_id === selectedConsumerId) ?? null
  }, [scenario, selectedConsumerId])

  const inspectedConsumer = useMemo(() => {
    if (!population || !selectedConsumerId) return null
    return population.consumidores.find((c) => c.id === selectedConsumerId) ?? null
  }, [population, selectedConsumerId])

  const scenarioProducts = useMemo(() => {
    const all = productsQuery.data ?? []
    if (!scenario) return activeProducts
    const setIds = new Set(scenario.configuracion.productos_ids)
    return all.filter((p) => setIds.has(p.id))
  }, [productsQuery.data, scenario, activeProducts])

  useEffect(() => {
    if (routeScenarioId && routeScenarioId !== activeScenarioId && scenarioDetailQuery.data) {
      setActivePopulationId(scenarioDetailQuery.data.poblacion_id)
      setActiveScenarioId(routeScenarioId)
    }
  }, [activeScenarioId, routeScenarioId, scenarioDetailQuery.data, setActivePopulationId, setActiveScenarioId])

  if (routeScenarioId && scenarioDetailQuery.isError) {
    return <section className="py-8"><h1 className="text-lg font-semibold">Escenario no disponible</h1><p className="mt-2 text-sm text-ink-muted">El identificador no corresponde a un escenario del laboratorio.</p><Link to="/mercado" className="mt-4 inline-block underline">Volver a la configuración del mercado</Link></section>
  }

  if (!populationsQuery.isPending && (populationsQuery.data?.length ?? 0) === 0) {
    return (
      <EmptyState
        icon={Lock}
        title="Simulador de mercado bloqueado"
        description="Necesitas generar al menos una población de consumidores antes de ejecutar simulaciones comerciales."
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
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Compact toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-surface px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded border border-rule bg-panel px-2.5 py-1 text-xs font-medium text-ink hover:bg-tray"
          >
            {showConfig ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
            Escenario
          </button>
          <h1 className="text-base font-semibold text-ink">Simulador de mercado</h1>
          {scenario ? (
            <ProvenanceTag kind="simulado" detail={`${scenario.version_modelo} · #${scenario.semilla}`} />
          ) : null}
        </div>

        {/* Playback & speed controls right in the top bar (zero vertical scroll needed) */}
        {scenario ? (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                if (currentStep >= 4) {
                  setCurrentStep(0)
                  setIsPlaying(true)
                } else {
                  setIsPlaying((p) => !p)
                }
              }}
              className="inline-flex items-center gap-1.5 rounded bg-stage px-3 py-1.5 font-medium text-panel hover:opacity-90"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'Pausar' : currentStep === 0 ? 'Reproducir' : currentStep >= 4 ? 'Volver a reproducir' : 'Continuar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false)
                setCurrentStep((s) => Math.min(4, s + 1))
              }}
              disabled={currentStep >= 4}
              className="inline-flex items-center gap-1 rounded border border-rule bg-panel px-2.5 py-1.5 text-ink hover:bg-tray disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Paso
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false)
                setCurrentStep(0)
              }}
              disabled={currentStep === 0 && !isPlaying}
              className="inline-flex items-center gap-1 rounded border border-rule bg-panel px-2.5 py-1.5 text-ink hover:bg-tray disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>
            <div className="ml-1 flex items-center gap-0.5 rounded bg-tray p-0.5">
              {[
                { label: '0.5×', ms: 1700 },
                { label: '1×', ms: 1000 },
                { label: '2×', ms: 500 },
              ].map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() => setSpeedMs(sp.ms)}
                  className={`font-data rounded px-2 py-1 ${
                    speedMs === sp.ms ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className={`grid grid-cols-1 gap-3 ${showConfig ? 'xl:grid-cols-[275px_minmax(0,1fr)]' : ''}`}>
        {/* Collapsible Left Drawer */}
        {showConfig ? (
          <section className="flex flex-col gap-3 rounded-lg border border-rule bg-surface p-3.5 text-xs">
            <label className="flex flex-col gap-1">
              <span className="font-medium text-ink">Población sintética</span>
              <select
                value={effectivePopId ?? ''}
                onChange={(event) => {
                  const nextPopId = event.target.value || null
                  setActivePopulationId(nextPopId)
                  setActiveScenarioId(null)
                  setSelectedConsumerId(null)
                  setIsPlaying(false)
                  if (routeScenarioId) navigate('/mercado')
                }}
                className="rounded border border-rule bg-panel px-2.5 py-1.5"
              >
                {(populationsQuery.data ?? []).map((populationItem) => <option key={populationItem.id} value={populationItem.id}>{populationItem.nombre} · n={populationItem.tamano}</option>)}
              </select>
              {!populationsQuery.data?.length ? <Link to="/poblaciones" className="text-data-cobalt underline">Crear una población</Link> : null}
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium text-ink">Nombre del escenario</span>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                className="rounded border border-rule bg-panel px-2.5 py-1.5"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-ink">Semilla</span>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 0)}
                className="font-data rounded border border-rule bg-panel px-2.5 py-1.5"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="font-medium text-ink">Alcance publicitario</span>
                <span className="font-data text-ink-muted">{Math.round(adReach * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={adReach}
                onChange={(e) => setAdReach(Number(e.target.value))}
                className="accent-signal"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="font-medium text-ink">Influencia publicitaria</span>
                <span className="font-data text-ink-muted">{Math.round(adInfluence * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={adInfluence}
                onChange={(e) => setAdInfluence(Number(e.target.value))}
                className="accent-signal"
              />
            </label>

            <div className="flex flex-col gap-1">
              <span className="font-medium text-ink">Catálogo en el escenario</span>
              <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded border border-rule bg-panel p-2">
                {(productsQuery.data ?? []).map((p) => {
                  const checked = activeProducts.some((ap) => ap.id === p.id)
                  return (
                    <label key={p.id} className="flex cursor-pointer items-center justify-between gap-2 py-0.5">
                      <span className="flex items-center gap-1.5 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const currentIds = activeProducts.map((ap) => ap.id)
                            if (checked && currentIds.length > 1) {
                              setSelectedProductIds(currentIds.filter((id) => id !== p.id))
                            } else if (!checked) {
                              setSelectedProductIds([...currentIds, p.id])
                            }
                          }}
                          className="accent-signal"
                        />
                        <span className="truncate">{p.nombre}</span>
                      </span>
                      <span className="font-data whitespace-nowrap text-ink-muted">{formatSoles(p.precio)}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!effectivePopId || runMutation.isPending}
              onClick={() => {
                if (!effectivePopId) return
                runMutation.mutate({
                  nombre: scenarioName,
                  poblacion_id: effectivePopId,
                  productos_ids: activeProducts.map((p) => p.id),
                  semilla: seed,
                  precios_personalizados: {},
                  descuentos: {},
                  alcance_publicidad: adReach,
                  influencia_publicidad: adInfluence,
                  categorias_objetivo_publicidad: [],
                  tipo_experimento: 'base',
                })
              }}
              className="inline-flex items-center justify-center gap-2 rounded bg-signal px-3 py-2 font-medium text-panel hover:bg-signal-deep disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {runMutation.isPending ? 'Simulando...' : 'Ejecutar simulación'}
            </button>

            {scenariosQuery.data && scenariosQuery.data.length > 0 ? (
              <div className="border-t border-rule pt-2.5">
                <div className="font-semibold text-ink">Escenarios guardados</div>
                <ul className="mt-1.5 flex max-h-40 flex-col gap-1 overflow-y-auto">
                  {scenariosQuery.data.map((sc) => {
                    const isCurrent = sc.id === effectiveScenarioId
                    return (
                      <li key={sc.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveScenarioId(sc.id)
                            setIsPlaying(false)
                            navigate(`/mercado/${sc.id}`)
                          }}
                          className={`min-w-0 flex-1 rounded px-2 py-1 text-left ${
                            isCurrent ? 'bg-stage text-panel' : 'text-ink hover:bg-tray'
                          }`}
                        >
                          <div className="truncate font-medium">{sc.nombre}</div>
                          <div className="font-data opacity-75">
                            Conv {formatPercent(sc.metricas.tasa_conversion)} · {formatSoles(sc.metricas.ingresos)}
                          </div>
                        </button>
                        <button
                          type="button"
                          disabled={deleteScenarioMutation.isPending}
                          aria-label={`Eliminar escenario ${sc.nombre}`}
                          title="Eliminar escenario"
                          onClick={() => {
                            if (window.confirm(`¿Eliminar el escenario "${sc.nombre}"?`)) {
                              deleteScenarioMutation.mutate(sc.id)
                            }
                          }}
                          className="shrink-0 rounded p-1.5 text-ink-muted transition-colors hover:bg-signal/10 hover:text-signal-deep disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Right: Timeline + Consistent KPIs + Spatial Stage */}
        <section className="flex min-w-0 flex-col gap-3">
          {runMutation.isPending ||
          (Boolean(effectivePopId) && populationQuery.isPending) ||
          (Boolean(effectiveScenarioId) && scenarioDetailQuery.isPending) ? (
            <LabLoader
              tone="stage"
              label={runMutation.isPending ? 'Ejecutando simulación comercial…' : 'Cargando escenario…'}
              detail="Evaluando exposición, interés, consideración y decisiones"
              className="min-h-[420px] rounded-lg border border-stage-border"
            />
          ) : !scenario || !population ? (
            <EmptyState
              tone="stage"
              icon={Activity}
              title="Sin simulación activa"
              description="Ejecuta una simulación desde el panel izquierdo para observar el comportamiento de los consumidores."
              className="min-h-[420px]"
            />
          ) : (
            <>
              {/* Interactive timeline bar */}
              <div className="grid grid-cols-5 gap-1.5 rounded-md border border-rule bg-surface p-1.5 text-xs">
                {TIMELINE_STEPS.map((item) => {
                  const active = currentStep === item.step
                  const reached = currentStep >= item.step
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false)
                        setCurrentStep(item.step)
                      }}
                      className={`rounded px-2 py-1.5 text-left transition-colors ${
                        active
                          ? 'bg-stage font-semibold text-panel'
                          : reached
                            ? 'bg-tray text-ink hover:bg-rule/60'
                            : 'bg-panel text-ink-muted hover:bg-tray'
                      }`}
                    >
                      <div className="font-data text-xs opacity-75">Paso {item.step}</div>
                      <div className="truncate">{item.short}</div>
                    </button>
                  )
                })}
              </div>

              {/* Consistent cumulative KPI bar with explicit denominators */}
              {liveStats ? (
                <div className="grid grid-cols-2 gap-2.5 rounded-md border border-rule bg-panel px-3.5 py-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  <div>
                    <div className="text-xs text-ink-muted">Expuestos</div>
                    <div className="font-data text-sm font-semibold text-ink">
                      {liveStats.exposed}/{liveStats.total}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Interesados</div>
                    <div className="font-data text-sm font-semibold text-data-teal">{liveStats.interested}</div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Considerando</div>
                    <div className="font-data text-sm font-semibold text-data-cobalt">{liveStats.considering}</div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Compradores</div>
                    <div className="font-data text-sm font-semibold text-signal">
                      {liveStats.buyers} ({formatPercent(liveStats.conversionTotal)})
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Ingresos</div>
                    <div className="font-data whitespace-nowrap text-sm font-semibold text-ink">
                      {formatSoles(liveStats.revenue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Costos</div>
                    <div className="font-data whitespace-nowrap text-sm font-semibold text-ink-muted">
                      {formatSoles(liveStats.cost)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Margen bruto</div>
                    <div className="font-data whitespace-nowrap text-sm font-semibold text-data-teal">
                      {formatSoles(liveStats.margin)}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* State filter */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setStateFilter('todos')}
                  className={`rounded border px-2.5 py-1 ${
                    stateFilter === 'todos' ? 'border-stage bg-stage text-panel' : 'border-rule bg-panel text-ink hover:bg-tray'
                  }`}
                >
                  Todos los estados
                </button>
                {(Object.keys(STATE_LABELS) as SimulationState[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStateFilter(st)}
                    className={`rounded border px-2.5 py-1 ${
                      stateFilter === st ? 'border-stage bg-stage text-panel' : 'border-rule bg-panel text-ink hover:bg-tray'
                    }`}
                  >
                    {STATE_LABELS[st]}
                  </button>
                ))}
              </div>

              <MarketStageCanvas
                consumers={population.consumidores}
                products={scenarioProducts}
                events={scenario.eventos}
                currentStep={currentStep}
                stateFilter={stateFilter}
                selectedConsumerId={selectedConsumerId}
                onSelectConsumer={setSelectedConsumerId}
              />

              {inspectedOutcome ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-panel px-3.5 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-ink">
                      {inspectedConsumer?.nombre_completo || inspectedOutcome.consumidor_id}
                    </span>
                    {inspectedConsumer?.dni ? (
                      <span className="font-data ml-2 text-ink-muted">DNI {inspectedConsumer.dni}</span>
                    ) : null}
                    <span className="font-data ml-1.5 text-ink-muted">({inspectedOutcome.consumidor_id})</span>
                    <span className="mx-2 text-rule">|</span>
                    <span>
                      Estado final: <strong>{STATE_LABELS[inspectedOutcome.estado_final]}</strong>
                    </span>
                    <span className="mx-2 text-rule">|</span>
                    <span>Publicidad: {inspectedOutcome.expuesto_publicidad ? 'Sí' : 'No'}</span>
                  </div>
                  <div className="font-data text-ink-muted">
                    Afinidad {(inspectedOutcome.puntaje_afinidad * 100).toFixed(1)}% · Prob. compra{' '}
                    {(inspectedOutcome.probabilidad_compra * 100).toFixed(1)}%
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
