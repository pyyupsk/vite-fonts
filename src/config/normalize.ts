import { variableCollisionError } from '@/errors/messages'
import { slug } from '@/slug'

import type {
  FamilyConfig,
  FontsConfig,
  FontsInput,
  FontsOptions,
  NormalizedFamily,
} from '../types'

function toOptions(input: FontsInput): FontsOptions {
  if (typeof input === 'string') return { families: [input] }
  if (Array.isArray(input)) return { families: input }
  return input
}

// 'Inter:variable' is shorthand for { family: 'Inter', weights: ['variable'] }.
function fromShorthand(name: string): [key: string, FamilyConfig] {
  const family = name.endsWith(':variable') ? name.slice(0, -':variable'.length) : name
  return [slug(family), family === name ? { family } : { family, weights: ['variable'] }]
}

function topLevelPreload(opts: FontsOptions, family: string): boolean {
  if (Array.isArray(opts.preload)) return opts.preload.includes(family)
  return opts.preload ?? true
}

function normalizeFamily(key: string, cfg: FamilyConfig, opts: FontsOptions): NormalizedFamily {
  return {
    key,
    family: cfg.family,
    weights: cfg.weights ?? [400, 500, 700],
    styles: cfg.styles ?? ['normal'],
    subsets: cfg.subsets ?? opts.subsets ?? ['latin'],
    display: cfg.display ?? opts.display ?? 'swap',
    axes: cfg.axes ?? [],
    variable: cfg.variable ?? `--font-${slug(key)}`,
    fallback: cfg.fallback ?? [],
    adjustFontFallback: cfg.adjustFontFallback ?? false,
    local: cfg.local ?? [],
    preload: cfg.preload ?? topLevelPreload(opts, cfg.family),
  }
}

function validateVariables(families: NormalizedFamily[]): void {
  const seen = new Map<string, string>()
  for (const f of families) {
    const prev = seen.get(f.variable)
    if (prev !== undefined) throw variableCollisionError(f.variable, [prev, f.key])
    seen.set(f.variable, f.key)
  }
}

export function normalize(input: FontsInput): FontsConfig {
  const opts = toOptions(input)
  const entries = Array.isArray(opts.families)
    ? opts.families.map(fromShorthand)
    : Object.entries(opts.families)
  const families = entries.map(([key, cfg]) => normalizeFamily(key, cfg, opts))
  validateVariables(families)
  return { source: opts.source ?? 'google', inject: opts.inject ?? 'auto', families }
}
