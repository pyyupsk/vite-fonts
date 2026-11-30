import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Rollup } from 'vite'

import { generateCss } from '@/css/generate'
import { DEV_FONTS_PATH } from '@/paths'
import type { FontFile } from '@/types'

import type { PluginState } from './state'

export type EmitContext = Pick<Rollup.PluginContext, 'emitFile'>

// Idempotent per environment: meta, CSS and generateBundle share one emit per font.
export function emitFontAssets(
  state: PluginState,
  context: EmitContext,
  env: string,
  files: FontFile[] = Object.values(state.filesMap).flat(),
): Record<string, string> {
  const refIds = (state.assetRefIds[env] ??= {})
  for (const file of files) {
    if (refIds[file.filename]) continue
    const source = readFileSync(join(state.cacheDir!, file.filename))
    refIds[file.filename] = context.emitFile({ type: 'asset', name: file.filename, source })
  }
  return refIds
}

export function devFontUrls(files: FontFile[]): Record<string, string> {
  return Object.fromEntries(files.map((f) => [f.filename, DEV_FONTS_PATH + f.filename]))
}

export function moduleFontUrls(
  state: PluginState,
  context: EmitContext,
  env: string,
  files: FontFile[],
): Record<string, string> {
  if (state.command !== 'build') return devFontUrls(files)
  const refIds = emitFontAssets(state, context, env, files)
  return Object.fromEntries(files.map((f) => [f.filename, `__VITE_ASSET__${refIds[f.filename]}__`]))
}

export function fontsCss(state: PluginState, urls: Record<string, string>): string {
  return generateCss(state.config.families, state.filesMap, urls, state.metricsMap)
}
