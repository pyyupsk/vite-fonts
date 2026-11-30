import { computeOverrides, defaultFallbackName, getFallbackMetrics } from '@/metrics/lookup'
import type { FallbackOverrides, FontMetrics } from '@/metrics/lookup'
import type { FontDisplay, FontFile, NormalizedFamily } from '@/types'

function buildFallbackFontFace(
  family: string,
  fallbackName: string,
  overrides: FallbackOverrides,
): string {
  return `@font-face {
  font-family: '${family} Fallback';
  src: local('${fallbackName}');
  size-adjust: ${overrides.sizeAdjust};
  ascent-override: ${overrides.ascentOverride};
  descent-override: ${overrides.descentOverride};
  line-gap-override: ${overrides.lineGapOverride};
}`
}

function buildFontFace(file: FontFile, assetPath: string, display: FontDisplay): string {
  const unicodeRange = file.unicodeRange ? `\n  unicode-range: ${file.unicodeRange};` : ''
  return `@font-face {
  font-family: '${file.family}';
  font-style: ${file.style};
  font-weight: ${file.weight};
  font-display: ${display};
  src: url('${assetPath}') format('woff2');${unicodeRange}
}`
}

function buildThemeBlock(families: NormalizedFamily[]): string {
  if (families.length === 0) return ''

  const vars = families.map((f) => `  ${f.variable}: var(${f.variable});`).join('\n')

  return `@theme inline {\n${vars}\n}`
}

function fallbackFontName(family: NormalizedFamily, metrics?: FontMetrics): string | null {
  if (!family.adjustFontFallback || !metrics) return null
  const name =
    typeof family.adjustFontFallback === 'string'
      ? family.adjustFontFallback
      : defaultFallbackName(metrics.category)
  return getFallbackMetrics(name) ? name : null
}

function rootVar(
  family: NormalizedFamily,
  metrics: FontMetrics | undefined,
  hasFallbackFace: boolean,
): string {
  const generic = metrics?.category ?? 'sans-serif'
  const stack = [...(hasFallbackFace ? [`'${family.family} Fallback'`] : []), ...family.fallback]
  if (!stack.includes(generic)) stack.push(generic)
  return `  ${family.variable}: '${family.family}', ${stack.join(', ')};`
}

export function generateCss(
  families: NormalizedFamily[],
  filesMap: Record<string, FontFile[]>,
  assetMap: Record<string, string>,
  metricsMap: Record<string, FontMetrics> = {},
): string {
  const parts: string[] = []
  const rootVars: string[] = []

  for (const family of families) {
    for (const file of filesMap[family.key] ?? []) {
      parts.push(buildFontFace(file, assetMap[file.filename]!, family.display))
    }

    const metrics = metricsMap[family.key]
    const fallbackName = fallbackFontName(family, metrics)
    if (metrics && fallbackName) {
      const overrides = computeOverrides(metrics, getFallbackMetrics(fallbackName)!)
      parts.push(buildFallbackFontFace(family.family, fallbackName, overrides))
    }
    rootVars.push(rootVar(family, metrics, fallbackName !== null))
  }

  parts.push(`:root {\n${rootVars.join('\n')}\n}`, buildThemeBlock(families))
  return parts.filter(Boolean).join('\n\n')
}
