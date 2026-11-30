import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { generateCss } from '@/css/generate'

import { selectPreloadFiles } from './inject-html'
import { emitFontAssets } from './load'
import type { PluginState } from './state'

interface BundleContext {
  emitFile(file: { type: 'asset'; name: string; source: string | Uint8Array }): string
  getFileName(referenceId: string): string
}

type OutputBundle = Record<string, { type: string; source?: string | Uint8Array }>

export function handleGenerateBundle(
  this: BundleContext,
  options: { dir?: string },
  _bundle: OutputBundle,
  state: PluginState,
): void {
  if (state.command !== 'build') return
  if (!state.config || !state.cacheDir) return

  // 1. Emit WOFF2 font files as assets
  const assetMap: Record<string, string> = {}
  for (const [filename, refId] of Object.entries(emitFontAssets(state, this, 'client'))) {
    // Relative to fonts.css at the outDir root, so the URL works for every base.
    assetMap[filename] = this.getFileName(refId)
  }

  // 2. Generate fonts CSS with resolved asset paths
  const css = generateCss(state.config.families, state.filesMap, assetMap, state.metricsMap)
  const cssFinalName = 'fonts.css'
  const outDir = options.dir ?? ''
  if (outDir) {
    mkdirSync(outDir, { recursive: true })
    writeFileSync(join(outDir, cssFinalName), css)
  }

  // 4. Build HTML inject snippet with outDir-relative hrefs. closeBundle adds the base per HTML file.
  const preloadTags = state.config.families
    .flatMap((family) =>
      selectPreloadFiles(family, state.filesMap[family.key] ?? []).map((file) => {
        const href = assetMap[file.filename] ?? file.filename
        return `    <link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin>`
      }),
    )
    .join('\n')

  const stylesheetTag = `    <link rel="stylesheet" href="${cssFinalName}">`

  state.htmlInject = [preloadTags, stylesheetTag].filter(Boolean).join('\n')
}
