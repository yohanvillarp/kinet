export type LabModuleKey =
  | 'poblaciones'
  | 'productos'
  | 'mercado'
  | 'experimentos'
  | 'datos'
  | 'modelos'

export interface ModuleAccessState {
  unlocked: boolean
  reason: string | null
  actionTo: string | null
  actionLabel: string | null
}

export interface LabReadiness {
  hasPopulations: boolean
  hasScenarios: boolean
}

export function getModuleAccess(
  moduleKey: LabModuleKey,
  readiness: LabReadiness,
): ModuleAccessState {
  const { hasPopulations, hasScenarios } = readiness

  switch (moduleKey) {
    case 'poblaciones':
    case 'productos':
      return { unlocked: true, reason: null, actionTo: null, actionLabel: null }

    case 'mercado':
      if (!hasPopulations) {
        return {
          unlocked: false,
          reason: 'Genera primero una población de consumidores para habilitar el simulador de mercado.',
          actionTo: '/poblaciones',
          actionLabel: 'Ir a poblaciones',
        }
      }
      return { unlocked: true, reason: null, actionTo: null, actionLabel: null }

    case 'experimentos':
      if (!hasPopulations) {
        return {
          unlocked: false,
          reason: 'Genera una población y ejecuta una simulación en Mercado para comparar escenarios.',
          actionTo: '/poblaciones',
          actionLabel: 'Ir a poblaciones',
        }
      }
      if (!hasScenarios) {
        return {
          unlocked: false,
          reason: 'Ejecuta al menos una simulación en Mercado para habilitar la comparación de escenarios A / B.',
          actionTo: '/mercado',
          actionLabel: 'Ir a mercado',
        }
      }
      return { unlocked: true, reason: null, actionTo: null, actionLabel: null }

    case 'datos':
      if (!hasPopulations) {
        return {
          unlocked: false,
          reason: 'Genera primero una población para explorar datasets y estadísticas.',
          actionTo: '/poblaciones',
          actionLabel: 'Ir a poblaciones',
        }
      }
      return { unlocked: true, reason: null, actionTo: null, actionLabel: null }

    case 'modelos':
      if (!hasPopulations) {
        return {
          unlocked: false,
          reason: 'Genera primero una población para entrenar modelos predictivos en Scikit-learn.',
          actionTo: '/poblaciones',
          actionLabel: 'Ir a poblaciones',
        }
      }
      return { unlocked: true, reason: null, actionTo: null, actionLabel: null }
  }
}

export function isScenarioDataset(dataset: string): boolean {
  return (
    dataset === 'exposicion' ||
    dataset === 'interacciones' ||
    dataset === 'decisiones' ||
    dataset === 'transacciones' ||
    dataset === 'resultados'
  )
}
