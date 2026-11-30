import { join } from 'node:path'

import { defineCommand } from 'citty'
import { consola } from 'consola'

import { CACHE_SUBDIR, readManifest } from '@/cache/manifest'

export const listCommand = defineCommand({
  meta: { name: 'list', description: 'Show cached fonts' },
  args: {
    verbose: { type: 'boolean', alias: ['v'], description: 'Show per-file detail', default: false },
  },
  run({ args }) {
    // Vite's default cacheDir is node_modules/.vite.
    const cacheDir = join(process.cwd(), 'node_modules', '.vite', CACHE_SUBDIR)
    const manifest = readManifest(cacheDir)

    if (!manifest) {
      consola.warn('No cache found. Run `vite` or `vite build` first.')
      return
    }

    const entries = Object.entries(manifest.families)
    consola.info(`@pyyupsk/vite-fonts cache — ${cacheDir}\n`)

    for (const [key, entry] of entries) {
      const count = new Set(entry.fontFiles.map((f) => f.filename)).size
      const hash = entry.hash

      if (args.verbose) {
        consola.log(`  ${key}  [${hash}]`)
        for (const file of entry.fontFiles) {
          consola.log(
            `    ${file.filename.padEnd(40)} ${String(file.weight).padEnd(8)} ${file.style}`,
          )
        }
      } else {
        const label = count === 1 ? '1 file ' : `${count} files`
        consola.log(`  ${key.padEnd(20)} ${label}  [${hash}]`)
      }
    }

    consola.success(`${entries.length} ${entries.length === 1 ? 'family' : 'families'} cached`)
  },
})
