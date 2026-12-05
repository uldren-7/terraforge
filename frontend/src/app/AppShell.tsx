import { FlaskConical, Server, ServerOff } from 'lucide-react'
import { NavLink, Outlet, useMatch } from 'react-router'
import { api } from '../lib/api'
import { cn } from '../lib/cn'
import { DATA_MODE, IS_MOCK } from '../lib/config'
import { shortId } from '../lib/format'
import { useApiResource } from '../lib/useApiResource'
import { Badge, DataModeBadge } from '../ui'
import { routes } from './routes'
import { Wordmark } from './Wordmark'

function MockBanner() {
  return (
    <div
      role="note"
      className="flex items-center justify-center gap-2 border-b border-warning-400/30 bg-warning-900 px-4 py-1.5 text-xs text-warning-400"
    >
      <FlaskConical className="size-3.5" aria-hidden />
      <span>
        <strong className="font-semibold">Mock mode.</strong> Synthetic development fixtures. No backend calls, no
        real agent output, no real satellite data.
      </span>
    </div>
  )
}

/** Live mode only: reports whether GET /health answers. Does not imply agents or data work. */
function ApiHealthBadge() {
  const { state } = useApiResource('health', (_key, signal) => api.health(signal))
  if (state.status === 'loading') return null
  if (state.status === 'error') {
    return (
      <Badge tone="danger" icon={<ServerOff aria-hidden />} title={state.error.message}>
        API unreachable
      </Badge>
    )
  }
  const { openai_configured, dataset_present } = state.data
  const isReady = openai_configured
  return (
    <Badge
      tone={isReady ? 'success' : 'warning'}
      icon={<Server aria-hidden />}
      title={`OpenAI key configured: ${openai_configured ? 'yes' : 'no'} · Dataset file present: ${dataset_present ? 'yes' : 'no'}`}
    >
      {isReady ? 'API online' : 'API online · setup incomplete'}
    </Badge>
  )
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors',
    isActive ? 'bg-ink-800 text-ink-100' : 'text-ink-400 hover:text-ink-100',
  )

export function AppShell() {
  const appMatch = useMatch('/app/:buildId')
  const buildId = appMatch?.params.buildId

  return (
    <>
      {IS_MOCK && <MockBanner />}
      <header className="sticky top-0 z-[1000] border-b border-line bg-ink-950/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 sm:gap-6 sm:px-6">
          <NavLink to="/" className="shrink-0" aria-label="TerraForge home">
            <Wordmark />
          </NavLink>
          <nav aria-label="Main" className="flex min-w-0 items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Factory
            </NavLink>
            <NavLink to="/builds" className={navLinkClass}>Builds</NavLink>
            {buildId && (
              <NavLink to={routes.terraWatch(buildId)} className={navLinkClass}>
                Application <span className="hidden font-mono text-xs text-ink-400 sm:inline">· {shortId(buildId)}</span>
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {!IS_MOCK && <ApiHealthBadge />}
            <DataModeBadge mode={DATA_MODE} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-line px-6 py-3 text-center text-[11px] text-ink-500">
        TerraForge · Earth Observation Software Factory
      </footer>
    </>
  )
}
