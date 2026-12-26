import { afterEach, describe, expect, it, vi } from 'vitest'

const PRELOADS = vi.hoisted(() =>
  [400, 700].map((weight) => ({
    href: `/_astro/inter-${weight}.woff2`,
    type: 'font/woff2' as const,
    weights: [weight],
    subset: 'latin',
  })),
)

vi.mock('@pyyupsk/fonts/meta', () => ({ preloads: PRELOADS }))

import { onRequest } from '@/frameworks/astro/middleware'

const page = (head = '') =>
  new Response(`<html><head>${head}</head></html>`, { headers: { 'content-type': 'text/html' } })

const link = (href: string) =>
  `<link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin>`

afterEach(() => vi.unstubAllEnvs())

describe('astro middleware', () => {
  it('links fonts.css under the base in HTML pages', async () => {
    vi.stubEnv('BASE_URL', '/docs')
    const html = await (await onRequest({ locals: {} }, async () => page())).text()
    expect(html).toContain('<link rel="stylesheet" href="/docs/fonts.css" />')
  })

  it('keeps a page that already links fonts.css', async () => {
    const head = '<link rel="stylesheet" href="/fonts.css">'
    const html = await (await onRequest({ locals: {} }, async () => page(head))).text()
    expect(html.match(/fonts\.css/g)).toHaveLength(1)
  })

  it('passes other responses through', async () => {
    const json = new Response('{}', { headers: { 'content-type': 'application/json' } })
    expect(await onRequest({ locals: {} }, async () => json)).toBe(json)
  })

  async function preloadsOf(head: string, fontPreloads?: typeof PRELOADS) {
    const res = await onRequest({ locals: { fontPreloads } }, async () => page(head))
    const html = await res.text()
    return [...html.matchAll(/<link rel="preload"[^>]* href="([^"]+)"/g)].map((m) => m[1])
  }

  it('preloads every selected font by default', async () => {
    expect(await preloadsOf('')).toEqual(PRELOADS.map((p) => p.href))
  })

  it('preloads only what the page chooses', async () => {
    expect(await preloadsOf('', [PRELOADS[1]!])).toEqual([PRELOADS[1]!.href])
    expect(await preloadsOf('', [])).toEqual([])
  })

  it('leaves a page alone that preloads one of the fonts itself', async () => {
    expect(await preloadsOf(link(PRELOADS[0]!.href))).toEqual([PRELOADS[0]!.href])
  })

  it('does not repeat a chosen font that the page already links', async () => {
    expect(await preloadsOf(link(PRELOADS[0]!.href), PRELOADS)).toHaveLength(2)
  })

  it('keeps <meta charset> ahead of the added links', async () => {
    const res = await onRequest({ locals: {} }, async () => page('<meta charset="utf-8">'))
    expect(await res.text()).toMatch(/^<html><head><meta charset="utf-8">/)
  })

  it('drops the length and ETag of the old body and keeps the rest', async () => {
    const old = new Response('<html><head></head></html>', {
      status: 404,
      headers: {
        'content-type': 'text/html',
        'content-length': '26',
        etag: '"v1"',
        'x-custom': 'kept',
      },
    })

    const res = await onRequest({ locals: {} }, async () => old)

    expect(res.headers.get('content-length')).toBeNull()
    expect(res.headers.get('etag')).toBeNull()
    expect(res.headers.get('x-custom')).toBe('kept')
    expect(res.status).toBe(404)
  })

  it('adds nothing to a partial without a head', async () => {
    const partial = new Response('<header>Hi</header>', {
      headers: { 'content-type': 'text/html' },
    })
    const res = await onRequest({ locals: {} }, async () => partial)
    expect(await res.text()).toBe('<header>Hi</header>')
  })
})
