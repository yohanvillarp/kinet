import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { dismissToast, subscribeToasts, type ToastItem, type ToastTone } from './toastStore'

const DOT_COLORS: Record<ToastTone, string> = {
  success: 'bg-data-teal',
  info: 'bg-data-cobalt',
  error: 'bg-signal',
}

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  useEffect(() => subscribeToasts(setToasts), [])

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="pointer-events-auto flex items-start justify-between gap-2.5 rounded-lg border border-rule bg-panel/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-xs"
          >
            <div className="flex min-w-0 items-start gap-2">
              <span
                className={`mt-1 h-2 w-2 shrink-0 rounded-full ${DOT_COLORS[t.tone]}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="font-medium text-ink">{t.message}</div>
                {t.detail ? <div className="mt-0.5 truncate text-ink-muted">{t.detail}</div> : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Cerrar notificación"
              className="shrink-0 rounded p-0.5 text-ink-muted hover:bg-tray hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
