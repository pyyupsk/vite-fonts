import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { suggestFonts } from '@/errors/suggest'
import { google } from '@/sources/google'

// Node 18 has no `toSorted`, and Vite 5 and 6 still run on it.
const original = Object.getOwnPropertyDescriptor(Array.prototype, 'toSorted')!

beforeEach(() => {
  Reflect.deleteProperty(Array.prototype, 'toSorted')
})

afterEach(() => {
  Reflect.defineProperty(Array.prototype, 'toSorted', original)
  vi.unstubAllGlobals()
})

it('suggests fonts without Array.prototype.toSorted', () => {
  expect(suggestFonts('Intre')).toContain('Inter')
})

it('builds the Google Fonts URL without Array.prototype.toSorted', async () => {
  const fetchMock = vi.fn(async (_url: string) => new Response('', { status: 404 }))
  vi.stubGlobal('fetch', fetchMock)
  await google.resolve({
    key: 'sans',
    family: 'Inter',
    source: 'google',
    weights: [700, 400],
    styles: ['normal', 'italic'],
    subsets: ['latin'],
    axes: [],
  } as unknown as Parameters<typeof google.resolve>[0])
  expect(decodeURIComponent(String(fetchMock.mock.calls[0]?.[0]))).toContain(
    'ital,wght@0,400;0,700;1,400;1,700',
  )
})
