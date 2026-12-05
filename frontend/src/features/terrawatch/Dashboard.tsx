import { useState } from 'react'
import { CircleAlert, CircleHelp, Grid3x3, ShieldCheck, TriangleAlert } from 'lucide-react'
import { DATA_MODE } from '../../lib/config'
import { formatDate, formatThreshold } from '../../lib/format'
import type { Analysis, Specification, AppFeature } from '../../lib/types'
import { DataModeBadge, DatasetBadge, MetricCard, Panel } from '../../ui'
import { InspectionTable } from './InspectionTable'
import { MonitoringMapPanel } from './MonitoringMapPanel'
import { ObservationImages } from './ObservationImages'

function ContextStrip({ analysis, config }: { analysis: Analysis; config: Specification }) {
  const items = [
    ...(config.audience ? [{ label: 'Audience', value: config.audience }] : []),
    { label: 'Region', value: analysis.region },
    ...(analysis.site ? [{ label: 'Site center', value: `${analysis.site.latitude.toFixed(5)}°, ${analysis.site.longitude.toFixed(5)}°` }] : []),
    { label: 'Observations', value: `${formatDate(analysis.earlier.acquired_on)} → ${formatDate(analysis.later.acquired_on)}` },
    { label: 'Source', value: 'Sentinel-2 L2A' },
    { label: 'Alert rule', value: `ΔNDVI ≤ −${formatThreshold(config.decline_threshold)}`, mono: true },
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-panel border border-line bg-ink-900 px-5 py-3.5">
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="text-[11px] text-ink-500">{item.label}</dt>
            <dd className={item.mono ? 'font-mono text-sm text-accent-300' : 'text-sm text-ink-100'}>{item.value}</dd>
          </div>
        ))}
      </dl>
      <div className="ml-auto flex flex-wrap gap-2">
        <DataModeBadge mode={DATA_MODE} />
        <DatasetBadge illustrative={analysis.illustrative} />
      </div>
    </div>
  )
}

export function Dashboard({ analysis, config }: { analysis: Analysis; config: Specification }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const has = (feature: AppFeature) => config.features.includes(feature)
  const insufficient = analysis.cells.filter((cell) => cell.inspection_alert === null).length
  const panels = [...new Set(config.features.map(f => f === 'regional_weather' ? 'image_comparison' : f))]
  const showImages = has('image_comparison')

  return (
    <div className="flex flex-col gap-5">
      <ContextStrip analysis={analysis} config={config} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Monitoring zones" value={analysis.cells.length} icon={<Grid3x3 />} />
        <MetricCard
          label="Flagged for inspection"
          value={analysis.alert_count}
          tone={analysis.alert_count > 0 ? 'danger' : 'neutral'}
          icon={<CircleAlert />}
          hint={`Decline ≥ ${formatThreshold(analysis.decline_threshold)}`}
        />
        <MetricCard label="Zones with valid data" value={analysis.valid_cell_count} icon={<ShieldCheck />} />
        <MetricCard
          label="Insufficient data"
          value={insufficient}
          tone={insufficient > 0 ? 'warning' : 'neutral'}
          icon={<CircleHelp />}
          hint="Masked on either date"
        />
      </div>

      {panels.map(panel => {
        switch (panel) {
          case 'change_map':
            return <MonitoringMapPanel key={panel} analysis={analysis} selectedId={selectedId} onSelect={setSelectedId} />
          case 'image_comparison':
            return <ObservationImages key={panel} analysis={analysis} showImages={showImages} showWeather={has('regional_weather')} />
          case 'inspection_alerts':
            return <InspectionTable key={analysis.build_id} cells={analysis.cells} selectedId={selectedId} onSelect={setSelectedId} />
        }
      })}

      <Panel
        title={
          <span className="flex items-center gap-2">
            <TriangleAlert className="size-4 text-warning-400" aria-hidden /> Data and interpretation
          </span>
        }
      >
        <div className="space-y-2 text-xs leading-5 text-ink-400">
          <p>
            NDVI change is a screening signal to prioritize field inspection, not a diagnosis. Seasonality, harvest,
            weather, cloud cover and sensor conditions can all change NDVI. Inspection flags come from this build's
            generated rule, evaluated by the backend.
          </p>
          <p>
            Grid <span className="font-mono text-ink-300">{analysis.grid_id}</span> · Provenance:{' '}
            {[analysis.earlier, analysis.later].map((obs, i) => (
              <span key={`${obs.product_id}-${i}`}>
                {i > 0 && ', '}
                <a
                  href={obs.provenance_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono break-all text-accent-300 underline-offset-2 hover:underline"
                >
                  {obs.product_id}
                </a>
              </span>
            ))}
          </p>
          {!analysis.illustrative && <p>Contains modified Copernicus Sentinel data.</p>}
        </div>
      </Panel>
    </div>
  )
}
