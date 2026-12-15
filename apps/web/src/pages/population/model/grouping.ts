import type { Consumer, ConsumerOutcome } from '@/shared/api'
import { CATEGORY_LABELS, GENDER_LABELS, STATE_LABELS } from '@/shared/lib'

export type GroupByMode =
  | 'completa'
  | 'genero'
  | 'edad'
  | 'ingresos'
  | 'estilo'
  | 'sensibilidad'
  | 'comportamiento'

export type RepresentationMode = 'auto' | 'figuras' | 'puntos' | 'agregado'

export interface GroupSummary {
  key: string
  label: string
  count: number
  color: string
  avgBudget: number
  avgIncome: number
  avgAge: number
}

// Harmonic, colorblind-safe, non-stereotypical palette with strong contrast on #f7f8fa canvas
export const LAB_PALETTE = [
  '#1e6b52', // botanical forest
  '#b8421b', // terracotta signal
  '#2457a7', // studio cobalt
  '#9a5b13', // warm ochre
  '#6d3b9e', // muted plum
  '#2d7a78', // deep teal
  '#8c3b5e', // mineral berry
  '#4f6b2a', // olive moss
  '#475569', // slate stone
  '#b36a24', // burnt sienna
]

export const BEHAVIOR_COLORS: Record<string, string> = {
  sin_exposicion: '#64748b',
  expuesto: '#475569',
  interesado: '#1e6b52',
  considerando: '#2457a7',
  compra: '#b8421b',
  abandono: '#9a5b13',
}

export function classifyConsumer(
  consumer: Consumer,
  mode: GroupByMode,
  outcomeMap: Map<string, ConsumerOutcome>,
): { key: string; label: string } {
  switch (mode) {
    case 'completa':
      return { key: 'todos', label: 'Población completa' }
    case 'genero':
      return { key: consumer.genero, label: GENDER_LABELS[consumer.genero] ?? consumer.genero }
    case 'edad': {
      if (consumer.edad < 25) return { key: '18-24', label: '18–24 años' }
      if (consumer.edad < 35) return { key: '25-34', label: '25–34 años' }
      if (consumer.edad < 45) return { key: '35-44', label: '35–44 años' }
      if (consumer.edad < 55) return { key: '45-54', label: '45–54 años' }
      return { key: '55+', label: '55+ años' }
    }
    case 'ingresos': {
      if (consumer.ingreso_mensual < 2000) return { key: 'bajo', label: '< S/ 2,000' }
      if (consumer.ingreso_mensual < 3500) return { key: 'medio', label: 'S/ 2,000–3,499' }
      if (consumer.ingreso_mensual < 5500) return { key: 'medio_alto', label: 'S/ 3,500–5,499' }
      return { key: 'alto', label: '≥ S/ 5,500' }
    }
    case 'estilo':
      return {
        key: consumer.estilo_principal,
        label: CATEGORY_LABELS[consumer.estilo_principal] ?? consumer.estilo_principal,
      }
    case 'sensibilidad': {
      if (consumer.sensibilidad_precio < 0.4) return { key: 'baja', label: 'Sensibilidad baja' }
      if (consumer.sensibilidad_precio < 0.7) return { key: 'media', label: 'Sensibilidad media' }
      return { key: 'alta', label: 'Sensibilidad alta' }
    }
    case 'comportamiento': {
      const outcome = outcomeMap.get(consumer.id)
      const state = outcome?.estado_final ?? 'sin_exposicion'
      return { key: state, label: STATE_LABELS[state] ?? state }
    }
  }
}

const ORDERED_KEYS: Partial<Record<GroupByMode, string[]>> = {
  genero: ['femenino', 'masculino', 'no_binario'],
  edad: ['18-24', '25-34', '35-44', '45-54', '55+'],
  ingresos: ['bajo', 'medio', 'medio_alto', 'alto'],
  sensibilidad: ['baja', 'media', 'alta'],
  comportamiento: ['sin_exposicion', 'expuesto', 'interesado', 'considerando', 'compra', 'abandono'],
}

export function computeGroupSummaries(
  consumers: Consumer[],
  mode: GroupByMode,
  outcomeMap: Map<string, ConsumerOutcome>,
): GroupSummary[] {
  const agg = new Map<
    string,
    { key: string; label: string; count: number; sumBudget: number; sumIncome: number; sumAge: number }
  >()

  for (const c of consumers) {
    const info = classifyConsumer(c, mode, outcomeMap)
    const entry = agg.get(info.key)
    if (entry) {
      entry.count += 1
      entry.sumBudget += c.presupuesto_calzado
      entry.sumIncome += c.ingreso_mensual
      entry.sumAge += c.edad
    } else {
      agg.set(info.key, {
        key: info.key,
        label: info.label,
        count: 1,
        sumBudget: c.presupuesto_calzado,
        sumIncome: c.ingreso_mensual,
        sumAge: c.edad,
      })
    }
  }

  const order = ORDERED_KEYS[mode]
  const rawList = Array.from(agg.values()).sort((a, b) => {
    if (order) {
      const ia = order.indexOf(a.key)
      const ib = order.indexOf(b.key)
      if (ia !== -1 && ib !== -1) return ia - ib
    }
    return b.count - a.count
  })

  return rawList.map((item, idx) => ({
    key: item.key,
    label: item.label,
    count: item.count,
    color:
      mode === 'comportamiento'
        ? (BEHAVIOR_COLORS[item.key] ?? LAB_PALETTE[idx % LAB_PALETTE.length])
        : LAB_PALETTE[idx % LAB_PALETTE.length],
    avgBudget: item.sumBudget / Math.max(item.count, 1),
    avgIncome: item.sumIncome / Math.max(item.count, 1),
    avgAge: item.sumAge / Math.max(item.count, 1),
  }))
}
