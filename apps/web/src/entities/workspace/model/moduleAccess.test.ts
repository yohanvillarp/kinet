import { describe, expect, it } from 'vitest'
import { getModuleAccess, isScenarioDataset } from './moduleAccess'

describe('Secuencia de habilitación de módulos', () => {
  it('sin población solo habilita Poblaciones y Productos', () => {
    const state = { hasPopulations: false, hasScenarios: false }
    expect(getModuleAccess('poblaciones', state).unlocked).toBe(true)
    expect(getModuleAccess('productos', state).unlocked).toBe(true)
    expect(getModuleAccess('mercado', state).unlocked).toBe(false)
    expect(getModuleAccess('experimentos', state).unlocked).toBe(false)
    expect(getModuleAccess('datos', state).unlocked).toBe(false)
    expect(getModuleAccess('modelos', state).unlocked).toBe(false)
  })

  it('con población y sin escenarios habilita Mercado, Datos y Modelos, pero mantiene Experimentos bloqueado', () => {
    const state = { hasPopulations: true, hasScenarios: false }
    expect(getModuleAccess('mercado', state).unlocked).toBe(true)
    expect(getModuleAccess('datos', state).unlocked).toBe(true)
    expect(getModuleAccess('modelos', state).unlocked).toBe(true)
    expect(getModuleAccess('experimentos', state).unlocked).toBe(false)
    expect(getModuleAccess('experimentos', state).actionTo).toBe('/mercado')
  })

  it('con población y escenarios habilita todos los módulos', () => {
    const state = { hasPopulations: true, hasScenarios: true }
    expect(getModuleAccess('experimentos', state).unlocked).toBe(true)
    expect(isScenarioDataset('decisiones')).toBe(true)
    expect(isScenarioDataset('consumidores')).toBe(false)
  })
})
