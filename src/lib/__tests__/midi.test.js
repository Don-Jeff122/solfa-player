import { describe, expect, it } from 'vitest'
import { buildMidiFile, midiFilename } from '../midi.js'

function bytesToText(bytes, start, len) { return String.fromCharCode(...bytes.slice(start, start + len)) }

describe('midi', () => {
  it('writes a format 1 MIDI file with tracks', () => {
    const bytes = buildMidiFile({
      tempo: 120,
      meter: { num: 4, den: 4 },
      title: 'Test',
      sequences: [{ name: 'Soprano', notes: [{ midi: 60, beats: 1 }, { midi: null, beats: 1 }, { midi: 62, beats: 0.5 }] }],
    })
    expect(bytesToText(bytes, 0, 4)).toBe('MThd')
    expect(bytesToText(bytes, 14, 4)).toBe('MTrk')
    expect(bytes[9]).toBe(1) // format 1
    expect(bytes[11]).toBe(2) // conductor + 1 part
    expect(midiFilename('C', ['Soprano'], false)).toBe('solfa-C-major-soprano.mid')
  })
})
