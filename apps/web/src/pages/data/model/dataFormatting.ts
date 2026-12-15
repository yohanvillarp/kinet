import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  FREQUENCY_LABELS,
  GENDER_LABELS,
  STATE_LABELS,
  formatPercent,
  formatSoles,
} from '@/shared/lib'

export const READABLE_COLUMNS: Record<string, string> = {
  id: 'ID',
  consumidor_id: 'Consumidor',
  nombre_completo: 'Nombre completo',
  dni: 'DNI',
  producto_id: 'Producto',
  edad: 'Edad',
  genero: 'Género',
  ocupacion: 'Ocupación',
  ingreso_mensual: 'Ingreso mensual',
  presupuesto_calzado: 'Presupuesto calzado',
  talla: 'Talla',
  estilo_principal: 'Estilo principal',
  estilo_vida: 'Estilo de vida',
  frecuencia_compra: 'Frecuencia',
  sensibilidad_precio: 'Sensibilidad al precio',
  importancia_comodidad: 'Comodidad',
  importancia_durabilidad: 'Durabilidad',
  importancia_diseno: 'Diseño',
  importancia_marca: 'Marca',
  canal_preferido: 'Canal preferido',
  estado_final: 'Estado final',
  estado: 'Estado',
  paso: 'Paso',
  compro: 'Compró',
  expuesto_publicidad: 'Publicidad',
  precio_efectivo: 'Precio efectivo',
  costo_unitario: 'Costo unitario',
  margen: 'Margen',
  puntaje_afinidad: 'Afinidad',
  probabilidad_compra: 'Prob. compra',
  nombre: 'Nombre',
  categoria: 'Categoría',
  categoria_producto: 'Categoría',
  marca: 'Marca',
  precio: 'Precio',
  material: 'Material',
  color: 'Color',
  canal: 'Canal',
  temporada: 'Temporada',
  comodidad: 'Comodidad',
  durabilidad: 'Durabilidad',
  estetica: 'Estética',
  resistencia: 'Resistencia',
  sostenibilidad: 'Sostenibilidad',
  tipo_experimento: 'Tipo',
  semilla: 'Semilla',
  compradores: 'Compradores',
  tasa_conversion: 'Conversión',
  ingresos: 'Ingresos',
  costos_totales: 'Costos totales',
  margen_bruto: 'Margen bruto',
  creado_en: 'Fecha',
  actualizado_en: 'Actualizado',
}

export const TEMPORAL_ORIGIN_LABELS: Record<string, string> = {
  pre_decision: 'Antes de la decisión',
  post_decision: 'Posterior a la decisión',
  catalogo: 'Atributo de catálogo',
  metadato: 'Identificador / metadato',
}

const CURRENCY_COLS = new Set([
  'ingreso_mensual',
  'presupuesto_calzado',
  'precio',
  'costo_unitario',
  'precio_efectivo',
  'margen',
  'ingresos',
  'costos_totales',
  'margen_bruto',
])

const PROPORTION_0_1_COLS = new Set([
  'sensibilidad_precio',
  'importancia_comodidad',
  'importancia_durabilidad',
  'importancia_diseno',
  'importancia_marca',
  'puntaje_afinidad',
  'probabilidad_compra',
  'comodidad',
  'durabilidad',
  'estetica',
  'resistencia',
  'sostenibilidad',
])

const PERCENT_0_100_COLS = new Set(['tasa_conversion'])

const DATE_COLS = new Set(['creado_en', 'actualizado_en'])

const ID_CODE_COLS = new Set(['id', 'consumidor_id', 'producto_id', 'dni', 'semilla'])

const LIFESTYLE_LABELS: Record<string, string> = {
  urbano: 'Urbano',
  deportivo: 'Deportivo',
  oficina: 'Oficina',
  outdoor: 'Outdoor',
  operativo: 'Operativo',
}

const SEASON_LABELS: Record<string, string> = {
  todo_el_ano: 'Todo el año',
  verano: 'Verano',
  invierno: 'Invierno',
  media_estacion: 'Media estación',
}

const dateFormatter = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function isNumericColumn(col: string, tipoDato?: string): boolean {
  if (ID_CODE_COLS.has(col) && col !== 'semilla') return false
  if (CURRENCY_COLS.has(col) || PROPORTION_0_1_COLS.has(col) || PERCENT_0_100_COLS.has(col)) return true
  if (col === 'edad' || col === 'talla' || col === 'paso' || col === 'compradores' || col === 'semilla') return true
  return tipoDato === 'int' || tipoDato === 'float' || tipoDato === 'numérico'
}

export function isCodeColumn(col: string): boolean {
  return ID_CODE_COLS.has(col)
}

/**
 * Formats a canonical cell value strictly for visual presentation.
 * Canonical values in dataset rows and CSV/JSON exports remain untouched.
 */
