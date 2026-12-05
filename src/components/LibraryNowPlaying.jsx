import { useEffect } from 'react'
import Icon from './Icon.jsx'
import ScoreRail from './ScoreRail.jsx'
import PlayerSettings from './PlayerSettings.jsx'
import { formatClock } from '../lib/timeline.js'
import { partOctave } from '../lib/notes.js'

function PlayGlyph({ playing, preparing }) {
  if (preparing) return <span className="now-playing-spinner" aria-hidden="true" />
  return <Icon name={playing ? 'pause' : 'play'} size={24} />
}

export default function LibraryNowPlaying({ open, player, onClose }) {
  const {
    status,
    track,
    index,
    queueLength,
    position,
    duration,
    error,
    canNext,
    canPrev,
    repeatOne,
  } = player

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !track) return null

  const playing = status === 'playing'
  const preparing = status === 'preparing'
  const total = duration > 0 ? duration : 0
  const shown = total > 0 ? Math.min(Math.max(position, 0), total) : 0
  const percent = total > 0 ? (shown / total) * 100 : 0
  const queueLabel = queueLength > 1 && index >= 0 ? `Track ${index + 1} of ${queueLength}` : 'Saved sheet'

  const settings = track.settings
  const activeParts = track.activeParts || []
  const partNames = track.partNames || activeParts

  const setSetting = (patch) => player.updateSettings(patch)
  const togglePart = (name) => {
    const next = activeParts.includes(name)
      ? activeParts.filter((part) => part !== name)
      : [...activeParts, name]
    setSetting({ partSel: next.length === partNames.length ? null : next })
  }

  return (
    <div className="library-player-page" role="dialog" aria-modal="true" aria-label="Now playing">
      <div className="library-player-shell">
        <header className="library-player-head">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Back to library">
            <Icon name="back" size={20} />
          </button>
          <div className="library-player-heading">
            <p className="library-player-eyebrow">Now playing</p>
            <h2 className="library-player-title" title={track.title}>{track.title}</h2>
            <p className="library-player-meta">
              {track.key} major
              {track.meterLabel ? ` · ${track.meterLabel}` : ''} · {activeParts.length} part
              {activeParts.length === 1 ? '' : 's'} · {queueLabel}
            </p>
          </div>
        </header>

        <div className="library-player-body">
          <section className="library-player-score cardlike">
            <div className="library-player-section-head">
              <span>Score</span>
              <button
                type="button"
                className={`toggle-chip${settings.autoFollow ? ' active' : ''}`}
                onClick={() => setSetting({ autoFollow: !settings.autoFollow })}
                aria-pressed={!!settings.autoFollow}
              >
                <Icon name="follow" size={15} />
                Auto-follow
              </button>
            </div>
            <ScoreRail
              sequences={track.sequences || []}
              barsByPart={track.barsByPart || new Map()}
              activeParts={activeParts}
              noteIndexes={player.noteIndexes || []}
              isPlaying={playing}
              autoFollow={settings.autoFollow}
              onSeekNote={player.seekToNote}
            />
          </section>

          <section className="library-player-panel cardlike">
            <div className="library-player-progress">
              <span className="now-playing-clock">{formatClock(shown)}</span>
              <input
                className="now-playing-progress"
                type="range"
                min="0"
                max={total || 1}
                step="0.1"
                value={total ? shown : 0}
                disabled={!total}
                onChange={(event) => player.seek(Number(event.target.value))}
                aria-label="Playback position"
                style={{ '--fill': `${percent}%` }}
              />
              <span className="now-playing-clock">{formatClock(total)}</span>
            </div>

            <div className="library-player-transport">
              <button type="button" className="now-playing-btn" onClick={player.prev} disabled={!canPrev} aria-label="Previous track">
                <Icon name="prev" size={18} />
              </button>
              <button
                type="button"
                className="now-playing-btn primary library-player-play"
                onClick={playing ? player.pause : player.play}
                disabled={preparing || !!error || !track}
                aria-label={playing ? 'Pause' : preparing ? 'Preparing audio' : 'Play'}
                aria-busy={preparing || undefined}
              >
                <PlayGlyph playing={playing} preparing={preparing} />
              </button>
              <button type="button" className="now-playing-btn" onClick={player.next} disabled={!canNext} aria-label="Next track">
                <Icon name="next" size={18} />
              </button>
            </div>

            <div className="library-player-toggles">
              <button
                type="button"
                className={`toggle-chip${repeatOne ? ' active' : ''}`}
                onClick={() => player.setRepeatOne(!repeatOne)}
                aria-pressed={!!repeatOne}
              >
                <Icon name="repeat" size={15} />
                Repeat one
              </button>
              <button
                type="button"
                className={`toggle-chip${settings.metronome && track.meter ? ' active' : ''}`}
                onClick={() => setSetting({ metronome: !settings.metronome })}
                aria-pressed={!!(settings.metronome && track.meter)}
                disabled={!track.meter}
                title={track.meter ? 'Metronome' : 'No meter in this sheet'}
              >
                <Icon name="metronome" size={15} />
                Metronome
              </button>
              <label className="library-player-tempo">
                <span>Tempo</span>
                <input
                  type="range"
                  min="40"
                  max="200"
                  step="5"
                  value={settings.tempo}
                  onChange={(event) => setSetting({ tempo: Number(event.target.value) })}
                  aria-label="Tempo"
                  style={{ '--fill': `${((settings.tempo - 40) / 160) * 100}%` }}
                />
                <strong>{settings.tempo} BPM</strong>
              </label>
            </div>

            {error && <p className="now-playing-status error" role="alert">{error}</p>}
            {preparing && !error && <p className="now-playing-status" role="status">Preparing audio…</p>}

            <details className="library-player-sound">
              <summary>Sound & parts</summary>
              <div className="library-player-sound-body">
                <PlayerSettings
                  keyValue={track.key}
                  onKey={() => {}}
                  keyFromSheet
                  parts={partNames}
                  activeParts={activeParts}
                  onTogglePart={togglePart}
                  onAllParts={() => setSetting({ partSel: null })}
                  onClearParts={() => setSetting({ partSel: [] })}
                  onSoloPart={(name) => setSetting({ partSel: [name] })}
                  octave={settings.octave}
                  onOctave={(value) => setSetting({ octave: value })}
                  voiceOctaveOf={(name) => settings.voiceOctaves?.[name] ?? partOctave(name)}
                  onVoiceOctave={(name, delta) => {
                    const start = settings.voiceOctaves?.[name] ?? partOctave(name)
                    setSetting({
                      voiceOctaves: { ...(settings.voiceOctaves || {}), [name]: Math.max(-2, Math.min(2, start + delta)) },
                    })
                  }}
                  sound={settings.sound}
                  onSound={(value) => setSetting({ sound: value })}
                  sustain={settings.sustain}
                  onSustain={(value) => setSetting({ sustain: value })}
                />
              </div>
            </details>
          </section>
        </div>
      </div>
    </div>
  )
}
