import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { normalize } from '@/config/normalize'
import { fontsource } from '@/sources/fontsource'
import type { FontsourceMetadata } from '@/sources/fontsource'
import type { FamilyConfig } from '@/types'

const METADATA: FontsourceMetadata = {
  id: 'inter',
  family: 'Inter',
  subsets: ['latin'],
  weights: [400, 700],
  styles: ['normal', 'italic'],
  variable: true,
  unicodeRange: { latin: 'U+0000-00FF' },
  variants: {
    400: {
      normal: {
        latin: {
          url: {
            woff2: 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.woff2',
            woff: '',
          },
        },
      },
      italic: {
        latin: {
          url: {
            woff2: 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-italic.woff2',
            woff: '',
          },
        },
      },
    },
    700: {
      normal: {
        latin: {
          url: {
            woff2: 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-700-normal.woff2',
            woff: '',
          },
        },
      },
      italic: {
        latin: {
          url: {
            woff2: 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-700-italic.woff2',
            woff: '',
          },
        },
      },
    },
  },
}

function family(cfg: Partial<FamilyConfig>) {
  return normalize({ families: { sans: { family: 'Fira Code', ...cfg } } }).families[0]!
}

function stubMetadata() {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(METADATA) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout'] }).setTimerTickMode('nextTimerAsync')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('fontsource.resolve', () => {
  it('looks the family up by its kebab-case id', async () => {
    const fetchMock = stubMetadata()
    await fontsource.resolve(family({ weights: [400] }))
    expect(fetchMock.mock.calls[0]![0]).toBe('https://api.fontsource.org/v1/fonts/fira-code')
  })

  it('returns one file per weight and style that the metadata has', async () => {
    stubMetadata()
    const [, files] = await fontsource.resolve(
      family({ weights: [400, 700, 900], styles: ['normal', 'italic'] }),
    )
    expect(files!.map((f) => `${f.weight}-${f.style}`)).toEqual([
      '400-normal',
      '400-italic',
      '700-normal',
      '700-italic',
    ])
    expect(files![0]).toMatchObject({
      url: 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.woff2',
      filename: 'inter-400-normal-latin.woff2',
      unicodeRange: 'U+0000-00FF',
    })
  })

  it('rejects variable weights without a request', async () => {
    const fetchMock = stubMetadata()
    const [err] = await fontsource.resolve(family({ weights: ['variable'] }))
    expect(err?.message).toMatch(/does not support variable/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports an unknown family', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    const [err] = await fontsource.resolve(family({ weights: [400] }))
    expect(err?.message).toContain('not found on Fontsource (HTTP 404)')
  })

  it('returns an error for metadata that is not JSON', async () => {
    const res = { ok: true, json: () => Promise.reject(new SyntaxError('Unexpected token <')) }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res))
    const [err] = await fontsource.resolve(family({ weights: [400] }))
    expect(err?.message).toContain('Unexpected token <')
  })

  it('returns an error for JSON metadata in another shape', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }))
    const [err] = await fontsource.resolve(family({ weights: [400] }))
    expect(err?.message).toContain(
      'Fontsource sent metadata for "Fira Code" in an unexpected format',
    )
  })

  it('returns an error for a variant without a URL', async () => {
    const metadata = { ...METADATA, variants: { 400: { normal: { latin: {} } } } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => metadata }))
    const [err] = await fontsource.resolve(family({ weights: [400] }))
    expect(err?.message).toContain('in an unexpected format')
  })
})
