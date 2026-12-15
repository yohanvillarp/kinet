import { useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Check, ChevronLeft, ChevronRight, Crosshair, Pencil, X } from 'lucide-react'
import type {
  Channel,
  Consumer,
  ConsumerUpdateInput,
  FootwearCategory,
  Gender,
} from '@/shared/api'
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  FREQUENCY_LABELS,
  GENDER_LABELS,
  LIFESTYLE_LABELS,
  formatSoles,
} from '@/shared/lib'

interface ConsumerInspectorDrawerProps {
  consumer: Consumer
  currentIndex: number
  totalCount: number
  isSaving: boolean
  saveNotice: string | null
  saveError: string | null
  onPrev: () => void
  onNext: () => void
  onSaveEdit: (payload: ConsumerUpdateInput) => Promise<void>
  onClose: () => void
}

export function ConsumerInspectorDrawer({
  consumer,
  currentIndex,
  totalCount,
  isSaving,
  saveNotice,
  saveError,
  onPrev,
  onNext,
  onSaveEdit,
  onClose,
}: ConsumerInspectorDrawerProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<ConsumerUpdateInput>({
    edad: consumer.edad,
    genero: consumer.genero,
    presupuesto_calzado: consumer.presupuesto_calzado,
    estilo_principal: consumer.estilo_principal,
    preferencias_estilo: consumer.preferencias_estilo,
    sensibilidad_precio: consumer.sensibilidad_precio,
    importancia_comodidad: consumer.importancia_comodidad,
    importancia_durabilidad: consumer.importancia_durabilidad,
    importancia_diseno: consumer.importancia_diseno,
    importancia_marca: consumer.importancia_marca,
    canal_preferido: consumer.canal_preferido,
  })
  const [validationError, setValidationError] = useState<string | null>(null)

  const openEditMode = () => {
    setDraft({
      edad: consumer.edad,
      genero: consumer.genero,
      presupuesto_calzado: consumer.presupuesto_calzado,
      estilo_principal: consumer.estilo_principal,
      preferencias_estilo: consumer.preferencias_estilo,
      sensibilidad_precio: consumer.sensibilidad_precio,
      importancia_comodidad: consumer.importancia_comodidad,
      importancia_durabilidad: consumer.importancia_durabilidad,
      importancia_diseno: consumer.importancia_diseno,
      importancia_marca: consumer.importancia_marca,
      canal_preferido: consumer.canal_preferido,
    })
    setValidationError(null)
    setEditing(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (draft.edad < 18 || draft.edad > 74) {
      setValidationError('La edad debe estar entre 18 y 74 años.')
      return
    }
    if (draft.presupuesto_calzado < 50 || draft.presupuesto_calzado > 5000) {
      setValidationError('El presupuesto debe estar entre S/ 50 y S/ 5,000.')
      return
    }
    setValidationError(null)
    await onSaveEdit({
      ...draft,
      preferencias_estilo: [
        draft.estilo_principal,
        ...draft.preferencias_estilo.filter((s) => s !== draft.estilo_principal),
      ].slice(0, 3),
    })
    setEditing(false)
  }

  return (
    <motion.aside
      initial={{ x: 320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 320, opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      aria-label={`Inspector de consumidor ${consumer.id}`}
      className="absolute top-14 right-3 bottom-3 z-30 flex w-[310px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-lg border border-rule bg-panel shadow-md"
    >
      {/* Header with prev/next navigation */}
      <div className="flex items-center justify-between border-b border-rule px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="font-data text-sm font-semibold text-signal">{consumer.id}</span>
          <span className="font-data text-xs text-ink-muted">
            {currentIndex + 1}/{totalCount}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditing(false)
              onPrev()
            }}
            aria-label="Consumidor anterior"
            className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false)
              onNext()
            }}
            aria-label="Siguiente consumidor"
            className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!editing ? (
            <button
              type="button"
              onClick={openEditMode}
              aria-label="Editar consumidor"
              className="rounded border border-rule bg-surface px-2 py-1 text-xs font-medium text-ink hover:bg-tray"
            >
              <span className="inline-flex items-center gap-1">
                <Pencil className="h-3 w-3" />
                Editar
              </span>
            </button>
          ) : null}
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

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5 text-xs">
        {saveNotice ? (
          <div className="rounded border border-data-teal/35 bg-data-teal/10 px-2.5 py-2 text-xs text-ink">
            {saveNotice}
          </div>
        ) : null}

        {saveError ? (
          <div className="rounded border border-signal/40 bg-signal/10 px-2.5 py-2 text-xs text-signal-deep">
            {saveError}
          </div>
        ) : null}

        {!editing ? (
          <>
            <div>
              <div className="font-display text-sm font-semibold text-ink">
                {consumer.nombre_completo || consumer.id}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-ink-muted">
                <span>
                  {consumer.ocupacion} · {LIFESTYLE_LABELS[consumer.estilo_vida] ?? consumer.estilo_vida}
                </span>
                <span className="font-data text-ink">DNI {consumer.dni || '—'}</span>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-y-2 border-t border-rule pt-2.5">
              <dt className="text-ink-muted">Edad / Talla</dt>
              <dd className="font-data text-right font-medium text-ink">
                {consumer.edad} años · EU {consumer.talla}
              </dd>

              <dt className="text-ink-muted">Género</dt>
              <dd className="text-right font-medium text-ink">{GENDER_LABELS[consumer.genero]}</dd>

              <dt className="text-ink-muted">Ingreso mensual</dt>
              <dd className="font-data whitespace-nowrap text-right font-medium text-ink">
                {formatSoles(consumer.ingreso_mensual)}
              </dd>

              <dt className="text-ink-muted">Presupuesto calzado</dt>
              <dd className="font-data whitespace-nowrap text-right font-medium text-ink">
                {formatSoles(consumer.presupuesto_calzado)}
              </dd>

              <dt className="text-ink-muted">Frecuencia</dt>
              <dd className="text-right font-medium text-ink">{FREQUENCY_LABELS[consumer.frecuencia_compra]}</dd>

              <dt className="text-ink-muted">Canal comercial</dt>
              <dd className="text-right font-medium text-ink">{CHANNEL_LABELS[consumer.canal_preferido]}</dd>
            </dl>

            <div className="border-t border-rule pt-2.5">
              <div className="font-medium text-ink">Preferencias de calzado</div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {consumer.preferencias_estilo.map((st, idx) => (
                  <span
                    key={st}
                    className={`rounded border px-2 py-0.5 text-xs ${
                      idx === 0 ? 'border-stage bg-stage text-panel' : 'border-rule bg-surface text-ink'
                    }`}
                  >
                    {CATEGORY_LABELS[st] ?? st}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-rule pt-2.5">
              <div className="font-medium text-ink">Pesos de decisión</div>
              {[
                { label: 'Sensibilidad al precio', value: consumer.sensibilidad_precio, color: 'bg-data-ochre' },
                { label: 'Comodidad', value: consumer.importancia_comodidad, color: 'bg-data-teal' },
                { label: 'Durabilidad', value: consumer.importancia_durabilidad, color: 'bg-data-cobalt' },
                { label: 'Diseño', value: consumer.importancia_diseno, color: 'bg-signal' },
                { label: 'Marca', value: consumer.importancia_marca, color: 'bg-data-stone' },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{bar.label}</span>
                    <span className="font-data text-ink">{Math.round(bar.value * 100)}%</span>
                  </div>
                  <div className="mt-0.5 h-1.5 w-full rounded bg-tray">
                    <div className={`h-1.5 rounded ${bar.color}`} style={{ width: `${Math.round(bar.value * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-rule pt-2.5 text-ink-muted">
              <span className="font-medium text-ink">Actividades: </span>
              {consumer.actividades.join(' · ')}
            </div>

            <div className="border-t border-rule pt-2.5">
              <Link
                to={`/modelos/prediccion?consumidor=${encodeURIComponent(consumer.id)}`}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-rule bg-surface px-3 py-1.5 font-medium text-ink transition-colors hover:bg-tray"
              >
                <Crosshair className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                Evaluar en modelos predictivos
              </Link>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
            {validationError ? <p className="text-signal-deep">{validationError}</p> : null}

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-ink">Edad (18–74)</span>
                <input
                  type="number"
                  min={18}
                  max={74}
                  value={draft.edad}
                  onChange={(e) => setDraft({ ...draft, edad: Number(e.target.value) })}
                  className="font-data rounded border border-rule bg-surface px-2 py-1"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-medium text-ink">Género</span>
                <select
                  value={draft.genero}
                  onChange={(e) => setDraft({ ...draft, genero: e.target.value as Gender })}
                  className="rounded border border-rule bg-surface px-2 py-1"
                >
                  {Object.entries(GENDER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-ink">Presupuesto calzado (S/)</span>
              <input
                type="number"
                min={50}
                max={5000}
                step={10}
                value={draft.presupuesto_calzado}
                onChange={(e) => setDraft({ ...draft, presupuesto_calzado: Number(e.target.value) })}
                className="font-data rounded border border-rule bg-surface px-2 py-1"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-ink">Calzado preferido principal</span>
              <select
                value={draft.estilo_principal}
                onChange={(e) => setDraft({ ...draft, estilo_principal: e.target.value as FootwearCategory })}
                className="rounded border border-rule bg-surface px-2 py-1"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium text-ink">Canal comercial</span>
              <select
                value={draft.canal_preferido}
                onChange={(e) => setDraft({ ...draft, canal_preferido: e.target.value as Channel })}
                className="rounded border border-rule bg-surface px-2 py-1"
              >
                {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            {(
              [
                ['sensibilidad_precio', 'Sensibilidad al precio'],
                ['importancia_comodidad', 'Comodidad'],
                ['importancia_durabilidad', 'Durabilidad'],
                ['importancia_diseno', 'Diseño'],
                ['importancia_marca', 'Marca'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex flex-col gap-0.5">
                <div className="flex justify-between">
                  <span className="text-ink-muted">{label}</span>
                  <span className="font-data text-ink">{Math.round(draft[field] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.98}
                  step={0.02}
                  value={draft[field]}
                  onChange={(e) => setDraft({ ...draft, [field]: Number(e.target.value) })}
                  className="accent-signal"
                />
              </label>
            ))}

            <div className="mt-1 flex items-center justify-end gap-2 border-t border-rule pt-2.5">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded border border-rule px-3 py-1.5 font-medium text-ink hover:bg-tray"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1 rounded bg-signal px-3 py-1.5 font-medium text-panel hover:bg-signal-deep disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {isSaving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </motion.aside>
  )
}
