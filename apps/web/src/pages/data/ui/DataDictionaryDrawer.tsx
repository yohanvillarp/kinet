import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Search, X } from 'lucide-react'
import type { DataDictionaryEntry } from '@/shared/api'
import { READABLE_COLUMNS, TEMPORAL_ORIGIN_LABELS } from '../model/dataFormatting'

interface DataDictionaryDrawerProps {
  open: boolean
  onClose: () => void
  datasetLabel: string
  dictionary: DataDictionaryEntry[]
  missingByColumn: Record<string, number>
}

export function DataDictionaryDrawer({
  open,
  onClose,
  datasetLabel,
  dictionary,
  missingByColumn,
}: DataDictionaryDrawerProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return dictionary
    return dictionary.filter((d) => {
      const readable = (READABLE_COLUMNS[d.columna] ?? d.columna).toLowerCase()
      return (
        readable.includes(q) ||
        d.columna.toLowerCase().includes(q) ||
        d.significado.toLowerCase().includes(q)
      )
    })
  }, [dictionary, query])

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          key="data-dictionary-drawer"
          initial={{ x: 460, opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 460, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 34 }}
          aria-label="Diccionario de datos"
          className="absolute top-0 right-0 bottom-0 z-30 flex w-[460px] max-w-[94vw] flex-col border-l border-rule bg-panel shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-rule px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Diccionario de datos</h2>
              <p className="text-xs text-ink-muted">
                {datasetLabel} · {dictionary.length} variables
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar diccionario de datos"
              className="rounded p-1 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="border-b border-rule px-4 py-2.5">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar variable o significado…"
                className="w-full rounded border border-rule bg-surface py-1.5 pr-3 pl-8 text-xs text-ink"
              />
            </label>
          </div>

          <div className="flex-1 overflow-y-auto p-4 text-xs">
            <ul className="divide-y divide-rule">
              {filtered.map((entry) => (
                <li key={entry.columna} className="py-3 first:pt-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-ink">
                      {READABLE_COLUMNS[entry.columna] ?? entry.columna}
                    </span>
                    <span className="font-data text-[11px] text-ink-muted">{entry.columna}</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-ink-muted">{entry.significado}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                    <span>
                      {entry.tipo_dato} · {entry.unidad}
                    </span>
                    <span className="font-medium text-data-teal">
                      {TEMPORAL_ORIGIN_LABELS[entry.origen] ?? entry.origen}
                    </span>
                    <span className="font-data">Faltantes: {missingByColumn[entry.columna] ?? 0}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  )
}
