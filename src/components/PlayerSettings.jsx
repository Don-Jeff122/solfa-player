import { MAJOR_KEYS, VOICE_OCTAVE_MAX, VOICE_OCTAVE_MIN } from '../lib/notes.js'
import { SUSTAIN_OPTIONS, VOICE_GROUPS } from '../audio/voices.js'

const octaveLabel = (value) => (value > 0 ? `+${value}` : String(value))

export default function PlayerSettings({
  keyValue,
  onKey,
  keyFromSheet,
  parts = [],
  activeParts = [],
  onTogglePart,
  onAllParts,
  onClearParts,
  onSoloPart,
  octave,
  onOctave,
  voiceOctaveOf,
  onVoiceOctave,
  sound,
  onSound,
  sustain,
  onSustain,
}) {
  return (
    <section className="player-settings" aria-label="Sound and parts">
      <div className="settings-grid">
        <label className="select-field">
          <span>Key</span>
          <select value={keyValue} onChange={(event) => onKey(event.target.value)} disabled={keyFromSheet}>
            {MAJOR_KEYS.map((key) => (
              <option key={key} value={key}>
                {key} major
              </option>
            ))}
          </select>
        </label>
        <label className="select-field">
          <span>Octave</span>
          <select value={String(octave)} onChange={(event) => onOctave(Number(event.target.value))}>
            <option value="-1">-1 lower</option>
            <option value="0">Normal</option>
            <option value="1">+1 higher</option>
          </select>
        </label>
        <label className="select-field">
          <span>Main sound</span>
          <select value={sound} onChange={(event) => onSound(event.target.value)}>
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
          <span>Sustain</span>
          <select value={sustain} onChange={(event) => onSustain(event.target.value)}>
            {SUSTAIN_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {keyFromSheet && <p className="settings-note">The key is set by the sheet.</p>}

      {parts.length > 0 && (
        <details className="parts-panel">
          <summary>
            <span>Parts</span>
            <span className="parts-summary">
              {activeParts.length === parts.length ? 'All on' : `${activeParts.length} of ${parts.length} on`}
            </span>
          </summary>
          <div className="parts-body">
            <div className="parts-head">
              <span>Voices</span>
              <div className="voice-links">
                <button type="button" className="link" onClick={onAllParts}>
                  All
                </button>
                <button type="button" className="link" onClick={onClearParts}>
                  None
                </button>
              </div>
            </div>
            <div className="voice-chips">
              {parts.map((part) => {
                const on = activeParts.includes(part)
                const voiceOctave = voiceOctaveOf ? voiceOctaveOf(part) : 0
                return (
                  <div className={`voice${on ? '' : ' muted'}`} key={part}>
                    <button
                      type="button"
                      className={`voice-chip${on ? ' on' : ''}`}
                      aria-pressed={on}
                      onClick={() => onTogglePart(part)}
                      onDoubleClick={() => onSoloPart(part)}
                      title={`${on ? 'Mute' : 'Play'} ${part} (double-click to solo)`}
                    >
                      {part}
                    </button>
                    <div className="voice-oct" role="group" aria-label={`${part} octave`}>
                      <button
                        type="button"
                        onClick={() => onVoiceOctave(part, -1)}
                        disabled={voiceOctave <= VOICE_OCTAVE_MIN}
                        aria-label={`${part} octave down`}
                      >
                        &minus;
                      </button>
                      <span className="voice-oct-value">{octaveLabel(voiceOctave)}</span>
                      <button
                        type="button"
                        onClick={() => onVoiceOctave(part, 1)}
                        disabled={voiceOctave >= VOICE_OCTAVE_MAX}
                        aria-label={`${part} octave up`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            {activeParts.length === 0 && (
              <p className="hint">No voices selected. Nothing will play.</p>
            )}
          </div>
        </details>
      )}
    </section>
  )
}
