import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { normalize } from '@/config/normalize'
import { handleGenerateBundle } from '@/hooks/generate-bundle'
import { createPluginState } from '@/hooks/state'
import type { PluginState } from '@/hooks/state'
import { loadVirtual, resolveVirtual } from '@/hooks/virtual'
import type { FontFile } from '@/types'

const FILES: FontFile[] = [400, 500, 700].map((weight) => ({
  url: `https://fonts.gstatic.com/inter-${weight}.woff2`,
  filename: `inter-${weight}-normal.woff2`,
  family: 'Inter',
  weight,
  style: 'normal',
  subset: 'latin',
}))

let cacheDir: string

beforeEach(() => {
  cacheDir = mkdtempSync(join(tmpdir(), 'vite-fonts-virtual-'))
  for (const f of FILES) writeFileSync(join(cacheDir, f.filename), f.filename)
})

afterEach(() => rmSync(cacheDir, { recursive: true, force: true }))

function makeState(command: 'serve' | 'build', preload: boolean | number[] = true): PluginState {
  const state = createPluginState(normalize('Inter'))
  state.config.families[0]!.preload = preload
  state.cacheDir = cacheDir
  state.command = command
  state.filesMap = { inter: FILES }
  return state
}

function countingCtx(ref = (n: number) => `ref${n}`) {
  const emitted: string[] = []
  const ctx = {
    emitFile: (file: { name?: string }) => {
      emitted.push(file.name!)
      return ref(emitted.length)
    },
  }
  return { ctx, emitted }
}

const DEV_CTX = countingCtx().ctx

function load(name: string, state: PluginState, ctx = DEV_CTX, env = 'client'): string {
  return loadVirtual(resolveVirtual(name)!, state, ctx, env)!
}

async function importMeta(code: string) {
  const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  return (await import(url)) as {
    fonts: Record<string, { preloads: { href: string }[] }>
    preloads: { href: string; type: string; weights: (number | string)[]; subset: string }[]
  }
}

describe('resolveVirtual', () => {
  it('resolves every public id and nothing else', () => {
    for (const id of [
      '@pyyupsk/fonts',
      '@pyyupsk/fonts.css',
      '@pyyupsk/fonts/meta',
      '@pyyupsk/fonts?url',
    ]) {
      expect(resolveVirtual(id)?.startsWith('\0')).toBe(true)
    }
    expect(resolveVirtual('@pyyupsk/fonts/other')).toBeUndefined()
    expect(resolveVirtual('react')).toBeUndefined()
  })

  it('gives the CSS module a .css id so Vite treats it as CSS', () => {
    expect(resolveVirtual('@pyyupsk/fonts')).toMatch(/\.css$/)
  })

  it('loads nothing for an unknown id', () => {
    expect(loadVirtual('\0other', makeState('serve'), DEV_CTX, 'client')).toBeNull()
  })
})

describe('@pyyupsk/fonts', () => {
  it('serves dev font paths', () => {
    const css = load('@pyyupsk/fonts', makeState('serve'))
    expect(css).toContain("url('/__fonts/inter-400-normal.woff2')")
    expect(css).toContain('--font-inter')
  })

  it('is empty outside the client environment', () => {
    expect(load('@pyyupsk/fonts', makeState('build'), countingCtx().ctx, 'ssr')).toBe('')
  })
})

describe('@pyyupsk/fonts/meta', () => {
  it('dev preloads use /__fonts/ hrefs', async () => {
    const meta = await importMeta(load('@pyyupsk/fonts/meta', makeState('serve')))
    expect(meta.preloads).toEqual([
      {
        href: '/__fonts/inter-400-normal.woff2',
        type: 'font/woff2',
        weights: [400],
        subset: 'latin',
      },
    ])
    expect(meta.fonts['inter']!.preloads).toEqual(meta.preloads)
  })

  it('build emits only the preloaded files', () => {
    const { ctx, emitted } = countingCtx()
    load('@pyyupsk/fonts/meta', makeState('build'), ctx)
    expect(emitted).toEqual(['inter-400-normal.woff2'])
  })

  it('lists a file once with all its weights when several preloaded weights share it', async () => {
    const { ctx } = countingCtx(() => 'same')
    const meta = await importMeta(load('@pyyupsk/fonts/meta', makeState('build', [400, 700]), ctx))
    expect(meta.preloads).toHaveLength(1)
    expect(meta.preloads[0]!.weights).toEqual([400, 700])
    expect(meta.fonts['inter']!.preloads).toEqual(meta.preloads)
  })

  it('preload: false gives no preloads, a weight list gives those weights', async () => {
    const none = await importMeta(load('@pyyupsk/fonts/meta', makeState('serve', false)))
    const some = await importMeta(load('@pyyupsk/fonts/meta', makeState('serve', [500, 700])))
    expect(none.preloads).toEqual([])
    expect(some.preloads.map((p) => p.href)).toEqual([
      '/__fonts/inter-500-normal.woff2',
      '/__fonts/inter-700-normal.woff2',
    ])
  })
})

describe('font emits', () => {
  it('emits each font once across meta, CSS and generateBundle', () => {
    const state = makeState('build')
    const { ctx, emitted } = countingCtx()
    load('@pyyupsk/fonts/meta', state, ctx)
    load('@pyyupsk/fonts', state, ctx)
    handleGenerateBundle.call(
      { ...ctx, getFileName: (id: string) => id } as never,
      { dir: cacheDir },
      state,
    )
    expect(emitted.toSorted()).toEqual(FILES.map((f) => f.filename))
  })

  it('emits again per environment', () => {
    const state = makeState('build')
    const { ctx, emitted } = countingCtx()
    load('@pyyupsk/fonts/meta', state, ctx, 'client')
    load('@pyyupsk/fonts/meta', state, ctx, 'ssr')
    expect(emitted).toEqual(['inter-400-normal.woff2', 'inter-400-normal.woff2'])
  })

  it('fails when a cached font file is missing', () => {
    const state = makeState('build')
    rmSync(join(cacheDir, 'inter-400-normal.woff2'))
    expect(() => load('@pyyupsk/fonts/meta', state, countingCtx().ctx)).toThrow(/ENOENT/)
  })
})
