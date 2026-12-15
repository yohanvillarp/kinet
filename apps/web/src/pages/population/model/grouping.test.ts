import { describe, expect, it } from 'vitest'
import type { Consumer } from '@/shared/api'
import { classifyConsumer, computeGroupSummaries } from './grouping'

const SAMPLE: Consumer[] = [
  {
    id: 'c-0001',
    nombre_completo: 'Camila Quispe Flores',
    dni: '41234567',
    edad: 22,
    genero: 'femenino',
    ocupacion: 'Estudiante',
    ingreso_mensual: 1800,
    presupuesto_calzado: 220,
    talla: 38,
    estilo_principal: 'running',
    preferencias_estilo: ['running', 'urbano', 'casual'],
    estilo_vida: 'deportivo',
    actividades: ['Carrera 5K'],
    frecuencia_compra: 'alta',
    sensibilidad_precio: 0.75,
    importancia_comodidad: 0.88,
    importancia_durabilidad: 0.7,
    importancia_diseno: 0.65,
    importancia_marca: 0.5,
    canal_preferido: 'comercio_electronico',
  },
  {
    id: 'c-0002',
    nombre_completo: 'Diego Rojas Mendoza',
    dni: '48765432',
    edad: 41,
    genero: 'masculino',
    ocupacion: 'Ingeniero',
    ingreso_mensual: 6200,
    presupuesto_calzado: 540,
    talla: 42,
    estilo_principal: 'formal',
    preferencias_estilo: ['formal', 'casual', 'botas'],
    estilo_vida: 'oficina',
    actividades: ['Oficina'],
    frecuencia_compra: 'media',
    sensibilidad_precio: 0.32,
    importancia_comodidad: 0.72,
    importancia_durabilidad: 0.85,
    importancia_diseno: 0.8,
    importancia_marca: 0.6,
    canal_preferido: 'tienda_fisica',
  },
]

describe('Agrupación canónica del Laboratorio de Población', () => {
  it('clasifica consistentemente por edad, ingresos, calzado y sensibilidad', () => {
    const emptyOutcomes = new Map()
    expect(classifyConsumer(SAMPLE[0], 'edad', emptyOutcomes).key).toBe('18-24')
    expect(classifyConsumer(SAMPLE[1], 'edad', emptyOutcomes).key).toBe('35-44')
    expect(classifyConsumer(SAMPLE[0], 'ingresos', emptyOutcomes).key).toBe('bajo')
    expect(classifyConsumer(SAMPLE[1], 'ingresos', emptyOutcomes).key).toBe('alto')
    expect(classifyConsumer(SAMPLE[0], 'sensibilidad', emptyOutcomes).key).toBe('alta')
    expect(classifyConsumer(SAMPLE[1], 'sensibilidad', emptyOutcomes).key).toBe('baja')
  })

  it('calcula resúmenes de grupos con conteo total exacto igual a n', () => {
    const groups = computeGroupSummaries(SAMPLE, 'estilo', new Map())
    expect(groups).toHaveLength(2)
    expect(groups.reduce((acc, g) => acc + g.count, 0)).toBe(SAMPLE.length)
  })
})
