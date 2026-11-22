import { DEFAULT_SUSTAIN_ID, DEFAULT_VOICE_ID, SUSTAIN_OPTIONS, VOICE_LIST } from '../audio/voices.js'
import { MAJOR_KEYS, VOICE_OCTAVE_MAX, VOICE_OCTAVE_MIN } from './notes.js'

const TEMPO_MIN = 40
const TEMPO_MAX = 200

const KEY_IDS = new Set(MAJOR_KEYS)
const VOICE_IDS = new Set(VOICE_LIST.map((voice) => voice.id))
const SUSTAIN_IDS = new Set(SUSTAIN_OPTIONS.map((option) => option.id))

function clampNumber(value, min, max, fallback) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : fallback))
}

function normalizeVoiceOctaves(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out = {}
  for (const [name, octave] of Object.entries(value)) {
    if (!name || !Number.isFinite(octave)) continue
    out[name] = Math.max(
      VOICE_OCTAVE_MIN,
      Math.min(VOICE_OCTAVE_MAX, Math.round(octave))
    )
  }
  return out
}

export function defaultPracticeSettings() {
  return {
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
  }
}

export function normalizePracticeSettings(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const fallback = defaultPracticeSettings()
  return {
    uiKey: KEY_IDS.has(raw.uiKey) ? raw.uiKey : fallback.uiKey,
    tempo: Math.round(clampNumber(raw.tempo, TEMPO_MIN, TEMPO_MAX, fallback.tempo)),
    octave: Math.round(clampNumber(raw.octave, -1, 1, fallback.octave)),
    sound: VOICE_IDS.has(raw.sound) ? raw.sound : fallback.sound,
    sustain: SUSTAIN_IDS.has(raw.sustain) ? raw.sustain : fallback.sustain,
    repeat: raw.repeat === true,
    metronome: raw.metronome === true,
    countIn: raw.countIn === true,
    autoFollow: raw.autoFollow !== false,
    voiceOctaves: normalizeVoiceOctaves(raw.voiceOctaves),
    partSel: Array.isArray(raw.partSel)
      ? raw.partSel.filter((name) => typeof name === 'string' && name)
      : null,
  }
}

export function practiceSettingsFromState(state = {}) {
  return normalizePracticeSettings({
    uiKey: state.uiKey,
    tempo: state.tempo,
    octave: state.octave,
    sound: state.sound,
    sustain: state.sustain,
    repeat: state.repeat,
    metronome: state.metronome,
    countIn: state.countIn,
    autoFollow: state.autoFollow,
    voiceOctaves: state.voiceOctaves,
    partSel: state.partSel,
  })
}
