import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { forceCollide, forceSimulation, forceX, forceY, type Simulation, type SimulationNodeDatum } from 'd3-force'
import { quadtree, type Quadtree } from 'd3-quadtree'
import {
  COHORT_META,
  matchesDiffFilter,
  type AlignedConsumerDiff,
  type DiffCohort,
  type DiffCohortCounts,
  type DiffFilter,
} from '../model/diffModel'

interface DiffNode extends SimulationNodeDatum {
  id: string
  nombre: string
  dni: string
  cohort: DiffCohort
  boughtA: boolean
  boughtB: boolean
  radius: number
}

interface CohortAnchor {
  cohort: DiffCohort
  cx: number
  cy: number
  count: number
}

interface UnifiedDiffCanvasProps {
  rows: AlignedConsumerDiff[]
  counts: DiffCohortCounts
  filter: DiffFilter
  selectedConsumerId: string | null
  onSelectConsumer: (id: string | null) => void
  onFilterChange: (next: DiffFilter) => void
}

const COHORT_ORDER: DiffCohort[] = ['solo_b', 'solo_a', 'ambos', 'ninguno']

function computeAnchors(
  width: number,
  height: number,
  activeCohorts: DiffCohort[],
  counts: DiffCohortCounts,
): CohortAnchor[] {
  const padX = Math.max(48, width * 0.08)
  const padTop = 58
  const padBottom = 68
  const usableW = Math.max(200, width - padX * 2)
  const usableH = Math.max(180, height - padTop - padBottom)
  const n = activeCohorts.length

  if (n === 0) return []
  if (n === 1) {
    const c = activeCohorts[0]
    return [{ cohort: c, cx: width / 2, cy: padTop + usableH * 0.5, count: counts[c] }]
  }
  if (n === 2) {
    return activeCohorts.map((c, idx) => ({
      cohort: c,
      cx: padX + usableW * (idx === 0 ? 0.28 : 0.72),
      cy: padTop + usableH * 0.5,
      count: counts[c],
    }))
  }
  // 3 or 4 cohorts: balanced 2x2 or 4-column depending on aspect ratio
  if (width >= 960 && n === 4) {
    // Place behavioral changes prominently on the left/center-left, stable cohorts on the right
    return activeCohorts.map((c, idx) => ({
      cohort: c,
      cx: padX + (usableW / 4) * (idx + 0.5),
      cy: padTop + usableH * 0.52,
      count: counts[c],
    }))
  }
  const cols = 2
  const rowsCount = Math.ceil(n / cols)
  return activeCohorts.map((c, idx) => {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    return {
      cohort: c,
      cx: padX + (usableW / cols) * (col + 0.5),
      cy: padTop + (usableH / rowsCount) * (row + 0.52),
      count: counts[c],
    }
  })
}

