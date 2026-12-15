import type { Consumer, ConsumerOutcome } from '@/shared/api'

export type DiffCohort = 'solo_b' | 'solo_a' | 'ambos' | 'ninguno'
export type DiffFilter = 'todos' | 'cambios' | DiffCohort

export interface AlignedConsumerDiff {
  id: string
  consumer: Consumer | null
  outcomeA: ConsumerOutcome
  outcomeB: ConsumerOutcome | null
  boughtA: boolean
  boughtB: boolean
  changed: boolean
  cohort: DiffCohort
}

export interface DiffCohortCounts {
  total: number
  cambios: number
  solo_b: number
  solo_a: number
  ambos: number
  ninguno: number
}

export const COHORT_META: Record<
  DiffCohort,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  solo_b: {
    label: 'Solo en B',
    shortLabel: 'Ganados (B)',
    color: '#b93e18',
    description: 'No compraron en A y pasaron a comprar en B',
  },
  solo_a: {
    label: 'Solo en A',
    shortLabel: 'Perdidos (A)',
    color: '#1d4ed8',
    description: 'Compraron en A y dejaron de comprar en B',
  },
  ambos: {
    label: 'En ambos',
    shortLabel: 'Fieles',
    color: '#1f6f50',
    description: 'Mantuvieron la compra en ambos escenarios',
  },
  ninguno: {
    label: 'En ninguno',
    shortLabel: 'Sin compra',
    color: '#64748b',
    description: 'No compraron en ninguno de los dos escenarios',
  },
}

export function alignScenarioOutcomes(
  outcomesA: ConsumerOutcome[],
  outcomesB: ConsumerOutcome[],
  consumers: Consumer[],
): { rows: AlignedConsumerDiff[]; counts: DiffCohortCounts } {
  const mapB = new Map(outcomesB.map((o) => [o.consumidor_id, o]))
  const mapConsumers = new Map(consumers.map((c) => [c.id, c]))

  const rows: AlignedConsumerDiff[] = []
  const counts: DiffCohortCounts = {
    total: 0,
    cambios: 0,
    solo_b: 0,
    solo_a: 0,
    ambos: 0,
    ninguno: 0,
  }

  for (const outcomeA of outcomesA) {
    const outcomeB = mapB.get(outcomeA.consumidor_id) ?? null
    const boughtA = outcomeA.compro
    const boughtB = outcomeB?.compro ?? false

    let cohort: DiffCohort
    if (!boughtA && boughtB) {
      cohort = 'solo_b'
      counts.solo_b += 1
      counts.cambios += 1
    } else if (boughtA && !boughtB) {
      cohort = 'solo_a'
      counts.solo_a += 1
      counts.cambios += 1
    } else if (boughtA && boughtB) {
      cohort = 'ambos'
      counts.ambos += 1
    } else {
      cohort = 'ninguno'
      counts.ninguno += 1
    }

    counts.total += 1
    rows.push({
      id: outcomeA.consumidor_id,
      consumer: mapConsumers.get(outcomeA.consumidor_id) ?? null,
      outcomeA,
      outcomeB,
      boughtA,
      boughtB,
      changed: cohort === 'solo_b' || cohort === 'solo_a',
      cohort,
    })
  }

  return { rows, counts }
}

export function matchesDiffFilter(row: AlignedConsumerDiff, filter: DiffFilter): boolean {
  if (filter === 'todos') return true
  if (filter === 'cambios') return row.changed
  return row.cohort === filter
}
