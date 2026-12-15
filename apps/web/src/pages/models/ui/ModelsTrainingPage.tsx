import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Lock,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  ALGORITHM_CATALOG,
  formatTargetClass,
  type MLLabContextValue,
} from '../model/mlLabContext'

export function ModelsTrainingPage() {
  const ctx = useOutletContext<MLLabContextValue>()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [pipelineExpanded, setPipelineExpanded] = useState(false)
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false)

  const datasetStats = useMemo(() => {
    const pop = ctx.populationDetail
    if (!pop) return null

    const counts: Record<string, number> = {}
    if (ctx.study === 'compra_binaria') {
      const outcomes = ctx.scenarioDetail?.resultados ?? []
      for (const o of outcomes) {
        const key = o.compro ? 'compra' : 'no_compra'
        counts[key] = (counts[key] ?? 0) + 1
      }
      const total = outcomes.length
      const testN = Math.round(total * ctx.testSize)
      return {
        total,
        trainN: Math.max(0, total - testN),
        testN,
        predictorsCount: 15,
        classDist: Object.entries(counts)
          .map(([cls, count]) => ({ cls, label: formatTargetClass(cls), count }))
          .sort((a, b) => b.count - a.count),
      }
    }

    for (const c of pop.consumidores) {
      counts[c.estilo_principal] = (counts[c.estilo_principal] ?? 0) + 1
    }
    const total = pop.consumidores.length
    const testN = Math.round(total * ctx.testSize)
    return {
      total,
      trainN: Math.max(0, total - testN),
      testN,
      predictorsCount: 13,
      classDist: Object.entries(counts)
        .map(([cls, count]) => ({ cls, label: formatTargetClass(cls), count }))
        .sort((a, b) => b.count - a.count),
    }
  }, [ctx.populationDetail, ctx.scenarioDetail, ctx.study, ctx.testSize])

  const trainPct = Math.round((1 - ctx.testSize) * 100)
  const testPct = Math.round(ctx.testSize * 100)

  const pipelineStages = [
    {
      step: 'Datos',
      detail: datasetStats ? `${datasetStats.total} registros · ${datasetStats.predictorsCount} variables` : 'Sin datos',
      tech: 'pandas.DataFrame (solo variables pre-decisión)',
    },
    {
      step: 'División',
      detail: `${trainPct}% entrenamiento / ${testPct}% prueba`,
      tech: 'train_test_split(..., stratify=y) / GroupShuffleSplit',
    },
    {
      step: 'Preprocesamiento',
      detail: 'Ajustado solo en entrenamiento',
      tech: 'ColumnTransformer(SimpleImputer, StandardScaler, OneHotEncoder)',
    },
    {
      step: 'Entrenamiento',
      detail: `${ctx.selectedAlgorithms.length} algoritmos${ctx.useCv ? ' + CV' : ''}`,
      tech: 'Pipeline + StratifiedKFold(n_splits≤5) en cross_val_score',
    },
    {
      step: 'Evaluación',
      detail: 'F1 macro, matriz y por clase',
      tech: 'confusion_matrix + precision_recall_fscore_support',
    },
  ]

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Main content area — fits desktop viewport without global scroll */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:overflow-hidden">
        {/* Left column: Research question + Dataset + Proportional Split */}
        <section className="flex min-h-0 flex-col gap-3.5 lg:overflow-y-auto lg:pr-1">
          {/* 1. Research question selector */}
          <div className="rounded-lg border border-rule bg-panel p-3.5">
            <h1 className="text-xs font-semibold text-ink">Pregunta de investigación</h1>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => ctx.setStudy('compra_binaria')}
                className={`rounded-md border p-3 text-left transition-colors ${
                  ctx.study === 'compra_binaria'
                    ? 'border-stage bg-stage text-panel'
                    : 'border-rule bg-surface text-ink hover:bg-tray'
                }`}
              >
                <div className="text-sm font-semibold">¿Compraría el consumidor?</div>
                <div
                  className={`mt-0.5 text-xs ${
                    ctx.study === 'compra_binaria' ? 'text-slate-300' : 'text-ink-muted'
                  }`}
                >
                  Clasificación binaria · Compra o no compra
                </div>
              </button>

              <button
                type="button"
                onClick={() => ctx.setStudy('preferencia_categoria')}
                className={`rounded-md border p-3 text-left transition-colors ${
                  ctx.study === 'preferencia_categoria'
                    ? 'border-stage bg-stage text-panel'
                    : 'border-rule bg-surface text-ink hover:bg-tray'
                }`}
              >
                <div className="text-sm font-semibold">¿Qué categoría de calzado preferiría?</div>
                <div
                  className={`mt-0.5 text-xs ${
                    ctx.study === 'preferencia_categoria' ? 'text-slate-300' : 'text-ink-muted'
                  }`}
                >
                  Clasificación multiclase · Categoría preferida
                </div>
              </button>
            </div>

            {/* Dataset selectors */}
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium text-ink-muted">Población</span>
                <select
                  value={ctx.effectivePopId ?? ''}
                  onChange={(e) => ctx.setPopulationId(e.target.value || null)}
                  className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                >
                  {ctx.populations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} · n={p.tamano}
                    </option>
                  ))}
                </select>
              </label>

              {ctx.study === 'compra_binaria' ? (
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-ink-muted">Escenario simulado</span>
                  <select
                    value={ctx.effectiveScenarioId ?? ''}
                    onChange={(e) => ctx.setScenarioId(e.target.value || null)}
                    className="rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                  >
                    {ctx.scenarios.length === 0 ? (
                      <option value="">Sin escenarios ejecutados</option>
                    ) : null}
                    {ctx.scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="flex flex-col justify-end text-xs text-ink-muted">
                  <div className="rounded border border-rule/70 bg-surface px-2.5 py-1.5">
                    Usa directamente los atributos de la población seleccionada.
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. Interactive proportional train/test split */}
          <div className="rounded-lg border border-rule bg-panel p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink">Partición entrenamiento / prueba</span>
              <span className="font-data text-ink-muted">
                {datasetStats ? `${datasetStats.trainN} / ${datasetStats.testN} registros` : '—'}
              </span>
            </div>

            {/* Proportional visual bar */}
            <div className="mt-2.5 flex h-7 w-full overflow-hidden rounded-md border border-rule">
              <div
                style={{ width: `${trainPct}%` }}
                className="flex items-center justify-center bg-data-teal px-2 font-medium text-panel transition-[width] duration-150"
              >
                <span className="font-data truncate">Entrenamiento {trainPct}%</span>
              </div>
              <div
                style={{ width: `${testPct}%` }}
                className="flex items-center justify-center gap-1 bg-stage px-2 font-medium text-panel transition-[width] duration-150"
              >
                <Lock className="h-3 w-3 shrink-0 text-slate-300" aria-hidden="true" />
                <span className="font-data truncate">Prueba {testPct}%</span>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-3">
              <input
                type="range"
                aria-label="Proporción del conjunto de prueba"
                min={0.15}
                max={0.4}
                step={0.05}
                value={ctx.testSize}
                onChange={(e) => ctx.setTestSize(Number(e.target.value))}
                className="flex-1 accent-signal"
              />
              <span className="font-data text-ink-muted">Semilla #{ctx.seed}</span>
            </div>
          </div>

          {/* 3. Real class distribution preview */}
          <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-rule bg-panel p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink">Distribución de clases en el dataset</span>
              {datasetStats ? (
                <span className="font-data text-ink-muted">
                  n={datasetStats.total} · {datasetStats.predictorsCount} variables
                </span>
              ) : null}
            </div>

            {datasetStats && datasetStats.classDist.length > 0 ? (
              <div className="mt-2.5 flex flex-1 flex-col justify-center gap-2 overflow-y-auto">
                {datasetStats.classDist.slice(0, 8).map((item, idx) => {
                  const pct = Math.round((item.count / Math.max(datasetStats.total, 1)) * 100)
                  return (
                    <div key={item.cls} className="grid grid-cols-[120px_minmax(0,1fr)_64px] items-center gap-2">
                      <span className="truncate font-medium text-ink">{item.label}</span>
                      <div className="h-2.5 w-full overflow-hidden rounded bg-tray">
                        <div
                          className="h-full rounded transition-[width] duration-200"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            backgroundColor: idx === 0 ? '#b93e18' : idx === 1 ? '#1f6f50' : '#475569',
                          }}
                        />
                      </div>
                      <span className="font-data text-right text-ink-muted">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-3 text-ink-muted">
                {ctx.study === 'compra_binaria'
                  ? 'Ejecuta una simulación en Mercado para disponer de etiquetas de compra.'
                  : 'Cargando distribución de clases…'}
              </p>
            )}
          </div>
        </section>

        {/* Right column: Algorithms + Compact collapsible Pipeline + Train CTA */}
        <section className="flex min-h-0 flex-col gap-3.5 lg:overflow-y-auto lg:pl-1">
          {/* 4. Algorithm cards */}
          <div className="rounded-lg border border-rule bg-panel p-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-ink">
                Algoritmos a comparar ({ctx.selectedAlgorithms.length})
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-tray"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Hiperparámetros
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALGORITHM_CATALOG.map((alg) => {
                const checked = ctx.selectedAlgorithms.includes(alg.value)
                return (
                  <button
                    key={alg.value}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => ctx.toggleAlgorithm(alg.value)}
                    className={`flex flex-col items-start rounded-md border p-3 text-left transition-colors ${
                      checked
                        ? 'border-ink bg-surface text-ink'
                        : 'border-rule bg-panel text-ink-muted hover:bg-surface/60'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{alg.label}</span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          checked ? 'border-stage bg-stage text-panel' : 'border-rule bg-panel'
                        }`}
                      >
                        {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{alg.purpose}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 5. Compact collapsible Pipeline graphic */}
          <div className="rounded-lg border border-rule bg-panel p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPipelineExpanded((v) => !v)}
                aria-expanded={pipelineExpanded}
                className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-signal"
              >
                {pipelineExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                <span>Flujo del pipeline</span>
              </button>

              {pipelineExpanded ? (
                <button
                  type="button"
                  onClick={() => setShowTechnicalDetails((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${
                    showTechnicalDetails ? 'bg-stage text-panel' : 'bg-tray text-ink-muted hover:text-ink'
                  }`}
                >
                  <Code2 className="h-3 w-3" aria-hidden="true" />
                  Detalle técnico
                </button>
              ) : (
                <span className="text-ink-muted">
                  Datos → División → Preprocesamiento → Entrenamiento → Evaluación
                </span>
              )}
            </div>

            <AnimatePresence initial={false}>
              {pipelineExpanded ? (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 flex flex-col gap-1.5">
                    {pipelineStages.map((stage, idx) => (
                      <div key={stage.step} className="flex items-center gap-2">
                        <div className="flex w-full items-center justify-between rounded border border-rule bg-surface px-2.5 py-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-data text-ink-muted">{idx + 1}.</span>
                            <span className="font-medium text-ink">{stage.step}</span>
                          </div>
                          <span className="font-data text-right text-ink-muted">
                            {showTechnicalDetails ? stage.tech : stage.detail}
                          </span>
                        </div>
                        {idx < pipelineStages.length - 1 ? (
                          <ArrowRight className="hidden h-3 w-3 shrink-0 text-rule" aria-hidden="true" />
                        ) : null}
                      </div>
                    ))}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* 6. Always-accessible Train CTA */}
          <div className="mt-auto flex flex-col gap-2 rounded-lg border border-rule bg-surface p-3.5">
            {ctx.trainError ? (
              <p role="alert" className="rounded border border-signal/40 bg-signal/10 px-2.5 py-1.5 text-xs text-signal-deep">
                {ctx.trainError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="font-data">
                CV {ctx.useCv ? 'activada (entrenamiento)' : 'desactivada'} · k={ctx.knnK} · prof={ctx.treeDepth} · C={ctx.logisticC}
              </span>
              <button
                type="button"
                disabled={!ctx.canTrain}
                onClick={ctx.runTraining}
                className="inline-flex items-center gap-2 rounded bg-signal px-4 py-2 text-xs font-medium text-panel transition-colors hover:bg-signal-deep disabled:cursor-not-allowed disabled:opacity-50"
              >
                <BrainCircuit className="h-4 w-4" aria-hidden="true" />
                {ctx.isTraining ? 'Entrenando en Scikit-learn…' : 'Entrenar modelos'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Animated Hyperparameters Drawer */}
      <AnimatePresence>
        {drawerOpen ? (
          <motion.aside
            key="ml-hyperparams-drawer"
            initial={{ x: 320, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 320, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            aria-label="Configuración avanzada e hiperparámetros"
            className="absolute top-0 right-0 bottom-0 z-30 flex w-80 max-w-[92vw] flex-col border-l border-rule bg-panel shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-rule px-4 py-3">
              <h2 className="text-sm font-semibold text-ink">Hiperparámetros</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar panel de hiperparámetros"
                className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-ink">Semilla reproducible</span>
                <input
                  type="number"
                  min={0}
                  value={ctx.seed}
                  onChange={(e) => ctx.setSeed(Number(e.target.value) || 0)}
                  className="font-data rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                />
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded border border-rule bg-surface p-2.5">
                <input
                  type="checkbox"
                  checked={ctx.useCv}
                  onChange={(e) => ctx.setUseCv(e.target.checked)}
                  className="mt-0.5 accent-signal"
                />
                <div>
                  <div className="font-medium text-ink">Validación cruzada estratificada</div>
                  <div className="text-ink-muted">
                    Ejecuta hasta 5 pliegues solo sobre entrenamiento para comparar algoritmos sin sesgar la prueba.
                  </div>
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">Vecinos KNN (k)</span>
                  <span className="font-data text-ink-muted">{ctx.knnK}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={25}
                  step={2}
                  value={ctx.knnK}
                  onChange={(e) => ctx.setKnnK(Number(e.target.value))}
                  className="accent-signal"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">Profundidad máxima del árbol</span>
                  <span className="font-data text-ink-muted">{ctx.treeDepth}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  step={1}
                  value={ctx.treeDepth}
                  onChange={(e) => ctx.setTreeDepth(Number(e.target.value))}
                  className="accent-signal"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">Regularización logística (C)</span>
                  <span className="font-data text-ink-muted">{ctx.logisticC.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={5}
                  step={0.1}
                  value={ctx.logisticC}
                  onChange={(e) => ctx.setLogisticC(Number(e.target.value))}
                  className="accent-signal"
                />
              </label>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
