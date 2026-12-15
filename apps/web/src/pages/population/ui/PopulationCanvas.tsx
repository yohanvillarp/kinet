import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { forceCollide, forceSimulation, forceX, forceY, type Simulation, type SimulationNodeDatum } from 'd3-force'
import { interpolateRgb } from 'd3-interpolate'
import { quadtree, type Quadtree } from 'd3-quadtree'
import type { Consumer, ConsumerOutcome } from '@/shared/api'
import { CATEGORY_LABELS, formatSoles } from '@/shared/lib'
import {
  classifyConsumer,
  type GroupByMode,
  type GroupSummary,
  type RepresentationMode,
} from '../model/grouping'

interface MutableAgentNode extends SimulationNodeDatum {
  id: string
  groupKey: string
  color: string
  fromColor: string
  targetColor: string
  radius: number
}

interface PositionedGroup extends GroupSummary {
  cx: number
  cy: number
}

/**
 * Editorial illustrated human figure for small populations (e.g. n=20..80) or zoomed-in views.
 */
function drawEditorialHuman(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  zoomK: number,
  color: string,
  isSelected: boolean,
  isHovered: boolean,
  labelText?: string,
) {
  const s = scale

  if (isSelected || isHovered) {
    ctx.beginPath()
    ctx.arc(x, y, s * 1.24, 0, Math.PI * 2)
    ctx.fillStyle = isSelected ? 'rgba(185, 62, 24, 0.14)' : 'rgba(23, 24, 26, 0.08)'
    ctx.fill()
    ctx.lineWidth = (isSelected ? 2 : 1.3) / zoomK
    ctx.strokeStyle = isSelected ? '#b93e18' : '#17181a'
    ctx.stroke()
  }

  // Head
  ctx.beginPath()
  ctx.arc(x, y - s * 0.48, s * 0.31, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()

  // Rounded shoulders + torso
  ctx.beginPath()
  ctx.moveTo(x - s * 0.5, y + s * 0.54)
  ctx.quadraticCurveTo(x - s * 0.52, y - s * 0.08, x, y - s * 0.12)
  ctx.quadraticCurveTo(x + s * 0.52, y - s * 0.08, x + s * 0.5, y + s * 0.54)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()

  // Subtle light accent for figure legibility
  ctx.beginPath()
  ctx.arc(x, y - s * 0.52, s * 0.09, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
  ctx.fill()

  // Footwear base bar
  ctx.beginPath()
  ctx.roundRect(x - s * 0.38, y + s * 0.6, s * 0.76, Math.max(1.2 / zoomK, s * 0.16), 1 / zoomK)
  ctx.fillStyle = '#17181a'
  ctx.fill()

  // Screen-constant 10px monospace label (never scales into giant overlapping text on zoom)
  if (labelText) {
    const worldFontSize = 10 / zoomK
    ctx.font = `500 ${worldFontSize}px "IBM Plex Mono", monospace`
    ctx.textAlign = 'center'
    ctx.fillStyle = isSelected ? '#b93e18' : '#4b5563'
    ctx.fillText(labelText, x, y + s * 0.92 + worldFontSize * 0.85)
  }
}

/**
 * Simplified geometric person glyph for medium density (60..420 consumers).
 */
function drawCompactGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  isSelected: boolean,
  isHovered: boolean,
) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y - r * 0.55, r * 0.42, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(x, y + r * 0.6, r * 0.7, Math.PI * 1.12, Math.PI * 1.88)
  ctx.lineTo(x + r * 0.6, y + r * 0.85)
  ctx.lineTo(x - r * 0.6, y + r * 0.85)
  ctx.closePath()
  ctx.fill()

  if (isSelected || isHovered) {
    ctx.beginPath()
    ctx.arc(x, y, r * 1.55, 0, Math.PI * 2)
    ctx.lineWidth = isSelected ? 2 : 1.3
    ctx.strokeStyle = isSelected ? '#b8421b' : '#17181a'
    ctx.stroke()
  }
}

export interface CanvasApiHandle {
  zoomIn: () => void
  zoomOut: () => void
  fitToContent: () => void
  resetView: () => void
  focusConsumer: (id: string) => void
}

