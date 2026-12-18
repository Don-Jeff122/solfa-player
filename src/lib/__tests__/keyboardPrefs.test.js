import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadPerformance, savePerformance } from '../keyboardPrefs.js'
import { DEFAULT_PERFORMANCE } from '../performance.js'

function fakeStorage(seed = {}) {
  const values = new Map(Object.entries(seed))
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('performance preferences', () => {
  it('round-trips the live performance settings', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    const settings = {
      ...DEFAULT_PERFORMANCE,
      layerOn: true,
      layerVoice: 'strings',
      layerGain: 0.55,
      splitOn: true,
      bassVoice: 'cello',
      splitMidi: 72,
    }
    savePerformance(settings)
    expect(loadPerformance()).toEqual(settings)
  })

  it('falls back to defaults for missing or broken storage', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadPerformance()).toEqual(DEFAULT_PERFORMANCE)

    vi.stubGlobal(
      'localStorage',
      fakeStorage({ 'solfa-piano.performance.v1': '{not json' })
    )
    expect(loadPerformance()).toEqual(DEFAULT_PERFORMANCE)
  })
})
