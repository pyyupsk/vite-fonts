import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { create } from 'fontkit'
import type { Font } from 'fontkit'

import type { FontFile } from '@/sources/google'

import categories from './categories.json'
import type { FontMetrics } from './lookup'

export async function extractMetrics(
  files: FontFile[],
  cacheDir: string,
): Promise<FontMetrics | null> {
  // Measure the Latin file: other subsets lack a-z, and the width average needs them.
  const latin = files.filter((f) => f.subset === 'latin')
  const pool = latin.length > 0 ? latin : files
  const file = pool.find((f) => f.weight === 400 && f.style === 'normal') ?? pool[0]
  if (!file) return null

  let bytes: Uint8Array
  try {
    bytes = await readFile(join(cacheDir, file.filename))
  } catch {
    return null
  }

  try {
    const result = create(Buffer.from(bytes))
    const font: Font | null = 'fonts' in result ? (result.fonts[0] ?? null) : result
    if (!font) return null

    const os2 = font['OS/2']
    const post = (font as unknown as Record<string, { isFixedPitch?: number } | undefined>)['post']

    return {
      capHeight: font.capHeight ?? 0,
      ascent: font.ascent,
      descent: font.descent,
      lineGap: font.lineGap,
      unitsPerEm: font.unitsPerEm,
      xWidthAvg: weightedWidthAvg(font) ?? os2?.xAvgCharWidth ?? 0,
      category: resolveCategory(file.family, os2?.sFamilyClass ?? 0, post?.isFixedPitch ?? 0),
    }
  } catch {
    return null
  }
}

// English letter frequency. SYSTEM_METRICS.xWidthAvg uses the same weighting (Arial 904 / 2048).
const CHAR_FREQUENCY: Record<string, number> = {
  a: 0.0668,
  b: 0.0122,
  c: 0.0228,
  d: 0.0348,
  e: 0.1039,
  f: 0.0182,
  g: 0.0165,
  h: 0.0499,
  i: 0.057,
  j: 0.0013,
  k: 0.0063,
  l: 0.0329,
  m: 0.0197,
  n: 0.0552,
  o: 0.0614,
  p: 0.0158,
  q: 0.0008,
  r: 0.049,
  s: 0.0518,
  t: 0.0741,
  u: 0.0226,
  v: 0.008,
  w: 0.0193,
  x: 0.0012,
  y: 0.0162,
  z: 0.0006,
  ' ': 0.1818,
}

function weightedWidthAvg(font: Font): number | null {
  let total = 0
  for (const [char, freq] of Object.entries(CHAR_FREQUENCY)) {
    const glyph = font.glyphForCodePoint(char.codePointAt(0)!)
    if (!glyph?.id) return null
    total += glyph.advanceWidth * freq
  }
  return Math.round(total)
}

const SERIF = new Set(categories.serif.map((f) => f.toLowerCase()))
const MONOSPACE = new Set(categories.monospace.map((f) => f.toLowerCase()))

function resolveCategory(
  family: string,
  sFamilyClass: number,
  isFixedPitch: number,
): FontMetrics['category'] {
  // Many fonts leave sFamilyClass at 0, so the Capsize category comes first.
  const key = family.toLowerCase()
  if (MONOSPACE.has(key)) return 'monospace'
  if (SERIF.has(key)) return 'serif'
  if (isFixedPitch) return 'monospace'
  const classId = sFamilyClass >> 8
  if (
    classId === 1 ||
    classId === 2 ||
    classId === 3 ||
    classId === 4 ||
    classId === 5 ||
    classId === 7
  )
    return 'serif'
  return 'sans-serif'
}
