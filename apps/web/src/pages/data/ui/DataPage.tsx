import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  Columns3,
  Download,
  Grid2x2,
  Lock,
  Search,
  Table2,
  Users,
  X,
} from 'lucide-react'
import { kinetApi, type DatasetType } from '@/shared/api'
import { EChart, EmptyState, LabLoader } from '@/shared/ui'
import { getModuleAccess, isScenarioDataset, useWorkspaceStore } from '@/entities/workspace'
import {
  READABLE_COLUMNS,
  applyStructuredFilters,
  buildCategoryFrequencies,
  buildNumericHistogram,
  isCodeColumn,
  isNumericColumn,
  type StructuredFilter,
} from '../model/dataFormatting'
import { DataDictionaryDrawer } from './DataDictionaryDrawer'
import { DataTableVirtualized } from './DataTableVirtualized'
import { VariableInspectorDrawer } from './VariableInspectorDrawer'

const DATASET_OPTIONS: Array<{ value: DatasetType; label: string }> = [
  { value: 'consumidores', label: 'Consumidores' },
  { value: 'productos', label: 'Productos' },
  { value: 'exposicion', label: 'Exposición' },
  { value: 'interacciones', label: 'Interacciones' },
  { value: 'decisiones', label: 'Decisiones' },
  { value: 'transacciones', label: 'Transacciones' },
  { value: 'resultados', label: 'Resultados' },
]

type ExploreMode = 'tabla' | 'distribuciones' | 'correlaciones'

