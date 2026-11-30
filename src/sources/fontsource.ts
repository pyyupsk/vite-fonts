import { fontNotFoundError, networkError, unexpectedResponseError } from '@/errors/messages'
import { get, safe } from '@/http'
import { slug, subsetSlug } from '@/slug'
import type { FontFile, FontSourceDef, NormalizedFamily } from '@/types'

const API_BASE = 'https://api.fontsource.org/v1/fonts'

interface FontsourceVariants {
  [weight: string]: {
    [style: string]: {
      [subset: string]: { url: { woff2: string; woff: string; ttf?: string } }
    }
  }
}

export interface FontsourceMetadata {
  id: string
  family: string
  subsets: string[]
  weights: number[]
  styles: ('normal' | 'italic')[]
  variable: boolean
  variants: FontsourceVariants
  unicodeRange: Record<string, string>
}

function buildFontsourceFiles(family: NormalizedFamily, metadata: FontsourceMetadata): FontFile[] {
  const numericWeights = family.weights.filter((w): w is number => typeof w === 'number')
  const files: FontFile[] = []

  for (const weight of numericWeights) {
    for (const style of family.styles) {
      for (const subset of family.subsets) {
        const variant = metadata.variants[weight]?.[style]?.[subset]
        if (!variant) continue

        files.push({
          url: variant.url.woff2,
          filename: `${metadata.id}-${weight}-${style}-${subsetSlug(subset)}.woff2`,
          family: metadata.family,
          weight,
          style,
          subset,
          unicodeRange: metadata.unicodeRange[subset],
        })
      }
    }
  }

  return files
}

const NAME = 'Fontsource'

// The API response is untrusted: check the fields that buildFontsourceFiles reads.
function isFontsourceMetadata(value: unknown): value is FontsourceMetadata {
  const m = value as Partial<FontsourceMetadata> | null
  return (
    typeof m?.id === 'string' &&
    typeof m.family === 'string' &&
    typeof m.variants === 'object' &&
    m.variants !== null &&
    typeof m.unicodeRange === 'object' &&
    m.unicodeRange !== null
  )
}

export const fontsource: FontSourceDef = {
  name: NAME,
  async resolve(family) {
    if (family.weights.includes('variable')) {
      const msg = `fontsource source does not support variable weights for "${family.family}" — use static weights instead`
      return [new Error(msg), null]
    }
    const [err, res] = await get(`${API_BASE}/${slug(family.family)}`)
    if (err) return [networkError(family.family, NAME, err), null]
    if (!res.ok) return [fontNotFoundError(family.family, res.status, NAME), null]
    const [bodyErr, metadata] = await safe(res.json() as Promise<FontsourceMetadata>)
    if (bodyErr) return [networkError(family.family, NAME, bodyErr), null]
    if (!isFontsourceMetadata(metadata)) return [unexpectedResponseError(family.family, NAME), null]
    return [null, buildFontsourceFiles(family, metadata)]
  },
}
