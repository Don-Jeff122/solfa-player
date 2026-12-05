import { useState } from 'react'

import Icon from './Icon.jsx'
import { copyToClipboard } from '../lib/clipboard.js'
import { encodeSharePayload, shareUrlFromHash } from '../lib/shareLink.js'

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

  return (
    <div className="share-sheet">
      <button type="button" className="btn btn-small" onClick={share} disabled={disabled}>
        <Icon name="link" size={14} />
        Copy link
      </button>
      {status && (
        <span className="share-sheet-status" role="status">
          {status}
        </span>
      )}
    </div>
  )
}
