import { describe, expect, it } from 'vitest'

import { normalize } from '@/config/normalize'
import { selectPreloadFiles } from '@/preload'
import type { FontFile } from '@/types'

const file = (weight: number | string, subset: string): FontFile => ({
  url: '',
  filename: `${weight}-${subset}`,
  family: 'Anuphan',
  weight,
  style: 'normal',
  subset,
})

const family = (preload: boolean | number[]) => ({ ...normalize('Anuphan').families[0]!, preload })
const pick = (preload: boolean | number[], files: FontFile[]) =>
  selectPreloadFiles(family(preload), files).map((f) => f.filename)

describe('selectPreloadFiles', () => {
  it('preload: true takes weight 400 of each subset', () => {
    const files = [file(300, 'latin'), file(400, 'latin'), file(400, 'thai'), file(700, 'thai')]
    expect(pick(true, files)).toEqual(['400-latin', '400-thai'])
  })

  it('preload: true takes the first file of a subset without weight 400', () => {
    expect(pick(true, [file(300, 'latin'), file(700, 'latin')])).toEqual(['300-latin'])
  })

  it('a variable range covers every weight inside it', () => {
    const files = [file('100 700', 'thai'), file('100 700', 'latin')]
    expect(pick(true, files)).toEqual(['100 700-thai', '100 700-latin'])
    expect(pick([400], files)).toHaveLength(2)
    expect(pick([900], files)).toEqual([])
  })

  it('a weight list takes only those weights', () => {
    expect(pick([700], [file(400, 'latin'), file(700, 'latin')])).toEqual(['700-latin'])
  })

  it('preload: false takes nothing', () => {
    expect(pick(false, [file(400, 'latin')])).toEqual([])
  })
})
