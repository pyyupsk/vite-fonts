import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Rollup } from 'vite'

import { FONTS_CSS } from '@/paths'
import { selectPreloadFiles } from '@/preload'

import { emitFontAssets, fontsCss } from './assets'
import type { PluginState } from './state'

type BundleContext = Pick<Rollup.PluginContext, 'emitFile' | 'getFileName'>

export function handleGenerateBundle(
  this: BundleContext,
  options: { dir?: string },
  state: PluginState,
): void {
  if (state.command !== 'build' || !options.dir) return

  // Relative to fonts.css at the output root, so the URLs work for every base.
  const paths: Record<string, string> = {}
  for (const [filename, refId] of Object.entries(emitFontAssets(state, this, 'client'))) {
    paths[filename] = this.getFileName(refId)
  }

  mkdirSync(options.dir, { recursive: true })
  writeFileSync(join(options.dir, FONTS_CSS), fontsCss(state, paths))

  state.htmlInject = {
    outDir: options.dir,
    preloads: state.config.families.flatMap((family) =>
      selectPreloadFiles(family, state.filesMap[family.key] ?? []).map((f) => paths[f.filename]!),
    ),
    stylesheet: FONTS_CSS,
  }
}
