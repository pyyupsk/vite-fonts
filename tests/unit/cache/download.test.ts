import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

const brokenBody = () =>
  new Response(new ReadableStream({ pull: (c) => c.error(new Error('socket hang up')) }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout'] }).setTimerTickMode('nextTimerAsync')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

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

  const URL = 'https://fonts.gstatic.com/test.woff2'
  const ok = () => new Response(woff2)

  it.each([
    ['the connection fails', () => Promise.reject(new Error('fetch failed'))],
    ['the body stops halfway', async () => brokenBody()],
    ['the server returns 503', async () => new Response(null, { status: 503 })],
    ['the server returns 429', async () => new Response(null, { status: 429 })],
  ])('tries again when %s', async (_name, failure) => {
    const fetchMock = vi.fn(async () => ok()).mockImplementationOnce(failure)
    vi.stubGlobal('fetch', fetchMock)

    const [err, data] = await downloadFont(URL)

    expect(err).toBeNull()
    expect(data).toEqual(woff2)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('gives up after three attempts', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)

    const [err] = await downloadFont(URL)

    expect(err?.message).toContain('HTTP 503')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('does not try again on 404', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 404 }))
    vi.stubGlobal('fetch', fetchMock)

    await downloadFont(URL)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
