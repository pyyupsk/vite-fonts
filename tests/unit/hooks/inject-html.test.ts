import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { injectIntoHtmlFiles } from '@/hooks/inject-html'

let dir: string
const read = (...p: string[]) => readFileSync(join(dir, ...p), 'utf8')
const inject = (base: string) =>
  injectIntoHtmlFiles({ outDir: dir, preloads: ['assets/a.woff2'], stylesheet: 'fonts.css' }, base)

beforeEach(() => {
  dir = join(tmpdir(), `vite-fonts-inject-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  mkdirSync(join(dir, 'writings'), { recursive: true })
  writeFileSync(join(dir, 'index.html'), '<html><head></head><body></body></html>')
  writeFileSync(join(dir, 'writings', 'post.html'), '<html><head></head><body></body></html>')
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('injectIntoHtmlFiles', () => {
  it('puts preloads after <head> and the stylesheet before </head> in every page', () => {
    inject('/')
    for (const html of [read('index.html'), read('writings', 'post.html')]) {
      expect(html.indexOf('href="/assets/a.woff2"')).toBeGreaterThan(html.indexOf('<head>'))
      expect(html.indexOf('rel="preload"')).toBeLessThan(html.indexOf('href="/fonts.css"'))
      expect(html.indexOf('href="/fonts.css"')).toBeLessThan(html.indexOf('</head>'))
    }
  })

  it('does not add links twice', () => {
    inject('/')
    const once = read('index.html')
    inject('/')
    expect(read('index.html')).toBe(once)
  })

  it('keeps a stylesheet link that the page already has', () => {
    writeFileSync(
      join(dir, 'index.html'),
      '<html><head>\n  <link rel="stylesheet" href="/fonts.css" />\n</head></html>',
    )
    inject('/')
    expect(read('index.html').match(/fonts\.css/g)).toHaveLength(1)
    expect(read('index.html')).toContain('rel="preload"')
  })

  it('prefixes a subpath base', () => {
    inject('/app/')
    expect(read('writings', 'post.html')).toContain('href="/app/fonts.css"')
    expect(read('writings', 'post.html')).toContain('href="/app/assets/a.woff2"')
  })

  it('writes paths relative to each page with a relative base', () => {
    inject('./')
    expect(read('index.html')).toContain('href="./fonts.css"')
    expect(read('writings', 'post.html')).toContain('href="../fonts.css"')
    expect(read('writings', 'post.html')).toContain('href="../assets/a.woff2"')
  })

  it('does nothing for a missing output folder', () => {
    expect(() =>
      injectIntoHtmlFiles(
        { outDir: join(dir, 'missing'), preloads: [], stylesheet: 'fonts.css' },
        '/',
      ),
    ).not.toThrow()
  })
})
