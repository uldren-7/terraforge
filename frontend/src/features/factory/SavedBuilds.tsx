import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../lib/api'
import { useApiResource } from '../../lib/useApiResource'
import { routes } from '../../app/routes'
import { Button, EmptyState, ErrorState, LoadingState, Panel } from '../../ui'
import { statusLabel } from './pipeline'

export function SavedBuilds() {
  const [offset, setOffset] = useState(0)
  const { state, reload } = useApiResource(String(offset), (key, signal) => api.listBuilds(Number(key), signal))
  return (
    <Panel title="Saved builds" actions={<Button size="sm" variant="secondary" onClick={reload}>Refresh</Button>}>
      {state.status === 'loading' && <LoadingState label="Loading saved builds…" />}
      {state.status === 'error' && <ErrorState title="Could not load builds" error={state.error} onRetry={reload} />}
      {state.status === 'success' && (
        <>
          {state.data.total === 0 && <EmptyState title="No saved builds yet" />}
          <ul className="divide-y divide-line">
            {state.data.items.map(b => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div><Link to={routes.factoryBuild(b.id)} className="text-accent-300">{b.app_name ?? 'Build'} · {b.id.slice(0, 8)}</Link>
                  <p className="text-xs text-ink-400">{[b.region, b.decline_threshold != null && `NDVI decline ≥ ${b.decline_threshold}`, statusLabel(b.status)].filter(Boolean).join(' · ')}</p>
                </div>
                {b.status === 'completed' && <Link to={routes.terraWatch(b.id)} className="text-accent-300">Open application</Link>}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            {offset > 0 && <Button size="sm" variant="secondary" onClick={() => setOffset(offset-30)}>Previous</Button>}
            {offset + state.data.items.length < state.data.total && <Button size="sm" variant="secondary" onClick={() => setOffset(offset+30)}>Next</Button>}
          </div>
        </>
      )}
    </Panel>
  )
}
