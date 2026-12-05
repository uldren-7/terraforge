import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'agent'

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line-strong bg-ink-850 text-ink-300',
  accent: 'border-accent-500/40 bg-accent-900 text-accent-300',
  success: 'border-success-400/40 bg-success-900 text-success-400',
  warning: 'border-warning-400/40 bg-warning-900 text-warning-400',
  danger: 'border-danger-400/40 bg-danger-900 text-danger-400',
  info: 'border-info-400/40 bg-info-900 text-info-400',
  agent: 'border-agent-400/40 bg-agent-900 text-agent-400',
}

interface BadgeProps {
  tone?: BadgeTone
  /** Icon element (lucide-react). Always keep text alongside it. */
  icon?: ReactNode
  children: ReactNode
  className?: string
  title?: string
}

/** Compact status label: icon + text, colour is never the only signal. */
export function Badge({ tone = 'neutral', icon, children, className, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap [&_svg]:size-3',
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}
