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
      canNext: true,
      canPrev: true,
      onPlay: () => {},
      onPause: () => {},
      onStop: () => {},
      onNext: () => {},
      onPrev: () => {},
      onSeek: () => {},
      ...overrides,
    })
  )
}

describe('NowPlayingBar', () => {
  it('renders the track, clock, queue position and transport', () => {
    const html = renderBar()

    expect(html).toContain('Library player')
    expect(html).toContain('Morning hymn')
    expect(html).toContain('C major · 4/4')
    expect(html).toContain('1 of 3')
    expect(html).toContain('0:30')
    expect(html).toContain('1:00')
    expect(html).toContain('aria-label="Pause"')
    expect(html).toContain('aria-label="Previous track"')
    expect(html).toContain('aria-label="Next track"')
    expect(html).toContain('aria-label="Stop and close library player"')
    expect(html).toContain('aria-label="Playback position"')
  })

  it('shows a spinner while the track is being prepared', () => {
    const html = renderBar({ status: 'preparing', position: 0 })

    expect(html).toContain('aria-label="Preparing audio"')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('Preparing audio…')
  })

  it('shows the finished state and disables Next on the last track', () => {
    const html = renderBar({ status: 'ready', index: 2, canNext: false, position: 60 })

    expect(html).toContain('Finished')
    expect(html).toMatch(/<button[^>]*disabled[^>]*aria-label="Next track"/)
  })

  it('shows an error with an alert role', () => {
    const html = renderBar({ status: 'error', error: 'This track could not be played.' })

    expect(html).toContain('role="alert"')
    expect(html).toContain('This track could not be played.')
  })

  it('renders only the hidden audio element when idle', () => {
    const html = renderBar({ active: false, status: 'idle', track: null })

    expect(html).not.toContain('Library player')
    expect(html).toContain('<audio')
  })
})
