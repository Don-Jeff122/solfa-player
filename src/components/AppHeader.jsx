import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'

export default function AppHeader({
  libraryCount = 0,
  onOpenLibrary,
  onOpenHelp,
  omrEnabled = false,
  geminiEnabled = false,
  onOpenOmr,
  onOpenScanner,
  onPrint,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const hasImport = omrEnabled || geminiEnabled

  useEffect(() => {
    if (!menuOpen) return undefined
    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span className="on" />
        </div>
        <div className="brand-copy">
          <h1>Solfa Piano</h1>
          <p>Read solfa, hear it played, practise the parts.</p>
        </div>
      </div>

      <nav className="app-nav" aria-label="App actions">
        {hasImport && (
          <div className="nav-menu" ref={menuRef}>
            <button
              type="button"
              className={`nav-btn${menuOpen ? ' active' : ''}`}
              onClick={() => setMenuOpen((value) => !value)}
              aria-label="Import music"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <Icon name="file" />
              <span className="nav-label">Import</span>
              <Icon name="chevronDown" size={14} className="nav-chevron" />
            </button>
            {menuOpen && (
              <div className="nav-dropdown" role="menu">
                {omrEnabled && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenOmr?.()
                    }}
                  >
                    <Icon name="file" />
                    <span>
                      <strong>PDF to MusicXML</strong>
                      <small>Convert a printed score</small>
                    </span>
                  </button>
                )}
                {geminiEnabled && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenScanner?.()
                    }}
                  >
                    <Icon name="sparkles" />
                    <span>
                      <strong>Read with Gemini</strong>
                      <small>Scan a page into solfa</small>
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          className="nav-btn"
          onClick={() => onOpenLibrary?.()}
          aria-label={`Library, ${libraryCount} saved ${libraryCount === 1 ? 'sheet' : 'sheets'}`}
        >
          <Icon name="folder" />
          <span className="nav-label">Library</span>
          <span className="nav-badge">{libraryCount}</span>
        </button>
        <button
          type="button"
          className="nav-btn nav-btn-icon"
          onClick={() => onPrint?.()}
          aria-label="Print sheet"
          title="Print sheet"
        >
          <Icon name="print" />
        </button>
        <button
          type="button"
          className="nav-btn nav-btn-icon"
          onClick={() => onOpenHelp?.()}
          aria-label="Open syntax help"
          title="Syntax help"
        >
          <Icon name="help" />
        </button>
      </nav>
    </header>
  )
}

