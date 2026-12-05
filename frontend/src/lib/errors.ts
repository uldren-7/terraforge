/** Error thrown by every `api.*` call, in both live and mock mode. */
export class ApiError extends Error {
  /** HTTP status, or 0 for network/timeout/parse failures. */
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }

  get isNotFound(): boolean {
    return this.status === 404
  }

  /** 409: build not completed, or no cached observations for the build's region. */
  get isConflict(): boolean {
    return this.status === 409
  }

  /** 503: satellite dataset unavailable or invalid. */
  get isUnavailable(): boolean {
    return this.status === 503
  }
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong.'
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
