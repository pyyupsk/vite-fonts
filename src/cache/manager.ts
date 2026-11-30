import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

import { localFileMissingError } from '@/errors/messages'
import { toError } from '@/http'
import type { FontsReport } from '@/logger'
import { SOURCES } from '@/sources/registry'
import type { FontFile, FontSource, NormalizedFamily, Result } from '@/types'

import { downloadFont } from './download'
import { MANIFEST, MANIFEST_VERSION, readManifest } from './manifest'
import type { CacheManifest } from './manifest'

function pruneCache(cacheDir: string, manifest: CacheManifest, families: NormalizedFamily[]): void {
  const keys = new Set(families.map((f) => f.key))
  for (const key of Object.keys(manifest.families)) {
    if (!keys.has(key)) delete manifest.families[key]
  }
  const used = new Set(
    Object.values(manifest.families).flatMap((e) => e.fontFiles.map((f) => f.filename)),
  )
  for (const entry of readdirSync(cacheDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name !== MANIFEST && !used.has(entry.name)) {
      rmSync(join(cacheDir, entry.name), { force: true })
    }
  }
}

function shortHash(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 8)
}

function localFiles(family: NormalizedFamily): FontFile[] {
  return family.local.map((local) => ({
    url: local.path,
    // Two families can both use a file named Regular.woff2, so the name carries a hash of key and path.
    filename: `${shortHash([family.key, local.path])}-${basename(local.path)}`,
    family: family.family,
    weight: local.weight,
    style: local.style ?? 'normal',
    subset: 'local',
  }))
}

function readLocal(path: string, familyKey: string): Result<Uint8Array> {
  try {
    return [null, readFileSync(path)]
  } catch {
    return [localFileMissingError(path, familyKey), null]
  }
}

async function fetchFamily(
  family: NormalizedFamily,
  source: FontSource,
  cacheDir: string,
): Promise<Result<FontFile[]>> {
  const isLocal = family.local.length > 0
  const [err, files] = isLocal ? [null, localFiles(family)] : await SOURCES[source].resolve(family)
  if (err) return [err, null]

  for (const file of files) {
    const [readErr, bytes] = isLocal
      ? readLocal(file.url, family.key)
      : await downloadFont(file.url)
    if (readErr) return [readErr, null]
    writeFileSync(join(cacheDir, file.filename), bytes)
  }
  return [null, files]
}

type EnsureResult = Result<{ files: Record<string, FontFile[]>; report: FontsReport }>

export async function ensureFonts(
  families: NormalizedFamily[],
  source: FontSource,
  cacheDir: string,
): Promise<EnsureResult> {
  try {
    return await syncCache(families, source, cacheDir)
  } catch (e) {
    return [toError(e), null]
  }
}

async function syncCache(
  families: NormalizedFamily[],
  source: FontSource,
  cacheDir: string,
): Promise<EnsureResult> {
  mkdirSync(cacheDir, { recursive: true })

  const manifest: CacheManifest = readManifest(cacheDir) ?? {
    version: MANIFEST_VERSION,
    families: {},
  }
  const report: FontsReport = {
    source: SOURCES[source].name,
    downloaded: [],
    local: [],
    cached: [],
  }

  for (const family of families) {
    const hash = shortHash([source, family])
    const entry = manifest.families[family.key]
    if (
      entry?.hash === hash &&
      entry.fontFiles.every((f) => existsSync(join(cacheDir, f.filename)))
    ) {
      report.cached.push(family.family)
      continue
    }

    const [err, fontFiles] = await fetchFamily(family, source, cacheDir)
    if (err) return [err, null]

    manifest.families[family.key] = { hash, fontFiles }
    report[family.local.length > 0 ? 'local' : 'downloaded'].push(family.family)
  }

  pruneCache(cacheDir, manifest, families)
  writeFileSync(join(cacheDir, MANIFEST), JSON.stringify(manifest, null, 2))

  const files = Object.fromEntries(
    families.map((f) => [f.key, manifest.families[f.key]!.fontFiles]),
  )
  return [null, { files, report }]
}
