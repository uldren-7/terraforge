import { createBrowserRouter, isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { FactoryPage } from '../features/factory/FactoryPage'
import { TerraWatchPage } from '../features/terrawatch/TerraWatchPage'
import { buttonClassName, EmptyState, ErrorState } from '../ui'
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

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <FactoryPage /> },
      { path: 'app/:buildId', element: <TerraWatchPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])
