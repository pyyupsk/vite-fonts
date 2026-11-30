import type { Result } from './types'

// Google Fonts serves woff2 only to a modern browser User-Agent.
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
}

export function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e))
}

export async function safe<T>(promise: Promise<T>): Promise<Result<T>> {
  try {
    return [null, await promise]
  } catch (e) {
    return [toError(e), null]
  }
}

export function attempt<T>(fn: () => T): Result<T> {
  try {
    return [null, fn()]
  } catch (e) {
    return [toError(e), null]
  }
}

export function get(url: string): Promise<Result<Response>> {
  return safe(fetch(url, { headers: HEADERS }))
}
