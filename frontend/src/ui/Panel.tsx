import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

interface PanelProps {
  title?: ReactNode
  /** Short supporting line under the title. */
  description?: ReactNode
  /** Right-aligned header content (badges, buttons). */
  actions?: ReactNode
  children: ReactNode
  className?: string
  /** Remove body padding, e.g. for tables and maps that run edge to edge. */
  flush?: boolean
  /** Accessible region label when there is no visible title. */
  'aria-label'?: string
}

/** Standard bordered surface used for every content block. */
export function Panel({ title, description, actions, children, className, flush, ...rest }: PanelProps) {
  const hasHeader = title || description || actions
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-panel border border-line bg-ink-900 shadow-panel',
        className,
      )}
      aria-label={rest['aria-label']}
    >
      {hasHeader && (
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-ink-400">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn('min-w-0 flex-1', !flush && 'p-5')}>{children}</div>
    </section>
  )
}
