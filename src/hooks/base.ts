import { posix } from 'node:path'

export function isRelativeBase(base: string): boolean {
  return base === '' || base.startsWith('.')
}

/** Prefix that turns an outDir-relative path into a URL, for a page or chunk in `fromDir` (outDir-relative, posix). */
export function basePrefix(base: string, fromDir: string): string {
  if (!isRelativeBase(base)) return base.endsWith('/') ? base : base + '/'
  const up = posix.relative(posix.join('/', fromDir), '/')
  return up ? up + '/' : './'
}
