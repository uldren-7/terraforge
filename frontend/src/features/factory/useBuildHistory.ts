import { useCallback, useState } from 'react'
import type { BuildStatus } from '../../lib/types'

/** A build started from this browser tab. Kept in sessionStorage only. */
export interface BuildHistoryEntry {
  id: string
  prompt: string
  /** Epoch ms when the POST succeeded. */
  submittedAt: number
  /** Epoch ms when this tab first saw a terminal status (browser-observed, not backend timing). */
  finishedAt?: number
  status?: BuildStatus
  threshold?: number
  passedChecks?: number
  totalChecks?: number
}

const STORAGE_KEY = 'terraforge.buildHistory.v1'
const MAX_ENTRIES = 12

function load(): BuildHistoryEntry[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((e): e is BuildHistoryEntry => typeof e?.id === 'string' && typeof e?.prompt === 'string')
      : []
  } catch {
    return []
  }
}

function save(entries: BuildHistoryEntry[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // Storage full or disabled: history is a convenience, the app still works.
  }
}

/** Newest first. Survives navigating to TerraWatch and back, and page refresh. */
export function useBuildHistory() {
  const [entries, setEntries] = useState<BuildHistoryEntry[]>(load)

  const commit = useCallback((update: (current: BuildHistoryEntry[]) => BuildHistoryEntry[]) => {
    setEntries((current) => {
      const next = update(current).slice(0, MAX_ENTRIES)
      save(next)
      return next
    })
  }, [])

  const add = useCallback(
    (entry: BuildHistoryEntry) => commit((current) => [entry, ...current.filter((e) => e.id !== entry.id)]),
    [commit],
  )

  const update = useCallback(
    (id: string, patch: Partial<BuildHistoryEntry>) =>
      commit((current) => current.map((e) => (e.id === id ? { ...e, ...patch } : e))),
    [commit],
  )

  const clear = useCallback(() => commit(() => []), [commit])

  return { entries, add, update, clear }
}
