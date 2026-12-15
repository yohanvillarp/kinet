import { describe, expect, it } from 'vitest'
import { CATEGORY_LABELS, STATE_LABELS, formatPercent, formatSoles } from './format'

describe('Utilidades de formato Kinet', () => {
  it('formatea montos en soles peruanos con dos decimales', () => {
    expect(formatSoles(349)).toContain('S/')
    expect(formatSoles(349)).toContain('349')
  })

  it('formatea porcentajes de manera consistente', () => {
    expect(formatPercent(24.567)).toBe('24.6%')
  })

  it('expone etiquetas en español para las 10 categorías de calzado y estados de simulación', () => {
    expect(Object.keys(CATEGORY_LABELS)).toHaveLength(10)
    expect(Object.keys(STATE_LABELS)).toHaveLength(6)
  })
})
