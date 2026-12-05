import type { ArtifactName, Build, BuildStatus } from '../../lib/types'
import { formatThreshold, pluralize } from '../../lib/format'

export type StageKind = 'ai' | 'deterministic'
export type StageState = 'waiting' | 'running' | 'succeeded' | 'failed' | 'not_run'

export interface StageDefinition {
  id: 'requirements' | 'generation' | 'qa' | 'tests'
  label: string
  kind: StageKind
  /** What the stage does, in one line. */
  role: string
  /** Backend status while this stage is executing. */
  runningStatus: BuildStatus
  /** Artifact that exists once this stage has finished (backend/factory/pipeline.py). */
  outputArtifact: ArtifactName
}

export const STAGES: readonly StageDefinition[] = [
  {
    id: 'requirements',
    label: 'Requirements Agent',
    kind: 'ai',
    role: 'Turns the request into a validated specification',
    runningStatus: 'generating_requirements',
    outputArtifact: 'requirements.json',
  },
  {
    id: 'generation',
    label: 'Application Generator',
    kind: 'deterministic',
    role: 'Renders config and alert rule from a trusted template',
    runningStatus: 'generating_application',
    outputArtifact: 'vegetation_rule.py',
  },
  {
    id: 'qa',
    label: 'QA Agent',
    kind: 'ai',
    role: 'Proposes acceptance test cases from the specification',
    runningStatus: 'generating_tests',
    outputArtifact: 'test_cases.json',
  },
  {
    id: 'tests',
    label: 'Test Runner',
    kind: 'deterministic',
    role: 'Executes baseline and agent cases against the generated rule',
    runningStatus: 'running_tests',
    outputArtifact: 'qa_results.json',
  },
]

export interface StageView extends StageDefinition {
  state: StageState
  /** Factual summary built from artifacts that actually exist; null when nothing to report. */
  summary: string | null
}

function summarize(stage: StageDefinition, build: Build): string | null {
  const { artifacts } = build
  switch (stage.id) {
    case 'requirements': {
      const spec = artifacts['requirements.json']
      if (!spec) return null
      return `${spec.region} · decline ≥ ${formatThreshold(spec.decline_threshold)} · ${pluralize(spec.features.length, 'feature')}`
    }
    case 'generation':
      return artifacts['vegetation_rule.py'] ? 'app_config.json + vegetation_rule.py' : null
    case 'qa': {
      const cases = artifacts['test_cases.json']
      return cases ? `${pluralize(cases.length, 'case')} proposed` : null
    }
    case 'tests': {
      const qa = artifacts['qa_results.json']
      if (!qa) return null
      const passed = qa.summary?.passed ?? qa.results.filter((r) => r.passed).length
      const total = qa.summary?.total ?? qa.results.length
      return `${passed}/${total} executed checks passed`
    }
  }
}

/**
 * Derive per-stage state from the backend's single `status` field plus which
 * artifacts exist. The backend runs stages strictly in order, so this is a
 * faithful reading of real progress — nothing here advances on a timer.
 */
export function deriveStages(build: Build | null): StageView[] {
  const withSummary = (stage: StageDefinition, state: StageState): StageView => ({
    ...stage,
    state,
    summary: build && state !== 'waiting' ? summarize(stage, build) : null,
  })

  if (!build || build.status === 'pending') return STAGES.map((s) => withSummary(s, 'waiting'))
  if (build.status === 'completed') return STAGES.map((s) => withSummary(s, 'succeeded'))

  if (build.status === 'failed') {
    // First stage whose output is missing is where it stopped; if all exist, tests failed.
    const missing = STAGES.findIndex((s) => build.artifacts[s.outputArtifact] === undefined)
    const failedAt = missing === -1 ? STAGES.length - 1 : missing
    return STAGES.map((s, i) =>
      withSummary(s, i < failedAt ? 'succeeded' : i === failedAt ? 'failed' : 'not_run'),
    )
  }

  const runningAt = STAGES.findIndex((s) => s.runningStatus === build.status)
  return STAGES.map((s, i) =>
    withSummary(s, i < runningAt ? 'succeeded' : i === runningAt ? 'running' : 'waiting'),
  )
}

const STATUS_LABELS: Record<BuildStatus, string> = {
  pending: 'Queued',
  generating_requirements: 'Extracting requirements',
  generating_application: 'Generating application',
  generating_tests: 'Generating tests',
  running_tests: 'Running tests',
  completed: 'Ready',
  failed: 'Failed',
}

export function statusLabel(status: BuildStatus): string {
  return STATUS_LABELS[status] ?? status
}
