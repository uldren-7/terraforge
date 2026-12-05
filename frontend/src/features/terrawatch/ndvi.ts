import type { AnalysisCell } from '../../lib/types'

/**
 * Colours for Leaflet paths. Leaflet writes SVG attributes, which cannot read
 * CSS variables, so these mirror the `--color-ndvi-*` tokens in styles/index.css.
 */
export const NDVI_COLORS = {
  flagged: '#e5484d', // --color-ndvi-decline-strong (brighter for markers)
  decline: '#f0a04b', // --color-ndvi-decline
  stable: '#8a9aab', // --color-ndvi-stable
  gain: '#3fb5a3', // --color-ndvi-gain
  unknown: '#5b6d80', // --color-ink-500
  low: '#b98b52',
  moderate: '#a7c35a',
  high: '#3fae6a',
} as const

export type MapLayer = 'earlier' | 'later' | 'change'

/** Change within ±STABLE_BAND is shown as "little change". Display only — alerts come from the backend. */
export const STABLE_BAND = 0.05

export interface LegendItem {
  color: string
  label: string
}

export function changeColor(cell: AnalysisCell): string {
  if (cell.inspection_alert === true) return NDVI_COLORS.flagged
  if (cell.delta_ndvi === null || cell.inspection_alert === null) return NDVI_COLORS.unknown
  if (cell.delta_ndvi < -STABLE_BAND) return NDVI_COLORS.decline
  if (cell.delta_ndvi > STABLE_BAND) return NDVI_COLORS.gain
  return NDVI_COLORS.stable
}

export function absoluteColor(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return NDVI_COLORS.unknown
  if (value < 0.2) return NDVI_COLORS.low
  if (value < 0.5) return NDVI_COLORS.moderate
  return NDVI_COLORS.high
}

export function cellColor(cell: AnalysisCell, layer: MapLayer): string {
  if (layer === 'change') return changeColor(cell)
  return absoluteColor(layer === 'earlier' ? cell.earlier_ndvi : cell.later_ndvi)
}

export function legendFor(layer: MapLayer, thresholdLabel: string): LegendItem[] {
  if (layer === 'change') {
    return [
      { color: NDVI_COLORS.flagged, label: `Flagged · decline ≥ ${thresholdLabel}` },
      { color: NDVI_COLORS.decline, label: 'Decline below threshold' },
      { color: NDVI_COLORS.stable, label: `Little change (±${STABLE_BAND.toFixed(2)})` },
      { color: NDVI_COLORS.gain, label: 'Increase' },
      { color: NDVI_COLORS.unknown, label: 'Insufficient data' },
    ]
  }
  return [
    { color: NDVI_COLORS.low, label: 'NDVI < 0.20' },
    { color: NDVI_COLORS.moderate, label: '0.20 – 0.50' },
    { color: NDVI_COLORS.high, label: '≥ 0.50' },
    { color: NDVI_COLORS.unknown, label: 'No valid value' },
  ]
}

/** Flagged first, then largest decline; insufficient data last. Stable for equal keys. */
export function sortForInspection(cells: AnalysisCell[]): AnalysisCell[] {
  const rank = (cell: AnalysisCell) => (cell.inspection_alert === true ? 0 : cell.inspection_alert === false ? 1 : 2)
  return [...cells].sort(
    (a, b) => rank(a) - rank(b) || (a.delta_ndvi ?? Infinity) - (b.delta_ndvi ?? Infinity),
  )
}

export function hasValidCoordinates(cell: AnalysisCell): boolean {
  return (
    Number.isFinite(cell.latitude) &&
    Number.isFinite(cell.longitude) &&
    Math.abs(cell.latitude) <= 90 &&
    Math.abs(cell.longitude) <= 180
  )
}
