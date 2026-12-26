import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { generateDts } from '@/dts/generate'
import type { NormalizedFamily } from '@/types'

const FAMILY: NormalizedFamily = {
  key: 'sans',
  family: 'Inter',
  weights: [400, 700],
  styles: ['normal'],
  subsets: ['latin'],
  display: 'swap',
  axes: [],
  variable: '--font-sans',
  fallback: [],
  adjustFontFallback: true,
  local: [],
  preload: false,
}

const VARIABLE_FAMILY: NormalizedFamily = {
  ...FAMILY,
  key: 'mono',
  family: 'JetBrains Mono',
  weights: ['variable'],
  variable: '--font-mono',
}

let tmpDir: string

afterEach(async () => {
  if (tmpDir) await rm(tmpDir, { recursive: true, force: true })
})

// Type-checks `consumer` against the generated declarations and returns the error messages.
async function typeErrors(families: NormalizedFamily[], consumer: string): Promise<string[]> {
  tmpDir = await mkdtemp(join(tmpdir(), 'vite-fonts-test-'))
  expect(await generateDts(families, tmpDir)).toBeNull()
  const dts = join(tmpDir, 'node_modules', '.vite-fonts', 'client.d.ts')
  const file = join(tmpDir, 'consumer.ts')
  await writeFile(file, `/// <reference path="${dts}" />\n${consumer}`)
  const program = ts.createProgram([file], {
    strict: true,
    noEmit: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    types: [],
  })
  return ts
    .getPreEmitDiagnostics(program)
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
}

describe('generateDts', () => {
  it('types each family with its literal values', async () => {
    const errors = await typeErrors(
      [FAMILY, VARIABLE_FAMILY],
      `import { fonts, preloads } from '@pyyupsk/fonts/meta'
import url from '@pyyupsk/fonts?url'
import '@pyyupsk/fonts'
const weights: [400, 700] = fonts.sans.weights
const variable: ['variable'] = fonts.mono.weights
const family: 'Inter' = fonts.sans.family
const cssVar: 'var(--font-sans)' = fonts.sans.cssVar
const href: string = preloads[0]!.href + fonts.mono.preloads[0]!.type + url
const bold: boolean = preloads[0]!.weights.includes(600)
const subset: string = preloads[0]!.subset
export { weights, variable, family, cssVar, href, bold, subset }`,
    )
    expect(errors).toEqual([])
  })

  it('rejects a family key that is not configured', async () => {
    const errors = await typeErrors(
      [FAMILY],
      `import { fonts } from '@pyyupsk/fonts/meta'\nexport const x = fonts.mono`,
    )
    expect(errors.join()).toContain("Property 'mono' does not exist")
  })

  it('returns an error when the folder cannot be created', async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'vite-fonts-test-'))
    const filePath = join(tmpDir, 'not-a-dir')
    await writeFile(filePath, '')
    expect(await generateDts([FAMILY], filePath)).toBeInstanceOf(Error)
  })
})
