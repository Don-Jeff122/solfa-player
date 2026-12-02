import { formatClock } from '../lib/timeline.js'
import Icon from './Icon.jsx'

export default function PracticeBar({
  mediaPlayback,
  duration,
  meter,
  repeat,
  metronome,
  countIn,
  autoFollow,
  loopRange,
  onRepeat,
  onMetronome,
  onCountIn,
  onAutoFollow,
  onSetLoopStart,
  onSetLoopEnd,
  onClearLoop,
  compact = false,
}) {
  const canLoop = !!mediaPlayback && duration > 0
  return (
    <section className={`practice-bar${compact ? ' practice-bar-compact' : ''}`} aria-label="Practice controls">
      <div className="practice-toggles" role="group" aria-label="Playback options">
        <button
          type="button"
          className={`toggle-chip${repeat ? ' active' : ''}`}
          onClick={() => onRepeat?.(!repeat)}
          aria-pressed={!!repeat}
          title={repeat ? 'Repeat is on' : 'Repeat is off'}
        >
          <Icon name="repeat" size={15} />
          Repeat
        </button>
        <button
          type="button"
          className={`toggle-chip${metronome && meter ? ' active' : ''}`}
          onClick={() => onMetronome?.(!metronome)}
          aria-pressed={!!(metronome && meter)}
          disabled={!meter}
          title={meter ? 'Tick the downbeat of each bar' : 'Needs a meter in the sheet'}
        >
          <Icon name="metronome" size={15} />
          Metronome
        </button>
        <button
          type="button"
          className={`toggle-chip${countIn ? ' active' : ''}`}
          onClick={() => onCountIn?.(!countIn)}
          aria-pressed={!!countIn}
          disabled={!meter}
          title={meter ? 'Play one bar of clicks before the music' : 'Needs a meter in the sheet'}
        >
          <Icon name="music" size={15} />
          Count-in
        </button>
        <button
          type="button"
          className={`toggle-chip${autoFollow ? ' active' : ''}`}
          onClick={() => onAutoFollow?.(!autoFollow)}
          aria-pressed={!!autoFollow}
          title="Keep the current note in view while playing"
        >
          <Icon name="follow" size={15} />
          Follow notes
        </button>
      </div>

      <div className="loop-controls" role="group" aria-label="A-B loop">
        <span className={`loop-readout${loopRange ? ' active' : ''}`}>
          {loopRange
            ? `Loop ${formatClock(loopRange.start)}–${formatClock(loopRange.end)}`
            : 'No A–B loop'}
        </span>
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() => onSetLoopStart?.()}
          disabled={!canLoop}
          aria-label="Set loop A"
          title="Set the A point at the current position (keyboard: A)"
        >
          Set A
        </button>
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() => onSetLoopEnd?.()}
          disabled={!canLoop}
          aria-label="Set loop B"
          title="Set the B point at the current position (keyboard: B)"
        >
          Set B
        </button>
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() => onClearLoop?.()}
          disabled={!loopRange}
          title="Clear the A–B loop (keyboard: X)"
        >
          Clear loop
        </button>
      </div>
    </section>
  )
}
