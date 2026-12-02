import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Overlay from '../Overlay.jsx'

describe('Overlay', () => {
  it('renders an accessible dialog when open', () => {
    const html = renderToStaticMarkup(
      createElement(
        Overlay,
        {
          open: true,
          title: 'Sheet library',
          subtitle: 'Saved in this browser',
          onClose: () => {},
        },
        createElement('p', null, 'Library body')
      )
    )

    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    expect(html).toContain('aria-labelledby')
    expect(html).toContain('Sheet library')
    expect(html).toContain('aria-label="Close Sheet library"')
    expect(html).toContain('Library body')
  })

  it('renders nothing while closed', () => {
    const html = renderToStaticMarkup(
      createElement(Overlay, { open: false, title: 'Hidden', onClose: () => {} })
    )

    expect(html).toBe('')
  })
})
