import { useCallback, useEffect, useState } from 'react'
import { isAbortError, toErrorMessage } from './errors'

export type ResourceState<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: Error }

export interface ApiResource<T> {
  state: ResourceState<T>
  /** Re-run the request (e.g. from an error state's retry button). */
  reload: () => void
}

/**
 * Load one API resource keyed by `key` (usually a build ID). Cancels the
 * in-flight request when the key changes or the component unmounts, so a
 * slow response for an old build can never overwrite a newer one.
 *
 * Pass `key = null` to skip loading.
 *
 * @example
 * const { state, reload } = useApiResource(buildId, (id, signal) => api.getAnalysis(id, signal))
 */
export function useApiResource<T>(
  key: string | null,
  fetcher: (key: string, signal: AbortSignal) => Promise<T>,
): ApiResource<T> {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading', data: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (key === null) return
    const controller = new AbortController()
    setState({ status: 'loading', data: null, error: null })
    fetcher(key, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data, error: null })
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return
        setState({
          status: 'error',
          data: null,
          error: error instanceof Error ? error : new Error(toErrorMessage(error)),
        })
      },
    )
    return () => controller.abort()
    // `fetcher` is intentionally excluded: callers pass inline arrow functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { state, reload }
}
