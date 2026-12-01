import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ScoreRail from '../ScoreRail.jsx'

const notes = [
  { token: 'Do', solfa: 'do', up: 0, down: 0, beats: 1, bar: 0 },
  { token: 'Re', solfa: 're', up: 0, down: 0, beats: 2, bar: 0 },
  { token: 'Mi', solfa: 'mi', up: 0, down: 0, beats: 1, bar: 1 },
]

const sequences = [{ name: 'Soprano', notes }]
const barsByPart = new Map([['Soprano', [{}, { double: true }]]])
const multiSequences = [
  { name: 'Soprano', notes },
  { name: 'Alto', notes },
]
const multiBarsByPart = new Map([
  ['Soprano', [{}, { double: true }]],
  ['Alto', [{}, { double: true }]],
])

function renderRail(overrides = {}) {
  return renderToStaticMarkup(
    createElement(ScoreRail, {
      sequences,
      barsByPart,
      activeParts: ['Soprano'],
      noteIndexes: [1],
      isPlaying: true,
      autoFollow: true,
      onSeekNote: () => {},
      ...overrides,
    })
  )
}

describe('ScoreRail', () => {
  it('renders note chips with the sounding note marked', () => {
    const html = renderRail()

    expect(html).toContain('aria-label="Playback score"')
    expect(html).toContain('aria-current="true"')
    expect(html).toContain('Re')
    expect(html).toContain('class="beats"')
  })

  it('shows an empty state before the sheet has notes', () => {
    const html = renderRail({ sequences: [] })

    expect(html).toContain('No notes yet')
    expect(html).not.toContain('Playback score')
  })

  it('warns when no voices are selected', () => {
    const html = renderRail({ activeParts: [], isPlaying: false })

    expect(html).toContain('No voices selected')
  })

  it('labels each lane only when multiple parts are shown', () => {
    expect(renderRail()).not.toContain('score-lane-label')

    const html = renderRail({
      sequences: multiSequences,
      barsByPart: multiBarsByPart,
      activeParts: ['Soprano', 'Alto'],
      noteIndexes: [1, 1],
    })

    expect(html.match(/score-lane-label/g)).toHaveLength(2)
    expect(html).toContain('Soprano')
    expect(html).toContain('Alto')
  })
})
