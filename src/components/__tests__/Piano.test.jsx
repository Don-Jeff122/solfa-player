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
})
