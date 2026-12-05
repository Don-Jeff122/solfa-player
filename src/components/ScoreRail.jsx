import { Fragment, useEffect, useRef } from 'react'

import { expandBars } from '../lib/repeats.js'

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

function slurRunsOfItems(items) {
  const runs = []
  let current = null
  items.forEach((item) => {
    if (item.note.slur == null) {
      runs.push({ slur: null, items: [item] })
      current = null
      return
    }
    if (current && current.slur === item.note.slur) {
      current.items.push(item)
    } else {
      current = { slur: item.note.slur, items: [item] }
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

// Splits a rendered part into its bars, in performance order (repeats expanded),
// so each bar can occupy a shared column across every voice.
function barSegments(sequence, bars) {
  const notes = sequence.notes || []
  if (!notes.length) return []

  const ordered = bars.length && bars.every((bar) => Array.isArray(bar?.notes))
  const order = ordered ? expandBars({ bars }).order : []
  if (order.length) {
    const segments = []
    let cursor = 0
    for (const barIdx of order) {
      const count = bars[barIdx]?.notes?.length ?? 0
      const items = []
      for (let k = 0; k < count && cursor < notes.length; k++, cursor++) {
        items.push({ note: notes[cursor], i: cursor })
      }
      segments.push({ barIdx, items })
    }
    if (cursor === notes.length) return segments
  }

  // Defensive fallback: group consecutive notes that share a written bar.
  const segments = []
  let current = null
  notes.forEach((note, i) => {
    if (!current || note.bar !== current.barIdx) {
      current = { barIdx: note.bar, items: [] }
      segments.push(current)
    }
    current.items.push({ note, i })
  })
  return segments
}

function SegmentChips({ items, seqIndex, isPlaying, noteIndexes, onSeekNote, registerChip }) {
  return slurRunsOfItems(items).map((run, runIndex) => {
    const chips = run.items.map(({ note, i }) => (
      <SolfaChip
        key={i}
        note={note}
        current={isPlaying && i === noteIndexes[seqIndex]}
        onClick={() => onSeekNote?.(seqIndex, i)}
        innerRef={(element) => registerChip(seqIndex, i, element)}
      />
    ))
    if (run.slur == null) {
      return <Fragment key={`run-${runIndex}`}>{chips}</Fragment>
    }
    return (
      <span className="chip-slur" key={`slur-${runIndex}`}>
        {chips}
      </span>
    )
  })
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

  const registerChip = (seqIndex, i, element) => {
    const key = `${seqIndex}:${i}`
    if (element) chipRefs.current.set(key, element)
    else chipRefs.current.delete(key)
  }

  if (!sequences.length) {
    return (
      <div className="score-empty">
        <span>No notes yet</span>
        <small>Type solfa in the editor to see the score here.</small>
      </div>
    )
  }

  const multiPart = sequences.length > 1
  const partSegments = multiPart
    ? sequences.map((sequence) => barSegments(sequence, barsByPart.get(sequence.name) || []))
    : []
  const columnCount = multiPart ? Math.max(0, ...partSegments.map((segs) => segs.length)) : 0

  return (
    <section className="score-rail" aria-label="Playback score">
      <div className="score-rail-scroll" ref={scrollRef}>
        {multiPart ? (
          <div
            className="score-grid"
            style={{
              gridTemplateColumns: `74px repeat(${Math.max(1, columnCount)}, max-content) max-content`,
            }}
          >
            {sequences.map((sequence, seqIndex) => {
              const segments = partSegments[seqIndex]
              const bars = barsByPart.get(sequence.name) || []
              const last = segments[segments.length - 1]
              const end = last ? barGlyph(bars[last.barIdx], null) : '|'
              const endPlain = end === '|'
              return (
                <Fragment key={sequence.name}>
                  <span className="score-lane-label">{sequence.name}</span>
                  {Array.from({ length: Math.max(1, columnCount) }, (_, column) => {
                    const segment = segments[column]
                    const boundary =
                      column > 0 && segments[column - 1]
                        ? barGlyph(
                            bars[segments[column - 1].barIdx],
                            segment ? bars[segment.barIdx] : null
                          )
                        : null
                    const plain = boundary === '|'
                    const special = boundary && !plain
                    return (
                      <div
                        className={`score-bar-cell${plain ? ' has-bar' : ''}${segment ? '' : ' placeholder'}`}
                        key={`${sequence.name}:col-${column}`}
                      >
                        {special && <span className="chip bar">{boundary}</span>}
                        {segment && (
                          <SegmentChips
                            items={segment.items}
                            seqIndex={seqIndex}
                            isPlaying={isPlaying}
                            noteIndexes={noteIndexes}
                            onSeekNote={onSeekNote}
                            registerChip={registerChip}
                          />
                        )}
                      </div>
                    )
                  })}
                  <div
                    className={`score-bar-cell end-bar${endPlain ? ' has-bar' : ''}`}
                    key={`${sequence.name}:end`}
                  >
                    {!endPlain && <span className="chip bar">{end}</span>}
                  </div>
                </Fragment>
              )
            })}
          </div>
        ) : (
          sequences.map((sequence, seqIndex) => {
            const bars = barsByPart.get(sequence.name) || []
            return (
              <div className="score-lane" key={sequence.name}>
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
                            innerRef={(element) => registerChip(seqIndex, i, element)}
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
          })
        )}
      </div>
      {activeParts.length === 0 && (
        <p className="score-alert">No voices selected. Choose a part or All to hear it.</p>
      )}
    </section>
  )
}
