import { describe, expect, it } from 'vitest'
import {
  defaultPracticeSettings,
  normalizePracticeSettings,
  practiceSettingsFromState,
} from '../practiceSettings.js'
import { DEFAULT_SUSTAIN_ID, DEFAULT_VOICE_ID, SUSTAIN_OPTIONS, VOICE_LIST } from '../../audio/voices.js'

describe('practice settings', () => {
  it('provides usable defaults', () => {
    expect(defaultPracticeSettings()).toEqual({
      uiKey: 'C',
      tempo: 90,
      octave: 0,
      sound: DEFAULT_VOICE_ID,
      sustain: DEFAULT_SUSTAIN_ID,
      repeat: false,
      metronome: false,
      countIn: false,
      autoFollow: true,
      voiceOctaves: {},
      partSel: null,
    })
  })

  it('normalizes invalid and out-of-range values', () => {
    const settings = normalizePracticeSettings({
      uiKey: 'H',
      tempo: 999,
      octave: -9,
      sound: 'not-a-voice',
      sustain: 'not-a-sustain',
      repeat: 'yes',
      metronome: 1,
      countIn: true,
      autoFollow: false,
      voiceOctaves: { Bass: 99, Tenor: 'bad', '': 1 },
      partSel: ['Bass', '', 4],
    })

    expect(settings.uiKey).toBe('C')
    expect(settings.tempo).toBe(200)
    expect(settings.octave).toBe(-1)
    expect(settings.sound).toBe(DEFAULT_VOICE_ID)
    expect(settings.sustain).toBe(DEFAULT_SUSTAIN_ID)
    expect(settings.repeat).toBe(false)
    expect(settings.metronome).toBe(false)
    expect(settings.countIn).toBe(true)
    expect(settings.autoFollow).toBe(false)
    expect(settings.voiceOctaves).toEqual({ Bass: 3 })
    expect(settings.partSel).toEqual(['Bass'])
  })

  it('keeps valid voice and sustain ids', () => {
    const settings = normalizePracticeSettings({
      sound: VOICE_LIST[1].id,
      sustain: SUSTAIN_OPTIONS[1].id,
    })

    expect(settings.sound).toBe(VOICE_LIST[1].id)
    expect(settings.sustain).toBe(SUSTAIN_OPTIONS[1].id)
  })

  it('builds settings from app state', () => {
    const settings = practiceSettingsFromState({
      uiKey: 'G',
      tempo: 72,
      octave: 1,
      countIn: true,
      autoFollow: false,
    })

    expect(settings).toMatchObject({
      uiKey: 'G',
      tempo: 72,
      octave: 1,
      countIn: true,
      autoFollow: false,
    })
  })
})
