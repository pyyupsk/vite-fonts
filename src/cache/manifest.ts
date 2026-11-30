import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { FontFile } from '@/types'

export const CACHE_SUBDIR = 'fonts'
export const MANIFEST = 'manifest.json'

interface CacheManifestEntry {
  hash: string
  fontFiles: FontFile[]
}

export const MANIFEST_VERSION = 2

export interface CacheManifest {
  version: typeof MANIFEST_VERSION
  families: Record<string, CacheManifestEntry>
}

export function readManifest(cacheDir: string): CacheManifest | null {
  try {
    const manifest = JSON.parse(readFileSync(join(cacheDir, MANIFEST), 'utf8')) as CacheManifest
    return manifest.version === MANIFEST_VERSION ? manifest : null
  } catch {
    return null
  }
}
