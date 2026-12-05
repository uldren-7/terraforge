import type { ReactNode } from 'react'

interface PageHeaderProps {
  /** Small label above the title, e.g. "Earth Observation Software Factory". */
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** Right-aligned actions/badges. */
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold tracking-[0.12em] text-accent-400 uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
