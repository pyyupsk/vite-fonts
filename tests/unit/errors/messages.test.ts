import { describe, expect, it } from 'vitest'

import { fontNotFoundError } from '@/errors/messages'

describe('fontNotFoundError', () => {
  it('names the family, the source and the HTTP status', () => {
    expect(fontNotFoundError('Intre', 404, 'Bunny Fonts').message).toContain(
      '[vite-fonts] Font "Intre" not found on Bunny Fonts (HTTP 404).',
    )
  })

  it('suggests close family names', () => {
    const message = fontNotFoundError('Intre', 404, 'Google Fonts').message
    expect(message).toContain('Did you mean:')
    expect(message).toContain('→ Inter')
  })
})
