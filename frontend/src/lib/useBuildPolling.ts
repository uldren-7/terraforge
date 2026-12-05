import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { BUILD_POLL_INTERVAL_MS, BUILD_POLL_TIMEOUT_MS } from './config'
import { isAbortError, toErrorMessage } from './errors'
import { isTerminalStatus, type Build } from './types'

export interface BuildPollingState {
  /** Latest manifest from GET /api/build/{id}; null until the first response. */
  build: Build | null
  /** Request/network error. A build with status "failed" is NOT an error here — check build.status. */
  error: string | null
  /** True while we are still polling a queued/running build. */
  isPolling: boolean
  /** True when polling stopped because the timeout elapsed. */
  timedOut: boolean
  /** Resume polling after an error or timeout. */
  retry: () => void
}

/**
 * Poll a build every ~1s while it is pending or generating, and stop as soon
 * as it is `completed` or `failed`. Status shown to users always comes from
 * the backend — nothing here advances progress on a timer.
 *
 * Changing `buildId` cancels the previous poll loop; responses for an older
 * build ID are dropped. Pass `null` to stay idle.
 */
export function useBuildPolling(buildId: string | null): BuildPollingState {
  const [build, setBuild] = useState<Build | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPolling, setIsPolling] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const activeId = useRef<string | null>(null)

  useEffect(() => {
    activeId.current = buildId
    setError(null)
    setTimedOut(false)
    if (!buildId) {
      setBuild(null)
      setIsPolling(false)
      return
    }
    setBuild((current) => (current?.id === buildId ? current : null))

    const controller = new AbortController()
    const startedAt = Date.now()
    let timer: ReturnType<typeof setTimeout> | undefined

    const poll = async () => {
      setIsPolling(true)
      try {
        const next = await api.getBuild(buildId, controller.signal)
        if (controller.signal.aborted || activeId.current !== buildId) return
        setBuild(next)
        setError(null)
        if (isTerminalStatus(next.status)) {
          setIsPolling(false)
          return
        }
        if (Date.now() - startedAt > BUILD_POLL_TIMEOUT_MS) {
          setTimedOut(true)
          setIsPolling(false)
          return
        }
        timer = setTimeout(poll, BUILD_POLL_INTERVAL_MS)
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) return
        setError(toErrorMessage(err))
        setIsPolling(false)
      }
    }
    void poll()

    return () => {
      controller.abort()
      if (timer) clearTimeout(timer)
    }
  }, [buildId, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { build, error, isPolling, timedOut, retry }
}
