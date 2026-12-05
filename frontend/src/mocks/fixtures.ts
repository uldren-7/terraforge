import type { Analysis, AnalysisCell, Build, QaResult, Specification } from '../lib/types'

/**
 * SYNTHETIC DEVELOPMENT FIXTURES — NOT REAL RESULTS.
 *
 * Shapes follow the real backend contract (docs/api-examples.json on
 * feature/factory). Every number, date, ID and URL below is invented for
 * frontend development only. They are only used when VITE_USE_MOCK=true, and
 * the UI must show the mock banner whenever they are visible.
 *
 * Coverage for UI states:
 * - zone-03 declines by 0.15 → flagged at 0.10, not flagged at 0.20 (threshold demo)
 * - zone-01 declines by 0.27 → flagged at both thresholds
 * - zone-05 has a masked later observation → insufficient data (all nulls)
 * - zone-04 increases → never flagged
 */

export const MOCK_BUILD_IDS = {
  threshold010: 'mock-build-0-10',
  threshold020: 'mock-build-0-20',
  failed: 'mock-build-failed',
} as const

export const MOCK_PROMPT_010 =
  'Build an agricultural vegetation-monitoring dashboard for our Ganmaru-area field team. Compare the two available Sentinel-2 observations, flag zones whose average NDVI declined by at least 0.10, and show the imagery, change map and inspection list.'

export const MOCK_PROMPT_020 =
  'Keep the same area and observations, but flag only zones whose average NDVI declined by at least 0.20.'

/** Raw synthetic cells. Alerts are precomputed per threshold below (backend is authoritative). */
const RAW_CELLS: Omit<AnalysisCell, 'delta_ndvi' | 'inspection_alert'>[] = [
  { id: 'zone-01', latitude: 34.712, longitude: 135.512, earlier_ndvi: 0.68, later_ndvi: 0.41 },
  { id: 'zone-02', latitude: 34.712, longitude: 135.522, earlier_ndvi: 0.62, later_ndvi: 0.58 },
  { id: 'zone-03', latitude: 34.712, longitude: 135.532, earlier_ndvi: 0.65, later_ndvi: 0.5 },
  { id: 'zone-04', latitude: 34.702, longitude: 135.512, earlier_ndvi: 0.44, later_ndvi: 0.52 },
  { id: 'zone-05', latitude: 34.702, longitude: 135.522, earlier_ndvi: 0.59, later_ndvi: null },
  { id: 'zone-06', latitude: 34.702, longitude: 135.532, earlier_ndvi: 0.71, later_ndvi: 0.63 },
]

function cellsForThreshold(threshold: number): AnalysisCell[] {
  return RAW_CELLS.map((cell) => {
    if (cell.earlier_ndvi === null || cell.later_ndvi === null) {
      return { ...cell, delta_ndvi: null, inspection_alert: null }
    }
    const delta = Math.round((cell.later_ndvi - cell.earlier_ndvi) * 1000) / 1000
    return { ...cell, delta_ndvi: delta, inspection_alert: delta <= -threshold + 1e-9 }
  })
}

function specification(threshold: number): Specification {
  return {
    app_name: 'TerraWatch',
    region: 'Ganmaru',
    data_source: 'sentinel-2',
    analysis_type: 'ndvi_change',
    decline_threshold: threshold,
    features: ['image_comparison', 'change_map', 'inspection_alerts'],
    acceptance_criteria: [
      `Flag zones whose NDVI declined by at least ${threshold.toFixed(2)}.`,
      'Do not flag zones with insufficient valid data.',
    ],
  }
}

function qaCase(
  description: string,
  earlier: number,
  later: number,
  threshold: number,
  source: QaResult['source'],
): QaResult {
  const delta = later - earlier
  const alert = delta <= -threshold + 1e-12
  return {
    description,
    earlier,
    later,
    expected_alert: alert,
    source,
    expected_delta: delta,
    actual_delta: delta,
    actual_alert: alert,
    passed: true,
  }
}

function ruleSource(threshold: number): string {
  return `from math import isclose

DECLINE_THRESHOLD = ${threshold}


def evaluate(earlier, later):
    delta = later - earlier
    cutoff = -DECLINE_THRESHOLD
    # Relative tolerance handles subtraction noise at an inclusive threshold.
    alert = delta < cutoff or isclose(delta, cutoff, rel_tol=1e-12, abs_tol=0.0)
    return delta, alert
`
}

