import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence } from 'motion/react'
import {
  BarChart3,
  Download,
  Filter,
  Focus,
  Maximize2,
  Minimize2,
  PlayCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { kinetApi, type ConsumerOutcome, type ConsumerUpdateInput, type PopulationConfig } from '@/shared/api'
import { CATEGORY_LABELS, GENDER_LABELS, formatSoles } from '@/shared/lib'
import { LabLoader, ProvenanceTag, notify } from '@/shared/ui'
import { useWorkspaceStore } from '@/entities/workspace'
import {
  classifyConsumer,
  computeGroupSummaries,
  type GroupByMode,
  type RepresentationMode,
} from '../model/grouping'
import { ConfigDrawer } from './ConfigDrawer'
import { ConsumerInspectorDrawer } from './ConsumerInspectorDrawer'
import { PopulationCanvas, type CanvasApiHandle } from './PopulationCanvas'
import { StatsBottomDrawer } from './StatsBottomDrawer'

const DEFAULT_CONFIG: PopulationConfig = {
  nombre: 'Población general urbana (supuesto base)',
  preset: 'general',
  tamano: 260,
  semilla: 42,
  distribucion_genero: { femenino: 0.49, masculino: 0.48, no_binario: 0.03 },
  edad_media: 33,
  edad_desviacion: 11,
  ingreso_mediano: 2800,
  dispersion_ingreso: 0.48,
  sensibilidad_precio_media: 0.56,
  pesos_frecuencia_compra: { baja: 0.3, media: 0.5, alta: 0.2 },
  pesos_estilo_vida: { urbano: 0.34, deportivo: 0.22, oficina: 0.22, outdoor: 0.12, operativo: 0.1 },
  pesos_canal: { tienda_fisica: 0.36, comercio_electronico: 0.28, marketplace: 0.16, omnicanal: 0.2 },
}

const GROUP_OPTIONS: Array<{ value: GroupByMode; label: string }> = [
  { value: 'completa', label: 'Completa' },
  { value: 'genero', label: 'Género' },
  { value: 'edad', label: 'Edad' },
  { value: 'ingresos', label: 'Ingresos' },
  { value: 'estilo', label: 'Calzado' },
  { value: 'sensibilidad', label: 'Precio' },
  { value: 'comportamiento', label: 'Comportamiento' },
]

const REP_OPTIONS: Array<{ value: RepresentationMode; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'figuras', label: 'Figuras' },
  { value: 'puntos', label: 'Puntos' },
  { value: 'agregado', label: 'Agregado' },
]