export function formatCellDisplay(col: string, raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '—'

  if (typeof raw === 'boolean') return raw ? 'Sí' : 'No'

  if (CURRENCY_COLS.has(col) && typeof raw === 'number') {
    return formatSoles(raw)
  }

  if (PROPORTION_0_1_COLS.has(col) && typeof raw === 'number') {
    return formatPercent(raw * 100)
  }

  if (PERCENT_0_100_COLS.has(col) && typeof raw === 'number') {
    return formatPercent(raw)
  }

  if (col === 'talla' && typeof raw === 'number') {
    return `EU ${raw}`
  }

  if (col === 'edad' && typeof raw === 'number') {
    return `${raw} años`
  }

  if (DATE_COLS.has(col) && typeof raw === 'string') {
    const parsed = new Date(raw)
    if (!Number.isNaN(parsed.getTime())) return dateFormatter.format(parsed)
  }

  if (typeof raw === 'string') {
    if (col === 'genero') return GENDER_LABELS[raw] ?? raw
    if (col === 'estilo_principal' || col === 'categoria' || col === 'categoria_producto') {
      return CATEGORY_LABELS[raw] ?? raw
    }
    if (col === 'canal_preferido' || col === 'canal') return CHANNEL_LABELS[raw] ?? raw
    if (col === 'frecuencia_compra') return FREQUENCY_LABELS[raw] ?? raw
    if (col === 'estado_final' || col === 'estado') return STATE_LABELS[raw] ?? raw
    if (col === 'estilo_vida') return LIFESTYLE_LABELS[raw] ?? raw
    if (col === 'temporada') return SEASON_LABELS[raw] ?? raw
  }

  if (typeof raw === 'number') {
    return Number.isInteger(raw) ? String(raw) : raw.toFixed(2)
  }

  return String(raw)
}

export type StructuredFilter =
  | {
      id: string
      column: string
      kind: 'category'
      value: string
      label: string
    }
  | {
      id: string
      column: string
      kind: 'range'
      min: number
      max: number
      label: string
    }

export function applyStructuredFilters(
  rows: Array<Record<string, unknown>>,
  filters: StructuredFilter[],
  globalSearch: string,
): Array<Record<string, unknown>> {
  const q = globalSearch.trim().toLowerCase()

  return rows.filter((row) => {
    for (const f of filters) {
      const val = row[f.column]
      if (f.kind === 'category') {
        const strVal = val === null || val === undefined ? '' : String(val)
        if (strVal !== f.value) return false
      } else {
        if (typeof val !== 'number' || val < f.min || val > f.max) return false
      }
    }

    if (q) {
      const matched = Object.entries(row).some(([k, v]) => {
        if (v === null || v === undefined) return false
        const rawStr = String(v).toLowerCase()
        if (rawStr.includes(q)) return true
        return formatCellDisplay(k, v).toLowerCase().includes(q)
      })
      if (!matched) return false
    }

    return true
  })
}

export interface NumericBin {
  min: number
  max: number
  label: string
  count: number
}

export interface CategoryFreq {
  rawValue: string
  label: string
  count: number
  pct: number
}

export function buildNumericHistogram(
  rows: Array<Record<string, unknown>>,
  col: string,
  binCount = 8,
): NumericBin[] {
  const nums: number[] = []
  for (const r of rows) {
    const v = r[col]
    if (typeof v === 'number' && Number.isFinite(v)) nums.push(v)
  }
  if (nums.length === 0) return []
  let min = nums[0]
  let max = nums[0]
  for (const n of nums) {
    if (n < min) min = n
    if (n > max) max = n
  }
  if (min === max) {
    return [{ min, max, label: formatCellDisplay(col, min), count: nums.length }]
  }

  const effectiveBins = Math.min(binCount, Math.max(3, new Set(nums).size))
  const step = (max - min) / effectiveBins
  const bins: NumericBin[] = Array.from({ length: effectiveBins }, (_, i) => {
    const bMin = min + i * step
    const bMax = i === effectiveBins - 1 ? max : min + (i + 1) * step
    const label = PROPORTION_0_1_COLS.has(col)
      ? `${Math.round(bMin * 100)}–${Math.round(bMax * 100)}%`
      : CURRENCY_COLS.has(col)
        ? `${Math.round(bMin)}–${Math.round(bMax)}`
        : `${Number(bMin.toFixed(1))}–${Number(bMax.toFixed(1))}`
    return { min: bMin, max: bMax, label, count: 0 }
  })

  for (const n of nums) {
    const idx = Math.min(effectiveBins - 1, Math.floor((n - min) / step))
    bins[idx].count += 1
  }
  return bins
}

export function buildCategoryFrequencies(
  rows: Array<Record<string, unknown>>,
  col: string,
  limit = 10,
): CategoryFreq[] {
  const map = new Map<string, number>()
  let valid = 0
  for (const r of rows) {
    const v = r[col]
    if (v === null || v === undefined || v === '') continue
    const key = String(v)
    map.set(key, (map.get(key) ?? 0) + 1)
    valid += 1
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([rawValue, count]) => ({
      rawValue,
      label: formatCellDisplay(col, rawValue === 'true' ? true : rawValue === 'false' ? false : rawValue),
      count,
      pct: valid > 0 ? (count / valid) * 100 : 0,
    }))
}
