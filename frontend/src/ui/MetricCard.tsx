import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type Tone = 'neutral' | 'accent' | 'danger' | 'warning'

const VALUE_TONES: Record<Tone, string> = {
  neutral: 'text-ink-100',
  accent: 'text-accent-300',
  danger: 'text-danger-400',
  warning: 'text-warning-400',
}

interface MetricCardProps {
  label: string
  /** Only show values that come from real data or are directly counted from it. */
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: Tone
  className?: string
}

export function MetricCard({ label, value, hint, icon, tone = 'neutral', className }: MetricCardProps) {
  return (
    <div className={cn('rounded-panel border border-line bg-ink-900 px-4 py-3.5', className)}>
      <div className="flex items-center justify-between gap-2 text-xs text-ink-400">
        <span>{label}</span>
        {icon && (
          <span className="text-ink-500 [&_svg]:size-4" aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <div className={cn('mt-1.5 font-mono text-2xl font-semibold tabular-nums', VALUE_TONES[tone])}>{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-400">{hint}</div>}
    </div>
  )
}
