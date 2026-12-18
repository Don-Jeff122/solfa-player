import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { midiName, solfaForMidi } from '../lib/notes.js'
import { BLACK_KEY_WIDTH_RATIO, blackKeyLeft, keyLayoutFor } from '../lib/range.js'
import Icon from './Icon.jsx'

export default function Piano({
  activeMidi,
  tonicMidi = 60,
  onPlayNote,
  onNoteDown,
  onNoteUp,
  midiNotes = [],
  keyboardPlay = false,
  keyboardHints = null,
  onToggleKeyboard,
  pedalActive = false,
  splitOn = false,
  splitMidi = 60,
}) {
  const pressedRef = useRef(new Map())
  const [pressed, setPressed] = useState(() => new Set())
  const downRef = useRef(onNoteDown)
  const upRef = useRef(onNoteUp)
  const tapRef = useRef(onPlayNote)
  useEffect(() => {
    downRef.current = onNoteDown
    upRef.current = onNoteUp
    tapRef.current = onPlayNote
  }, [onNoteDown, onNoteUp, onPlayNote])

  const { whiteKeys, blackKeys, start, end } = useMemo(() => keyLayoutFor(midiNotes), [midiNotes])

  const active = useMemo(() => {
    const notes = new Set(activeMidi || [])
    for (const midi of pressed) notes.add(midi)
    return notes
  }, [activeMidi, pressed])
  const whitePct = 100 / whiteKeys.length
  const blackPct = whitePct * BLACK_KEY_WIDTH_RATIO
  const splitIndex = splitOn ? whiteKeys.indexOf(splitMidi) : -1
  const splitLeft = splitIndex >= 0 ? splitIndex * whitePct : null

  const label = (midi) => ({
    solfa: solfaForMidi(midi, tonicMidi),
    name: midiName(midi),
  })

  const releasePointer = useCallback((pointerId) => {
    const midi = pressedRef.current.get(pointerId)
    if (midi == null) return
    pressedRef.current.delete(pointerId)
    setPressed(new Set(pressedRef.current.values()))
    if (upRef.current) upRef.current(midi, pointerId)
  }, [])

  const releaseAll = useCallback(() => {
    for (const pointerId of [...pressedRef.current.keys()]) releasePointer(pointerId)
  }, [releasePointer])

  useEffect(() => {
    const onBlur = () => releaseAll()
    const onVisibility = () => { if (document.hidden) releaseAll() }
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      releaseAll()
    }
  }, [releaseAll])

  const pressKey = (event, midi) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const pointerId = event.pointerId
    if (pressedRef.current.has(pointerId)) releasePointer(pointerId)
    pressedRef.current.set(pointerId, midi)
    setPressed(new Set(pressedRef.current.values()))
    if (downRef.current) downRef.current(midi, pointerId)
    else if (tapRef.current) tapRef.current(midi)
  }

  const releaseKey = (event) => {
    releasePointer(event.pointerId)
  }

  const hintFor = (midi) => (keyboardPlay && keyboardHints ? keyboardHints.get(midi) : null)

  return (
    <div className="piano-case" aria-label="Piano keyboard">
      <div className="piano-nameplate">
        <span className="piano-range">
          {midiName(start)}-{midiName(end)}
        </span>
        <div className="piano-nameplate-actions">
          <span
            className={`piano-pedal${pedalActive ? ' on' : ''}`}
            role="status"
            aria-label={pedalActive ? 'Sustain pedal down' : 'Sustain pedal up'}
            title="Hold Shift to sustain"
          >
            Pedal
          </span>
          {onToggleKeyboard && (
            <button
              type="button"
              className={`piano-kbd-toggle ${keyboardPlay ? 'on' : ''}`}
              onClick={onToggleKeyboard}
              aria-pressed={keyboardPlay}
              title={keyboardPlay ? 'Typing plays the piano (click to turn off)' : 'Type to play with your laptop keyboard'}
            >
              <Icon name="keyboard" />
              <span>Type to play</span>
            </button>
          )}
        </div>
      </div>
      <div className="piano-scroll">
        <div
          className="piano"
          style={{
            height: 'var(--piano-height, 190px)',
            minWidth: whiteKeys.length * 26,
          }}
        >
          {whiteKeys.map((midi) => {
            const { solfa, name } = label(midi)
            const hint = hintFor(midi)
            return (
              <button
                key={midi}
                type="button"
                className={`key white${active.has(midi) ? ' active' : ''}`}
                style={{ width: `${whitePct}%` }}
                onPointerDown={(e) => pressKey(e, midi)}
                onPointerUp={releaseKey}
                onPointerCancel={releaseKey}
                onLostPointerCapture={releaseKey}
                onPointerLeave={releaseKey}
                aria-label={`${name}${solfa ? ` (${solfa})` : ''}${hint ? `, key ${hint}` : ''}`}
              >
                {hint && <span className="key-kbd">{hint}</span>}
                <span className="key-solfa">{solfa}</span>
                <span className="key-pc">{name}</span>
              </button>
            )
          })}
          {blackKeys.map(({ midi, afterWhite }) => {
            const { solfa, name } = label(midi)
            const left = blackKeyLeft(afterWhite, whiteKeys.length)
            const hint = hintFor(midi)
            return (
              <button
                key={midi}
                type="button"
                className={`key black${active.has(midi) ? ' active' : ''}`}
                style={{ left: `${left}%`, width: `${blackPct}%` }}
                onPointerDown={(e) => pressKey(e, midi)}
                onPointerUp={releaseKey}
                onPointerCancel={releaseKey}
                onLostPointerCapture={releaseKey}
                onPointerLeave={releaseKey}
                aria-label={`${name}${solfa ? ` (${solfa})` : ''}${hint ? `, key ${hint}` : ''}`}
              >
                {hint && <span className="key-kbd">{hint}</span>}
                <span className="key-pc">{name}</span>
              </button>
            )
          })}
          {splitLeft != null && (
            <span
              className="piano-split"
              style={{ left: `${splitLeft}%` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
    </div>
  )
}
