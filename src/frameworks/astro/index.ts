import { fileURLToPath } from 'node:url'

import type { AstroIntegration } from 'astro'

import { createFontsPlugin } from '../../plugin'
import type { FontsInput } from '../../types'

import { writeMissingCss } from './output'

/**
 * Astro integration that downloads and self-hosts web fonts at build time.
 *
 * @param input - Font families to load. Accepts a family name, array of names, or full options object.
 * @returns Astro integration to pass to `integrations` in your Astro config.
 */
export function fonts(input: FontsInput): AstroIntegration {
  const { plugin, state } = createFontsPlugin(input)
  let assetsDir = '_astro'
  return {
    name: 'vite-fonts-astro',
    hooks: {
      'astro:config:setup': ({ updateConfig, addMiddleware }) => {
        updateConfig({ vite: { plugins: [plugin as any] } })
        // The middleware links the fonts into every page, so it only runs for inject: 'auto'.
        if (state.config.inject !== 'auto') return
        // The middleware imports a virtual module, which Node cannot load from node_modules.
        updateConfig({ vite: { ssr: { noExternal: ['@pyyupsk/vite-fonts'] } } })
        addMiddleware({
          entrypoint: '@pyyupsk/vite-fonts/astro/middleware',
          order: 'pre',
        })
      },
      'astro:config:done': ({ config, injectTypes }) => {
        assetsDir = config.build.assets
        // Astro has injectTypes since 4.14.
        injectTypes?.({
          filename: 'locals.d.ts',
          content: `declare namespace App {
  interface Locals {
    /** Fonts that this page preloads. Without it, the page preloads all selected fonts. */
    fontPreloads?: import('@pyyupsk/fonts/meta').FontPreload[]
  }
}
`,
        })
      },
      'astro:build:done': ({ dir }) => writeMissingCss(state, fileURLToPath(dir), assetsDir),
    },
  }
}
