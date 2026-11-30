import { describe, expect, it } from 'vitest'

import { computeOverrides, getFallbackMetrics } from '@/metrics/lookup'
import type { FontMetrics } from '@/metrics/lookup'

const INTER: FontMetrics = {
  ascent: 1984,
  descent: -494,
  lineGap: 0,
  unitsPerEm: 2048,
  xWidthAvg: 961,
  category: 'sans-serif',
}

describe('computeOverrides', () => {
  it('scales the fallback by the width ratio and divides the vertical metrics by it', () => {
    expect(computeOverrides(INTER, getFallbackMetrics('Arial')!)).toEqual({
      sizeAdjust: '106.31%',
      ascentOverride: '91.13%',
      descentOverride: '22.69%',
      lineGapOverride: '0.00%',
    })
  })

  it('keeps size-adjust at 100% when the web font has no width', () => {
    expect(
      computeOverrides({ ...INTER, xWidthAvg: 0 }, getFallbackMetrics('Arial')!).sizeAdjust,
    ).toBe('100.00%')
  })
})
