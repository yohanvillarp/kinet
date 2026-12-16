import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowDown,
  ArrowRight,
  ArrowRightFromLine,
  ArrowRightToLine,
  Binary,
  Box,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  GitBranch,
  GripVertical,
  Layers,
  Maximize2,
  Minimize2,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  ML_ALGORITHMS,
  ML_FLOWS,
  ML_STUDIES,
  MODULE_META,
  githubFileUrl,
  type BackendModuleName,
  type FlowNodeSpec,
  type MLFlowId,
} from '../model/mlFlowData'
import { FlowDiagramCanvas } from './FlowDiagramCanvas'

const MODULE_SUMMARY_ORDER: BackendModuleName[] = [
  'routes.py',
  'entrenamiento.py',
  'datos.py',
  'pipelines.py',
  'metricas.py',
  'serializacion.py',
]

const DRAWER_WIDTH_STORAGE_KEY = 'kinet-ml-flow-drawer-width'
const DRAWER_MIN_WIDTH = 380
const DRAWER_DEFAULT_WIDTH = 440

function readSavedDrawerWidth(): number {
  if (typeof window === 'undefined') return DRAWER_DEFAULT_WIDTH
  const maxWidth = Math.max(DRAWER_MIN_WIDTH, Math.floor(window.innerWidth * 0.75))
  try {
    const raw = window.localStorage.getItem(DRAWER_WIDTH_STORAGE_KEY)
    if (!raw) return Math.min(DRAWER_DEFAULT_WIDTH, maxWidth)
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return Math.min(DRAWER_DEFAULT_WIDTH, maxWidth)
    return Math.min(maxWidth, Math.max(DRAWER_MIN_WIDTH, Math.round(parsed)))
  } catch {
    return Math.min(DRAWER_DEFAULT_WIDTH, maxWidth)
  }
}

