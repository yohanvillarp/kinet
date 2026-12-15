import { describe, expect, it } from 'vitest'
import type { ConsumerOutcome } from '@/shared/api'
import { alignScenarioOutcomes, matchesDiffFilter } from './diffModel'

function makeOutcome(id: string, compro: boolean): ConsumerOutcome {
  return {
    consumidor_id: id,
    estado_final: compro ? 'compra' : 'abandono',
    producto_id: compro ? 'prod-1' : null,
    categoria_producto: compro ? 'running' : null,
    precio_efectivo: compro ? 250 : null,
    costo_unitario: compro ? 110 : null,
    margen: compro ? 140 : null,
    compro,
    expuesto_publicidad: true,
    puntaje_afinidad: 0.6,
    probabilidad_compra: compro ? 0.72 : 0.28,
  }
}

describe('alignScenarioOutcomes', () => {
  it('clasifica exactamente ganados (solo B), perdidos (solo A), fieles y sin compra', () => {
    const outcomesA = [
      makeOutcome('c-0001', false),
      makeOutcome('c-0002', true),
      makeOutcome('c-0003', true),
      makeOutcome('c-0004', false),
    ]
    const outcomesB = [
      makeOutcome('c-0001', true),
      makeOutcome('c-0002', false),
      makeOutcome('c-0003', true),
      makeOutcome('c-0004', false),
    ]

    const { rows, counts } = alignScenarioOutcomes(outcomesA, outcomesB, [])
    expect(counts).toEqual({
      total: 4,
      cambios: 2,
      solo_b: 1,
      solo_a: 1,
      ambos: 1,
      ninguno: 1,
    })

    const onlyChanges = rows.filter((r) => matchesDiffFilter(r, 'cambios'))
    expect(onlyChanges.map((r) => r.id)).toEqual(['c-0001', 'c-0002'])
    expect(onlyChanges.map((r) => r.cohort)).toEqual(['solo_b', 'solo_a'])
  })
})
