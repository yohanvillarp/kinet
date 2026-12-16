import { motion } from 'motion/react'
import { Pause, Play, Repeat, ShieldCheck } from 'lucide-react'
import { MODULE_META, type FlowNodeSpec, type MLFlowId } from '../model/mlFlowData'

interface FlowDiagramCanvasProps {
  flowId: MLFlowId
  nodes: FlowNodeSpec[]
  selectedIndex: number
  onSelectNode: (id: string) => void
  isPlaying: boolean
  onTogglePlay: () => void
  reducedMotion: boolean
}

interface NodeCoord {
  x: number
  y: number
}

const NODE_W = 204
const NODE_H = 92

// Spatial coordinates inside a 1180 x 452 (training) or 1180 x 232 (prediction) viewBox
const TRAIN_COORDS: NodeCoord[] = [
  // Row 1: Fase 1 (Preparación y partición, left -> right)
  { x: 24, y: 50 },
  { x: 256, y: 50 },
  { x: 488, y: 50 },
  { x: 720, y: 50 },
  { x: 952, y: 50 },
  // Row 2: Fase 2 (Ciclo por algoritmo, left -> right)
  { x: 24, y: 264 },
  { x: 256, y: 264 },
  { x: 488, y: 264 },
  { x: 720, y: 264 },
  { x: 952, y: 264 },
]

const PRED_COORDS: NodeCoord[] = [
  { x: 24, y: 74 },
  { x: 256, y: 74 },
  { x: 488, y: 74 },
  { x: 720, y: 74 },
  { x: 952, y: 74 },
]

const MODULE_STROKE: Record<FlowNodeSpec['module'], string> = {
  'routes.py': '#16191d',
  'entrenamiento.py': '#b93e18',
  'datos.py': '#0f766e',
  'pipelines.py': '#b45309',
  'metricas.py': '#0284c7',
  'serializacion.py': '#7c3aed',
}

function buildConnectorPath(from: NodeCoord, to: NodeCoord, isRowDrop: boolean): string {
  if (!isRowDrop) {
    const x1 = from.x + NODE_W
    const y1 = from.y + NODE_H / 2
    const x2 = to.x
    const y2 = to.y + NODE_H / 2
    return `M ${x1} ${y1} L ${x2} ${y2}`
  }
  // Smooth S-shaped routing from end of Row 1 down to start of Row 2
  const x1 = from.x + NODE_W / 2
  const y1 = from.y + NODE_H
  const midY = (from.y + NODE_H + to.y) / 2
  const x2 = to.x + NODE_W / 2
  const y2 = to.y
  return `M ${x1} ${y1} L ${x1} ${midY - 12} Q ${x1} ${midY} ${x1 - 12} ${midY} L ${x2 + 12} ${midY} Q ${x2} ${midY} ${x2} ${midY + 12} L ${x2} ${y2}`
}

