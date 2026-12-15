import { motion } from 'motion/react'

interface LabLoaderProps {
  label?: string
  detail?: string
  tone?: 'light' | 'stage'
  className?: string
}

const DOTS = [
  { color: '#b93e18', delay: 0 },
  { color: '#1f6f50', delay: 0.16 },
  { color: '#1d4ed8', delay: 0.32 },
]

export function LabLoader({
  label = 'Cargando…',
  detail,
  tone = 'light',
  className = '',
}: LabLoaderProps) {
  const isStage = tone === 'stage'

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex min-h-[240px] flex-1 flex-col items-center justify-center gap-3 p-6 text-center ${
        isStage ? 'bg-stage text-slate-200' : 'text-ink'
      } ${className}`}
    >
      {/* Kinetic trajectory + 3 bouncing consumer agents */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-2" aria-hidden="true">
          {DOTS.map((dot, idx) => (
            <motion.span
              key={idx}
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: dot.color }}
              animate={{ y: [0, -8, 0], scale: [1, 1.15, 1] }}
              transition={{
                duration: 0.9,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: dot.delay,
              }}
            />
          ))}
        </div>

        {/* Subtle kinetic sole/trajectory bar */}
        <div
          aria-hidden="true"
          className={`relative h-0.5 w-24 overflow-hidden rounded-full ${
            isStage ? 'bg-stage-border' : 'bg-rule'
          }`}
        >
          <motion.span
            className="absolute inset-y-0 w-10 rounded-full bg-signal"
            animate={{ x: [-40, 96] }}
            transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </div>

      <div>
        <div className={`text-xs font-semibold ${isStage ? 'text-panel' : 'text-ink'}`}>{label}</div>
        {detail ? (
          <div className={`mt-0.5 text-xs ${isStage ? 'text-slate-400' : 'text-ink-muted'}`}>
            {detail}
          </div>
        ) : null}
      </div>
    </div>
  )
}
