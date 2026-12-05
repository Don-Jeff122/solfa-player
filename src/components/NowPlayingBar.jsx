import { useState } from 'react'
import Icon from './Icon.jsx'
import { formatClock } from '../lib/timeline.js'

/**
 * The global "now playing" bar for the saved-sheet library.
 *
 * The hidden <audio> element is always mounted so the player has somewhere to
 * attach a prepared track before the bar becomes visible.
 */
export default function NowPlayingBar({
  active = false,
  status = 'idle',
  track = null,
  index = -1,
  queueLength = 0,
  position = 0,
  duration = 0,
  error = null,
  canNext = false,
  canPrev = false,
  audioRef,
  audioHandlers = {},
  onPlay,
  onPause,
  onStop,
  onNext,
  onPrev,
  onSeek,
}) {
  const [expanded, setExpanded] = useState(false)
  const playing = status === 'playing'
  const preparing = status === 'preparing'
  const total = duration > 0 ? duration : 0
  const shown = total > 0 ? Math.min(Math.max(position, 0), total) : 0
  const percent = total > 0 ? (shown / total) * 100 : 0
  const title = track?.title || 'Library track'
  const meta = track
    ? `${track.key} major${track.meterLabel ? ` · ${track.meterLabel}` : ''}`
    : ''
  const queueLabel =
    queueLength > 1 && index >= 0 ? `${index + 1} of ${queueLength}` : ''
  const finished = status === 'ready' && total > 0 && shown >= total - 0.05
  const statusText = error
    ? error
    : preparing
      ? 'Preparing audio…'
      : status === 'paused'
        ? 'Paused'
        : finished
          ? 'Finished'
          : null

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
        <div
          className={`now-playing${expanded ? ' expanded' : ''}`}
          role="region"
          aria-label="Library player"
        >
          <div className="now-playing-main">
            <button
              type="button"
              className="now-playing-cover"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? 'Collapse library player' : 'Expand library player'}
              aria-expanded={expanded}
            >
              <Icon name="music" size={18} />
            </button>

            <button
              type="button"
              className="now-playing-track"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
            >
              <span className="now-playing-title" title={title}>
                {title}
              </span>
              <span className="now-playing-meta">
                {[meta, queueLabel].filter(Boolean).join(' · ') || 'Saved sheet'}
              </span>
            </button>

            <div className="now-playing-actions">
              <button
                type="button"
                className="now-playing-btn"
                onClick={onPrev}
                disabled={!canPrev}
                aria-label="Previous track"
              >
                <Icon name="prev" size={16} />
              </button>
              {playing ? (
                <button
                  type="button"
                  className="now-playing-btn primary"
                  onClick={onPause}
                  aria-label="Pause"
                >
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
                  {preparing ? (
                    <span className="now-playing-spinner" aria-hidden="true" />
                  ) : (
                    <Icon name="play" size={18} />
                  )}
                </button>
              )}
              <button
                type="button"
                className="now-playing-btn"
                onClick={onNext}
                disabled={!canNext}
                aria-label="Next track"
              >
                <Icon name="next" size={16} />
              </button>
              <button
                type="button"
                className="now-playing-btn ghost"
                onClick={onStop}
                aria-label="Stop and close library player"
                title="Stop and close"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>

          {total > 0 && (
            <div className="now-playing-progress-row">
              <span className="now-playing-clock">{formatClock(shown)}</span>
              <input
                className="now-playing-progress"
                type="range"
                min="0"
                max={total}
                step="0.1"
                value={shown}
                onChange={(event) => onSeek?.(Number(event.target.value))}
                aria-label="Playback position"
                style={{ '--fill': `${percent}%` }}
              />
              <span className="now-playing-clock">{formatClock(total)}</span>
            </div>
          )}

          {statusText && (
            <p
              className={`now-playing-status${error ? ' error' : ''}`}
              role={error ? 'alert' : 'status'}
            >
              {statusText}
            </p>
          )}
        </div>
      )}
    </>
  )
}
