import type { ArtifactName, Build, BuildStatus } from '../../lib/types'
import { formatThreshold, pluralize } from '../../lib/format'

export type StageKind = 'ai' | 'deterministic'
export type StageState = 'waiting' | 'running' | 'succeeded' | 'failed' | 'not_run'

export interface StageDefinition {
  id: 'requirements' | 'generation' | 'imagery' | 'qa' | 'tests' | 'delivery'
  label: string
  kind: StageKind
  /** What the stage does, in one line. */
  role: string
  /** Backend status while this stage is executing. */
  runningStatus: BuildStatus
  /** Artifact that exists once this stage has finished (backend/factory/pipeline.py). */
  outputArtifact?: ArtifactName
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
    id: 'imagery', label: 'Satellite observations', kind: 'deterministic',
    role: 'Prepares aligned observations for the requested location',
    runningStatus: 'preparing_observations', outputArtifact: 'sources.json',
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
  {
    id: 'delivery', label: 'Application package', kind: 'deterministic',
    role: 'Applies the tested rule and exports a portable dashboard',
    runningStatus: 'packaging_application',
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
      if (spec.analysis_type !== 'ndvi_change') return `${spec.region} · ${spec.visit_limit} visits per run`
      return `${spec.region} · decline ≥ ${formatThreshold(spec.decline_threshold)} · ${pluralize(spec.features.length, 'feature')}`
    }
    case 'generation':
      if (artifacts['monitor_rule.py']) return 'app_config.json + monitor_rule.py'
      return artifacts['vegetation_rule.py'] ? 'app_config.json + vegetation_rule.py' : null
    case 'delivery': return build.status === 'completed' ? 'Dashboard and ZIP ready' : null
    case 'imagery': {
      const src = artifacts['sources.json']
      if (src?.scenes) return `${src.provider} · ${src.scenes.length} observations`
      return src ? `${src.provider} · ${src.valid_pairs} paired zones` : null
    }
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
  const stages = build && build.pipeline_version !== 2
    ? STAGES.filter(s => s.id !== 'imagery' && s.id !== 'delivery')
    : STAGES
  const withSummary = (stage: StageDefinition, state: StageState): StageView => ({
    ...stage,
    state,
    summary: build && state !== 'waiting' ? summarize(stage, build) : null,
  })

  if (!build || build.status === 'pending') return stages.map((s) => withSummary(s, 'waiting'))
  if (build.status === 'completed') return stages.map((s) => withSummary(s, 'succeeded'))

  if (build.status === 'failed') {
    // First stage whose output is missing is where it stopped; if all exist, tests failed.
    const missing = build.failed_stage
      ? stages.findIndex(s => s.runningStatus === build.failed_stage)
      : stages.findIndex(s => s.outputArtifact && build.artifacts[s.outputArtifact] === undefined)
    const failedAt = missing === -1 ? stages.length - 1 : missing
    return stages.map((s, i) =>
      withSummary(s, i < failedAt ? 'succeeded' : i === failedAt ? 'failed' : 'not_run'),
    )
  }

  const runningAt = stages.findIndex((s) => s.runningStatus === build.status)
  return stages.map((s, i) =>
    withSummary(s, i < runningAt ? 'succeeded' : i === runningAt ? 'running' : 'waiting'),
  )
}

const STATUS_LABELS: Record<BuildStatus, string> = {
  pending: 'Queued',
  generating_requirements: 'Extracting requirements',
  generating_application: 'Generating application',
  preparing_observations: 'Preparing satellite observations',
  packaging_application: 'Packaging the application',
  generating_tests: 'Generating tests',
  running_tests: 'Running tests',
  completed: 'Ready',
  failed: 'Failed',
}

export function statusLabel(status: BuildStatus): string {
  return STATUS_LABELS[status] ?? status
}
