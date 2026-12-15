import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  compact?: boolean
  tone?: 'light' | 'stage'
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  tone = 'light',
  className = '',
}: EmptyStateProps) {
  const isStage = tone === 'stage'

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed text-center ${
        isStage
          ? 'border-stage-border bg-stage text-slate-200'
          : 'border-rule bg-panel text-ink'
      } ${compact ? 'px-4 py-6' : 'min-h-[320px] flex-1 px-6 py-12'} ${className}`}
    >
      <div
        className={`flex items-center justify-center rounded-lg border ${
          compact ? 'h-9 w-9' : 'h-12 w-12'
        } ${
          isStage
            ? 'border-stage-border bg-stage-elevated text-slate-300'
            : 'border-rule bg-surface text-ink-muted'
        }`}
      >
        <Icon className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      </div>
      <h2 className={`font-semibold ${compact ? 'mt-2.5 text-xs' : 'mt-3.5 text-sm'} ${isStage ? 'text-panel' : 'text-ink'}`}>
        {title}
      </h2>
      <p
        className={`mt-1 max-w-sm text-xs leading-relaxed ${
          isStage ? 'text-slate-400' : 'text-ink-muted'
        }`}
      >
        {description}
      </p>
      {action ? <div className={compact ? 'mt-3' : 'mt-4'}>{action}</div> : null}
    </div>
  )
}
