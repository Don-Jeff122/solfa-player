import Icon from './Icon.jsx'
import { formatClock } from '../lib/timeline.js'

export default function NowPlayingBar({
  active = false,
  status = 'idle',
  track = null,
  index = -1,
  queueLength = 0,
  position = 0,
  duration = 0,
  error = null,
  audioRef,
  audioHandlers = {},
  onPlay,
  onPause,
  onStop,
  onOpen,
}) {
  const playing = status === 'playing'
  const preparing = status === 'preparing'
  const total = duration > 0 ? duration : 0
  const shown = total > 0 ? Math.min(Math.max(position, 0), total) : 0
  const percent = total > 0 ? (shown / total) * 100 : 0
  const title = track?.title || 'Library track'
  const meta = track
    ? `${track.key} major${track.meterLabel ? ` · ${track.meterLabel}` : ''}`
    : ''
  const queueLabel = queueLength > 1 && index >= 0 ? `${index + 1} of ${queueLength}` : ''
  const statusText = error ? error : preparing ? 'Preparing audio…' : null

  return (
    <>
      <audio
        ref={audioRef}
        className="bg-audio now-playing-audio"
        preload="auto"
        playsInline
        {...audioHandlers}
      />
      {active && (
        <div className="now-playing" role="region" aria-label="Library player">
          <div className="now-playing-main">
            <button
              type="button"
              className="now-playing-cover"
              onClick={onOpen}
              aria-label="Open now playing"
            >
              <Icon name="music" size={18} />
            </button>

            <button type="button" className="now-playing-track" onClick={onOpen}>
              <span className="now-playing-title" title={title}>{title}</span>
              <span className="now-playing-meta">
                {[meta, queueLabel, statusText].filter(Boolean).join(' · ') || 'Saved sheet'}
              </span>
            </button>

            <div className="now-playing-actions">
              {playing ? (
                <button type="button" className="now-playing-btn primary" onClick={onPause} aria-label="Pause">
                  <Icon name="pause" size={18} />
                </button>
              ) : (
                <button
                  type="button"
                  className="now-playing-btn primary"
                  onClick={onPlay}
                  disabled={preparing || !!error || status === 'idle' || !track}
                  aria-label={preparing ? 'Preparing audio' : 'Play'}
                  aria-busy={preparing || undefined}
                >
                  {preparing ? <span className="now-playing-spinner" aria-hidden="true" /> : <Icon name="play" size={18} />}
                </button>
              )}
              <button type="button" className="now-playing-btn ghost" onClick={onStop} aria-label="Stop and close library player" title="Stop and close">
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>
          {total > 0 && (
            <div className="now-playing-progress-row" aria-hidden="true">
              <div className="now-playing-progress-mini">
                <div className="now-playing-progress-fill" style={{ width: `${percent}%` }} />
              </div>
              <span className="now-playing-clock">{formatClock(shown)}</span>
            </div>
          )}
        </div>
      )}
    </>
  )
}
