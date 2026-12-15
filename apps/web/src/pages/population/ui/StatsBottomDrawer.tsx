import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Maximize2, Minimize2, X } from 'lucide-react'
import type { Consumer } from '@/shared/api'
import { CATEGORY_LABELS, formatSoles } from '@/shared/lib'
import { EChart } from '@/shared/ui'

interface StatsBottomDrawerProps {
  consumers: Consumer[]
  totalPopulationSize: number
  isSegmentFiltered: boolean
  onClose: () => void
}

export function StatsBottomDrawer({
  consumers,
  totalPopulationSize,
  isSegmentFiltered,
  onClose,
}: StatsBottomDrawerProps) {
  const [expanded, setExpanded] = useState(false)

  const summary = useMemo(() => {
    const n = Math.max(1, consumers.length)
    let sumAge = 0
    let sumInc = 0
    let sumBud = 0
    let sumSens = 0
    for (const c of consumers) {
      sumAge += c.edad
      sumInc += c.ingreso_mensual
      sumBud += c.presupuesto_calzado
      sumSens += c.sensibilidad_precio
    }
    return {
      ageMean: (sumAge / n).toFixed(1),
      incomeMean: sumInc / n,
      budgetMean: sumBud / n,
      sensMean: Math.round((sumSens / n) * 100),
    }
  }, [consumers])

  const ageOption = useMemo(() => {
    const bins = ['18-24', '25-34', '35-44', '45-54', '55+']
    const counts = [0, 0, 0, 0, 0]
    for (const c of consumers) {
      if (c.edad < 25) counts[0] += 1
      else if (c.edad < 35) counts[1] += 1
      else if (c.edad < 45) counts[2] += 1
      else if (c.edad < 55) counts[3] += 1
      else counts[4] += 1
    }
    return {
      grid: { left: 36, right: 12, top: 12, bottom: 24 },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: bins, axisLabel: { fontSize: 11, color: '#4b5563' } },
      yAxis: { type: 'value', axisLabel: { fontSize: 11 }, splitLine: { lineStyle: { color: '#e2e7ed' } } },
      series: [{ type: 'bar', data: counts, itemStyle: { color: '#1e6b52', borderRadius: [3, 3, 0, 0] } }],
    }
  }, [consumers])

  const styleOption = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of consumers) {
      counts.set(c.estilo_principal, (counts.get(c.estilo_principal) ?? 0) + 1)
    }
    const entries = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
    return {
      grid: { left: 96, right: 16, top: 10, bottom: 20 },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'value', axisLabel: { fontSize: 11 }, splitLine: { lineStyle: { color: '#e2e7ed' } } },
      yAxis: {
        type: 'category',
        data: entries.map(([k]) => CATEGORY_LABELS[k] ?? k),
        axisLabel: { fontSize: 11, color: '#17181a' },
      },
      series: [{ type: 'bar', data: entries.map(([, v]) => v), itemStyle: { color: '#b8421b', borderRadius: [0, 3, 3, 0] } }],
    }
  }, [consumers])

  const budgetScatterOption = useMemo(() => {
    const sample = consumers.slice(0, 350).map((c) => [c.ingreso_mensual, c.presupuesto_calzado])
    return {
      grid: { left: 48, right: 14, top: 14, bottom: 28 },
      tooltip: {
        formatter: (p: { value: [number, number] }) =>
          `Ingreso: ${formatSoles(p.value[0])}<br/>Presupuesto: ${formatSoles(p.value[1])}`,
      },
      xAxis: {
        type: 'value',
        name: 'Ingreso',
        nameGap: 16,
        axisLabel: { fontSize: 10, formatter: (v: number) => `${Math.round(v / 1000)}k` },
        splitLine: { lineStyle: { color: '#e2e7ed' } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { fontSize: 10 },
        splitLine: { lineStyle: { color: '#e2e7ed' } },
      },
      series: [{ type: 'scatter', symbolSize: 6, data: sample, itemStyle: { color: '#2457a7', opacity: 0.72 } }],
    }
  }, [consumers])

  const chartHeight = expanded ? 245 : 155

  return (
    <motion.section
      initial={{ y: 320, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 320, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Análisis estadístico de población"
      className={`absolute right-3 bottom-3 left-3 z-30 flex flex-col overflow-hidden rounded-lg border border-rule bg-panel shadow-md ${
        expanded ? 'h-[400px]' : 'h-[268px]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-surface px-4 py-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <h2 className="font-semibold text-ink">Análisis estadístico</h2>
          <span
            className={`rounded border px-2 py-0.5 font-medium ${
              isSegmentFiltered
                ? 'border-signal/40 bg-signal/10 text-signal'
                : 'border-rule bg-panel text-ink-muted'
            }`}
          >
            {isSegmentFiltered
              ? `Segmento seleccionado: ${consumers.length} de ${totalPopulationSize} consumidores`
              : `Población completa: ${consumers.length} consumidores`}
          </span>
          <span className="font-data text-ink-muted">
            Edad {summary.ageMean} años · Ingreso {formatSoles(summary.incomeMean)} · Presupuesto{' '}
            {formatSoles(summary.budgetMean)} · Sensibilidad {summary.sensMean}%
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Reducir panel estadístico' : 'Expandir panel estadístico'}
            className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar análisis estadístico"
            className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-3">
        <div className="rounded border border-rule/80 bg-surface/40 p-2.5">
          <div className="text-xs font-semibold text-ink">Distribución por edad</div>
          <EChart option={ageOption} height={chartHeight} ariaLabel="Distribución por edad" />
        </div>
        <div className="rounded border border-rule/80 bg-surface/40 p-2.5">
          <div className="text-xs font-semibold text-ink">Preferencias de calzado</div>
          <EChart option={styleOption} height={chartHeight} ariaLabel="Preferencias de calzado" />
        </div>
        <div className="rounded border border-rule/80 bg-surface/40 p-2.5">
          <div className="text-xs font-semibold text-ink">Ingresos vs presupuesto (S/)</div>
          <EChart option={budgetScatterOption} height={chartHeight} ariaLabel="Ingresos frente a presupuesto" />
        </div>
      </div>
    </motion.section>
  )
}
