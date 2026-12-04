import { useState } from 'react'

import Icon from './Icon.jsx'
import { copyToClipboard } from '../lib/clipboard.js'
import { encodeSharePayload, shareUrlFromHash } from '../lib/shareLink.js'

export function useSharedSheetLoader({ applyWorkspace, currentSettings }) {
  const [sharedNotice, setSharedNotice] = useState(null)

  useEffect(() => {
    let cancelled = false
    const hash = typeof location !== 'undefined' ? location.hash : ''
    if (!hash.startsWith('#share=')) return undefined
    ;(async () => {
      const decoded = await decodeShareHash(hash)
      if (cancelled) return
      clearShareHash()
      if (!decoded) return
      if (!decoded.ok) {
        setSharedNotice(decoded.error)
        return
      }
      applyWorkspace({
        text: decoded.text,
        name: decoded.name,
        settings: decoded.settings || currentSettings,
        active: null,
        message: 'Loaded shared sheet link.',
      })
      setSharedNotice(null)
    })()
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return sharedNotice
}

export default function ShareSheetButton({ text, name, settings }) {
  const [status, setStatus] = useState('')
  const disabled = !text.trim()

  async function share() {
    const encoded = await encodeSharePayload({ text, name, settings })
    if (!encoded.ok) {
      setStatus(encoded.error)
      return
    }
    const url = shareUrlFromHash(encoded.hash)
    if (navigator.share) {
      try {
        await navigator.share({ title: name || 'Solfa sheet', url })
        setStatus('Share sheet opened.')
        return
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
    }
    const ok = await copyToClipboard(url)
    setStatus(ok ? 'Share link copied.' : 'Could not copy share link.')
  }

  return createElement(
    'div',
    { className: 'share-sheet' },
    createElement(
      'button',
      { type: 'button', className: 'btn btn-small', onClick: share, disabled },
      createElement(Icon, { name: 'link', size: 14 }),
      ' Copy link'
    ),
    status ? createElement('span', { className: 'share-sheet-status', role: 'status' }, status) : null
  )
}




