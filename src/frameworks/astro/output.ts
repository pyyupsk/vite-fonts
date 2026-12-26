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

  const files = Object.values(state.filesMap)
    .flat()
    .map(({ filename }) => {
      const source = readFileSync(join(state.cacheDir!, filename))
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 8)
      return { filename, source, hash }
    })

  // Several weights can share one variable font, so files with the same content use one path.
  const byHash: Record<string, string> = {}
  for (const { filename, hash } of files) {
    const emitted = state.assetPaths[filename]
    if (emitted && existsSync(join(outDir, emitted))) byHash[hash] = emitted
  }

  const paths: Record<string, string> = {}
  mkdirSync(join(outDir, assetsDir), { recursive: true })
  for (const { filename, source, hash } of files) {
    if (!byHash[hash]) {
      const { name, ext } = parse(filename)
      byHash[hash] = `${assetsDir}/${name}.${hash}${ext}`
      writeFileSync(join(outDir, byHash[hash]), source)
    }
    paths[filename] = byHash[hash]
  }

  writeFileSync(join(outDir, FONTS_CSS), fontsCss(state, paths))
}
