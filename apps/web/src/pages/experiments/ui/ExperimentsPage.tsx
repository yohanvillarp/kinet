import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import {
  BarChart3,
  Columns2,
  GitCompare,
  Info,
  Layers,
  Lock,
  SlidersHorizontal,
} from 'lucide-react'
import { kinetApi } from '@/shared/api'
import { formatPercent, formatSoles } from '@/shared/lib'
import { EmptyState, LabLoader, notify } from '@/shared/ui'
import { getModuleAccess, useWorkspaceStore } from '@/entities/workspace'
import {
  alignScenarioOutcomes,
  matchesDiffFilter,
  type DiffFilter,
} from '../model/diffModel'
import { ExperimentAnalyticsDrawer } from './ExperimentAnalyticsDrawer'
import { ExperimentConfigDrawer, type QuickExpKind } from './ExperimentConfigDrawer'
import { ExperimentConsumerInspector } from './ExperimentConsumerInspector'
import { SyncedDualCanvas } from './SyncedDualCanvas'
import { UnifiedDiffCanvas } from './UnifiedDiffCanvas'

export function ExperimentsPage() {
  const queryClient = useQueryClient()
  const { id: routeExperimentId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    activePopulationId,
    activeScenarioId,
    compareScenarioId,
    preferences,
    setActiveScenarioId,
    setCompareScenarioId,
    updatePreferences,
  } = useWorkspaceStore()

  // Drawer & view mode state
  const [configOpen, setConfigOpen] = useState(false)
  const [analyticsOpen, setAnalyticsOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const viewMode = preferences.experimentsViewMode
  const setViewMode = (mode: 'unificado' | 'dual') => updatePreferences({ experimentsViewMode: mode })
  const diffFilter = preferences.experimentsDiffFilter as DiffFilter
  const setDiffFilter = (next: DiffFilter) => updatePreferences({ experimentsDiffFilter: next })
  const [selectedConsumerId, setSelectedConsumerId] = useState<string | null>(null)

  // Experiment creator parameters
  const [expKind, setExpKind] = useState<QuickExpKind>('precio')
  const [targetProductId, setTargetProductId] = useState<string>('')
  const [discountPct, setDiscountPct] = useState<number>(20)
  const [launchProductId, setLaunchProductId] = useState<string>('')
  const [newAdReach, setNewAdReach] = useState<number>(0.75)
  const [newAdInfluence, setNewAdInfluence] = useState<number>(0.45)

  const populationsQuery = useQuery({
    queryKey: ['populations'],
    queryFn: kinetApi.listPopulations,
  })
  const scenariosQuery = useQuery({
    queryKey: ['scenarios', activePopulationId],
    queryFn: () => kinetApi.listScenarios(activePopulationId ?? undefined),
  })
  const routeExperimentQuery = useQuery({
    queryKey: ['scenario', routeExperimentId],
    queryFn: () => kinetApi.getScenario(routeExperimentId!),
    enabled: Boolean(routeExperimentId),
  })
  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: kinetApi.listProducts,
  })

  const scenarios = scenariosQuery.data ?? []
  const routeScenario = routeExperimentQuery.data
  const scenarioAId =
    routeScenario?.escenario_padre_id ??
    searchParams.get('a') ??
    activeScenarioId ??
    scenarios[1]?.id ??
    scenarios[0]?.id ??
    null
  const scenarioBId =
    routeExperimentId ??
    searchParams.get('b') ??
    compareScenarioId ??
    scenarios.find((s) => s.id !== scenarioAId)?.id ??
    null

  const detailAQuery = useQuery({
    queryKey: ['scenario', scenarioAId],
    queryFn: () => kinetApi.getScenario(scenarioAId!),
    enabled: Boolean(scenarioAId),
  })
  const detailBQuery = useQuery({
    queryKey: ['scenario', scenarioBId],
    queryFn: () => kinetApi.getScenario(scenarioBId!),
    enabled: Boolean(scenarioBId),
  })
  const comparisonQuery = useQuery({
    queryKey: ['scenario-compare', scenarioAId, scenarioBId],
    queryFn: () => kinetApi.compareScenarios(scenarioAId!, scenarioBId!),
    enabled: Boolean(scenarioAId && scenarioBId && scenarioAId !== scenarioBId),
  })

  const baseScenario = detailAQuery.data ?? null
  const variantScenario = detailBQuery.data ?? null
  const comparison = comparisonQuery.data ?? null
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data])

  const populationQuery = useQuery({
    queryKey: ['population', baseScenario?.poblacion_id],
    queryFn: () => kinetApi.getPopulation(baseScenario!.poblacion_id),
    enabled: Boolean(baseScenario?.poblacion_id),
  })

  const createExperimentMutation = useMutation({
    mutationFn: kinetApi.runScenario,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['scenarios'] })
      setCompareScenarioId(created.id)
      setSearchParams((params) => {
        params.set('b', created.id)
        return params
      })
      setConfigOpen(false)
      notify({ message: 'Variante creada', detail: created.nombre })
    },
  })

  const baseProductIds = useMemo(
    () => baseScenario?.configuracion.productos_ids ?? [],
    [baseScenario],
  )
  const launchCandidates = useMemo(
    () => products.filter((p) => !baseProductIds.includes(p.id)),
    [products, baseProductIds],
  )

  const effectiveTargetId = targetProductId || baseProductIds[0] || ''
  const effectiveLaunchId = launchProductId || launchCandidates[0]?.id || ''

  const runQuickExperiment = () => {
    if (!baseScenario) return
    const cfg = baseScenario.configuracion

    if (expKind === 'precio' && effectiveTargetId) {
      const prodName = products.find((p) => p.id === effectiveTargetId)?.nombre ?? effectiveTargetId
      createExperimentMutation.mutate({
        ...cfg,
        nombre: `Precio: -${discountPct}% en ${prodName}`,
        descuentos: { ...cfg.descuentos, [effectiveTargetId]: discountPct / 100 },
        tipo_experimento: 'precio',
        escenario_padre_id: baseScenario.id,
      })
    } else if (expKind === 'lanzamiento' && effectiveLaunchId) {
      const prodName = products.find((p) => p.id === effectiveLaunchId)?.nombre ?? effectiveLaunchId
      createExperimentMutation.mutate({
        ...cfg,
        nombre: `Lanzamiento: ${prodName}`,
        productos_ids: [...cfg.productos_ids, effectiveLaunchId],
        tipo_experimento: 'lanzamiento',
        escenario_padre_id: baseScenario.id,
      })
    } else if (expKind === 'publicidad') {
      createExperimentMutation.mutate({
        ...cfg,
        nombre: `Publicidad: alcance ${Math.round(newAdReach * 100)}%`,
        alcance_publicidad: newAdReach,
        influencia_publicidad: newAdInfluence,
        tipo_experimento: 'publicidad',
        escenario_padre_id: baseScenario.id,
      })
    }
  }

  const aligned = useMemo(() => {
    if (!baseScenario || !variantScenario || !comparison?.misma_poblacion) {
      return {
        rows: [],
        counts: { total: 0, cambios: 0, solo_b: 0, solo_a: 0, ambos: 0, ninguno: 0 },
      }
    }
    return alignScenarioOutcomes(
      baseScenario.resultados,
      variantScenario.resultados,
      populationQuery.data?.consumidores ?? [],
    )
  }, [baseScenario, variantScenario, comparison?.misma_poblacion, populationQuery.data])

  const filteredRows = useMemo(
    () => aligned.rows.filter((r) => matchesDiffFilter(r, diffFilter)),
    [aligned.rows, diffFilter],
  )

  const selectedIndex = useMemo(() => {
    if (!selectedConsumerId) return -1
    return filteredRows.findIndex((r) => r.id === selectedConsumerId)
  }, [filteredRows, selectedConsumerId])

  const selectedItem = selectedIndex >= 0 ? filteredRows[selectedIndex] : null

  // Close overlays / selection on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (infoOpen) setInfoOpen(false)
      else if (selectedConsumerId) setSelectedConsumerId(null)
      else if (configOpen) setConfigOpen(false)
      else if (analyticsOpen) setAnalyticsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [infoOpen, selectedConsumerId, configOpen, analyticsOpen])

  if (routeExperimentId && routeExperimentQuery.isError) {
    return (
      <div className="flex flex-1 p-4">
        <EmptyState
          icon={GitCompare}
          title="Experimento no disponible"
          description="El identificador no corresponde a un escenario guardado."
          action={
            <Link
              to="/experimentos"
              className="inline-flex items-center rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel hover:bg-signal-deep"
            >
              Volver a experimentos
            </Link>
          }
        />
      </div>
    )
  }

  const readiness = {
    hasPopulations: (populationsQuery.data?.length ?? 0) > 0,
    hasScenarios: scenarios.length > 0,
  }
  const moduleAccess = getModuleAccess('experimentos', readiness)

  if (!scenariosQuery.isPending && !moduleAccess.unlocked) {
    return (
      <div className="flex flex-1 p-4">
        <EmptyState
          icon={Lock}
          title="Laboratorio de experimentos bloqueado"
          description={
            moduleAccess.reason ??
            'Ejecuta al menos una simulación en Mercado para comparar escenarios A / B.'
          }
          action={
            moduleAccess.actionTo && moduleAccess.actionLabel ? (
              <Link
                to={moduleAccess.actionTo}
                className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep"
              >
                {moduleAccess.actionLabel}
              </Link>
            ) : null
          }
        />
      </div>
    )
  }

  const handleOpenConfig = () => {
    setConfigOpen((prev) => {
      const next = !prev
      if (next) setAnalyticsOpen(false)
      return next
    })
  }

  const handleOpenAnalytics = () => {
    setAnalyticsOpen((prev) => {
      const next = !prev
      if (next) {
        setConfigOpen(false)
        setSelectedConsumerId(null)
      }
      return next
    })
  }

  const handleSelectConsumer = (id: string | null) => {
    setSelectedConsumerId(id)
    if (id) {
      setConfigOpen(false)
      setAnalyticsOpen(false)
    }
  }

  const marginTradeoff =
    Boolean(comparison) &&
    comparison!.diferencias.compradores > 0 &&
    comparison!.diferencias.margen_bruto < 0

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper">
      {/* Compact single-row laboratory control strip */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-panel px-3 py-2 lg:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={handleOpenConfig}
            aria-expanded={configOpen}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              configOpen
                ? 'border-stage bg-stage text-panel'
                : 'border-rule bg-surface text-ink hover:bg-tray'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Configurar
          </button>

          {comparison ? (
            <div className="hidden min-w-0 items-center gap-1.5 text-xs text-ink-muted md:flex">
              <span className="max-w-44 truncate font-medium text-ink" title={comparison.escenario_a.nombre}>
                A: {comparison.escenario_a.nombre}
              </span>
              <span>→</span>
              <span className="max-w-44 truncate font-medium text-ink" title={comparison.escenario_b.nombre}>
                B: {comparison.escenario_b.nombre}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {/* View mode switcher */}
          {comparison?.misma_poblacion ? (
            <div className="flex items-center gap-0.5 rounded-md border border-rule bg-surface p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('unificado')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                  viewMode === 'unificado' ? 'bg-stage text-panel' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Unificado
              </button>
              <button
                type="button"
                onClick={() => setViewMode('dual')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                  viewMode === 'dual' ? 'bg-stage text-panel' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                Lienzos A / B
              </button>
            </div>
          ) : null}

          {/* Bottom analytics drawer toggle */}
          {comparison ? (
            <button
              type="button"
              onClick={handleOpenAnalytics}
              aria-expanded={analyticsOpen}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                analyticsOpen
                  ? 'border-stage bg-stage text-panel'
                  : 'border-rule bg-surface text-ink hover:bg-tray'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Análisis
            </button>
          ) : null}

          {/* Discreet synthetic scope + on-demand methodological info */}
          <div className="relative flex items-center gap-1 text-xs text-ink-muted">
            <span className="hidden sm:inline">Sintético</span>
            <button
              type="button"
              onClick={() => setInfoOpen((v) => !v)}
              aria-label="Información metodológica de la comparación"
              aria-expanded={infoOpen}
              className="rounded p-1 text-ink-muted transition-colors hover:bg-tray hover:text-ink"
            >
              <Info className="h-3.5 w-3.5" />
            </button>

            {infoOpen ? (
              <div
                role="dialog"
                aria-label="Nota metodológica"
                className="absolute top-8 right-0 z-40 w-72 rounded-lg border border-rule bg-panel p-3 text-xs text-ink shadow-lg"
              >
                <div className="font-semibold text-ink">
                  {comparison?.es_exploratoria
                    ? 'Comparación exploratoria'
                    : 'Comparación controlada'}
                </div>
                <p className="mt-1 leading-relaxed text-ink-muted">
                  {comparison?.advertencia ??
                    'Los resultados provienen del simulador sobre consumidores sintéticos y no constituyen efectos causales comprobados en mercados reales.'}
                </p>
                {comparison ? (
                  <p className="font-data mt-2 border-t border-rule pt-1.5 text-ink-muted">
                    Semillas: #{comparison.escenario_a.semilla} / #{comparison.escenario_b.semilla}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Priority 4-metric delta ledger strip */}
      {comparison ? (
        <section
          aria-label="Diferencias clave entre escenarios"
          className="z-10 grid grid-cols-2 divide-y divide-rule border-b border-rule bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          {[
            {
              label: 'Conversión',
              fromTo: `${formatPercent(comparison.escenario_a.metricas.tasa_conversion)} → ${formatPercent(comparison.escenario_b.metricas.tasa_conversion)}`,
              delta: `${comparison.diferencias.tasa_conversion >= 0 ? '+' : ''}${comparison.diferencias.tasa_conversion.toFixed(2)} pp`,
              tone:
                comparison.diferencias.tasa_conversion > 0
                  ? 'text-data-teal'
                  : comparison.diferencias.tasa_conversion < 0
                    ? 'text-signal-deep'
                    : 'text-ink-muted',
              note: null as string | null,
            },
            {
              label: 'Compradores',
              fromTo: `${comparison.escenario_a.metricas.compradores} → ${comparison.escenario_b.metricas.compradores}`,
              delta: `${comparison.diferencias.compradores >= 0 ? '+' : ''}${comparison.diferencias.compradores}`,
              tone:
                comparison.diferencias.compradores > 0
                  ? 'text-data-teal'
                  : comparison.diferencias.compradores < 0
                    ? 'text-signal-deep'
                    : 'text-ink-muted',
              note: aligned.counts.cambios > 0 ? `${aligned.counts.cambios} cambios` : null,
            },
            {
              label: 'Ingresos',
              fromTo: `${formatSoles(comparison.escenario_a.metricas.ingresos)} → ${formatSoles(comparison.escenario_b.metricas.ingresos)}`,
              delta: `${comparison.diferencias.ingresos >= 0 ? '+' : ''}${formatSoles(comparison.diferencias.ingresos)}`,
              tone:
                comparison.diferencias.ingresos > 0
                  ? 'text-data-teal'
                  : comparison.diferencias.ingresos < 0
                    ? 'text-signal-deep'
                    : 'text-ink-muted',
              note: null as string | null,
            },
            {
              label: 'Margen bruto',
              fromTo: `${formatSoles(comparison.escenario_a.metricas.margen_bruto)} → ${formatSoles(comparison.escenario_b.metricas.margen_bruto)}`,
              delta: `${comparison.diferencias.margen_bruto >= 0 ? '+' : ''}${formatSoles(comparison.diferencias.margen_bruto)}`,
              tone:
                comparison.diferencias.margen_bruto > 0
                  ? 'text-data-teal'
                  : comparison.diferencias.margen_bruto < 0
                    ? 'text-signal-deep'
                    : 'text-ink-muted',
              note: marginTradeoff ? 'Mayor volumen, menor margen' : null,
            },
          ].map((kpi) => (
            <div key={kpi.label} className="flex items-baseline justify-between gap-2 px-3.5 py-2">
              <div className="min-w-0">
                <div className="text-xs text-ink-muted">{kpi.label}</div>
                <div className="font-data truncate text-xs text-ink">{kpi.fromTo}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className={`font-data text-sm font-semibold whitespace-nowrap ${kpi.tone}`}>
                  {kpi.delta}
                </div>
                {kpi.note ? <div className="text-[11px] text-ink-muted">{kpi.note}</div> : null}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {/* Main full-viewport visualization surface */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {createExperimentMutation.isPending ||
        (Boolean(scenarioAId && scenarioBId && scenarioAId !== scenarioBId) && comparisonQuery.isPending) ? (
          <LabLoader
            label={
              createExperimentMutation.isPending
                ? 'Ejecutando variante del experimento…'
                : 'Comparando escenarios…'
            }
            detail="Alineando decisiones por consumidor entre A y B"
          />
        ) : !comparison ? (
          <div className="flex flex-1 p-4">
            <EmptyState
              icon={GitCompare}
              title="Crea o selecciona una variante para comparar"
              description="Abre el panel Configurar para duplicar el escenario actual con cambios de precio, lanzamiento o publicidad."
              action={
                <button
                  type="button"
                  onClick={() => setConfigOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Configurar experimento
                </button>
              }
            />
          </div>
        ) : !comparison.misma_poblacion ? (
          <div className="flex flex-1 p-4">
            <EmptyState
              icon={GitCompare}
              title="Escenarios de poblaciones distintas"
              description="Los indicadores superiores comparan ambos escenarios. Para inspeccionar cambios por consumidor, selecciona dos escenarios sobre la misma población."
              action={
                <button
                  type="button"
                  onClick={() => setAnalyticsOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded border border-rule bg-panel px-3.5 py-2 text-xs font-medium text-ink hover:bg-tray"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir análisis detallado
                </button>
              }
            />
          </div>
        ) : viewMode === 'unificado' ? (
          <UnifiedDiffCanvas
            rows={aligned.rows}
            counts={aligned.counts}
            filter={diffFilter}
            selectedConsumerId={selectedConsumerId}
            onSelectConsumer={handleSelectConsumer}
            onFilterChange={setDiffFilter}
          />
        ) : (
          <SyncedDualCanvas
            nameA={comparison.escenario_a.nombre}
            nameB={comparison.escenario_b.nombre}
            rows={aligned.rows}
            counts={aligned.counts}
            filter={diffFilter}
            selectedConsumerId={selectedConsumerId}
            onSelectConsumer={handleSelectConsumer}
            onFilterChange={setDiffFilter}
          />
        )}

        {/* Left animated config drawer */}
        <ExperimentConfigDrawer
          open={configOpen}
          onClose={() => setConfigOpen(false)}
          scenarios={scenarios}
          scenarioAId={scenarioAId}
          scenarioBId={scenarioBId}
          onChangeScenarioA={(id) => {
            setActiveScenarioId(id)
            setSelectedConsumerId(null)
            setSearchParams((params) => {
              params.set('a', id)
              return params
            })
          }}
          onChangeScenarioB={(id) => {
            setCompareScenarioId(id)
            setSelectedConsumerId(null)
            setSearchParams((params) => {
              params.set('b', id)
              return params
            })
          }}
          expKind={expKind}
          onChangeExpKind={setExpKind}
          baseProductIds={baseProductIds}
          products={products}
          effectiveTargetId={effectiveTargetId}
          onChangeTargetId={setTargetProductId}
          discountPct={discountPct}
          onChangeDiscountPct={setDiscountPct}
          launchCandidates={launchCandidates}
          effectiveLaunchId={effectiveLaunchId}
          onChangeLaunchId={setLaunchProductId}
          newAdReach={newAdReach}
          onChangeAdReach={setNewAdReach}
          newAdInfluence={newAdInfluence}
          onChangeAdInfluence={setNewAdInfluence}
          isRunning={createExperimentMutation.isPending}
          onRunExperiment={runQuickExperiment}
        />

        {/* Right animated consumer diff inspector */}
        {comparison ? (
          <ExperimentConsumerInspector
            item={selectedItem}
            index={selectedIndex}
            total={filteredRows.length}
            nameA={comparison.escenario_a.nombre}
            nameB={comparison.escenario_b.nombre}
            products={products}
            onPrev={() => {
              if (filteredRows.length === 0) return
              const prevIdx = (selectedIndex - 1 + filteredRows.length) % filteredRows.length
              setSelectedConsumerId(filteredRows[prevIdx].id)
            }}
            onNext={() => {
              if (filteredRows.length === 0) return
              const nextIdx = (selectedIndex + 1) % filteredRows.length
              setSelectedConsumerId(filteredRows[nextIdx].id)
            }}
            onClose={() => setSelectedConsumerId(null)}
          />
        ) : null}

        {/* Bottom animated analytics drawer */}
        {comparison ? (
          <ExperimentAnalyticsDrawer
            open={analyticsOpen}
            onClose={() => setAnalyticsOpen(false)}
            comparison={comparison}
            counts={aligned.counts}
          />
        ) : null}
      </div>
    </div>
  )
}
