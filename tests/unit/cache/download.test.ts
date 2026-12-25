import { afterEach, describe, expect, it, vi } from 'vitest'

import { downloadFont } from '@/cache/download'

const woff2 = new TextEncoder().encode('wOF2 and the rest')

function mockFetch(status: number, body: Uint8Array, contentType = 'font/woff2') {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => contentType },
      arrayBuffer: () => Promise.resolve(body.buffer),
    }),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('downloadFont', () => {
  it('returns bytes on success', async () => {
    mockFetch(200, woff2)

    const [err, data] = await downloadFont('https://fonts.gstatic.com/test.woff2')
    expect(err).toBeNull()
    expect(data).toEqual(woff2)
  })

  it('accepts a font that the server labels as HTML', async () => {
    mockFetch(200, woff2, 'text/html; charset=utf-8')

    const [err, data] = await downloadFont('https://fonts.gstatic.com/test.woff2')
    expect(err).toBeNull()
    expect(data).toEqual(woff2)
  })

  it('returns error on non-200', async () => {
    mockFetch(404, new Uint8Array())
    const [err] = await downloadFont('https://fonts.gstatic.com/test.woff2')
    expect(err).toBeInstanceOf(Error)
    expect(err?.message).toContain('404')
  })

  it.each(['<!doctype html>', 'wOF', ''])('returns error when the body is "%s"', async (body) => {
    mockFetch(200, new TextEncoder().encode(body))
    const [err] = await downloadFont('https://fonts.gstatic.com/test.woff2')
    expect(err).toBeInstanceOf(Error)
    expect(err?.message).toContain('Expected a woff2 font')
  })

  it('returns an error when the body cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: { get: () => 'font/woff2' },
        arrayBuffer: () => Promise.reject(new Error('socket hang up')),
      }),
    )
    const [err] = await downloadFont('https://fonts.gstatic.com/test.woff2')
    expect(err?.message).toContain('socket hang up')
  })
})
