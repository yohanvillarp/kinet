export type ToastTone = 'success' | 'info' | 'error'

export interface ToastItem {
  id: number
  message: string
  detail?: string
  tone: ToastTone
}

type Listener = (items: ToastItem[]) => void

let seq = 0
let items: ToastItem[] = []
const listeners = new Set<Listener>()

function emit() {
  for (const fn of listeners) fn(items)
}

export function subscribeToasts(fn: Listener): () => void {
  listeners.add(fn)
  fn(items)
  return () => {
    listeners.delete(fn)
  }
}

export function notify(input: { message: string; detail?: string; tone?: ToastTone }) {
  const id = ++seq
  const item: ToastItem = {
    id,
    message: input.message,
    detail: input.detail,
    tone: input.tone ?? 'success',
  }
  items = [...items.slice(-2), item]
  emit()

  window.setTimeout(() => {
    dismissToast(id)
  }, 3600)
}

export function dismissToast(id: number) {
  if (!items.some((t) => t.id === id)) return
  items = items.filter((t) => t.id !== id)
  emit()
}
