import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-3 py-16">
      <h1 className="font-display text-2xl font-semibold">No encontramos esta página</h1>
      <p className="text-sm text-ink-muted">La dirección no corresponde a un espacio disponible. Revisa el enlace o vuelve al inicio del laboratorio.</p>
      <Link to="/" className="mt-2 w-fit rounded bg-stage px-3 py-2 text-sm font-medium text-panel hover:bg-ink">Ir al inicio</Link>
    </section>
  )
}
