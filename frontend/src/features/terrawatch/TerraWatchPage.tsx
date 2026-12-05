import { useState } from 'react'
import { ArrowLeft, Map as MapIcon, Satellite, TriangleAlert } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { latLngBounds } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { routes } from '../../app/routes'
import { api } from '../../lib/api'
import { DATA_MODE } from '../../lib/config'
import { formatCoordinate, formatDate, formatDelta, formatNdvi, formatThreshold, shortId } from '../../lib/format'
import type { Analysis, AnalysisCell, Observation } from '../../lib/types'
import { useApiResource } from '../../lib/useApiResource'
import { buttonClassName, DataModeBadge, DatasetBadge, ErrorState, LoadingState, MetricCard, PageHeader } from '../../ui'

type Layer = 'earlier' | 'later' | 'change'
const colors = { decline: '#ef8c7c', stable: '#b9c8c4', gain: '#72c7a1', unknown: '#77868c', alert: '#ffcc78' }

function cellColor(cell: AnalysisCell, layer: Layer) {
  const value = layer === 'earlier' ? cell.earlier_ndvi : layer === 'later' ? cell.later_ndvi : cell.delta_ndvi
  if (value == null || !Number.isFinite(value)) return colors.unknown
  if (layer !== 'change') return value < 0.2 ? colors.decline : value < 0.5 ? colors.stable : colors.gain
  return value < -0.1 ? colors.decline : value > 0.1 ? colors.gain : colors.stable
}

function FitCells({ cells }: { cells: AnalysisCell[] }) {
  const map = useMap()
  function fit() {
    const bounds = latLngBounds(cells.map((cell) => [cell.latitude, cell.longitude]))
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [35, 35], maxZoom: 14 })
  }
  return <button type="button" onClick={fit} className="absolute right-3 top-3 z-[400] rounded-md border border-line bg-ink-900 px-3 py-2 text-xs text-ink-100 shadow">Fit zones</button>
}

function CellMap({ cells, layer }: { cells: AnalysisCell[]; layer: Layer }) {
  const valid = cells.filter((cell) => Number.isFinite(cell.latitude) && Number.isFinite(cell.longitude) && Math.abs(cell.latitude) <= 90 && Math.abs(cell.longitude) <= 180)
  if (!valid.length) return <div className="flex h-80 items-center justify-center text-sm text-ink-400">No valid monitoring coordinates available.</div>
  const bounds = latLngBounds(valid.map((cell) => [cell.latitude, cell.longitude]))
  return <MapContainer key={valid.map((cell) => `${cell.latitude},${cell.longitude}`).join(';')} bounds={bounds} boundsOptions={{ padding: [35, 35], maxZoom: 14 }} scrollWheelZoom className="z-0 h-80 w-full sm:h-[420px]">
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
    <FitCells cells={valid} />
    {valid.map((cell) => <CircleMarker key={cell.id} center={[cell.latitude, cell.longitude]} radius={cell.inspection_alert ? 10 : 8} pathOptions={{ color: cell.inspection_alert ? colors.alert : '#142b2c', weight: cell.inspection_alert ? 3 : 1, fillColor: cellColor(cell, layer), fillOpacity: 0.9 }}>
      <Popup><strong>Zone {cell.id}</strong><br />Change {formatDelta(cell.delta_ndvi)}<br />{cell.inspection_alert === null ? 'Insufficient valid data' : cell.inspection_alert ? 'Prioritize inspection' : 'No alert'}</Popup>
    </CircleMarker>)}
  </MapContainer>
}

function ImageCard({ observation, label }: { observation: Observation; label: string }) {
  const [failed, setFailed] = useState(false)
  return <div className="overflow-hidden rounded-lg border border-line bg-ink-950">
    <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs"><span className="font-medium text-ink-200">{label}</span><span className="text-ink-400">{formatDate(observation.acquired_on)}</span></div>
    {!observation.image_url || failed ? <div className="flex h-40 items-center justify-center bg-ink-850 text-xs text-ink-400">Imagery unavailable</div> : <img src={observation.image_url} alt={`${label} satellite imagery, ${formatDate(observation.acquired_on)}`} onError={() => setFailed(true)} className="h-40 w-full object-contain" />}
  </div>
}

