import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import type { ViteDevServer } from 'vite'
import { createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const FILES = vi.hoisted(() => [
  {
    url: 'https://fonts.gstatic.com/stub.woff2',
    filename: 'inter-400-normal.woff2',
    family: 'Inter',
    weight: 400,
    style: 'normal',
    subset: 'latin',
  },
])

vi.mock('@/cache/manager', () => ({
  ensureFonts: vi.fn().mockResolvedValue([
    null,
    {
      files: { inter: FILES },
      report: { source: 'Google Fonts', downloaded: [], local: [], cached: [] },
    },
  ]),
}))

vi.mock('@/dts/generate', () => ({
  generateDts: vi.fn().mockResolvedValue(null),
}))

import { fonts } from '@/plugin'

describe('vite dev server integration', () => {
  let server: ViteDevServer
  let cacheDir: string
  let origin: string

  beforeAll(async () => {
    cacheDir = mkdtempSync(join(tmpdir(), 'vite-fonts-dev-'))
    mkdirSync(join(cacheDir, 'fonts'))
    writeFileSync(join(cacheDir, 'fonts', 'inter-400-normal.woff2'), 'font bytes')
    server = await createServer({
      root: resolve(__dirname, '../fixtures/basic'),
      cacheDir,
      logLevel: 'silent',
      server: { port: 0 },
      plugins: [fonts('Inter')],
    })
    await server.listen()
    origin = server.resolvedUrls!.local[0]!.replace(/\/$/, '')
  })

  afterAll(async () => {
    await server.close()
    rmSync(cacheDir, { recursive: true, force: true })
  })

  it('serves the stylesheet at /fonts.css and /@pyyupsk/fonts', async () => {
    for (const path of ['/fonts.css', '/@pyyupsk/fonts']) {
      const res = await fetch(origin + path)
      expect(res.headers.get('content-type')).toBe('text/css')
      expect(await res.text()).toContain("src: url('/__fonts/inter-400-normal.woff2')")
    }
  })

  it('serves cached font files as immutable woff2', async () => {
    const res = await fetch(`${origin}/__fonts/inter-400-normal.woff2`)
    expect(res.headers.get('content-type')).toBe('font/woff2')
    expect(res.headers.get('cache-control')).toContain('immutable')
    expect(await res.text()).toBe('font bytes')
  })

  it('loads the meta and ?url modules', async () => {
    const meta = await server.ssrLoadModule('@pyyupsk/fonts/meta')
    const url = await server.ssrLoadModule('@pyyupsk/fonts?url')
    expect(meta.preloads).toEqual([
      {
        href: '/__fonts/inter-400-normal.woff2',
        type: 'font/woff2',
        weights: [400],
        subset: 'latin',
      },
    ])
    expect(url.default).toBe('/fonts.css')
  })

  it('links the preload and the stylesheet in index.html', async () => {
    const html = await (await fetch(origin + '/')).text()
    expect(html).toContain(
      '<link rel="preload" as="font" type="font/woff2" href="/__fonts/inter-400-normal.woff2" crossorigin>',
    )
    expect(html).toContain('<link rel="stylesheet" href="/@pyyupsk/fonts">')
  })
})
