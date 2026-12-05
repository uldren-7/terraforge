import type { FormEvent } from 'react'
import { Database, Sparkles } from 'lucide-react'
import { IS_MOCK } from '../../lib/config'
import { cn } from '../../lib/cn'
import { BUILD_REQUEST_MAX_LENGTH } from '../../lib/types'
import { Button, Panel } from '../../ui'
import { SAMPLE_PROMPTS } from './samplePrompts'

interface PromptPanelProps {
  prompt: string
  savedRequest?: string | null
  onPromptChange: (value: string) => void
  onSubmit: () => void
  /** True while a request is being sent or a build is still running. */
  isBusy: boolean
}

export function PromptPanel({ prompt, savedRequest, onPromptChange, onSubmit, isBusy }: PromptPanelProps) {
  const length = prompt.trim().length
  const isEmpty = length === 0

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isEmpty && !isBusy) onSubmit()
  }

  return (
    <Panel
      title="Customer request"
      description="Plain-language requirements from the customer. Edit freely, then generate."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sample requests">
          {savedRequest && savedRequest !== prompt && (
            <Button type="button" size="sm" variant="secondary" onClick={() => onPromptChange(savedRequest)}>Use this build’s request</Button>
          )}
          {SAMPLE_PROMPTS.filter(sample => !IS_MOCK || !sample.liveOnly).map((sample) => {
            const isActive = sample.prompt === prompt
            return (
              <button
                key={sample.label}
                type="button"
                onClick={() => onPromptChange(sample.prompt)}
                aria-pressed={isActive}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'border-accent-500/50 bg-accent-900 text-accent-300'
                    : 'border-line text-ink-400 hover:border-line-strong hover:text-ink-200',
                )}
              >
                {sample.label}
              </button>
            )
          })}
        </div>

        <label htmlFor="customer-request" className="sr-only">
          Customer request
        </label>
        <textarea
          id="customer-request"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          maxLength={BUILD_REQUEST_MAX_LENGTH}
          rows={6}
          aria-describedby="request-help"
          placeholder="e.g. Build TerraWatch for our field team in Ganmaru and flag NDVI declines of at least 0.10…"
          className="w-full resize-y rounded-md border border-line bg-ink-950 px-3.5 py-3 text-sm leading-6 text-ink-100 placeholder:text-ink-500 focus:border-accent-500 focus:outline-none"
        />

        <div id="request-help" className="flex items-start gap-2 text-xs leading-5 text-ink-400">
          <Database className="mt-0.5 size-3.5 shrink-0 text-ink-500" aria-hidden />
          <span>
            Enter a place and country, or a field pin such as “pin 34.895, 135.704”. New sites cover a 500 m square. Choose observation dates inside the generated app. For ongoing review, request a seasonal field planner or a shoreline monitor with saved decisions.
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className={cn('font-mono text-[11px]', length > BUILD_REQUEST_MAX_LENGTH * 0.9 ? 'text-warning-400' : 'text-ink-500')}>
            {length}/{BUILD_REQUEST_MAX_LENGTH}
          </span>
          <Button
            type="submit"
            isLoading={isBusy}
            disabled={isEmpty}
            icon={<Sparkles className="size-4" aria-hidden />}
          >
            {isBusy ? 'Building…' : 'Generate application'}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
