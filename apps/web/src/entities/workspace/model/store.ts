import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { MLAlgorithm } from '@/shared/api'

export interface LabMLPreferences {
  algorithms: MLAlgorithm[]
  testSize: number
  seed: number
  knnK: number
  treeDepth: number
  logisticC: number
  useCv: boolean
}

export interface LabPreferences {
  marketSpeedMs: number
  marketAdReach: number
  marketAdInfluence: number
  marketShowConfig: boolean
  marketStepByScenario: Record<string, number>
  experimentsViewMode: 'unificado' | 'dual'
  dataExploreMode: 'tabla' | 'distribuciones' | 'correlaciones'
  mlConfig: LabMLPreferences
}

export const DEFAULT_LAB_PREFERENCES: LabPreferences = {
  marketSpeedMs: 1000,
  marketAdReach: 0.45,
  marketAdInfluence: 0.25,
  marketShowConfig: true,
  marketStepByScenario: {},
  experimentsViewMode: 'unificado',
  dataExploreMode: 'tabla',
  mlConfig: {
    algorithms: ['dummy', 'logistic_regression', 'knn', 'decision_tree'],
    testSize: 0.25,
    seed: 42,
    knnK: 7,
    treeDepth: 6,
    logisticC: 1.0,
    useCv: true,
  },
}

interface WorkspaceState {
  activePopulationId: string | null
  activeScenarioId: string | null
  compareScenarioId: string | null
  selectedConsumerId: string | null
  preferences: LabPreferences
  setActivePopulationId: (id: string | null) => void
  setActiveScenarioId: (id: string | null) => void
  setCompareScenarioId: (id: string | null) => void
  setSelectedConsumerId: (id: string | null) => void
  updatePreferences: (patch: Partial<Omit<LabPreferences, 'mlConfig'>>) => void
  setMarketScenarioStep: (scenarioId: string, step: number) => void
  clearMarketScenarioStep: (scenarioId: string) => void
  updateMlConfig: (patch: Partial<LabMLPreferences>) => void
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      activePopulationId: null,
      activeScenarioId: null,
      compareScenarioId: null,
      selectedConsumerId: null,
      preferences: DEFAULT_LAB_PREFERENCES,
      setActivePopulationId: (activePopulationId) =>
        set((state) => {
          if (state.activePopulationId === activePopulationId) {
            return { selectedConsumerId: null }
          }
          // Switching or regenerating population must clear stale scenarios from previous populations
          return {
            activePopulationId,
            activeScenarioId: null,
            compareScenarioId: null,
            selectedConsumerId: null,
          }
        }),
      setActiveScenarioId: (activeScenarioId) => set({ activeScenarioId }),
      setCompareScenarioId: (compareScenarioId) => set({ compareScenarioId }),
      setSelectedConsumerId: (selectedConsumerId) => set({ selectedConsumerId }),
      updatePreferences: (patch) =>
        set((state) => ({
          preferences: { ...state.preferences, ...patch },
        })),
      setMarketScenarioStep: (scenarioId, step) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            marketStepByScenario: {
              ...state.preferences.marketStepByScenario,
              [scenarioId]: Math.max(0, Math.min(4, step)),
            },
          },
        })),
      clearMarketScenarioStep: (scenarioId) =>
        set((state) => {
          const next = { ...state.preferences.marketStepByScenario }
          delete next[scenarioId]
          return {
            preferences: {
              ...state.preferences,
              marketStepByScenario: next,
            },
          }
        }),
      updateMlConfig: (patch) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            mlConfig: { ...state.preferences.mlConfig, ...patch },
          },
        })),
    }),
    {
      name: 'kinet-laboratory-context',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ activePopulationId, activeScenarioId, compareScenarioId, preferences }) => ({
        activePopulationId,
        activeScenarioId,
        compareScenarioId,
        preferences,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<WorkspaceState> | undefined) ?? {}
        return {
          ...currentState,
          ...persisted,
          preferences: {
            ...DEFAULT_LAB_PREFERENCES,
            ...(persisted.preferences ?? {}),
            marketStepByScenario: {
              ...(persisted.preferences?.marketStepByScenario ?? {}),
            },
            mlConfig: {
              ...DEFAULT_LAB_PREFERENCES.mlConfig,
              ...(persisted.preferences?.mlConfig ?? {}),
            },
          },
        }
      },
    },
  ),
)
