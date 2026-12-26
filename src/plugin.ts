import { createReadStream } from 'node:fs'
import type { ServerResponse } from 'node:http'
import { join } from 'node:path'

import type { Plugin } from 'vite'

import { normalize } from '@/config/normalize'
import { DEV_CSS_PATH, DEV_FONTS_PATH, FONTS_CSS } from '@/paths'
import type { FontsInput } from '@/types'

import { devFontUrls, fontsCss } from './hooks/assets'
import { handleBuildStart } from './hooks/build-start'
import { handleConfigResolved } from './hooks/config-resolved'
import { handleGenerateBundle } from './hooks/generate-bundle'
import { injectIntoHtmlFiles } from './hooks/inject-html'
import { createPluginState } from './hooks/state'
import type { PluginState } from './hooks/state'
import { handleTransformIndexHtml } from './hooks/transform-html'
import { VIRTUAL_ID_FILTER, loadVirtual, renderCssUrl, resolveVirtual } from './hooks/virtual'

export type { PluginState } from './hooks/state'

const envName = (ctx: { environment?: { name: string } }) => ctx.environment?.name ?? 'client'

// The Astro integration reads `inject` from `state`.
export function createFontsPlugin(input: FontsInput): { plugin: Plugin; state: PluginState } {
  const state = createPluginState(normalize(input))

  const plugin: Plugin = {
    name: 'vite-fonts',
    enforce: 'pre',
    sharedDuringBuild: true,

    // Astro renders static pages in its own `prerender` environment.
    applyToEnvironment(environment) {
      return ['client', 'server', 'ssr', 'prerender'].includes(environment.name)
    },

    configResolved(config) {
      handleConfigResolved(config, state)
    },

    async buildStart() {
      state.assetRefIds[envName(this)] = {}
      const err = await handleBuildStart(state)
      if (err) throw err
    },

    resolveId: {
      filter: { id: VIRTUAL_ID_FILTER },
      handler: resolveVirtual,
    },

    load(id) {
      return loadVirtual(id, state, this, envName(this))
    },

    renderChunk(code, chunk) {
      const next = renderCssUrl(code, chunk.fileName, state.base)
      return next === null ? null : { code: next, map: null }
    },

    generateBundle(options) {
      const env = envName(this)
      if (env === 'client') handleGenerateBundle.call(this, options, state)

      for (const [filename, refId] of Object.entries(state.assetRefIds[env] ?? {})) {
        state.assetPaths[filename] = this.getFileName(refId)
      }
    },

    closeBundle() {
      if (envName(this) !== 'client' || state.config.inject !== 'auto' || !state.htmlInject) return
      injectIntoHtmlFiles(state.htmlInject, state.base)
    },

    transformIndexHtml() {
      return handleTransformIndexHtml(state)
    },

    configureServer(server) {
      const serveFontsCss = (_req: unknown, res: ServerResponse) => {
        res.setHeader('Content-Type', 'text/css')
        res.end(fontsCss(state, devFontUrls(Object.values(state.filesMap).flat())))
      }

      server.middlewares.use(DEV_CSS_PATH, serveFontsCss)
      server.middlewares.use('/' + FONTS_CSS, serveFontsCss)

      server.middlewares.use(DEV_FONTS_PATH, (req, res, next) => {
        const filename = req.url?.slice(1)
        if (!filename || !state.cacheDir) return next()
        res.setHeader('Content-Type', 'font/woff2')
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        const stream = createReadStream(join(state.cacheDir, filename))
        stream.on('error', () => next())
        stream.pipe(res)
      })
    },
  }

  return { plugin, state }
}

/**
 * Vite plugin that downloads and self-hosts web fonts at build time.
 *
 * @param input - Font families to load. Accepts a family name, array of names, or full options object.
 * @returns Vite plugin to pass to `plugins` in your Vite config.
 */
export function fonts(input: FontsInput): Plugin {
  return createFontsPlugin(input).plugin
}
