import { normalizeVoiceId, VOICE_PRESETS } from '../audio/voices.js'

export const DEFAULT_PERFORMANCE = Object.freeze({
  layerOn: false,
  layerVoice: 'strings',
  layerGain: 0.4,
  splitOn: false,
  bassVoice: 'acousticBass',
  splitMidi: 60,
})

const clamp = (value, low, high) => Math.min(Math.max(value, low), high)

function voiceOr(value, fallback) {
  return typeof value === 'string' && VOICE_PRESETS[value] ? value : fallback
}

export function normalizePerformance(value) {
  const source = value && typeof value === 'object' ? value : {}
  const gain = Number(source.layerGain)
  const split = Number(source.splitMidi)
  return {
    layerOn: source.layerOn === true,
    layerVoice: voiceOr(source.layerVoice, DEFAULT_PERFORMANCE.layerVoice),
    layerGain: Number.isFinite(gain)
      ? clamp(gain, 0, 1)
      : DEFAULT_PERFORMANCE.layerGain,
    splitOn: source.splitOn === true,
    bassVoice: voiceOr(source.bassVoice, DEFAULT_PERFORMANCE.bassVoice),
    splitMidi: Number.isFinite(split)
      ? clamp(Math.round(split), 0, 127)
      : DEFAULT_PERFORMANCE.splitMidi,
  }
}

export function splitOptionsFor(startMidi, endMidi) {
  const lo = Math.min(startMidi, endMidi)
  const hi = Math.max(startMidi, endMidi)
  const options = []
  for (let midi = lo; midi <= hi; midi++) {
    if (((midi % 12) + 12) % 12 === 0) options.push(midi)
  }
  if (!options.length) options.push(clamp(Math.round(lo / 12) * 12, 0, 127))
  return options
}

export function nearestSplitOption(midi, options) {
  if (!options || !options.length) return DEFAULT_PERFORMANCE.splitMidi
  const value = Number(midi)
  if (!Number.isFinite(value)) return options[0]
  return options.reduce((best, option) =>
    Math.abs(option - value) < Math.abs(best - value) ? option : best
  )
}

/**
 * The voices one live key should trigger. The sheet's Sound stays the main
 * voice; Split replaces it with the bass voice below the split point, and
 * Layer adds a second voice on the upper zone only.
 */
export function voicePlanFor(midi, performance, mainVoice) {
  const settings = normalizePerformance(performance)
  const main = normalizeVoiceId(mainVoice)

  if (settings.splitOn && Number.isFinite(midi) && midi < settings.splitMidi) {
    return [{ voice: settings.bassVoice, gain: 1 }]
  }

  const plan = [{ voice: main, gain: 1 }]
  if (settings.layerOn && settings.layerGain > 0.01) {
    plan.push({ voice: settings.layerVoice, gain: settings.layerGain })
  }
  return plan
}
