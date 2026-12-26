import type { Result } from './types'

// Google Fonts serves woff2 only to a modern browser User-Agent.
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
}

const RETRY_DELAYS_MS = [500, 1000]

export type Reply<T> = { ok: true; res: Response; body: T } | { ok: false; res: Response }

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

function isTemporary(status: number): boolean {
  return status === 408 || status === 429 || status >= 500
}

async function request<T>(url: string, read: (res: Response) => Promise<T>): Promise<Reply<T>> {
  const res = await fetch(url, { headers: HEADERS })
  return res.ok ? { ok: true, res, body: await read(res) } : { ok: false, res }
}

// `read` runs inside the attempt, so a connection lost halfway through the body is tried again too.
export async function get<T>(
  url: string,
  read: (res: Response) => Promise<T>,
): Promise<Result<Reply<T>>> {
  for (const delay of RETRY_DELAYS_MS) {
    const result = await safe(request(url, read))
    const [err, reply] = result
    if (!err && !isTemporary(reply.res.status)) return result

    await new Promise((resolve) => setTimeout(resolve, delay))
  }

  return safe(request(url, read))
}
