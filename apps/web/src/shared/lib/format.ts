export function formatSoles(value: number): string {
  return `S/ ${value.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`
}

export const CATEGORY_LABELS: Record<string, string> = {
  deportivo: 'Deportivo',
  running: 'Running',
  casual: 'Casual',
  urbano: 'Urbano',
  formal: 'Formal',
  outdoor: 'Outdoor',
  botas: 'Botas',
  sandalias: 'Sandalias',
  trabajo: 'Calzado de trabajo',
  especializado: 'Especializado',
}

export const GENDER_LABELS: Record<string, string> = {
  femenino: 'Femenino',
  masculino: 'Masculino',
  no_binario: 'No binario',
}

export const CHANNEL_LABELS: Record<string, string> = {
  tienda_fisica: 'Tienda física',
  comercio_electronico: 'Comercio electrónico',
  marketplace: 'Marketplace',
  omnicanal: 'Omnicanal',
}

export const FREQUENCY_LABELS: Record<string, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
}

export const STATE_LABELS: Record<string, string> = {
  sin_exposicion: 'Sin exposición',
  expuesto: 'Expuesto',
  interesado: 'Interesado',
  considerando: 'Considerando',
  compra: 'Compra realizada',
  abandono: 'Compra abandonada',
}

export const STATE_COLORS: Record<string, string> = {
  sin_exposicion: '#94a3b8',
  expuesto: '#64748b',
  interesado: '#0f766e',
  considerando: '#1d4ed8',
  compra: '#c84b24',
  abandono: '#b45309',
}

export const LIFESTYLE_LABELS: Record<string, string> = {
  urbano: 'Urbano',
  deportivo: 'Deportivo',
  oficina: 'Oficina',
  outdoor: 'Outdoor',
  operativo: 'Operativo',
}
