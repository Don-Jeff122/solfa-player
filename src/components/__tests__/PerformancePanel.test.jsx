import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import PerformancePanel from '../PerformancePanel.jsx'
import { DEFAULT_PERFORMANCE } from '../../lib/performance.js'

function renderPanel(overrides = {}, splitOptions = [48, 60]) {
  return renderToStaticMarkup(
    createElement(PerformancePanel, {
      performance: { ...DEFAULT_PERFORMANCE, ...overrides },
      onChange: () => {},
      splitOptions,
    })
  )
}

describe('PerformancePanel', () => {
  it('shows layer and split controls with the live-only note', () => {
    const html = renderPanel()
    expect(html).toContain('Live performance')
    expect(html).toContain('Layer sound')
    expect(html).toContain('Bass sound')
    expect(html).toContain('Split at')
    expect(html).toContain('C4')
    expect(html).toContain('Song playback and WAV export')
    expect(html).toContain('Hold <kbd>Shift</kbd>')
  })

  it('reflects enabled layer and split settings', () => {
    const html = renderPanel({ layerOn: true, splitOn: true, layerGain: 0.55 })
    expect(html).toContain('checked=""')
    expect(html).toContain('value="55"')
    expect(html).toContain('Layer: Strings')
    expect(html).toContain('Split: C4')
  })
})
