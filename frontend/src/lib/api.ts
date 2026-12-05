import { API_BASE_URL, IS_MOCK, REQUEST_TIMEOUT_MS } from './config'
import { ApiError } from './errors'
import type { Analysis, AppConfig, Build, BuildCreated, BuildList, Comparison, Health, Periods } from './types'
import { mockApi } from '../mocks/mockApi'

/**
 * The single API adapter for the frontend. Components must call `api.*`
 * rather than `fetch` directly.
 *
 * Mode is fixed at startup (see config.ts). A failed live request throws
 * ApiError — it never silently falls back to mock data.
 */

/** FastAPI `detail` can be a string, `{message, errors}` or a 422 validation list. */
function readDetail(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('detail' in body)) return null
  const detail = (body as { detail: unknown }).detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (item && typeof item === 'object' && 'msg' in item ? String(item.msg) : null))
      .filter(Boolean)
    return messages.length ? messages.join('; ') : null
  }
  if (detail && typeof detail === 'object' && 'message' in detail) {
    return String((detail as { message: unknown }).message)
  }
  return null
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs)
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal,
      headers: { Accept: 'application/json', ...init?.headers },
    })
  } catch (error) {
    if (init?.signal?.aborted) throw error // caller cancelled; let it propagate untouched
    if (timeout.aborted) throw new ApiError('The TerraForge API did not respond in time.', 0)
    throw new ApiError('Cannot reach the TerraForge API. Is the backend running on port 8000?', 0)
  }

  let body: unknown = null
  const text = await response.text()
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      if (response.ok) throw new ApiError('The API returned a response that is not JSON.', response.status)
    }
  }

  if (!response.ok) {
    const detail = readDetail(body)
    if (!detail && response.status >= 502 && response.status <= 504) {
      // The Vite proxy answers 502/504 when the FastAPI server is not running.
      throw new ApiError(
        `Cannot reach the TerraForge API (HTTP ${response.status}). Is the backend running on port 8000?`,
        response.status,
      )
    }
    throw new ApiError(detail ?? `Request failed with HTTP ${response.status}.`, response.status)
  }
  return body as T
}

function assertShape(condition: unknown, what: string): asserts condition {
  if (!condition) throw new ApiError(`Unexpected ${what} response from the API.`, 0)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const liveApi = {
  listBuilds(offset: number, signal?: AbortSignal): Promise<BuildList> {
    return request<BuildList>(`/api/builds?offset=${offset}`, { signal })
  },

  health(signal?: AbortSignal): Promise<Health> {
    return request<Health>('/health', { signal })
  },

  async createBuild(prompt: string, signal?: AbortSignal): Promise<BuildCreated> {
    const created = await request<BuildCreated>('/api/build', {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ request: prompt }),
    })
    assertShape(isObject(created) && typeof created.id === 'string', 'build creation')
    return created
  },

  async getBuild(id: string, signal?: AbortSignal): Promise<Build> {
    const build = await request<Build>(`/api/build/${encodeURIComponent(id)}`, { signal })
    assertShape(
      isObject(build) && typeof build.status === 'string' && isObject(build.artifacts),
      'build status',
    )
    return build
  },

  getApp(id: string, signal?: AbortSignal): Promise<AppConfig> {
    return request<AppConfig>(`/api/app/${encodeURIComponent(id)}`, { signal })
  },

  async getAnalysis(id: string, signal?: AbortSignal): Promise<Analysis> {
    const analysis = await request<Analysis>(`/api/analysis/${encodeURIComponent(id)}`, { signal })
    assertShape(isObject(analysis) && Array.isArray(analysis.cells), 'analysis')
    return analysis
  },
}

export const comparisons = {
  list: (id: string, signal?: AbortSignal) => request<Comparison[]>(`/api/app/${id}/comparisons`, { signal }),
  search: (id: string, periods: Periods, signal?: AbortSignal) => request<Comparison>(`/api/app/${id}/comparisons`, {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(periods),
  }, 180000),
  read: (id: string, key: string, signal: AbortSignal) => request<Analysis>(`/api/app/${id}/comparisons/${encodeURIComponent(key)}`, { signal }),
}

export { ApiError } from './errors'

export type TerraForgeApi = typeof liveApi

export const api: TerraForgeApi = IS_MOCK ? mockApi : liveApi
