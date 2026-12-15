import { useMemo } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Filter, X } from 'lucide-react'
import type { DataDictionaryEntry } from '@/shared/api'
import { EChart } from '@/shared/ui'
import {
  READABLE_COLUMNS,
  TEMPORAL_ORIGIN_LABELS,
  buildCategoryFrequencies,
  buildNumericHistogram,
  formatCellDisplay,
  isNumericColumn,
  type StructuredFilter,
} from '../model/dataFormatting'

interface VariableInspectorDrawerProps {
  column: string | null
  dictionaryEntry: DataDictionaryEntry | null
  statEntry: Record<string, unknown> | null
  missingCount: number
  rows: Array<Record<string, unknown>>
  activeFilters: StructuredFilter[]
  onToggleFilter: (filter: StructuredFilter) => void
  onClose: () => void
}

export function VariableInspectorDrawer({
  column,
  dictionaryEntry,
  statEntry,
  missingCount,
  rows,
  activeFilters,
  onToggleFilter,
  onClose,
}: VariableInspectorDrawerProps) {
  const numeric = column ? isNumericColumn(column, dictionaryEntry?.tipo_dato) : false

  const histogram = useMemo(
    () => (column && numeric ? buildNumericHistogram(rows, column, 8) : []),
    [column, numeric, rows],
  )

  const frequencies = useMemo(
    () => (column && !numeric ? buildCategoryFrequencies(rows, column, 10) : []),
    [column, numeric, rows],
  )

  const chartOption = useMemo(() => {
    if (!column) return null
    if (numeric && histogram.length > 0) {
      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: 36, right: 12, top: 12, bottom: 38 },
        xAxis: {
          type: 'category',
          data: histogram.map((b) => b.label),
          axisLabel: { fontSize: 10, rotate: 28, color: '#4b5563' },
        },
        yAxis: {
          type: 'value',
          axisLabel: { fontSize: 10, color: '#4b5563' },
          splitLine: { lineStyle: { color: '#e2e7ed' } },
        },
        series: [
          {
            name: 'Registros',
            type: 'bar',
            barMaxWidth: 26,
            data: histogram.map((b) => ({
              value: b.count,
              itemStyle: { color: '#1f6f50', borderRadius: [3, 3, 0, 0] },
            })),
          },
        ],
      }
    }
    if (!numeric && frequencies.length > 0) {
      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: 96, right: 18, top: 8, bottom: 20 },
        xAxis: {
          type: 'value',
          axisLabel: { fontSize: 10, color: '#4b5563' },
          splitLine: { lineStyle: { color: '#e2e7ed' } },
        },
        yAxis: {
          type: 'category',
          inverse: true,
          data: frequencies.slice(0, 7).map((f) => f.label),
          axisLabel: { fontSize: 10, color: '#17181a', width: 88, overflow: 'truncate' },
        },
        series: [
          {
            name: 'Registros',
            type: 'bar',
            barMaxWidth: 16,
            data: frequencies.slice(0, 7).map((f, idx) => ({
              value: f.count,
              itemStyle: {
                color: idx === 0 ? '#b93e18' : '#475569',
                borderRadius: [0, 3, 3, 0],
              },
            })),
          },
        ],
      }
    }
    return null
  }, [column, numeric, histogram, frequencies])

  const readableName = column ? (READABLE_COLUMNS[column] ?? column) : ''

  return (
    <AnimatePresence>
      {column && dictionaryEntry ? (
        <motion.aside
          key="variable-inspector-drawer"
          initial={{ x: 360, opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 360, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          aria-label={`Inspector de variable ${readableName}`}
          className="absolute top-0 right-0 bottom-0 z-30 flex w-90 max-w-[92vw] flex-col border-l border-rule bg-panel shadow-xl"
        >
          <div className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-ink">{readableName}</h2>
              <div className="font-data text-xs text-ink-muted">{dictionaryEntry.columna}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar inspector de variable"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs">
            {/* Definition & Metadata */}
            <div>
              <p className="leading-relaxed text-ink">{dictionaryEntry.significado}</p>
              <dl className="mt-3 grid grid-cols-2 gap-y-1.5 border-t border-rule pt-2.5">
                <dt className="text-ink-muted">Tipo de dato</dt>
                <dd className="text-right font-medium text-ink">{dictionaryEntry.tipo_dato}</dd>
                <dt className="text-ink-muted">Unidad</dt>
                <dd className="font-data text-right font-medium text-ink">{dictionaryEntry.unidad}</dd>
                <dt className="text-ink-muted">Disponibilidad</dt>
                <dd className="text-right font-medium text-data-teal">
                  {TEMPORAL_ORIGIN_LABELS[dictionaryEntry.origen] ?? dictionaryEntry.origen}
                </dd>
                <dt className="text-ink-muted">Valores faltantes</dt>
                <dd className="font-data text-right font-medium text-ink">{missingCount}</dd>
              </dl>
            </div>

            {/* Graphic Distribution */}
            {chartOption ? (
              <div className="border-t border-rule pt-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold text-ink">Distribución</span>
                  <span className="font-data text-ink-muted">n={rows.length}</span>
                </div>
                <EChart option={chartOption} height={170} ariaLabel={`Distribución de ${readableName}`} />
              </div>
            ) : null}

            {/* Descriptive statistics (numeric) */}
            {numeric && statEntry && statEntry.tipo === 'numérico' ? (
              <div className="rounded-md border border-rule bg-surface p-3">
                <div className="font-semibold text-ink">Estadísticas descriptivas</div>
                <dl className="mt-2 grid grid-cols-2 gap-y-1.5 tabular-nums">
                  <dt className="text-ink-muted">Media</dt>
                  <dd className="text-right font-medium text-ink">
                    {formatCellDisplay(column, Number(statEntry.media))}
                  </dd>
                  <dt className="text-ink-muted">Mediana</dt>
                  <dd className="text-right font-medium text-ink">
                    {formatCellDisplay(column, Number(statEntry.mediana))}
                  </dd>
                  <dt className="text-ink-muted">Desviación estándar</dt>
                  <dd className="text-right font-medium text-ink">
                    {Number(statEntry.desviacion).toFixed(2)}
                  </dd>
                  <dt className="text-ink-muted">Mínimo – Máximo</dt>
                  <dd className="text-right font-medium text-ink">
                    {formatCellDisplay(column, Number(statEntry.minimo))} –{' '}
                    {formatCellDisplay(column, Number(statEntry.maximo))}
                  </dd>
                </dl>
              </div>
            ) : null}

            {/* Interactive filter by interval (numeric) or category (categorical) */}
            {numeric && histogram.length > 1 ? (
              <div className="border-t border-rule pt-3">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-ink">
                  <Filter className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  <span>Filtrar por intervalo</span>
                </div>
                <div className="flex flex-col gap-1">
                  {histogram.map((bin) => {
                    const filterId = `range:${column}:${bin.min.toFixed(3)}:${bin.max.toFixed(3)}`
                    const active = activeFilters.some((f) => f.id === filterId)
                    return (
                      <button
                        key={filterId}
                        type="button"
                        disabled={bin.count === 0}
                        onClick={() =>
                          onToggleFilter({
                            id: filterId,
                            column,
                            kind: 'range',
                            min: bin.min,
                            max: bin.max,
                            label: `${readableName}: ${bin.label}`,
                          })
                        }
                        className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-stage bg-stage text-panel'
                            : 'border-rule bg-surface text-ink hover:bg-tray disabled:opacity-40'
                        }`}
                      >
                        <span className="tabular-nums">{bin.label}</span>
                        <span className={`font-data ${active ? 'text-slate-300' : 'text-ink-muted'}`}>
                          {bin.count}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {!numeric && frequencies.length > 0 ? (
              <div className="border-t border-rule pt-3">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-ink">
                  <Filter className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  <span>Frecuencias (clic para filtrar)</span>
                </div>
                <div className="flex flex-col gap-1">
                  {frequencies.map((freq) => {
                    const filterId = `cat:${column}:${freq.rawValue}`
                    const active = activeFilters.some((f) => f.id === filterId)
                    return (
                      <button
                        key={filterId}
                        type="button"
                        onClick={() =>
                          onToggleFilter({
                            id: filterId,
                            column,
                            kind: 'category',
                            value: freq.rawValue,
                            label: `${readableName}: ${freq.label}`,
                          })
                        }
                        className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-stage bg-stage text-panel'
                            : 'border-rule bg-surface text-ink hover:bg-tray'
                        }`}
                      >
                        <span className="truncate">{freq.label}</span>
                        <span className={`font-data shrink-0 ${active ? 'text-slate-300' : 'text-ink-muted'}`}>
                          {freq.count} ({freq.pct.toFixed(1)}%)
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}
