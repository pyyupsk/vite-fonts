import {
  computeOverrides,
  defaultFallbackName,
  getFallbackMetrics,
  lookupMetrics,
} from '@/metrics/lookup'
import type { FontMetrics } from '@/metrics/lookup'
import type { FontFile } from '@/sources/google'
import type { NormalizedFamily } from '@/types'

import { buildFallbackFontFace } from './fallback'
import { buildFontFace } from './font-face'
import { buildThemeBlock } from './theme'

function resolveFallbackName(
  family: NormalizedFamily,
  metricsMap: Record<string, FontMetrics>,
): string | null {
  if (!family.adjustFontFallback) return null
  if (typeof family.adjustFontFallback === 'string') return family.adjustFontFallback
  const metrics = lookupMetrics(family.family, metricsMap)
  if (!metrics) return null
  return defaultFallbackName(metrics.category)
}

function buildSidecarFontFace(
  family: NormalizedFamily,
  metricsMap: Record<string, FontMetrics>,
): string | null {
  const fallbackName = resolveFallbackName(family, metricsMap)
  if (!fallbackName) return null

  const webMetrics = lookupMetrics(family.family, metricsMap)
  const fallbackMetrics = getFallbackMetrics(fallbackName)
  if (!webMetrics || !fallbackMetrics) return null

  const overrides = computeOverrides(webMetrics, fallbackMetrics)
  return buildFallbackFontFace(family.family, fallbackName, overrides)
}

function rootVar(family: NormalizedFamily, metricsMap: Record<string, FontMetrics>): string {
  const fallbackFamilyName = resolveFallbackName(family, metricsMap)
  const category = lookupMetrics(family.family, metricsMap)?.category
  const generic = category === 'serif' || category === 'monospace' ? category : 'sans-serif'
  const fallbackStack = [
    ...(fallbackFamilyName ? [`'${family.family} Fallback'`] : []),
    ...family.fallback,
  ]
  if (!fallbackStack.includes(generic)) fallbackStack.push(generic)
  return `  ${family.variable}: '${family.family}', ${fallbackStack.join(', ')};`
}

export function generateCss(
  families: NormalizedFamily[],
  filesMap: Record<string, FontFile[]>,
  assetMap: Record<string, string>,
  metricsMap: Record<string, FontMetrics> = {},
): string {
  const parts: string[] = []

  for (const family of families) {
    const files = filesMap[family.key] ?? []
    for (const file of files) {
      const assetPath = assetMap[file.filename] ?? file.filename
      parts.push(buildFontFace(file, assetPath, family.display))
    }

    const sidecar = buildSidecarFontFace(family, metricsMap)
    if (sidecar) parts.push(sidecar)
  }

  const rootVars = families.map((f) => rootVar(f, metricsMap)).join('\n')
  parts.push(`:root {\n${rootVars}\n}`, buildThemeBlock(families))

  return parts.filter(Boolean).join('\n\n')
}
