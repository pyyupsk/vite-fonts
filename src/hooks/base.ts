import { posix } from 'node:path'

export function isRelativeBase(base: string): boolean {
  return base === '' || base.startsWith('.')
}

// `fromDir` is the page or chunk directory, relative to outDir, with / separators.
export function basePrefix(base: string, fromDir: string): string {
  if (!isRelativeBase(base)) return base.endsWith('/') ? base : base + '/'
  const up = posix.relative(posix.join('/', fromDir), '/')
  return up ? up + '/' : './'
}
