import { describe, expect, it } from 'vitest'
import { sheetToTrack } from '../libraryTrack.js'

const simple = {
  id: 's1',
  name: 'Morning',
  text: 'Key: C\nDo Re Mi',
}

const multi = {
  id: 's2',
  name: 'Choir',
  text: `Key: C

Soprano
Do Re Mi

Bass
,Do ,Re ,Mi`,
}

describe('sheetToTrack', () => {
  it('builds playable sequences with defaults for a legacy sheet', () => {
    const track = sheetToTrack(simple)
    expect(track.error).toBeUndefined()
    expect(track.title).toBe('Morning')
    expect(track.key).toBe('C')
    expect(track.settings.tempo).toBe(90)
    expect(track.sequences).toHaveLength(1)
    expect(track.timeline[0].notes).toHaveLength(3)
    expect(track.totalBeats).toBe(3)
  })

  it('uses the sheet-declared key and the saved settings', () => {
    const track = sheetToTrack({ ...simple, settings: { uiKey: 'G', tempo: 120 } })
    expect(track.key).toBe('C')
    expect(track.settings.tempo).toBe(120)
    const [first, second] = track.timeline[0].notes
    expect(second.start - first.start).toBeCloseTo(0.5)
  })

  it('honours a saved part selection', () => {
    const track = sheetToTrack({ ...multi, settings: { partSel: ['Bass'] } })
    expect(track.sequences.map((sequence) => sequence.name)).toEqual(['Bass'])
  })

  it('falls back to every part when the saved selection no longer matches', () => {
    const track = sheetToTrack({ ...multi, settings: { partSel: ['Descant'] } })
    expect(track.sequences.map((sequence) => sequence.name)).toEqual(['Soprano', 'Bass'])
  })

  it('reports unreadable sheets instead of throwing', () => {
    expect(sheetToTrack({ id: 'x', name: 'Empty', text: '' }).error).toBeTruthy()
    expect(sheetToTrack({ id: 'x', name: 'Broken', text: 'Do |: Re' }).error).toBeTruthy()
    expect(sheetToTrack(null).error).toBeTruthy()
  })
})
