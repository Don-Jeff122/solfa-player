import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Piano from '../Piano.jsx'

function renderPiano(overrides = {}) {
  return renderToStaticMarkup(
    createElement(Piano, {
      activeMidi: new Set(),
      tonicMidi: 60,
      midiNotes: [60, 62, 64],
      keyboardPlay: true,
      keyboardHints: new Map([[60, 'Z'], [61, 'S']]),
      onToggleKeyboard: () => {},
      ...overrides,
    })
  )
}

describe('Piano keyboard hints', () => {
  it('shows typing hints and the toggle when keyboard play is enabled', () => {
    const html = renderPiano()
    expect(html).toContain('Type to play')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('key-kbd')
    expect(html).toContain('>Z<')
  })

  it('hides hints when keyboard play is off', () => {
    const html = renderPiano({ keyboardPlay: false, keyboardHints: new Map([[60, 'Z']]) })
    expect(html).toContain('aria-pressed="false"')
    expect(html).not.toContain('>Z<')
  })

  it('lights the pedal lamp while Shift is held', () => {
    const down = renderPiano({ pedalActive: true })
    expect(down).toContain('piano-pedal on')
    expect(down).toContain('Sustain pedal down')

    const up = renderPiano()
    expect(up).toContain('Sustain pedal up')
    expect(up).not.toContain('piano-pedal on')
  })

  it('draws a split marker at a visible C key', () => {
    const html = renderPiano({ splitOn: true, splitMidi: 60 })
    expect(html).toContain('piano-split')
    expect(html).toContain('left:50%')
  })

  it('does not draw a split marker outside the visible range', () => {
    const html = renderPiano({ splitOn: true, splitMidi: 96 })
    expect(html).not.toContain('piano-split')
  })
})
