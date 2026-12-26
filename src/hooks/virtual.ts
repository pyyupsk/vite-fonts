import { posix } from 'node:path'

import { FONTS_CSS } from '@/paths'
import { selectPreloadFiles } from '@/preload'

import { fontsCss, moduleFontUrls } from './assets'
import type { EmitContext } from './assets'
import { basePrefix, isRelativeBase } from './base'
import type { PluginState } from './state'

interface VirtualModule {
  ids: string[]
  /** Ends in `.css` for the CSS module, so Vite runs it through the CSS pipeline. */
  resolvedId: string
  load(state: PluginState, context: EmitContext, env: string): string
}

const CSS_URL_PLACEHOLDER = '__VITE_FONTS_CSS_URL__'

const cssModule: VirtualModule = {
  ids: ['@pyyupsk/fonts', '@pyyupsk/fonts.css'],
  resolvedId: '\0@pyyupsk/fonts.css',
  load(state, context, env) {
    // Server bundles render links to fonts.css and must not carry a copy of the CSS.
    if (env !== 'client') return ''
    const files = Object.values(state.filesMap).flat()
    return fontsCss(state, moduleFontUrls(state, context, env, files))
  },
}

// Runs in the generated module, because a build knows the final hrefs only when it renders chunks.
const MERGE_BY_HREF = `const merge = (list) => {
  const byHref = new Map();
  for (const p of list) {
    const weights = byHref.get(p.href)?.weights ?? [];
    byHref.set(p.href, { ...p, weights: [...new Set([...weights, ...p.weights])] });
  }
  return [...byHref.values()];
};`

const metaModule: VirtualModule = {
  ids: ['@pyyupsk/fonts/meta'],
  resolvedId: '\0@pyyupsk/fonts-meta.js',
  load(state, context, env) {
    const { families } = state.config
    const selected = families.map((f) => selectPreloadFiles(f, state.filesMap[f.key] ?? []))
    // Emit only preloaded files, so server bundles do not get every font.
    const urls = moduleFontUrls(state, context, env, selected.flat())

    const entries = families
      .map((f, i) => {
        const cssVar = JSON.stringify('var(' + f.variable + ')')
        const preloads = selected[i]!.map(
          (file) =>
            `{ href: ${JSON.stringify(urls[file.filename])}, type: "font/woff2", weights: [${JSON.stringify(file.weight)}], subset: ${JSON.stringify(file.subset)} }`,
        ).join(', ')
        return `  ${JSON.stringify(f.key)}: { family: ${JSON.stringify(f.family)}, variable: ${JSON.stringify(f.variable)}, cssVar: ${cssVar}, weights: ${JSON.stringify(f.weights)}, preloads: merge([${preloads}]) }`
      })
      .join(',\n')

    // Weights can share one variable-font file.
    return `${MERGE_BY_HREF}\nexport const fonts = {\n${entries}\n};\nexport const preloads = merge(Object.values(fonts).flatMap((f) => f.preloads));\n`
  },
}

const urlModule: VirtualModule = {
  ids: ['@pyyupsk/fonts?url'],
  resolvedId: '\0@pyyupsk/fonts-url.js',
  load(state) {
    if (state.command !== 'build') return `export default '/${FONTS_CSS}'`
    // A relative base needs the chunk path, so renderCssUrl fills in the placeholder.
    if (isRelativeBase(state.base))
      return `export default new URL('${CSS_URL_PLACEHOLDER}', import.meta.url).href`
    return `export default ${JSON.stringify(basePrefix(state.base, '') + FONTS_CSS)}`
  },
}

const MODULES = [cssModule, metaModule, urlModule]

export const VIRTUAL_ID_FILTER = /^@pyyupsk\/fonts/

export function resolveVirtual(id: string): string | undefined {
  return MODULES.find((m) => m.ids.includes(id))?.resolvedId
}

export function loadVirtual(
  id: string,
  state: PluginState,
  context: EmitContext,
  env: string,
): string | null {
  const module = MODULES.find((m) => m.resolvedId === id)
  if (!module) return null
  return module.load(state, context, env)
}

export function renderCssUrl(code: string, chunkFileName: string, base: string): string | null {
  if (!code.includes(CSS_URL_PLACEHOLDER)) return null
  const href = basePrefix(base, posix.dirname(chunkFileName)) + FONTS_CSS
  return code.replaceAll(CSS_URL_PLACEHOLDER, href)
}
