import { get, safe } from '@/http'
import type { Result } from '@/types'

const ALLOWED_CONTENT_TYPES = ['font/woff2', 'application/octet-stream', 'application/font-woff2']

export async function downloadFont(url: string): Promise<Result<Uint8Array>> {
  const [err, res] = await get(url)
  if (err) return [err, null]

  if (!res.ok) {
    return [new Error(`Failed to download font: HTTP ${res.status} for ${url}`), null]
  }

  const contentType = res.headers.get('content-type') ?? ''
  if (!ALLOWED_CONTENT_TYPES.some((t) => contentType.includes(t))) {
    return [
      new Error(`Unexpected content-type "${contentType}" for ${url}. Expected woff2 font.`),
      null,
    ]
  }

  const [bodyErr, body] = await safe(res.arrayBuffer())
  if (bodyErr) return [bodyErr, null]
  return [null, new Uint8Array(body)]
}
