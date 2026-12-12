import { describe, expect, it } from 'vitest'
import { buildTypingMap, clampTypingOffset, maxTypingOffset, typingHints, typingKeyLabel } from '../computerKeyboard.js'
import { keyLayoutFor } from '../range.js'

describe('computer keyboard mapping', () => {
  it('maps two octaves from the visible C-based keyboard', () => {
    const { whiteKeys } = keyLayoutFor([])
    expect(whiteKeys[0]).toBe(48) // C3 default range start
    const map = buildTypingMap(whiteKeys, 0)
    expect(map.KeyZ).toBe(48) // C3
    expect(map.KeyX).toBe(50) // D3
    expect(map.KeyC).toBe(52) // E3
    expect(map.KeyV).toBe(53) // F3
    expect(map.KeyB).toBe(55) // G3
    expect(map.KeyN).toBe(57) // A3
    expect(map.KeyM).toBe(59) // B3
    expect(map.KeyS).toBe(49) // C#3
    expect(map.KeyD).toBe(51) // D#3
    expect(map.KeyG).toBe(54) // F#3
    expect(map.KeyH).toBe(56) // G#3
    expect(map.KeyJ).toBe(58) // A#3

    expect(map.KeyQ).toBe(60) // C4
    expect(map.Digit2).toBe(61)
    expect(map.KeyW).toBe(62)
    expect(map.Digit3).toBe(63)
    expect(map.KeyE).toBe(64)
    expect(map.KeyR).toBe(65)
    expect(map.Digit5).toBe(66)
    expect(map.KeyT).toBe(67)
    expect(map.Digit6).toBe(68)
    expect(map.KeyY).toBe(69)
    expect(map.Digit7).toBe(70)
    expect(map.KeyU).toBe(71)
  })

  it('shifts by one octave across the visible range', () => {
    const { whiteKeys } = keyLayoutFor([]) // 21 whites (C3..B5)
    expect(maxTypingOffset(whiteKeys.length)).toBe(14)
    const map = buildTypingMap(whiteKeys, 7)
    expect(map.KeyZ).toBe(60) // C4
    expect(map.KeyQ).toBe(72) // C5
    expect(clampTypingOffset(9, whiteKeys.length)).toBe(7)
    expect(clampTypingOffset(99, whiteKeys.length)).toBe(14)
  })

  it('omits keys that fall outside the visible white keys', () => {
    const whiteKeys = [60, 62, 64, 65, 67, 69, 71] // one octave C4..B4
    const map = buildTypingMap(whiteKeys, 0)
    expect(map.KeyZ).toBe(60)
    expect(map.KeyM).toBe(71)
    expect(map.KeyQ).toBeUndefined()
    expect(map.Digit2).toBeUndefined()
  })

  it('builds display hints from a typing map', () => {
    const map = { KeyZ: 60, Digit2: 61 }
    const hints = typingHints(map)
    expect(hints.get(60)).toBe('Z')
    expect(hints.get(61)).toBe('2')
    expect(typingKeyLabel('BracketLeft')).toBe('[')
  })
})
