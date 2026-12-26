import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, it } from 'vitest'

import { normalize } from '@/config/normalize'
import { writeMissingCss } from '@/frameworks/astro/output'
import { createPluginState } from '@/hooks/state'

// Google serves one variable file for several weights.
it('uses one file for weights with the same content', () => {
  const cacheDir = mkdtempSync(join(tmpdir(), 'vf-'))
  const outDir = mkdtempSync(join(tmpdir(), 'vf-'))
  const files = [400, 700].map((weight) => ({
    url: '',
    filename: `inter-${weight}.woff2`,
    family: 'Inter',
    weight,
    style: 'normal' as const,
    subset: 'latin',
  }))
  for (const { filename } of files) writeFileSync(join(cacheDir, filename), 'same')
  mkdirSync(join(outDir, '_astro'))
  writeFileSync(join(outDir, '_astro/inter-700.abc.woff2'), 'same')

  const state = createPluginState(normalize({ families: { inter: { family: 'Inter' } } }))
  state.cacheDir = cacheDir
  state.filesMap = { inter: files }
  state.assetPaths = { 'inter-700.woff2': '_astro/inter-700.abc.woff2' }
  writeMissingCss(state, outDir, '_astro')

  expect(readdirSync(join(outDir, '_astro'))).toEqual(['inter-700.abc.woff2'])
  const css = readFileSync(join(outDir, 'fonts.css'), 'utf8')
  expect(css.match(/inter-700\.abc\.woff2/g)).toHaveLength(2)
})
