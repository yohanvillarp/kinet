import { AnimatePresence, motion } from 'motion/react'
import { FlaskConical, X } from 'lucide-react'
import type { Product, ScenarioListItem } from '@/shared/api'
import { formatSoles } from '@/shared/lib'

export type QuickExpKind = 'precio' | 'lanzamiento' | 'publicidad'

interface ExperimentConfigDrawerProps {
  open: boolean
  onClose: () => void
  scenarios: ScenarioListItem[]
  scenarioAId: string | null
  scenarioBId: string | null
  onChangeScenarioA: (id: string) => void
  onChangeScenarioB: (id: string) => void
  expKind: QuickExpKind
  onChangeExpKind: (kind: QuickExpKind) => void
  baseProductIds: string[]
  products: Product[]
  effectiveTargetId: string
  onChangeTargetId: (id: string) => void
  discountPct: number
  onChangeDiscountPct: (pct: number) => void
  launchCandidates: Product[]
  effectiveLaunchId: string
  onChangeLaunchId: (id: string) => void
  newAdReach: number
  onChangeAdReach: (v: number) => void
  newAdInfluence: number
  onChangeAdInfluence: (v: number) => void
  isRunning: boolean
  onRunExperiment: () => void
}

export function ExperimentConfigDrawer({
  open,
  onClose,
  scenarios,
  scenarioAId,
  scenarioBId,
  onChangeScenarioA,
  onChangeScenarioB,
  expKind,
  onChangeExpKind,
  baseProductIds,
  products,
  effectiveTargetId,
  onChangeTargetId,
  discountPct,
  onChangeDiscountPct,
  launchCandidates,
  effectiveLaunchId,
  onChangeLaunchId,
  newAdReach,
  onChangeAdReach,
  newAdInfluence,
  onChangeAdInfluence,
  isRunning,
  onRunExperiment,
}: ExperimentConfigDrawerProps) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          key="experiment-config-drawer"
          initial={{ x: -320, opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -320, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          aria-label="Configuración del experimento"
          className="absolute top-0 bottom-0 left-0 z-30 flex w-80 max-w-[90vw] flex-col border-r border-rule bg-panel shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Configurar experimento</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de configuración"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs">
            {/* Compared scenarios */}
            <div className="flex flex-col gap-2.5">
              <div className="font-semibold text-ink">Escenarios comparados</div>
              <label className="flex flex-col gap-1">
                <span className="text-ink-muted">Referencia (A)</span>
                <select
                  value={scenarioAId ?? ''}
                  onChange={(e) => onChangeScenarioA(e.target.value)}
                  className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-ink-muted">Variante (B)</span>
                <select
                  value={scenarioBId ?? ''}
                  onChange={(e) => onChangeScenarioB(e.target.value)}
                  className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* New variant designer */}
            <div className="flex flex-col gap-3 border-t border-rule pt-4">
              <div className="font-semibold text-ink">Nueva variante desde A</div>

              <div className="grid grid-cols-3 gap-1 rounded bg-tray p-0.5">
                {(
                  [
                    ['precio', 'Precio'],
                    ['lanzamiento', 'Lanzamiento'],
                    ['publicidad', 'Publicidad'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onChangeExpKind(k)}
                    className={`rounded px-2 py-1 font-medium transition-colors ${
                      expKind === k ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {expKind === 'precio' ? (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-ink-muted">Producto objetivo</span>
                    <select
                      value={effectiveTargetId}
                      onChange={(e) => onChangeTargetId(e.target.value)}
                      className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                    >
                      {baseProductIds.map((pid) => {
                        const p = products.find((item) => item.id === pid)
                        return (
                          <option key={pid} value={pid}>
                            {p ? `${p.nombre} (${formatSoles(p.precio)})` : pid}
                          </option>
                        )
                      })}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Descuento aplicado</span>
                      <span className="font-data font-medium text-ink">{discountPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={50}
                      step={5}
                      value={discountPct}
                      onChange={(e) => onChangeDiscountPct(Number(e.target.value))}
                      className="accent-signal"
                    />
                  </label>
                </>
              ) : null}

              {expKind === 'lanzamiento' ? (
                launchCandidates.length > 0 ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-ink-muted">Nuevo modelo a incorporar</span>
                    <select
                      value={effectiveLaunchId}
                      onChange={(e) => onChangeLaunchId(e.target.value)}
                      className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                    >
                      {launchCandidates.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({formatSoles(p.precio)})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p className="text-ink-muted">Todos los modelos activos ya están en el escenario A.</p>
                )
              ) : null}

              {expKind === 'publicidad' ? (
                <>
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Alcance publicitario</span>
                      <span className="font-data font-medium text-ink">{Math.round(newAdReach * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={newAdReach}
                      onChange={(e) => onChangeAdReach(Number(e.target.value))}
                      className="accent-signal"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Influencia supuesta</span>
                      <span className="font-data font-medium text-ink">{Math.round(newAdInfluence * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.85}
                      step={0.05}
                      value={newAdInfluence}
                      onChange={(e) => onChangeAdInfluence(Number(e.target.value))}
                      className="accent-signal"
                    />
                  </label>
                </>
              ) : null}

              <button
                type="button"
                disabled={isRunning || (expKind === 'lanzamiento' && launchCandidates.length === 0)}
                onClick={onRunExperiment}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded bg-signal px-3 py-2 font-medium text-panel transition-colors hover:bg-signal-deep disabled:opacity-50"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                {isRunning ? 'Ejecutando…' : 'Duplicar y ejecutar'}
              </button>
            </div>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}
