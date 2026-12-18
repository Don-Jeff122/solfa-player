import { VOICE_GROUPS, VOICE_LIST } from '../audio/voices.js'
import { midiName } from '../lib/notes.js'

const voiceLabel = (id) => VOICE_LIST.find((voice) => voice.id === id)?.label || id

export default function PerformancePanel({ performance, onChange, splitOptions = [] }) {
  const splits = splitOptions.length ? splitOptions : [performance.splitMidi]
  const splitValue = splits.includes(performance.splitMidi) ? performance.splitMidi : splits[0]
  const layerLevel = Math.round((performance.layerGain ?? 0) * 100)

  return (
    <details className="performance-panel">
      <summary>
        <span className="performance-title">Live performance</span>
        <span className="performance-summary">
          {performance.layerOn ? `Layer: ${voiceLabel(performance.layerVoice)}` : 'Layer off'}
          {' · '}
          {performance.splitOn ? `Split: ${midiName(performance.splitMidi)}` : 'Split off'}
          {' · '}
          Pedal: Shift
        </span>
      </summary>
      <div className="performance-body">
        <p className="performance-note">
          Layer and Split affect the piano keys and typing only. Song playback and WAV export
          keep the main Sound.
        </p>
        <div className="performance-grid">
          <label className="performance-toggle">
            <input
              type="checkbox"
              checked={performance.layerOn}
              onChange={(event) => onChange({ layerOn: event.target.checked })}
            />
            <span>Layer</span>
          </label>
          <label className="select-field">
            <span>Layer sound</span>
            <select
              value={performance.layerVoice}
              onChange={(event) => onChange({ layerVoice: event.target.value })}
              disabled={!performance.layerOn}
            >
              {VOICE_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.voices.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="select-field performance-level">
            <span>Layer level</span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={layerLevel}
              onChange={(event) => onChange({ layerGain: Number(event.target.value) / 100 })}
              disabled={!performance.layerOn}
              aria-label="Layer level"
            />
            <span className="performance-value">{layerLevel}%</span>
          </label>

          <label className="performance-toggle">
            <input
              type="checkbox"
              checked={performance.splitOn}
              onChange={(event) => onChange({ splitOn: event.target.checked })}
            />
            <span>Split</span>
          </label>
          <label className="select-field">
            <span>Bass sound</span>
            <select
              value={performance.bassVoice}
              onChange={(event) => onChange({ bassVoice: event.target.value })}
              disabled={!performance.splitOn}
            >
              {VOICE_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.voices.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="select-field">
            <span>Split at</span>
            <select
              value={splitValue}
              onChange={(event) => onChange({ splitMidi: Number(event.target.value) })}
              disabled={!performance.splitOn}
            >
              {splits.map((midi) => (
                <option key={midi} value={midi}>
                  {midiName(midi)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="performance-pedal-hint">
          Hold <kbd>Shift</kbd> to sustain released notes; release Shift to damp them.
        </p>
      </div>
    </details>
  )
}