export function UnifiedDiffCanvas({
  rows,
  counts,
  filter,
  selectedConsumerId,
  onSelectConsumer,
  onFilterChange,
}: UnifiedDiffCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const tipLine1Ref = useRef<HTMLDivElement | null>(null)
  const tipLine2Ref = useRef<HTMLDivElement | null>(null)

  const simRef = useRef<Simulation<DiffNode, undefined> | null>(null)
  const nodesRef = useRef<DiffNode[]>([])
  const anchorsRef = useRef<CohortAnchor[]>([])
  const quadtreeRef = useRef<Quadtree<DiffNode> | null>(null)
  const rafRef = useRef<number>(0)
  const sizeRef = useRef({ width: 960, height: 500 })
  const prevSizeKeyRef = useRef('')
  const selectedIdRef = useRef<string | null>(selectedConsumerId)
  const hoveredIdRef = useRef<string | null>(null)

  const [size, setSize] = useState({ width: 960, height: 500 })

  const visibleRows = useMemo(
    () => rows.filter((row) => matchesDiffFilter(row, filter)),
    [rows, filter],
  )

  const activeCohorts = useMemo(() => {
    if (filter === 'cambios') return (['solo_b', 'solo_a'] as DiffCohort[]).filter((c) => counts[c] > 0)
    if (filter !== 'todos') return counts[filter] > 0 ? [filter] : []
    return COHORT_ORDER.filter((c) => counts[c] > 0)
  }, [filter, counts])

  const rebuildQuadtree = useCallback(() => {
    quadtreeRef.current = quadtree<DiffNode>()
      .x((d) => d.x ?? 0)
      .y((d) => d.y ?? 0)
      .addAll(nodesRef.current)
  }, [])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height } = sizeRef.current
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    // Light archival laboratory canvas surface
    ctx.fillStyle = '#f7f8fa'
    ctx.fillRect(0, 0, width, height)

    // Subtle millimeter dot grid
    const gridStep = 34
    ctx.fillStyle = 'rgba(100, 116, 139, 0.2)'
    for (let gx = 20; gx < width; gx += gridStep) {
      for (let gy = 20; gy < height; gy += gridStep) {
        ctx.fillRect(gx, gy, 1.15, 1.15)
      }
    }

    const nodes = nodesRef.current
    const anchors = anchorsRef.current
    const selId = selectedIdRef.current
    const hovId = hoveredIdRef.current

    // Soft halo behind each cohort cluster for visual structure
    for (const anchor of anchors) {
      const meta = COHORT_META[anchor.cohort]
      const haloR = Math.max(42, Math.min(130, Math.sqrt(anchor.count) * 12))
      ctx.beginPath()
      ctx.arc(anchor.cx, anchor.cy, haloR, 0, Math.PI * 2)
      ctx.fillStyle = meta.color
      ctx.globalAlpha = 0.055
      ctx.fill()
      ctx.globalAlpha = 0.22
      ctx.lineWidth = 1
      ctx.strokeStyle = meta.color
      ctx.setLineDash([4, 4])
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.globalAlpha = 1

    // Draw individual consumer nodes
    for (const node of nodes) {
      const x = Math.max(12, Math.min(width - 12, node.x ?? width / 2))
      const y = Math.max(36, Math.min(height - 56, node.y ?? height / 2))
      const isSelected = node.id === selId
      const isHovered = node.id === hovId
      const meta = COHORT_META[node.cohort]

      if (isSelected || isHovered) {
        ctx.beginPath()
        ctx.arc(x, y, node.radius + (isSelected ? 4.5 : 3), 0, Math.PI * 2)
        ctx.fillStyle = meta.color
        ctx.globalAlpha = 0.2
        ctx.fill()
      }

      ctx.beginPath()
      ctx.arc(x, y, isSelected ? node.radius + 1.5 : node.radius, 0, Math.PI * 2)
      ctx.globalAlpha = node.cohort === 'ninguno' ? 0.65 : 0.94
      ctx.fillStyle = meta.color
      ctx.fill()

      if (isSelected || isHovered) {
        ctx.globalAlpha = 1
        ctx.lineWidth = isSelected ? 2 : 1.4
        ctx.strokeStyle = '#17181a'
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1

    // Crisp clamped cohort labels positioned above each cluster
    ctx.font = '600 12px "IBM Plex Sans", sans-serif'
    ctx.textAlign = 'center'
    for (const anchor of anchors) {
      let minY = anchor.cy - 44
      for (const node of nodes) {
        if (node.cohort === anchor.cohort && node.y !== undefined && node.y - node.radius - 20 < minY) {
          minY = node.y - node.radius - 20
        }
      }

      const meta = COHORT_META[anchor.cohort]
      const label = `${meta.shortLabel} · ${anchor.count}`
      const tw = ctx.measureText(label).width
      const pillW = tw + 24
      const pillH = 24

      const sx = Math.max(pillW / 2 + 12, Math.min(width - pillW / 2 - 12, anchor.cx))
      const sy = Math.max(22, Math.min(height - 78, minY))

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.roundRect(sx - pillW / 2, sy - pillH / 2, pillW, pillH, 5)
      ctx.fill()
      ctx.strokeStyle = '#cfd7e0'
      ctx.lineWidth = 1
      ctx.stroke()

      ctx.fillStyle = meta.color
      ctx.beginPath()
      ctx.arc(sx - pillW / 2 + 10, sy, 3.5, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#17181a'
      ctx.fillText(label, sx + 5, sy + 4)
    }
  }, [])

  const scheduleDraw = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      draw()
    })
  }, [draw])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = (w: number, h: number) => {
      if (w < 120 || h < 120) return
      const nextW = Math.floor(w)
      const nextH = Math.floor(h)
      if (sizeRef.current.width !== nextW || sizeRef.current.height !== nextH) {
        sizeRef.current = { width: nextW, height: nextH }
        setSize({ width: nextW, height: nextH })
      }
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
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const targetW = Math.floor(size.width * dpr)
    const targetH = Math.floor(size.height * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }
    draw()
  }, [size, draw])

  useEffect(() => {
    selectedIdRef.current = selectedConsumerId
    scheduleDraw()
  }, [selectedConsumerId, scheduleDraw])

  // D3-force layout reacting to behavioral changes, filter, and viewport size
  useEffect(() => {
    const { width, height } = size
    sizeRef.current = { width, height }

    const anchors = computeAnchors(width, height, activeCohorts, counts)
    anchorsRef.current = anchors
    const anchorMap = new Map(anchors.map((a) => [a.cohort, a]))

    if (visibleRows.length === 0) {
      nodesRef.current = []
      quadtreeRef.current = null
      simRef.current?.stop()
      draw()
      return
    }

    const prevMap = new Map(nodesRef.current.map((n) => [n.id, n]))
    const sizeKey = `${width}x${height}`
    const isResize = prevSizeKeyRef.current !== '' && prevSizeKeyRef.current !== sizeKey
    prevSizeKeyRef.current = sizeKey

    const n = visibleRows.length
    const baseRadius = n <= 40 ? 7.2 : n <= 120 ? 5.6 : n <= 400 ? 4.4 : n <= 1200 ? 3.1 : 2.2

    const nextNodes: DiffNode[] = visibleRows.map((row, idx) => {
      const prev = prevMap.get(row.id)
      const anchor = anchorMap.get(row.cohort) ?? { cx: width / 2, cy: height / 2 }
      const angle = idx * 2.39996
      const spread = Math.sqrt((idx % 40) + 1) * (baseRadius * 1.5)
      return {
        id: row.id,
        nombre: row.consumer?.nombre_completo || row.id,
        dni: row.consumer?.dni || '',
        cohort: row.cohort,
        boughtA: row.boughtA,
        boughtB: row.boughtB,
        radius: baseRadius,
        x: !isResize && prev?.x !== undefined ? prev.x : anchor.cx + Math.cos(angle) * spread,
        y: !isResize && prev?.y !== undefined ? prev.y : anchor.cy + Math.sin(angle) * spread,
        vx: !isResize && prev?.vx !== undefined ? prev.vx : 0,
        vy: !isResize && prev?.vy !== undefined ? prev.vy : 0,
      }
    })
    nodesRef.current = nextNodes

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!simRef.current) simRef.current = forceSimulation<DiffNode>()
    const sim = simRef.current
    sim.nodes(nextNodes)
    sim
      .force('x', forceX<DiffNode>((d) => anchorMap.get(d.cohort)?.cx ?? width / 2).strength(0.2))
      .force('y', forceY<DiffNode>((d) => anchorMap.get(d.cohort)?.cy ?? height / 2).strength(0.2))
      .force(
        'collide',
        forceCollide<DiffNode>((d) => d.radius + (n > 800 ? 0.8 : 2.1))
          .strength(0.95)
          .iterations(3),
      )
      .velocityDecay(0.36)
      .alphaDecay(0.032)

    if (prefersReduced || isResize || prevMap.size === 0 || n > 1800) {
      sim.stop()
      for (let i = 0; i < 75; i++) sim.tick()
      rebuildQuadtree()
      draw()
      return
    }

    let ticks = 0
    sim.on('tick', () => {
      ticks += 1
      if (ticks % 5 === 0) rebuildQuadtree()
      scheduleDraw()
    })
    sim.on('end', () => {
      rebuildQuadtree()
      scheduleDraw()
    })
    sim.alpha(0.75).restart()

    return () => {
      sim.on('tick', null)
      sim.on('end', null)
    }
  }, [visibleRows, activeCohorts, counts, size, draw, scheduleDraw, rebuildQuadtree])

  useEffect(() => {
    return () => {
      simRef.current?.stop()
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const tip = tooltipRef.current
      if (!quadtreeRef.current) return
      const rect = e.currentTarget.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const hit = quadtreeRef.current.find(mx, my, 16)
      const nextHov = hit ? hit.id : null
      if (hoveredIdRef.current !== nextHov) {
        hoveredIdRef.current = nextHov
        scheduleDraw()
      }
      if (!tip || !tipLine1Ref.current || !tipLine2Ref.current) return
      if (!hit) {
        tip.style.opacity = '0'
        return
      }
      tipLine1Ref.current.textContent = `${hit.nombre}${hit.dni ? ` · DNI ${hit.dni}` : ''}`
      tipLine2Ref.current.textContent = `A: ${hit.boughtA ? 'Compró' : 'No compró'} → B: ${hit.boughtB ? 'Compró' : 'No compró'}`
      const left = Math.min(rect.width - 250, Math.max(10, mx + 14))
      const top = Math.max(10, my - 46)
      tip.style.transform = `translate3d(${left}px, ${top}px, 0)`
      tip.style.opacity = '1'
    },
    [scheduleDraw],
  )

  const handlePointerLeave = useCallback(() => {
    if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null
      scheduleDraw()
    }
    if (tooltipRef.current) {
      tooltipRef.current.style.opacity = '0'
    }
  }, [scheduleDraw])

  const filterOptions: Array<{ key: DiffFilter; label: string; count: number; dot?: string }> = [
    { key: 'todos', label: 'Todos', count: counts.total },
    { key: 'cambios', label: 'Solo cambios', count: counts.cambios, dot: '#b93e18' },
    { key: 'solo_b', label: 'Ganados (B)', count: counts.solo_b, dot: COHORT_META.solo_b.color },
    { key: 'solo_a', label: 'Perdidos (A)', count: counts.solo_a, dot: COHORT_META.solo_a.color },
    { key: 'ambos', label: 'Fieles', count: counts.ambos, dot: COHORT_META.ambos.color },
    { key: 'ninguno', label: 'Sin compra', count: counts.ninguno, dot: COHORT_META.ninguno.color },
  ]

  return (
    <div ref={containerRef} className="relative h-full min-h-0 w-full flex-1 overflow-hidden">
      <canvas
        ref={canvasRef}
        style={{ width: size.width, height: size.height }}
        className="block cursor-pointer"
        aria-label="Visualización unificada de cambios de comportamiento entre escenarios"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={(e) => {
          if (!quadtreeRef.current) return
          const rect = e.currentTarget.getBoundingClientRect()
          const hit = quadtreeRef.current.find(e.clientX - rect.left, e.clientY - rect.top, 16)
          onSelectConsumer(hit ? hit.id : null)
        }}
      />

      {visibleRows.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-md border border-rule bg-panel/95 px-4 py-2.5 text-xs text-ink-muted shadow-xs">
            Ningún consumidor coincide con este filtro entre los escenarios seleccionados.
          </div>
        </div>
      ) : null}

      {/* Zero-layout-shift hover tooltip */}
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-20 rounded-md border border-rule bg-stage/95 px-2.5 py-1.5 text-xs text-panel opacity-0 shadow-md transition-opacity duration-75"
      >
        <div ref={tipLine1Ref} className="font-medium whitespace-nowrap" />
        <div ref={tipLine2Ref} className="font-data text-slate-300 whitespace-nowrap" />
      </div>

      {/* Compact bottom floating cohort filter bar */}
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
                  active
                    ? 'bg-stage text-panel'
                    : 'text-ink-muted hover:bg-tray hover:text-ink'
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
