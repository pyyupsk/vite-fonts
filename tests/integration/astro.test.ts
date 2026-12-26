import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { build as astroBuild } from 'astro'
import type { Plugin } from 'vite'
import { build } from 'vite'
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
import type { FontsInput } from '@/types'

// Astro moves files into outDir with rename, which fails from the repo to a temp folder on another disk.
const STATIC_ROOT = resolve(__dirname, '../fixtures/astro')
const STATIC_OUT = join(STATIC_ROOT, 'dist')

let tmp: string
const PAGE =
  '<html><head>\n  <link rel="stylesheet" href="/docs/fonts.css" />\n</head><body></body></html>'

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'vite-fonts-astro-'))
  mkdirSync(join(tmp, 'cache', 'fonts'), { recursive: true })
  for (const f of FILES) writeFileSync(join(tmp, 'cache', 'fonts', f.filename), f.filename)
})

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true })
  rmSync(STATIC_OUT, { recursive: true, force: true })
})

// Runs the client build the way Astro does, then writes pages and calls build:done.
async function buildSite(input: FontsInput): Promise<string> {
  const integration = fonts(input)
  const hooks = integration.hooks as Record<string, (args: unknown) => void>
  let plugin: Plugin | undefined
  hooks['astro:config:setup']!({
    updateConfig: (c: { vite: { plugins: Plugin[] } }) => (plugin = c.vite.plugins[0]),
    addMiddleware: () => {},
  })

  const outDir = join(tmp, 'dist')
  await build({
    root: resolve(__dirname, '../fixtures/ssr'),
    base: '/docs/',
    logLevel: 'silent',
    cacheDir: join(tmp, 'cache'),
    plugins: [plugin!],
    build: { outDir, rollupOptions: { input: resolve(__dirname, '../fixtures/ssr/entry.js') } },
  })

  mkdirSync(join(outDir, 'about'), { recursive: true })
  writeFileSync(join(outDir, 'index.html'), PAGE)
  writeFileSync(join(outDir, 'about', 'index.html'), PAGE)
  hooks['astro:build:done']!({})
  return outDir
}

describe('astro integration', () => {
  it('adds preloads with the base to every page that Astro writes', async () => {
    const outDir = await buildSite({
      families: { inter: { family: 'Inter', weights: [400, 700] } },
    })
    for (const page of ['index.html', join('about', 'index.html')]) {
      const html = readFileSync(join(outDir, page), 'utf8')
      expect(html).toMatch(/href="\/docs\/assets\/inter-400-normal-[\w-]+\.woff2"/)
      expect(html).not.toContain('inter-700')
      expect(html.match(/fonts\.css/g)).toHaveLength(1)
    }
  })

  it('adds nothing when inject is manual', async () => {
    const outDir = await buildSite({ inject: 'manual', families: ['Inter'] })
    expect(readFileSync(join(outDir, 'index.html'), 'utf8')).toBe(PAGE)
  })

  it('gives static pages the final font URLs from the meta module', async () => {
    await astroBuild({
      root: STATIC_ROOT,
      configFile: false,
      logLevel: 'silent',
      outDir: STATIC_OUT,
      cacheDir: join(tmp, 'astro-cache'),
      integrations: [fonts({ inject: 'manual', families: ['Inter'] })],
      vite: { cacheDir: join(tmp, 'cache') },
    })

    const html = readFileSync(join(STATIC_OUT, 'index.html'), 'utf8')
    const href = html.match(/href="([^"]+\.woff2)"/)?.[1]
    expect(href).toMatch(/^\/_astro\/inter-400-normal/)
    expect(readFileSync(join(STATIC_OUT, href!), 'utf8')).toBe('inter-400-normal.woff2')
  })
})
