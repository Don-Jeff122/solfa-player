import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import ScoreRail from './ScoreRail.jsx'
import PlayerSettings from './PlayerSettings.jsx'
import { formatClock } from '../lib/timeline.js'
import { partOctave } from '../lib/notes.js'

function PlayGlyph({ playing, preparing }) {
  if (preparing) return <span className="now-playing-spinner now-playing-spinner-lg" aria-hidden="true" />
  return <Icon name={playing ? 'pause' : 'play'} size={28} />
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
  const [coverView, setCoverView] = useState('score')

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
  const queueLabel = queueLength > 1 && index >= 0 ? `Track ${index + 1} of ${queueLength}` : 'From your library'

  const settings = track.settings
  const activeParts = track.activeParts || []
  const partNames = track.partNames || activeParts
  const initial = (track.title || 'S').trim().charAt(0).toUpperCase() || 'S'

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
          <button type="button" className="icon-btn library-player-back" onClick={onClose} aria-label="Back to library">
            <Icon name="back" size={20} />
          </button>
          <div className="library-player-head-center">
            <p className="library-player-eyebrow">Playing from library</p>
            <p className="library-player-queue">{queueLabel}</p>
          </div>
          <div className="library-player-head-spacer" aria-hidden="true" />
        </header>

        <div className="library-player-layout">
          <section className="library-player-stage" aria-label="Playback">
            <div className={`library-player-cover${coverView === 'score' ? ' show-score' : ''}`}>
              <div className="library-player-cover-top">
                <div className="library-player-view-toggle" role="group" aria-label="Cover view">
                  <button
                    type="button"
                    className={`library-player-view-btn${coverView === 'cover' ? ' active' : ''}`}
                    onClick={() => setCoverView('cover')}
                    aria-pressed={coverView === 'cover'}
                  >
                    Cover
                  </button>
                  <button
                    type="button"
                    className={`library-player-view-btn${coverView === 'score' ? ' active' : ''}`}
                    onClick={() => setCoverView('score')}
                    aria-pressed={coverView === 'score'}
                  >
                    Score
                  </button>
                </div>
                {coverView === 'score' && (
                  <button
                    type="button"
                    className={`toggle-chip${settings.autoFollow ? ' active' : ''}`}
                    onClick={() => setSetting({ autoFollow: !settings.autoFollow })}
                    aria-pressed={!!settings.autoFollow}
                  >
                    <Icon name="follow" size={15} />
                    Auto-follow
                  </button>
                )}
              </div>

              {coverView === 'score' ? (
                <div className="library-player-cover-score">
                  <ScoreRail
                    sequences={track.sequences || []}
                    barsByPart={track.barsByPart || new Map()}
                    activeParts={activeParts}
                    noteIndexes={player.noteIndexes || []}
                    isPlaying={playing}
                    autoFollow={settings.autoFollow}
                    onSeekNote={player.seekToNote}
                  />
                </div>
              ) : (
                <div className="library-player-cover-art" aria-hidden="true">
                  <div className="library-player-cover-glow" />
                  <span className="library-player-cover-note">
                    <Icon name="music" size={38} />
                  </span>
                  <span className="library-player-cover-initial">{initial}</span>
                </div>
              )}
            </div>

            <div className="library-player-trackinfo">
              <h2 className="library-player-title" title={track.title}>{track.title}</h2>
              <p className="library-player-meta">
                {track.key} major
                {track.meterLabel ? ` · ${track.meterLabel}` : ''}
                <span className="library-player-meta-dot" aria-hidden="true">·</span>
                {activeParts.length} part{activeParts.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="library-player-progress">
              <input
                className="library-player-range"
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
              <div className="library-player-progress-times">
                <span className="now-playing-clock">{formatClock(shown)}</span>
                <span className="library-player-progress-state" role="status">
                  {error ? 'Could not play track' : preparing ? 'Preparing audio…' : playing ? '' : status === 'paused' ? 'Paused' : ''}
                </span>
                <span className="now-playing-clock">{formatClock(total)}</span>
              </div>
            </div>

            <div className="library-player-transport">
              <button
                type="button"
                className={`library-player-icon-btn${repeatOne ? ' active' : ''}`}
                onClick={() => player.setRepeatOne(!repeatOne)}
                aria-label="Repeat one"
                aria-pressed={!!repeatOne}
                title="Repeat one"
              >
                <Icon name="repeat" size={20} />
              </button>
              <button type="button" className="library-player-skip-btn" onClick={player.prev} disabled={!canPrev} aria-label="Previous track">
                <Icon name="prev" size={24} />
              </button>
              <button
                type="button"
                className="library-player-play"
                onClick={playing ? player.pause : player.play}
                disabled={preparing || !!error || !track}
                aria-label={playing ? 'Pause' : preparing ? 'Preparing audio' : 'Play'}
                aria-busy={preparing || undefined}
              >
                <PlayGlyph playing={playing} preparing={preparing} />
              </button>
              <button type="button" className="library-player-skip-btn" onClick={player.next} disabled={!canNext} aria-label="Next track">
                <Icon name="next" size={24} />
              </button>
              <button
                type="button"
                className={`library-player-icon-btn${settings.metronome && track.meter ? ' active' : ''}`}
                onClick={() => setSetting({ metronome: !settings.metronome })}
                aria-pressed={!!(settings.metronome && track.meter)}
                disabled={!track.meter}
                aria-label="Metronome"
                title={track.meter ? 'Metronome' : 'No meter in this sheet'}
              >
                <Icon name="metronome" size={20} />
              </button>
            </div>

            <div className="library-player-tempo-row">
              <span className="library-player-tempo-label">Tempo</span>
              <input
                className="library-player-range tempo"
                type="range"
                min="40"
                max="200"
                step="5"
                value={settings.tempo}
                onChange={(event) => setSetting({ tempo: Number(event.target.value) })}
                aria-label="Tempo"
                style={{ '--fill': `${((settings.tempo - 40) / 160) * 100}%` }}
              />
              <span className="library-player-tempo-value">{settings.tempo} <small>BPM</small></span>
            </div>

            {error && <p className="now-playing-status error" role="alert">{error}</p>}
          </section>

          <details className="library-player-sound cardlike">
            <summary className="library-player-sound-summary">
              <div>
                <span className="library-player-section-title">Sound &amp; parts</span>
                <span className="library-player-section-sub">Instrument, octave, and voices</span>
              </div>
            </summary>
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
        </div>
      </div>
    </div>
  )
}
