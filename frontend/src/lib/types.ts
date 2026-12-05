/**
 * Shared API contract types for the TerraForge backend.
 *
 * Source of truth: the backend implementation on `feature/factory`
 * (backend/main.py, backend/schemas.py, backend/analysis.py,
 * backend/factory/runner.py), its README "Frontend contract" section and
 * docs/api-examples.json. This replaces the earlier proposed v1 contract in
 * docs/context/TERRAFORGE_PROJECT_CONTEXT.md §6.
 *
 * Anything marked UNCONFIRMED is not yet guaranteed by the backend or the
 * satellite-data teammate. Do not build behaviour that depends on it without
 * checking FRONTEND_STATUS.md first.
 */

/* ------------------------------------------------------------------ */
/* Build lifecycle                                                     */
/* ------------------------------------------------------------------ */

/** Exact values written by backend/factory/pipeline.py. Builds run in this order. */
export type BuildStatus =
  | 'pending'
  | 'generating_requirements'
  | 'generating_application'
  | 'preparing_observations'
  | 'packaging_application'
  | 'generating_tests'
  | 'running_tests'
  | 'completed'
  | 'failed'

export const TERMINAL_BUILD_STATUSES: readonly BuildStatus[] = ['completed', 'failed']

export function isTerminalStatus(status: BuildStatus): boolean {
  return TERMINAL_BUILD_STATUSES.includes(status)
}

/** POST /api/build body. Backend limits: 1–4000 chars after trimming. */
export interface BuildRequest {
  request: string
}

export const BUILD_REQUEST_MAX_LENGTH = 4000

/** POST /api/build → 202 */
export interface BuildCreated {
  id: string
  status: 'pending'
}

export type AppFeature = 'image_comparison' | 'change_map' | 'inspection_alerts' | 'regional_weather'

/** requirements.json — produced by the Requirements Agent, validated by Pydantic. */
export interface Specification {
  audience?: string | null
  app_name: string
  region: string
  data_source: 'sentinel-2'
  analysis_type: 'ndvi_change'
  /** Positive decline magnitude, e.g. 0.1 means "delta <= -0.1 raises an alert". (0, 2] */
  decline_threshold: number
  features: AppFeature[]
  acceptance_criteria: string[]
}

/** app_config.json and GET /api/app/{id}. */
export interface MonitorSpec {
  analysis_type: 'surface_water' | 'seasonal_vegetation'
  region: string
  app_name: string
  audience: string
  threshold: number
  visit_limit: number
  as_of: string | null
  acceptance_criteria: string[]
}
export type CustomerSpec = Specification | MonitorSpec
export type AppConfig = CustomerSpec & { build_id: string }
export interface Periods { earlier_start: string; earlier_end: string; later_start: string; later_end: string }
export interface Comparison { key: string; periods: Periods; earlier: string; later: string }

/** test_cases.json — one case proposed by the QA Agent. */
export interface TestCase {
  description: string
  earlier: number
  later: number
  expected_alert: boolean
}

/** "fixed" = deterministic baseline case, "agent" = proposed by the QA Agent. */
export type QaCaseSource = 'fixed' | 'agent'

/** One executed QA case (backend/factory/runner.py). */
export interface QaResult extends TestCase {
  source: QaCaseSource
  expected_delta: number
  actual_delta: number
  actual_alert: boolean
  passed: boolean
}

export interface QaSummary {
  total: number
  passed: number
  failed: number
}

/** qa_results.json. `summary` is missing on builds created before backend commit 0522f5d. */
export interface QaResults {
  passed: boolean
  summary?: QaSummary
  results: (QaResult | MonitorQaResult)[]
}

export interface MonitorQaResult {
  description: string
  source: QaCaseSource
  losses: (number | null)[]
  expected: string
  actual: string
  passed: boolean
}

/** Artifacts are keyed by filename. JSON files arrive decoded; Python arrives as source text. */
export interface BuildArtifacts {
  'sources.json'?: { provider: string; valid_pairs?: number; scenes?: unknown[]; region: string }
  'requirements.json'?: CustomerSpec
  'app_config.json'?: AppConfig
  'vegetation_rule.py'?: string
  'monitor_rule.py'?: string
  'test_cases.json'?: TestCase[]
  'qa_results.json'?: QaResults
}

export type ArtifactName = keyof BuildArtifacts

/** Order the backend writes artifacts in (backend/factory/pipeline.py ARTIFACTS). */
export const ARTIFACT_ORDER: readonly ArtifactName[] = [
  'requirements.json',
  'app_config.json',
  'vegetation_rule.py',
  'monitor_rule.py',
  'sources.json',
  'test_cases.json',
  'qa_results.json',
]

/** GET /api/build/{id}. `specification`/`qa_results` mirror the artifacts and may be null mid-build. */
export interface BuildList {
  total: number
  items: { id: string; status: BuildStatus; app_name: string | null; region: string | null; decline_threshold: number | null }[]
}

export interface Build {
  request?: string | null
  pipeline_version?: number
  failed_stage?: BuildStatus | null
  id: string
  status: BuildStatus
  error: string | null
  specification: CustomerSpec | null
  qa_results: QaResults | null
  artifacts: BuildArtifacts
}

/* ------------------------------------------------------------------ */
/* Satellite analysis                                                  */
/* ------------------------------------------------------------------ */

export interface Observation {
  weather?: {
    mean_temperature_c: number
    precipitation_7d_mm: number
    source_url: string
  } | null
  product_id: string
  /** ISO date, YYYY-MM-DD. */
  acquired_on: string
  provenance_url: string
  /**
   * Relative paths are served by the frontend (place files in frontend/public),
   * absolute URLs are used as-is (backend README "Satellite-data contract").
   * UNCONFIRMED: final filenames from the satellite-data teammate.
   */
  image_url: string
}

/**
 * One grid cell (a "monitoring zone" in the UI — never call it a farm or plot
 * unless real parcel geometry exists). Coordinates are the cell location in WGS84.
 * NDVI values, delta and alert are null when either observation is masked/invalid.
 */
export interface AnalysisCell {
  id: string
  latitude: number
  longitude: number
  earlier_ndvi: number | null
  later_ndvi: number | null
  /** later − earlier, computed by the generated rule on the backend. */
  delta_ndvi: number | null
  /** Authoritative flag from the generated rule. null = insufficient data. */
  inspection_alert: boolean | null
}

/** GET /api/analysis/{id} */
export interface Analysis {
  site?: { latitude: number; longitude: number; provider: string }
  region: string
  region_aliases: string[]
  data_source: 'sentinel-2'
  /** true = illustrative/synthetic dataset. Must be shown in the UI. */
  illustrative: boolean
  grid_id: string
  earlier: Observation
  later: Observation
  build_id: string
  decline_threshold: number
  cells: AnalysisCell[]
  valid_cell_count: number
  alert_count: number
  /*
   * UNCONFIRMED / NOT IN CONTRACT YET:
   * - image overlay bounds for Leaflet ImageOverlay ([[south, west], [north, east]])
   * - grid cell size / cell polygon geometry
   * - a rendered NDVI change-map image
   * Until these exist, derive map extent from cell coordinates and render cells
   * as markers coloured by delta_ndvi.
   */
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

/** GET /health (note: not under /api). Booleans describe local config, not live checks. */
export interface Health {
  status: 'ok'
  openai_configured: boolean
  dataset_present: boolean
}

/** How the frontend is getting its data. Set once at startup, never switched automatically. */
export type DataMode = 'mock' | 'live'
