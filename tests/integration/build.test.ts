import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import type { Rolldown } from 'vite'
import { build, createBuilder } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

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

vi.mock('@/dts/generate', () => ({
  generateDts: vi.fn().mockResolvedValue(null),
}))

import { fonts } from '@/plugin'

const ROOT = resolve(__dirname, '../fixtures/ssr')
const PRELOAD_RE = /\/assets\/inter-\d+-normal-[\w-]+\.woff2/g

let tmp: string

async function run(ssr: boolean): Promise<Rolldown.RolldownOutput> {
  const out = await build({
    root: ROOT,
    logLevel: 'silent',
    cacheDir: join(tmp, 'cache'),
    plugins: [
      fonts({ families: { inter: { family: 'Inter', weights: [400, 700], preload: [700] } } }),
    ],
    build: {
      write: false,
      outDir: join(tmp, ssr ? 'server' : 'client'),
      ssr: ssr ? 'entry.js' : undefined,
      rollupOptions: ssr ? undefined : { input: join(ROOT, 'entry.js') },
    },
  })
  return out as Rolldown.RolldownOutput
}

function preloadHrefs(out: Rolldown.RolldownOutput): string[] {
  const code = out.output.flatMap((o) => (o.type === 'chunk' ? [o.code] : [])).join('\n')
  return code.match(PRELOAD_RE) ?? []
}

describe('vite build integration', () => {
  let client: Rolldown.RolldownOutput
  let server: Rolldown.RolldownOutput

  beforeAll(async () => {
    tmp = mkdtempSync(join(tmpdir(), 'vite-fonts-build-'))
    const fontsDir = join(tmp, 'cache', 'fonts')
    mkdirSync(fontsDir, { recursive: true })
    for (const f of FILES) writeFileSync(join(fontsDir, f.filename), `bytes of ${f.filename}`)
    client = await run(false)
    server = await run(true)
  })

  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true })
  })

  it('emits each font file exactly once', () => {
    const woff2 = client.output.filter((o) => o.fileName.endsWith('.woff2')).map((o) => o.name)
    expect(woff2.toSorted()).toEqual(FILES.map((f) => f.filename))
  })

  it('client meta preloads point at the emitted hashed asset', () => {
    const emitted = client.output.find((o) => o.name === 'inter-700-normal.woff2')
    expect(preloadHrefs(client)).toEqual([`/${emitted!.fileName}`])
  })

  it('SSR meta preloads match the client asset URLs', () => {
    expect(preloadHrefs(server)).toEqual(preloadHrefs(client))
  })
})

describe('@pyyupsk/fonts?url', () => {
  async function urlFrom(base?: string): Promise<string> {
    const entry = join(tmp, 'url-entry.js')
    writeFileSync(entry, "import url from '@pyyupsk/fonts?url'\nconsole.log(url)\n")
    const out = (await build({
      root: ROOT,
      base,
      logLevel: 'silent',
      cacheDir: join(tmp, 'cache'),
      plugins: [fonts('Inter')],
      build: { write: false, outDir: join(tmp, 'url'), rollupOptions: { input: entry } },
    })) as Rolldown.RolldownOutput
    const code = out.output.flatMap((o) => (o.type === 'chunk' ? [o.code] : [])).join('\n')
    return code.match(/["'`]([^"'`]*fonts\.css)["'`]/)?.[1] ?? ''
  }

  beforeAll(() => {
    tmp = mkdtempSync(join(tmpdir(), 'vite-fonts-url-'))
    const fontsDir = join(tmp, 'cache', 'fonts')
    mkdirSync(fontsDir, { recursive: true })
    for (const f of FILES) writeFileSync(join(fontsDir, f.filename), `bytes of ${f.filename}`)
  })

  afterAll(() => {
    rmSync(tmp, { recursive: true, force: true })
  })

  it('resolves to /fonts.css with the default base', async () => {
    expect(await urlFrom()).toBe('/fonts.css')
  })

  it('includes the configured base', async () => {
    expect(await urlFrom('/app/')).toBe('/app/fonts.css')
  })

  it('resolves from the chunk with a relative base', async () => {
    expect(await urlFrom('./')).toBe('../fonts.css')
  })
})

describe('html and fonts.css output', () => {
  async function buildPage(inject?: 'auto' | 'manual') {
    const outDir = join(tmp, `html-${inject}`)
    await build({
      root: resolve(__dirname, '../fixtures/basic'),
      logLevel: 'silent',
      cacheDir: join(tmp, 'cache'),
      plugins: [fonts({ inject, families: { inter: { family: 'Inter', weights: [400, 700] } } })],
      build: { outDir },
    })
    return {
      html: readFileSync(join(outDir, 'index.html'), 'utf8'),
      css: readFileSync(join(outDir, 'fonts.css'), 'utf8'),
    }
  }

  beforeAll(() => {
    tmp = mkdtempSync(join(tmpdir(), 'vite-fonts-html-'))
    const fontsDir = join(tmp, 'cache', 'fonts')
    mkdirSync(fontsDir, { recursive: true })
    for (const f of FILES) writeFileSync(join(fontsDir, f.filename), `bytes of ${f.filename}`)
  })

  afterAll(() => rmSync(tmp, { recursive: true, force: true }))

  it('writes fonts.css with URLs relative to it', async () => {
    const { css } = await buildPage()
    expect(css).toMatch(/src: url\('assets\/inter-400-normal-[\w-]+\.woff2'\)/)
    expect(css).toContain("--font-inter: 'Inter', sans-serif;")
  })

  it('links the preload and fonts.css in the built page', async () => {
    const { html } = await buildPage('auto')
    expect(html).toMatch(
      /<link rel="preload" as="font" type="font\/woff2" href="\/assets\/inter-400-normal-[\w-]+\.woff2" crossorigin>/,
    )
    expect(html).not.toContain('inter-700')
    expect(html).toContain('<link rel="stylesheet" href="/fonts.css">')
  })

  it('links fonts.css once when each environment loads its own config', async () => {
    const outDir = join(tmp, 'html-environments')
    const builder = await createBuilder({
      root: resolve(__dirname, '../fixtures/basic'),
      logLevel: 'silent',
      cacheDir: join(tmp, 'cache'),
      builder: {},
      // A config file gives new plugin instances every time Vite loads it.
      get plugins() {
        return [fonts('Inter')]
      },
      build: { outDir },
    })

    await builder.build(builder.environments.client!)

    const html = readFileSync(join(outDir, 'index.html'), 'utf8')
    expect(html.match(/<link rel="stylesheet"[^>]*>/g)).toEqual([
      '<link rel="stylesheet" href="/fonts.css">',
    ])
  })

  it('leaves the page alone with inject: manual', async () => {
    const { html } = await buildPage('manual')
    expect(html).not.toContain('fonts.css')
    expect(html).not.toContain('rel="preload"')
  })
})
