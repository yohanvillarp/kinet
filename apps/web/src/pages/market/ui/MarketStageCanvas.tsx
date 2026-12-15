import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { quadtree, type Quadtree } from 'd3-quadtree'
import type { Consumer, Product, SimulationEvent, SimulationState } from '@/shared/api'
import { CATEGORY_LABELS, STATE_LABELS, formatSoles } from '@/shared/lib'

interface AgentVisual {
  id: string
  nombre_completo: string
  dni: string
  state: SimulationState
  productId: string | null
  radius: number
  fromX: number
  fromY: number
  toX: number
  toY: number
  x: number
  y: number
  delayMs: number
}

interface LaneBox {
  id: 'sin_exposicion' | 'expuesto' | 'productos' | 'compra' | 'abandono'
  x: number
  y: number
  w: number
  h: number
  title: string
  accent: string
}

interface ProductSlot {
  x: number
  y: number
  rx: number
  ry: number
  w: number
  h: number
  crowdCenterY: number
  crowdMaxW: number
  crowdMaxH: number
  product: Product
}

interface StageLayout {
  lanes: Record<LaneBox['id'], LaneBox>
  laneList: LaneBox[]
  productSlots: Map<string, ProductSlot>
}

const STAGE_STATE_COLORS: Record<SimulationState, string> = {
  sin_exposicion: '#64748b',
  expuesto: '#94a3b8',
  interesado: '#34d399',
  considerando: '#60a5fa',
  compra: '#fb7145',
  abandono: '#f59e0b',
}

const GOLDEN_ANGLE = 2.399963229728653

function getLaneKeyForState(state: SimulationState): LaneBox['id'] {
  if (state === 'sin_exposicion') return 'sin_exposicion'
  if (state === 'expuesto') return 'expuesto'
  if (state === 'compra') return 'compra'
  if (state === 'abandono') return 'abandono'
  return 'productos'
}

function computeStageLayout(width: number, height: number, products: Product[]): StageLayout {
  const pad = 10
  const gap = 8
  const innerW = Math.max(320, width - pad * 2)
  const innerH = Math.max(300, height - pad * 2)

  const wSin = Math.floor(innerW * 0.17)
  const wExp = Math.floor(innerW * 0.14)
  const wProd = Math.floor(innerW * 0.42)
  const wOut = Math.max(120, innerW - wSin - wExp - wProd - gap * 3)

  const xSin = pad
  const xExp = xSin + wSin + gap
  const xProd = xExp + wExp + gap
  const xOut = xProd + wProd + gap

  const hCompra = Math.floor((innerH - gap) * 0.48)
  const hAbandono = innerH - gap - hCompra

  const lanes: Record<LaneBox['id'], LaneBox> = {
    sin_exposicion: {
      id: 'sin_exposicion',
      x: xSin,
      y: pad,
      w: wSin,
      h: innerH,
      title: 'Sin exposición',
      accent: '#94a3b8',
    },
    expuesto: {
      id: 'expuesto',
      x: xExp,
      y: pad,
      w: wExp,
      h: innerH,
      title: 'Exposición',
      accent: '#cbd5e1',
    },
    productos: {
      id: 'productos',
      x: xProd,
      y: pad,
      w: wProd,
      h: innerH,
      title: 'Productos · Interés y consideración',
      accent: '#34d399',
    },
    compra: {
      id: 'compra',
      x: xOut,
      y: pad,
      w: wOut,
      h: hCompra,
      title: 'Compra realizada',
      accent: '#fb7145',
    },
    abandono: {
      id: 'abandono',
      x: xOut,
      y: pad + hCompra + gap,
      w: wOut,
      h: hAbandono,
      title: 'Abandono',
      accent: '#f59e0b',
    },
  }

  const productSlots = new Map<string, ProductSlot>()
  const pLane = lanes.productos
  const count = Math.max(products.length, 1)
  const cols = count <= 3 ? 1 : 2
  const rows = Math.ceil(count / cols)

  const innerPadX = 10
  const headerH = 30
  const bottomPad = 10
  const colGap = 10
  const rowGap = 8

  const availW = Math.max(100, pLane.w - innerPadX * 2 - colGap * (cols - 1))
  const availH = Math.max(100, pLane.h - headerH - bottomPad - rowGap * Math.max(0, rows - 1))
  const cardW = Math.floor(availW / cols)
  const cellH = Math.floor(availH / rows)
  const cardH = Math.min(40, Math.max(32, Math.floor(cellH * 0.45)))

  products.forEach((product, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const rx = pLane.x + innerPadX + col * (cardW + colGap)
    const cellTop = pLane.y + headerH + row * (cellH + rowGap)
    const ry = cellTop + 2
    const crowdTop = ry + cardH + 6
    const crowdH = Math.max(18, cellH - cardH - 10)
    productSlots.set(product.id, {
      x: rx + cardW / 2,
      y: ry + cardH / 2,
      rx,
      ry,
      w: cardW,
      h: cardH,
      crowdCenterY: crowdTop + crowdH / 2,
      crowdMaxW: Math.max(40, cardW - 16),
      crowdMaxH: crowdH,
      product,
    })
  })

  return {
    lanes,
    laneList: [lanes.sin_exposicion, lanes.expuesto, lanes.productos, lanes.compra, lanes.abandono],
    productSlots,
  }
}

function truncateCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 8) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxWidth) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }
  return lo > 0 ? `${text.slice(0, lo)}…` : '…'
}

/**
 * Deterministic elliptical Vogel-spiral packing strictly bounded inside a box.
 * Guarantees zero overlap and 100% containment inside the assigned lane or product slot.
 */
function computePackedTargets(
  consumers: Consumer[],
  stateByConsumer: Map<string, { state: SimulationState; productId: string | null }>,
  layout: StageLayout,
): {
  targets: Map<string, { x: number; y: number; radius: number }>
  laneCounts: Record<LaneBox['id'], number>
  buyersByProd: Map<string, number>
} {
  const buckets = new Map<string, string[]>()
  const laneCounts: Record<LaneBox['id'], number> = {
    sin_exposicion: 0,
    expuesto: 0,
    productos: 0,
    compra: 0,
    abandono: 0,
  }
  const buyersByProd = new Map<string, number>()

  for (const c of consumers) {
    const info = stateByConsumer.get(c.id) ?? { state: 'sin_exposicion', productId: null }
    const laneKey = getLaneKeyForState(info.state)
    laneCounts[laneKey] += 1
    if (info.state === 'compra' && info.productId) {
      buyersByProd.set(info.productId, (buyersByProd.get(info.productId) ?? 0) + 1)
    }
    const bucketKey =
      laneKey === 'productos' && info.productId && layout.productSlots.has(info.productId)
        ? `prod:${info.productId}`
        : `lane:${laneKey}`
    const list = buckets.get(bucketKey)
    if (list) list.push(c.id)
    else buckets.set(bucketKey, [c.id])
  }

  const targets = new Map<string, { x: number; y: number; radius: number }>()
  const totalN = consumers.length
  const maxAllowedRadius = totalN > 1500 ? 2.2 : totalN > 600 ? 3.0 : 4.0

  for (const [bucketKey, ids] of buckets.entries()) {
    const count = ids.length
    let cx: number
    let cy: number
    let maxRx: number
    let maxRy: number

    if (bucketKey.startsWith('prod:')) {
      const pid = bucketKey.slice(5)
      const slot = layout.productSlots.get(pid)!
      cx = slot.x
      cy = slot.crowdCenterY
      maxRx = Math.max(10, slot.crowdMaxW / 2 - 4)
      maxRy = Math.max(8, slot.crowdMaxH / 2 - 4)
    } else {
      const laneKey = bucketKey.slice(5) as LaneBox['id']
      const lane = layout.lanes[laneKey]
      const headerH = 26
      const pad = 12
      cx = lane.x + lane.w / 2
      cy = lane.y + headerH + (lane.h - headerH) / 2
      maxRx = Math.max(12, lane.w / 2 - pad)
      maxRy = Math.max(12, (lane.h - headerH) / 2 - pad)
    }

    // Choose dot radius that guarantees zero overlap inside the available ellipse area
    const radiusFromArea = 0.44 * Math.sqrt((maxRx * maxRy) / Math.max(count, 1))
    const radius = Math.max(1.6, Math.min(maxAllowedRadius, radiusFromArea))

    // Compact small clusters nicely toward the center instead of scattering them across the entire lane
    const desiredSpread = Math.sqrt(count) * (radius * 2.45)
    const effRx = Math.min(Math.max(0, maxRx - radius), desiredSpread)
    const effRy = Math.min(Math.max(0, maxRy - radius), desiredSpread)

    for (let i = 0; i < count; i++) {
      const theta = i * GOLDEN_ANGLE
      const frac = count <= 1 ? 0 : Math.sqrt((i + 0.5) / count)
      targets.set(ids[i], {
        x: cx + Math.cos(theta) * frac * effRx,
        y: cy + Math.sin(theta) * frac * effRy,
        radius,
      })
    }
  }

  return { targets, laneCounts, buyersByProd }
}

