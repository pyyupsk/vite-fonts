import { get, safe } from '@/http'
import type { Result } from '@/types'

const WOFF2_SIGNATURE = 'wOF2'

export async function downloadFont(url: string): Promise<Result<Uint8Array>> {
  const [err, res] = await get(url)
  if (err) return [err, null]

  if (!res.ok) {
    return [new Error(`Failed to download font: HTTP ${res.status} for ${url}`), null]
  }

  const [bodyErr, body] = await safe(res.arrayBuffer())
  if (bodyErr) return [bodyErr, null]

  // Google Fonts sometimes labels a font as text/html, so only the bytes tell what it is
  const bytes = new Uint8Array(body)
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== WOFF2_SIGNATURE) {
    const contentType = res.headers.get('content-type') ?? ''
    return [new Error(`Expected a woff2 font from ${url}, got "${contentType}"`), null]
  }

  return [null, bytes]
}
