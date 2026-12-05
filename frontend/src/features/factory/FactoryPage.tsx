import { useState, type FormEvent } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '../../app/routes'
import { api } from '../../lib/api'
import { toErrorMessage } from '../../lib/errors'
import { BUILD_REQUEST_MAX_LENGTH } from '../../lib/types'
import { useBuildPolling } from '../../lib/useBuildPolling'
import { MOCK_PROMPT_010 } from '../../mocks/fixtures'
import { Badge, Button, buttonClassName, ErrorState, LoadingState, PageHeader, Panel } from '../../ui'

/**
 * FOUNDATION ENTRY POINT — owned by Claude Code (src/features/factory/).
 * Minimal working flow to prove the shared foundation end to end:
 * prompt → POST /api/build → poll GET /api/build/{id} → Open TerraWatch.
 * The full factory UI (pipeline, artifacts, QA evidence) replaces this.
 */
export function FactoryPage() {
  const [prompt, setPrompt] = useState(MOCK_PROMPT_010)
  const [buildId, setBuildId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { build, error: pollError, isPolling, retry } = useBuildPolling(buildId)

  const trimmed = prompt.trim()
  const isBusy = isSubmitting || isPolling

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!trimmed || isBusy) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const created = await api.createBuild(trimmed)
      setBuildId(created.id)
    } catch (error) {
      setSubmitError(toErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Earth Observation Software Factory"
        title="Describe the monitoring app your customer needs"
        description="TerraForge turns a customer request into a tested satellite-intelligence application."
      />

      <Panel title="Customer request">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="prompt" className="sr-only">
            Customer request
          </label>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={BUILD_REQUEST_MAX_LENGTH}
            rows={4}
            className="w-full resize-y rounded-md border border-line bg-ink-950 p-3 text-sm leading-6 text-ink-100 placeholder:text-ink-500 focus:border-accent-500"
          />
          <div className="flex items-center justify-end">
            <Button type="submit" isLoading={isBusy} disabled={!trimmed} icon={<Sparkles className="size-4" aria-hidden />}>
              Generate application
            </Button>
          </div>
        </form>
      </Panel>

      <Panel title="Build">
        {submitError && <ErrorState title="Could not start the build." error={submitError} />}
        {pollError && <ErrorState title="Lost contact with the build." error={pollError} onRetry={retry} />}
        {!buildId && !submitError && <p className="text-sm text-ink-400">No build yet.</p>}
        {buildId && !build && !pollError && <LoadingState label="Waiting for build status…" />}
        {build && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-mono text-xs text-ink-400">{build.id}</span>
            <Badge tone={build.status === 'completed' ? 'success' : build.status === 'failed' ? 'danger' : 'info'}>
              {build.status}
            </Badge>
            {build.error && <span className="text-danger-400">{build.error}</span>}
            {build.status === 'completed' && (
              <Link to={routes.terraWatch(build.id)} className={buttonClassName('primary', 'sm', 'ml-auto')}>
                Open TerraWatch <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        )}
      </Panel>
    </div>
  )
}
