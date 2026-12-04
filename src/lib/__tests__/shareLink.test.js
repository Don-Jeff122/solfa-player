import { describe, expect, it } from 'vitest'
import { decodeShareHash, encodeSharePayload } from '../shareLink.js'

describe('shareLink', () => {
  it('round-trips text, name, and settings', async () => {
    const encoded = await encodeSharePayload({
      text: 'Key: C\n\nS: d r m f | s - - - ||',
      name: 'Morning Ḥymn',
      settings: { uiKey: 'D', tempo: 110, repeat: true },
    })
    expect(encoded.ok).toBe(true)
    const decoded = await decodeShareHash(encoded.hash)
    expect(decoded.ok).toBe(true)
    expect(decoded.text).toContain('Key: C')
    expect(decoded.name).toBe('Morning Ḥymn')
    expect(decoded.settings.uiKey).toBe('D')
    expect(decoded.settings.tempo).toBe(110)
    expect(decoded.settings.repeat).toBe(true)
  })

  it('rejects invalid payloads', async () => {
    const decoded = await decodeShareHash('#share=u.bm90LWpzb24')
    expect(decoded.ok).toBe(false)
  })

  it('rejects oversized sheets', async () => {
    const encoded = await encodeSharePayload({ text: 'S: d r m f | s - - - ||', maxHashChars: 10 })
    expect(encoded.ok).toBe(false)
    expect(encoded.error).toMatch(/too large/i)
  })
})
