import { describe, expect, it } from 'vitest'

import { basePrefix, isRelativeBase } from '@/hooks/base'

describe('basePrefix', () => {
  it('returns an absolute base as is, with a trailing slash', () => {
    expect(basePrefix('/', 'a/b')).toBe('/')
    expect(basePrefix('/app/', '')).toBe('/app/')
    expect(basePrefix('/docs', '')).toBe('/docs/')
    expect(basePrefix('https://cdn.example.com/', 'x')).toBe('https://cdn.example.com/')
  })

  it('walks up from the directory with a relative base', () => {
    expect(basePrefix('./', '')).toBe('./')
    expect(basePrefix('', 'assets')).toBe('../')
    expect(basePrefix('./', 'a/b')).toBe('../../')
  })

  it('detects relative bases', () => {
    expect(isRelativeBase('')).toBe(true)
    expect(isRelativeBase('./')).toBe(true)
    expect(isRelativeBase('/app/')).toBe(false)
  })
})
