import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Binary,
  Box,
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  Layers,
  Repeat,
  Scale,
  ShieldCheck,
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

const MODULE_ORDER: BackendModuleName[] = [
  'routes.py',
  'entrenamiento.py',
  'datos.py',
  'pipelines.py',
  'metricas.py',
  'serializacion.py',
]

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
  const [highlightedModule, setHighlightedModule] = useState<BackendModuleName | null>(null)

  const activeFlow = ML_FLOWS[flowId]

  const selectedNode: FlowNodeSpec = useMemo(() => {
    return activeFlow.nodes.find((n) => n.id === selectedNodeId) ?? activeFlow.nodes[0]
  }, [activeFlow, selectedNodeId])

  const nodeById = useMemo(() => {
    const map = new Map<string, FlowNodeSpec>()
    for (const node of activeFlow.nodes) map.set(node.id, node)
    return map
  }, [activeFlow])

  const callers = useMemo(
    () => activeFlow.nodes.filter((n) => n.calls.includes(selectedNode.id)),
    [activeFlow, selectedNode.id],
  )

  const callees = useMemo(
    () => selectedNode.calls.map((id) => nodeById.get(id)).filter((n): n is FlowNodeSpec => Boolean(n)),
    [selectedNode, nodeById],
  )

  const switchFlow = (nextFlow: MLFlowId) => {
    setFlowId(nextFlow)
    setSelectedNodeId(ML_FLOWS[nextFlow].nodes[0].id)
    setHighlightedModule(null)
  }

  const jumpToTrainingNode = (nodeId: string) => {
    if (flowId !== 'entrenamiento') {
      setFlowId('entrenamiento')
    }
    setSelectedNodeId(nodeId)
    setHighlightedModule(null)
  }

  const preLoopNodes = activeFlow.nodes.filter((n) => !n.inLoop)
  const loopNodes = activeFlow.nodes.filter((n) => n.inLoop)

  const transitionFast = prefersReduced ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' as const }

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 pb-8">
      {/* Top control bar: flow switcher + module filter + back link */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-panel px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/modelos/entrenamiento"
            className="inline-flex items-center gap-1.5 rounded border border-rule bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-tray"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Modelos</span>
          </Link>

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
                  className={`relative rounded px-3 py-1.5 text-xs font-medium transition-colors ${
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
                    <code className="font-data text-[11px] opacity-80">{flow.endpoint}</code>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Module filter strip */}
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Filtrar por archivo de backend">
          {MODULE_ORDER.map((mod) => {
            const meta = MODULE_META[mod]
            const active = highlightedModule === mod
            const hasNodesInFlow = activeFlow.nodes.some((n) => n.module === mod)
            return (
              <button
                key={mod}
                type="button"
                disabled={!hasNodesInFlow}
                onClick={() => setHighlightedModule((prev) => (prev === mod ? null : mod))}
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs font-medium transition-colors ${
                  !hasNodesInFlow
                    ? 'cursor-not-allowed border-rule/50 bg-surface/50 text-ink-muted/40'
                    : active
                      ? 'border-ink bg-stage text-panel'
                      : 'border-rule bg-surface text-ink-muted hover:bg-tray hover:text-ink'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                <span className="font-data text-[11px]">{mod}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main split: interactive sequence diagram + technical node inspector */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.28fr)_minmax(340px,0.92fr)]">
        {/* Left: Call sequence graph */}
        <section
          aria-label="Secuencia de llamadas del módulo ML"
          className="rounded-lg border border-rule bg-panel p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-signal" aria-hidden="true" />
              <h1 className="font-display text-sm font-semibold text-ink">{activeFlow.label}</h1>
            </div>
            <code className="font-data text-xs text-ink-muted">{activeFlow.entryPoint}</code>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={flowId}
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
              transition={transitionFast}
              className="flex flex-col gap-1.5"
            >
              {preLoopNodes.map((node, index) => (
                <div key={node.id} className="flex flex-col">
                  <FlowNodeCard
                    node={node}
                    selected={selectedNode.id === node.id}
                    dimmed={highlightedModule !== null && node.module !== highlightedModule}
                    onSelect={() => setSelectedNodeId(node.id)}
                    reducedMotion={Boolean(prefersReduced)}
                  />
                  {index < preLoopNodes.length - 1 || loopNodes.length > 0 ? (
                    <div className="flex items-center justify-center py-0.5 text-ink-muted/60" aria-hidden="true">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </div>
                  ) : null}
                </div>
              ))}

              {loopNodes.length > 0 ? (
                <div className="mt-1 rounded-lg border border-dashed border-rule bg-surface/60 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <Repeat className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                      <code className="font-data">for alg in solicitud.algoritmos</code>
                    </span>
                    <span className="font-data text-[11px] text-ink-muted">
                      misma partición X_train / X_test
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {loopNodes.map((node, index) => (
                      <div key={node.id} className="flex flex-col">
                        <FlowNodeCard
                          node={node}
                          selected={selectedNode.id === node.id}
                          dimmed={highlightedModule !== null && node.module !== highlightedModule}
                          onSelect={() => setSelectedNodeId(node.id)}
                          reducedMotion={Boolean(prefersReduced)}
                        />
                        {index < loopNodes.length - 1 ? (
                          <div
                            className="flex items-center justify-center py-0.5 text-ink-muted/60"
                            aria-hidden="true"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* Right: Technical inspector */}
        <aside
          aria-label="Detalle técnico del nodo seleccionado"
          className="rounded-lg border border-rule bg-panel p-4 lg:sticky lg:top-16"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedNode.id}
              initial={prefersReduced ? false : { opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, x: -8 }}
              transition={transitionFast}
              className="flex flex-col gap-3.5"
            >
              <div className="border-b border-rule pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-data text-xs text-ink-muted">
                    <span
                      className={`h-2 w-2 rounded-full ${MODULE_META[selectedNode.module].dotClass}`}
                      aria-hidden="true"
                    />
                    {selectedNode.filePath}
                  </span>
                  <span className="font-data text-xs text-ink-muted">Paso {selectedNode.step}</span>
                </div>
                <h2 className="mt-1.5 font-display text-base font-semibold text-ink">{selectedNode.fnName}</h2>
                <code className="mt-2 block overflow-x-auto rounded border border-rule bg-surface px-2.5 py-2 font-data text-[11px] leading-relaxed text-ink">
                  {selectedNode.signature}
                </code>
              </div>

              <p className="text-xs leading-relaxed text-ink">{selectedNode.summary}</p>

              <dl className="grid grid-cols-1 gap-2 rounded border border-rule bg-surface p-2.5 text-xs">
                <div>
                  <dt className="font-medium text-ink-muted">Entrada</dt>
                  <dd className="mt-0.5 font-data text-[11px] text-ink">{selectedNode.input}</dd>
                </div>
                <div className="border-t border-rule pt-2">
                  <dt className="font-medium text-ink-muted">Salida</dt>
                  <dd className="mt-0.5 font-data text-[11px] text-ink">{selectedNode.output}</dd>
                </div>
              </dl>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <ShieldCheck className="h-3.5 w-3.5 text-data-teal" aria-hidden="true" />
                  <span>Reglas implementadas</span>
                </div>
                <ul className="space-y-1.5 text-xs leading-relaxed text-ink-muted">
                  {selectedNode.rules.map((rule) => (
                    <li key={rule} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-signal" aria-hidden="true" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {(callers.length > 0 || callees.length > 0) ? (
                <div className="grid grid-cols-1 gap-2 border-t border-rule pt-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[11px] font-medium text-ink-muted">Recibe de</div>
                    {callers.length === 0 ? (
                      <span className="font-data text-[11px] text-ink-muted">Entrada HTTP</span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {callers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedNodeId(c.id)}
                            className="inline-flex items-center justify-between gap-1 rounded border border-rule bg-surface px-2 py-1 text-left font-data text-[11px] text-ink transition-colors hover:bg-tray"
                          >
                            <span className="truncate">{c.fnName}</span>
                            <ArrowLeft className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-1 text-[11px] font-medium text-ink-muted">Invoca / entrega a</div>
                    {callees.length === 0 ? (
                      <span className="font-data text-[11px] text-ink-muted">Salida / Persistencia</span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {callees.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedNodeId(c.id)}
                            className="inline-flex items-center justify-between gap-1 rounded border border-rule bg-surface px-2 py-1 text-left font-data text-[11px] text-ink transition-colors hover:bg-tray"
                          >
                            <span className="truncate">{c.fnName}</span>
                            <ArrowRight className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>

      {/* Bottom compact technical matrices: studies + algorithms */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Studies */}
        <motion.section
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={transitionFast}
          aria-label="Estudios configurados en datos.py"
          className="rounded-lg border border-rule bg-panel p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2">
            <div className="flex items-center gap-2">
              <Binary className="h-4 w-4 text-data-teal" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-ink">Estudios predictivos</h2>
            </div>
            <button
              type="button"
              onClick={() => jumpToTrainingNode('train-prepare')}
              className="font-data text-[11px] text-signal hover:underline"
            >
              datos.py :: preparar_tabla_entrenamiento()
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ML_STUDIES.map((study) => (
              <div key={study.id} className="rounded border border-rule bg-surface p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <code className="font-data font-semibold text-ink">{study.id}</code>
                  <span className="font-data text-[11px] text-ink-muted">
                    {study.requiresScenario ? 'Requiere escenario' : 'Solo población'}
                  </span>
                </div>
                <div className="mt-2 space-y-1.5 text-[11px] text-ink-muted">
                  <div>
                    <span className="font-medium text-ink">Objetivo: </span>
                    <span className="font-data">{study.target}</span>
                  </div>
                  <div>
                    <span className="font-medium text-ink">Constructor: </span>
                    <span className="font-data">{study.builderFn}</span>
                  </div>
                  <div>
                    <span className="font-medium text-ink">Categóricas extra: </span>
                    <span className="font-data">
                      {study.extraCategoricals.length > 0 ? study.extraCategoricals.join(', ') : 'ninguna'}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-ink">{study.excludedKey}: </span>
                    <span className="font-data">{study.excludedSample.join(', ')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Algorithms */}
        <motion.section
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 'some' }}
          transition={transitionFast}
          aria-label="Algoritmos configurados en pipelines.py"
          className="rounded-lg border border-rule bg-panel p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-data-ochre" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-ink">Algoritmos y escalado</h2>
            </div>
            <button
              type="button"
              onClick={() => jumpToTrainingNode('train-pipeline')}
              className="font-data text-[11px] text-signal hover:underline"
            >
              pipelines.py :: construir_estimador()
            </button>
          </div>

          <div className="divide-y divide-rule rounded border border-rule bg-surface">
            {ML_ALGORITHMS.map((alg) => (
              <button
                key={alg.id}
                type="button"
                onClick={() => jumpToTrainingNode(alg.linkedNodeId)}
                className="flex w-full flex-col gap-1 px-3 py-2 text-left text-xs transition-colors hover:bg-tray"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-data font-semibold text-ink">{alg.id}</code>
                  <span
                    className={`font-data text-[11px] ${
                      alg.usesScaler ? 'text-data-teal' : 'text-ink-muted'
                    }`}
                  >
                    {alg.usesScaler ? 'StandardScaler: sí' : 'StandardScaler: no'}
                  </span>
                </div>
                <code className="font-data text-[11px] text-ink-muted">{alg.estimator}</code>
                <span className="text-[11px] text-ink-muted">{alg.hyperparamRule}</span>
              </button>
            ))}
          </div>
        </motion.section>
      </div>
    </div>
  )
}

interface FlowNodeCardProps {
  node: FlowNodeSpec
  selected: boolean
  dimmed: boolean
  onSelect: () => void
  reducedMotion: boolean
}

function FlowNodeCard({ node, selected, dimmed, onSelect, reducedMotion }: FlowNodeCardProps) {
  const meta = MODULE_META[node.module]

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={reducedMotion ? undefined : { scale: 0.995 }}
      className={`group flex w-full items-center justify-between gap-3 rounded-md border border-l-4 px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal ${
        meta.accentClass
      } ${
        selected
          ? 'border-ink bg-stage text-panel'
          : 'border-rule bg-surface text-ink hover:bg-tray'
      } ${dimmed && !selected ? 'opacity-40' : 'opacity-100'}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`font-data flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold ${
            selected ? 'bg-panel/15 text-panel' : 'bg-panel text-ink-muted'
          }`}
        >
          {node.step}
        </span>
        <ModuleIcon
          module={node.module}
          className={`h-3.5 w-3.5 shrink-0 ${selected ? 'text-panel' : 'text-ink-muted'}`}
        />
        <div className="min-w-0">
          <div className="truncate font-data text-xs font-semibold">{node.fnName}</div>
          <div
            className={`truncate text-[11px] ${
              selected ? 'text-panel/80' : 'text-ink-muted'
            }`}
          >
            {node.summary}
          </div>
        </div>
      </div>

      <span
        className={`shrink-0 font-data text-[11px] ${
          selected ? 'text-panel/85' : 'text-ink-muted'
        }`}
      >
        {node.module}
      </span>
    </motion.button>
  )
}
