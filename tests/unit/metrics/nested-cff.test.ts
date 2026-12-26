import { expect, it } from 'vitest'

import { extractMetrics } from '@/metrics/extract'

// CVE-2026-151176: each of the 16 nested subroutines calls the next one twice, so the work
// doubles per level. The CFF limit is 10 levels, and fontkit before 3.1.0 did not apply it.
it('rejects a font with outlines nested too deep', async () => {
  const file = {
    url: '',
    filename: 'nested-cff.otf',
    family: 'Nested',
    weight: 400,
    style: 'normal',
    subset: 'latin',
  } as const
  expect(await extractMetrics([file], 'tests/fixtures')).toBeNull()
})
