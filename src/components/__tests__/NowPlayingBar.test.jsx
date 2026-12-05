import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import NowPlayingBar from '../NowPlayingBar.jsx'

const track = { title: 'Morning hymn', key: 'C', meterLabel: '4/4' }

function renderBar(overrides = {}) {
  return renderToStaticMarkup(
    createElement(NowPlayingBar, {
      active: true,
      status: 'playing',
      track,
      index: 0,
      queueLength: 3,
      position: 30,
      duration: 60,
      onPlay: () => {},
      onPause: () => {},
      onStop: () => {},
      onOpen: () => {},
      ...overrides,
    })
  )
}

describe('NowPlayingBar', () => {
  it('renders the mini player with open and transport actions', () => {
    const html = renderBar()

    expect(html).toContain('Library player')
    expect(html).toContain('Morning hymn')
    expect(html).toContain('C major · 4/4')
    expect(html).toContain('1 of 3')
    expect(html).toContain('0:30')
    expect(html).toContain('aria-label="Open now playing"')
    expect(html).toContain('aria-label="Pause"')
    expect(html).toContain('aria-label="Stop and close library player"')
  })

  it('shows preparing state', () => {
    const html = renderBar({ status: 'preparing', position: 0 })

    expect(html).toContain('aria-label="Preparing audio"')
    expect(html).toContain('Preparing audio…')
  })

  it('renders only the hidden audio element when idle', () => {
    const html = renderBar({ active: false, status: 'idle', track: null })

    expect(html).not.toContain('Library player')
    expect(html).toContain('<audio')
  })
})
