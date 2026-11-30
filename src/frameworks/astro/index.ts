import type { AstroIntegration } from 'astro'

import { injectIntoHtmlFiles } from '@/hooks/inject-html'

import { createFontsPlugin } from '../../plugin'
import type { FontsInput } from '../../types'

/**
 * Astro integration that downloads and self-hosts web fonts at build time.
 *
 * @param input - Font families to load. Accepts a family name, array of names, or full options object.
 * @returns Astro integration to pass to `integrations` in your Astro config.
 */
export function fonts(input: FontsInput): AstroIntegration {
  const { plugin, state } = createFontsPlugin(input)
  return {
    name: 'vite-fonts-astro',
    hooks: {
      'astro:config:setup': ({ updateConfig, addMiddleware }) => {
        updateConfig({ vite: { plugins: [plugin as any] } })
        // The middleware links fonts.css into every page, so it only runs for inject: 'auto'.
        if (state.config.inject !== 'auto') return
        addMiddleware({
          entrypoint: '@pyyupsk/vite-fonts/astro/middleware',
          order: 'pre',
        })
      },
      // Astro writes the HTML after the Vite builds, so closeBundle finds no pages.
      'astro:build:done': () => {
        if (state.config.inject !== 'auto' || !state.htmlInject) return
        injectIntoHtmlFiles(state.htmlInject, state.base)
      },
    },
  }
}