export function PopulationPage() {
  const queryClient = useQueryClient()
  const {
    activePopulationId,
    activeScenarioId,
    selectedConsumerId,
    preferences,
    setActivePopulationId,
    setActiveScenarioId,
    setCompareScenarioId,
    setSelectedConsumerId,
    updatePreferences,
  } = useWorkspaceStore()

  const canvasApiRef = useRef<CanvasApiHandle | null>(null)
  const stageWrapperRef = useRef<HTMLDivElement | null>(null)

  // Separate canonical states cleanly (derived draft avoids setState-in-effect)
  const [editedConfig, setEditedConfig] = useState<{
    popId: string | null
    config: PopulationConfig
  } | null>(null)
  const groupBy = preferences.populationGroupBy as GroupByMode
  const setGroupBy = (next: GroupByMode) => updatePreferences({ populationGroupBy: next })
  const representation = preferences.populationRepresentation as RepresentationMode
  const setRepresentation = (next: RepresentationMode) => updatePreferences({ populationRepresentation: next })
  const selectedGroups = preferences.populationSelectedGroups
  const setSelectedGroups = (updater: string[] | ((prev: string[]) => string[])) => {
    const next = typeof updater === 'function' ? updater(selectedGroups) : updater
    updatePreferences({ populationSelectedGroups: next })
  }
  const [hoveredLegendGroup, setHoveredLegendGroup] = useState<string | null>(null)
  const isIsolated = preferences.populationIsIsolated
  const setIsIsolated = (updater: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof updater === 'function' ? updater(isIsolated) : updater
    updatePreferences({ populationIsIsolated: next })
  }
  const [zoomPct, setZoomPct] = useState(100)
  const [searchTerm, setSearchTerm] = useState('')
  const showTable = preferences.populationShowTable
  const setShowTable = (updater: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof updater === 'function' ? updater(showTable) : updater
    updatePreferences({ populationShowTable: next })
  }
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Coordinated contextual overlay drawers (closed by default so canvas dominates!)
  const [configOpen, setConfigOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [editNotice, setEditNotice] = useState<string | null>(null)

  const presetsQuery = useQuery({ queryKey: ['population-presets'], queryFn: kinetApi.getPresets })
  const listQuery = useQuery({ queryKey: ['populations'], queryFn: kinetApi.listPopulations })

  const effectivePopId = activePopulationId ?? listQuery.data?.[0]?.id ?? null

  const detailQuery = useQuery({
    queryKey: ['population', effectivePopId],
    queryFn: () => kinetApi.getPopulation(effectivePopId!),
    enabled: Boolean(effectivePopId),
  })

  const scenarioQuery = useQuery({
    queryKey: ['scenario', activeScenarioId],
    queryFn: () => kinetApi.getScenario(activeScenarioId!),
    enabled: Boolean(activeScenarioId),
  })

  const population = detailQuery.data ?? null

  const draftConfig =
    editedConfig && editedConfig.popId === (population?.id ?? null)
      ? editedConfig.config
      : (population?.configuracion ?? DEFAULT_CONFIG)

  const handleChangeDraftConfig = (next: PopulationConfig) => {
    setEditedConfig({ popId: population?.id ?? null, config: next })
  }

  const hasPendingChanges = useMemo(() => {
    if (!population) return false
    return JSON.stringify(draftConfig) !== JSON.stringify(population.configuracion)
  }, [draftConfig, population])

  const createMutation = useMutation({
    mutationFn: kinetApi.createPopulation,
    onSuccess: (created) => {
      queryClient.setQueryData(['population', created.id], created)
      queryClient.invalidateQueries({ queryKey: ['populations'] })
      setActivePopulationId(created.id)
      setEditedConfig(null)
      setSelectedGroups([])
      setIsIsolated(false)
      setEditNotice(null)
      setConfigOpen(false)
      notify({
        message: 'Población generada',
        detail: `${created.nombre} · n=${created.tamano} · semilla #${created.semilla}`,
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: kinetApi.deletePopulation,
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['populations'] })
      if (effectivePopId === deletedId) {
        setActivePopulationId(null)
        setEditedConfig(null)
      }
      notify({ message: 'Población eliminada', tone: 'info' })
    },
  })

  const demoMutation = useMutation({
    mutationFn: kinetApi.loadDemo,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['populations'] })
      queryClient.invalidateQueries({ queryKey: ['scenarios'] })
      setActivePopulationId(res.poblacion_id)
      notify({ message: 'Demostración cargada', detail: 'Población y escenarios listos para explorar.' })
      setActiveScenarioId(res.escenario_base_id)
      setCompareScenarioId(res.escenario_experimento_id)
      setEditedConfig(null)
      setSelectedGroups([])
      setIsIsolated(false)
      setConfigOpen(false)
    },
  })

  const editConsumerMutation = useMutation({
    mutationFn: ({
      populationId,
      consumerId,
      payload,
    }: {
      populationId: string
      consumerId: string
      payload: ConsumerUpdateInput
    }) => kinetApi.updateConsumer(populationId, consumerId, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['populations'] })
      queryClient.setQueryData(['population', res.poblacion.id], res.poblacion)
      if (res.revision_creada) {
        setActivePopulationId(res.poblacion.id)
        setEditedConfig(null)
      }
      setEditNotice(res.mensaje)
    },
  })

  const consumers = useMemo(() => population?.consumidores ?? [], [population])

  const outcomeMap = useMemo(() => {
    const map = new Map<string, ConsumerOutcome>()
    for (const o of scenarioQuery.data?.resultados ?? []) map.set(o.consumidor_id, o)
    return map
  }, [scenarioQuery.data])

  // Single source of truth for groups shared by Canvas, Legend, and Bottom Stats
  const groups = useMemo(
    () => computeGroupSummaries(consumers, groupBy, outcomeMap),
    [consumers, groupBy, outcomeMap],
  )

  const selectedSegmentConsumers = useMemo(() => {
    if (selectedGroups.length === 0) return consumers
    const set = new Set(selectedGroups)
    return consumers.filter((c) => set.has(classifyConsumer(c, groupBy, outcomeMap).key))
  }, [consumers, selectedGroups, groupBy, outcomeMap])

  const selectedConsumerIndex = useMemo(
    () => (selectedConsumerId ? consumers.findIndex((c) => c.id === selectedConsumerId) : -1),
    [consumers, selectedConsumerId],
  )
  const selectedConsumer = selectedConsumerIndex >= 0 ? consumers[selectedConsumerIndex] : null

  const handleSelectConsumer = (id: string | null) => {
    setSelectedConsumerId(id)
    setEditNotice(null)
    if (id && window.innerWidth < 1440) {
      setConfigOpen(false)
    }
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchTerm.trim().toLowerCase()
    if (!q || consumers.length === 0) return
    const match = consumers.find(
      (c) =>
        c.id.toLowerCase() === q ||
        c.id.toLowerCase().includes(q) ||
        c.dni.toLowerCase().includes(q) ||
        c.nombre_completo.toLowerCase().includes(q),
    )
    if (match) {
      handleSelectConsumer(match.id)
      canvasApiRef.current?.focusConsumer(match.id)
    }
  }

  const toggleGroupSelection = (key: string) => {
    setSelectedGroups((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      if (next.length === 0) setIsIsolated(false)
      return next
    })
  }

  const toggleNativeFullscreen = async () => {
    const el = stageWrapperRef.current
    if (!el) return
    if (!document.fullscreenElement) {
      await el.requestFullscreen?.().catch(() => {})
      setIsFullscreen(true)
    } else {
      await document.exitFullscreen?.().catch(() => {})
      setIsFullscreen(false)
    }
  }

  return (
    <div ref={stageWrapperRef} className="relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden bg-[#f7f8fa]">
      {/* Floating Top Canvas Control Dock */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2">
        {/* Left group: Config trigger + GroupBy + Representation */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-lg border border-rule bg-panel/95 px-2 py-1.5 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setConfigOpen((v) => {
                const next = !v
                if (next && window.innerWidth < 1440) setSelectedConsumerId(null)
                return next
              })
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              configOpen ? 'bg-stage text-panel' : 'bg-surface text-ink hover:bg-tray'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Configurar</span>
            {hasPendingChanges ? (
              <span className="h-2 w-2 rounded-full bg-data-ochre" title="Cambios pendientes" />
            ) : null}
          </button>

          <div className="h-4 w-px bg-rule" aria-hidden="true" />

          <div className="flex items-center gap-0.5" role="group" aria-label="Criterio de agrupación">
            {GROUP_OPTIONS.map((opt) => {
              const disabled = opt.value === 'comportamiento' && !scenarioQuery.data
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setGroupBy(opt.value)
                    setSelectedGroups([])
                    setIsIsolated(false)
                  }}
                  className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                    groupBy === opt.value
                      ? 'bg-stage text-panel'
                      : 'text-ink-muted hover:bg-tray hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <div className="hidden h-4 w-px bg-rule xl:block" aria-hidden="true" />

          <div className="hidden items-center gap-0.5 xl:flex" role="group" aria-label="Modo de representación">
            {REP_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRepresentation(opt.value)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  representation === opt.value
                    ? 'bg-tray text-ink'
                    : 'text-ink-muted hover:bg-tray/60 hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right group: Search + Zoom + Stats + Table + Export */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-lg border border-rule bg-panel/95 px-2 py-1.5 shadow-xs">
          {population ? (
            <ProvenanceTag
              kind="sintetico"
              detail={`n=${population.tamano} · #${population.semilla}`}
              className="hidden pr-1 2xl:inline-flex"
            />
          ) : null}

          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar nombre, DNI o ID"
              aria-label="Buscar consumidor por nombre, DNI o identificador"
              className="w-44 rounded border border-rule bg-surface py-1 pl-7 pr-2 text-xs text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-0.5 border-x border-rule px-1.5">
            <button
              type="button"
              onClick={() => canvasApiRef.current?.zoomOut()}
              aria-label="Alejar"
              title="Alejar"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-data min-w-[38px] text-center text-xs text-ink">{zoomPct}%</span>
            <button
              type="button"
              onClick={() => canvasApiRef.current?.zoomIn()}
              aria-label="Acercar"
              title="Acercar"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => canvasApiRef.current?.fitToContent()}
              aria-label="Ajustar al contenido"
              title="Ajustar al contenido"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <Focus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => canvasApiRef.current?.resetView()}
              aria-label="Restablecer vista"
              title="Restablecer vista"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleNativeFullscreen}
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setStatsOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
              statsOpen ? 'bg-stage text-panel' : 'text-ink hover:bg-tray'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Análisis</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-label={showTable ? 'Ver lienzo' : 'Ver tabla accesible'}
            title={showTable ? 'Ver lienzo' : 'Ver tabla accesible'}
            className={`rounded p-1.5 ${showTable ? 'bg-stage text-panel' : 'text-ink-muted hover:bg-tray hover:text-ink'}`}
          >
            <Table2 className="h-3.5 w-3.5" />
          </button>

          {population ? (
            <a
              href={kinetApi.getExportUrl('consumidores', 'csv', population.id, null)}
              aria-label="Exportar población en CSV"
              title="Exportar CSV"
              className="rounded p-1.5 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      </div>

      {/* Main Protagonist Surface */}
      {createMutation.isPending ||
      demoMutation.isPending ||
      listQuery.isPending ||
      (Boolean(effectivePopId) && detailQuery.isPending) ? (
        <LabLoader
          label={
            createMutation.isPending
              ? 'Generando población sintética…'
              : demoMutation.isPending
                ? 'Preparando demostración reproducible…'
                : 'Cargando población…'
          }
          detail="Calculando atributos demográficos y preferencias de calzado"
        />
      ) : !population ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <Users className="h-9 w-9 text-ink-muted" />
          <h1 className="mt-3 text-lg font-semibold text-ink">Sin población activa</h1>
          <p className="mt-1 max-w-md text-xs text-ink-muted">
            Abre Configuración para crear una población sintética reproducible o carga la demostración inicial.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="rounded border border-rule bg-panel px-3.5 py-2 text-xs font-medium text-ink hover:bg-tray"
            >
              Abrir configuración
            </button>
            <button
              type="button"
              disabled={demoMutation.isPending}
              onClick={() => demoMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel hover:bg-signal-deep disabled:opacity-50"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              {demoMutation.isPending ? 'Cargando...' : 'Cargar demostración'}
            </button>
          </div>
        </div>
      ) : showTable ? (
        <div className="flex-1 overflow-auto px-4 pt-16 pb-16">
          <div className="overflow-hidden rounded-lg border border-rule bg-panel">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-tray text-ink">
                <tr>
                  <th className="border-b border-rule px-3 py-2 font-medium">ID</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Nombre completo</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">DNI</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Edad</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Género</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Ingreso</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Presupuesto</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Calzado preferido</th>
                  <th className="border-b border-rule px-3 py-2 font-medium">Sensibilidad</th>
                </tr>
              </thead>
              <tbody>
                {selectedSegmentConsumers.slice(0, 200).map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => handleSelectConsumer(c.id)}
                    className={`cursor-pointer border-b border-rule/60 hover:bg-surface ${
                      selectedConsumerId === c.id ? 'bg-tray' : ''
                    }`}
                  >
                    <td className="font-data px-3 py-1.5 font-medium">{c.id}</td>
                    <td className="px-3 py-1.5 font-medium text-ink">{c.nombre_completo || '—'}</td>
                    <td className="font-data px-3 py-1.5 text-ink-muted">{c.dni || '—'}</td>
                    <td className="font-data px-3 py-1.5">{c.edad}</td>
                    <td className="px-3 py-1.5">{GENDER_LABELS[c.genero]}</td>
                    <td className="font-data whitespace-nowrap px-3 py-1.5">{formatSoles(c.ingreso_mensual)}</td>
                    <td className="font-data whitespace-nowrap px-3 py-1.5">{formatSoles(c.presupuesto_calzado)}</td>
                    <td className="px-3 py-1.5">{CATEGORY_LABELS[c.estilo_principal]}</td>
                    <td className="font-data px-3 py-1.5">{Math.round(c.sensibilidad_precio * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <PopulationCanvas
          consumers={consumers}
          groupBy={groupBy}
          groups={groups}
          representation={representation}
          outcomeMap={outcomeMap}
          selectedConsumerId={selectedConsumerId}
          selectedGroups={selectedGroups}
          hoveredLegendGroup={hoveredLegendGroup}
          isIsolated={isIsolated}
          onSelectConsumer={handleSelectConsumer}
          onZoomChange={setZoomPct}
          apiRef={canvasApiRef}
        />
      )}

      {/* Integrated Interactive Legend Floating on Bottom of Canvas (hidden when Stats Drawer covers bottom) */}
      {population && !statsOpen ? (
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex justify-center">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-lg border border-rule bg-panel/95 px-2.5 py-1.5 text-xs shadow-xs">
            {groups.map((g) => {
              const selected = selectedGroups.includes(g.key)
              return (
                <button
                  key={g.key}
                  type="button"
                  onMouseEnter={() => setHoveredLegendGroup(g.key)}
                  onMouseLeave={() => setHoveredLegendGroup(null)}
                  onClick={() => toggleGroupSelection(g.key)}
                  className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 transition-colors ${
                    selected
                      ? 'border-stage bg-stage text-panel'
                      : 'border-transparent bg-surface text-ink hover:border-rule hover:bg-tray'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: g.color }}
                    aria-hidden="true"
                  />
                  <span>{g.label}</span>
                  <span className="font-data opacity-75">{g.count}</span>
                </button>
              )
            })}

            {selectedGroups.length > 0 ? (
              <>
                <div className="mx-1 h-4 w-px bg-rule" aria-hidden="true" />
                <span className="font-data text-ink-muted">
                  {selectedSegmentConsumers.length} de {consumers.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIsIsolated((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-medium ${
                    isIsolated
                      ? 'border-signal bg-signal text-panel'
                      : 'border-rule bg-surface text-ink hover:bg-tray'
                  }`}
                >
                  <Filter className="h-3 w-3" />
                  {isIsolated ? 'Aislado (visual)' : 'Aislar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGroups([])
                    setIsIsolated(false)
                  }}
                  className="text-ink-muted underline underline-offset-2 hover:text-ink"
                >
                  Restablecer
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Animated Contextual Overlay Drawers (zero canvas resize!) */}
      <AnimatePresence>
        {configOpen ? (
          <ConfigDrawer
            key="config-drawer"
            draftConfig={draftConfig}
            hasPendingChanges={hasPendingChanges}
            presets={presetsQuery.data}
            savedPopulations={listQuery.data ?? []}
            activePopulationId={effectivePopId}
            isGenerating={createMutation.isPending}
            isLoadingDemo={demoMutation.isPending}
            errorMessage={createMutation.isError ? (createMutation.error as Error).message : null}
            onChangeConfig={handleChangeDraftConfig}
            onGenerate={() => createMutation.mutate(draftConfig)}
            onLoadDemo={() => demoMutation.mutate()}
            onSelectSaved={(id) => {
              setActivePopulationId(id)
              setSelectedGroups([])
              setIsIsolated(false)
              setEditNotice(null)
            }}
            onDeleteSaved={(id) => deleteMutation.mutate(id)}
            onClose={() => setConfigOpen(false)}
          />
        ) : null}

        {selectedConsumer && population ? (
          <ConsumerInspectorDrawer
            key={`inspector-${selectedConsumer.id}`}
            consumer={selectedConsumer}
            currentIndex={selectedConsumerIndex}
            totalCount={consumers.length}
            isSaving={editConsumerMutation.isPending}
            saveNotice={editNotice}
            saveError={editConsumerMutation.isError ? (editConsumerMutation.error as Error).message : null}
            onPrev={() => {
              const prevIdx = (selectedConsumerIndex - 1 + consumers.length) % consumers.length
              const nextId = consumers[prevIdx]?.id ?? null
              handleSelectConsumer(nextId)
              if (nextId) canvasApiRef.current?.focusConsumer(nextId)
            }}
            onNext={() => {
              const nextIdx = (selectedConsumerIndex + 1) % consumers.length
              const nextId = consumers[nextIdx]?.id ?? null
              handleSelectConsumer(nextId)
              if (nextId) canvasApiRef.current?.focusConsumer(nextId)
            }}
            onSaveEdit={async (payload) => {
              await editConsumerMutation.mutateAsync({
                populationId: population.id,
                consumerId: selectedConsumer.id,
                payload,
              })
            }}
            onClose={() => handleSelectConsumer(null)}
          />
        ) : null}

        {statsOpen && population ? (
          <StatsBottomDrawer
            key="stats-drawer"
            consumers={selectedSegmentConsumers}
            totalPopulationSize={consumers.length}
            isSegmentFiltered={selectedGroups.length > 0}
            onClose={() => setStatsOpen(false)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  )
}