export function DataPage() {
  const {
    activePopulationId,
    activeScenarioId,
    preferences,
    setActivePopulationId,
    setActiveScenarioId,
    updatePreferences,
    setDataHiddenCols,
  } = useWorkspaceStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const datasetParam = searchParams.get('dataset')

  const exploreMode = preferences.dataExploreMode
  const setExploreMode = (mode: ExploreMode) => updatePreferences({ dataExploreMode: mode })
  const [globalFilter, setGlobalFilter] = useState('')
  const [structuredFilters, setStructuredFilters] = useState<StructuredFilter[]>([])
  const [columnSearch, setColumnSearch] = useState('')
  const [showColumnMenu, setShowColumnMenu] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [inspectedCol, setInspectedCol] = useState<string | null>(null)
  const [dictionaryOpen, setDictionaryOpen] = useState(false)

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
  const effectiveScenarioId =
    scenarios.some((s) => s.id === activeScenarioId)
      ? activeScenarioId
      : (scenarios[0]?.id ?? null)

  const hasPopulations = populations.length > 0
  const hasScenarios = scenarios.length > 0
  const moduleAccess = getModuleAccess('datos', { hasPopulations, hasScenarios })

  const requestedDataset = DATASET_OPTIONS.some((item) => item.value === datasetParam)
    ? (datasetParam as DatasetType)
    : hasScenarios
      ? 'decisiones'
      : 'consumidores'
  const datasetType: DatasetType =
    !hasScenarios && isScenarioDataset(requestedDataset) ? 'consumidores' : requestedDataset

  const hiddenCols = useMemo(
    () => preferences.dataHiddenColsByDataset[datasetType] ?? {},
    [preferences.dataHiddenColsByDataset, datasetType],
  )
  const setHiddenCols = (
    updater: Record<string, boolean> | ((prev: Record<string, boolean>) => Record<string, boolean>),
  ) => {
    const next = typeof updater === 'function' ? updater(hiddenCols) : updater
    setDataHiddenCols(datasetType, next)
  }

  const datasetQuery = useQuery({
    queryKey: ['dataset', datasetType, effectivePopId, effectiveScenarioId],
    queryFn: () => kinetApi.getDataset(datasetType, effectivePopId, effectiveScenarioId),
    enabled: moduleAccess.unlocked,
  })

  const dataset = datasetQuery.data ?? null
  const datasetLabel = DATASET_OPTIONS.find((d) => d.value === datasetType)?.label ?? datasetType

  const visibleColumns = useMemo(() => {
    if (!dataset) return []
    return dataset.diccionario.map((d) => d.columna).filter((col) => !hiddenCols[col])
  }, [dataset, hiddenCols])

  const filteredRows = useMemo(() => {
    if (!dataset) return []
    return applyStructuredFilters(dataset.filas, structuredFilters, globalFilter)
  }, [dataset, structuredFilters, globalFilter])

  const inspectedDict = useMemo(
    () => (inspectedCol ? dataset?.diccionario.find((d) => d.columna === inspectedCol) ?? null : null),
    [dataset, inspectedCol],
  )
  const inspectedStat = useMemo(
    () =>
      inspectedCol
        ? dataset?.estadisticas.find((s) => String(s.columna) === inspectedCol) ?? null
        : null,
    [dataset, inspectedCol],
  )

  const filteredDictForMenu = useMemo(() => {
    const entries = dataset?.diccionario ?? []
    const q = columnSearch.trim().toLowerCase()
    if (!q) return entries
    return entries.filter((d) => {
      const label = (READABLE_COLUMNS[d.columna] ?? d.columna).toLowerCase()
      return label.includes(q) || d.columna.toLowerCase().includes(q)
    })
  }, [dataset, columnSearch])

  // Distributions grid cards (key non-ID variables)
  const distributionCards = useMemo(() => {
    if (!dataset || filteredRows.length === 0) return []
    return dataset.diccionario
      .filter((d) => !isCodeColumn(d.columna) && d.columna !== 'nombre_completo' && d.columna !== 'nombre')
      .slice(0, 9)
      .map((entry) => {
        const col = entry.columna
        const numeric = isNumericColumn(col, entry.tipo_dato)
        const label = READABLE_COLUMNS[col] ?? col
        if (numeric) {
          const bins = buildNumericHistogram(filteredRows, col, 7)
          return {
            col,
            label,
            kind: 'Numérica',
            option: {
              tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
              grid: { left: 34, right: 10, top: 10, bottom: 32 },
              xAxis: {
                type: 'category',
                data: bins.map((b) => b.label),
                axisLabel: { fontSize: 9, rotate: 24, color: '#4b5563' },
              },
              yAxis: {
                type: 'value',
                axisLabel: { fontSize: 9, color: '#4b5563' },
                splitLine: { lineStyle: { color: '#e2e7ed' } },
              },
              series: [
                {
                  type: 'bar',
                  barMaxWidth: 22,
                  data: bins.map((b) => b.count),
                  itemStyle: { color: '#1f6f50', borderRadius: [2, 2, 0, 0] },
                },
              ],
            },
          }
        }
        const freqs = buildCategoryFrequencies(filteredRows, col, 6)
        return {
          col,
          label,
          kind: 'Categórica',
          option: {
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            grid: { left: 88, right: 14, top: 8, bottom: 18 },
            xAxis: {
              type: 'value',
              axisLabel: { fontSize: 9, color: '#4b5563' },
              splitLine: { lineStyle: { color: '#e2e7ed' } },
            },
            yAxis: {
              type: 'category',
              inverse: true,
              data: freqs.map((f) => f.label),
              axisLabel: { fontSize: 9, color: '#17181a', width: 80, overflow: 'truncate' },
            },
            series: [
              {
                type: 'bar',
                barMaxWidth: 14,
                data: freqs.map((f, idx) => ({
                  value: f.count,
                  itemStyle: {
                    color: idx === 0 ? '#b93e18' : '#475569',
                    borderRadius: [0, 2, 2, 0],
                  },
                })),
              },
            ],
          },
        }
      })
  }, [dataset, filteredRows])

  // Correlation heatmap (strictly numeric variables with variance)
  const correlationOption = useMemo(() => {
    if (!dataset?.correlaciones?.columnas?.length) return null
    const vars: string[] = dataset.correlaciones.columnas
    const labels = vars.map((v) => READABLE_COLUMNS[v] ?? v)
    const valores: Array<[number, number, number]> = dataset.correlaciones.valores
    return {
      tooltip: {
        position: 'top',
        formatter: (params: { value: [number, number, number] }) =>
          `${labels[params.value[1]]} × ${labels[params.value[0]]}: ${params.value[2]}`,
      },
      grid: { left: 132, right: 24, top: 16, bottom: 92 },
      xAxis: { type: 'category', data: labels, axisLabel: { rotate: 32, fontSize: 10, color: '#4b5563' } },
      yAxis: { type: 'category', data: labels, axisLabel: { fontSize: 10, color: '#17181a' } },
      visualMap: {
        min: -1,
        max: 1,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 4,
        inRange: { color: ['#1d4ed8', '#f7f8fa', '#b93e18'] },
      },
      series: [{ type: 'heatmap', data: valores, label: { show: true, fontSize: 10 } }],
    }
  }, [dataset])

  // Escape key closes drawers and popovers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (showColumnMenu) setShowColumnMenu(false)
      else if (showExportMenu) setShowExportMenu(false)
      else if (inspectedCol) setInspectedCol(null)
      else if (dictionaryOpen) setDictionaryOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showColumnMenu, showExportMenu, inspectedCol, dictionaryOpen])

  if (!populationsQuery.isPending && !moduleAccess.unlocked) {
    return (
      <div className="flex flex-1 p-4">
        <EmptyState
          icon={Lock}
          title="Explorador de datos bloqueado"
          description={moduleAccess.reason ?? 'Genera primero una población para explorar datasets.'}
          action={
            moduleAccess.actionTo && moduleAccess.actionLabel ? (
              <Link
                to={moduleAccess.actionTo}
                className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {moduleAccess.actionLabel}
              </Link>
            ) : null
          }
        />
      </div>
    )
  }

  const toggleStructuredFilter = (next: StructuredFilter) => {
    setStructuredFilters((prev) => {
      const exists = prev.some((f) => f.id === next.id)
      if (exists) return prev.filter((f) => f.id !== next.id)
      return [...prev, next]
    })
  }

  const handleSelectDataset = (nextType: DatasetType) => {
    setSearchParams((params) => {
      params.set('dataset', nextType)
      return params
    })
    setStructuredFilters([])
    setInspectedCol(null)
    setGlobalFilter('')
  }

  const handleInspectColumn = (col: string) => {
    setDictionaryOpen(false)
    setInspectedCol((prev) => (prev === col ? null : col))
  }

  const activeScenarioObj = scenarios.find((s) => s.id === effectiveScenarioId) ?? null
  const needsScenarioSource = isScenarioDataset(datasetType)

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper">
      {/* Level 1: Dataset Selection & Provenance Bar */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-panel px-3 py-2 lg:px-4">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Conjuntos de datos">
          {DATASET_OPTIONS.map((opt) => {
            const tabLocked = !hasScenarios && isScenarioDataset(opt.value)
            const active = datasetType === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={tabLocked}
                aria-disabled={tabLocked}
                title={tabLocked ? 'Ejecuta primero una simulación en Mercado para generar este dataset' : undefined}
                onClick={() => {
                  if (!tabLocked) handleSelectDataset(opt.value)
                }}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  tabLocked
                    ? 'cursor-not-allowed text-ink-muted/50'
                    : active
                      ? 'bg-stage text-panel'
                      : 'text-ink-muted hover:bg-tray hover:text-ink'
                }`}
              >
                <span>{opt.label}</span>
                {tabLocked ? <Lock className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>

        {/* Population & Scenario source selectors + discreet synthetic provenance */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Población de origen"
            value={effectivePopId ?? ''}
            onChange={(e) => {
              const id = e.target.value || null
              setActivePopulationId(id)
              setActiveScenarioId(null)
              setStructuredFilters([])
              setInspectedCol(null)
            }}
            className="max-w-44 rounded border border-rule bg-surface px-2 py-1 text-ink"
          >
            {populations.map((pop) => (
              <option key={pop.id} value={pop.id}>
                {pop.nombre} (n={pop.tamano})
              </option>
            ))}
          </select>

          {hasScenarios ? (
            <select
              aria-label="Escenario de origen"
              value={effectiveScenarioId ?? ''}
              onChange={(e) => {
                setActiveScenarioId(e.target.value || null)
                setStructuredFilters([])
                setInspectedCol(null)
              }}
              className="max-w-44 rounded border border-rule bg-surface px-2 py-1 text-ink"
            >
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.nombre}
                </option>
              ))}
            </select>
          ) : null}

          <span className="hidden text-ink-muted xl:inline">
            Sintético{needsScenarioSource && activeScenarioObj ? ` · ${activeScenarioObj.nombre}` : ''}
          </span>
        </div>
      </div>

      {/* Level 2: Exploration Tools Bar (Mode + Search + Columns + Dictionary + Unified Export) */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-surface px-3 py-1.5 text-xs lg:px-4">
        <div className="flex flex-wrap items-center gap-2">
          {/* Exploration modes: Tabla · Distribuciones · Correlaciones */}
          <div className="flex items-center gap-0.5 rounded border border-rule bg-panel p-0.5">
            {(
              [
                ['tabla', 'Tabla', Table2],
                ['distribuciones', 'Distribuciones', BarChart3],
                ['correlaciones', 'Correlaciones', Grid2x2],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setExploreMode(key)}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                  exploreMode === key
                    ? 'bg-stage text-panel'
                    : 'text-ink-muted hover:bg-tray hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Search input */}
          <label className="relative flex w-52 items-center sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="search"
              placeholder="Buscar en registros…"
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="w-full rounded border border-rule bg-panel py-1 pr-2.5 pl-8 text-xs text-ink"
            />
          </label>

          <span className="font-data text-ink-muted">
            {filteredRows.length} / {dataset?.filas.length ?? 0} filas
          </span>
        </div>

        {/* Right controls: Columns with search, Dictionary, Unified Export */}
        <div className="flex items-center gap-1.5">
          {/* Columns manager popover */}
          {datasetQuery.isPending ? (
          <LabLoader
            label="Cargando conjunto de datos…"
            detail="Calculando estadísticas descriptivas y correlaciones"
          />
        ) : exploreMode === 'tabla' ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowColumnMenu((v) => !v)
                  setShowExportMenu(false)
                }}
                aria-expanded={showColumnMenu}
                className="inline-flex items-center gap-1.5 rounded border border-rule bg-panel px-2.5 py-1 font-medium text-ink hover:bg-tray"
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                Columnas ({visibleColumns.length})
              </button>

              {showColumnMenu && dataset ? (
                <div className="absolute right-0 z-40 mt-1 flex w-64 flex-col rounded-lg border border-rule bg-panel p-2 shadow-lg">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <input
                      type="search"
                      value={columnSearch}
                      onChange={(e) => setColumnSearch(e.target.value)}
                      placeholder="Buscar columna…"
                      className="w-full rounded border border-rule bg-surface px-2 py-1 text-xs text-ink"
                    />
                    {Object.values(hiddenCols).some(Boolean) ? (
                      <button
                        type="button"
                        onClick={() => setHiddenCols({})}
                        className="shrink-0 text-[11px] font-medium text-data-cobalt hover:underline"
                      >
                        Todas
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {filteredDictForMenu.map((d) => (
                      <label
                        key={d.columna}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-tray"
                      >
                        <input
                          type="checkbox"
                          checked={!hiddenCols[d.columna]}
                          onChange={() =>
                            setHiddenCols((prev) => ({ ...prev, [d.columna]: !prev[d.columna] }))
                          }
                          className="accent-signal"
                        />
                        <span className="truncate text-ink">{READABLE_COLUMNS[d.columna] ?? d.columna}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Dictionary drawer trigger */}
          <button
            type="button"
            onClick={() => {
              setInspectedCol(null)
              setDictionaryOpen((v) => !v)
            }}
            aria-expanded={dictionaryOpen}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-medium transition-colors ${
              dictionaryOpen
                ? 'border-stage bg-stage text-panel'
                : 'border-rule bg-panel text-ink hover:bg-tray'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Diccionario
          </button>

          {/* Unified Export menu (CSV & JSON) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowExportMenu((v) => !v)
                setShowColumnMenu(false)
              }}
              aria-expanded={showExportMenu}
              className="inline-flex items-center gap-1 rounded border border-rule bg-panel px-2.5 py-1 font-medium text-ink hover:bg-tray"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Exportar
              <ChevronDown className="h-3 w-3 opacity-60" aria-hidden="true" />
            </button>

            {showExportMenu ? (
              <div className="absolute right-0 z-40 mt-1 flex w-44 flex-col rounded-lg border border-rule bg-panel p-1 shadow-lg">
                <a
                  href={kinetApi.getExportUrl(datasetType, 'csv', effectivePopId, effectiveScenarioId)}
                  onClick={() => setShowExportMenu(false)}
                  className="rounded px-2.5 py-1.5 text-ink hover:bg-tray"
                >
                  Descargar CSV
                </a>
                <a
                  href={kinetApi.getExportUrl(datasetType, 'json', effectivePopId, effectiveScenarioId)}
                  onClick={() => setShowExportMenu(false)}
                  className="rounded px-2.5 py-1.5 text-ink hover:bg-tray"
                >
                  Descargar JSON
                </a>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Active structured filter chips (only visible when filtering) */}
      {structuredFilters.length > 0 ? (
        <div className="z-10 flex flex-wrap items-center gap-1.5 border-b border-rule bg-panel px-3 py-1.5 text-xs lg:px-4">
          <span className="text-ink-muted">Filtros activos:</span>
          {structuredFilters.map((f) => (
            <span
              key={f.id}
              className="inline-flex items-center gap-1 rounded bg-stage px-2 py-0.5 font-medium text-panel"
            >
              <span>{f.label}</span>
              <button
                type="button"
                aria-label={`Quitar filtro ${f.label}`}
                onClick={() => setStructuredFilters((prev) => prev.filter((item) => item.id !== f.id))}
                className="rounded p-0.5 hover:bg-panel/20"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => setStructuredFilters([])}
            className="ml-1 text-ink-muted underline hover:text-ink"
          >
            Limpiar todo
          </button>
        </div>
      ) : null}

      {/* Main full-width exploration workspace */}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-3">
        {datasetQuery.isPending ? (
          <LabLoader
            label="Cargando conjunto de datos…"
            detail="Calculando estadísticas descriptivas y correlaciones"
          />
        ) : exploreMode === 'tabla' ? (
          filteredRows.length === 0 ? (
            <EmptyState
              icon={Table2}
              title="Sin registros para mostrar"
              description={
                structuredFilters.length > 0 || globalFilter
                  ? 'Ningún registro coincide con los filtros actuales.'
                  : 'Genera una población o ejecuta una simulación para explorar datos.'
              }
              action={
                structuredFilters.length > 0 || globalFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStructuredFilters([])
                      setGlobalFilter('')
                    }}
                    className="rounded border border-rule bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-tray"
                  >
                    Restablecer filtros
                  </button>
                ) : null
              }
            />
          ) : (
            <DataTableVirtualized
              rows={filteredRows}
              visibleColumns={visibleColumns}
              dictionary={dataset?.diccionario ?? []}
              inspectedColumn={inspectedCol}
              onInspectColumn={handleInspectColumn}
            />
          )
        ) : null}

        {!datasetQuery.isPending && exploreMode === 'distribuciones' ? (
          distributionCards.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Sin variables para graficar"
              description="Selecciona un conjunto de datos con registros para inspeccionar sus distribuciones."
            />
          ) : (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto md:grid-cols-2 xl:grid-cols-3">
              {distributionCards.map((card) => (
                <div
                  key={card.col}
                  className="flex flex-col rounded-lg border border-rule bg-panel p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="truncate font-semibold text-ink">{card.label}</span>
                      <span className="ml-1.5 text-[11px] text-ink-muted">{card.kind}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleInspectColumn(card.col)}
                      className="shrink-0 rounded border border-rule bg-surface px-2 py-0.5 text-[11px] font-medium text-ink hover:bg-tray"
                    >
                      Inspeccionar
                    </button>
                  </div>
                  <EChart option={card.option} height={175} ariaLabel={`Distribución de ${card.label}`} />
                </div>
              ))}
            </div>
          )
        ) : null}

        {!datasetQuery.isPending && exploreMode === 'correlaciones' ? (
          correlationOption ? (
            <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-rule bg-panel p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <h2 className="font-semibold text-ink">Matriz de correlaciones (variables numéricas)</h2>
                <span className="font-data text-ink-muted">
                  Pearson · n={dataset?.filas.length ?? 0}
                </span>
              </div>
              <div className="min-h-0 flex-1">
                <EChart option={correlationOption} height={420} ariaLabel="Mapa de calor de correlaciones" />
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Grid2x2}
              title="Sin variables numéricas suficientes para correlaciones"
              description="Se requieren al menos dos variables numéricas con varianza en el conjunto de datos seleccionado."
            />
          )
        ) : null}

        {/* Animated Variable Inspector Drawer */}
        <VariableInspectorDrawer
          column={inspectedCol}
          dictionaryEntry={inspectedDict}
          statEntry={inspectedStat}
          missingCount={inspectedCol ? (dataset?.valores_faltantes[inspectedCol] ?? 0) : 0}
          rows={filteredRows}
          activeFilters={structuredFilters}
          onToggleFilter={toggleStructuredFilter}
          onClose={() => setInspectedCol(null)}
        />

        {/* Animated Data Dictionary Drawer */}
        <DataDictionaryDrawer
          open={dictionaryOpen}
          onClose={() => setDictionaryOpen(false)}
          datasetLabel={datasetLabel}
          dictionary={dataset?.diccionario ?? []}
          missingByColumn={dataset?.valores_faltantes ?? {}}
        />
      </div>
    </div>
  )
}
