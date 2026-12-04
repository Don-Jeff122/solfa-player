import { formatClock } from '../lib/timeline.js'
import Icon from './Icon.jsx'

const TEMPO_MIN = 40
const TEMPO_MAX = 200
const TEMPO_STEP = 5

export default function PlayerTransport({
  canPlay,
  isPlaying,
  isPaused,
  mediaPlayback,
  preparing,
  progress,
  duration,
  onPlay,
  onPause,
  onStop,
  onSeek,
  tempo,
  onTempo,
  canRecord,
  onRecord,
  rendering,
  wavUrl,
  wavName,
  onExportMidi,
}) {
  const total = duration > 0 ? duration : 0
  const shown = Math.min(Math.max(progress, 0), total)
  return (
    <section className="transport-panel" aria-label="Playback controls">
      <div className="transport-main">
        <div className="transport-buttons">
          {isPlaying ? (
            <>
              {mediaPlayback && (
                <button
                  type="button"
                  className="btn btn-pause"
                  onClick={onPause}
                  title="Pause without losing your place"
                >
                  <span className="btn-icon pause" />
                  Pause
                </button>
              )}
              <button type="button" className="btn btn-stop" onClick={onStop}>
                <span className="btn-icon stop" />
                Stop
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onPlay}
                disabled={!canPlay}
                aria-busy={preparing && !isPaused ? true : undefined}
                title={
                  preparing && !isPaused
                    ? 'Audio is being prepared; playback will start when ready'
                    : undefined
                }
              >
                <span className="btn-icon play" />
                {preparing && !isPaused ? 'Preparing…' : isPaused ? 'Resume' : 'Play'}
              </button>
              {isPaused && (
                <button type="button" className="btn btn-stop" onClick={onStop}>
                  <span className="btn-icon stop" />
                  Stop
                </button>
              )}
            </>
          )}
        </div>

        <div className="transport-scrub">
          <div className="transport-time">
            <span>{formatClock(shown)}</span>
            <span>{formatClock(total)}</span>
          </div>
          <input
            type="range"
            min="0"
            max={total || 1}
            step="0.1"
            value={total ? shown : 0}
            disabled={!total}
            onChange={(event) => onSeek(Number(event.target.value))}
            aria-label="Playback position"
            style={{ '--fill': total ? `${(shown / total) * 100}%` : '0%' }}
          />
        </div>

        <label className="tempo-control" htmlFor="tempo">
          <span>Tempo</span>
          <strong>{tempo} BPM</strong>
          <input
            id="tempo"
            type="range"
            min={TEMPO_MIN}
            max={TEMPO_MAX}
            step={TEMPO_STEP}
            value={tempo}
            onChange={(event) => onTempo(Number(event.target.value))}
            style={{ '--fill': `${((tempo - TEMPO_MIN) / (TEMPO_MAX - TEMPO_MIN)) * 100}%` }}
          />
        </label>
      </div>

      <div className="transport-utility">
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={onRecord}
          disabled={!canRecord || rendering || isPlaying}
          title={
            isPlaying
              ? 'Stop playback to record'
              : 'Render the current part to a WAV file you can download'
          }
        >
          <Icon name="record" size={16} />
          {rendering ? 'Rendering…' : 'Record WAV'}
        </button>
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={onExportMidi}
          disabled={!canRecord}
          title="Download the current part as a MIDI file"
        >
          <Icon name="music" size={16} />
          Download MIDI
        </button>
        {wavUrl && (
          <a className="btn btn-small btn-ghost" href={wavUrl} download={wavName}>
            <Icon name="download" size={16} />
            Download WAV
          </a>
        )}
      </div>
    </section>
  )
}


