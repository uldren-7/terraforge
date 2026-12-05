import { Bot, Check, Circle, Cog, LoaderCircle, Minus, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import type { Build } from '../../lib/types'
import { Badge, Panel } from '../../ui'
import { deriveStages, type StageState, type StageView } from './pipeline'

const STATE_TEXT: Record<StageState, string> = {
  waiting: 'Waiting',
  running: 'Running',
  succeeded: 'Done',
  failed: 'Failed',
  not_run: 'Not run',
}

function StateIcon({ state }: { state: StageState }) {
  const base = 'flex size-7 shrink-0 items-center justify-center rounded-full border [&_svg]:size-3.5'
  switch (state) {
    case 'succeeded':
      return (
        <span className={cn(base, 'border-success-400/50 bg-success-900 text-success-400')}>
          <Check aria-hidden />
        </span>
      )
    case 'running':
      return (
        <span className={cn(base, 'border-accent-400/60 bg-accent-900 text-accent-300')}>
          <LoaderCircle className="animate-spin" aria-hidden />
        </span>
      )
    case 'failed':
      return (
        <span className={cn(base, 'border-danger-400/60 bg-danger-900 text-danger-400')}>
          <X aria-hidden />
        </span>
      )
    case 'not_run':
      return (
        <span className={cn(base, 'border-line bg-ink-900 text-ink-500')}>
          <Minus aria-hidden />
        </span>
      )
    default:
      return (
        <span className={cn(base, 'border-line bg-ink-900 text-ink-600')}>
          <Circle aria-hidden />
        </span>
      )
  }
}

function StageRow({ stage, isLast }: { stage: StageView; isLast: boolean }) {
  const isAi = stage.kind === 'ai'
  return (
    <li className="relative flex gap-3.5 pb-5 last:pb-0">
      {!isLast && (
        <span
          aria-hidden
          className={cn(
            'absolute top-8 bottom-1 left-3.5 w-px',
            stage.state === 'succeeded' ? 'bg-success-400/40' : 'bg-line',
          )}
        />
      )}
      <StateIcon state={stage.state} />
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('text-sm font-medium', stage.state === 'waiting' ? 'text-ink-400' : 'text-ink-100')}>
            {stage.label}
          </span>
          <Badge tone={isAi ? 'agent' : 'neutral'} icon={isAi ? <Bot aria-hidden /> : <Cog aria-hidden />}>
            {isAi ? 'AI agent' : 'Deterministic'}
          </Badge>
          <span
            className={cn(
              'ml-auto text-[11px] font-medium',
              stage.state === 'failed' && 'text-danger-400',
              stage.state === 'running' && 'text-accent-300',
              stage.state === 'succeeded' && 'text-success-400',
              (stage.state === 'waiting' || stage.state === 'not_run') && 'text-ink-500',
            )}
          >
            {STATE_TEXT[stage.state]}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-ink-400">{stage.role}</p>
        {stage.summary && <p className="mt-1 font-mono text-[11px] text-ink-300">{stage.summary}</p>}
      </div>
    </li>
  )
}

interface PipelinePanelProps {
  build: Build | null
}

export function PipelinePanel({ build }: PipelinePanelProps) {
  const stages = deriveStages(build)
  return (
    <Panel
      title="Factory pipeline"
      description="Live status from the build API. Stages run in order; fast stages can finish between polls."
    >
      <ol aria-label="Pipeline stages" aria-live="polite">
        {stages.map((stage, i) => (
          <StageRow key={stage.id} stage={stage} isLast={i === stages.length - 1} />
        ))}
      </ol>
    </Panel>
  )
}
