import { createBrowserRouter, isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { SavedBuilds } from '../features/factory/SavedBuilds'
import { FactoryPage } from '../features/factory/FactoryPage'
import { buttonClassName, EmptyState, ErrorState, LoadingState } from '../ui'
import { AppShell } from './AppShell'

function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error
  return (
    <div className="mx-auto max-w-xl p-10">
      <ErrorState title="This page failed to render." error={message}>
        <Link to="/" className={buttonClassName('secondary', 'sm', 'mt-3')}>
          Back to the factory
        </Link>
      </ErrorState>
    </div>
  )
}

function NotFound() {
  return (
    <EmptyState title="Page not found">
      <Link to="/" className={buttonClassName('secondary', 'sm', 'mt-2')}>
        Back to the factory
      </Link>
    </EmptyState>
  )
}

// Keep dashboard and build links shared by the original factory UI usable.
const legacyRoute = window.location.hash.match(/^#\/(app|build)\/([\w-]+)$/)
if (window.location.pathname === '/' && legacyRoute) {
  const [, page, id] = legacyRoute
  window.history.replaceState(null, '', page === 'app' ? `/app/${id}` : `/?build=${id}`)
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <FactoryPage /> },
      { path: 'builds', element: <SavedBuilds /> },
      {
        path: 'app/:buildId',
        // Code-split: Leaflet and the dashboard load only when TerraWatch opens.
        lazy: async () => {
          const { TerraWatchPage } = await import('../features/terrawatch/TerraWatchPage')
          return { Component: TerraWatchPage }
        },
        HydrateFallback: () => <LoadingState label="Loading TerraWatch…" />,
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])
