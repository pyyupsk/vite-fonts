import { fontNotFoundError, networkError } from '@/errors/messages'
import { get } from '@/http'
import type { Reply } from '@/http'
import { slug, subsetSlug } from '@/slug'
import type { FontFile, FontSourceDef, NormalizedFamily, Result } from '@/types'

const VARIABLE_RANGE = '100..900'
const METADATA_BASE = 'https://fonts.google.com/metadata/fonts'

const RE_BLOCK = /\/\*\s*([^*]+?)\s*\*\/\s*(@font-face\s*\{[^}]+\})/g
const RE_URL = /url\(([^)]+)\)/
const RE_FAMILY = /font-family:\s*['"]?([^'";]+)['"]?/
const RE_WEIGHT = /font-weight:\s*(\d+(?:\s+\d+)?)/
const RE_STYLE = /font-style:\s*([^\s;]+)/
const RE_UNICODE_RANGE = /unicode-range:\s*([^;]+)/

function buildFamilyParam(family: NormalizedFamily, variableRange = VARIABLE_RANGE): string {
  const isVariable = family.weights.includes('variable')
  const hasItalic = family.styles.includes('italic')
  const extraAxes = family.axes.filter((a) => a !== 'wght' && a !== 'ital').toSorted()

  if (isVariable) {
    const axisNames = [...(hasItalic ? ['ital'] : []), ...extraAxes, 'wght'].join(',')
    const axisDefaults = extraAxes.map((a) => (a === 'opsz' ? '8' : '0')).join(',')
    if (hasItalic) {
      const prefix = extraAxes.length ? `0,${axisDefaults},` : '0,'
      const prefixI = extraAxes.length ? `1,${axisDefaults},` : '1,'
      return `${family.family}:${axisNames}@${prefix}${variableRange};${prefixI}${variableRange}`
    }
    if (extraAxes.length) return `${family.family}:${axisNames}@${axisDefaults},${variableRange}`
    return `${family.family}:wght@${variableRange}`
  }

  const numericWeights = family.weights.filter((w): w is number => typeof w === 'number')
  if (hasItalic) {
    const entries = [...numericWeights.map((w) => `0,${w}`), ...numericWeights.map((w) => `1,${w}`)]
      .toSorted((a, b) => a.localeCompare(b))
      .join(';')
    return `${family.family}:ital,wght@${entries}`
  }
  return `${family.family}:wght@${numericWeights.join(';')}`
}

function buildCss2Url(
  baseUrl: string,
  family: NormalizedFamily,
  variableRange = VARIABLE_RANGE,
): string {
  const familyParam = buildFamilyParam(family, variableRange)
  return `${baseUrl}?family=${encodeURIComponent(familyParam)}&display=${family.display}`
}

const readText = (res: Response) => res.text()

interface GoogleFontMetadata {
  axes: { tag: string; min: number; max: number }[]
}

async function fetchVariableRange(familyName: string): Promise<string | null> {
  const [err, reply] = await get(`${METADATA_BASE}/${encodeURIComponent(familyName)}`, readText)
  if (err || !reply.ok) return null
  try {
    // Response is prefixed with )]}' to prevent JSON hijacking
    const text = reply.body.replace(/^\)\]\}'\n/, '')
    const wght = (JSON.parse(text) as GoogleFontMetadata).axes.find((a) => a.tag === 'wght')
    return wght ? `${Math.round(wght.min)}..${Math.round(wght.max)}` : null
  } catch {
    return null
  }
}

function parseCss2(css: string, subsets: string[]): FontFile[] {
  const results: FontFile[] = []

  for (const match of css.matchAll(RE_BLOCK)) {
    const subset = match[1]?.trim() ?? 'latin'
    const block = match[2] ?? ''

    if (!subsets.includes(subset)) continue

    const url = (RE_URL.exec(block) ?? [])[1] ?? ''
    const family = ((RE_FAMILY.exec(block) ?? [])[1] ?? '').trim()
    const weightRaw = ((RE_WEIGHT.exec(block) ?? [])[1] ?? '400').trim()
    const style = ((RE_STYLE.exec(block) ?? [])[1] ?? 'normal').trim() as 'normal' | 'italic'
    const unicodeRange = ((RE_UNICODE_RANGE.exec(block) ?? [])[1] ?? '').trim() || undefined

    const weight = /^\d+$/.test(weightRaw) ? Number(weightRaw) : weightRaw
    const weightSlug = String(weight).replace(/\s+/g, '-')
    const filename = `${slug(family)}-${weightSlug}-${style}-${subsetSlug(subset)}.woff2`

    results.push({ url, filename, family, weight, style, subset, unicodeRange })
  }

  return results
}

// Bunny Fonts serves the same CSS2 API as Google Fonts.
function css2Source(name: string, baseUrl: string): FontSourceDef {
  async function fetchCss(family: NormalizedFamily): Promise<Result<Reply<string>>> {
    const result = await get(buildCss2Url(baseUrl, family), readText)
    const [err, reply] = result
    // A variable font with a narrower wght range than 100..900 gets HTTP 400.
    if (err || reply.res.status !== 400 || !family.weights.includes('variable')) return result
    const range = await fetchVariableRange(family.family)
    return range ? get(buildCss2Url(baseUrl, family, range), readText) : result
  }

  return {
    name,
    async resolve(family) {
      const [err, reply] = await fetchCss(family)
      if (err) return [networkError(family.family, name, err), null]
      if (!reply.ok) return [fontNotFoundError(family.family, reply.res.status, name), null]
      return [null, parseCss2(reply.body, family.subsets)]
    },
  }
}

export const google = css2Source('Google Fonts', 'https://fonts.googleapis.com/css2')
export const bunny = css2Source('Bunny Fonts', 'https://fonts.bunny.net/css2')
