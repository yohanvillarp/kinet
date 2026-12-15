import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, BarChart3, SlidersHorizontal, X } from 'lucide-react'
import { CATEGORY_LABELS, formatPercent, formatSoles } from '@/shared/lib'
import { EChart, EmptyState } from '@/shared/ui'
import {
  detectStatisticalFindings,
  formatTargetClass,
  selectRecommendedModel,
  type MLLabContextValue,
} from '../model/mlLabContext'

interface SelectedCell {
  real: string
  predicho: string
  count: number
}

export function ModelsEvaluationPage() {
  const ctx = useOutletContext<MLLabContextValue>()
  const [selectedCell, setSelectedCell] = useState<SelectedCell | null>(null)

  const recommendation = useMemo(
    () => selectRecommendedModel(ctx.trainedModels),
    [ctx.trainedModels],
  )

  const findings = useMemo(
    () => detectStatisticalFindings(ctx.trainedModels, ctx.selectedModel),
    [ctx.trainedModels, ctx.selectedModel],
  )

  const consumerMap = useMemo(
    () => new Map((ctx.populationDetail?.consumidores ?? []).map((c) => [c.id, c])),
    [ctx.populationDetail],
  )

  // Comparative ECharts bar chart: CV F1 macro (train) vs F1 macro (test) vs Accuracy
  const comparisonChartOption = useMemo(() => {
    if (ctx.trainedModels.length === 0) return null
    const names = ctx.trainedModels.map((m) =>
      m.algoritmo === 'dummy'
        ? 'Línea base'
        : m.algoritmo === 'logistic_regression'
          ? 'Logística'
          : m.algoritmo === 'knn'
            ? 'KNN'
            : 'Árbol',
    )
    const hasCv = ctx.trainedModels.some((m) => m.cv_f1_macro_media !== null)

    const series = []
    if (hasCv) {
      series.push({
        name: 'CV F1 macro (entrenamiento)',
        type: 'bar',
        barMaxWidth: 26,
        data: ctx.trainedModels.map((m) =>
          m.cv_f1_macro_media !== null ? Number((m.cv_f1_macro_media * 100).toFixed(1)) : 0,
        ),
        itemStyle: { color: '#1f6f50', borderRadius: [3, 3, 0, 0] },
      })
    }
    series.push({
      name: 'F1 macro (prueba)',
      type: 'bar',
      barMaxWidth: 26,
      data: ctx.trainedModels.map((m) => Number((m.f1_macro * 100).toFixed(1))),
      itemStyle: { color: '#1d4ed8', borderRadius: [3, 3, 0, 0] },
    })
    series.push({
      name: 'Exactitud (prueba)',
      type: 'bar',
      barMaxWidth: 26,
      data: ctx.trainedModels.map((m) => Number((m.accuracy * 100).toFixed(1))),
      itemStyle: { color: '#94a3b8', borderRadius: [3, 3, 0, 0] },
    })

    return {
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${v}%` },
      legend: { top: 0, textStyle: { fontSize: 11, color: '#17181a' } },
      grid: { left: 42, right: 12, top: 34, bottom: 24 },
      xAxis: { type: 'category', data: names, axisLabel: { fontSize: 11, color: '#17181a' } },
      yAxis: {
        type: 'value',
        max: 100,
        axisLabel: { fontSize: 10, formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#e2e7ed' } },
      },
      series,
    }
  }, [ctx.trainedModels])

  if (ctx.trainedModels.length === 0 || !ctx.selectedModel) {
    return (
      <div className="flex flex-1 p-4">
        <EmptyState
          icon={BarChart3}
          title="Aún no hay modelos entrenados para esta configuración"
          description="Entrena uno o más algoritmos en la pestaña Entrenamiento para comparar su rendimiento y matriz de confusión."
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

  const model = ctx.selectedModel
  const maxMatrixVal = Math.max(1, ...model.matriz_confusion.flat())
  const perClassEntries = model.etiquetas.map((cls) => ({
    cls,
    label: formatTargetClass(cls),
    metrics: model.metricas_por_clase?.[cls] ?? null,
  }))

  const cellConsumers = selectedCell
    ? (model.registros_prueba ?? []).filter(
        (r) => r.real === selectedCell.real && r.predicho === selectedCell.predicho,
      )
    : []

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top strip: Model selector pills + CV-based recommendation summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-surface px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Seleccionar algoritmo evaluado">
          {ctx.trainedModels.map((m) => {
            const active = m.modelo_id === model.modelo_id
            const isRec = recommendation.conclusive && recommendation.model?.modelo_id === m.modelo_id
            return (
              <button
                key={m.modelo_id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  ctx.setSelectedModelId(m.modelo_id)
                  setSelectedCell(null)
                }}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-medium transition-colors ${
                  active
                    ? 'border-stage bg-stage text-panel'
                    : 'border-rule bg-panel text-ink hover:bg-tray'
                }`}
              >
                <span>{m.etiqueta_algoritmo}</span>
                <span className={`font-data ${active ? 'text-slate-300' : 'text-ink-muted'}`}>
                  {m.cv_f1_macro_media !== null
                    ? `${(m.cv_f1_macro_media * 100).toFixed(1)}%`
                    : `${(m.f1_macro * 100).toFixed(1)}%`}
                </span>
                {isRec ? (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-data-teal'}`}
                    title="Mejor F1 macro en validación cruzada"
                  />
                ) : null}
              </button>
            )
          })}
        </div>

        <span className="max-w-xl truncate text-ink-muted" title={recommendation.summary}>
          {recommendation.summary}
        </span>
      </div>

      {/* Main 2-column viewport-locked evaluation grid */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
        {/* Left column: Comparative Chart + Metric Ledger + Statistical Findings */}
        <section className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:pr-1">
          {/* Comparative chart */}
          <div className="rounded-lg border border-rule bg-panel p-3.5">
            <div className="flex items-center justify-between text-xs">
              <h2 className="font-semibold text-ink">Comparación de algoritmos</h2>
              <span className="font-data text-ink-muted">
                train={model.tamano_entrenamiento} · prueba={model.tamano_prueba}
              </span>
            </div>
            {comparisonChartOption ? (
              <EChart
                option={comparisonChartOption}
                height={185}
                ariaLabel="Comparación de F1 macro y exactitud entre algoritmos"
              />
            ) : null}
          </div>

          {/* Explicit macro vs weighted vs accuracy metrics strip for selected algorithm */}
          <div className="grid grid-cols-2 divide-y divide-rule rounded-lg border border-rule bg-panel text-xs sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-3">
              <div className="text-ink-muted">CV F1 macro (train)</div>
              <div className="font-data mt-0.5 text-base font-semibold text-data-teal">
                {model.cv_f1_macro_media !== null ? formatPercent(model.cv_f1_macro_media * 100) : '—'}
              </div>
              {model.cv_f1_macro_desviacion !== null ? (
                <div className="font-data text-[11px] text-ink-muted">
                  ±{(model.cv_f1_macro_desviacion * 100).toFixed(1)} pp
                </div>
              ) : null}
            </div>
            <div className="p-3">
              <div className="text-ink-muted">F1 macro (prueba)</div>
              <div className="font-data mt-0.5 text-base font-semibold text-ink">
                {formatPercent(model.f1_macro * 100)}
              </div>
              <div className="text-[11px] text-ink-muted">Promedio sin ponderar</div>
            </div>
            <div className="p-3">
              <div className="text-ink-muted">F1 ponderado</div>
              <div className="font-data mt-0.5 text-base font-semibold text-ink">
                {formatPercent(model.f1_ponderado * 100)}
              </div>
              <div className="font-data text-[11px] text-ink-muted">
                P {formatPercent(model.precision_ponderada * 100)} · R {formatPercent(model.recall_ponderado * 100)}
              </div>
            </div>
            <div className="p-3">
              <div className="text-ink-muted">Exactitud (prueba)</div>
              <div className="font-data mt-0.5 text-base font-semibold text-ink">
                {formatPercent(model.accuracy * 100)}
              </div>
              <div className="font-data text-[11px] text-ink-muted">{model.tiempo_entrenamiento_ms} ms</div>
            </div>
          </div>

          {/* Statistical findings (factual, not generic alert banners) */}
          {findings.length > 0 ? (
            <div className="rounded-lg border border-rule bg-panel p-3.5 text-xs">
              <h3 className="font-semibold text-ink">Hallazgos estadísticos</h3>
              <ul className="mt-2 divide-y divide-rule">
                {findings.map((f) => (
                  <li key={f.id} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        f.tone === 'positive'
                          ? 'bg-data-teal'
                          : f.tone === 'attention'
                            ? 'bg-signal'
                            : 'bg-ink-muted'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{f.title}: </span>
                      <span className="text-ink-muted">{f.detail}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Right column: Interactive Confusion Matrix + Per-Class Breakdown */}
        <section className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:pl-1">
          {/* Interactive Confusion Matrix */}
          <div className="rounded-lg border border-rule bg-panel p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-ink">Matriz de confusión (conjunto de prueba)</h2>
              <span className="text-ink-muted">Clic en una celda para inspeccionar</span>
            </div>

            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full border-collapse text-center">
                <thead>
                  <tr>
                    <th className="p-1.5 text-left text-[11px] font-medium text-ink-muted">
                      Real \ Predicho
                    </th>
                    {model.etiquetas.map((cls) => (
                      <th key={cls} className="p-1.5 text-[11px] font-medium text-ink">
                        {formatTargetClass(cls)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {model.etiquetas.map((realCls, rIdx) => (
                    <tr key={realCls}>
                      <th className="p-1.5 text-left text-[11px] font-medium text-ink">
                        {formatTargetClass(realCls)}
                      </th>
                      {model.etiquetas.map((predCls, cIdx) => {
                        const count = model.matriz_confusion[rIdx]?.[cIdx] ?? 0
                        const isCorrect = rIdx === cIdx
                        const intensity = count / maxMatrixVal
                        const isSelected =
                          selectedCell?.real === realCls && selectedCell?.predicho === predCls
                        const bgColor =
                          count === 0
                            ? 'transparent'
                            : isCorrect
                              ? `rgba(31, 111, 80, ${0.14 + intensity * 0.65})`
                              : `rgba(185, 62, 24, ${0.14 + intensity * 0.62})`
                        const textColor = intensity > 0.55 && count > 0 ? '#ffffff' : '#17181a'

                        return (
                          <td key={predCls} className="p-0.5">
                            <button
                              type="button"
                              disabled={count === 0}
                              onClick={() =>
                                setSelectedCell({ real: realCls, predicho: predCls, count })
                              }
                              style={{ backgroundColor: bgColor, color: textColor }}
                              className={`font-data h-10 w-full min-w-12 rounded border text-xs font-semibold transition-transform ${
                                isSelected
                                  ? 'border-stage ring-2 ring-stage/40'
                                  : 'border-rule/60 hover:border-ink disabled:cursor-default'
                              }`}
                              aria-label={`Real ${formatTargetClass(realCls)}, predicho ${formatTargetClass(predCls)}: ${count} consumidores`}
                            >
                              {count}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-2 flex items-center gap-4 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-data-teal/70" />
                Aciertos (diagonal)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-signal/70" />
                Errores de clasificación
              </span>
            </div>
          </div>

          {/* Per-class performance table */}
          <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-rule bg-panel p-3.5 text-xs">
            <h3 className="font-semibold text-ink">Rendimiento por clase (prueba)</h3>
            <div className="mt-2 overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-rule text-ink-muted">
                    <th className="py-1.5 pr-2 font-medium">Clase</th>
                    <th className="px-2 py-1.5 text-right font-medium">Precisión</th>
                    <th className="px-2 py-1.5 text-right font-medium">Recall</th>
                    <th className="px-2 py-1.5 text-right font-medium">F1</th>
                    <th className="py-1.5 pl-2 text-right font-medium">Soporte</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule/60 font-data">
                  {perClassEntries.map(({ cls, label, metrics }) => (
                    <tr key={cls}>
                      <td className="font-sans py-1.5 pr-2 font-medium text-ink">{label}</td>
                      <td className="px-2 py-1.5 text-right text-ink">
                        {metrics ? formatPercent(metrics.precision * 100) : '—'}
                      </td>
                      <td
                        className={`px-2 py-1.5 text-right ${
                          metrics && metrics.soporte >= 3 && metrics.recall < 0.35
                            ? 'font-semibold text-signal-deep'
                            : 'text-ink'
                        }`}
                      >
                        {metrics ? formatPercent(metrics.recall * 100) : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-right text-ink">
                        {metrics ? formatPercent(metrics.f1 * 100) : '—'}
                      </td>
                      <td className="py-1.5 pl-2 text-right text-ink-muted">
                        {metrics ? metrics.soporte : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* Contextual Cell Inspector Drawer (Real test-set consumers) */}
      <AnimatePresence>
        {selectedCell ? (
          <motion.aside
            key="matrix-cell-inspector"
            initial={{ x: 340, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 340, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            aria-label="Consumidores en la celda seleccionada"
            className="absolute top-0 right-0 bottom-0 z-30 flex w-84 max-w-[92vw] flex-col border-l border-rule bg-panel shadow-xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-ink">
                  Real: {formatTargetClass(selectedCell.real)} → Pred.: {formatTargetClass(selectedCell.predicho)}
                </div>
                <div className="font-data mt-0.5 text-ink-muted">
                  {selectedCell.count} consumidores del conjunto de prueba
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                aria-label="Cerrar inspector de celda"
                className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 text-xs">
              {cellConsumers.length === 0 ? (
                <p className="p-2 text-ink-muted">
                  Reentrena el modelo para cargar el desglose individual de registros de prueba.
                </p>
              ) : (
                <ul className="divide-y divide-rule">
                  {cellConsumers.map((rec) => {
                    const c = consumerMap.get(rec.consumidor_id)
                    return (
                      <li key={rec.consumidor_id} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <div className="font-data font-semibold text-ink">{rec.consumidor_id}</div>
                          {c ? (
                            <div className="truncate text-ink-muted">
                              {c.edad} años · {CATEGORY_LABELS[c.estilo_principal] ?? c.estilo_principal} ·{' '}
                              {formatSoles(c.presupuesto_calzado)}
                            </div>
                          ) : null}
                        </div>
                        <Link
                          to={`/modelos/prediccion?consumidor=${encodeURIComponent(rec.consumidor_id)}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-rule bg-surface px-2 py-1 font-medium text-ink hover:bg-tray"
                        >
                          Predecir
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
