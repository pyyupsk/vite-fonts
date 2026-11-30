import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { entireMetricsCollection } from '@capsizecss/metrics/entireMetricsCollection'

const OUT = resolve(import.meta.dir, '../src/metrics/categories.json')

const entries = Object.values(entireMetricsCollection) as { familyName: string; category: string }[]
const familiesIn = (category: string) =>
  entries
    .filter((e) => e.category === category)
    .map((e) => e.familyName)
    .toSorted((a, b) => a.localeCompare(b))

// Only serif and monospace: every other category falls back to sans-serif.
const result = {
  $schema: 'https://json.schemastore.org/base.json',
  serif: familiesIn('serif'),
  monospace: familiesIn('monospace'),
}

writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n')
// oxlint-disable-next-line no-console
console.log(
  `Wrote ${result.serif.length} serif and ${result.monospace.length} monospace families to src/metrics/categories.json`,
)
