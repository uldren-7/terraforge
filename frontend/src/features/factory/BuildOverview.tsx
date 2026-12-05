import { ArrowRight, CheckCircle2, Clock, LoaderCircle, Lock, XCircle } from 'lucide-react'
import { Link } from 'react-router'
import { API_BASE_URL } from '../../lib/config'
import { routes } from '../../app/routes'
import { formatThreshold } from '../../lib/format'
import type { AppFeature, Build, CustomerSpec } from '../../lib/types'
import { Badge, buttonClassName, ErrorState, Panel } from '../../ui'
import { statusLabel } from './pipeline'

const FEATURE_LABELS: Record<AppFeature, string> = {
  image_comparison: 'Imagery comparison',
  change_map: 'Change map',
  inspection_alerts: 'Inspection alerts',
  regional_weather: 'Regional weather estimates',
}

function StatusBadge({ build }: { build: Build }) {
  if (build.status === 'completed') {
    return (
      <Badge tone="success" icon={<CheckCircle2 aria-hidden />}>
        Ready · tests passed
      </Badge>
    )
  }
  if (build.status === 'failed') {
    return (
      <Badge tone="danger" icon={<XCircle aria-hidden />}>
        Failed
      </Badge>
    )
  }
  return (
    <Badge tone="info" icon={<LoaderCircle className="animate-spin" aria-hidden />}>
      {statusLabel(build.status)}
    </Badge>
  )
}

function SpecificationSummary({ spec }: { spec: CustomerSpec }) {
  if (spec.analysis_type !== 'ndvi_change') return (
    <div className="space-y-2 text-sm text-ink-200">
      <h3 className="text-lg font-semibold">{spec.app_name}</h3>
      <p>{spec.audience} · {spec.region}</p>
      <p>{spec.analysis_type === 'surface_water' ? 'Surface water loss in hectares' : 'Repeated seasonal NDVI decline'} · threshold {spec.threshold} · up to {spec.visit_limit} visits per run</p>
      <ul className="list-disc pl-5">{spec.acceptance_criteria.map(c => <li key={c}>{c}</li>)}</ul>
    </div>
  )
  return (
    <div className="grid gap-5 xl:grid-cols-[auto_minmax(0,1fr)]">
      <div className="rounded-md border border-accent-500/30 bg-accent-900/50 px-5 py-4">
        <p className="text-[11px] font-semibold tracking-wider text-accent-400 uppercase">Alert rule</p>
        <p className="mt-1 font-mono text-3xl font-semibold text-ink-100 tabular-nums">
          ΔNDVI ≤ −{formatThreshold(spec.decline_threshold)}
        </p>
        <p className="mt-1 text-xs text-ink-400">Flag a zone when NDVI declines by at least this much (inclusive).</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
        <div>
          <dt className="text-xs text-ink-400">Application</dt>
          <dd className="text-ink-100">{spec.app_name}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-400">Region</dt>
          <dd className="text-ink-100">{spec.region}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-400">Data source</dt>
          <dd className="text-ink-100">Sentinel-2 L2A</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-400">Analysis</dt>
          <dd className="text-ink-100">NDVI change</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-ink-400">Features</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {spec.features.length === 0 && <span className="text-ink-500">None requested</span>}
            {spec.features.map((feature) => (
              <Badge key={feature} tone="accent">
                {FEATURE_LABELS[feature] ?? feature}
              </Badge>
            ))}
          </dd>
        </div>
      </dl>
      {spec.acceptance_criteria.length > 0 && (
        <div className="xl:col-span-2">
          <p className="text-xs text-ink-400">Acceptance criteria (from the Requirements Agent)</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-ink-200 marker:text-ink-500">
            {spec.acceptance_criteria.map((criterion, i) => (
              <li key={i}>{criterion}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function formatElapsed(ms: number): string {
  const seconds = ms / 1000
  return seconds < 60 ? `${seconds.toFixed(1)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`
}

interface BuildOverviewProps {
  build: Build
  /** Browser-observed time from submit to terminal status, if this tab submitted the build. */
  elapsedMs: number | null
  pollError: string | null
  timedOut: boolean
  onRetryPolling: () => void
  onRebuild: () => void
}

export function BuildOverview({ build, elapsedMs, pollError, timedOut, onRetryPolling, onRebuild }: BuildOverviewProps) {
  const spec = build.specification
  const isReady = build.status === 'completed'

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          Generated application
          <span className="font-mono text-xs font-normal text-ink-400">build {build.id}</span>
        </span>
      }
      actions={<StatusBadge build={build} />}
    >
      <div className="flex flex-col gap-5">
        {pollError && (
          <ErrorState title="Lost contact with the build API." error={pollError} onRetry={onRetryPolling} retryLabel="Resume" />
        )}
        {timedOut && (
          <ErrorState
            title="The build is still running after 5 minutes."
            error="Polling stopped so the page does not spin forever. The backend may still finish."
            onRetry={onRetryPolling}
            retryLabel="Keep waiting"
          />
        )}
        {build.status === 'failed' && (
          <ErrorState
            title="The factory stopped this build."
            error={build.error ?? 'No reason was returned.'}
            onRetry={onRebuild}
            retryLabel="Rebuild"
          />
        )}

        {spec ? (
          <SpecificationSummary spec={spec} />
        ) : (
          <p className="text-sm text-ink-400">The specification appears here once the Requirements Agent returns.</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="flex items-center gap-1.5 text-xs text-ink-400">
            {elapsedMs !== null && (
              <>
                <Clock className="size-3.5" aria-hidden />
                Observed build time {formatElapsed(elapsedMs)}
              </>
            )}
          </p>
          {isReady && build.pipeline_version === 2 && (
            <a href={`${API_BASE_URL}/api/app/${build.id}/download`} className={buttonClassName('secondary', 'md')}>
              Download application ZIP
            </a>
          )}
          {isReady ? (
            <Link to={routes.terraWatch(build.id)} className={buttonClassName('primary', 'md')}>
              Open {spec?.app_name ?? 'TerraWatch'} <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-ink-500">
              <Lock className="size-3.5" aria-hidden />
              TerraWatch unlocks when every executed check passes
            </span>
          )}
        </div>
      </div>
    </Panel>
  )
}