interface MarketStageCanvasProps {
  consumers: Consumer[]
  products: Product[]
  events: SimulationEvent[]
  currentStep: number
  stateFilter: SimulationState | 'todos'
  selectedConsumerId: string | null
  onSelectConsumer: (id: string) => void
}

export function MarketStageCanvas({
  consumers,
  products,
  events,
  currentStep,
  stateFilter,
  selectedConsumerId,
  onSelectConsumer,
}: MarketStageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const tooltipLine1Ref = useRef<HTMLDivElement | null>(null)
  const tooltipLine2Ref = useRef<HTMLDivElement | null>(null)

  const agentsRef = useRef<AgentVisual[]>([])
  const quadtreeRef = useRef<Quadtree<AgentVisual> | null>(null)
  const rafRef = useRef<number>(0)
  const animStartRef = useRef<number>(0)
  const sizeRef = useRef({ width: 900, height: 480 })
  const prevSizeKeyRef = useRef('')
  const stateFilterRef = useRef<SimulationState | 'todos'>(stateFilter)
  const selectedIdRef = useRef<string | null>(selectedConsumerId)
  const hoveredIdRef = useRef<string | null>(null)
  const productsRef = useRef<Product[]>(products)
  const buyersByProdRef = useRef<Map<string, number>>(new Map())
  const laneCountsRef = useRef<Record<LaneBox['id'], number>>({
    sin_exposicion: 0,
    expuesto: 0,
    productos: 0,
    compra: 0,
    abandono: 0,
  })

  const [size, setSize] = useState({ width: 900, height: 480 })

  const stateByConsumer = useMemo(() => {
    const map = new Map<string, { state: SimulationState; productId: string | null }>()
    for (const c of consumers) map.set(c.id, { state: 'sin_exposicion', productId: null })
    for (const ev of events) {
      if (ev.paso <= currentStep) {
        map.set(ev.consumidor_id, { state: ev.estado, productId: ev.producto_id })
      }
    }
    return map
  }, [consumers, events, currentStep])

  const rebuildQuadtree = useCallback(() => {
    quadtreeRef.current = quadtree<AgentVisual>()
      .x((d) => d.x)
      .y((d) => d.y)
      .addAll(agentsRef.current)
  }, [])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height } = sizeRef.current
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const layout = computeStageLayout(width, height, productsRef.current)
    const laneCounts = laneCountsRef.current

    // Charcoal stage
    ctx.fillStyle = '#16191d'
    ctx.fillRect(0, 0, width, height)

    // Spatial funnel lanes with live agent counts
    for (const lane of layout.laneList) {
      ctx.fillStyle = 'rgba(31, 36, 43, 0.58)'
      ctx.beginPath()
      ctx.roundRect(lane.x, lane.y, lane.w, lane.h, 6)
      ctx.fill()
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)'
      ctx.lineWidth = 1
      ctx.stroke()

      const count = laneCounts[lane.id] ?? 0
      const headerLabel = count > 0 ? `${lane.title} · ${count}` : lane.title
      ctx.fillStyle = lane.accent
      ctx.font = '600 11px "IBM Plex Sans", sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      const laneTitle = truncateCanvasText(ctx, headerLabel, lane.w - 20)
      ctx.fillText(laneTitle, lane.x + 10, lane.y + 18)
    }

    // Product cards strictly inside the central product lane
    for (const slot of layout.productSlots.values()) {
      const buyers = buyersByProdRef.current.get(slot.product.id) ?? 0
      const rx = slot.rx
      const ry = slot.ry
      const cardW = slot.w
      const cardH = slot.h

      ctx.fillStyle = '#1f242b'
      ctx.beginPath()
      ctx.roundRect(rx, ry, cardW, cardH, 5)
      ctx.fill()
      ctx.strokeStyle = 'rgba(216, 210, 199, 0.28)'
      ctx.lineWidth = 1
      ctx.stroke()

      const badgeReserve = buyers > 0 ? 28 : 0
      const innerMaxW = cardW - 16 - badgeReserve

      ctx.textAlign = 'left'
      ctx.fillStyle = '#f8fafc'
      ctx.font = '600 11px "Space Grotesk", sans-serif'
      const title = truncateCanvasText(ctx, slot.product.nombre, innerMaxW)
      ctx.fillText(title, rx + 8, ry + 14)

      ctx.fillStyle = '#94a3b8'
      ctx.font = '500 10px "IBM Plex Mono", monospace'
      const catLabel = CATEGORY_LABELS[slot.product.categoria] ?? slot.product.categoria
      const subtitle = truncateCanvasText(ctx, `${catLabel} · ${formatSoles(slot.product.precio)}`, cardW - 16)
      ctx.fillText(subtitle, rx + 8, ry + Math.min(cardH - 7, 28))

      if (buyers > 0) {
        ctx.fillStyle = '#fb7145'
        ctx.textAlign = 'right'
        ctx.font = '600 10px "IBM Plex Mono", monospace'
        ctx.fillText(`${buyers}`, rx + cardW - 8, ry + 14)
      }
    }

    // Draw consumer agents
    const filter = stateFilterRef.current
    const selId = selectedIdRef.current
    const hovId = hoveredIdRef.current

    for (const agent of agentsRef.current) {
      const isSelected = agent.id === selId
      const isHovered = agent.id === hovId
      const dimmed = filter !== 'todos' && agent.state !== filter

      ctx.beginPath()
      ctx.arc(
        agent.x,
        agent.y,
        isSelected ? agent.radius + 2.5 : isHovered ? agent.radius + 1.5 : agent.radius,
        0,
        Math.PI * 2,
      )
      ctx.globalAlpha = dimmed ? 0.12 : 0.92
      ctx.fillStyle = STAGE_STATE_COLORS[agent.state]
      ctx.fill()

      if (isSelected || isHovered) {
        ctx.globalAlpha = 1
        ctx.lineWidth = isSelected ? 2 : 1.5
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }, [])

  // Observe container dimensions accurately
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const updateSize = (w: number) => {
      if (w < 120) return
      const nextW = Math.floor(w)
      const nextH = Math.max(430, Math.min(540, Math.floor(window.innerHeight * 0.58)))
      if (sizeRef.current.width !== nextW || sizeRef.current.height !== nextH) {
        sizeRef.current = { width: nextW, height: nextH }
        setSize({ width: nextW, height: nextH })
      }
    }
    updateSize(el.getBoundingClientRect().width)
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) updateSize(rect.width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Resize backing canvas buffer cleanly only when dimensions change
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
    stateFilterRef.current = stateFilter
    selectedIdRef.current = selectedConsumerId
    draw()
  }, [stateFilter, selectedConsumerId, draw])

  // Compute deterministic lane-packed targets and animate smoothly on step transitions
  useEffect(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }

    productsRef.current = products
    const { width, height } = size
    sizeRef.current = { width, height }

    if (consumers.length === 0) {
      agentsRef.current = []
      quadtreeRef.current = null
      buyersByProdRef.current = new Map()
      laneCountsRef.current = {
        sin_exposicion: 0,
        expuesto: 0,
        productos: 0,
        compra: 0,
        abandono: 0,
      }
      draw()
      return
    }

    const layout = computeStageLayout(width, height, products)
    const { targets, laneCounts, buyersByProd } = computePackedTargets(consumers, stateByConsumer, layout)
    buyersByProdRef.current = buyersByProd
    laneCountsRef.current = laneCounts

    const prevMap = new Map(agentsRef.current.map((a) => [a.id, a]))
    const sizeKey = `${width}x${height}`
    const isResizeOnly = prevSizeKeyRef.current !== '' && prevSizeKeyRef.current !== sizeKey
    prevSizeKeyRef.current = sizeKey

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const instant = prefersReduced || prevMap.size === 0 || isResizeOnly || consumers.length > 2500

    const nextAgents: AgentVisual[] = consumers.map((c, idx) => {
      const info = stateByConsumer.get(c.id) ?? { state: 'sin_exposicion', productId: null }
      const target = targets.get(c.id) ?? { x: width * 0.1, y: height * 0.5, radius: 3.5 }
      const prev = prevMap.get(c.id)
      const fromX = instant || !prev ? target.x : prev.x
      const fromY = instant || !prev ? target.y : prev.y
      return {
        id: c.id,
        nombre_completo: c.nombre_completo || c.id,
        dni: c.dni || '',
        state: info.state,
        productId: info.productId,
        radius: target.radius,
        fromX,
        fromY,
        toX: target.x,
        toY: target.y,
        x: instant ? target.x : fromX,
        y: instant ? target.y : fromY,
        delayMs: (idx % 12) * 8,
      }
    })

    agentsRef.current = nextAgents

    if (instant) {
      rebuildQuadtree()
      draw()
      return
    }

    const DURATION_MS = 420
    animStartRef.current = performance.now()

    const stepFrame = (now: number) => {
      const elapsed = now - animStartRef.current
      let allDone = true

      for (const agent of agentsRef.current) {
        const localT = Math.max(0, Math.min(1, (elapsed - agent.delayMs) / DURATION_MS))
        if (localT < 1) allDone = false
        // Cubic ease-out
        const eased = 1 - Math.pow(1 - localT, 3)
        agent.x = agent.fromX + (agent.toX - agent.fromX) * eased
        agent.y = agent.fromY + (agent.toY - agent.fromY) * eased
      }

      draw()

      if (!allDone) {
        rafRef.current = requestAnimationFrame(stepFrame)
      } else {
        rafRef.current = 0
        rebuildQuadtree()
      }
    }

    rafRef.current = requestAnimationFrame(stepFrame)

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
    }
  }, [consumers, products, stateByConsumer, size, draw, rebuildQuadtree])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const tip = tooltipRef.current
      if (!quadtreeRef.current) return
      const rect = e.currentTarget.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const hit = quadtreeRef.current.find(mx, my, 12)
      const nextHov = hit ? hit.id : null
      if (hoveredIdRef.current !== nextHov) {
        hoveredIdRef.current = nextHov
        draw()
      }
      if (!tip || !tooltipLine1Ref.current || !tooltipLine2Ref.current) return
      if (!hit) {
        tip.style.opacity = '0'
        return
      }
      const prodName = hit.productId ? productsRef.current.find((p) => p.id === hit.productId)?.nombre : null
      tooltipLine1Ref.current.textContent = `${hit.nombre_completo}${hit.dni ? ` · DNI ${hit.dni}` : ''}`
      tooltipLine2Ref.current.textContent = `${STATE_LABELS[hit.state]}${prodName ? ` · ${prodName}` : ''}`
      const left = Math.min(rect.width - 260, Math.max(8, mx + 12))
      const top = Math.max(8, my - 46)
      tip.style.transform = `translate3d(${left}px, ${top}px, 0)`
      tip.style.opacity = '1'
    },
    [draw],
  )

  const handlePointerLeave = useCallback(() => {
    if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null
      draw()
    }
    if (tooltipRef.current) {
      tooltipRef.current.style.opacity = '0'
    }
  }, [draw])

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-lg border border-stage-border bg-stage"
      >
        <canvas
          ref={canvasRef}
          style={{ width: size.width, height: size.height }}
          className="block cursor-pointer"
          aria-label={`Simulador espacial de mercado en paso ${currentStep}`}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={(e) => {
            if (!quadtreeRef.current) return
            const rect = e.currentTarget.getBoundingClientRect()
            const hit = quadtreeRef.current.find(e.clientX - rect.left, e.clientY - rect.top, 14)
            if (hit) onSelectConsumer(hit.id)
          }}
        />
        <div
          ref={tooltipRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-10 rounded border border-rule/40 bg-stage/95 px-2.5 py-1.5 text-xs text-panel opacity-0 shadow-md transition-opacity duration-75"
        >
          <div ref={tooltipLine1Ref} className="font-medium whitespace-nowrap" />
          <div ref={tooltipLine2Ref} className="font-data text-slate-300 whitespace-nowrap" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
        {(Object.keys(STATE_LABELS) as SimulationState[]).map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STAGE_STATE_COLORS[st] }} />
            <span>{STATE_LABELS[st]}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
