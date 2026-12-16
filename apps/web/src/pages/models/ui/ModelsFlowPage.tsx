import { useEffect, useMemo, useState } from 'react'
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
  GitBranch,
  HardDrive,
  Layers,
  ListTree,
  Repeat,
  Scale,
  ShieldCheck,
  Workflow,
  X,
} from 'lucide-react'
import {
  ML_ALGORITHMS,
  ML_FLOWS,
  ML_STUDIES,
  MODULE_META,
  type BackendModuleName,
  type FlowNodeSpec,
  type MLFlowId,
} from '../model/mlFlowData'
import { FlowDiagramCanvas } from './FlowDiagramCanvas'

type ViewMode = 'diagrama' | 'fases'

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
  const [viewMode, setViewMode] = useState<ViewMode>('diagrama')
  const [selectedNodeId, setSelectedNodeId] = useState<string>(ML_FLOWS.entrenamiento.nodes[0].id)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  const activeFlow = ML_FLOWS[flowId]

  const selectedIndex = useMemo(() => {
    const idx = activeFlow.nodes.findIndex((n) => n.id === selectedNodeId)
    return idx >= 0 ? idx : 0
  }, [activeFlow, selectedNodeId])

  const selectedNode = activeFlow.nodes[selectedIndex]
  const nextNode = selectedIndex < activeFlow.nodes.length - 1 ? activeFlow.nodes[selectedIndex + 1] : null

  // Auto-advance playback for dynamic diagram mode
  useEffect(() => {
    if (!isPlaying) return
    const timer = window.setInterval(() => {
      setSelectedNodeId((prevId) => {
        const idx = activeFlow.nodes.findIndex((n) => n.id === prevId)
        const nextIdx = idx >= 0 && idx < activeFlow.nodes.length - 1 ? idx + 1 : 0
        return activeFlow.nodes[nextIdx].id
      })
    }, 2200)
    return () => window.clearInterval(timer)
  }, [isPlaying, activeFlow.nodes])

  // Keyboard navigation: ArrowLeft / ArrowRight + Escape to close floating drawer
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
        setIsPlaying(false)
        setSelectedNodeId(activeFlow.nodes[selectedIndex + 1].id)
      } else if (e.key === 'ArrowLeft' && selectedIndex > 0) {
        setIsPlaying(false)
        setSelectedNodeId(activeFlow.nodes[selectedIndex - 1].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeFlow.nodes, selectedIndex, drawerOpen])

  const switchFlow = (nextFlow: MLFlowId) => {
    setIsPlaying(false)
    setDrawerOpen(false)
    setFlowId(nextFlow)
    setSelectedNodeId(ML_FLOWS[nextFlow].nodes[0].id)
  }

  const selectNodeManually = (id: string, openDrawer = true) => {
    setIsPlaying(false)
    setSelectedNodeId(id)
    if (openDrawer && viewMode === 'diagrama') {
      setDrawerOpen(true)
    }
  }

  const goPrev = () => {
    setIsPlaying(false)
    if (selectedIndex > 0) setSelectedNodeId(activeFlow.nodes[selectedIndex - 1].id)
  }

  const goNext = () => {
    setIsPlaying(false)
    if (selectedIndex < activeFlow.nodes.length - 1) setSelectedNodeId(activeFlow.nodes[selectedIndex + 1].id)
  }

  const transitionFast = prefersReduced ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' as const }

  const phase1Nodes =
    flowId === 'entrenamiento'
      ? activeFlow.nodes.filter((n) => !n.inLoop)
      : activeFlow.nodes.slice(0, 2)
  const phase2Nodes =
    flowId === 'entrenamiento'
      ? activeFlow.nodes.filter((n) => n.inLoop)
      : activeFlow.nodes.slice(2)

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col gap-5 pb-8">
      {/* Minimal header: flow switcher + view mode switcher + stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Flow selector */}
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

          {/* View mode toggle: Diagrama dinámico vs Fases */}
          <div
            role="group"
            aria-label="Modo de visualización"
            className="inline-flex rounded-md border border-rule bg-surface p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setViewMode('diagrama')}
              aria-pressed={viewMode === 'diagrama'}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors ${
                viewMode === 'diagrama' ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Diagrama</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false)
                setViewMode('fases')
              }}
              aria-pressed={viewMode === 'fases'}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors ${
                viewMode === 'fases' ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <ListTree className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fases</span>
            </button>
          </div>
        </div>

        {/* Stepper controls */}
        <div className="flex items-center gap-2">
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

      {/* Mode 1: Dynamic visual flowchart full-width + floating right slide-over drawer */}
      {viewMode === 'diagrama' ? (
        <div className="relative flex flex-col gap-4">
          <FlowDiagramCanvas
            flowId={flowId}
            nodes={activeFlow.nodes}
            selectedIndex={selectedIndex}
            onSelectNode={(id) => selectNodeManually(id, true)}
            isPlaying={isPlaying}
            onTogglePlay={() => {
              setIsPlaying((v) => {
                const next = !v
                if (next) setDrawerOpen(true)
                return next
              })
            }}
            reducedMotion={Boolean(prefersReduced)}
          />

          <AnimatePresence>
            {drawerOpen ? (
              <NodeFloatingDrawer
                node={selectedNode}
                stepIndex={selectedIndex}
                totalSteps={activeFlow.nodes.length}
                onPrev={goPrev}
                onNext={goNext}
                onClose={() => setDrawerOpen(false)}
                reducedMotion={Boolean(prefersReduced)}
              />
            ) : null}
          </AnimatePresence>
        </div>
      ) : (
        /* Mode 2: Grouped vertical phases (left) + sticky inspector (right) */
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,1fr)]">
          <AnimatePresence mode="wait">
            <motion.section
              key={flowId}
              aria-label="Diagrama de flujo por fases"
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
              transition={transitionFast}
              className="flex flex-col gap-3"
            >
              {/* Phase 1 */}
              <div className="rounded-lg border border-rule bg-panel p-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-display font-semibold text-ink">
                    {flowId === 'entrenamiento'
                      ? 'Fase 1 · Preparación y partición (una sola vez)'
                      : 'Fase 1 · Recepción y resolución de perfil'}
                  </span>
                  <span className="font-data text-ink-muted">
                    {flowId === 'entrenamiento' ? 'routes.py -> datos.py' : 'routes.py'}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {phase1Nodes.map((node, index) => (
                    <div key={node.id} className="flex flex-col">
                      <FlowNodeRow
                        node={node}
                        selected={selectedNode.id === node.id}
                        onSelect={() => selectNodeManually(node.id)}
                        reducedMotion={Boolean(prefersReduced)}
                      />
                      {index < phase1Nodes.length - 1 ? <StepConnector /> : null}
                    </div>
                  ))}
                </div>
              </div>

              <StepConnector />

              {/* Phase 2 */}
              <div
                className={`rounded-lg border p-3.5 ${
                  flowId === 'entrenamiento'
                    ? 'border-dashed border-ink/35 bg-surface/70'
                    : 'border-rule bg-panel'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-display font-semibold text-ink">
                    {flowId === 'entrenamiento' ? (
                      <>
                        <Repeat className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                        <span>Fase 2 · Ciclo por algoritmo</span>
                      </>
                    ) : (
                      <span>Fase 2 · Deserialización e inferencia</span>
                    )}
                  </span>
                  <code className="font-data text-ink-muted">
                    {flowId === 'entrenamiento'
                      ? 'for alg in solicitud.algoritmos'
                      : 'entrenamiento.py -> serializacion.py'}
                  </code>
                </div>

                <div className="flex flex-col gap-1.5">
                  {phase2Nodes.map((node, index) => (
                    <div key={node.id} className="flex flex-col">
                      <FlowNodeRow
                        node={node}
                        selected={selectedNode.id === node.id}
                        onSelect={() => selectNodeManually(node.id)}
                        reducedMotion={Boolean(prefersReduced)}
                      />
                      {index < phase2Nodes.length - 1 ? <StepConnector /> : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Phase 3: terminal persistence strip for training */}
              {flowId === 'entrenamiento' ? (
                <>
                  <StepConnector />
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-rule bg-panel px-3.5 py-2.5 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <HardDrive className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                      <span>Fase 3 · Persistencia y respuesta</span>
                    </span>
                    <code className="font-data text-ink-muted">
                      repositorio.guardar_ejecucion_ml() -&gt; RespuestaEntrenamientoML
                    </code>
                  </div>
                </>
              ) : null}
            </motion.section>
          </AnimatePresence>

          <NodeInspectorCard
            node={selectedNode}
            nextNode={nextNode}
            onSelectNext={nextNode ? () => selectNodeManually(nextNode.id) : undefined}
            layout="side"
            reducedMotion={Boolean(prefersReduced)}
          />
        </div>
      )}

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
  onPrev,
  onNext,
  onClose,
  reducedMotion,
}: {
  node: FlowNodeSpec
  stepIndex: number
  totalSteps: number
  onPrev: () => void
  onNext: () => void
  onClose: () => void
  reducedMotion: boolean
}) {
  const [tab, setTab] = useState<'flujo' | 'reglas'>('flujo')
  const meta = MODULE_META[node.module]
  const ease = 'easeOut' as const

  return (
    <>
      {/* Subtle backdrop on smaller screens */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.16 }}
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-stage/20 backdrop-blur-[1px] lg:bg-transparent lg:backdrop-blur-none"
      />

      <motion.aside
        role="dialog"
        aria-label={`Detalle de ${node.fnName}`}
        initial={reducedMotion ? false : { x: 420, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={reducedMotion ? undefined : { x: 420, opacity: 0 }}
        transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 34 }}
        className="fixed top-16 right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-[430px] flex-col overflow-hidden rounded-xl border border-ink/20 bg-panel shadow-2xl"
      >
        {/* High-contrast dark studio header */}
        <div className="bg-stage px-4 py-3.5 text-panel">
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
              </div>
              <h2 className="mt-2 truncate font-display text-base font-semibold text-panel">{node.fnName}</h2>
              <div className="mt-0.5 flex items-center gap-1.5 font-data text-[11px] text-panel/70">
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                <span className="truncate">{node.filePath}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de detalle"
              className="rounded-md p-1.5 text-panel/70 transition-colors hover:bg-panel/10 hover:text-panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Segmented tabs inside drawer */}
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
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${node.id}-${tab}`}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.14, ease }}
              className="flex flex-col gap-3"
            >
              {tab === 'flujo' ? (
                <>
                  <p className="text-sm leading-relaxed text-ink">{node.summary}</p>

                  {/* Visual vertical pipeline: Entrada -> Proceso -> Salida */}
                  <div className="flex flex-col gap-2">
                    <div className="rounded-lg border border-rule bg-surface p-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                        <ArrowRightToLine className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
                        <span>Entrada</span>
                      </div>
                      <p className="font-data text-xs leading-relaxed text-ink">{node.input}</p>
                    </div>

                    <div className="flex justify-center text-ink-muted/60" aria-hidden="true">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </div>

                    <div className={`rounded-lg border border-l-4 border-rule bg-panel p-3 ${meta.accentClass}`}>
                      <div className="mb-1 text-[11px] font-semibold text-ink-muted">Responsabilidad</div>
                      <p className="text-xs leading-relaxed text-ink">{meta.role}</p>
                    </div>

                    <div className="flex justify-center text-signal/80" aria-hidden="true">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </div>

                    <div className="rounded-lg border border-data-teal/35 bg-data-teal/5 p-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-data-teal">
                        <ArrowRightFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salida</span>
                      </div>
                      <p className="font-data text-xs leading-relaxed text-ink">{node.output}</p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                      <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Firma exacta</span>
                    </div>
                    <code className="block overflow-x-auto rounded-lg border border-rule bg-stage px-3 py-2.5 font-data text-xs leading-relaxed text-panel">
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
        <div className="flex items-center justify-between gap-2 border-t border-rule bg-surface px-4 py-2.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1 rounded border border-rule bg-panel px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-tray disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Anterior</span>
          </button>
          <span className="font-data text-[11px] text-ink-muted">Esc para cerrar</span>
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

function NodeInspectorCard({
  node,
  nextNode,
  onSelectNext,
  layout,
  reducedMotion,
}: {
  node: FlowNodeSpec
  nextNode: FlowNodeSpec | null
  onSelectNext?: () => void
  layout: 'side' | 'wide'
  reducedMotion: boolean
}) {
  const [showSignature, setShowSignature] = useState(false)
  const meta = MODULE_META[node.module]
  const isWide = layout === 'wide'
  const ease = 'easeOut' as const

  return (
    <aside
      aria-label="Transformación del paso seleccionado"
      className={`overflow-hidden rounded-lg border border-rule bg-panel ${layout === 'side' ? 'lg:sticky lg:top-16' : ''}`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={node.id}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={reducedMotion ? { duration: 0 } : { duration: 0.14, ease }}
          className="flex flex-col"
        >
          {/* Compact header bar: step + function + file + signature toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-surface/60 px-4 py-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <span className="font-data inline-flex h-6 min-w-6 items-center justify-center rounded bg-stage px-1.5 text-xs font-semibold text-panel">
                {String(node.step).padStart(2, '0')}
              </span>
              <h1 className="font-display text-base font-semibold text-ink">{node.fnName}</h1>
              <span className="inline-flex items-center gap-1.5 font-data text-xs text-ink-muted">
                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                <span>{node.filePath}</span>
              </span>
              {node.antiLeakage ? (
                <span className="inline-flex items-center gap-1 rounded border border-data-teal/40 bg-data-teal/10 px-2 py-0.5 font-data text-xs font-medium text-data-teal">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Anti-fuga
                </span>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setShowSignature((v) => !v)}
              aria-expanded={showSignature}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-data text-xs transition-colors ${
                showSignature
                  ? 'border-ink bg-stage text-panel'
                  : 'border-rule bg-panel text-ink-muted hover:bg-tray hover:text-ink'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showSignature ? 'Ocultar firma' : 'Ver firma'}</span>
            </button>
          </div>

          {/* Expandable signature drawer */}
          <AnimatePresence initial={false}>
            {showSignature ? (
              <motion.div
                initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                transition={reducedMotion ? { duration: 0 } : { duration: 0.16, ease }}
                className="overflow-hidden border-b border-rule bg-stage px-4"
              >
                <code className="block overflow-x-auto py-2.5 font-data text-xs leading-relaxed text-panel">
                  {node.signature}
                </code>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Visual 3-stage transformation: Entrada -> Proceso y reglas -> Salida */}
          <div
            className={
              isWide
                ? 'grid grid-cols-1 items-stretch gap-3 p-4 lg:grid-cols-[minmax(0,0.85fr)_auto_minmax(0,1.35fr)_auto_minmax(0,0.85fr)]'
                : 'flex flex-col gap-3 p-4'
            }
          >
            {/* Stage 1: Entrada */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.18, delay: 0.02, ease }}
              className="flex flex-col justify-between rounded-md border border-rule bg-surface p-3.5"
            >
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                  <ArrowRightToLine className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
                  <span>Entrada</span>
                </div>
                <p className="font-data text-xs leading-relaxed text-ink">{node.input}</p>
              </div>
              <div className="mt-3 border-t border-rule/70 pt-2 font-data text-[11px] text-ink-muted">
                {meta.role}
              </div>
            </motion.div>

            {/* Connector 1 */}
            <div className="flex items-center justify-center text-ink-muted/60" aria-hidden="true">
              {isWide ? (
                <ArrowRight className="hidden h-4 w-4 lg:block" />
              ) : null}
              <ArrowDown className={isWide ? 'h-4 w-4 lg:hidden' : 'h-4 w-4'} />
            </div>

            {/* Stage 2: Proceso y reglas */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.2, delay: 0.06, ease }}
              className={`flex flex-col gap-3 rounded-md border border-l-4 border-rule bg-panel p-3.5 ${meta.accentClass}`}
            >
              <p className="text-sm font-medium leading-relaxed text-ink">{node.summary}</p>
              <ul className="space-y-1.5 border-t border-rule/80 pt-2.5 text-xs leading-relaxed text-ink-muted">
                {node.rules.map((rule, idx) => (
                  <li key={rule} className="flex items-start gap-2">
                    <span className="font-data mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-surface text-[10px] font-semibold text-ink">
                      {idx + 1}
                    </span>
                    <span className="text-ink">{rule}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Connector 2 */}
            <div className="flex items-center justify-center text-signal/80" aria-hidden="true">
              {isWide ? (
                <ArrowRight className="hidden h-4 w-4 lg:block" />
              ) : null}
              <ArrowDown className={isWide ? 'h-4 w-4 lg:hidden' : 'h-4 w-4'} />
            </div>

            {/* Stage 3: Salida */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.18, delay: 0.1, ease }}
              className="flex flex-col justify-between rounded-md border border-rule bg-surface p-3.5"
            >
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-data-teal">
                  <ArrowRightFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salida</span>
                </div>
                <p className="font-data text-xs leading-relaxed text-ink">{node.output}</p>
              </div>

              {nextNode && onSelectNext ? (
                <button
                  type="button"
                  onClick={onSelectNext}
                  className="mt-3 inline-flex items-center justify-between gap-2 rounded border border-rule bg-panel px-2.5 py-1.5 text-left font-data text-[11px] font-medium text-ink transition-colors hover:border-signal hover:text-signal"
                >
                  <span className="truncate">Siguiente: {nextNode.fnName}</span>
                  <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <div className="mt-3 border-t border-rule/70 pt-2 font-data text-[11px] text-ink-muted">
                  Fin del flujo actual
                </div>
              )}
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>
    </aside>
  )
}

function StepConnector() {
  return (
    <div className="flex items-center justify-center py-0.5 text-ink-muted/55" aria-hidden="true">
      <ArrowDown className="h-3.5 w-3.5" />
    </div>
  )
}

interface FlowNodeRowProps {
  node: FlowNodeSpec
  selected: boolean
  onSelect: () => void
  reducedMotion: boolean
}

function FlowNodeRow({ node, selected, onSelect, reducedMotion }: FlowNodeRowProps) {
  const meta = MODULE_META[node.module]

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={reducedMotion ? undefined : { scale: 0.995 }}
      className={`flex w-full items-center justify-between gap-3 rounded-md border border-l-4 px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal ${
        meta.accentClass
      } ${
        selected
          ? 'border-ink bg-stage text-panel'
          : 'border-rule bg-surface text-ink hover:bg-tray'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`font-data flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-semibold ${
            selected ? 'bg-panel/15 text-panel' : 'bg-panel text-ink-muted'
          }`}
        >
          {node.step}
        </span>
        <ModuleIcon
          module={node.module}
          className={`h-4 w-4 shrink-0 ${selected ? 'text-panel' : 'text-ink-muted'}`}
        />
        <span className="truncate font-data text-sm font-medium">{node.fnName}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {node.antiLeakage ? (
          <span
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-data text-[11px] font-medium ${
              selected ? 'bg-data-teal/25 text-panel' : 'bg-data-teal/12 text-data-teal'
            }`}
          >
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Anti-fuga
          </span>
        ) : null}
        <span className={`font-data text-xs ${selected ? 'text-panel/80' : 'text-ink-muted'}`}>
          {node.module}
        </span>
      </div>
    </motion.button>
  )
}
