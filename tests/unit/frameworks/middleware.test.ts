import { afterEach, describe, expect, it, vi } from 'vitest'

import { onRequest } from '@/frameworks/astro/middleware'

const page = (head = '') =>
  new Response(`<html><head>${head}</head></html>`, { headers: { 'content-type': 'text/html' } })

afterEach(() => vi.unstubAllEnvs())

describe('astro middleware', () => {
  it('links fonts.css under the base in HTML pages', async () => {
    vi.stubEnv('BASE_URL', '/docs')
    const html = await (await onRequest(null, async () => page())).text()
    expect(html).toContain('<link rel="stylesheet" href="/docs/fonts.css" />')
  })

  it('keeps a page that already links fonts.css', async () => {
    const head = '<link rel="stylesheet" href="/fonts.css">'
    const html = await (await onRequest(null, async () => page(head))).text()
    expect(html.match(/fonts\.css/g)).toHaveLength(1)
  })

  it('passes other responses through', async () => {
    const json = new Response('{}', { headers: { 'content-type': 'application/json' } })
    expect(await onRequest(null, async () => json)).toBe(json)
  })
})
