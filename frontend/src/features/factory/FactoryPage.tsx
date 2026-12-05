import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../../lib/api'
import { toErrorMessage } from '../../lib/errors'
import { isTerminalStatus } from '../../lib/types'
import { useBuildPolling } from '../../lib/useBuildPolling'
import { ErrorState, LoadingState, PageHeader, Panel } from '../../ui'
import { ArtifactsPanel } from './ArtifactsPanel'
import { BuildHistoryPanel } from './BuildHistoryPanel'
import { BuildOverview } from './BuildOverview'
import { FactoryIntro } from './FactoryIntro'
import { PipelinePanel } from './PipelinePanel'
import { PromptPanel } from './PromptPanel'
import { QaResultsPanel } from './QaResultsPanel'
import { SAMPLE_PROMPTS } from './samplePrompts'
import { useBuildHistory, type BuildHistoryEntry } from './useBuildHistory'

const BUILD_PARAM = 'build'

/**
 * TerraForge factory screen. The active build ID lives in the URL
 * (`/?build=<id>`) so refresh and back-navigation from TerraWatch keep it;
 * without a param we reopen the most recent build from this session.
 */
export function FactoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const history = useBuildHistory()
  const activeId = searchParams.get(BUILD_PARAM) ?? history.entries[0]?.id ?? null
  const activeEntry = history.entries.find((e) => e.id === activeId)

  const [prompt, setPrompt] = useState(() => activeEntry?.prompt ?? SAMPLE_PROMPTS[0].prompt)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { build, error: pollError, isPolling, timedOut, retry } = useBuildPolling(activeId)

  // Only time builds whose non-terminal states we actually observed in this tab.
  const sawRunning = useRef<string | null>(null)
  const { update } = history
  useEffect(() => {
    if (!build) return
    if (!isTerminalStatus(build.status)) {
      sawRunning.current = build.id
      update(build.id, { status: build.status })
      return
    }
    const qa = build.qa_results
    update(build.id, {
      status: build.status,
      threshold: build.specification?.analysis_type === 'ndvi_change' ? build.specification.decline_threshold : undefined,
      passedChecks: qa ? (qa.summary?.passed ?? qa.results.filter((r) => r.passed).length) : undefined,
      totalChecks: qa ? (qa.summary?.total ?? qa.results.length) : undefined,
      ...(sawRunning.current === build.id ? { finishedAt: Date.now() } : {}),
    })
    if (sawRunning.current === build.id) sawRunning.current = null
  }, [build, update])

  const isBuildRunning = activeId !== null && (build ? !isTerminalStatus(build.status) : isPolling)
  const isBusy = isSubmitting || isBuildRunning

  async function startBuild(request: string) {
    const trimmed = request.trim()
    if (!trimmed || isBusy) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const created = await api.createBuild(trimmed)
      history.add({ id: created.id, prompt: trimmed, submittedAt: Date.now(), status: created.status })
      setSearchParams({ [BUILD_PARAM]: created.id })
    } catch (error) {
      setSubmitError(toErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  function selectEntry(entry: BuildHistoryEntry) {
    setPrompt(entry.prompt)
    setSubmitError(null)
    setSearchParams({ [BUILD_PARAM]: entry.id })
  }

  function clearHistory() {
    history.clear()
    setSearchParams({})
  }

  const elapsedMs =
    activeEntry?.finishedAt !== undefined ? activeEntry.finishedAt - activeEntry.submittedAt : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Earth Observation Software Factory"
        title="Turn a customer request into a tested monitoring app"
        description="Build a satellite comparison tool, a seasonal field-visit planner, or a shoreline monitor. Each app can fetch new observations for its saved location."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <PromptPanel prompt={prompt} savedRequest={build?.request} onPromptChange={setPrompt} onSubmit={() => startBuild(prompt)} isBusy={isBusy} />
          <PipelinePanel build={activeId ? build : null} />
          <BuildHistoryPanel
            entries={history.entries}
            activeId={activeId}
            onSelect={selectEntry}
            onClear={clearHistory}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {submitError && <ErrorState title="Could not start the build." error={submitError} />}

          {!activeId && <FactoryIntro />}

          {activeId && !build && (
            <Panel title="Generated application">
              {pollError ? (
                <ErrorState
                  title="Could not load this build."
                  error={pollError}
                  onRetry={retry}
                >
                  <p className="mt-1 text-xs text-ink-400">
                    Check that this build belongs to the running backend.
                  </p>
                </ErrorState>
              ) : (
                <LoadingState label="Waiting for the build API…" />
              )}
            </Panel>
          )}

          {build && build.id === activeId && (
            <>
              <BuildOverview
                build={build}
                elapsedMs={elapsedMs}
                pollError={pollError}
                timedOut={timedOut}
                onRetryPolling={retry}
                onRebuild={() => startBuild(build.request ?? activeEntry?.prompt ?? prompt)}
              />
              <QaResultsPanel build={build} />
              <ArtifactsPanel build={build} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
