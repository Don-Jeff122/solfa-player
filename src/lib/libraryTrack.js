import { buildSequences, sequenceBeats } from './notes.js'
import { parseSolfa } from './parseSolfa.js'
import { defaultPracticeSettings, normalizePracticeSettings } from './practiceSettings.js'
import { buildTimeline } from './timeline.js'

/**
 * Turn a saved sheet into everything the library player needs: the parsed
 * result, playable sequences for the settings stored with that sheet, and a
 * timeline for seeking. Nothing here reads the editor's current workspace, so
 * a saved sheet sounds the way it was saved.
 *
 * Returns `{ error }` when the sheet cannot be played.
 */
export function sheetToTrack(sheet) {
  if (!sheet || typeof sheet.text !== 'string' || !sheet.text.trim()) {
    return { error: 'This sheet has no notes to play.' }
  }

  const parsed = parseSolfa(sheet.text)
  if (!parsed.ok) {
    return { error: parsed.error?.message || 'This saved sheet could not be read.' }
  }

  const { key: sheetKey, meter, parts } = parsed.result
  const partNames = parts.map((part) => part.name)
  if (!partNames.length) return { error: 'This sheet has no parts to play.' }

  const settings = normalizePracticeSettings(sheet.settings || defaultPracticeSettings())
  let activeParts = settings.partSel
    ? settings.partSel.filter((name) => partNames.includes(name))
    : partNames
  // A saved selection can outlive the parts it named. Play everything rather
  // than opening a silent track.
  if (!activeParts.length) activeParts = partNames

  const key = sheetKey ?? settings.uiKey
  const sequences = buildSequences(
    parsed.result,
    key,
    settings.octave,
    activeParts,
    settings.voiceOctaves
  )
  const totalBeats = sequences.reduce(
    (longest, sequence) => Math.max(longest, sequenceBeats(sequence)),
    0
  )
  if (!sequences.length || totalBeats <= 0) {
    return { error: 'This sheet has no notes to play.' }
  }

  const barsByPart = new Map()
  for (const part of parts) barsByPart.set(part.name, part.bars)

  return {
    sheetId: sheet.id,
    title: sheet.name || 'Untitled sheet',
    key,
    meter,
    meterLabel: meter ? `${meter.num}/${meter.den}` : '',
    settings,
    activeParts,
    partNames,
    barsByPart,
    sequences,
    totalBeats,
    timeline: buildTimeline(sequences, settings.tempo),
  }
}