function saveDrawerWidth(width: number): void {
  try {
    window.localStorage.setItem(DRAWER_WIDTH_STORAGE_KEY, String(Math.round(width)))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function ModuleIcon({ module, className }: { module: BackendModuleName; className?: string }) {
  switch (module) {
    case 'routes.py':
      return <GitBranch className={className} aria-hidden="true" />
    case 'entrenamiento.py':
      return <Cpu className={className} aria-hidden="true" />
    case 'datos.py':
      return <Database className={className} aria-hidden="true" />
    case 'pipelines.py':
      return <Layers className={className} aria-hidden="true" />
    case 'metricas.py':
      return <Scale className={className} aria-hidden="true" />
    case 'serializacion.py':
      return <Box className={className} aria-hidden="true" />
  }
}

export function ModelsFlowPage() {
  const prefersReduced = useReducedMotion()
  const [flowId, setFlowId] = useState<MLFlowId>('entrenamiento')
  const [selectedNodeId, setSelectedNodeId] = useState<string>(ML_FLOWS.entrenamiento.nodes[0].id)
  const [drawerOpen, setDrawerOpen] = useState(true)
  const splitContainerRef = useRef<HTMLDivElement | null>(null)

  const activeFlow = ML_FLOWS[flowId]

  const selectedIndex = useMemo(() => {
    const idx = activeFlow.nodes.findIndex((n) => n.id === selectedNodeId)
    return idx >= 0 ? idx : 0
  }, [activeFlow, selectedNodeId])

  const selectedNode = activeFlow.nodes[selectedIndex]

  // Keyboard navigation: ArrowLeft / ArrowRight + Escape to close right panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false)
        return
      }
      if (e.key === 'ArrowRight' && selectedIndex < activeFlow.nodes.length - 1) {
        setSelectedNodeId(activeFlow.nodes[selectedIndex + 1].id)
      } else if (e.key === 'ArrowLeft' && selectedIndex > 0) {
        setSelectedNodeId(activeFlow.nodes[selectedIndex - 1].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeFlow.nodes, selectedIndex, drawerOpen])

  const switchFlow = (nextFlow: MLFlowId) => {
    setFlowId(nextFlow)
    setSelectedNodeId(ML_FLOWS[nextFlow].nodes[0].id)
  }

  const selectNodeManually = (id: string) => {
    setSelectedNodeId(id)
    setDrawerOpen(true)
  }

  const goPrev = () => {
    if (selectedIndex > 0) setSelectedNodeId(activeFlow.nodes[selectedIndex - 1].id)
  }

  const goNext = () => {
    if (selectedIndex < activeFlow.nodes.length - 1) setSelectedNodeId(activeFlow.nodes[selectedIndex + 1].id)
  }

  const transitionFast = prefersReduced ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' as const }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col gap-5 pb-8">
      {/* Minimal header: flow switcher + stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <div
          role="tablist"
          aria-label="Flujo del módulo Machine Learning"
          className="inline-flex rounded-md border border-rule bg-surface p-0.5"
        >
          {(Object.keys(ML_FLOWS) as MLFlowId[]).map((id) => {
            const flow = ML_FLOWS[id]
            const active = flowId === id
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => switchFlow(id)}
                className={`relative rounded px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active ? 'text-panel' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="ml-flow-tab-pill"
                    transition={prefersReduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded bg-stage"
                  />
                ) : null}
                <span className="relative z-10 inline-flex items-center gap-2">
                  <span>{flow.label}</span>
                  <code className="font-data text-xs opacity-75">{flow.endpoint}</code>
                </span>
              </button>
            )
          })}
        </div>

        {/* Stepper controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-data text-xs text-ink-muted">
            Paso {selectedIndex + 1} / {activeFlow.nodes.length}
          </span>
          <div className="inline-flex overflow-hidden rounded-md border border-rule bg-panel">
            <button
              type="button"
              onClick={goPrev}
              disabled={selectedIndex === 0}
              aria-label="Paso anterior"
              className="inline-flex items-center gap-1 border-r border-rule px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-tray disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={goNext}
              disabled={selectedIndex === activeFlow.nodes.length - 1}
              aria-label="Paso siguiente"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-tray disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>Siguiente</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Side-by-side split on desktop: diagram left + resizable panel right up to 75% */}
      <div ref={splitContainerRef} className="relative flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <FlowDiagramCanvas
            flowId={flowId}
            nodes={activeFlow.nodes}
            selectedIndex={selectedIndex}
            onSelectNode={selectNodeManually}
            reducedMotion={Boolean(prefersReduced)}
          />
        </div>

        <AnimatePresence>
          {drawerOpen ? (
            <NodeFloatingDrawer
              node={selectedNode}
              stepIndex={selectedIndex}
              totalSteps={activeFlow.nodes.length}
              containerRef={splitContainerRef}
              onPrev={goPrev}
              onNext={goNext}
              onClose={() => setDrawerOpen(false)}
              reducedMotion={Boolean(prefersReduced)}
            />
          ) : null}
        </AnimatePresence>
      </div>

      {/* At-a-glance backend files directory with direct line-accurate GitHub links */}
      <section aria-label="Mapa de archivos del módulo ML" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {MODULE_SUMMARY_ORDER.map((mod) => {
          const meta = MODULE_META[mod]
          const firstNodeInFlow = activeFlow.nodes.find((n) => n.module === mod)
          return (
            <div
              key={mod}
              className={`flex items-start justify-between gap-2 rounded-md border border-l-4 border-rule bg-panel px-3 py-2.5 text-xs ${meta.accentClass}`}
            >
              <button
                type="button"
                disabled={!firstNodeInFlow}
                onClick={() => {
                  if (firstNodeInFlow) selectNodeManually(firstNodeInFlow.id)
                }}
                className="min-w-0 flex-1 text-left disabled:cursor-default disabled:opacity-55"
              >
                <div className="flex items-center gap-1.5">
                  <ModuleIcon module={mod} className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  <code className="font-data font-semibold text-ink">{mod}</code>
                </div>
                <p className="mt-1 text-ink-muted">{meta.role}</p>
              </button>
              <a
                href={githubFileUrl(meta.path, firstNodeInFlow?.line)}
                target="_blank"
                rel="noreferrer"
                title={`Abrir ${mod}${firstNodeInFlow ? `:${firstNodeInFlow.line}` : ''} en GitHub`}
                aria-label={`Abrir ${mod} en GitHub`}
                className="inline-flex items-center gap-1 rounded border border-transparent px-1.5 py-1 font-data text-[11px] text-ink-muted transition-colors hover:border-rule hover:bg-tray hover:text-ink"
              >
                {firstNodeInFlow ? <span>L{firstNodeInFlow.line}</span> : null}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )
        })}
      </section>

      {/* Contextual reference matrices: shown only in training flow */}
      {flowId === 'entrenamiento' ? (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={transitionFast}
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
          {/* Studies */}
          <section aria-label="Estudios en datos.py" className="rounded-lg border border-rule bg-panel p-4">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2">
              <div className="flex items-center gap-2">
                <Binary className="h-4 w-4 text-data-teal" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-ink">Estudios</h2>
              </div>
              <button
                type="button"
                onClick={() => selectNodeManually('train-prepare')}
                className="font-data text-xs text-signal hover:underline"
              >
                preparar_tabla_entrenamiento()
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ML_STUDIES.map((study) => (
                <div key={study.id} className="rounded border border-rule bg-surface p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-data font-semibold text-ink">{study.id}</code>
                    <span className="text-ink-muted">
                      {study.requiresScenario ? 'Con escenario' : 'Solo población'}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-ink-muted">
                    <div>
                      <span className="font-medium text-ink">Objetivo: </span>
                      <span className="font-data">{study.target}</span>
                    </div>
                    <div>
                      <span className="font-medium text-ink">Excluidas: </span>
                      <span className="font-data">{study.excludedSample.join(', ')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Algorithms */}
          <section aria-label="Algoritmos en pipelines.py" className="rounded-lg border border-rule bg-panel p-4">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-data-ochre" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-ink">Algoritmos y escalado</h2>
              </div>
              <button
                type="button"
                onClick={() => selectNodeManually('train-pipeline')}
                className="font-data text-xs text-signal hover:underline"
              >
                construir_estimador()
              </button>
            </div>

            <div className="divide-y divide-rule rounded border border-rule bg-surface">
              {ML_ALGORITHMS.map((alg) => (
                <button
                  key={alg.id}
                  type="button"
                  onClick={() => selectNodeManually(alg.linkedNodeId)}
                  className="flex w-full flex-col gap-0.5 px-3 py-2 text-left text-xs transition-colors hover:bg-tray"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-data font-semibold text-ink">{alg.id}</code>
                    <span className={`font-data ${alg.usesScaler ? 'text-data-teal' : 'text-ink-muted'}`}>
                      {alg.usesScaler ? 'StandardScaler: sí' : 'StandardScaler: no'}
                    </span>
                  </div>
                  <span className="text-ink-muted">{alg.hyperparamRule}</span>
                </button>
              ))}
            </div>
          </section>
        </motion.div>
      ) : null}
    </div>
  )
}

function NodeFloatingDrawer({
  node,
  stepIndex,
  totalSteps,
  containerRef,
  onPrev,
  onNext,
  onClose,
  reducedMotion,
}: {
  node: FlowNodeSpec
  stepIndex: number
  totalSteps: number
  containerRef: React.RefObject<HTMLDivElement | null>
  onPrev: () => void
  onNext: () => void
  onClose: () => void
  reducedMotion: boolean
}) {
  const [tab, setTab] = useState<'flujo' | 'reglas'>('flujo')
  const [drawerWidth, setDrawerWidth] = useState<number>(() => readSavedDrawerWidth())
  const [maxWidthPx, setMaxWidthPx] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.max(DRAWER_MIN_WIDTH, Math.floor(window.innerWidth * 0.75)) : 960,
  )
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  )
  const [isResizing, setIsResizing] = useState(false)
  const meta = MODULE_META[node.module]
  const ease = 'easeOut' as const

  // Keep maxAllowedWidth and drawerWidth clamped to [380px, 75% of split container]
  useEffect(() => {
    const syncBounds = () => {
      const desktop = window.innerWidth >= 1024
      setIsDesktop(desktop)
      const base = containerRef.current?.clientWidth || window.innerWidth
      const maxW = Math.max(DRAWER_MIN_WIDTH, Math.floor(base * 0.75))
      setMaxWidthPx(maxW)
      if (desktop) {
        setDrawerWidth((prev) => Math.min(maxW, Math.max(DRAWER_MIN_WIDTH, prev)))
      }
    }
    syncBounds()
    window.addEventListener('resize', syncBounds)
    return () => window.removeEventListener('resize', syncBounds)
  }, [containerRef])

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDesktop) return
    e.preventDefault()
    setIsResizing(true)
    const rect = containerRef.current?.getBoundingClientRect()
    const rightEdge = rect ? rect.right : window.innerWidth
    const base = containerRef.current?.clientWidth || window.innerWidth
    const maxW = Math.max(DRAWER_MIN_WIDTH, Math.floor(base * 0.75))
    setMaxWidthPx(maxW)
    let latestWidth = drawerWidth

    const onPointerMove = (moveEvent: PointerEvent) => {
      const next = Math.min(maxW, Math.max(DRAWER_MIN_WIDTH, Math.round(rightEdge - moveEvent.clientX)))
      latestWidth = next
      setDrawerWidth(next)
    }

    const onPointerUp = () => {
      setIsResizing(false)
      saveDrawerWidth(latestWidth)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  const toggleExpandWidth = () => {
    const base = containerRef.current?.clientWidth || window.innerWidth
    const maxW = Math.max(DRAWER_MIN_WIDTH, Math.floor(base * 0.75))
    setMaxWidthPx(maxW)
    const next = drawerWidth >= maxW - 40 ? Math.min(DRAWER_DEFAULT_WIDTH, maxW) : maxW
    setDrawerWidth(next)
    saveDrawerWidth(next)
  }

  // Adaptive internal layout thresholds based on current panel width
  const effectiveWidth = Math.min(drawerWidth, maxWidthPx)
  const isWide = isDesktop && effectiveWidth >= 640
  const isUltraWide = isDesktop && effectiveWidth >= 880
  const isExpandedMax = isDesktop && effectiveWidth >= maxWidthPx - 40

  return (
    <>
      {/* Backdrop only on mobile overlay */}
      {!isDesktop ? (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={reducedMotion ? { duration: 0 } : { duration: 0.16 }}
          onClick={onClose}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-stage/25 backdrop-blur-[1px]"
        />
      ) : null}

      <motion.aside
        role="dialog"
        aria-label={`Detalle de ${node.fnName}`}
        initial={reducedMotion ? false : { x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={reducedMotion ? undefined : { x: 40, opacity: 0 }}
        transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 36 }}
        style={isDesktop ? { width: `${effectiveWidth}px` } : undefined}
        className={`fixed top-14 right-0 bottom-0 z-50 flex w-full flex-col border-l border-ink/25 bg-panel shadow-2xl lg:sticky lg:top-16 lg:z-20 lg:bottom-auto lg:h-auto lg:max-h-[calc(100dvh-5rem)] lg:shrink-0 lg:rounded-lg lg:border lg:border-rule lg:shadow-sm ${
          isResizing ? 'select-none' : ''
        }`}
      >
        {/* Left resize handle (desktop only, up to 75% container width) */}
        {isDesktop ? (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Arrastrar para cambiar el ancho del panel hasta 75% de la pantalla"
            onPointerDown={startResize}
            className={`group absolute inset-y-0 left-0 z-20 flex w-2.5 -translate-x-1/2 cursor-col-resize items-center justify-center transition-colors ${
              isResizing ? 'bg-signal/25' : 'hover:bg-signal/15'
            }`}
          >
            <span
              className={`flex h-10 w-3.5 items-center justify-center rounded border border-rule bg-panel text-ink-muted shadow-xs transition-colors group-hover:border-signal group-hover:text-signal ${
                isResizing ? 'border-signal text-signal' : ''
              }`}
            >
              <GripVertical className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        ) : null}

        {/* High-contrast dark studio header */}
        <div className="bg-stage px-5 py-3.5 text-panel">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-data rounded bg-signal px-1.5 py-0.5 text-[11px] font-semibold text-panel">
                  Paso {String(node.step).padStart(2, '0')} / {String(totalSteps).padStart(2, '0')}
                </span>
                {node.antiLeakage ? (
                  <span className="inline-flex items-center gap-1 rounded bg-data-teal/25 px-1.5 py-0.5 font-data text-[11px] font-medium text-emerald-300">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Anti-fuga
                  </span>
                ) : null}
                {isDesktop ? (
                  <span className="font-data text-[11px] text-panel/55">{effectiveWidth}px</span>
                ) : null}
              </div>
              <h2 className="mt-2 truncate font-display text-lg font-semibold text-panel">{node.fnName}</h2>
              <a
                href={githubFileUrl(node.filePath, node.line)}
                target="_blank"
                rel="noreferrer"
                title={`Abrir en GitHub en la línea ${node.line}`}
                className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded border border-panel/15 bg-panel/10 px-2 py-0.5 font-data text-xs text-panel/90 transition-colors hover:border-signal hover:bg-signal/20 hover:text-panel"
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                <span className="truncate">
                  {node.filePath}:{node.line}
                </span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {isDesktop ? (
                <button
                  type="button"
                  onClick={toggleExpandWidth}
                  title={isExpandedMax ? 'Restaurar ancho compacto' : 'Expandir al 75% de la pantalla'}
                  aria-label={isExpandedMax ? 'Restaurar ancho compacto' : 'Expandir al 75% de la pantalla'}
                  className="rounded-md p-1.5 text-panel/70 transition-colors hover:bg-panel/10 hover:text-panel"
                >
                  {isExpandedMax ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar panel de detalle"
                className="rounded-md p-1.5 text-panel/70 transition-colors hover:bg-panel/10 hover:text-panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Segmented tabs shown only in compact width; wide mode shows both sections together */}
          {!isWide ? (
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-md bg-panel/10 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('flujo')}
                className={`rounded py-1 font-medium transition-colors ${
                  tab === 'flujo' ? 'bg-panel text-ink' : 'text-panel/75 hover:text-panel'
                }`}
              >
                Entrada y salida
              </button>
              <button
                type="button"
                onClick={() => setTab('reglas')}
                className={`rounded py-1 font-medium transition-colors ${
                  tab === 'reglas' ? 'bg-panel text-ink' : 'text-panel/75 hover:text-panel'
                }`}
              >
                Reglas y firma ({node.rules.length})
              </button>
            </div>
          ) : null}
        </div>

        {/* Adaptive scrollable body */}
        <div className="flex-1 overflow-y-auto p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${node.id}-${isWide ? 'wide' : tab}`}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.14, ease }}
              className="flex flex-col gap-4"
            >
              <p className="text-sm leading-relaxed text-ink">{node.summary}</p>

              {/* Wide mode (>= 640px): shows transformation flow + rules/signature simultaneously */}
              {isWide ? (
                <div className="flex flex-col gap-5">
                  <div
                    className={
                      isUltraWide
                        ? 'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,0.85fr)_auto_minmax(0,1fr)] items-stretch gap-2.5'
                        : 'grid grid-cols-1 gap-2.5'
                    }
                  >
                    <div className="rounded-md border border-rule bg-surface p-3.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                        <ArrowRightToLine className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
                        <span>Entrada</span>
                      </div>
                      <p className="font-data text-xs leading-relaxed text-ink">{node.input}</p>
                    </div>

                    <div className="flex items-center justify-center text-ink-muted/60" aria-hidden="true">
                      {isUltraWide ? <ArrowRight className="h-4 w-4" /> : <ArrowDown className="h-3.5 w-3.5" />}
                    </div>

                    <div className={`rounded-md border border-l-4 border-rule bg-panel p-3.5 ${meta.accentClass}`}>
                      <div className="mb-1.5 text-xs font-semibold text-ink-muted">Responsabilidad</div>
                      <p className="text-xs leading-relaxed text-ink">{meta.role}</p>
                    </div>

                    <div className="flex items-center justify-center text-signal/80" aria-hidden="true">
                      {isUltraWide ? <ArrowRight className="h-4 w-4" /> : <ArrowDown className="h-3.5 w-3.5" />}
                    </div>

                    <div className="rounded-md border border-data-teal/35 bg-data-teal/5 p-3.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-data-teal">
                        <ArrowRightFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salida</span>
                      </div>
                      <p className="font-data text-xs leading-relaxed text-ink">{node.output}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-rule pt-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                    <div>
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                        <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Firma exacta</span>
                      </div>
                      <code className="block overflow-x-auto rounded-md border border-rule bg-stage px-3 py-2.5 font-data text-xs leading-relaxed text-panel">
                        {node.signature}
                      </code>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-semibold text-ink-muted">Reglas clave</div>
                      <ul className="space-y-2 text-xs leading-relaxed text-ink">
                        {node.rules.map((rule, idx) => (
                          <li key={rule} className="flex items-start gap-2.5 rounded-md border border-rule bg-surface p-2.5">
                            <span className="font-data mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-stage text-[10px] font-semibold text-panel">
                              {idx + 1}
                            </span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : tab === 'flujo' ? (
                <div className="flex flex-col gap-2">
                  <div className="rounded-md border border-rule bg-surface p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                      <ArrowRightToLine className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
                      <span>Entrada</span>
                    </div>
                    <p className="font-data text-xs leading-relaxed text-ink">{node.input}</p>
                  </div>

                  <div className="flex justify-center text-ink-muted/60" aria-hidden="true">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </div>

                  <div className={`rounded-md border border-l-4 border-rule bg-panel p-3 ${meta.accentClass}`}>
                    <div className="mb-1 text-[11px] font-semibold text-ink-muted">Responsabilidad</div>
                    <p className="text-xs leading-relaxed text-ink">{meta.role}</p>
                  </div>

                  <div className="flex justify-center text-signal/80" aria-hidden="true">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </div>

                  <div className="rounded-md border border-data-teal/35 bg-data-teal/5 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-data-teal">
                      <ArrowRightFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Salida</span>
                    </div>
                    <p className="font-data text-xs leading-relaxed text-ink">{node.output}</p>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                      <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Firma exacta</span>
                    </div>
                    <code className="block overflow-x-auto rounded-md border border-rule bg-stage px-3 py-2.5 font-data text-xs leading-relaxed text-panel">
                      {node.signature}
                    </code>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-semibold text-ink-muted">Reglas clave</div>
                    <ul className="space-y-2 text-xs leading-relaxed text-ink">
                      {node.rules.map((rule, idx) => (
                        <li key={rule} className="flex items-start gap-2.5 rounded-md border border-rule bg-surface p-2.5">
                          <span className="font-data mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-stage text-[10px] font-semibold text-panel">
                            {idx + 1}
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer step navigation */}
        <div className="flex items-center justify-between gap-2 border-t border-rule bg-surface px-5 py-2.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1 rounded border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-tray disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Anterior</span>
          </button>
          <span className="font-data text-[11px] text-ink-muted">
            {isDesktop ? 'Arrastra el borde izquierdo · Esc para cerrar' : 'Esc para cerrar'}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={stepIndex === totalSteps - 1}
            className="inline-flex items-center gap-1 rounded bg-stage px-2.5 py-1.5 text-xs font-medium text-panel transition-colors hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>Siguiente</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </motion.aside>
    </>
  )
}
