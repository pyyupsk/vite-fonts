import type { FontFile, NormalizedFamily } from '@/types'

export function selectPreloadFiles(family: NormalizedFamily, files: FontFile[]): FontFile[] {
  if (family.preload === false) return []
  if (family.preload === true) {
    const bySubset = new Map<string, FontFile[]>()
    for (const f of files) bySubset.set(f.subset, [...(bySubset.get(f.subset) ?? []), f])
    return [...bySubset.values()].map(
      (group) => group.find((f) => coversWeight(f.weight, 400)) ?? group[0]!,
    )
  }
  const weights = family.preload
  return files.filter((f) => weights.some((w) => coversWeight(f.weight, w)))
}

function coversWeight(weight: number | string, target: number): boolean {
  if (typeof weight === 'number') return weight === target
  const [min, max = min] = weight.trim().split(/\s+/).map(Number)
  return min !== undefined && max !== undefined && target >= min && target <= max
}
