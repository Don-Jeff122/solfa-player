import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Icon from '../Icon.jsx'

const usedIcons = [
  'back',
  'chevronDown',
  'close',
  'download',
  'file',
  'folder',
  'follow',
  'help',
  'keyboard',
  'link',
  'metronome',
  'more',
  'music',
  'pause',
  'play',
  'prev',
  'next',
  'print',
  'record',
  'repeat',
  'settings',
  'sparkles',
  'stop',
]

describe('Icon', () => {
  it('renders artwork for every icon used in the app', () => {
    for (const name of usedIcons) {
      const html = renderToStaticMarkup(createElement(Icon, { name }))
      expect(html, name).not.toMatch(/<svg[^>]*><\/svg>/)
    }
  })
})
