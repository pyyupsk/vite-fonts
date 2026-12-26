import type { HtmlTagDescriptor } from 'vite'

import { DEV_CSS_PATH, DEV_FONTS_PATH } from '@/paths'
import { selectPreloadFiles } from '@/preload'

import type { PluginState } from './state'

export function handleTransformIndexHtml(state: PluginState): HtmlTagDescriptor[] {
  if (state.config.inject !== 'auto') return []
  // A build can call this hook on a plugin copy that never got configResolved, so command is null.
  if (state.command !== 'serve') return []

  const tags: HtmlTagDescriptor[] = []

  for (const family of state.config.families) {
    const files = state.filesMap[family.key] ?? []
    for (const file of selectPreloadFiles(family, files)) {
      tags.push({
        tag: 'link',
        attrs: {
          rel: 'preload',
          as: 'font',
          type: 'font/woff2',
          href: DEV_FONTS_PATH + file.filename,
          crossorigin: true,
        },
        injectTo: 'head-prepend',
      })
    }
  }

  tags.push({
    tag: 'link',
    attrs: { rel: 'stylesheet', href: DEV_CSS_PATH },
    injectTo: 'head',
  })

  return tags
}
