import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Product } from '@/shared/api'
import { CATEGORY_LABELS, CHANNEL_LABELS, GENDER_LABELS, STATE_LABELS, formatSoles } from '@/shared/lib'
import { COHORT_META, type AlignedConsumerDiff } from '../model/diffModel'

interface ExperimentConsumerInspectorProps {
  item: AlignedConsumerDiff | null
  index: number
  total: number
  nameA: string
  nameB: string
  products: Product[]
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}

export function ExperimentConsumerInspector({
  item,
  index,
  total,
  nameA,
  nameB,
  products,
  onPrev,
  onNext,
  onClose,
}: ExperimentConsumerInspectorProps) {
  const productMap = new Map(products.map((p) => [p.id, p.nombre]))

  return (
    <AnimatePresence>
      {item ? (
        <motion.aside
          key="experiment-consumer-inspector"
          initial={{ x: 340, opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 340, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          aria-label="Inspector de consumidor"
          className="absolute top-0 right-0 bottom-0 z-30 flex w-84 max-w-[92vw] flex-col border-l border-rule bg-panel shadow-lg"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink">
                {item.consumer?.nombre_completo || item.id}
              </div>
              <div className="font-data mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                {item.consumer?.dni ? <span>DNI {item.consumer.dni}</span> : null}
                <span>·</span>
                <span>{item.id}</span>
                <span>·</span>
                <span>
                  {index + 1}/{total}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Consumidor anterior"
                className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Siguiente consumidor"
                className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar inspector"
                className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs">
            {/* Behavior cohort summary */}
            <div className="flex items-center gap-2 rounded-md border border-rule bg-surface px-3 py-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: COHORT_META[item.cohort].color }}
                aria-hidden="true"
              />
              <div>
                <div className="font-semibold text-ink">{COHORT_META[item.cohort].shortLabel}</div>
                <div className="text-ink-muted">{COHORT_META[item.cohort].description}</div>
              </div>
            </div>

            {/* Side-by-side decision comparison A vs B */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Escenario A', name: nameA, outcome: item.outcomeA },
                { label: 'Escenario B', name: nameB, outcome: item.outcomeB },
              ].map(({ label, name, outcome }) => (
                <div key={label} className="rounded-md border border-rule bg-surface p-2.5">
                  <div className="font-semibold text-ink">{label}</div>
                  <div className="truncate text-ink-muted" title={name}>
                    {name}
                  </div>
                  {outcome ? (
                    <dl className="mt-2 space-y-1">
                      <div className="flex justify-between gap-1">
                        <dt className="text-ink-muted">Estado</dt>
                        <dd className="font-medium text-ink">{STATE_LABELS[outcome.estado_final]}</dd>
                      </div>
                      <div className="flex justify-between gap-1">
                        <dt className="text-ink-muted">Prob.</dt>
                        <dd className="font-data text-ink">{(outcome.probabilidad_compra * 100).toFixed(1)}%</dd>
                      </div>
                      <div className="flex justify-between gap-1">
                        <dt className="text-ink-muted">Afinidad</dt>
                        <dd className="font-data text-ink">{(outcome.puntaje_afinidad * 100).toFixed(1)}%</dd>
                      </div>
                      <div className="flex justify-between gap-1">
                        <dt className="text-ink-muted">Precio</dt>
                        <dd className="font-data text-ink">
                          {outcome.precio_efectivo !== null ? formatSoles(outcome.precio_efectivo) : '—'}
                        </dd>
                      </div>
                      {outcome.producto_id ? (
                        <div className="truncate pt-1 text-ink-muted">
                          {productMap.get(outcome.producto_id) ?? outcome.producto_id}
                        </div>
                      ) : null}
                    </dl>
                  ) : (
                    <p className="mt-2 text-ink-muted">Sin registro en B.</p>
                  )}
                </div>
              ))}
            </div>

            {/* Consumer profile attributes */}
            {item.consumer ? (
              <div className="border-t border-rule pt-3">
                <div className="mb-2 font-semibold text-ink">Atributos del consumidor</div>
                <dl className="grid grid-cols-2 gap-y-1.5">
                  <dt className="text-ink-muted">Edad / Talla</dt>
                  <dd className="font-data text-right text-ink">
                    {item.consumer.edad} años · EU {item.consumer.talla}
                  </dd>
                  <dt className="text-ink-muted">Género</dt>
                  <dd className="text-right text-ink">
                    {GENDER_LABELS[item.consumer.genero] ?? item.consumer.genero}
                  </dd>
                  <dt className="text-ink-muted">Ingreso mensual</dt>
                  <dd className="font-data text-right text-ink">
                    {formatSoles(item.consumer.ingreso_mensual)}
                  </dd>
                  <dt className="text-ink-muted">Presupuesto calzado</dt>
                  <dd className="font-data text-right text-ink">
                    {formatSoles(item.consumer.presupuesto_calzado)}
                  </dd>
                  <dt className="text-ink-muted">Estilo principal</dt>
                  <dd className="text-right text-ink">
                    {CATEGORY_LABELS[item.consumer.estilo_principal] ?? item.consumer.estilo_principal}
                  </dd>
                  <dt className="text-ink-muted">Canal preferido</dt>
                  <dd className="text-right text-ink">
                    {CHANNEL_LABELS[item.consumer.canal_preferido] ?? item.consumer.canal_preferido}
                  </dd>
                  <dt className="text-ink-muted">Sensibilidad precio</dt>
                  <dd className="font-data text-right text-ink">
                    {Math.round(item.consumer.sensibilidad_precio * 100)}%
                  </dd>
                </dl>
              </div>
            ) : null}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}
