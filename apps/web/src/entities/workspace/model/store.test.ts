import { describe, expect, it } from 'vitest'
import { useWorkspaceStore } from './store'

describe('Workspace store', () => {
  it('mantiene el contexto de laboratorio y limpia escenarios y consumidor al cambiar de población', () => {
    const store = useWorkspaceStore.getState()
    store.setActivePopulationId('pop-1')
    store.setActiveScenarioId('esc-1')
    store.setCompareScenarioId('esc-2')
    store.setSelectedConsumerId('c-0001')

    expect(useWorkspaceStore.getState().activePopulationId).toBe('pop-1')
    expect(useWorkspaceStore.getState().activeScenarioId).toBe('esc-1')
    expect(useWorkspaceStore.getState().compareScenarioId).toBe('esc-2')
    expect(useWorkspaceStore.getState().selectedConsumerId).toBe('c-0001')

    useWorkspaceStore.getState().setActivePopulationId('pop-2')
    expect(useWorkspaceStore.getState().activePopulationId).toBe('pop-2')
    expect(useWorkspaceStore.getState().activeScenarioId).toBeNull()
    expect(useWorkspaceStore.getState().compareScenarioId).toBeNull()
    expect(useWorkspaceStore.getState().selectedConsumerId).toBeNull()
  })

  it('guarda preferencias de mercado, exploración y configuración ML', () => {
    useWorkspaceStore.getState().updatePreferences({
      marketSpeedMs: 500,
      marketAdReach: 0.7,
      experimentsViewMode: 'dual',
      dataExploreMode: 'distribuciones',
    })
    useWorkspaceStore.getState().updateMlConfig({ testSize: 0.3, knnK: 9, useCv: false })

    const prefs = useWorkspaceStore.getState().preferences
    expect(prefs.marketSpeedMs).toBe(500)
    expect(prefs.marketAdReach).toBe(0.7)
    expect(prefs.experimentsViewMode).toBe('dual')
    expect(prefs.dataExploreMode).toBe('distribuciones')
    expect(prefs.mlConfig.testSize).toBe(0.3)
    expect(prefs.mlConfig.knnK).toBe(9)
    expect(prefs.mlConfig.useCv).toBe(false)
  })
})
