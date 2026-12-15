import { useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { useVirtualizer } from '@tanstack/react-virtual'
import { AnimatePresence, motion } from 'motion/react'
import { Crosshair, Search, SlidersHorizontal, UserCheck, UserPlus } from 'lucide-react'
import { kinetApi, type MLPredictResponse } from '@/shared/api'
import { CATEGORY_LABELS, CHANNEL_LABELS, formatPercent, formatSoles } from '@/shared/lib'
import { EmptyState } from '@/shared/ui'
import { useWorkspaceStore } from '@/entities/workspace'
import {
  PREDICTOR_SPECS,
  formatTargetClass,
  type MLLabContextValue,
} from '../model/mlLabContext'

type PredictionMode = 'existente' | 'nuevo'
type SplitFilter = 'todos' | 'prueba' | 'entrenamiento'

export function ModelsPredictionPage() {
  const ctx = useOutletContext<MLLabContextValue>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { preferences, updatePreferences } = useWorkspaceStore()
  const urlConsumerId = searchParams.get('consumidor')

  const mode = preferences.predictionMode
  const setMode = (next: PredictionMode) => updatePreferences({ predictionMode: next })
  const [searchQuery, setSearchQuery] = useState('')
  const splitFilter = preferences.predictionSplitFilter
  const setSplitFilter = (next: SplitFilter) => updatePreferences({ predictionSplitFilter: next })
  const [manualConsumerId, setManualConsumerId] = useState<string | null>(null)
  const [customProfile, setCustomProfile] = useState<Record<string, number | string>>(() => {
    const init: Record<string, number | string> = {}
    for (const [k, spec] of Object.entries(PREDICTOR_SPECS)) {
      init[k] = spec.defaultValue
    }
    return init
  })

  const [predictions, setPredictions] = useState<MLPredictResponse[]>([])
  const [isStale, setIsStale] = useState(false)
  const listParentRef = useRef<HTMLDivElement | null>(null)

  const consumers = useMemo(
    () => ctx.populationDetail?.consumidores ?? [],
    [ctx.populationDetail],
  )

  const model = ctx.selectedModel
  const trainIdSet = useMemo(() => new Set(model?.ids_entrenamiento ?? []), [model])
  const testIdSet = useMemo(() => new Set(model?.ids_prueba ?? []), [model])

  const selectedConsumerId =
    manualConsumerId ?? urlConsumerId ?? consumers[0]?.id ?? null

  const selectedConsumer = useMemo(
    () => consumers.find((c) => c.id === selectedConsumerId) ?? null,
    [consumers, selectedConsumerId],
  )

  const filteredConsumers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return consumers.filter((c) => {
      if (splitFilter === 'prueba' && !testIdSet.has(c.id)) return false
      if (splitFilter === 'entrenamiento' && !trainIdSet.has(c.id)) return false
      if (!q) return true
      const catLabel = (CATEGORY_LABELS[c.estilo_principal] ?? c.estilo_principal).toLowerCase()
      return c.id.toLowerCase().includes(q) || catLabel.includes(q) || String(c.edad).includes(q)
    })
  }, [consumers, searchQuery, splitFilter, testIdSet, trainIdSet])

  const rowVirtualizer = useVirtualizer({
    count: filteredConsumers.length,
    getScrollElement: () => listParentRef.current,
    estimateSize: () => 44,
    overscan: 6,
  })

  const predictAllMutation = useMutation({
    mutationFn: async () => {
      if (ctx.trainedModels.length === 0) return []
      const payloadBase =
        mode === 'existente'
          ? { consumidor_id: selectedConsumerId ?? undefined }
          : {
              perfil: Object.fromEntries(
                (model?.columnas_variables ?? []).map((col) => [
                  col,
                  customProfile[col] ?? PREDICTOR_SPECS[col]?.defaultValue,
                ]),
              ),
            }
      return Promise.all(
        ctx.trainedModels.map((m) =>
          kinetApi.predictSingle({
            modelo_id: m.modelo_id,
            ...payloadBase,
          }),
        ),
      )
    },
    onSuccess: (results) => {
      setPredictions(results)
      setIsStale(false)
    },
  })

  if (ctx.trainedModels.length === 0 || !model) {
    return (
      <div className="flex flex-1 p-4">
        <EmptyState
          icon={Crosshair}
          title="Entrena al menos un modelo para realizar predicciones"
          description="Ejecuta el entrenamiento en la pestaña Entrenamiento y luego evalúa consumidores existentes o perfiles nuevos."
          action={
            <Link
              to="/modelos/entrenamiento"
              className="inline-flex items-center gap-1.5 rounded bg-signal px-3.5 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Ir a entrenamiento
            </Link>
          }
        />
      </div>
    )
  }

  const originTag: { label: string; tone: string } =
    mode === 'nuevo'
      ? { label: 'Perfil nuevo', tone: 'bg-data-plum/15 text-data-plum' }
      : selectedConsumerId && testIdSet.has(selectedConsumerId)
        ? { label: 'Conjunto de prueba', tone: 'bg-data-teal/15 text-data-teal' }
        : selectedConsumerId && trainIdSet.has(selectedConsumerId)
          ? { label: 'Conjunto de entrenamiento', tone: 'bg-tray text-ink-muted' }
          : { label: 'Sin partición registrada', tone: 'bg-tray text-ink-muted' }

  const primaryPrediction =
    predictions.find((p) => p.modelo_id === model.modelo_id) ?? predictions[0] ?? null

  const requiredFields = model.columnas_variables
    .map((col) => PREDICTOR_SPECS[col])
    .filter((spec): spec is NonNullable<typeof spec> => Boolean(spec))

  const updateCustomField = (key: string, val: number | string) => {
    setCustomProfile((prev) => ({ ...prev, [key]: val }))
    if (predictions.length > 0) setIsStale(true)
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:overflow-hidden">
      {/* Left Column: Mode switcher + Virtualized Consumer Combobox OR Dynamic Profile Form */}
      <section className="flex min-h-0 flex-col gap-3 rounded-lg border border-rule bg-panel p-3.5 text-xs">
        {/* Mode switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-md bg-tray p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode('existente')
              if (predictions.length > 0) setIsStale(true)
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors ${
              mode === 'existente' ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Consumidor existente
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('nuevo')
              if (predictions.length > 0) setIsStale(true)
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors ${
              mode === 'nuevo' ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Perfil nuevo
          </button>
        </div>

        {mode === 'existente' ? (
          <>
            {/* Search + Split filter */}
            <div className="flex flex-col gap-2">
              <label className="relative flex items-center">
                <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por ID (c-0012), edad o categoría…"
                  className="w-full rounded border border-rule bg-surface py-1.5 pr-3 pl-8 text-xs text-ink"
                />
              </label>

              <div className="flex items-center gap-1">
                {(
                  [
                    ['todos', `Todos (${consumers.length})`],
                    ['prueba', `Prueba (${testIdSet.size})`],
                    ['entrenamiento', `Entrenam. (${trainIdSet.size})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSplitFilter(key)}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                      splitFilter === key
                        ? 'bg-stage text-panel'
                        : 'bg-surface text-ink-muted hover:bg-tray hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Virtualized consumer list (internal IDs only — no DNI exposed) */}
            <div
              ref={listParentRef}
              role="listbox"
              aria-label="Lista de consumidores"
              className="min-h-48 flex-1 overflow-y-auto rounded border border-rule bg-surface"
            >
              {filteredConsumers.length === 0 ? (
                <p className="p-4 text-center text-ink-muted">Sin consumidores coincidentes.</p>
              ) : (
                <div
                  style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}
                >
                  {rowVirtualizer.getVirtualItems().map((vRow) => {
                    const c = filteredConsumers[vRow.index]
                    const isSel = c.id === selectedConsumerId
                    const inTest = testIdSet.has(c.id)
                    const inTrain = trainIdSet.has(c.id)
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="option"
                        aria-selected={isSel}
                        onClick={() => {
                          setManualConsumerId(c.id)
                          setSearchParams((prev) => {
                            prev.set('consumidor', c.id)
                            return prev
                          })
                          if (predictions.length > 0) setIsStale(true)
                        }}
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: `${vRow.size}px`,
                          transform: `translateY(${vRow.start}px)`,
                        }}
                        className={`flex items-center justify-between gap-2 border-b border-rule/50 px-3 text-left transition-colors ${
                          isSel ? 'bg-stage text-panel' : 'text-ink hover:bg-tray'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-data font-semibold">{c.id}</div>
                          <div
                            className={`truncate text-[11px] ${
                              isSel ? 'text-slate-300' : 'text-ink-muted'
                            }`}
                          >
                            {c.edad} años · {CATEGORY_LABELS[c.estilo_principal] ?? c.estilo_principal} ·{' '}
                            {formatSoles(c.presupuesto_calzado)}
                          </div>
                        </div>
                        {inTest || inTrain ? (
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isSel
                                ? 'bg-panel/15 text-panel'
                                : inTest
                                  ? 'bg-data-teal/15 text-data-teal'
                                  : 'bg-tray text-ink-muted'
                            }`}
                          >
                            {inTest ? 'Prueba' : 'Train'}
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          /* Dynamic form strictly from selectedModel.columnas_variables */
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
            <div className="text-ink-muted">
              Variables requeridas por el pipeline ({requiredFields.length}):
            </div>
            {requiredFields.map((spec) => {
              const value = customProfile[spec.key] ?? spec.defaultValue
              if (spec.kind === 'select') {
                return (
                  <label key={spec.key} className="flex flex-col gap-1">
                    <span className="font-medium text-ink">{spec.label}</span>
                    <select
                      value={String(value)}
                      onChange={(e) => updateCustomField(spec.key, e.target.value)}
                      className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                    >
                      {(spec.options ?? []).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              }

              if (spec.kind === 'proportion') {
                const numVal = Number(value)
                return (
                  <label key={spec.key} className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="font-medium text-ink">{spec.label}</span>
                      <span className="font-data text-ink-muted">{Math.round(numVal * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={spec.min ?? 0.05}
                      max={spec.max ?? 0.98}
                      step={spec.step ?? 0.05}
                      value={numVal}
                      onChange={(e) => updateCustomField(spec.key, Number(e.target.value))}
                      className="accent-signal"
                    />
                  </label>
                )
              }

              const numVal = Number(value)
              return (
                <label key={spec.key} className="flex flex-col gap-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">{spec.label}</span>
                    <span className="font-data text-ink-muted">
                      {spec.unit === 'S/' ? formatSoles(numVal) : `${numVal} ${spec.unit ?? ''}`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={spec.min ?? 0}
                    max={spec.max ?? 100}
                    step={spec.step ?? 1}
                    value={numVal}
                    onChange={(e) => updateCustomField(spec.key, Number(e.target.value))}
                    className="accent-signal"
                  />
                </label>
              )
            })}
          </div>
        )}

        {/* Run inference button */}
        <button
          type="button"
          disabled={predictAllMutation.isPending || (mode === 'existente' && !selectedConsumerId)}
          onClick={() => predictAllMutation.mutate()}
          className="inline-flex w-full items-center justify-center gap-2 rounded bg-signal px-3.5 py-2 font-medium text-panel transition-colors hover:bg-signal-deep disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
          {predictAllMutation.isPending
            ? 'Evaluando en Scikit-learn…'
            : isStale
              ? 'Actualizar predicción'
              : 'Ejecutar predicción'}
        </button>
      </section>

      {/* Right Column: Inference results + Multi-algorithm comparison + Evaluated profile */}
      <section className="flex min-h-0 flex-col gap-3.5 lg:overflow-y-auto lg:pl-1">
        {/* Top strip: Active profile header + Split origin + Model selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule bg-panel px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-data font-semibold text-ink">
              {mode === 'existente' ? selectedConsumerId ?? 'Sin selección' : 'Perfil personalizado'}
            </span>
            <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${originTag.tone}`}>
              {originTag.label}
            </span>
            {isStale ? (
              <span className="rounded border border-data-ochre/40 bg-data-ochre/10 px-2 py-0.5 text-[11px] font-medium text-ink">
                Predicción desactualizada
              </span>
            ) : null}
          </div>

          <label className="flex items-center gap-1.5 text-ink-muted">
            <span>Modelo principal</span>
            <select
              value={model.modelo_id}
              onChange={(e) => ctx.setSelectedModelId(e.target.value)}
              className="rounded border border-rule bg-surface px-2 py-1 text-ink"
            >
              {ctx.trainedModels.map((m) => (
                <option key={m.modelo_id} value={m.modelo_id}>
                  {m.etiqueta_algoritmo}
                </option>
              ))}
            </select>
          </label>
        </div>

        {predictAllMutation.isError ? (
          <p role="alert" className="rounded border border-signal/40 bg-signal/10 px-3 py-2 text-xs text-signal-deep">
            {(predictAllMutation.error as Error).message}
          </p>
        ) : null}

        <AnimatePresence mode="wait">
          {primaryPrediction ? (
            <motion.div
              key={`${primaryPrediction.modelo_id}-${primaryPrediction.clase_predicha}-${isStale ? 'stale' : 'fresh'}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: isStale ? 0.65 : 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex min-h-0 flex-1 flex-col gap-3.5"
            >
              {/* Primary prediction + Probabilities */}
              <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="rounded-lg border border-rule bg-panel p-4 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-ink-muted">Clase predicha · {primaryPrediction.etiqueta_algoritmo}</span>
                    <span className="font-data text-lg font-semibold text-signal">
                      {formatTargetClass(primaryPrediction.clase_predicha)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-col gap-2">
                    {Object.entries(primaryPrediction.probabilidades)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 6)
                      .map(([cls, prob], idx) => (
                        <div key={cls}>
                          <div className="flex justify-between">
                            <span className={idx === 0 ? 'font-medium text-ink' : 'text-ink-muted'}>
                              {formatTargetClass(cls)}
                            </span>
                            <span className="font-data text-ink">{formatPercent(prob * 100)}</span>
                          </div>
                          <div className="mt-0.5 h-2 w-full overflow-hidden rounded bg-tray">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.round(prob * 100)}%` }}
                              transition={{ duration: 0.28 }}
                              className="h-full rounded"
                              style={{ backgroundColor: idx === 0 ? '#b93e18' : '#64748b' }}
                            />
                          </div>
                        </div>
                      ))}
                  </div>

                  <p className="mt-3 border-t border-rule pt-2 text-[11px] text-ink-muted">
                    Probabilidades estimadas por el modelo en inferencia; no equivalen a su exactitud global.
                  </p>
                </div>

                {/* Comparison across all compatible trained algorithms */}
                <div className="rounded-lg border border-rule bg-panel p-4 text-xs">
                  <h2 className="font-semibold text-ink">Comparación entre algoritmos</h2>
                  <ul className="mt-2.5 divide-y divide-rule">
                    {predictions.map((pred) => {
                      const topProb = pred.probabilidades[pred.clase_predicha]
                      const isPrimary = pred.modelo_id === primaryPrediction.modelo_id
                      return (
                        <li
                          key={pred.modelo_id}
                          className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className={`truncate ${isPrimary ? 'font-semibold text-ink' : 'text-ink'}`}>
                              {pred.etiqueta_algoritmo}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded bg-surface px-2 py-0.5 font-medium text-ink">
                              {formatTargetClass(pred.clase_predicha)}
                            </span>
                            <span className="font-data w-12 text-right text-ink-muted">
                              {topProb !== undefined ? formatPercent(topProb * 100) : '—'}
                            </span>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>

              {/* Evaluated profile summary */}
              <div className="rounded-lg border border-rule bg-panel p-3.5 text-xs">
                <h3 className="font-semibold text-ink">Perfil evaluado</h3>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 xl:grid-cols-4">
                  {Object.entries(primaryPrediction.variables_utilizadas).map(([key, val]) => {
                    const spec = PREDICTOR_SPECS[key]
                    let formatted = String(val ?? '—')
                    if (key === 'ingreso_mensual' || key === 'presupuesto_calzado') {
                      formatted = formatSoles(Number(val))
                    } else if (spec?.kind === 'proportion') {
                      formatted = `${Math.round(Number(val) * 100)}%`
                    } else if (key === 'canal_preferido') {
                      formatted = CHANNEL_LABELS[String(val)] ?? String(val)
                    } else if (key === 'estilo_principal') {
                      formatted = CATEGORY_LABELS[String(val)] ?? String(val)
                    } else if (key === 'expuesto_publicidad') {
                      formatted = val === 'si' ? 'Sí' : 'No'
                    }
                    return (
                      <div key={key} className="flex flex-col">
                        <dt className="text-[11px] text-ink-muted">{spec?.label ?? key}</dt>
                        <dd className="font-data font-medium text-ink">{formatted}</dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="prediction-empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-1 flex-col gap-3"
            >
              {/* Show compact summary of selected consumer before predicting */}
              {mode === 'existente' && selectedConsumer ? (
                <div className="rounded-lg border border-rule bg-panel p-3.5 text-xs">
                  <div className="font-semibold text-ink">Resumen del perfil seleccionado ({selectedConsumer.id})</div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div>
                      <dt className="text-ink-muted">Edad / Talla</dt>
                      <dd className="font-data font-medium text-ink">
                        {selectedConsumer.edad} años · EU {selectedConsumer.talla}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Presupuesto</dt>
                      <dd className="font-data font-medium text-ink">
                        {formatSoles(selectedConsumer.presupuesto_calzado)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Categoría</dt>
                      <dd className="font-medium text-ink">
                        {CATEGORY_LABELS[selectedConsumer.estilo_principal] ?? selectedConsumer.estilo_principal}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Sensibilidad precio</dt>
                      <dd className="font-data font-medium text-ink">
                        {Math.round(selectedConsumer.sensibilidad_precio * 100)}%
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : null}

              <EmptyState
                icon={Crosshair}
                title="Listo para ejecutar inferencia"
                description="Pulsa Ejecutar predicción para obtener la clase estimada, probabilidades reales de Scikit-learn y comparación entre algoritmos."
                className="flex-1"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  )
}
