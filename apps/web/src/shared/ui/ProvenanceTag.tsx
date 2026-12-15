import { cn } from '@/shared/lib'

type ProvenanceKind = 'sintetico' | 'simulado' | 'prediccion'

const CONFIG: Record<ProvenanceKind, { label: string; dotClass: string; textClass: string }> = {
  sintetico: {
    label: 'Dato sintético',
    dotClass: 'bg-data-teal',
    textClass: 'text-data-teal',
  },
  simulado: {
    label: 'Resultado simulado',
    dotClass: 'bg-data-cobalt',
    textClass: 'text-data-cobalt',
  },
  prediccion: {
    label: 'Predicción ML',
    dotClass: 'bg-data-plum',
    textClass: 'text-data-plum',
  },
}

interface ProvenanceTagProps {
  kind: ProvenanceKind
  detail?: string
  className?: string
}

export function ProvenanceTag({ kind, detail, className }: ProvenanceTagProps) {
  const cfg = CONFIG[kind]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium tracking-normal',
        cfg.textClass,
        className,
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', cfg.dotClass)} aria-hidden="true" />
      <span>{cfg.label}</span>
      {detail ? <span className="font-data text-ink-muted">· {detail}</span> : null}
    </span>
  )
}
