import type { DataMode } from './types'

/**
 * Runtime configuration from Vite env variables. Only public values belong
 * here — never put API keys or secrets in VITE_* variables.
 *
 * VITE_USE_MOCK=true    → use labelled synthetic fixtures, make no backend calls.
 * VITE_API_BASE_URL     → optional absolute backend origin. Leave empty to use
 *                         same-origin paths (/api, /health) through the Vite proxy.
 */
const env = import.meta.env

export const DATA_MODE: DataMode = env.VITE_USE_MOCK === 'true' ? 'mock' : 'live'

export const IS_MOCK = DATA_MODE === 'mock'

export const API_BASE_URL: string = (env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

/** Backend README: poll roughly every second until completed/failed. */
export const BUILD_POLL_INTERVAL_MS = 1000

/** Stop polling and offer a retry instead of spinning forever. */
export const BUILD_POLL_TIMEOUT_MS = 5 * 60 * 1000

export const REQUEST_TIMEOUT_MS = 20_000
