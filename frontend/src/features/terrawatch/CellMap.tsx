import { useEffect, useMemo } from 'react'
import { latLngBounds, type LatLngBounds } from 'leaflet'
import { Crosshair } from 'lucide-react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { formatDelta, formatNdvi } from '../../lib/format'
import type { AnalysisCell } from '../../lib/types'
import { EmptyState } from '../../ui'
import { cellColor, hasValidCoordinates, type MapLayer } from './ndvi'

const FIT_OPTIONS = { padding: [40, 40] as [number, number], maxZoom: 17 }

function MapControls({ bounds, selected }: { bounds: LatLngBounds; selected: AnalysisCell | null }) {
  const map = useMap()

  useEffect(() => {
    if (selected) map.flyTo([selected.latitude, selected.longitude], Math.max(map.getZoom(), 14), { duration: 0.6 })
  }, [map, selected])

  return (
    <button
      type="button"
      onClick={() => map.fitBounds(bounds, FIT_OPTIONS)}
      className="absolute top-3 right-3 z-[400] flex items-center gap-1.5 rounded-md border border-line-strong bg-ink-900/95 px-2.5 py-1.5 text-xs font-medium text-ink-100 shadow-panel hover:bg-ink-800"
    >
      <Crosshair className="size-3.5" aria-hidden />
      Fit zones
    </button>
  )
}

interface CellMapProps {
  cells: AnalysisCell[]
  layer: MapLayer
  selectedId: string | null
  onSelect: (id: string) => void
}

export function CellMap({ cells, layer, selectedId, onSelect }: CellMapProps) {
  const valid = useMemo(() => cells.filter(hasValidCoordinates), [cells])
  const bounds = useMemo(() => latLngBounds(valid.map((c) => [c.latitude, c.longitude])), [valid])
  const selected = valid.find((c) => c.id === selectedId) ?? null

  if (!valid.length || !bounds.isValid()) {
    return (
      <EmptyState title="No mappable monitoring zones" className="h-[460px]">
        The analysis did not include valid coordinates for any zone.
      </EmptyState>
    )
  }

  return (
    <MapContainer
      preferCanvas
      bounds={bounds}
      boundsOptions={FIT_OPTIONS}
      scrollWheelZoom={false}
      className="relative z-0 h-[460px] w-full"
      aria-label="Map of monitoring zones"
    >
      {/* Basemap is optional context: zones still render if tiles fail to load. */}
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        className="basemap-dark"
        maxZoom={19}
      />
      <MapControls bounds={bounds} selected={selected} />
      {valid.map((cell) => {
        const isSelected = cell.id === selectedId
        const isFlagged = cell.inspection_alert === true
        return (
          <CircleMarker
            key={cell.id}
            center={[cell.latitude, cell.longitude]}
            radius={isSelected ? 8 : 4}
            eventHandlers={{ click: () => onSelect(cell.id) }}
            pathOptions={{
              color: isSelected ? '#e8eef4' : isFlagged ? '#ffd2d2' : '#0d1218',
              weight: isSelected ? 3 : isFlagged ? 2.5 : 1.5,
              fillColor: cellColor(cell, layer),
              fillOpacity: 0.92,
            }}
          >
            <Popup>
              <strong>Zone {cell.id}</strong>
              <br />
              NDVI {formatNdvi(cell.earlier_ndvi)} → {formatNdvi(cell.later_ndvi)} ({formatDelta(cell.delta_ndvi)})
              <br />
              {cell.inspection_alert === null
                ? 'Insufficient valid data'
                : cell.inspection_alert
                  ? 'Prioritize inspection'
                  : 'Below alert threshold'}
            </Popup>
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}
