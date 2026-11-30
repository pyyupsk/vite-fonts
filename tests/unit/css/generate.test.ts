import { describe, expect, it } from 'vitest'

import { normalize } from '@/config/normalize'
import { generateCss } from '@/css/generate'
import type { FontMetrics } from '@/metrics/lookup'
import type { FamilyConfig, FontFile } from '@/types'

const INTER_METRICS: FontMetrics = {
  ascent: 1984,
  descent: -494,
  lineGap: 0,
  unitsPerEm: 2048,
  xWidthAvg: 961,
  category: 'sans-serif',
}

const FILES: FontFile[] = [400, 700].map((weight) => ({
  url: `https://fonts.gstatic.com/inter-${weight}.woff2`,
  filename: `inter-${weight}-normal.woff2`,
  family: 'Inter',
  weight,
  style: 'normal',
  subset: 'latin',
  unicodeRange: 'U+0000-00FF',
}))

const ASSETS = Object.fromEntries(FILES.map((f) => [f.filename, `assets/${f.filename}`]))

function css(cfg: Partial<FamilyConfig> = {}, metrics: Partial<FontMetrics> | null = {}) {
  const { families } = normalize({ families: { inter: { family: 'Inter', ...cfg } } })
  const metricsMap: Record<string, FontMetrics> = metrics
    ? { inter: { ...INTER_METRICS, ...metrics } }
    : {}
  return generateCss(families, { inter: FILES }, ASSETS, metricsMap)
}

describe('generateCss font faces', () => {
  it('writes one @font-face per file with its asset URL, weight, display and range', () => {
    const out = css({ display: 'optional' })
    expect(out.match(/@font-face/g)).toHaveLength(2)
    expect(out).toContain("src: url('assets/inter-700-normal.woff2') format('woff2');")
    expect(out).toContain('font-weight: 700;')
    expect(out).toContain('font-display: optional;')
    expect(out).toContain('unicode-range: U+0000-00FF;')
    expect(out).not.toContain('fonts.gstatic.com')
  })

  it('exposes each family as a CSS variable and a Tailwind theme token', () => {
    const out = css({ variable: '--font-sans' })
    expect(out).toContain(":root {\n  --font-sans: 'Inter', sans-serif;\n}")
    expect(out).toContain('@theme inline {\n  --font-sans: var(--font-sans);\n}')
  })
})

describe('generateCss adjustFontFallback', () => {
  it('sizes a local system font to match and puts it in the stack', () => {
    const out = css({ adjustFontFallback: true })
    expect(out).toContain(
      "font-family: 'Inter Fallback';\n  src: local('Arial');\n  size-adjust: 106.31%;",
    )
    expect(out).toContain("--font-inter: 'Inter', 'Inter Fallback', sans-serif;")
  })

  it('picks the system font from the category', () => {
    expect(css({ adjustFontFallback: true }, { category: 'serif' })).toContain(
      "local('Times New Roman')",
    )
    expect(css({ adjustFontFallback: true }, { category: 'monospace' })).toContain(
      "local('Courier New')",
    )
  })

  it('uses a named system font', () => {
    expect(css({ adjustFontFallback: 'Courier New' })).toContain("local('Courier New')")
  })

  it('skips the fallback face for a font without known metrics', () => {
    const out = css({ adjustFontFallback: 'Helvetica' })
    expect(out).not.toContain('Fallback')
  })

  it('skips the fallback face when the web font has no metrics', () => {
    expect(css({ adjustFontFallback: true }, null)).not.toContain('Fallback')
  })

  it('writes no fallback face by default', () => {
    expect(css()).not.toContain('Fallback')
  })
})

describe('generateCss fallback stack', () => {
  it('does not repeat the generic family the user already set', () => {
    expect(css({ fallback: ['system-ui', 'sans-serif'] })).toContain(
      "--font-inter: 'Inter', system-ui, sans-serif;",
    )
  })

  it('ends with the generic family of the category', () => {
    expect(css({}, { category: 'monospace' })).toContain("--font-inter: 'Inter', monospace;")
    expect(css({}, { category: 'serif' })).toContain("--font-inter: 'Inter', serif;")
  })

  it('defaults to sans-serif without metrics', () => {
    expect(css({}, null)).toContain("--font-inter: 'Inter', sans-serif;")
  })
})
