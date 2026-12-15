import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Circle,
  Database,
  FlaskConical,
  FolderOpen,
  Footprints,
  Lock,
  PlayCircle,
  Store,
  Users,
} from 'lucide-react'
import { kinetApi, type FootwearCategory } from '@/shared/api'
import { CATEGORY_LABELS, CHANNEL_LABELS, formatPercent, formatSoles } from '@/shared/lib'
import { EChart, EmptyState, FootwearGlyph, ProvenanceTag } from '@/shared/ui'
import { getModuleAccess, useWorkspaceStore, type LabModuleKey } from '@/entities/workspace'

export function HomePage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const {
    activePopulationId,
    activeScenarioId,
    setActivePopulationId,
    setActiveScenarioId,
    setCompareScenarioId,
  } = useWorkspaceStore()

  const [primaryChartView, setPrimaryChartView] = useState<'estilos' | 'embudo'>('estilos')

  const populationsQuery = useQuery({ queryKey: ['populations'], queryFn: kinetApi.listPopulations })
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: kinetApi.listProducts })
  const scenariosQuery = useQuery({ queryKey: ['scenarios'], queryFn: () => kinetApi.listScenarios() })
  const mlModelsQuery = useQuery({ queryKey: ['ml-models'], queryFn: kinetApi.listMLModels })

  const demoMutation = useMutation({
    mutationFn: kinetApi.loadDemo,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['populations'] })
      queryClient.invalidateQueries({ queryKey: ['scenarios'] })
      setActivePopulationId(result.poblacion_id)
      setActiveScenarioId(result.escenario_base_id)
      setCompareScenarioId(result.escenario_experimento_id)
      navigate(`/mercado/${result.escenario_base_id}`)
    },
  })

  const populations = useMemo(() => populationsQuery.data ?? [], [populationsQuery.data])
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data])
  const scenarios = useMemo(() => scenariosQuery.data ?? [], [scenariosQuery.data])
  const mlModels = useMemo(() => mlModelsQuery.data ?? [], [mlModelsQuery.data])

  const activePopulation =
    populations.find((p) => p.id === activePopulationId) ?? populations[0] ?? null
  const activeScenario =
    scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0] ?? null

  const avgProductMarginPct = useMemo(() => {
    if (products.length === 0) return 0
    const sum = products.reduce((acc, p) => acc + ((p.precio - p.costo_unitario) / p.precio) * 100, 0)
    return sum / products.length
  }, [products])

  const bestMlModel = useMemo(() => {
    const nonDummy = mlModels.filter((m) => m.algoritmo !== 'dummy')
    if (nonDummy.length === 0) return mlModels[0] ?? null
    return nonDummy.reduce((best, cur) =>
      cur.metricas.f1_macro > best.metricas.f1_macro ? cur : best,
    )
  }, [mlModels])

  const isLoading = populationsQuery.isPending || scenariosQuery.isPending
  const hasExisting = populations.length > 0 || scenarios.length > 0

  const loadDemo = () => {
    if (hasExisting && !window.confirm('La demostración creará una población y dos escenarios nuevos. ¿Deseas continuar?')) {
      return
    }
    demoMutation.mutate()
  }

  // ECharts: Footwear preferences in active population
  const styleChartOption = useMemo(() => {
    const entries = Object.entries(activePopulation?.resumen.conteo_estilo ?? {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 112, right: 24, top: 14, bottom: 24 },
      xAxis: {
        type: 'value',
        axisLabel: { fontSize: 11, color: '#4b5563' },
        splitLine: { lineStyle: { color: '#e2e7ed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: entries.map(([k]) => CATEGORY_LABELS[k] ?? k),
        axisLabel: { fontSize: 11, color: '#17181a' },
      },
      series: [
        {
          name: 'Consumidores',
          type: 'bar',
          barMaxWidth: 18,
          data: entries.map(([, v], idx) => ({
            value: v,
            itemStyle: {
              color: idx === 0 ? '#b93e18' : idx < 3 ? '#1f6f50' : '#475569',
              borderRadius: [0, 4, 4, 0],
            },
          })),
        },
      ],
    }
  }, [activePopulation])

  // ECharts: Commercial funnel of active scenario
  const funnelChartOption = useMemo(() => {
    const stages = activeScenario?.metricas.embudo ?? []
    const colors = ['#475569', '#64748b', '#1f6f50', '#1d4ed8', '#b93e18']
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 48, right: 20, top: 16, bottom: 28 },
      xAxis: {
        type: 'category',
        data: stages.map((s) => s.etapa),
        axisLabel: { fontSize: 11, color: '#4b5563' },
      },
      yAxis: {
        type: 'value',
        axisLabel: { fontSize: 11, color: '#4b5563' },
        splitLine: { lineStyle: { color: '#e2e7ed' } },
      },
      series: [
        {
          name: 'Consumidores',
          type: 'bar',
          barMaxWidth: 42,
          data: stages.map((s, idx) => ({
            value: s.cantidad,
            itemStyle: { color: colors[idx % colors.length], borderRadius: [4, 4, 0, 0] },
          })),
        },
      ],
    }
  }, [activeScenario])

  // ECharts: Commercial channel preference distribution
  const channelChartOption = useMemo(() => {
    const entries = Object.entries(activePopulation?.resumen.conteo_canal ?? {}).sort((a, b) => b[1] - a[1])
    const colors = ['#1f6f50', '#1d4ed8', '#b93e18', '#9a5b13']
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 120, right: 20, top: 10, bottom: 22 },
      xAxis: {
        type: 'value',
        axisLabel: { fontSize: 11, color: '#4b5563' },
        splitLine: { lineStyle: { color: '#e2e7ed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: entries.map(([k]) => CHANNEL_LABELS[k] ?? k),
        axisLabel: { fontSize: 11, color: '#17181a' },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 16,
          data: entries.map(([, v], idx) => ({
            value: v,
            itemStyle: { color: colors[idx % colors.length], borderRadius: [0, 4, 4, 0] },
          })),
        },
      ],
    }
  }, [activePopulation])

  const readiness = {
    hasPopulations: populations.length > 0,
    hasScenarios: scenarios.length > 0,
  }
  const canAccessData = getModuleAccess('datos', readiness).unlocked
  const canAccessExperiments = getModuleAccess('experimentos', readiness).unlocked

  const workflowSteps: Array<{
    key: LabModuleKey
    to: string
    label: string
    detail: string
    done: boolean
    icon: typeof Users
  }> = [
    {
      key: 'poblaciones',
      to: '/poblaciones',
      label: 'Población sintética',
      detail: activePopulation ? `n=${activePopulation.tamano} · semilla #${activePopulation.semilla}` : 'Pendiente de generar',
      done: Boolean(activePopulation),
      icon: Users,
    },
    {
      key: 'productos',
      to: '/productos',
      label: 'Catálogo de calzado',
      detail: `${products.length} modelos experimentales`,
      done: products.length > 0,
      icon: Footprints,
    },
    {
      key: 'mercado',
      to: activeScenario ? `/mercado/${activeScenario.id}` : '/mercado',
      label: 'Simulación de mercado',
      detail: activeScenario
        ? `${activeScenario.metricas.compradores} compradores (${formatPercent(activeScenario.metricas.tasa_conversion)})`
        : 'Sin simulación ejecutada',
      done: Boolean(activeScenario),
      icon: Activity,
    },
    {
      key: 'experimentos',
      to: '/experimentos',
      label: 'Comparación A / B',
      detail: scenarios.length >= 2 ? `${scenarios.length} escenarios comparables` : 'Crea una variante de escenario',
      done: scenarios.length >= 2,
      icon: FlaskConical,
    },
    {
      key: 'datos',
      to: '/datos',
      label: 'Explorador de datos',
      detail: '7 datasets y diccionario pre/post decisión',
      done: Boolean(activePopulation),
      icon: Database,
    },
    {
      key: 'modelos',
      to: '/modelos',
      label: 'Modelos Scikit-learn',
      detail: bestMlModel
        ? `F1 macro ${formatPercent(bestMlModel.metricas.f1_macro * 100)}`
        : 'Pendiente de entrenamiento',
      done: mlModels.length > 0,
      icon: BrainCircuit,
    },
  ]

  const effectivePrimaryChart = primaryChartView === 'embudo' && activeScenario ? 'embudo' : 'estilos'

  return (
    <div className="flex flex-col gap-5">
      {/* Header strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Panel de investigación</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span>Resumen del espacio experimental de calzado.</span>
            {activePopulation ? (
              <ProvenanceTag
                kind="sintetico"
                detail={`n=${activePopulation.tamano} · semilla #${activePopulation.semilla}`}
              />
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/poblaciones"
            className="inline-flex items-center gap-1.5 rounded border border-rule bg-panel px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-tray"
          >
            <Users className="h-3.5 w-3.5" />
            Abrir poblaciones
          </Link>
          <button
            type="button"
            onClick={loadDemo}
            disabled={demoMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep disabled:opacity-60"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            {demoMutation.isPending ? 'Cargando demostración…' : 'Cargar demostración'}
          </button>
        </div>
      </section>

      {demoMutation.isError ? (
        <p role="alert" className="rounded border border-signal/35 bg-signal/10 px-3 py-2 text-xs text-signal-deep">
          No se pudo cargar la demostración. Revisa la conexión con el backend e inténtalo de nuevo.
        </p>
      ) : null}

      {/* Row 1: Telemetry Ledger Strip (real backend numbers, hairline dividers) */}
      <section
        aria-label="Indicadores del espacio activo"
        className="grid grid-cols-1 divide-y divide-rule rounded-lg border border-rule bg-panel sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-4">
          <div className="text-xs text-ink-muted">Población activa</div>
          <div className="font-data mt-1 text-xl font-semibold text-ink">
            {activePopulation ? `${activePopulation.tamano} consumidores` : 'Sin generar'}
          </div>
          <div className="font-data mt-1 text-xs text-ink-muted">
            {activePopulation
              ? `Edad ${activePopulation.resumen.edad_media} años · Presup. ${formatSoles(activePopulation.resumen.presupuesto_medio)}`
              : 'Crea una población o carga la demo'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-ink-muted">Catálogo experimental</div>
          <div className="font-data mt-1 text-xl font-semibold text-ink">{products.length} modelos</div>
          <div className="font-data mt-1 text-xs text-data-teal">
            {products.length > 0 ? `Margen bruto medio ${formatPercent(avgProductMarginPct)}` : 'Catálogo vacío'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-ink-muted">Última simulación</div>
          <div className="font-data mt-1 text-xl font-semibold text-ink">
            {activeScenario ? formatPercent(activeScenario.metricas.tasa_conversion) : 'Sin ejecutar'}
          </div>
          <div className="font-data mt-1 text-xs text-ink-muted">
            {activeScenario
              ? `${activeScenario.metricas.compradores} compras · Margen ${formatSoles(activeScenario.metricas.margen_bruto)}`
              : 'Ejecuta un escenario en Mercado'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-ink-muted">Modelos Scikit-learn</div>
          <div className="font-data mt-1 text-xl font-semibold text-ink">
            {mlModels.length > 0 ? `${mlModels.length} entrenados` : 'Pendiente'}
          </div>
          <div className="font-data mt-1 text-xs text-ink-muted">
            {bestMlModel
              ? `Mejor F1 macro: ${formatPercent(bestMlModel.metricas.f1_macro * 100)}`
              : 'Entrena en el módulo Modelos'}
          </div>
        </div>
      </section>

      {/* Row 2: Live Interactive Visualizations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* Left: Primary Chart with live toggle (Preferences vs Commercial Funnel) */}
        <section className="flex flex-col rounded-lg border border-rule bg-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {effectivePrimaryChart === 'estilos'
                  ? 'Preferencias de calzado en la población activa'
                  : `Embudo comercial · ${activeScenario?.nombre}`}
              </h2>
              <div className="mt-0.5">
                <ProvenanceTag
                  kind={effectivePrimaryChart === 'estilos' ? 'sintetico' : 'simulado'}
                  detail={
                    effectivePrimaryChart === 'estilos'
                      ? activePopulation
                        ? `n=${activePopulation.tamano}`
                        : 'sin datos'
                      : activeScenario
                        ? `semilla #${activeScenario.semilla}`
                        : undefined
                  }
                />
              </div>
            </div>

            <div className="flex items-center gap-0.5 rounded bg-tray p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPrimaryChartView('estilos')}
                className={`rounded px-2.5 py-1 font-medium ${
                  effectivePrimaryChart === 'estilos'
                    ? 'bg-panel text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Preferencias
              </button>
              <button
                type="button"
                disabled={!activeScenario}
                onClick={() => setPrimaryChartView('embudo')}
                className={`rounded px-2.5 py-1 font-medium ${
                  effectivePrimaryChart === 'embudo'
                    ? 'bg-panel text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-45'
                }`}
              >
                Embudo comercial
              </button>
            </div>
          </div>

          {activePopulation ? (
            <div className="mt-2">
              <EChart
                option={effectivePrimaryChart === 'estilos' ? styleChartOption : funnelChartOption}
                height={240}
                ariaLabel={
                  effectivePrimaryChart === 'estilos'
                    ? 'Distribución de preferencias de calzado'
                    : 'Embudo comercial simulado'
                }
              />
            </div>
          ) : (
            <EmptyState
              compact
              icon={BarChart3}
              title="Sin datos de población"
              description="Genera una población o carga la demostración para visualizar las distribuciones."
              className="mt-2 h-[240px]"
            />
          )}
        </section>

        {/* Right: Channel distribution + Footwear specimen strip */}
        <section className="flex flex-col justify-between gap-4 rounded-lg border border-rule bg-panel p-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Canales comerciales preferidos</h2>
              {canAccessData ? (
                <Link to="/datos" className="text-xs font-medium text-data-cobalt hover:underline">
                  Ver datos
                </Link>
              ) : null}
            </div>
            {activePopulation ? (
              <EChart
                option={channelChartOption}
                height={150}
                ariaLabel="Distribución de canales comerciales"
              />
            ) : (
              <EmptyState
                compact
                icon={Store}
                title="Sin población activa"
                description="Los canales preferidos aparecerán al generar consumidores."
                className="mt-2"
              />
            )}
          </div>

          {products.length > 0 ? (
            <div className="border-t border-rule pt-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Muestra del catálogo experimental</span>
                <Link to="/productos" className="font-medium text-data-cobalt hover:underline">
                  Explorar {products.length} modelos
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {products.slice(0, 4).map((p) => (
                  <Link
                    key={p.id}
                    to={`/productos/${p.id}`}
                    className="flex flex-col items-center rounded border border-rule/80 bg-surface px-2 py-2 text-center transition-colors hover:border-ink"
                  >
                    <FootwearGlyph category={p.categoria as FootwearCategory} className="h-8 w-14 text-stage" />
                    <span className="mt-1 w-full truncate text-xs font-medium text-ink">{p.nombre}</span>
                    <span className="font-data whitespace-nowrap text-xs text-ink-muted">
                      {formatSoles(p.precio)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Row 3: Recent Investigations + Scientific Workflow Progress */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section aria-labelledby="recientes-title" className="rounded-lg border border-rule bg-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="recientes-title" className="text-sm font-semibold text-ink">
              Investigaciones recientes
            </h2>
            {canAccessExperiments ? (
              <Link to="/experimentos" className="text-xs font-medium text-data-cobalt hover:underline">
                Comparar escenarios
              </Link>
            ) : null}
          </div>

          {isLoading ? (
            <p role="status" className="py-4 text-xs text-ink-muted">
              Cargando historial…
            </p>
          ) : !hasExisting ? (
            <EmptyState
              compact
              icon={FolderOpen}
              title="Espacio sin historial"
              description="Aún no hay poblaciones ni escenarios guardados en este espacio."
            />
          ) : (
            <ul className="divide-y divide-rule">
              {populations.slice(0, 3).map((pop) => (
                <li key={pop.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-data-teal" aria-hidden="true" />
                      <span className="truncate text-sm font-medium text-ink">{pop.nombre}</span>
                    </div>
                    <p className="font-data mt-0.5 text-xs text-ink-muted">
                      Población sintética · n={pop.tamano} · semilla #{pop.semilla}
                    </p>
                  </div>
                  <Link
                    to="/poblaciones"
                    onClick={() => setActivePopulationId(pop.id)}
                    className="inline-flex items-center gap-1 rounded border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-tray"
                  >
                    Abrir
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </li>
              ))}

              {scenarios.slice(0, 3).map((sc) => (
                <li key={sc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-data-cobalt" aria-hidden="true" />
                      <span className="truncate text-sm font-medium text-ink">{sc.nombre}</span>
                    </div>
                    <p className="font-data mt-0.5 text-xs text-ink-muted">
                      Simulación · {sc.metricas.compradores} compras ({formatPercent(sc.metricas.tasa_conversion)}) ·{' '}
                      {formatSoles(sc.metricas.ingresos)}
                    </p>
                  </div>
                  <Link
                    to={`/mercado/${sc.id}`}
                    onClick={() => {
                      setActivePopulationId(sc.poblacion_id)
                      setActiveScenarioId(sc.id)
                    }}
                    className="inline-flex items-center gap-1 rounded border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-tray"
                  >
                    Inspeccionar
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="flujo-title" className="rounded-lg border border-rule bg-panel p-4">
          <h2 id="flujo-title" className="mb-3 text-sm font-semibold text-ink">
            Flujo de experimentación
          </h2>
          <ul className="divide-y divide-rule">
            {workflowSteps.map((step) => {
              const Icon = step.icon
              const access = getModuleAccess(step.key, readiness)
              if (!access.unlocked) {
                return (
                  <li key={step.label}>
                    <div
                      aria-disabled="true"
                      title={access.reason ?? undefined}
                      className="flex cursor-not-allowed items-center justify-between gap-3 py-2.5 text-xs opacity-50"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Lock className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="font-medium text-ink">{step.label}</div>
                          <div className="truncate text-ink-muted">{access.reason}</div>
                        </div>
                      </div>
                      <Icon className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                    </div>
                  </li>
                )
              }
              return (
                <li key={step.label}>
                  <Link
                    to={step.to}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs transition-colors hover:text-signal"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {step.done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-data-teal" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-rule" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{step.label}</div>
                        <div className="truncate text-ink-muted">{step.detail}</div>
                      </div>
                    </div>
                    <Icon className="h-4 w-4 shrink-0 text-ink-muted" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
