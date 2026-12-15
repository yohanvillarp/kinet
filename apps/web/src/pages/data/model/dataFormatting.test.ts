import { describe, expect, it } from 'vitest'
import {
  applyStructuredFilters,
  buildCategoryFrequencies,
  buildNumericHistogram,
  formatCellDisplay,
  type StructuredFilter,
} from './dataFormatting'

describe('dataFormatting', () => {
  it('formatea monedas, porcentajes, categorías y tallas sin alterar valores canónicos', () => {
    expect(formatCellDisplay('precio', 349)).toBe('S/ 349.00')
    expect(formatCellDisplay('sensibilidad_precio', 0.65)).toBe('65.0%')
    expect(formatCellDisplay('tasa_conversion', 23.1)).toBe('23.1%')
    expect(formatCellDisplay('estilo_principal', 'running')).toBe('Running')
    expect(formatCellDisplay('talla', 42)).toBe('EU 42')
    expect(formatCellDisplay('compro', true)).toBe('Sí')
  })

  it('aplica filtros estructurados por categoría e intervalo numérico', () => {
    const rows = [
      { id: 'c-1', genero: 'femenino', edad: 22, presupuesto_calzado: 200 },
      { id: 'c-2', genero: 'femenino', edad: 35, presupuesto_calzado: 420 },
      { id: 'c-3', genero: 'masculino', edad: 34, presupuesto_calzado: 400 },
    ]
    const filters: StructuredFilter[] = [
      { id: 'f1', column: 'genero', kind: 'category', value: 'femenino', label: 'Género: Femenino' },
      { id: 'f2', column: 'edad', kind: 'range', min: 30, max: 40, label: 'Edad: 30–40' },
    ]
    const res = applyStructuredFilters(rows, filters, '')
    expect(res.map((r) => r.id)).toEqual(['c-2'])
  })

  it('genera histogramas numéricos y frecuencias categóricas coherentes', () => {
    const rows = [
      { edad: 20, genero: 'femenino' },
      { edad: 25, genero: 'femenino' },
      { edad: 40, genero: 'masculino' },
      { edad: 55, genero: 'femenino' },
    ]
    const bins = buildNumericHistogram(rows, 'edad', 4)
    expect(bins.reduce((s, b) => s + b.count, 0)).toBe(4)

    const freqs = buildCategoryFrequencies(rows, 'genero')
    expect(freqs[0]).toMatchObject({ rawValue: 'femenino', count: 3 })
  })
})
