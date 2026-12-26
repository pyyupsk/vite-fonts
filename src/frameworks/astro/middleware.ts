import { preloads } from '@pyyupsk/fonts/meta'
import type { FontPreload } from '@pyyupsk/fonts/meta'

import { FONTS_CSS } from '@/paths'

function missingPreloads(html: string, chosen: FontPreload[] | undefined): FontPreload[] {
  const isLinked = (p: FontPreload) => html.includes(`href="${p.href}"`)
  if (chosen) return chosen.filter((p) => !isLinked(p))

  // A page that links one of the fonts itself already made its choice.
  return preloads.some(isLinked) ? [] : preloads
}

/**
 * Astro middleware that adds the fonts stylesheet and font preloads to HTML responses.
 * Registered automatically by the Astro integration — do not call directly.
 *
 * @param context - Astro request context. A page sets `locals.fontPreloads` to choose its preloads.
 * @param next - Next middleware handler.
 * @returns Modified response with links added, or original response unchanged.
 */
export async function onRequest(
  context: { locals: { fontPreloads?: FontPreload[] } },
  next: () => Promise<Response>,
): Promise<Response> {
  const response = await next()
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('text/html')) return response

  // The page sets its locals while it renders, so read them only after the whole body.
  const html = await response.text()
  const tags = missingPreloads(html, context.locals.fontPreloads).map(
    (p) => `<link rel="preload" as="font" type="${p.type}" href="${p.href}" crossorigin>`,
  )

  if (!html.includes('/' + FONTS_CSS)) {
    const base = import.meta.env.BASE_URL ?? '/'
    const href = (base.endsWith('/') ? base : base + '/') + FONTS_CSS
    tags.push(`<link rel="stylesheet" href="${href}" />`)
  }

  // Not at the start of <head>: browsers look for <meta charset> only in the first 1024 bytes.
  const modified = html.replace('</head>', () => `${tags.map((t) => `  ${t}\n`).join('')}  </head>`)
  if (modified === html) return new Response(html, response)

  // Both describe the old body. A length that is too short cuts off the page.
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.delete('etag')
  return new Response(modified, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
