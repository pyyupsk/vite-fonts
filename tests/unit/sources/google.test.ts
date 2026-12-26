import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { normalize } from '@/config/normalize'
import { bunny, google } from '@/sources/google'
import type { FamilyConfig } from '@/types'

const FIXTURE_CSS = readFileSync(resolve(__dirname, '../../fixtures/inter-400-700.css'), 'utf8')
const ALL_SUBSETS = [
  'cyrillic-ext',
  'cyrillic',
  'greek-ext',
  'greek',
  'vietnamese',
  'latin-ext',
  'latin',
]

function family(cfg: Partial<FamilyConfig> = {}) {
  return normalize({ families: { inter: { family: 'Inter', ...cfg } } }).families[0]!
}

function stubCss(css = FIXTURE_CSS) {
  const fetchMock = vi
    .fn()
    .mockResolvedValue({ ok: true, status: 200, text: () => Promise.resolve(css) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const requestedUrl = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
  decodeURIComponent(fetchMock.mock.calls[call]![0] as string)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout'] }).setTimerTickMode('nextTimerAsync')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('google.resolve request', () => {
  it('asks for every static weight with the display value', async () => {
    const fetchMock = stubCss()
    await google.resolve(family())
    expect(requestedUrl(fetchMock)).toContain(
      'fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap',
    )
  })

  it('asks for the 100..900 range for a variable font', async () => {
    const fetchMock = stubCss()
    await google.resolve(family({ weights: ['variable'] }))
    expect(requestedUrl(fetchMock)).toContain('Inter:wght@100..900')
  })

  it('asks for both italic values per weight', async () => {
    const fetchMock = stubCss()
    await google.resolve(family({ weights: [400], styles: ['normal', 'italic'] }))
    expect(requestedUrl(fetchMock)).toContain('Inter:ital,wght@0,400;1,400')
  })

  it('puts extra variable axes before wght', async () => {
    const fetchMock = stubCss()
    await google.resolve(family({ weights: ['variable'], axes: ['wght', 'slnt'] }))
    expect(requestedUrl(fetchMock)).toContain('Inter:slnt,wght@0,100..900')
  })

  it('bunny uses its own host', async () => {
    const fetchMock = stubCss()
    await bunny.resolve(family())
    expect(requestedUrl(fetchMock)).toContain('fonts.bunny.net/css2?family=Inter')
  })
})

describe('google.resolve files', () => {
  it('keeps only the requested subsets', async () => {
    stubCss()
    const [, latin] = await google.resolve(family())
    stubCss()
    const [, all] = await google.resolve(family({ subsets: ALL_SUBSETS }))
    expect(latin).toHaveLength(2)
    expect(all).toHaveLength(14)
  })

  it('reads family, weight, style and a stable file name from each block', async () => {
    stubCss()
    const [, files] = await google.resolve(family())
    expect(files![0]).toMatchObject({
      family: 'Inter',
      weight: 400,
      style: 'normal',
      subset: 'latin',
      filename: 'inter-400-normal-latin.woff2',
    })
    expect(files!.map((f) => f.weight)).toEqual([400, 700])
  })
})

describe('google.resolve errors', () => {
  it('names the source when the font does not exist', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    const [err] = await bunny.resolve(family())
    expect(err?.message).toContain('not found on Bunny Fonts (HTTP 404)')
  })

  it('names the source on a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ENOTFOUND')))
    const [err] = await google.resolve(family())
    expect(err?.message).toContain('from Google Fonts')
    expect(err?.message).toContain('ENOTFOUND')
  })

  it('bunny retries a variable font with the range from metadata', async () => {
    const metadata = { axes: [{ tag: 'wght', min: 200, max: 900 }] }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 400 })
      .mockResolvedValueOnce({
        ok: true,
        text: () => Promise.resolve(`)]}'\n${JSON.stringify(metadata)}`),
      })
      .mockResolvedValue({ ok: true, status: 200, text: () => Promise.resolve(FIXTURE_CSS) })
    vi.stubGlobal('fetch', fetchMock)
    const [err] = await bunny.resolve(family({ weights: ['variable'] }))
    expect(err).toBeNull()
    expect(requestedUrl(fetchMock, 2)).toContain('fonts.bunny.net/css2?family=Inter:wght@200..900')
  })

  it('returns an error when the CSS body cannot be read', async () => {
    const res = { ok: true, status: 200, text: () => Promise.reject(new Error('socket hang up')) }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res))
    const [err] = await google.resolve(family())
    expect(err?.message).toContain('socket hang up')
  })
})
