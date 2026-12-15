import { useMemo } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import type { ScenarioComparison } from '@/shared/api'
import { formatPercent, formatSoles } from '@/shared/lib'
import { EChart } from '@/shared/ui'
import { COHORT_META, type DiffCohortCounts } from '../model/diffModel'

interface ExperimentAnalyticsDrawerProps {
  open: boolean
  onClose: () => void
  comparison: ScenarioComparison
  counts: DiffCohortCounts
}

export function ExperimentAnalyticsDrawer({
  open,
  onClose,
  comparison,
  counts,
}: ExperimentAnalyticsDrawerProps) {
  const funnelCompareOption = useMemo(() => {
    const stages = comparison.escenario_a.metricas.embudo.map((e) => e.etapa)
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, type: 'scroll', textStyle: { fontSize: 11, color: '#17181a' } },
      grid: { left: 48, right: 16, top: 36, bottom: 26 },
      xAxis: { type: 'category', data: stages, axisLabel: { fontSize: 11, color: '#57534e' } },
      yAxis: { type: 'value', axisLabel: { fontSize: 11 }, splitLine: { lineStyle: { color: '#e5e0d6' } } },
      series: [
        {
          name: comparison.escenario_a.nombre,
          type: 'bar',
          data: comparison.escenario_a.metricas.embudo.map((e) => e.cantidad),
          itemStyle: { color: '#1d4ed8', borderRadius: [3, 3, 0, 0] },
        },
        {
          name: comparison.escenario_b.nombre,
          type: 'bar',
          data: comparison.escenario_b.metricas.embudo.map((e) => e.cantidad),
          itemStyle: { color: '#b93e18', borderRadius: [3, 3, 0, 0] },
        },
      ],
    }
  }, [comparison])

  const segmentCompareOption = useMemo(() => {
    const segments = comparison.escenario_a.metricas.por_segmento.map((s) => s.segmento)
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, type: 'scroll', textStyle: { fontSize: 11, color: '#17181a' } },
      grid: { left: 48, right: 16, top: 36, bottom: 26 },
      xAxis: { type: 'category', data: segments, axisLabel: { fontSize: 11, color: '#57534e' } },
      yAxis: {
        type: 'value',
        axisLabel: { fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#e5e0d6' } },
      },
      series: [
        {
          name: comparison.escenario_a.nombre,
          type: 'bar',
          data: comparison.escenario_a.metricas.por_segmento.map((s) => s.tasa_conversion),
          itemStyle: { color: '#1f6f50', borderRadius: [3, 3, 0, 0] },
        },
        {
          name: comparison.escenario_b.nombre,
          type: 'bar',
          data: comparison.escenario_b.metricas.por_segmento.map((s) => s.tasa_conversion),
          itemStyle: { color: '#b93e18', borderRadius: [3, 3, 0, 0] },
        },
      ],
    }
  }, [comparison])

  return (
    <AnimatePresence>
      {open ? (
        <motion.section
          key="experiment-analytics-drawer"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 360, damping: 34 }}
          aria-label="Análisis detallado de escenarios"
          className="absolute right-0 bottom-0 left-0 z-30 flex max-h-[58%] flex-col border-t border-rule bg-panel shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
            <div className="flex items-center gap-3 text-xs">
              <h2 className="font-semibold text-ink">Análisis detallado</h2>
              <span className="font-data text-ink-muted">
                n={counts.total} · {counts.cambios} cambios ({((counts.cambios / Math.max(counts.total, 1)) * 100).toFixed(1)}%)
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de análisis"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[1fr_1fr_240px]">
            <div className="rounded-md border border-rule bg-surface p-3">
              <h3 className="text-xs font-semibold text-ink">Embudo comparativo (personas)</h3>
              <EChart option={funnelCompareOption} height={210} ariaLabel="Embudo comparativo" />
            </div>

            <div className="rounded-md border border-rule bg-surface p-3">
              <h3 className="text-xs font-semibold text-ink">Conversión por segmento (%)</h3>
              <EChart option={segmentCompareOption} height={210} ariaLabel="Conversión por segmento" />
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-md border border-rule bg-surface p-3 text-xs">
              <div>
                <h3 className="font-semibold text-ink">Desglose de cambios</h3>
                <dl className="mt-2 space-y-1.5">
                  {(['solo_b', 'solo_a', 'ambos', 'ninguno'] as const).map((k) => (
                    <div key={k} className="flex items-center justify-between">
                      <dt className="inline-flex items-center gap-1.5 text-ink-muted">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: COHORT_META[k].color }}
                          aria-hidden="true"
                        />
                        {COHORT_META[k].shortLabel}
                      </dt>
                      <dd className="font-data font-medium text-ink">
                        {counts[k]} ({((counts[k] / Math.max(counts.total, 1)) * 100).toFixed(1)}%)
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="border-t border-rule pt-2.5">
                <div className="font-semibold text-ink">Costos y conversión</div>
                <dl className="font-data mt-1.5 space-y-1 text-ink-muted">
                  <div className="flex justify-between">
                    <dt>Costos A</dt>
                    <dd className="text-ink">{formatSoles(comparison.escenario_a.metricas.costos_totales)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Costos B</dt>
                    <dd className="text-ink">{formatSoles(comparison.escenario_b.metricas.costos_totales)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Conv. A / B</dt>
                    <dd className="text-ink">
                      {formatPercent(comparison.escenario_a.metricas.tasa_conversion)} /{' '}
                      {formatPercent(comparison.escenario_b.metricas.tasa_conversion)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </motion.section>
      ) : null}
    </AnimatePresence>
  )
}
