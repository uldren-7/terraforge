import { ArrowRight, History } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '../../app/routes'
import { cn } from '../../lib/cn'
import { formatThreshold, shortId } from '../../lib/format'
import { Badge, Button, Panel } from '../../ui'
import { statusLabel } from './pipeline'
import type { BuildHistoryEntry } from './useBuildHistory'

interface BuildHistoryPanelProps {
  entries: BuildHistoryEntry[]
  activeId: string | null
  onSelect: (entry: BuildHistoryEntry) => void
  onClear: () => void
}

function statusTone(entry: BuildHistoryEntry) {
  if (entry.status === 'completed') return 'success' as const
  if (entry.status === 'failed') return 'danger' as const
  return 'info' as const
}

export function BuildHistoryPanel({ entries, activeId, onSelect, onClear }: BuildHistoryPanelProps) {
  if (entries.length === 0) return null
  return (
    <Panel
      title="Builds this session"
      description="Compare revisions. Each build keeps its own generated rule and analysis."
      actions={
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear
        </Button>
      }
      flush
    >
      <ul className="divide-y divide-line">
        {entries.map((entry, index) => {
          const isActive = entry.id === activeId
          const previous = entries[index + 1]
          const thresholdChanged =
            previous?.threshold !== undefined && entry.threshold !== undefined && previous.threshold !== entry.threshold
          return (
            <li key={entry.id} className={cn('flex items-center gap-3 px-5 py-3', isActive && 'bg-ink-850')}>
              <History className="size-4 shrink-0 text-ink-500" aria-hidden />
              <button
                type="button"
                onClick={() => onSelect(entry)}
                aria-current={isActive || undefined}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-ink-200">{shortId(entry.id)}</span>
                  <Badge tone={statusTone(entry)}>{entry.status ? statusLabel(entry.status) : 'Submitted'}</Badge>
                  {entry.threshold !== undefined && (
                    <span className="font-mono text-[11px] text-ink-300">
                      threshold {formatThreshold(entry.threshold)}
                      {thresholdChanged && (
                        <span className="ml-1 text-accent-300">(was {formatThreshold(previous?.threshold)})</span>
                      )}
                    </span>
                  )}
                  {entry.totalChecks !== undefined && (
                    <span className="text-[11px] text-ink-400">
                      {entry.passedChecks}/{entry.totalChecks} checks
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-500">{entry.prompt}</span>
              </button>
              {entry.status === 'completed' && (
                <Link
                  to={routes.terraWatch(entry.id)}
                  className="flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-xs text-accent-300 hover:bg-ink-800"
                  aria-label={`Open TerraWatch for build ${shortId(entry.id)}`}
                >
                  Open <ArrowRight className="size-3" aria-hidden />
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
