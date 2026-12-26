import { get } from '@/http'
import type { Result } from '@/types'

const WOFF2_SIGNATURE = 'wOF2'

export async function downloadFont(url: string): Promise<Result<Uint8Array>> {
  const [err, reply] = await get(url, (res) => res.arrayBuffer())
  if (err) return [err, null]

  if (!reply.ok) {
    return [new Error(`Failed to download font: HTTP ${reply.res.status} for ${url}`), null]
  }

  // Google Fonts sometimes labels a font as text/html, so only the bytes tell what it is
  const bytes = new Uint8Array(reply.body)
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== WOFF2_SIGNATURE) {
    const contentType = reply.res.headers.get('content-type') ?? ''
    return [new Error(`Expected a woff2 font from ${url}, got "${contentType}"`), null]
  }

  return [null, bytes]
}
