import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ensureFonts } from '@/cache/manager'
import { normalize } from '@/config/normalize'

const MOCK_CSS = `/* latin */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(https://fonts.gstatic.com/s/inter/v20/stub.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}`

// Answers the CSS2 request with MOCK_CSS and every woff2 request with font bytes.
function fakeNetwork(css = MOCK_CSS) {
  return vi.fn(async (url: string) =>
    url.endsWith('.woff2')
      ? {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'font/woff2' }),
          arrayBuffer: async () => new TextEncoder().encode('wOF2').buffer,
        }
      : { ok: true, status: 200, text: async () => css },
  )
}

const fontRequests = (fetchMock: ReturnType<typeof fakeNetwork>) =>
  fetchMock.mock.calls.filter(([url]) => url.endsWith('.woff2')).length

let cacheDir: string
let fetchMock: ReturnType<typeof fakeNetwork>

beforeEach(() => {
  cacheDir = join(tmpdir(), `vite-fonts-test-${Date.now()}`)
  mkdirSync(cacheDir, { recursive: true })
  fetchMock = fakeNetwork()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  rmSync(cacheDir, { recursive: true, force: true })
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('ensureFonts', () => {
  it('downloads each family and returns its files by key', async () => {
    const [err, result] = await ensureFonts(normalize('Inter').families, 'google', cacheDir)

    expect(err).toBeNull()
    expect(result!.files['inter']!.map((f) => f.filename)).toEqual(['inter-400-normal-latin.woff2'])
    expect(readdirSync(cacheDir)).toContain('inter-400-normal-latin.woff2')
    expect(result!.report).toMatchObject({ source: 'Google Fonts', downloaded: ['Inter'] })
  })

  it('reuses the cache when the family config did not change', async () => {
    const { families } = normalize('Inter')

    await ensureFonts(families, 'google', cacheDir)
    fetchMock.mockClear()
    const [, result] = await ensureFonts(families, 'google', cacheDir)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result!.report.cached).toEqual(['Inter'])
    expect(result!.files['inter']).toHaveLength(1)
  })

  it('downloads again when a cached file was deleted', async () => {
    const { families } = normalize('Inter')
    await ensureFonts(families, 'google', cacheDir)
    rmSync(join(cacheDir, 'inter-400-normal-latin.woff2'))
    fetchMock.mockClear()

    const [, result] = await ensureFonts(families, 'google', cacheDir)

    expect(fontRequests(fetchMock)).toBe(1)
    expect(result!.report.downloaded).toEqual(['Inter'])
    expect(readdirSync(cacheDir)).toContain('inter-400-normal-latin.woff2')
  })

  it('downloads again when the family config changes', async () => {
    await ensureFonts(normalize('Inter').families, 'google', cacheDir)
    fetchMock.mockClear()
    await ensureFonts(normalize('Inter:variable').families, 'google', cacheDir)

    expect(fontRequests(fetchMock)).toBe(1)
  })

  it('ignores a manifest with an older format', async () => {
    writeFileSync(
      join(cacheDir, 'manifest.json'),
      JSON.stringify({ version: 1, families: { inter: { hash: 'x', files: [] } } }),
    )

    const [err] = await ensureFonts(normalize('Inter').families, 'google', cacheDir)

    expect(err).toBeNull()
    expect(fontRequests(fetchMock)).toBe(1)
  })

  it('removes families and files that are no longer in the config', async () => {
    await ensureFonts(normalize(['Inter', 'Roboto']).families, 'google', cacheDir)
    writeFileSync(join(cacheDir, 'stale.woff2'), '')

    await ensureFonts(normalize('Inter').families, 'google', cacheDir)

    expect(readdirSync(cacheDir).toSorted()).toEqual([
      'inter-400-normal-latin.woff2',
      'manifest.json',
    ])
  })

  it('copies local files instead of downloading', async () => {
    const path = join(cacheDir, '..', `local-${Date.now()}.woff2`)
    writeFileSync(path, 'local bytes')
    const families = normalize({
      families: { brand: { family: 'Brand', local: [{ path, weight: 400 }] } },
    }).families

    const [err, result] = await ensureFonts(families, 'google', cacheDir)
    rmSync(path)

    expect(err).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(result!.report.local).toEqual(['Brand'])
    expect(readFileSync(join(cacheDir, result!.files['brand']![0]!.filename), 'utf8')).toBe(
      'local bytes',
    )
  })

  it('keeps local files of two families apart when they share a file name', async () => {
    // 'brand' + 'bold-Regular.woff2' and 'brand-bold' + 'Regular.woff2' must not share a cache name.
    const dirs = ['a', 'b'].map((d) => join(cacheDir, '..', `local-${d}-${Date.now()}`))
    const paths = [join(dirs[0]!, 'bold-Regular.woff2'), join(dirs[1]!, 'Regular.woff2')]
    for (const [i, d] of dirs.entries()) {
      mkdirSync(d, { recursive: true })
      writeFileSync(paths[i]!, d)
    }
    const families = normalize({
      families: {
        brand: { family: 'One', local: [{ path: paths[0]!, weight: 400 }] },
        'brand-bold': { family: 'Two', local: [{ path: paths[1]!, weight: 400 }] },
      },
    }).families

    const [, result] = await ensureFonts(families, 'google', cacheDir)
    for (const d of dirs) rmSync(d, { recursive: true })

    const read = (key: string) =>
      readFileSync(join(cacheDir, result!.files[key]![0]!.filename), 'utf8')
    expect(read('brand')).toBe(dirs[0])
    expect(read('brand-bold')).toBe(dirs[1])
  })

  it('reports a missing local file', async () => {
    const families = normalize({
      families: {
        brand: { family: 'Brand', local: [{ path: '/missing/Brand.woff2', weight: 400 }] },
      },
    }).families

    const [err] = await ensureFonts(families, 'google', cacheDir)

    expect(err?.message).toContain('/missing/Brand.woff2')
    expect(err?.message).toContain('families.brand')
  })

  it('returns an error when the cache folder cannot be created', async () => {
    // A path under a regular file fails with ENOTDIR on every system.
    const file = join(cacheDir, 'not-a-dir')
    writeFileSync(file, '')
    const [err] = await ensureFonts(normalize('Inter').families, 'google', join(file, 'fonts'))
    expect(err?.message).toContain('ENOTDIR')
  })

  it('uses the configured source', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    const [err] = await ensureFonts(normalize('Inter').families, 'fontsource', cacheDir)
    expect(err?.message).toContain('not found on Fontsource')
  })
})
