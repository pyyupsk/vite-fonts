import type { Logger } from 'vite'

import type { FontMetrics } from '@/metrics/lookup'
import type { FontFile, FontsConfig } from '@/types'

/** Paths are relative to `outDir`. */
export interface HtmlInject {
  outDir: string
  preloads: string[]
  stylesheet: string
}

export interface PluginState {
  config: FontsConfig
  logger: Logger | null
  cacheDir: string | null
  root: string | null
  base: string
  command: 'serve' | 'build' | null
  /** Keyed by family key. */
  filesMap: Record<string, FontFile[]>
  /** Keyed by family key. */
  metricsMap: Record<string, FontMetrics>
  assetRefIds: Record<string, Record<string, string>>
  /** Emitted path of each font file, relative to `outDir`. */
  assetPaths: Record<string, string>
  htmlInject: HtmlInject | null
}

export function createPluginState(config: FontsConfig): PluginState {
  return {
    config,
    logger: null,
    cacheDir: null,
    root: null,
    base: '/',
    command: null,
    filesMap: {},
    metricsMap: {},
    assetRefIds: {},
    assetPaths: {},
    htmlInject: null,
  }
}
