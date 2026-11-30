import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import { extractMetrics } from '@/metrics/extract'

const fakeFont = {
  'OS/2': { xAvgCharWidth: 581, sFamilyClass: 0 },
  post: { isFixedPitch: 0 },
  capHeight: 710,
  ascent: 1005,
  descent: -295,
  lineGap: 0,
  unitsPerEm: 1000,
  // Space is 200 wide, every letter 500, so the weighted average is about 446 (OS/2 says 581).
  glyphForCodePoint: (cp: number) => ({ id: 1, advanceWidth: cp === 32 ? 200 : 500 }),
}

// A file that holds the text 'thai' acts as a subset without Latin glyphs.
const thaiFont = { ...fakeFont, glyphForCodePoint: () => ({ id: 0, advanceWidth: 0 }) }

vi.mock('fontkit', () => ({
  create: (bytes: Buffer) => (bytes.toString() === 'thai' ? thaiFont : fakeFont),
}))

const file = {
  url: '',
  filename: 'f.woff2',
  family: 'Geist',
  weight: 400,
  style: 'normal',
  subset: 'latin',
} as const

describe('extractMetrics', () => {
  it('uses the letter-frequency width average, not OS/2 xAvgCharWidth', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vf-'))
    writeFileSync(join(dir, file.filename), '')
    const metrics = await extractMetrics([file], dir)
    expect(metrics?.xWidthAvg).toBe(446)
  })
})

describe('extractMetrics category', () => {
  async function categoryOf(family: string): Promise<string | undefined> {
    const dir = mkdtempSync(join(tmpdir(), 'vf-'))
    writeFileSync(join(dir, file.filename), '')
    return (await extractMetrics([{ ...file, family }], dir))?.category
  }

  it('uses the Capsize category when the font has no sFamilyClass', async () => {
    expect(await categoryOf('Lora')).toBe('serif')
    expect(await categoryOf('Geist Mono')).toBe('monospace')
  })

  it('falls back to sans-serif for unknown families', async () => {
    expect(await categoryOf('Geist')).toBe('sans-serif')
  })
})

describe('extractMetrics file choice', () => {
  it('measures the latin subset when another subset comes first', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vf-'))
    const thai = { ...file, filename: 'thai.woff2', subset: 'thai' }
    writeFileSync(join(dir, thai.filename), 'thai')
    writeFileSync(join(dir, file.filename), '')
    expect((await extractMetrics([thai, file], dir))?.xWidthAvg).toBe(446)
  })
})
