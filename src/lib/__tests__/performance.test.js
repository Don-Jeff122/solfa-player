import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PERFORMANCE,
  nearestSplitOption,
  normalizePerformance,
  splitOptionsFor,
  voicePlanFor,
} from '../performance.js'

describe('live performance settings', () => {
  it('falls back to safe defaults', () => {
    expect(normalizePerformance(null)).toEqual(DEFAULT_PERFORMANCE)
    expect(normalizePerformance({ layerGain: 'nope', splitMidi: 'nope' })).toEqual(DEFAULT_PERFORMANCE)
    expect(normalizePerformance({ layerVoice: 'missing', bassVoice: 'missing' })).toMatchObject({
      layerVoice: DEFAULT_PERFORMANCE.layerVoice,
      bassVoice: DEFAULT_PERFORMANCE.bassVoice,
    })
  })

  it('clamps stored values', () => {
    expect(normalizePerformance({ layerGain: 4 }).layerGain).toBe(1)
    expect(normalizePerformance({ layerGain: -2 }).layerGain).toBe(0)
    expect(normalizePerformance({ splitMidi: 200 }).splitMidi).toBe(127)
  })

  it('keeps the main voice when layer and split are off', () => {
    expect(voicePlanFor(60, DEFAULT_PERFORMANCE, 'organ')).toEqual([{ voice: 'organ', gain: 1 }])
  })

  it('adds the layer on every key when split is off', () => {
    expect(
      voicePlanFor(60, { ...DEFAULT_PERFORMANCE, layerOn: true, layerGain: 0.4 }, 'piano')
    ).toEqual([
      { voice: 'piano', gain: 1 },
      { voice: 'strings', gain: 0.4 },
    ])
  })

  it('splits bass below the split point and keeps layer on the upper zone', () => {
    const settings = { ...DEFAULT_PERFORMANCE, splitOn: true, layerOn: true, splitMidi: 60 }
    expect(voicePlanFor(59, settings, 'piano')).toEqual([{ voice: 'acousticBass', gain: 1 }])
    expect(voicePlanFor(60, settings, 'piano')).toEqual([
      { voice: 'piano', gain: 1 },
      { voice: 'strings', gain: 0.4 },
    ])
  })

  it('skips a silent layer', () => {
    expect(
      voicePlanFor(60, { ...DEFAULT_PERFORMANCE, layerOn: true, layerGain: 0 }, 'piano')
    ).toEqual([{ voice: 'piano', gain: 1 }])
  })

  it('offers only C notes inside the visible range', () => {
    expect(splitOptionsFor(48, 71)).toEqual([48, 60])
    expect(splitOptionsFor(60, 60)).toEqual([60])
    expect(nearestSplitOption(58, [48, 60, 72])).toBe(60)
    expect(nearestSplitOption(70, [48, 60, 72])).toBe(72)
    expect(nearestSplitOption('nope', [48, 60])).toBe(48)
  })
})
