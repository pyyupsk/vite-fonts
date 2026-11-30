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

vi.mock('fontkit', () => ({ create: () => fakeFont }))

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
