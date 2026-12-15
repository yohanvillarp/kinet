import { useState } from 'react'
import { motion } from 'motion/react'
import { ChevronDown, ChevronRight, PlayCircle, RefreshCw, Trash2, X } from 'lucide-react'
import type { PopulationConfig, PopulationListItem } from '@/shared/api'
import { formatSoles } from '@/shared/lib'

interface ConfigDrawerProps {
  draftConfig: PopulationConfig
  hasPendingChanges: boolean
  presets?: Record<string, PopulationConfig>
  savedPopulations: PopulationListItem[]
  activePopulationId: string | null
  isGenerating: boolean
  isLoadingDemo: boolean
  errorMessage: string | null
  onChangeConfig: (next: PopulationConfig) => void
  onGenerate: () => void
  onLoadDemo: () => void
  onSelectSaved: (id: string) => void
  onDeleteSaved: (id: string) => void
  onClose: () => void
}

export function ConfigDrawer({
  draftConfig,
  hasPendingChanges,
  presets,
  savedPopulations,
  activePopulationId,
  isGenerating,
  isLoadingDemo,
  errorMessage,
  onChangeConfig,
  onGenerate,
  onLoadDemo,
  onSelectSaved,
  onDeleteSaved,
  onClose,
}: ConfigDrawerProps) {
  const [openSection, setOpenSection] = useState<'basico' | 'demografia' | 'avanzado' | 'guardadas'>('basico')

  const toggleSection = (key: 'basico' | 'demografia' | 'avanzado' | 'guardadas') => {
    setOpenSection((prev) => (prev === key ? 'basico' : key))
  }

  return (
    <motion.aside
      initial={{ x: -320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -320, opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Configuración de población"
      className="absolute top-14 bottom-3 left-3 z-30 flex w-[310px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-lg border border-rule bg-panel shadow-md"
    >
      <div className="flex items-center justify-between border-b border-rule px-3.5 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-ink">Configuración de población</h2>
          {hasPendingChanges ? (
            <span className="text-xs font-medium text-data-ochre">Cambios pendientes sin aplicar</span>
          ) : (
            <span className="text-xs text-ink-muted">Sincronizada con la población activa</span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de configuración"
          className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-3 text-xs">
        {/* Section 1: Basic & Presets */}
        <div className="rounded border border-rule bg-surface">
          <button
            type="button"
            onClick={() => toggleSection('basico')}
            className="flex w-full items-center justify-between px-3 py-2 font-semibold text-ink"
          >
            <span>Supuestos base y tamaño</span>
            {openSection === 'basico' ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {openSection === 'basico' ? (
            <div className="flex flex-col gap-2.5 border-t border-rule px-3 py-2.5">
              <div className="grid grid-cols-3 gap-1 rounded bg-tray p-0.5">
                {(['general', 'joven', 'deportivo'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      const p = presets?.[key]
                      if (p) onChangeConfig(p)
                    }}
                    className={`rounded px-2 py-1 font-medium capitalize ${
                      draftConfig.preset === key ? 'bg-panel text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-medium text-ink">Nombre</span>
                <input
                  type="text"
                  value={draftConfig.nombre}
                  onChange={(e) => onChangeConfig({ ...draftConfig, nombre: e.target.value, preset: 'personalizado' })}
                  className="rounded border border-rule bg-panel px-2.5 py-1.5 text-xs text-ink"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-ink">Tamaño (n)</span>
                  <input
                    type="number"
                    min={20}
                    max={5000}
                    step={10}
                    value={draftConfig.tamano}
                    onChange={(e) =>
                      onChangeConfig({ ...draftConfig, tamano: Number(e.target.value) || 20, preset: 'personalizado' })
                    }
                    className="font-data rounded border border-rule bg-panel px-2 py-1.5 text-xs"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-ink">Semilla</span>
                  <input
                    type="number"
                    min={0}
                    value={draftConfig.semilla}
                    onChange={(e) =>
                      onChangeConfig({ ...draftConfig, semilla: Number(e.target.value) || 0, preset: 'personalizado' })
                    }
                    className="font-data rounded border border-rule bg-panel px-2 py-1.5 text-xs"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="text-ink-muted">Escala:</span>
                {[20, 260, 1000, 3000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeConfig({ ...draftConfig, tamano: n, preset: 'personalizado' })}
                    className={`font-data rounded border px-2 py-0.5 ${
                      draftConfig.tamano === n
                        ? 'border-stage bg-stage text-panel'
                        : 'border-rule bg-panel text-ink hover:bg-tray'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Section 2: Demographics & Income */}
        <div className="rounded border border-rule bg-surface">
          <button
            type="button"
            onClick={() => toggleSection('demografia')}
            className="flex w-full items-center justify-between px-3 py-2 font-semibold text-ink"
          >
            <span>Demografía, ingresos y precio</span>
            {openSection === 'demografia' ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {openSection === 'demografia' ? (
            <div className="flex flex-col gap-2.5 border-t border-rule px-3 py-2.5">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">Edad media</span>
                  <span className="font-data text-ink-muted">{draftConfig.edad_media} años</span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={60}
                  value={draftConfig.edad_media}
                  onChange={(e) =>
                    onChangeConfig({ ...draftConfig, edad_media: Number(e.target.value), preset: 'personalizado' })
                  }
                  className="accent-signal"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">Ingreso mediano</span>
                  <span className="font-data text-ink-muted">{formatSoles(draftConfig.ingreso_mediano)}</span>
                </div>
                <input
                  type="range"
                  min={1200}
                  max={10000}
                  step={100}
                  value={draftConfig.ingreso_mediano}
                  onChange={(e) =>
                    onChangeConfig({ ...draftConfig, ingreso_mediano: Number(e.target.value), preset: 'personalizado' })
                  }
                  className="accent-signal"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">Sensibilidad al precio</span>
                  <span className="font-data text-ink-muted">
                    {Math.round(draftConfig.sensibilidad_precio_media * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={draftConfig.sensibilidad_precio_media}
                  onChange={(e) =>
                    onChangeConfig({
                      ...draftConfig,
                      sensibilidad_precio_media: Number(e.target.value),
                      preset: 'personalizado',
                    })
                  }
                  className="accent-signal"
                />
              </label>
            </div>
          ) : null}
        </div>

        {/* Section 3: Advanced distributions */}
        <div className="rounded border border-rule bg-surface">
          <button
            type="button"
            onClick={() => toggleSection('avanzado')}
            className="flex w-full items-center justify-between px-3 py-2 font-semibold text-ink"
          >
            <span>Distribuciones avanzadas</span>
            {openSection === 'avanzado' ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {openSection === 'avanzado' ? (
            <div className="flex flex-col gap-2.5 border-t border-rule px-3 py-2.5">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span>Dispersión de edad (DE)</span>
                  <span className="font-data">{draftConfig.edad_desviacion} años</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={20}
                  step={0.5}
                  value={draftConfig.edad_desviacion}
                  onChange={(e) =>
                    onChangeConfig({ ...draftConfig, edad_desviacion: Number(e.target.value), preset: 'personalizado' })
                  }
                  className="accent-signal"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span>Proporción femenina</span>
                  <span className="font-data">{Math.round(draftConfig.distribucion_genero.femenino * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={draftConfig.distribucion_genero.femenino}
                  onChange={(e) => {
                    const fem = Number(e.target.value)
                    const nb = draftConfig.distribucion_genero.no_binario
                    const masc = Math.max(0.05, Number((1 - fem - nb).toFixed(2)))
                    onChangeConfig({
                      ...draftConfig,
                      preset: 'personalizado',
                      distribucion_genero: { femenino: fem, masculino: masc, no_binario: nb },
                    })
                  }}
                  className="accent-signal"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span>Dispersión de ingresos</span>
                  <span className="font-data">{draftConfig.dispersion_ingreso.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.85}
                  step={0.05}
                  value={draftConfig.dispersion_ingreso}
                  onChange={(e) =>
                    onChangeConfig({
                      ...draftConfig,
                      dispersion_ingreso: Number(e.target.value),
                      preset: 'personalizado',
                    })
                  }
                  className="accent-signal"
                />
              </label>
            </div>
          ) : null}
        </div>

        {/* Section 4: Saved populations */}
        <div className="rounded border border-rule bg-surface">
          <button
            type="button"
            onClick={() => toggleSection('guardadas')}
            className="flex w-full items-center justify-between px-3 py-2 font-semibold text-ink"
          >
            <span>Poblaciones guardadas ({savedPopulations.length})</span>
            {openSection === 'guardadas' ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {openSection === 'guardadas' ? (
            <div className="border-t border-rule p-2">
              {savedPopulations.length > 0 ? (
                <ul className="flex max-h-44 flex-col gap-1 overflow-y-auto">
                  {savedPopulations.map((item) => {
                    const isActive = item.id === activePopulationId
                    return (
                      <li key={item.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectSaved(item.id)}
                          className={`flex-1 truncate rounded px-2 py-1.5 text-left ${
                            isActive ? 'bg-stage text-panel' : 'text-ink hover:bg-tray'
                          }`}
                        >
                          <div className="truncate font-medium">{item.nombre}</div>
                          <div className="font-data opacity-75">
                            n={item.tamano} · #{item.semilla}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${item.nombre}`}
                          onClick={() => onDeleteSaved(item.id)}
                          className="rounded p-1 text-ink-muted hover:bg-tray hover:text-signal-deep"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="p-2 text-ink-muted">Sin poblaciones guardadas todavía.</p>
              )}
            </div>
          ) : null}
        </div>

        {errorMessage ? <p className="text-signal-deep">{errorMessage}</p> : null}
      </div>

      {/* Footer actions */}
      <div className="flex flex-col gap-2 border-t border-rule bg-surface p-3">
        <button
          type="button"
          disabled={isGenerating}
          onClick={onGenerate}
          className="inline-flex items-center justify-center gap-2 rounded bg-signal px-3 py-2 text-xs font-medium text-panel hover:bg-signal-deep disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          {isGenerating
            ? 'Generando...'
            : hasPendingChanges
              ? 'Aplicar y generar población'
              : 'Generar población'}
        </button>

        <button
          type="button"
          disabled={isLoadingDemo}
          onClick={onLoadDemo}
          className="inline-flex items-center justify-center gap-1.5 rounded border border-rule bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-tray disabled:opacity-50"
        >
          <PlayCircle className="h-3.5 w-3.5 text-signal" />
          {isLoadingDemo ? 'Cargando demo...' : 'Cargar demostración reproducible'}
        </button>
      </div>
    </motion.aside>
  )
}
