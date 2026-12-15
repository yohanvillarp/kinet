import { useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ArrowUpDown, BarChart2 } from 'lucide-react'
import type { DataDictionaryEntry } from '@/shared/api'
import {
  READABLE_COLUMNS,
  formatCellDisplay,
  isCodeColumn,
  isNumericColumn,
} from '../model/dataFormatting'

interface DataTableVirtualizedProps {
  rows: Array<Record<string, unknown>>
  visibleColumns: string[]
  dictionary: DataDictionaryEntry[]
  inspectedColumn: string | null
  onInspectColumn: (col: string) => void
}

function getDefaultColWidth(col: string, idx: number, numeric: boolean): number {
  if (col === 'nombre_completo') return 210
  if (col === 'ocupacion' || col === 'nombre') return 180
  if (idx === 0) return 118
  return numeric ? 126 : 142
}

export function DataTableVirtualized({
  rows,
  visibleColumns,
  dictionary,
  inspectedColumn,
  onInspectColumn,
}: DataTableVirtualizedProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [sortCol, setSortCol] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [colWidths, setColWidths] = useState<Record<string, number>>({})
  const [resizingCol, setResizingCol] = useState<string | null>(null)
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null)

  const dictMap = useMemo(
    () => new Map(dictionary.map((d) => [d.columna, d])),
    [dictionary],
  )

  const sortedRows = useMemo(() => {
    if (!sortCol) return rows
    return [...rows].sort((a, b) => {
      const av = a[sortCol]
      const bv = b[sortCol]
      if (av === bv) return 0
      if (av === null || av === undefined) return 1
      if (bv === null || bv === undefined) return -1
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), 'es')
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [rows, sortCol, sortDir])

  const rowVirtualizer = useVirtualizer({
    count: sortedRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 34,
    overscan: 14,
  })

  const columnMeta = useMemo(() => {
    return visibleColumns.map((col, idx) => {
      const dict = dictMap.get(col)
      const numeric = isNumericColumn(col, dict?.tipo_dato)
      const code = isCodeColumn(col)
      const width = colWidths[col] ?? getDefaultColWidth(col, idx, numeric)
      return {
        col,
        label: READABLE_COLUMNS[col] ?? col,
        numeric,
        code,
        isPinned: idx === 0,
        width,
      }
    })
  }, [visibleColumns, dictMap, colWidths])

  const totalWidth = useMemo(
    () => Math.max(600, columnMeta.reduce((sum, c) => sum + c.width, 0)),
    [columnMeta],
  )

  const handleToggleSort = (col: string) => {
    if (sortCol === col) {
      if (sortDir === 'asc') setSortDir('desc')
      else setSortCol(null)
    } else {
      setSortCol(col)
      setSortDir('asc')
    }
  }

  const startResize = (col: string, startWidth: number, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    setResizingCol(col)

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(88, Math.min(420, Math.round(startWidth + (ev.clientX - startX))))
      setColWidths((prev) => ({ ...prev, [col]: nextW }))
    }
    const onUp = () => {
      setResizingCol(null)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const virtualItems = rowVirtualizer.getVirtualItems()
  const paddingTop = virtualItems.length > 0 ? virtualItems[0].start : 0
  const paddingBottom =
    virtualItems.length > 0
      ? rowVirtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end
      : 0

  return (
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 overflow-auto rounded-lg border border-rule bg-panel"
    >
      <table
        style={{ width: totalWidth }}
        className="w-full table-fixed border-separate border-spacing-0 text-left text-xs"
      >
        <thead className="sticky top-0 z-20 bg-tray">
          <tr>
            {columnMeta.map((meta) => {
              const isInspected = inspectedColumn === meta.col
              const sorted = sortCol === meta.col ? sortDir : false

              return (
                <th
                  key={meta.col}
                  style={{ width: meta.width }}
                  className={`relative select-none border-b border-rule bg-tray px-2.5 py-2 font-medium text-ink ${
                    meta.isPinned
                      ? 'sticky left-0 z-30 border-r border-rule shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]'
                      : ''
                  } ${isInspected ? 'border-b-2 border-b-signal bg-surface' : ''}`}
                >
                  <div
                    className={`flex items-center gap-1 ${
                      meta.numeric ? 'flex-row-reverse justify-between' : 'justify-between'
                    }`}
                  >
                    {/* Sort action (separated from inspect) */}
                    <button
                      type="button"
                      onClick={() => handleToggleSort(meta.col)}
                      title={`Ordenar por ${meta.label}`}
                      className={`inline-flex min-w-0 items-center gap-1 truncate rounded px-1 py-0.5 transition-colors hover:bg-rule/60 ${
                        sorted ? 'font-semibold text-ink' : 'text-ink'
                      }`}
                    >
                      <span className="truncate">{meta.label}</span>
                      {sorted === 'asc' ? (
                        <ArrowUp className="h-3 w-3 shrink-0 text-signal" aria-hidden="true" />
                      ) : sorted === 'desc' ? (
                        <ArrowDown className="h-3 w-3 shrink-0 text-signal" aria-hidden="true" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 shrink-0 opacity-40" aria-hidden="true" />
                      )}
                    </button>

                    {/* Dedicated Inspect action */}
                    <button
                      type="button"
                      onClick={() => onInspectColumn(meta.col)}
                      aria-label={`Inspeccionar variable ${meta.label}`}
                      title="Inspeccionar distribución y estadísticas"
                      className={`shrink-0 rounded p-1 transition-colors ${
                        isInspected
                          ? 'bg-signal text-panel'
                          : 'text-ink-muted hover:bg-rule/60 hover:text-ink'
                      }`}
                    >
                      <BarChart2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Draggable column resize handle */}
                  <div
                    onPointerDown={(e) => startResize(meta.col, meta.width, e)}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Redimensionar columna ${meta.label}`}
                    className={`absolute top-1 right-0 bottom-1 w-1.5 cursor-col-resize rounded-full transition-colors hover:bg-signal/60 ${
                      resizingCol === meta.col ? 'bg-signal' : 'bg-transparent'
                    }`}
                  />
                </th>
              )
            })}
          </tr>
        </thead>

        <tbody>
          {paddingTop > 0 ? (
            <tr aria-hidden="true">
              <td colSpan={columnMeta.length} style={{ height: `${paddingTop}px`, padding: 0 }} />
            </tr>
          ) : null}

          {virtualItems.map((vRow) => {
            const row = sortedRows[vRow.index]
            const isSelected = selectedRowIdx === vRow.index
            return (
              <tr
                key={vRow.index}
                onClick={() => setSelectedRowIdx((prev) => (prev === vRow.index ? null : vRow.index))}
                className={`cursor-pointer transition-colors ${
                  isSelected ? 'bg-signal/10' : 'bg-panel hover:bg-surface'
                }`}
                style={{ height: `${vRow.size}px` }}
              >
                {columnMeta.map((meta) => {
                  const isInspected = inspectedColumn === meta.col
                  return (
                    <td
                      key={meta.col}
                      style={{ width: meta.width }}
                      className={`truncate border-b border-rule/60 px-3 py-1.5 text-ink ${
                        meta.numeric
                          ? 'text-right tabular-nums'
                          : meta.code
                            ? 'font-data text-left'
                            : 'font-sans text-left'
                      } ${
                        meta.isPinned
                          ? `sticky left-0 z-10 border-r border-rule font-medium shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)] ${
                              isSelected ? 'bg-[#f8ece7]' : 'bg-panel'
                            }`
                          : ''
                      } ${isInspected && !isSelected ? 'bg-surface/70' : ''}`}
                    >
                      {formatCellDisplay(meta.col, row[meta.col])}
                    </td>
                  )
                })}
              </tr>
            )
          })}

          {paddingBottom > 0 ? (
            <tr aria-hidden="true">
              <td colSpan={columnMeta.length} style={{ height: `${paddingBottom}px`, padding: 0 }} />
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  )
}