function completedBuild(id: string, threshold: number): Build {
  const spec = specification(threshold)
  const results: QaResult[] = [
    qaCase('Inclusive boundary', 0, -threshold, threshold, 'fixed'),
    qaCase('Decline below threshold', 0, -threshold / 2, threshold, 'fixed'),
    qaCase('Reference decline of 0.15', 0.5, 0.35, threshold, 'fixed'),
    qaCase('Vegetation increases', -0.25, 0.25, threshold, 'fixed'),
    qaCase('Unchanged vegetation', 0.5, 0.5, threshold, 'fixed'),
    qaCase('Maximum possible decline', 1, -1, threshold, 'fixed'),
    qaCase('Agent: sharp decline in a monitored zone', 0.7, 0.4, threshold, 'agent'),
  ]
  const qa = {
    passed: true,
    summary: { total: results.length, passed: results.length, failed: 0 },
    results,
  }
  return {
    id,
    status: 'completed',
    error: null,
    specification: spec,
    qa_results: qa,
    artifacts: {
      'requirements.json': spec,
      'app_config.json': { build_id: id, ...spec },
      'vegetation_rule.py': ruleSource(threshold),
      'test_cases.json': results
        .filter((r) => r.source === 'agent')
        .map(({ description, earlier, later, expected_alert }) => ({
          description,
          earlier,
          later,
          expected_alert,
        })),
      'qa_results.json': qa,
    },
  }
}

function failedBuild(id: string): Build {
  const threshold = 0.1
  const spec = specification(threshold)
  const passing = qaCase('Inclusive boundary', 0, -threshold, threshold, 'fixed')
  const failing: QaResult = {
    ...qaCase('Agent: decline of 0.12 should not alert', 0.5, 0.38, threshold, 'agent'),
    expected_alert: false,
    passed: false,
  }
  const qa = { passed: false, summary: { total: 2, passed: 1, failed: 1 }, results: [passing, failing] }
  return {
    id,
    status: 'failed',
    error: 'One or more rule tests failed. See QA results.',
    specification: spec,
    qa_results: qa,
    artifacts: {
      'requirements.json': spec,
      'app_config.json': { build_id: id, ...spec },
      'vegetation_rule.py': ruleSource(threshold),
      'test_cases.json': [
        { description: failing.description, earlier: 0.5, later: 0.38, expected_alert: false },
      ],
      'qa_results.json': qa,
    },
  }
}

export const MOCK_BUILDS: Record<string, Build> = {
  [MOCK_BUILD_IDS.threshold010]: completedBuild(MOCK_BUILD_IDS.threshold010, 0.1),
  [MOCK_BUILD_IDS.threshold020]: completedBuild(MOCK_BUILD_IDS.threshold020, 0.2),
  [MOCK_BUILD_IDS.failed]: failedBuild(MOCK_BUILD_IDS.failed),
}

const MOCK_PLACEHOLDER_IMAGE = '/mock/synthetic-placeholder.svg'

function analysis(buildId: string, threshold: number): Analysis {
  const cells = cellsForThreshold(threshold)
  return {
    region: 'Ganmaru Mock Region',
    region_aliases: ['Ganmaru'],
    data_source: 'sentinel-2',
    illustrative: true,
    grid_id: 'mock-grid',
    earlier: {
      product_id: 'MOCK-EARLIER-NOT-A-REAL-PRODUCT',
      acquired_on: '2026-07-01',
      provenance_url: 'https://example.test/mock-earlier',
      image_url: MOCK_PLACEHOLDER_IMAGE,
    },
    later: {
      product_id: 'MOCK-LATER-NOT-A-REAL-PRODUCT',
      acquired_on: '2026-08-01',
      provenance_url: 'https://example.test/mock-later',
      image_url: MOCK_PLACEHOLDER_IMAGE,
    },
    build_id: buildId,
    decline_threshold: threshold,
    cells,
    valid_cell_count: cells.filter((c) => c.inspection_alert !== null).length,
    alert_count: cells.filter((c) => c.inspection_alert === true).length,
  }
}

export const MOCK_ANALYSES: Record<string, Analysis> = {
  [MOCK_BUILD_IDS.threshold010]: analysis(MOCK_BUILD_IDS.threshold010, 0.1),
  [MOCK_BUILD_IDS.threshold020]: analysis(MOCK_BUILD_IDS.threshold020, 0.2),
}
