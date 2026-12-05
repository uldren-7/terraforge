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

type Settled<T> =
  | { key: string; attempt: number; status: 'success'; data: T }
  | { key: string; attempt: number; status: 'error'; error: Error }

const LOADING = { status: 'loading', data: null, error: null } as const

/**
 * Load one API resource keyed by `key` (usually a build ID). Cancels the
 * in-flight request when the key changes or the component unmounts. A result
 * is only ever returned for the *current* key and attempt, so data for an old
 * build can never be shown under a new build ID, even for one render.
 *
 * Pass `key = null` to stay idle (reports loading).
 *
 * @example
 * const { state, reload } = useApiResource(buildId, (id, signal) => api.getAnalysis(id, signal))
 */
export function useApiResource<T>(
  key: string | null,
  fetcher: (key: string, signal: AbortSignal) => Promise<T>,
): ApiResource<T> {
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (key === null) return
    const controller = new AbortController()
    fetcher(key, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ key, attempt, status: 'success', data })
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return
        const normalized = error instanceof Error ? error : new Error(toErrorMessage(error))
        setSettled({ key, attempt, status: 'error', error: normalized })
      },
    )
    return () => controller.abort()
    // `fetcher` is intentionally excluded: callers pass inline arrow functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  let state: ResourceState<T> = LOADING
  if (settled && settled.key === key && settled.attempt === attempt) {
    state =
      settled.status === 'success'
        ? { status: 'success', data: settled.data, error: null }
        : { status: 'error', data: null, error: settled.error }
  }
  return { state, reload }
}
