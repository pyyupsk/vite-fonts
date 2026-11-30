import { fontNotFoundError, networkError, unexpectedResponseError } from '@/errors/messages'
import { get, safe } from '@/http'
import { slug } from '@/slug'
import type { FontFile, FontSourceDef, NormalizedFamily, Result } from '@/types'

const API_BASE = 'https://fonts-api.fasu.dev/api/fonts'

interface PyyupskVariant {
  id: string
  familyId: string
  style: 'normal' | 'italic'
  weight: number
  postScriptName: string
  fileUrl: string
}

interface PyyupskFamily {
  id: string
  name: string
  wghtMin: number | null
  wghtMax: number | null
}

export interface PyyupskMetadata {
  family: PyyupskFamily
  variants: PyyupskVariant[]
}

function variableRange(metadata: PyyupskMetadata): { min: number; max: number } | null {
  const { wghtMin, wghtMax } = metadata.family
  if (wghtMin == null || wghtMax == null) return null
  return { min: wghtMin, max: wghtMax }
}

function buildVariableFiles(
  family: NormalizedFamily,
  metadata: PyyupskMetadata,
  range: { min: number; max: number },
): FontFile[] {
  const files: FontFile[] = []

  for (const style of family.styles) {
    const variant = metadata.variants.find((v) => v.style === style)
    if (!variant) continue

    files.push({
      url: variant.fileUrl,
      filename: `${metadata.family.id}-${range.min}-${range.max}-${style}-variable.woff2`,
      family: metadata.family.name,
      weight: `${range.min} ${range.max}`,
      style,
      subset: 'all',
    })
  }

  return files
}

function buildStaticFiles(family: NormalizedFamily, metadata: PyyupskMetadata): FontFile[] {
  const numericWeights = family.weights.filter((w): w is number => typeof w === 'number')
  const files: FontFile[] = []

  for (const weight of numericWeights) {
    for (const style of family.styles) {
      const variant = metadata.variants.find((v) => v.weight === weight && v.style === style)
      if (!variant) continue

      files.push({
        url: variant.fileUrl,
        filename: `${metadata.family.id}-${weight}-${style}.woff2`,
        family: metadata.family.name,
        weight,
        style,
        subset: 'all',
      })
    }
  }

  return files
}

function buildPyyupskFiles(
  family: NormalizedFamily,
  metadata: PyyupskMetadata,
): Result<FontFile[]> {
  const wantsVariable = family.weights.includes('variable')
  const range = variableRange(metadata)

  if (wantsVariable && !range) {
    return [
      new Error(`pyyupsk source does not provide a variable font for "${family.family}"`),
      null,
    ]
  }
  if (!wantsVariable && range) {
    const msg = `pyyupsk source only provides "${family.family}" as a variable font — use "${family.family}:variable"`
    return [new Error(msg), null]
  }

  return [
    null,
    range ? buildVariableFiles(family, metadata, range) : buildStaticFiles(family, metadata),
  ]
}

const NAME = 'Fonts by pyyupsk'

// The API response is untrusted: check the fields that buildPyyupskFiles reads.
function isPyyupskMetadata(value: unknown): value is PyyupskMetadata {
  const m = value as Partial<PyyupskMetadata> | null
  return (
    typeof m?.family?.id === 'string' &&
    typeof m.family.name === 'string' &&
    Array.isArray(m.variants)
  )
}

export const pyyupsk: FontSourceDef = {
  name: NAME,
  async resolve(family) {
    const [err, res] = await get(`${API_BASE}/${slug(family.family)}`)
    if (err) return [networkError(family.family, NAME, err), null]
    if (!res.ok) return [fontNotFoundError(family.family, res.status, NAME), null]
    const [bodyErr, metadata] = await safe(res.json() as Promise<PyyupskMetadata>)
    if (bodyErr) return [networkError(family.family, NAME, bodyErr), null]
    if (!isPyyupskMetadata(metadata)) return [unexpectedResponseError(family.family, NAME), null]
    return buildPyyupskFiles(family, metadata)
  },
}
