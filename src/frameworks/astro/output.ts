import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, parse } from 'node:path'

import { fontsCss } from '@/hooks/assets'
import type { PluginState } from '@/hooks/state'
import { FONTS_CSS } from '@/paths'

// The client build normally writes fonts.css. Astro 5 skips that build when no page has a client
// script, and Astro 4 with SSR leaves the file in the server folder.
export function writeMissingCss(state: PluginState, outDir: string, assetsDir: string): void {
  if (!state.cacheDir || existsSync(join(outDir, FONTS_CSS))) return

  const paths: Record<string, string> = {}
  for (const { filename } of Object.values(state.filesMap).flat()) {
    const emitted = state.assetPaths[filename]
    if (emitted && existsSync(join(outDir, emitted))) {
      paths[filename] = emitted
      continue
    }

    const source = readFileSync(join(state.cacheDir, filename))
    const hash = createHash('sha256').update(source).digest('hex').slice(0, 8)
    const { name, ext } = parse(filename)
    const path = `${assetsDir}/${name}.${hash}${ext}`
    mkdirSync(join(outDir, assetsDir), { recursive: true })
    writeFileSync(join(outDir, path), source)
    paths[filename] = path
  }

  writeFileSync(join(outDir, FONTS_CSS), fontsCss(state, paths))
}
