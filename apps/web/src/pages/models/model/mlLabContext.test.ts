import { describe, expect, it } from 'vitest'
import type { MLModelMetrics } from '@/shared/api'
import { detectStatisticalFindings, selectRecommendedModel } from './mlLabContext'

function makeModel(overrides: Partial<MLModelMetrics>): MLModelMetrics {
  return {
    modelo_id: 'ml-1',
    estudio: 'compra_binaria',
    algoritmo: 'logistic_regression',
    etiqueta_algoritmo: 'Regresión logística',
    accuracy: 0.78,
    precision_ponderada: 0.76,
    recall_ponderado: 0.78,
    f1_ponderado: 0.76,
    f1_macro: 0.68,
    matriz_confusion: [
      [10, 5],
      [4, 41],
    ],
    etiquetas: ['compra', 'no_compra'],
    distribucion_clases: { compra: 60, no_compra: 200 },
    tamano_entrenamiento: 195,
    tamano_prueba: 65,
    tiempo_entrenamiento_ms: 12,
    cv_f1_macro_media: 0.67,
    cv_f1_macro_desviacion: 0.04,
    metricas_por_clase: {
      compra: { precision: 0.71, recall: 0.66, f1: 0.68, soporte: 15 },
      no_compra: { precision: 0.89, recall: 0.91, f1: 0.9, soporte: 50 },
    },
    registros_prueba: [],
    ids_entrenamiento: [],
    ids_prueba: [],
    advertencias: [],
    columnas_variables: ['edad', 'presupuesto_calzado'],
    columnas_excluidas: ['consumidor_id'],
    creado_en: '2026-12-15T00:00:00Z',
    ...overrides,
  }
}

describe('mlLabContext', () => {
  it('recomienda por CV F1 macro y evita declarar superioridad en diferencias menores a 2 pp', () => {
    const dummy = makeModel({
      modelo_id: 'ml-dummy',
      algoritmo: 'dummy',
      etiqueta_algoritmo: 'Línea base',
      cv_f1_macro_media: 0.43,
    })
    const log = makeModel({
      modelo_id: 'ml-log',
      algoritmo: 'logistic_regression',
      etiqueta_algoritmo: 'Regresión logística',
      cv_f1_macro_media: 0.68,
    })
    const knn = makeModel({
      modelo_id: 'ml-knn',
      algoritmo: 'knn',
      etiqueta_algoritmo: 'KNN',
      cv_f1_macro_media: 0.67,
    })

    const closeRec = selectRecommendedModel([dummy, log, knn])
    expect(closeRec.basis).toBe('cv')
    expect(closeRec.conclusive).toBe(false)

    const clearKnn = makeModel({ ...knn, cv_f1_macro_media: 0.59 })
    const clearRec = selectRecommendedModel([dummy, log, clearKnn])
    expect(clearRec.conclusive).toBe(true)
    expect(clearRec.model?.modelo_id).toBe('ml-log')
  })

  it('detecta modelos que no identifican compradores y rendimiento inferior a la línea base', () => {
    const dummy = makeModel({
      modelo_id: 'ml-dummy',
      algoritmo: 'dummy',
      etiqueta_algoritmo: 'Línea base',
      cv_f1_macro_media: 0.45,
    })
    const badTree = makeModel({
      modelo_id: 'ml-tree',
      algoritmo: 'decision_tree',
      etiqueta_algoritmo: 'Árbol de decisión',
      cv_f1_macro_media: 0.42,
      metricas_por_clase: {
        compra: { precision: 0, recall: 0, f1: 0, soporte: 15 },
        no_compra: { precision: 0.77, recall: 1.0, f1: 0.87, soporte: 50 },
      },
    })

    const findings = detectStatisticalFindings([dummy, badTree], badTree)
    expect(findings.some((f) => f.id === 'no-buyers')).toBe(true)
    expect(findings.some((f) => f.id === 'below-dummy')).toBe(true)
  })
})