function Dashboard({ analysis }: { analysis: Analysis }) {
  const [layer, setLayer] = useState<Layer>('change')
  const cells = [...analysis.cells].sort((a, b) => Number(b.inspection_alert === true) - Number(a.inspection_alert === true) || (a.delta_ndvi ?? Infinity) - (b.delta_ndvi ?? Infinity))
  const missing = analysis.cells.filter((cell) => cell.inspection_alert === null).length
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-ink-900 px-4 py-3">
      <div><div className="text-sm font-semibold text-ink-100">{analysis.region}</div><div className="mt-1 text-xs text-ink-400">Sentinel-2 · {formatDate(analysis.earlier.acquired_on)} → {formatDate(analysis.later.acquired_on)} · Threshold {formatThreshold(analysis.decline_threshold)} NDVI</div></div>
      <div className="flex flex-wrap gap-2"><DataModeBadge mode={DATA_MODE} /><DatasetBadge illustrative={analysis.illustrative} /></div>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard label="Monitoring zones" value={analysis.cells.length} />
      <MetricCard label="Flagged for inspection" value={analysis.alert_count} tone="danger" />
      <MetricCard label="Valid zones" value={analysis.valid_cell_count} tone="accent" />
      <MetricCard label="Insufficient data" value={missing} tone="warning" />
    </div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
      <section className="overflow-hidden rounded-panel border border-line bg-ink-900">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4"><div><h2 className="flex items-center gap-2 text-sm font-semibold text-ink-100"><MapIcon size={16} className="text-accent-400" /> Monitoring map</h2><p className="mt-1 text-xs text-ink-400">Cell locations · colored by selected NDVI value</p></div><div className="flex rounded-md border border-line bg-ink-950 p-1" aria-label="Map layer">{([['earlier', 'Before'], ['later', 'After'], ['change', 'NDVI change']] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={layer === value} onClick={() => setLayer(value)} className={`rounded px-2.5 py-1.5 text-xs ${layer === value ? 'bg-ink-700 text-ink-100' : 'text-ink-400 hover:text-ink-100'}`}>{label}</button>)}</div></div>
        <CellMap cells={analysis.cells} layer={layer} />
        <div className="flex flex-wrap gap-x-4 gap-y-2 px-4 py-3 text-xs text-ink-400">{(layer === 'change' ? [[colors.decline, 'Below −0.10'], [colors.stable, '−0.10 to +0.10'], [colors.gain, 'Above +0.10']] : [[colors.decline, 'Below 0.20'], [colors.stable, '0.20 to below 0.50'], [colors.gain, '0.50 and above']]).map(([color, label]) => <span key={label} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: color }} />{label}</span>)}<span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: colors.unknown }} />Unknown</span><span className="flex items-center gap-1.5"><i className="size-3 rounded-full border-2" style={{ borderColor: colors.alert }} />Inspection flag</span></div>
      </section>
      <section className="rounded-panel border border-line bg-ink-900 p-4"><h2 className="flex items-center gap-2 text-sm font-semibold text-ink-100"><Satellite size={16} className="text-accent-400" /> Satellite observations</h2><p className="mb-3 mt-1 text-xs leading-5 text-ink-400">Images provided for this build. Map markers show monitoring cells.</p><div className="space-y-3"><ImageCard key={analysis.earlier.image_url} observation={analysis.earlier} label="Before" /><ImageCard key={analysis.later.image_url} observation={analysis.later} label="After" /></div></section>
    </div>
    <section className="overflow-hidden rounded-panel border border-line bg-ink-900"><div className="px-4 py-4"><h2 className="text-sm font-semibold text-ink-100">Inspection priority</h2><p className="mt-1 text-xs text-ink-400">Flagged zones first, followed by largest vegetation decline.</p></div><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-ink-850 text-ink-400"><tr>{['Zone', 'Before NDVI', 'After NDVI', 'Change', 'Status', 'Coordinates'].map((label) => <th key={label} className="whitespace-nowrap px-4 py-3 font-medium">{label}</th>)}</tr></thead><tbody>{cells.map((cell) => <tr key={cell.id} className="border-t border-line text-ink-300"><td className="px-4 py-3 font-medium text-ink-100">{cell.id}</td><td className="px-4 py-3 font-mono">{formatNdvi(cell.earlier_ndvi)}</td><td className="px-4 py-3 font-mono">{formatNdvi(cell.later_ndvi)}</td><td className="px-4 py-3 font-mono">{formatDelta(cell.delta_ndvi)}</td><td className="whitespace-nowrap px-4 py-3">{cell.inspection_alert === null ? 'Insufficient valid data' : cell.inspection_alert ? '● Prioritize inspection' : 'No alert'}</td><td className="whitespace-nowrap px-4 py-3 font-mono">{Number.isFinite(cell.latitude) && Number.isFinite(cell.longitude) ? formatCoordinate(cell.latitude, cell.longitude) : '—'}</td></tr>)}</tbody></table>{!cells.length && <p className="p-6 text-center text-sm text-ink-400">No monitoring zones available.</p>}</div></section>
    <section className="rounded-panel border border-line bg-ink-900 p-4 text-xs leading-5 text-ink-400"><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-100"><TriangleAlert size={16} className="text-warning-400" /> Data and interpretation</h2><p>NDVI change supports inspection prioritization. Seasonality, harvest, weather, cloud cover and sensor conditions may affect observations. It does not establish a diagnosis. Zone coverage fractions and cloud-mask details are not supplied in this analysis.</p><p className="mt-2">Source: {analysis.data_source} · Grid: {analysis.grid_id}</p><div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{[analysis.earlier, analysis.later].map((observation) => <a key={observation.product_id} href={observation.provenance_url} target="_blank" rel="noreferrer" className="break-all text-accent-300 underline">{observation.product_id}</a>)}</div></section>
  </div>
}

export function TerraWatchPage() {
  const { buildId = '' } = useParams()
  const { state, reload } = useApiResource(buildId || null, (id, signal) => api.getAnalysis(id, signal))
  return <div className="flex flex-col gap-6"><PageHeader eyebrow="Generated by TerraForge" title="TerraWatch" description={<>Vegetation-change monitoring · build <span className="font-mono">{shortId(buildId)}</span></>} actions={<Link to={routes.factory} className={buttonClassName('secondary', 'sm')}><ArrowLeft className="size-3.5" aria-hidden /> Back to factory</Link>} />
    {state.status === 'loading' && <LoadingState label="Loading analysis for this build…" />}
    {state.status === 'error' && <ErrorState title="Could not load the analysis for this build." error={state.error} onRetry={reload} />}
    {state.status === 'success' && state.data.build_id !== buildId && <ErrorState title="Analysis does not match this build." error="The API returned a different build ID." onRetry={reload} />}
    {state.status === 'success' && state.data.build_id === buildId && <Dashboard key={buildId} analysis={state.data} />}
  </div>
}
