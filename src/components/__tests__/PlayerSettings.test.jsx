import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import PlayerSettings from '../PlayerSettings.jsx'
import { VOICE_GROUPS, VOICE_LIST } from '../../audio/voices.js'

function renderSettings(overrides = {}) {
  return renderToStaticMarkup(
    createElement(PlayerSettings, {
      keyValue: 'C',
      onKey: () => {},
      keyFromSheet: false,
      parts: [],
      activeParts: [],
      onTogglePart: () => {},
      onAllParts: () => {},
      onClearParts: () => {},
      onSoloPart: () => {},
      octave: 0,
      onOctave: () => {},
      voiceOctaveOf: () => 0,
      onVoiceOctave: () => {},
      sound: 'piano',
      onSound: () => {},
      sustain: 'medium',
      onSustain: () => {},
      ...overrides,
    })
  )
}

describe('PlayerSettings', () => {
  it('renders sound options grouped by category', () => {
    const html = renderSettings()

    for (const group of VOICE_GROUPS) {
      const label = group.label.replaceAll('&', '&amp;')
      expect(html).toContain(`<optgroup label="${label}">`)
      for (const voice of group.voices) {
        expect(html).toContain(`>${voice.label}</option>`)
      }
    }
  })

  it('keeps every voice selectable', () => {
    const html = renderSettings()

    for (const voice of VOICE_LIST) {
      expect(html).toContain(`value="${voice.id}"`)
    }
  })
})
