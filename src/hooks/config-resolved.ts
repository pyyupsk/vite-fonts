import { join } from 'node:path'

import type { ResolvedConfig } from 'vite'

import { CACHE_SUBDIR } from '@/cache/manifest'

import type { PluginState } from './state'

export function handleConfigResolved(viteConfig: ResolvedConfig, state: PluginState): void {
  state.logger = viteConfig.logger
  state.cacheDir = join(viteConfig.cacheDir, CACHE_SUBDIR)
  state.root = viteConfig.root
  state.command = viteConfig.command
  state.base = viteConfig.base
}
