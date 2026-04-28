/**
 * useRetry — Exponential Backoff with Jitter
 *
 * Senior Differentiator #2:
 *   On network failure, retry with exponential backoff (1s → 2s → 4s → 8s… max 30s).
 *   ±20% random jitter prevents thundering herd when many clients reconnect simultaneously.
 */

export interface RetryOptions {
  /** Maximum number of attempts (including the first) */
  maxAttempts: number
  /** Base delay in ms for the first retry */
  initialDelayMs: number
  /** Maximum delay cap in ms */
  maxDelayMs: number
  /** Exponential base (delay = initialDelay * base^(attempt-1)) */
  backoffBase: number
  /**
   * Optional predicate — return false to stop retrying (e.g., 4xx errors).
   * Default: always retry.
   */
  shouldRetry?: (error: unknown, attempt: number) => boolean
}

const DEFAULTS: RetryOptions = {
  maxAttempts: 3,
  initialDelayMs: 1_000,
  maxDelayMs: 30_000,
  backoffBase: 2,
}

export function useRetry(options: Partial<RetryOptions> = {}) {
  const opts: RetryOptions = { ...DEFAULTS, ...options }

  async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: unknown

    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
      try {
        return await fn()
      } catch (err) {
        lastError = err

        if (opts.shouldRetry && !opts.shouldRetry(err, attempt)) {
          throw err
        }

        if (attempt < opts.maxAttempts) {
          const base = opts.initialDelayMs * Math.pow(opts.backoffBase, attempt - 1)
          const capped = Math.min(base, opts.maxDelayMs)
          // ±20% jitter — prevents thundering herd
          const jittered = capped * (0.8 + Math.random() * 0.4)
          await _sleep(Math.round(jittered))
        }
      }
    }

    throw lastError
  }

  return { withRetry }
}

function _sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
