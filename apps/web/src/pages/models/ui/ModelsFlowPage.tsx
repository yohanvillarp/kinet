import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowDown,
  Binary,
  Box,
  ChevronLeft,
  ChevronRight,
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
  const [isPlaying, setIsPlaying] = useState(false)

  const activeFlow = ML_FLOWS[flowId]

  const selectedIndex = useMemo(() => {
    const idx = activeFlow.nodes.findIndex((n) => n.id === selectedNodeId)
    return idx >= 0 ? idx : 0
  }, [activeFlow, selectedNodeId])

  const selectedNode = activeFlow.nodes[selectedIndex]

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

  // Keyboard step-by-step navigation (ArrowLeft / ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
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
  }, [activeFlow.nodes, selectedIndex])

  const switchFlow = (nextFlow: MLFlowId) => {
    setIsPlaying(false)
    setFlowId(nextFlow)
    setSelectedNodeId(ML_FLOWS[nextFlow].nodes[0].id)
  }

  const selectNodeManually = (id: string) => {
    setIsPlaying(false)
    setSelectedNodeId(id)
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

      {/* Mode 1: Dynamic visual flowchart (top full width) + horizontal inspector below */}
      {viewMode === 'diagrama' ? (
        <div className="flex flex-col gap-4">
          <FlowDiagramCanvas
            flowId={flowId}
            nodes={activeFlow.nodes}
            selectedIndex={selectedIndex}
            onSelectNode={selectNodeManually}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((v) => !v)}
            reducedMotion={Boolean(prefersReduced)}
          />
          <NodeInspectorCard
            node={selectedNode}
            layout="wide"
            reducedMotion={Boolean(prefersReduced)}
          />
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

function NodeInspectorCard({
  node,
  layout,
  reducedMotion,
}: {
  node: FlowNodeSpec
  layout: 'side' | 'wide'
  reducedMotion: boolean
}) {
  const transitionFast = reducedMotion ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' as const }

  return (
    <aside
      aria-label="Detalle del paso seleccionado"
      className={`rounded-lg border border-rule bg-panel p-5 ${layout === 'side' ? 'lg:sticky lg:top-16' : ''}`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={node.id}
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={transitionFast}
          className={
            layout === 'wide'
              ? 'grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'
              : 'flex flex-col gap-4'
          }
        >
          <div className="flex flex-col gap-3">
            <div className="border-b border-rule pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-data text-xs text-ink-muted">
                  <span
                    className={`h-2 w-2 rounded-full ${MODULE_META[node.module].dotClass}`}
                    aria-hidden="true"
                  />
                  {node.filePath}
                </span>
                {node.antiLeakage ? (
                  <span className="inline-flex items-center gap-1 rounded border border-data-teal/40 bg-data-teal/10 px-2 py-0.5 font-data text-xs font-medium text-data-teal">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Anti-fuga
                  </span>
                ) : null}
              </div>

              <h1 className="mt-2 font-display text-lg font-semibold text-ink">{node.fnName}</h1>
              <code className="mt-2 block overflow-x-auto rounded border border-rule bg-surface px-3 py-2 font-data text-xs leading-relaxed text-ink">
                {node.signature}
              </code>
            </div>

            <p className="text-sm leading-relaxed text-ink">{node.summary}</p>
          </div>

          <div className="flex flex-col gap-3.5">
            <dl className="grid grid-cols-1 gap-2.5 rounded-md border border-rule bg-surface p-3.5 text-sm">
              <div>
                <dt className="text-xs font-semibold text-ink-muted">Entrada</dt>
                <dd className="mt-0.5 font-data text-xs leading-relaxed text-ink">{node.input}</dd>
              </div>
              <div className="border-t border-rule pt-2.5">
                <dt className="text-xs font-semibold text-ink-muted">Salida</dt>
                <dd className="mt-0.5 font-data text-xs leading-relaxed text-ink">{node.output}</dd>
              </div>
            </dl>

            <div>
              <h2 className="mb-2 text-xs font-semibold text-ink-muted">Reglas clave</h2>
              <ul className="space-y-2 text-sm leading-relaxed text-ink">
                {node.rules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-signal" aria-hidden="true" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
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
