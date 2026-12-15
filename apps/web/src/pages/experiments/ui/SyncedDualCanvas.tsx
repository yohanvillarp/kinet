import { useCallback, useEffect, useRef, useState } from 'react'
import {
  COHORT_META,
  matchesDiffFilter,
  type AlignedConsumerDiff,
  type DiffCohortCounts,
  type DiffFilter,
} from '../model/diffModel'

interface SyncedDualCanvasProps {
  nameA: string
  nameB: string
  rows: AlignedConsumerDiff[]
  counts: DiffCohortCounts
  filter: DiffFilter
  selectedConsumerId: string | null
  onSelectConsumer: (id: string | null) => void
  onFilterChange: (next: DiffFilter) => void
}

export function SyncedDualCanvas({
  nameA,
  nameB,
  rows,
  counts,
  filter,
  selectedConsumerId,
  onSelectConsumer,
  onFilterChange,
}: SyncedDualCanvasProps) {
  const wrapARef = useRef<HTMLDivElement | null>(null)
  const wrapBRef = useRef<HTMLDivElement | null>(null)
  const canvasARef = useRef<HTMLCanvasElement | null>(null)
  const canvasBRef = useRef<HTMLCanvasElement | null>(null)
  const hoveredIdxRef = useRef<number>(-1)
  const [hoveredInfo, setHoveredInfo] = useState<string | null>(null)
  const [boxSize, setBoxSize] = useState({ width: 420, height: 320 })

  const drawBoth = useCallback(() => {
    const n = rows.length
    if (n === 0) return
    const { width: w, height: h } = boxSize
    const cols = Math.ceil(Math.sqrt(n * (w / Math.max(h, 1))))
    const rowsCount = Math.ceil(n / Math.max(cols, 1))
    const dpr = window.devicePixelRatio || 1

    const renderOne = (canvas: HTMLCanvasElement | null, side: 'a' | 'b') => {
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const targetW = Math.floor(w * dpr)
      const targetH = Math.floor(h * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#f7f8fa'
      ctx.fillRect(0, 0, w, h)

      const pad = 16
      const cellW = (w - pad * 2) / Math.max(cols, 1)
      const cellH = (h - pad * 2) / Math.max(rowsCount, 1)
      const r = Math.max(2, Math.min(6, Math.min(cellW, cellH) * 0.36))

      for (let i = 0; i < n; i++) {
        const item = rows[i]
        const col = i % cols
        const row = Math.floor(i / cols)
        const cx = pad + cellW * (col + 0.5)
        const cy = pad + cellH * (row + 0.5)
        const bought = side === 'a' ? item.boughtA : item.boughtB
        const visible = matchesDiffFilter(item, filter)
        const isSelected = item.id === selectedConsumerId
        const isHovered = hoveredIdxRef.current === i

        ctx.beginPath()
        ctx.arc(cx, cy, isSelected ? r + 2 : isHovered ? r + 1.5 : r, 0, Math.PI * 2)
        ctx.globalAlpha = !visible ? 0.1 : bought ? 0.94 : 0.28
        ctx.fillStyle = bought ? COHORT_META[item.cohort].color : '#94a3b8'
        ctx.fill()

        if (isSelected || isHovered) {
          ctx.globalAlpha = 1
          ctx.lineWidth = isSelected ? 2 : 1.4
          ctx.strokeStyle = '#17181a'
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
    }

    renderOne(canvasARef.current, 'a')
    renderOne(canvasBRef.current, 'b')
  }, [rows, filter, selectedConsumerId, boxSize])

  useEffect(() => {
    const el = wrapARef.current
    if (!el) return
    const update = (w: number, h: number) => {
      if (w < 100 || h < 100) return
      const nw = Math.floor(w)
      const nh = Math.floor(h)
      setBoxSize((prev) => (prev.width === nw && prev.height === nh ? prev : { width: nw, height: nh }))
    }
    const r = el.getBoundingClientRect()
    update(r.width, r.height)
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) update(rect.width, rect.height)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    drawBoth()
  }, [drawBoth])

  const getIndexFromPointer = (e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const n = rows.length
    if (n === 0) return -1
    const rect = e.currentTarget.getBoundingClientRect()
    const cols = Math.ceil(Math.sqrt(n * (rect.width / Math.max(rect.height, 1))))
    const rowsCount = Math.ceil(n / Math.max(cols, 1))
    const pad = 16
    const cellW = (rect.width - pad * 2) / Math.max(cols, 1)
    const cellH = (rect.height - pad * 2) / Math.max(rowsCount, 1)
    const col = Math.floor((e.clientX - rect.left - pad) / cellW)
    const row = Math.floor((e.clientY - rect.top - pad) / cellH)
    const idx = row >= 0 && col >= 0 && col < cols ? row * cols + col : -1
    return idx >= 0 && idx < n ? idx : -1
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const nextIdx = getIndexFromPointer(e)
    if (hoveredIdxRef.current !== nextIdx) {
      hoveredIdxRef.current = nextIdx
      drawBoth()
      if (nextIdx >= 0) {
        const item = rows[nextIdx]
        const name = item.consumer?.nombre_completo || item.id
        const dni = item.consumer?.dni ? ` · DNI ${item.consumer.dni}` : ''
        setHoveredInfo(`${name}${dni} · ${COHORT_META[item.cohort].shortLabel}`)
      } else {
        setHoveredInfo(null)
      }
    }
  }

  const handlePointerLeave = () => {
    hoveredIdxRef.current = -1
    setHoveredInfo(null)
    drawBoth()
  }

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const idx = getIndexFromPointer(e)
    onSelectConsumer(idx >= 0 ? rows[idx].id : null)
  }

  const filterOptions: Array<{ key: DiffFilter; label: string; count: number; dot?: string }> = [
    { key: 'todos', label: 'Todos', count: counts.total },
    { key: 'cambios', label: 'Solo cambios', count: counts.cambios, dot: '#b93e18' },
    { key: 'solo_b', label: 'Ganados (B)', count: counts.solo_b, dot: COHORT_META.solo_b.color },
    { key: 'solo_a', label: 'Perdidos (A)', count: counts.solo_a, dot: COHORT_META.solo_a.color },
    { key: 'ambos', label: 'Fieles', count: counts.ambos, dot: COHORT_META.ambos.color },
    { key: 'ninguno', label: 'Sin compra', count: counts.ninguno, dot: COHORT_META.ninguno.color },
  ]

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col gap-2.5 bg-paper p-3 pb-16">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2">
        <div className="flex min-h-0 flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="truncate font-semibold text-ink">A · {nameA}</span>
            <span className="font-data shrink-0 text-ink-muted">
              {counts.ambos + counts.solo_a} compradores
            </span>
          </div>
          <div ref={wrapARef} className="min-h-0 flex-1 overflow-hidden rounded-lg border border-rule bg-surface">
            <canvas
              ref={canvasARef}
              style={{ width: boxSize.width, height: boxSize.height }}
              className="block cursor-pointer"
              aria-label={`Lienzo sincronizado escenario A: ${nameA}`}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              onClick={handleClick}
            />
          </div>
        </div>

        <div className="flex min-h-0 flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="truncate font-semibold text-ink">B · {nameB}</span>
            <span className="font-data shrink-0 text-ink-muted">
              {counts.ambos + counts.solo_b} compradores
            </span>
          </div>
          <div ref={wrapBRef} className="min-h-0 flex-1 overflow-hidden rounded-lg border border-rule bg-surface">
            <canvas
              ref={canvasBRef}
              style={{ width: boxSize.width, height: boxSize.height }}
              className="block cursor-pointer"
              aria-label={`Lienzo sincronizado escenario B: ${nameB}`}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              onClick={handleClick}
            />
          </div>
        </div>
      </div>

      {hoveredInfo ? (
        <div className="pointer-events-none absolute top-4 left-1/2 z-10 -translate-x-1/2 rounded-md border border-rule bg-stage/95 px-3 py-1 text-xs text-panel shadow-sm">
          {hoveredInfo}
        </div>
      ) : null}

      {/* Floating bottom cohort filter bar (consistent with UnifiedDiffCanvas) */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex justify-center">
        <div
          role="group"
          aria-label="Filtrar por cambio de decisión"
          className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-rule bg-panel/95 p-1 text-xs shadow-sm backdrop-blur-xs"
        >
          {filterOptions.map((opt) => {
            const active = filter === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onFilterChange(opt.key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors ${
                  active ? 'bg-stage text-panel' : 'text-ink-muted hover:bg-tray hover:text-ink'
                }`}
              >
                {opt.dot ? (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: opt.dot }}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{opt.label}</span>
                <span className={`font-data ${active ? 'text-slate-300' : 'text-ink-muted'}`}>
                  {opt.count}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
