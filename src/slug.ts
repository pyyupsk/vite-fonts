export function slug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-')
}

export function subsetSlug(subset: string): string {
  return subset.replace(/[^a-z0-9]/g, '-')
}
