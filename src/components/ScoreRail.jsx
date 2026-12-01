import { useEffect, useRef } from 'react'

function SolfaChip({ note, current, onClick, innerRef }) {
  const cls = `chip${current ? ' current' : ''}${onClick ? ' interactive' : ''}`
  const label = note.solfa == null ? (note.token === '0' ? 'Rest' : note.token) : null
  if (note.solfa == null) {
    return (
      <button
        type="button"
        className={`${cls} rest`}
        ref={innerRef}
        onClick={onClick}
        aria-current={current ? 'true' : undefined}
        title="Play from this rest"
      >
        {label || 'rest'}
        {note.beats > 1 && <span className="beats">{'-'.repeat(note.beats - 1)}</span>}
      </button>
    )
  }
  let name = note.solfa.charAt(0).toUpperCase() + note.solfa.slice(1)
  if (name === 'Sol') name = 'So'
  const marks = "'".repeat(note.up) + ','.repeat(note.down)
  return (
    <button
      type="button"
      className={cls}
      ref={innerRef}
      onClick={onClick}
      aria-current={current ? 'true' : undefined}
      title="Play from this note"
    >
      {name}
      {marks}
      {note.beats > 1 && <span className="beats">{'-'.repeat(note.beats - 1)}</span>}
    </button>
  )
}

function slurRuns(notes) {
  const runs = []
  let current = null
  notes.forEach((note, i) => {
    if (note.slur == null) {
      runs.push({ slur: null, items: [{ note, i }] })
      current = null
      return
    }
    if (current && current.slur === note.slur) {
      current.items.push({ note, i })
    } else {
      current = { slur: note.slur, items: [{ note, i }] }
      runs.push(current)
    }
  })
  return runs
}

function barGlyph(prev, next) {
  if (prev?.closeRepeat && next?.openRepeat) return '\u2016:'
  let glyph = prev?.closeRepeat ? ':\u2016' : ''
  glyph += next?.openRepeat ? '\u2016:' : ''
  if (!glyph) glyph = prev?.double || next?.double ? '\u2016' : '|'
  return glyph
}

export default function ScoreRail({
  sequences = [],
  barsByPart = new Map(),
  activeParts = [],
  noteIndexes = [],
  isPlaying = false,
  autoFollow = true,
  onSeekNote,
}) {
  const scrollRef = useRef(null)
  const chipRefs = useRef(new Map())

  useEffect(() => {
    if (!autoFollow || !isPlaying) return
    const seqIndex = noteIndexes.findIndex((index) => index >= 0)
    if (seqIndex < 0) return
    const chip = chipRefs.current.get(`${seqIndex}:${noteIndexes[seqIndex]}`)
    const rail = scrollRef.current
    if (!chip || !rail) return
    const chipRect = chip.getBoundingClientRect()
    const railRect = rail.getBoundingClientRect()
    const padding = 32
    if (chipRect.left >= railRect.left + padding && chipRect.right <= railRect.right - padding) {
      return
    }
    const delta = chipRect.left - railRect.left - railRect.width / 2 + chipRect.width / 2
    rail.scrollBy?.({ left: delta, behavior: 'smooth' })
  }, [autoFollow, isPlaying, noteIndexes])

  if (!sequences.length) {
    return (
      <div className="score-empty">
        <span>No notes yet</span>
        <small>Type solfa in the editor to see the score here.</small>
      </div>
    )
  }

  return (
    <section className="score-rail" aria-label="Playback score">
      <div className="score-rail-scroll" ref={scrollRef}>
        {sequences.map((sequence, seqIndex) => {
          const bars = barsByPart.get(sequence.name) || []
          const showLabel = sequences.length > 1
          return (
            <div className="score-lane" key={sequence.name}>
              {showLabel && <span className="score-lane-label">{sequence.name}</span>}
              <div className="score-lane-notes">
                {slurRuns(sequence.notes).map((run, runIndex) => {
                  const chips = run.items.map(({ note, i }) => {
                    const prev = i > 0 ? bars[sequence.notes[i - 1].bar] : null
                    const next = bars[note.bar]
                    const boundary =
                      i > 0 && note.bar !== sequence.notes[i - 1].bar
                        ? barGlyph(prev, next)
                        : null
                    return (
                      <span className="chip-node" key={i}>
                        {boundary && <span className="chip bar">{boundary}</span>}
                        <SolfaChip
                          note={note}
                          current={isPlaying && i === noteIndexes[seqIndex]}
                          onClick={() => onSeekNote?.(seqIndex, i)}
                          innerRef={(element) => {
                            const key = `${seqIndex}:${i}`
                            if (element) chipRefs.current.set(key, element)
                            else chipRefs.current.delete(key)
                          }}
                        />
                      </span>
                    )
                  })
                  if (run.slur == null) return chips
                  return (
                    <span className="chip-slur" key={`slur-${runIndex}`}>
                      {chips}
                    </span>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {activeParts.length === 0 && (
        <p className="score-alert">No voices selected. Choose a part or All to hear it.</p>
      )}
    </section>
  )
}
