/**
 * Display formatting only. Never use these to make decisions that the
 * backend owns (alerts, thresholds, validity).
 */

const DASH = '—'
const MINUS = '−' // U+2212, reads better than a hyphen in tables

export function formatNdvi(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return DASH
  return value.toFixed(digits).replace('-', MINUS)
}

/** Signed change, e.g. "+0.08" / "−0.15". */
export function formatDelta(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return DASH
  const rounded = Number(value.toFixed(digits))
  if (rounded === 0) return (0).toFixed(digits)
  return `${rounded > 0 ? '+' : MINUS}${Math.abs(rounded).toFixed(digits)}`
}

/** Decline threshold as users read it, e.g. 0.1 → "0.10". */
export function formatThreshold(value: number | null | undefined): string {
  if (value === null || value === undefined) return DASH
  return value.toFixed(2)
}

/** 0–1 fraction → "90%". */
export function formatPercent(fraction: number | null | undefined, digits = 0): string {
  if (fraction === null || fraction === undefined) return DASH
  return `${(fraction * 100).toFixed(digits)}%`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-07-01" → "1 Jul 2026" without timezone shifts. Unparseable input is returned as-is. */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return DASH
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!match) return isoDate
  const [, year, month, day] = match
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? month} ${year}`
}

/** Short build ID for headers: UUID → first 8 chars. Mock IDs stay readable. */
export function shortId(id: string): string {
  return /^[0-9a-f]{8}-/i.test(id) ? id.slice(0, 8) : id
}

export function formatCoordinate(lat: number, lng: number): string {
  return `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}
