import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { comparisons } from '../../lib/api'
import { toErrorMessage } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import type { Analysis, Periods, Specification } from '../../lib/types'
import { useApiResource } from '../../lib/useApiResource'
import { Button, ErrorState, LoadingState, Panel } from '../../ui'
import { Dashboard } from './Dashboard'

function shiftDay(iso: string, count: number) {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + count)
  return d.toISOString().slice(0, 10)
}

const field = 'rounded-md border border-line bg-ink-950 px-3 py-2 text-sm text-ink-100 [color-scheme:dark]'
export function DateExplorer({ original, config }: { original: Analysis; config: Specification }) {
  const id = original.build_id
  const [params, setParams] = useSearchParams()
  const selected = params.get('comparison')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const history = useApiResource(id, comparisons.list)
  const saved = useApiResource(selected, (key, signal) => comparisons.read(id, key, signal))
  const shown = selected ? saved.state.data : original
  const [today] = useState(() => new Date().toLocaleDateString('en-CA'))
  const selectedSearch = history.state.data?.find((s) => s.key === selected)
  function select(key: string) {
    setParams((p) => {
      if (key) p.set('comparison', key)
      else p.delete('comparison')
      return p
    })
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget as HTMLFormElement)
    const nearby = form.has('nearby')
    const earlier = String(form.get('earlier'))
    const later = String(form.get('later'))
    if (earlier >= later) {
      setMessage('Choose a later second date.')
      return
    }
    const daysApart = Math.round((Date.parse(later) - Date.parse(earlier)) / 86400000)
    const gap = nearby ? Math.min(7, Math.floor((daysApart - 1) / 2)) : 0
    const end = shiftDay(later, nearby ? 7 : 0)
    const periods: Periods = {
      earlier_start: shiftDay(earlier, nearby ? -7 : 0),
      earlier_end: shiftDay(earlier, gap),
      later_start: shiftDay(later, -gap),
      later_end: end > today ? today : end,
    }
    const active = new AbortController()
    controller.current = active
    setBusy(true)
    setMessage('Searching Sentinel-2 for usable observations…')
    try {
      const result = await comparisons.search(id, periods, active.signal)
      if (active.signal.aborted) return
      select(result.key)
      history.reload()
      setMessage('Comparison saved. The acquisition dates appear below.')
    } catch (err) {
      if (!active.signal.aborted)
        setMessage(toErrorMessage(err) + ' Try another date or enable nearby observations.')
    } finally {
      if (!active.signal.aborted) setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-5">
      <Panel
        title="Compare observation dates"
        description="Fetch satellite imagery for this app’s saved location and apply its tested rule."
      >
        <form
          key={selectedSearch?.key ?? 'original'}
          onSubmit={submit}
          className="flex flex-wrap items-end gap-4"
        >
          <label className="grid gap-1 text-xs text-ink-300">
            Earlier date
            <input
              className={field}
              type="date"
              required
              max={today}
              name="earlier"
              defaultValue={selectedSearch?.earlier ?? original.earlier.acquired_on}
            />
          </label>
          <label className="grid gap-1 text-xs text-ink-300">
            Later date
            <input
              className={field}
              type="date"
              required
              max={today}
              name="later"
              defaultValue={selectedSearch?.later ?? original.later.acquired_on}
            />
          </label>
          <Button type="submit" isLoading={busy}>
            Fetch observations
          </Button>
          <label className="flex items-center gap-2 text-xs text-ink-300">
            <input
              type="checkbox"
              name="nearby"
              defaultChecked={
                !!selectedSearch &&
                (selectedSearch.periods.earlier_start !== selectedSearch.periods.earlier_end ||
                  selectedSearch.periods.later_start !== selectedSearch.periods.later_end)
              }
            />
            Allow usable observations within 7 days
          </label>
        </form>
        <p role="status" className="my-2 text-sm text-accent-300">
          {message}
        </p>
        <label className="flex flex-wrap items-center gap-2 text-xs text-ink-300">
          Displayed comparison
          <select
            className={field}
            value={selected ?? ''}
            disabled={busy}
            onChange={(e) => {
              select(e.target.value)
              setMessage('')
            }}
          >
            <option value="">
              Original · {original.earlier.acquired_on} → {original.later.acquired_on}
            </option>
            {selected && !selectedSearch && <option value={selected}>Selected saved search</option>}
            {history.state.data?.map((s) => (
              <option key={s.key} value={s.key}>
                {s.earlier} → {s.later} · search {s.periods.earlier_start} to {s.periods.earlier_end} /{' '}
                {s.periods.later_start} to {s.periods.later_end}
              </option>
            ))}
          </select>
        </label>
        {selectedSearch && (
          <p className="mt-2 text-xs text-ink-400">
            Acquired {formatDate(selectedSearch.earlier)} and {formatDate(selectedSearch.later)}.
          </p>
        )}
        {history.state.status === 'error' && (
          <ErrorState
            title="Could not load saved dates"
            error={history.state.error}
            onRetry={history.reload}
          />
        )}
      </Panel>
      {selected && saved.state.status === 'loading' && (
        <LoadingState label="Loading your saved comparison…" />
      )}
      {selected && saved.state.status === 'error' && (
        <ErrorState title="Could not load this comparison" error={saved.state.error} onRetry={saved.reload} />
      )}
      {shown && <Dashboard key={selected ?? 'original'} config={config} analysis={shown} />}
    </div>
  )
}
