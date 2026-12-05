import { FlaskConical, Radio, Satellite, TriangleAlert } from 'lucide-react'
import type { DataMode } from '../lib/types'
import { Badge } from './Badge'

/** Where the app is getting data from (fixed at startup). */
export function DataModeBadge({ mode }: { mode: DataMode }) {
  if (mode === 'mock') {
    return (
      <Badge tone="warning" icon={<FlaskConical aria-hidden />} title="Synthetic fixtures. No backend calls.">
        Mock data
      </Badge>
    )
  }
  return (
    <Badge tone="accent" icon={<Radio aria-hidden />} title="Requests go to the TerraForge API.">
      Live API
    </Badge>
  )
}

/**
 * Dataset provenance from the analysis response. `illustrative: true` means
 * the backend is serving a synthetic/illustrative dataset, even in live mode.
 */
export function DatasetBadge({ illustrative }: { illustrative: boolean }) {
  if (illustrative) {
    return (
      <Badge tone="warning" icon={<TriangleAlert aria-hidden />} title="Not verified satellite-derived data.">
        Illustrative dataset
      </Badge>
    )
  }
  return (
    <Badge tone="success" icon={<Satellite aria-hidden />} title="Cached Sentinel-2 derived dataset.">
      Cached Sentinel-2
    </Badge>
  )
}
