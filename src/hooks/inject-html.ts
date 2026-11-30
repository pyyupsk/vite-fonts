import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Dirent } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'

import { basePrefix } from './base'
import type { HtmlInject } from './state'

function collectHtmlFiles(dir: string): string[] {
  let entries: Dirent[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const out: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectHtmlFiles(full))
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

function injectIntoHtml(html: string, preloads: string[], stylesheet: string): string {
  let out = html

  const fresh = preloads
    .filter((href) => !out.includes(`href="${href}"`))
    .map((href) => `<link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin>`)
  if (fresh.length > 0) {
    const block = fresh.join('\n')
    if (/<head[^>]*>/.test(out)) out = out.replace(/<head[^>]*>/, (m) => `${m}\n${block}`)
    else if (out.includes('</head>')) out = out.replace('</head>', `${block}\n  </head>`)
  }

  if (!out.includes(stylesheet) && out.includes('</head>')) {
    out = out.replace('</head>', `    <link rel="stylesheet" href="${stylesheet}">\n  </head>`)
  }

  return out
}

export function injectIntoHtmlFiles(inject: HtmlInject, base: string): void {
  for (const file of collectHtmlFiles(inject.outDir)) {
    const prefix = basePrefix(base, relative(inject.outDir, dirname(file)).split(sep).join('/'))
    const html = readFileSync(file, 'utf8')
    const next = injectIntoHtml(
      html,
      inject.preloads.map((p) => prefix + p),
      prefix + inject.stylesheet,
    )
    if (next !== html) writeFileSync(file, next)
  }
}