export function FlowDiagramCanvas({
  flowId,
  nodes,
  selectedIndex,
  onSelectNode,
  isPlaying,
  onTogglePlay,
  reducedMotion,
}: FlowDiagramCanvasProps) {
  const isTraining = flowId === 'entrenamiento'
  const coords = isTraining ? TRAIN_COORDS : PRED_COORDS
  const vbWidth = 1180
  const vbHeight = isTraining ? 448 : 232

  const edges = nodes.slice(0, -1).map((node, idx) => {
    const from = coords[idx]
    const to = coords[idx + 1]
    const isRowDrop = isTraining && idx === 4
    return {
      key: `${node.id}-${nodes[idx + 1].id}`,
      d: buildConnectorPath(from, to, isRowDrop),
      reached: idx < selectedIndex,
      active: idx === selectedIndex - 1,
    }
  })

  // Loop-back dashed arc from step 10 back to step 6 in training
  const loopBackPath = isTraining
    ? `M ${coords[9].x + NODE_W / 2} ${coords[9].y + NODE_H} L ${coords[9].x + NODE_W / 2} 404 Q ${coords[9].x + NODE_W / 2} 416 ${coords[9].x + NODE_W / 2 - 12} 416 L ${coords[5].x + NODE_W / 2 + 12} 416 Q ${coords[5].x + NODE_W / 2} 416 ${coords[5].x + NODE_W / 2} 404 L ${coords[5].x + NODE_W / 2} ${coords[5].y + NODE_H + 6}`
    : ''

  return (
    <section
      aria-label="Diagrama de flujo interactivo"
      className="rounded-lg border border-rule bg-panel p-4"
    >
      {/* Diagram toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display font-semibold text-ink">
            {isTraining ? 'Flujo de entrenamiento comparativo' : 'Flujo de inferencia individual'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <span className="h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
            <span>Camino activo</span>
          </span>
          {isTraining ? (
            <span className="inline-flex items-center gap-1 text-data-teal">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Anti-fuga</span>
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
            isPlaying
              ? 'border-signal bg-signal text-panel'
              : 'border-rule bg-surface text-ink hover:bg-tray'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pausar recorrido</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reproducir flujo</span>
            </>
          )}
        </button>
      </div>

      {/* Responsive scrollable flowchart viewport */}
      <div
        className="overflow-x-auto rounded-md border border-rule bg-surface p-2"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(22, 25, 29, 0.11) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <svg
          viewBox={`0 0 ${vbWidth} ${vbHeight}`}
          className="h-auto w-full min-w-[920px] select-none"
          role="group"
          aria-label="Nodos y conexiones del flujo"
        >
          <defs>
            <marker
              id="arrow-idle"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#94a3b8" />
            </marker>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#b93e18" />
            </marker>
          </defs>

          {/* Phase containers */}
          {isTraining ? (
            <>
              <text x="24" y="32" fontSize="12" fontWeight="600" fill="#475569" fontFamily="Space Grotesk, sans-serif">
                Fase 1 · Preparación y partición (una sola vez)
              </text>
              <rect
                x="10"
                y="222"
                width="1160"
                height="214"
                rx="10"
                fill="rgba(255, 255, 255, 0.55)"
                stroke="#94a3b8"
                strokeWidth="1.25"
                strokeDasharray="6 5"
              />
              <text x="26" y="245" fontSize="12" fontWeight="600" fill="#16191d" fontFamily="Space Grotesk, sans-serif">
                Fase 2 · Ciclo por algoritmo (for alg in solicitud.algoritmos)
              </text>
              <text
                x="1154"
                y="245"
                textAnchor="end"
                fontSize="11"
                fill="#64748b"
                fontFamily="IBM Plex Mono, monospace"
              >
                misma partición X_train / X_test
              </text>
            </>
          ) : (
            <text x="24" y="42" fontSize="12" fontWeight="600" fill="#475569" fontFamily="Space Grotesk, sans-serif">
              POST /api/ml/predecir · resolución de perfil, deserialización e inferencia
            </text>
          )}

          {/* Loop-back arc in training */}
          {isTraining ? (
            <g>
              <path
                d={loopBackPath}
                fill="none"
                stroke={selectedIndex >= 5 ? '#b93e18' : '#94a3b8'}
                strokeWidth="1.5"
                strokeDasharray="5 4"
                opacity={selectedIndex >= 5 ? 0.85 : 0.6}
                markerEnd={selectedIndex >= 5 ? 'url(#arrow-active)' : 'url(#arrow-idle)'}
              />
              <rect x="498" y="404" width="184" height="22" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
              <text
                x="590"
                y="419"
                textAnchor="middle"
                fontSize="11"
                fill="#475569"
                fontFamily="IBM Plex Mono, monospace"
              >
                siguiente algoritmo
              </text>
            </g>
          ) : null}

          {/* Directional edges */}
          {edges.map((edge) => (
            <g key={edge.key}>
              <path
                d={edge.d}
                fill="none"
                stroke={edge.reached ? '#b93e18' : '#cbd5e1'}
                strokeWidth={edge.reached ? 2.2 : 1.6}
                markerEnd={edge.reached ? 'url(#arrow-active)' : 'url(#arrow-idle)'}
              />
              {edge.active && !reducedMotion ? (
                <motion.path
                  d={edge.d}
                  fill="none"
                  stroke="#b93e18"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0.9 }}
                  animate={{ pathLength: 1, opacity: [0.9, 1, 0.4] }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                />
              ) : null}
            </g>
          ))}

          {/* Interactive nodes */}
          {nodes.map((node, idx) => {
            const { x, y } = coords[idx]
            const isSelected = idx === selectedIndex
            const isVisited = idx < selectedIndex
            const accent = MODULE_STROKE[node.module]
            const meta = MODULE_META[node.module]
            const shortLabel =
              node.fnName.length > 23 ? `${node.fnName.slice(0, 21)}...` : node.fnName
            const shortDesc =
              node.shortDesc.length > 31 ? `${node.shortDesc.slice(0, 29)}...` : node.shortDesc

            return (
              <g
                key={node.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelectNode(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectNode(node.id)
                  }
                }}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`Paso ${node.step}: ${node.fnName} en ${node.module}`}
                className="cursor-pointer outline-none"
              >
                {/* Selection glow ring */}
                {isSelected ? (
                  <motion.rect
                    x="-4"
                    y="-4"
                    width={NODE_W + 8}
                    height={NODE_H + 8}
                    rx="11"
                    fill="none"
                    stroke="#b93e18"
                    strokeWidth="2"
                    initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.18 }}
                  />
                ) : null}

                {/* Main node box */}
                <rect
                  x="0"
                  y="0"
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill={isSelected ? '#16191d' : '#ffffff'}
                  stroke={isSelected ? '#16191d' : isVisited ? '#b93e18' : '#cbd5e1'}
                  strokeWidth={isSelected || isVisited ? 1.6 : 1.2}
                />

                {/* Left module accent bar */}
                <rect x="0" y="0" width="5" height={NODE_H} rx="2" fill={accent} />

                {/* Step badge */}
                <rect
                  x="14"
                  y="12"
                  width="22"
                  height="20"
                  rx="4"
                  fill={isSelected ? 'rgba(255,255,255,0.16)' : '#f1f5f9'}
                />
                <text
                  x="25"
                  y="26"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={isSelected ? '#ffffff' : '#334155'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {node.step}
                </text>

                {/* Module file label */}
                <text
                  x="44"
                  y="25"
                  fontSize="11"
                  fill={isSelected ? '#cbd5e1' : '#64748b'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {node.module}
                </text>

                {/* Anti-leakage marker */}
                {node.antiLeakage ? (
                  <g transform="translate(142, 11)">
                    <rect
                      x="0"
                      y="0"
                      width="52"
                      height="18"
                      rx="4"
                      fill={isSelected ? 'rgba(15, 118, 110, 0.35)' : 'rgba(15, 118, 110, 0.12)'}
                    />
                    <text
                      x="26"
                      y="12"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill={isSelected ? '#5eead4' : '#0f766e'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      anti-fuga
                    </text>
                  </g>
                ) : null}

                {/* Function name */}
                <text
                  x="14"
                  y="52"
                  fontSize="11.5"
                  fontWeight="600"
                  fill={isSelected ? '#ffffff' : '#0f172a'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {shortLabel}
                </text>

                {/* Plain-Spanish 1-line description visible at first glance */}
                <text
                  x="14"
                  y="73"
                  fontSize="10.5"
                  fill={isSelected ? '#cbd5e1' : '#475569'}
                  fontFamily="IBM Plex Sans, sans-serif"
                >
                  {shortDesc}
                </text>

                <title>{`${node.fnName} (${meta.path})`}</title>
              </g>
            )
          })}
        </svg>
      </div>

      {/* Footer legend for loop / persistence */}
      {isTraining ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Repeat className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
            <span>Al terminar el ciclo, routes.py persiste cada par (métricas, binario) y devuelve RespuestaEntrenamientoML.</span>
          </span>
          <span className="font-data">Teclas ← / → o clic en cualquier nodo</span>
        </div>
      ) : (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>El pipeline deserializado aplica exactamente las mismas transformaciones aprendidas en fit().</span>
          <span className="font-data">Teclas ← / → o clic en cualquier nodo</span>
        </div>
      )}
    </section>
  )
}
