import { suggestFonts } from './suggest'

export function fontNotFoundError(family: string, httpStatus: number, source: string): Error {
  const suggestions = suggestFonts(family)
  const lines = [`[vite-fonts] Font "${family}" not found on ${source} (HTTP ${httpStatus}).`]

  if (suggestions.length > 0) {
    lines.push('', '  Did you mean:')
    for (const s of suggestions) lines.push(`    → ${s}`)
  }

  return new Error(lines.join('\n'))
}

export function variableCollisionError(variable: string, keys: string[]): Error {
  const familyLines = keys.map((k) => `  - families.${k}`).join('\n')
  return new Error(
    `[vite-fonts] Two families share variable "${variable}":\n${familyLines}\n\n` +
      `  Each variable must be unique. Rename one.`,
  )
}

export function networkError(family: string, source: string, cause: Error): Error {
  return new Error(
    `[vite-fonts] Failed to download "${family}" from ${source}.\n\n` +
      `  ✗ ${cause.message}\n\n` +
      `  Options:\n` +
      `    1. Check internet connection\n` +
      `    2. Use local files instead`,
  )
}

export function localFileMissingError(path: string, familyKey: string): Error {
  return new Error(
    `[vite-fonts] Local font file not found:\n  ${path}\n\n` +
      `  Resolved from: vite.config.ts (families.${familyKey}.local)`,
  )
}

export function stateNotInitializedError(): Error {
  return new Error(
    `[vite-fonts] Plugin state not initialized.\n\n` +
      `  configResolved must run before buildStart.`,
  )
}

export function unexpectedResponseError(family: string, source: string): Error {
  return new Error(`[vite-fonts] ${source} sent metadata for "${family}" in an unexpected format.`)
}
