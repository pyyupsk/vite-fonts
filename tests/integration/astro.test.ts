import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { AstroInlineConfig } from 'astro'
import { build, dev } from 'astro'
import type { Plugin } from 'vite'
import { build as viteBuild } from 'vite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const FILES = vi.hoisted(() =>
  [400, 700].map((weight) => ({
    url: `https://fonts.gstatic.com/inter-${weight}.woff2`,
    filename: `inter-${weight}-normal.woff2`,
    family: 'Inter',
    weight,
    style: 'normal',
    subset: 'latin',
  })),
)

vi.mock('@/cache/manager', () => ({
  ensureFonts: vi.fn().mockResolvedValue([
    null,
    {
      files: { inter: FILES },
      report: { source: 'Google Fonts', downloaded: [], local: [], cached: [] },
    },
  ]),
}))

vi.mock('@/dts/generate', () => ({ generateDts: vi.fn().mockResolvedValue(null) }))

import { fonts } from '@/frameworks/astro/index'
import type { FontInject } from '@/types'

// Astro moves files into outDir with rename, which fails from the repo to a temp folder on another disk.
const STATIC_ROOT = resolve(__dirname, '../fixtures/astro')
const STATIC_OUT = join(STATIC_ROOT, 'dist')
const SRC = resolve(__dirname, '../../src')

let tmp: string

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'vite-fonts-astro-'))
  mkdirSync(join(tmp, 'cache', 'fonts'), { recursive: true })
  for (const f of FILES) writeFileSync(join(tmp, 'cache', 'fonts', f.filename), f.filename)
})

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true })
  rmSync(STATIC_OUT, { recursive: true, force: true })
})

function config(inject: FontInject): AstroInlineConfig {
  return {
    root: STATIC_ROOT,
    configFile: false,
    logLevel: 'silent',
    outDir: STATIC_OUT,
    cacheDir: join(tmp, 'astro-cache'),
    devToolbar: { enabled: false },
    integrations: [
      fonts({
        inject,
        families: { inter: { family: 'Inter', weights: [400, 700], preload: [400, 700] } },
      }),
    ],
    vite: {
      cacheDir: join(tmp, 'cache'),
      resolve: {
        alias: {
          '@pyyupsk/vite-fonts/astro/middleware': join(SRC, 'frameworks/astro/middleware.ts'),
          '@': SRC,
        },
      },
    },
  }
}

const preloadHrefs = (html: string) =>
  [...html.matchAll(/<link rel="preload"[^>]* href="([^"]+)"/g)].map((m) => m[1]!)

const stylesheets = (html: string) => html.match(/<link rel="stylesheet"[^>]*fonts\.css"/g) ?? []

describe('astro static build', () => {
  const page = (name: string) => readFileSync(join(STATIC_OUT, name, 'index.html'), 'utf8')

  it('preloads the fonts that each page needs, with the final URLs', async () => {
    await build({ ...config('auto'), base: '/docs' })

    const inter400 = expect.stringMatching(/^\/docs\/_astro\/inter-400-normal\..+\.woff2$/)
    const inter700 = expect.stringMatching(/^\/docs\/_astro\/inter-700-normal\..+\.woff2$/)
    expect(preloadHrefs(page(''))).toEqual([inter400, inter700])
    expect(preloadHrefs(page('chosen'))).toEqual([inter700])
    expect(preloadHrefs(page('none'))).toEqual([])
    expect(preloadHrefs(page('own'))).toEqual([inter400])
    for (const name of ['', 'chosen', 'none', 'own'])
      expect(stylesheets(page(name))).toHaveLength(1)

    const [href] = preloadHrefs(page('chosen'))
    expect(readFileSync(join(STATIC_OUT, href!.replace('/docs', '')), 'utf8')).toBe(
      'inter-700-normal.woff2',
    )
  })

  it('adds nothing when inject is manual', async () => {
    await build(config('manual'))

    expect(preloadHrefs(page(''))).toEqual([])
    expect(stylesheets(page(''))).toEqual([])
    expect(preloadHrefs(page('own'))).toHaveLength(1)
  })
})

describe('astro without a client build', () => {
  // Astro 5 skips the client build when no page has a client script.
  async function serverBuildOnly(preload: number[]) {
    const { hooks } = fonts({
      families: { inter: { family: 'Inter', weights: [400, 700], preload } },
    })
    const call = (name: string, args: unknown) =>
      (hooks as Record<string, (args: unknown) => unknown>)[name]?.(args)
    const plugins: Plugin[] = []
    call('astro:config:setup', {
      updateConfig: (c: { vite: { plugins?: Plugin[] } }) =>
        plugins.push(...(c.vite.plugins ?? [])),
      addMiddleware: () => {},
    })
    call('astro:config:done', { config: { build: { assets: '_astro' } } })

    const outDir = join(tmp, 'server-only')
    await viteBuild({
      root: resolve(__dirname, '../fixtures/ssr'),
      logLevel: 'silent',
      cacheDir: join(tmp, 'cache'),
      plugins,
      build: { outDir, assetsDir: '_astro', ssr: 'entry.js', ssrEmitAssets: true },
    })
    call('astro:build:done', { dir: pathToFileURL(outDir + '/') })
    return outDir
  }

  it('still writes fonts.css with every font', async () => {
    const outDir = await serverBuildOnly([700])

    const css = readFileSync(join(outDir, 'fonts.css'), 'utf8')
    const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]!)
    expect(urls.map((url) => readFileSync(join(outDir, url), 'utf8'))).toEqual(
      FILES.map((f) => f.filename),
    )
  })

  it('uses the preloaded file instead of a second copy', async () => {
    const outDir = await serverBuildOnly([400, 700])

    expect(readdirSync(join(outDir, '_astro')).filter((f) => f.endsWith('.woff2'))).toHaveLength(2)
  })
})

describe('astro dev server', () => {
  it('preloads the fonts that each page needs', async () => {
    // Astro serves no pages from its dev server when it finds this variable.
    vi.stubEnv('VITEST', undefined)
    const server = await dev({ ...config('auto'), server: { port: 0 } })
    const page = async (path: string) =>
      (await fetch(`http://localhost:${server.address.port}${path}`)).text()

    try {
      const inter400 = '/__fonts/inter-400-normal.woff2'
      const inter700 = '/__fonts/inter-700-normal.woff2'
      expect(preloadHrefs(await page('/'))).toEqual([inter400, inter700])
      expect(preloadHrefs(await page('/chosen'))).toEqual([inter700])
      expect(preloadHrefs(await page('/none'))).toEqual([])
      expect(preloadHrefs(await page('/own'))).toEqual([inter400])
    } finally {
      await server.stop()
      vi.unstubAllEnvs()
    }
  })
})
