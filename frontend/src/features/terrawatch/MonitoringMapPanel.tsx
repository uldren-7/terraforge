import { useState } from 'react'
import { Map as MapIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatThreshold } from '../../lib/format'
import type { Analysis } from '../../lib/types'
import { Panel } from '../../ui'
import { CellMap } from './CellMap'
import { legendFor, type MapLayer } from './ndvi'

const LAYERS: { value: MapLayer; label: string }[] = [
  { value: 'change', label: 'NDVI change' },
  { value: 'earlier', label: 'Before' },
  { value: 'later', label: 'After' },
]

interface MonitoringMapPanelProps {
  analysis: Analysis
  selectedId: string | null
  onSelect: (id: string) => void
}

export function MonitoringMapPanel({ analysis, selectedId, onSelect }: MonitoringMapPanelProps) {
  const [layer, setLayer] = useState<MapLayer>('change')
  const legend = legendFor(layer, formatThreshold(analysis.decline_threshold))

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <MapIcon className="size-4 text-accent-400" aria-hidden /> Change map
        </span>
      }
      description="Each marker is a monitoring zone from the analysis grid. Select a marker or table row to inspect it."
      actions={
        <div role="group" aria-label="Map layer" className="flex rounded-md border border-line bg-ink-950 p-0.5">
          {LAYERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={layer === value}
              onClick={() => setLayer(value)}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                layer === value ? 'bg-ink-700 text-ink-100' : 'text-ink-400 hover:text-ink-100',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      }
      flush
    >
      <CellMap cells={analysis.cells} layer={layer} selectedId={selectedId} onSelect={onSelect} />
      <ul aria-label="Map legend" className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-5 py-3 text-[11px] text-ink-400">
        {legend.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: item.color }} />
            {item.label}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
