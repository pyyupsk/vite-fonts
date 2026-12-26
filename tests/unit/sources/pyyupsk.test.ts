import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { normalize } from '@/config/normalize'
import { pyyupsk } from '@/sources/pyyupsk'
import type { PyyupskMetadata } from '@/sources/pyyupsk'

const STATIC_METADATA: PyyupskMetadata = {
  family: {
    id: 'lobster',
    name: 'Lobster',
    wghtMin: null,
    wghtMax: null,
  },
  variants: [
    {
      id: 'lobster-400-normal',
      familyId: 'lobster',
      style: 'normal',
      weight: 400,
      postScriptName: 'Lobster-Regular',
      fileUrl: 'https://cdn.fasu.dev/fonts/ofl/lobster/lobster-normal-400.woff2',
    },
  ],
}

const VARIABLE_METADATA: PyyupskMetadata = {
  family: {
    id: 'inter',
    name: 'Inter',
    wghtMin: 100,
    wghtMax: 900,
  },
  variants: [
    {
      id: 'inter-400-normal',
      familyId: 'inter',
      style: 'normal',
      weight: 400,
      postScriptName: 'Inter-Regular',
      fileUrl: 'https://cdn.fasu.dev/fonts/ofl/inter/inter-normal-variable.woff2',
    },
    {
      id: 'inter-400-italic',
      familyId: 'inter',
      style: 'italic',
      weight: 400,
      postScriptName: 'Inter-Italic',
      fileUrl: 'https://cdn.fasu.dev/fonts/ofl/inter/inter-italic-variable.woff2',
    },
  ],
}

function stubMetadata(metadata: PyyupskMetadata) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(metadata) })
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

describe('pyyupsk.resolve', () => {
  it('looks the family up by its kebab-case id', async () => {
    const fetchMock = stubMetadata(STATIC_METADATA)
    await pyyupsk.resolve(normalize(['Fira Code']).families[0]!)
    expect(fetchMock.mock.calls[0]![0]).toBe('https://fonts-api.fasu.dev/api/fonts/fira-code')
  })

  it('returns the static weights that the metadata has', async () => {
    stubMetadata(STATIC_METADATA)
    const [, files] = await pyyupsk.resolve(normalize(['Lobster']).families[0]!)
    expect(files).toHaveLength(1)
    expect(files![0]).toMatchObject({ weight: 400, url: STATIC_METADATA.variants[0]!.fileUrl })
  })

  it('returns one variable-range file per style', async () => {
    stubMetadata(VARIABLE_METADATA)
    const inter = normalize({ families: { sans: { family: 'Inter', weights: ['variable'] } } })
    const [, files] = await pyyupsk.resolve(inter.families[0]!)
    expect(files).toEqual([expect.objectContaining({ weight: '100 900', style: 'normal' })])
  })

  it('rejects a variable request for a static-only family', async () => {
    stubMetadata(STATIC_METADATA)
    const [err] = await pyyupsk.resolve(normalize(['Lobster:variable']).families[0]!)
    expect(err?.message).toMatch(/does not provide a variable/)
  })

  it('rejects static weights for a variable-only family', async () => {
    stubMetadata(VARIABLE_METADATA)
    const [err] = await pyyupsk.resolve(normalize(['Inter']).families[0]!)
    expect(err?.message).toMatch(/only provides "Inter" as a variable font/)
  })

  it('returns an error for metadata that is not JSON', async () => {
    const res = { ok: true, json: () => Promise.reject(new SyntaxError('Unexpected token <')) }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res))
    const [err] = await pyyupsk.resolve(normalize(['Lobster']).families[0]!)
    expect(err?.message).toContain('Unexpected token <')
  })

  it('returns an error for JSON metadata in another shape', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }))
    const [err] = await pyyupsk.resolve(normalize(['Lobster']).families[0]!)
    expect(err?.message).toContain('in an unexpected format')
  })

  it('returns an error for a null variant', async () => {
    const metadata = { ...STATIC_METADATA, variants: [null] }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => metadata }))
    const [err] = await pyyupsk.resolve(normalize(['Lobster']).families[0]!)
    expect(err?.message).toContain('in an unexpected format')
  })
})
