import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import AppHeader from '../AppHeader.jsx'

function renderHeader(overrides = {}) {
  return renderToStaticMarkup(
    createElement(AppHeader, {
      libraryCount: 3,
      onOpenLibrary: () => {},
      onOpenHelp: () => {},
      omrEnabled: true,
      geminiEnabled: true,
      onOpenOmr: () => {},
      onOpenScanner: () => {},
      ...overrides,
    })
  )
}

describe('AppHeader', () => {
  it('names the library and help actions for assistive technology', () => {
    const html = renderHeader()

    expect(html).toContain('Solfa Piano')
    expect(html).toContain('aria-label="Library, 3 saved sheets"')
    expect(html).toContain('aria-label="Open syntax help"')
    expect(html).toContain('aria-label="Import music"')
  })

  it('hides the import menu when neither reader is configured', () => {
    const html = renderHeader({ omrEnabled: false, geminiEnabled: false })

    expect(html).not.toContain('aria-label="Import music"')
    expect(html).toContain('aria-label="Library, 3 saved sheets"')
  })

  it('uses singular wording for one saved sheet', () => {
    expect(renderHeader({ libraryCount: 1 })).toContain('aria-label="Library, 1 saved sheet"')
  })
})
