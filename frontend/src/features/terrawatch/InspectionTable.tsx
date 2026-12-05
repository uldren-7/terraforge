import { useMemo, useState } from 'react'
import { CircleAlert, CircleCheck, CircleHelp } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatCoordinate, formatDelta, formatNdvi } from '../../lib/format'
import type { AnalysisCell } from '../../lib/types'
import { Badge, Button, EmptyState, Panel } from '../../ui'
import { changeColor, hasValidCoordinates, sortForInspection } from './ndvi'

function ZoneStatus({ cell }: { cell: AnalysisCell }) {
  if (cell.inspection_alert === null) {
    return (
      <Badge tone="neutral" icon={<CircleHelp aria-hidden />}>
        Insufficient valid data
      </Badge>
    )
  }
  if (cell.inspection_alert) {
    return (
      <Badge tone="danger" icon={<CircleAlert aria-hidden />}>
        Prioritize inspection
      </Badge>
    )
  }
  return (
    <Badge tone="success" icon={<CircleCheck aria-hidden />}>
      Below threshold
    </Badge>
  )
}

interface InspectionTableProps {
  cells: AnalysisCell[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function InspectionTable({ cells, selectedId, onSelect }: InspectionTableProps) {
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [page, setPage] = useState(0)
  const rows = useMemo(() => sortForInspection(flaggedOnly ? cells.filter(c => c.inspection_alert) : cells), [cells, flaggedOnly])
  const pageSize = 25
  const first = page * pageSize
  return (
    <Panel
      title="Inspection priority"
      description="Flagged zones first, then largest vegetation decline. Zones without valid paired data are listed last."
      flush
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-2 text-xs">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={flaggedOnly} onChange={e => { setFlaggedOnly(e.target.checked); setPage(0) }} />
          Show flagged zones only
        </label>
        {rows.length > 0 && <span>{first + 1}–{Math.min(first + pageSize, rows.length)} of {rows.length}</span>}
        {rows.length > pageSize && <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page-1)}>Previous</Button>
          <Button size="sm" variant="secondary" disabled={first + pageSize >= rows.length} onClick={() => setPage(page+1)}>Next</Button>
        </div>}
      </div>
      {rows.length === 0 ? (
        <EmptyState title={flaggedOnly ? "No flagged zones" : "No monitoring zones in this analysis"} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Monitoring zones sorted by inspection priority</caption>
            <thead className="bg-ink-850 text-[11px] text-ink-400">
              <tr>
                <th scope="col" className="py-2.5 pr-3 pl-5 font-medium">Zone</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">NDVI before</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">NDVI after</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Change</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                <th scope="col" className="py-2.5 pr-5 pl-3 font-medium">Location</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.slice(first, first + pageSize).map((cell) => {
                const isSelected = cell.id === selectedId
                return (
                  <tr
                    key={cell.id}
                    className={cn(
                      'border-t border-line transition-colors',
                      isSelected ? 'bg-ink-800' : 'hover:bg-ink-850',
                      cell.inspection_alert === true && !isSelected && 'bg-danger-900/25',
                    )}
                  >
                    <td className="py-2.5 pr-3 pl-5">
                      <button
                        type="button"
                        onClick={() => onSelect(cell.id)}
                        aria-pressed={isSelected}
                        className="flex items-center gap-2 font-mono font-medium whitespace-nowrap text-ink-100 hover:text-accent-300"
                      >
                        <span aria-hidden className="size-2.5 rounded-full" style={{ background: changeColor(cell) }} />
                        {cell.id}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-ink-300">{formatNdvi(cell.earlier_ndvi)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-ink-300">{formatNdvi(cell.later_ndvi)}</td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right font-mono',
                        cell.inspection_alert === true ? 'font-semibold text-danger-400' : 'text-ink-200',
                      )}
                    >
                      {formatDelta(cell.delta_ndvi)}
                    </td>
                    <td className="px-3 py-2.5">
                      <ZoneStatus cell={cell} />
                    </td>
                    <td className="py-2.5 pr-5 pl-3 font-mono whitespace-nowrap text-ink-400">
                      {hasValidCoordinates(cell) ? formatCoordinate(cell.latitude, cell.longitude) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
