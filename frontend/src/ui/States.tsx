import type { ReactNode } from 'react'
import { AlertTriangle, Inbox, LoaderCircle, RotateCcw } from 'lucide-react'
import { cn } from '../lib/cn'
import { toErrorMessage } from '../lib/errors'
import { Button } from './Button'

interface LoadingStateProps {
  /** Say what is loading, e.g. "Loading analysis…". Never imply progress we cannot measure. */
  label: string
  className?: string
}

export function LoadingState({ label, className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex items-center justify-center gap-2.5 py-10 text-sm text-ink-400', className)}
    >
      <LoaderCircle className="size-4 animate-spin text-accent-400" aria-hidden />
      {label}
    </div>
  )
}

interface ErrorStateProps {
  title: string
  /** An Error/ApiError or a message string. */
  error?: unknown
  onRetry?: () => void
  retryLabel?: string
  className?: string
  children?: ReactNode
}

export function ErrorState({ title, error, onRetry, retryLabel = 'Try again', className, children }: ErrorStateProps) {
  const message = typeof error === 'string' ? error : error ? toErrorMessage(error) : null
  return (
    <div
      role="alert"
      className={cn('rounded-md border border-danger-400/30 bg-danger-900/60 px-4 py-3.5 text-sm', className)}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink-100">{title}</p>
          {message && <p className="mt-1 break-words text-ink-300">{message}</p>}
          {children}
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} icon={<RotateCcw className="size-3.5" aria-hidden />}>
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  )
}

interface EmptyStateProps {
  title: string
  children?: ReactNode
  icon?: ReactNode
  className?: string
}

export function EmptyState({ title, children, icon, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      <span className="text-ink-500 [&_svg]:size-6" aria-hidden>
        {icon ?? <Inbox />}
      </span>
      <p className="text-sm font-medium text-ink-200">{title}</p>
      {children && <div className="max-w-md text-xs leading-5 text-ink-400">{children}</div>}
    </div>
  )
}