interface PopulationCanvasProps {
  consumers: Consumer[]
  groupBy: GroupByMode
  groups: GroupSummary[]
  representation: RepresentationMode
  outcomeMap: Map<string, ConsumerOutcome>
  selectedConsumerId: string | null
  selectedGroups: string[]
  hoveredLegendGroup: string | null
  isIsolated: boolean
  onSelectConsumer: (id: string | null) => void
  onZoomChange: (pct: number) => void
  apiRef: React.MutableRefObject<CanvasApiHandle | null>
}

export function PopulationCanvas({
  consumers,
  groupBy,
  groups,
  representation,
  outcomeMap,
  selectedConsumerId,
  selectedGroups,
  hoveredLegendGroup,
  isIsolated,
  onSelectConsumer,
  onZoomChange,
  apiRef,
}: PopulationCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)

  const simRef = useRef<Simulation<MutableAgentNode, undefined> | null>(null)
  const nodesRef = useRef<MutableAgentNode[]>([])
  const consumerMapRef = useRef<Map<string, Consumer>>(new Map())
  const quadtreeRef = useRef<Quadtree<MutableAgentNode> | null>(null)
  const positionedGroupsRef = useRef<PositionedGroup[]>([])
  const transformRef = useRef({ x: 0, y: 0, k: 1 })
  const sizeRef = useRef({ width: 1000, height: 600 })
  const rafIdRef = useRef<number>(0)
  const colorAnimStartRef = useRef<number>(0)

  const hoveredIdRef = useRef<string | null>(null)
  const selectedIdRef = useRef<string | null>(selectedConsumerId)
  const selectedGroupsRef = useRef<Set<string>>(new Set(selectedGroups))
  const hoveredLegendGroupRef = useRef<string | null>(hoveredLegendGroup)
  const isIsolatedRef = useRef<boolean>(isIsolated)
  const representationRef = useRef<RepresentationMode>(representation)

  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  })

  const [size, setSize] = useState({ width: 1000, height: 600 })

  // Compute safe, balanced cluster centroids that leave room for floating top toolbar & bottom legend
  const positionedGroups = useMemo<PositionedGroup[]>(() => {
    const count = groups.length
    if (count === 0) return []
    const cols =
      count <= 1 ? 1 : count <= 3 ? count : count <= 6 ? 3 : Math.min(5, Math.ceil(count / 2))
    const rows = Math.max(1, Math.ceil(count / cols))

    const padX = Math.max(76, Math.min(120, size.width * 0.08))
    const padTop = 94 // space for floating top dock + cluster label
    const padBottom = 86 // space for integrated bottom legend
    const usableW = Math.max(240, size.width - padX * 2)
    const usableH = Math.max(220, size.height - padTop - padBottom)

    return groups.map((g, idx) => {
      const col = idx % cols
      const row = Math.floor(idx / cols)
      const itemsInRow = row === rows - 1 ? count - row * cols : cols
      const rowOffset = ((cols - itemsInRow) * (usableW / cols)) / 2
      return {
        ...g,
        cx: padX + rowOffset + (usableW / cols) * (col + 0.5),
        cy: padTop + (usableH / rows) * (row + 0.54),
      }
    })
  }, [groups, size])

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

    const { x: tx, y: ty, k } = transformRef.current

    // Subtle geometric millimeter dot grid
    const gridStep = 36 * k
    if (gridStep >= 16) {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.22)'
      const startX = ((tx % gridStep) + gridStep) % gridStep
      const startY = ((ty % gridStep) + gridStep) % gridStep
      for (let gx = startX; gx < width; gx += gridStep) {
        for (let gy = startY; gy < height; gy += gridStep) {
          ctx.fillRect(gx, gy, 1.2, 1.2)
        }
      }
    }

    // Color transition progress (320ms smooth RGB interpolation)
    const elapsed = performance.now() - colorAnimStartRef.current
    const colorT = colorAnimStartRef.current > 0 ? Math.min(1, elapsed / 320) : 1

    const nodes = nodesRef.current
    const pGroups = positionedGroupsRef.current
    const selGroups = selectedGroupsRef.current
    const hovGroup = hoveredLegendGroupRef.current
    const isolated = isIsolatedRef.current
    const repMode = representationRef.current
    const selId = selectedIdRef.current
    const hovId = hoveredIdRef.current

    const hasGroupFilter = selGroups.size > 0
    const isGroupVisible = (gk: string) => {
      if (isolated && hasGroupFilter) return selGroups.has(gk)
      return true
    }
    const isGroupDimmed = (gk: string) => {
      if (hovGroup !== null) return gk !== hovGroup
      if (!isolated && hasGroupFilter) return !selGroups.has(gk)
      return false
    }

    ctx.save()
    ctx.translate(tx, ty)
    ctx.scale(k, k)

    if (repMode === 'agregado') {
      const total = Math.max(1, nodes.length)
      for (const g of pGroups) {
        if (!isGroupVisible(g.key)) continue
        const dimmed = isGroupDimmed(g.key)
        const r = Math.max(30, Math.min(86, Math.sqrt(g.count / total) * 155))

        ctx.globalAlpha = dimmed ? 0.18 : 0.14
        ctx.beginPath()
        ctx.arc(g.cx, g.cy, r, 0, Math.PI * 2)
        ctx.fillStyle = g.color
        ctx.fill()

        ctx.globalAlpha = dimmed ? 0.25 : 0.92
        ctx.lineWidth = 2.2 / k
        ctx.strokeStyle = g.color
        ctx.stroke()

        ctx.textAlign = 'center'
        const subtitle = `${((g.count / total) * 100).toFixed(1)}% · ${formatSoles(g.avgBudget)}`
        ctx.font = '500 11px "IBM Plex Sans", sans-serif'
        const subW = ctx.measureText(subtitle).width
        const fitsInside = subW <= r * 1.65

        if (fitsInside) {
          ctx.fillStyle = '#17181a'
          ctx.font = '600 15px "IBM Plex Mono", monospace'
          ctx.fillText(String(g.count), g.cx, g.cy - 2)
          ctx.fillStyle = '#4b5563'
          ctx.font = '500 11px "IBM Plex Sans", sans-serif'
          ctx.fillText(subtitle, g.cx, g.cy + 15)
        } else {
          ctx.fillStyle = '#17181a'
          ctx.font = '600 15px "IBM Plex Mono", monospace'
          ctx.fillText(String(g.count), g.cx, g.cy + 5)

          // Place subtitle cleanly below small bubbles so it never crosses the circle border
          ctx.font = '500 11px "IBM Plex Sans", sans-serif'
          const subY = g.cy + r + 15
          const padX = 6
          ctx.fillStyle = 'rgba(247, 248, 250, 0.92)'
          ctx.beginPath()
          ctx.roundRect(g.cx - subW / 2 - padX, subY - 10, subW + padX * 2, 15, 4)
          ctx.fill()
          ctx.fillStyle = '#4b5563'
          ctx.fillText(subtitle, g.cx, subY + 1)
        }
      }
      ctx.globalAlpha = 1
    } else {
      const n = nodes.length
      const lod: 'editorial' | 'compact' | 'dot' =
        repMode === 'figuras'
          ? n <= 180 || k >= 1.3
            ? 'editorial'
            : 'compact'
          : repMode === 'puntos'
            ? 'dot'
            : n <= 65 || (n <= 260 && k >= 1.45)
              ? 'editorial'
              : n <= 420 && k >= 0.85
                ? 'compact'
                : 'dot'

      const sampleRadius = nodes[0]?.radius ?? 6
      const screenCellDiameter = sampleRadius * 2 * k
      // Show ID labels for all figures ONLY when screen spacing >= 52px (fits "c-0135" with zero overlap)
      const showAllMicroIds = lod === 'editorial' && screenCellDiameter >= 52

      for (const node of nodes) {
        if (!isGroupVisible(node.groupKey)) continue
        const nx = node.x ?? width / 2
        const ny = node.y ?? height / 2
        const isSelected = node.id === selId
        const isHovered = node.id === hovId
        const dimmed = isGroupDimmed(node.groupKey)

        const currentColor =
          colorT < 1 && node.fromColor !== node.targetColor
            ? interpolateRgb(node.fromColor, node.targetColor)(colorT)
            : node.targetColor
        node.color = currentColor

        ctx.globalAlpha = dimmed ? 0.14 : isSelected || isHovered ? 1 : 0.92

        if (lod === 'editorial') {
          // Strictly bound figure size inside its collision radius so neighbors NEVER overlap at any zoom
          const figScale = Math.min(node.radius * 0.86, 15.5)
          const showLabel = showAllMicroIds || isSelected || isHovered
          drawEditorialHuman(
            ctx,
            nx,
            ny,
            figScale,
            k,
            currentColor,
            isSelected,
            isHovered,
            showLabel ? node.id : undefined,
          )
        } else if (lod === 'compact') {
          drawCompactGlyph(ctx, nx, ny, node.radius * 0.88, currentColor, isSelected, isHovered)
        } else {
          const r = isSelected ? node.radius * 1.65 : isHovered ? node.radius * 1.4 : node.radius
          ctx.beginPath()
          ctx.arc(nx, ny, r, 0, Math.PI * 2)
          ctx.fillStyle = currentColor
          ctx.fill()
          if (isSelected || isHovered) {
            ctx.globalAlpha = 1
            ctx.lineWidth = (isSelected ? 2.2 : 1.4) / k
            ctx.strokeStyle = isSelected ? '#b8421b' : '#17181a'
            ctx.stroke()
          }
        }
      }
      ctx.globalAlpha = 1
    }

    ctx.restore()

    // Draw dynamic screen-space clamped group labels (guaranteed never clipped)
    ctx.font = '600 12px "IBM Plex Sans", sans-serif'
    ctx.textAlign = 'center'
    for (const g of pGroups) {
      if (!isGroupVisible(g.key)) continue
      const dimmed = isGroupDimmed(g.key)

      let topWorldY = g.cy - 48
      if (repMode !== 'agregado') {
        let minY = Infinity
        for (const n of nodes) {
          if (n.groupKey === g.key && n.y !== undefined && n.y < minY) minY = n.y
        }
        if (minY !== Infinity) {
          const extra = nodes.length <= 65 ? 28 : 18
          topWorldY = minY - extra
        }
      } else {
        const total = Math.max(1, nodes.length)
        const r = Math.max(30, Math.min(86, Math.sqrt(g.count / total) * 155))
        topWorldY = g.cy - r - 18
      }

      const rawSx = g.cx * k + tx
      const rawSy = topWorldY * k + ty
      // Skip labels for clusters scrolled completely outside the viewport when zoomed in
      if (rawSx < -60 || rawSx > width + 60 || rawSy < -40 || rawSy > height + 40) continue

      const text = `${g.label} · ${g.count}`
      const tw = ctx.measureText(text).width
      const pillW = tw + 20
      const pillH = 24

      const sx = Math.max(pillW / 2 + 12, Math.min(width - pillW / 2 - 12, rawSx))
      const sy = Math.max(66, Math.min(height - 78, rawSy))

      ctx.globalAlpha = dimmed ? 0.35 : 0.96
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.roundRect(sx - pillW / 2, sy - pillH / 2, pillW, pillH, 5)
      ctx.fill()
      ctx.strokeStyle = '#cfd7e0'
      ctx.lineWidth = 1
      ctx.stroke()

      // Small color dot inside label
      ctx.fillStyle = g.color
      ctx.beginPath()
      ctx.arc(sx - pillW / 2 + 9, sy, 3.5, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#17181a'
      ctx.fillText(text, sx + 4, sy + 4)
    }
    ctx.globalAlpha = 1

    const renderFrame = () => {
      const elapsed = performance.now() - colorAnimStartRef.current
      const colorT = colorAnimStartRef.current > 0 ? Math.min(1, elapsed / 320) : 1
      if (colorT < 1) {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = 0
          renderFrame()
        })
      }
    }
    if (colorT < 1) {
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = 0
        renderFrame()
      })
    }
  }, [])

  const scheduleDraw = useCallback(() => {
    if (rafIdRef.current) return
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = 0
      draw()
    })
  }, [draw])

  // 1) Observe container resize (only updates state on real pixel changes)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect || rect.width < 120 || rect.height < 120) return
      const nextW = Math.floor(rect.width)
      const nextH = Math.floor(rect.height)
      if (sizeRef.current.width !== nextW || sizeRef.current.height !== nextH) {
        sizeRef.current = { width: nextW, height: nextH }
        setSize({ width: nextW, height: nextH })
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 2) Resize backing store ONLY when size changes and draw synchronously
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

  // 3) Sync lightweight visual interaction refs WITHOUT restarting D3 or resizing canvas
  useEffect(() => {
    selectedIdRef.current = selectedConsumerId
    selectedGroupsRef.current = new Set(selectedGroups)
    hoveredLegendGroupRef.current = hoveredLegendGroup
    isIsolatedRef.current = isIsolated
    representationRef.current = representation
    scheduleDraw()
  }, [selectedConsumerId, selectedGroups, hoveredLegendGroup, isIsolated, representation, scheduleDraw])

  // 4) Persistent D3-force simulation preserving consumer identity & smooth transitions
  useEffect(() => {
    positionedGroupsRef.current = positionedGroups
    consumerMapRef.current = new Map(consumers.map((c) => [c.id, c]))

    if (consumers.length === 0) {
      nodesRef.current = []
      quadtreeRef.current = null
      simRef.current?.stop()
      scheduleDraw()
      return
    }

    const groupMap = new Map(positionedGroups.map((g) => [g.key, g]))
    const prevMap = new Map(nodesRef.current.map((n) => [n.id, n]))
    const n = consumers.length
    const baseRadius = n <= 30 ? 18 : n <= 65 ? 14 : n <= 260 ? 6.2 : n <= 800 ? 4.0 : n <= 1800 ? 2.8 : 2.1

    const nextNodes: MutableAgentNode[] = consumers.map((c) => {
      const prev = prevMap.get(c.id)
      const info = classifyConsumer(c, groupBy, outcomeMap)
      const g = groupMap.get(info.key)
      const cx = g?.cx ?? size.width / 2
      const cy = g?.cy ?? size.height / 2
      const targetColor = g?.color ?? '#1e6b52'
      return {
        id: c.id,
        groupKey: info.key,
        color: prev?.color ?? targetColor,
        fromColor: prev?.color ?? targetColor,
        targetColor,
        radius: baseRadius,
        x: prev?.x ?? cx + (Math.random() - 0.5) * 44,
        y: prev?.y ?? cy + (Math.random() - 0.5) * 44,
        vx: prev?.vx ?? 0,
        vy: prev?.vy ?? 0,
      }
    })
    nodesRef.current = nextNodes
    colorAnimStartRef.current = performance.now()

    const rebuildQuadtree = () => {
      quadtreeRef.current = quadtree<MutableAgentNode>()
        .x((d) => d.x ?? 0)
        .y((d) => d.y ?? 0)
        .addAll(nodesRef.current)
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!simRef.current) {
      simRef.current = forceSimulation<MutableAgentNode>()
    }
    const sim = simRef.current
    sim.nodes(nextNodes)
    sim
      .force('x', forceX<MutableAgentNode>((d) => groupMap.get(d.groupKey)?.cx ?? size.width / 2).strength(0.16))
      .force('y', forceY<MutableAgentNode>((d) => groupMap.get(d.groupKey)?.cy ?? size.height / 2).strength(0.16))
      .force(
        'collide',
        forceCollide<MutableAgentNode>((d) => d.radius + (n <= 65 ? 6 : n > 1500 ? 0.6 : 1.8)).iterations(
          n > 1500 ? 1 : 2,
        ),
      )
      .alphaDecay(n > 1500 ? 0.065 : 0.04)

    if (prefersReduced || n > 2400) {
      sim.stop()
      const ticks = n > 2400 ? 45 : 90
      for (let i = 0; i < ticks; i++) sim.tick()
      rebuildQuadtree()
      draw()
      return
    }

    let ticks = 0
    sim.on('tick', () => {
      ticks += 1
      if (n <= 1500 || ticks % 4 === 0) rebuildQuadtree()
      scheduleDraw()
    })
    sim.on('end', () => {
      rebuildQuadtree()
      scheduleDraw()
    })
    sim.alpha(0.65).restart()

    return () => {
      sim.on('tick', null)
      sim.on('end', null)
    }
  }, [consumers, groupBy, positionedGroups, outcomeMap, size, draw, scheduleDraw])

  // Expose imperative zoom/fit/focus API to floating toolbar
  const applyZoom = useCallback(
    (factor: number, centerX?: number, centerY?: number) => {
      const t = transformRef.current
      const nextK = Math.max(0.45, Math.min(4.2, t.k * factor))
      const cx = centerX ?? sizeRef.current.width / 2
      const cy = centerY ?? sizeRef.current.height / 2
      const ratio = nextK / t.k
      transformRef.current = {
        x: cx - (cx - t.x) * ratio,
        y: cy - (cy - t.y) * ratio,
        k: nextK,
      }
      onZoomChange(Math.round(nextK * 100))
      scheduleDraw()
    },
    [onZoomChange, scheduleDraw],
  )

  const fitToContent = useCallback(() => {
    const nodes = nodesRef.current.filter((n) => {
      if (isIsolatedRef.current && selectedGroupsRef.current.size > 0) {
        return selectedGroupsRef.current.has(n.groupKey)
      }
      return true
    })
    if (nodes.length === 0) return
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const n of nodes) {
      const x = n.x ?? 0
      const y = n.y ?? 0
      if (x - n.radius < minX) minX = x - n.radius
      if (x + n.radius > maxX) maxX = x + n.radius
      if (y - n.radius < minY) minY = y - n.radius
      if (y + n.radius > maxY) maxY = y + n.radius
    }
    const { width, height } = sizeRef.current
    const padX = 72
    const padTop = 96
    const padBottom = 88
    const boxW = Math.max(60, maxX - minX)
    const boxH = Math.max(60, maxY - minY)
    const nextK = Math.max(
      0.55,
      Math.min(2.6, Math.min((width - padX * 2) / boxW, (height - padTop - padBottom) / boxH)),
    )
    const midX = (minX + maxX) / 2
    const midY = (minY + maxY) / 2
    transformRef.current = {
      x: width / 2 - midX * nextK,
      y: (padTop + (height - padBottom)) / 2 - midY * nextK,
      k: nextK,
    }
    onZoomChange(Math.round(nextK * 100))
    scheduleDraw()
  }, [onZoomChange, scheduleDraw])

  const resetView = useCallback(() => {
    transformRef.current = { x: 0, y: 0, k: 1 }
    onZoomChange(100)
    scheduleDraw()
  }, [onZoomChange, scheduleDraw])

  const focusConsumer = useCallback(
    (id: string) => {
      const node = nodesRef.current.find((n) => n.id === id)
      if (!node || node.x === undefined || node.y === undefined) return
      const { width, height } = sizeRef.current
      const nextK = Math.max(transformRef.current.k, 1.55)
      transformRef.current = {
        x: width * 0.44 - node.x * nextK,
        y: height * 0.5 - node.y * nextK,
        k: nextK,
      }
      onZoomChange(Math.round(nextK * 100))
      scheduleDraw()
    },
    [onZoomChange, scheduleDraw],
  )

  useEffect(() => {
    apiRef.current = {
      zoomIn: () => applyZoom(1.24),
      zoomOut: () => applyZoom(0.8),
      fitToContent,
      resetView,
      focusConsumer,
    }
  }, [apiRef, applyZoom, fitToContent, resetView, focusConsumer])

  // Escape key deselects consumer cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedIdRef.current !== null) {
        onSelectConsumer(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onSelectConsumer])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      simRef.current?.stop()
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current)
    }
  }, [])

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas) return { wx: 0, wy: 0, sx: 0, sy: 0 }
    const rect = canvas.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    const t = transformRef.current
    return { wx: (sx - t.x) / t.k, wy: (sy - t.y) / t.k, sx, sy }
  }

  const findHitNode = (wx: number, wy: number): MutableAgentNode | null => {
    if (representationRef.current === 'agregado' || !quadtreeRef.current) return null
    const sampleRadius = nodesRef.current[0]?.radius ?? 8
    const searchRadius = Math.max(20, sampleRadius * 2.2) / transformRef.current.k
    const hit = quadtreeRef.current.find(wx, wy, searchRadius) ?? null
    if (!hit) return null
    if (isIsolatedRef.current && selectedGroupsRef.current.size > 0 && !selectedGroupsRef.current.has(hit.groupKey)) {
      return null
    }
    return hit
  }

  const updateTooltipDom = (node: MutableAgentNode | null, sx: number, sy: number) => {
    const el = tooltipRef.current
    if (!el) return
    if (!node) {
      el.style.opacity = '0'
      return
    }
    const c = consumerMapRef.current.get(node.id)
    if (!c) {
      el.style.opacity = '0'
      return
    }
    const clampedX = Math.min(sizeRef.current.width - 220, Math.max(12, sx + 14))
    const clampedY = Math.min(sizeRef.current.height - 64, Math.max(12, sy - 14))
    el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`
    el.style.opacity = '1'
    el.innerHTML = `<div class="font-semibold text-ink">${c.nombre_completo || c.id}</div><div class="font-data text-ink-muted">DNI ${c.dni || '—'} · ${c.id} · ${c.edad} años</div><div class="text-ink-muted">${CATEGORY_LABELS[c.estilo_principal] ?? c.estilo_principal} · ${formatSoles(c.presupuesto_calzado)}</div>`
  }

  return (
    <div ref={containerRef} className="relative h-full w-full min-h-0 min-w-0 overflow-hidden bg-[#f7f8fa]">
      <canvas
        ref={canvasRef}
        style={{ width: size.width, height: size.height }}
        className="block cursor-grab active:cursor-grabbing"
        aria-label={`Lienzo interactivo de ${consumers.length} consumidores agrupados por ${groupBy}`}
        onWheel={(e) => {
          e.preventDefault()
          const rect = e.currentTarget.getBoundingClientRect()
          applyZoom(e.deltaY < 0 ? 1.16 : 0.86, e.clientX - rect.left, e.clientY - rect.top)
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          dragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            origX: transformRef.current.x,
            origY: transformRef.current.y,
          }
        }}
        onPointerMove={(e) => {
          if (dragRef.current.active) {
            const dx = e.clientX - dragRef.current.startX
            const dy = e.clientY - dragRef.current.startY
            if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true
            transformRef.current = {
              ...transformRef.current,
              x: dragRef.current.origX + dx,
              y: dragRef.current.origY + dy,
            }
            updateTooltipDom(null, 0, 0)
            scheduleDraw()
            return
          }

          const { wx, wy, sx, sy } = screenToWorld(e.clientX, e.clientY)
          const hit = findHitNode(wx, wy)
          if (hoveredIdRef.current !== (hit?.id ?? null)) {
            hoveredIdRef.current = hit?.id ?? null
            scheduleDraw()
          }
          updateTooltipDom(hit, sx, sy)
        }}
        onPointerUp={(e) => {
          const wasMoved = dragRef.current.moved
          dragRef.current.active = false
          if (!wasMoved) {
            const { wx, wy } = screenToWorld(e.clientX, e.clientY)
            const hit = findHitNode(wx, wy)
            onSelectConsumer(hit ? hit.id : null)
          }
        }}
        onPointerLeave={() => {
          dragRef.current.active = false
          if (hoveredIdRef.current !== null) {
            hoveredIdRef.current = null
            scheduleDraw()
          }
          updateTooltipDom(null, 0, 0)
        }}
      />

      {/* Imperative zero-layout-shift tooltip */}
      <div
        ref={tooltipRef}
        style={{ opacity: 0, transform: 'translate3d(0,0,0)' }}
        className="pointer-events-none absolute top-0 left-0 z-20 rounded-md border border-rule bg-panel/95 px-2.5 py-1.5 text-xs shadow-sm transition-opacity duration-75"
      />
    </div>
  )
}
