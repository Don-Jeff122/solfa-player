export const BLACK_KEY_WIDTH_RATIO = 0.62

export function isWhiteKey(midi) {
  return ![1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12)
}

/**
 * Horizontal offset for a black key, as a percentage of the keyboard width.
 * `afterWhite` is the number of white keys to the left of the black key, so the
 * key is centred on the boundary after that white key.
 */
export function blackKeyLeft(afterWhite, whiteCount, blackWidthRatio = BLACK_KEY_WIDTH_RATIO) {
  const whitePct = 100 / whiteCount
  return afterWhite * whitePct - (whitePct * blackWidthRatio) / 2
}

export const RANGE_MIN = 24
const RANGE_MAX = 108
const MAX_WHITE_KEYS = 26
export const DEFAULT_RANGE = [48, 83]

const pc = (m) => ((m % 12) + 12) % 12
const snapToC = (m) => m - pc(m)
const snapToB = (m) => m + 11 - pc(m)

/**
 * Chooses a visible keyboard span that covers every sounding note.
 * The span always lands on whole octaves (C to B), the way a real piano
 * groups its keys. Never hides notes: extremely wide ranges are returned
 * in full and the caller is expected to make the keyboard scrollable.
 */
export function fitRange(midiNotes) {
  const sounding = midiNotes.filter((m) => m != null)
  if (!sounding.length) return [...DEFAULT_RANGE]

  let lo = snapToC(Math.max(RANGE_MIN, Math.min(...sounding) - 2))
  let hi = Math.min(snapToB(Math.min(RANGE_MAX, Math.max(...sounding) + 2)), RANGE_MAX)

  let whiteCount = 0
  for (let m = lo; m <= hi; m++) if (isWhiteKey(m)) whiteCount++

  // Trim empty padding on the ends when the music is narrow.
  while (whiteCount > MAX_WHITE_KEYS) {
    const gapLow = sounding.filter((m) => m > lo && m < lo + 12).length
    const gapHigh = sounding.filter((m) => m < hi && m > hi - 12).length
    if (gapLow === 0 && lo < sounding[0] - 1) {
      lo += 12
      while (!isWhiteKey(lo)) lo++
      whiteCount--
      continue
    }
    if (gapHigh === 0 && hi > sounding[sounding.length - 1] + 1) {
      hi -= 12
      while (!isWhiteKey(hi)) hi--
      whiteCount--
      continue
    }
    break
  }

  return [lo, hi]
}

export function keyLayoutFor(midiNotes) {
  const [start, end] = fitRange(midiNotes)
  const whiteKeys = []
  const blackKeys = []
  for (let m = start; m <= end; m++) {
    const semitone = ((m % 12) + 12) % 12
    if (semitone === 1 || semitone === 3 || semitone === 6 || semitone === 8 || semitone === 10) {
      blackKeys.push({ midi: m, afterWhite: whiteKeys.length })
    } else {
      whiteKeys.push(m)
    }
  }
  return { whiteKeys, blackKeys, start, end }
}
