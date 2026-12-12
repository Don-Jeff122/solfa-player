const WHITE_ROWS = [
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU'],
]

const BLACK_ROWS = [
  [['KeyS', 0], ['KeyD', 1], ['KeyG', 3], ['KeyH', 4], ['KeyJ', 5]],
  [['Digit2', 0], ['Digit3', 1], ['Digit5', 3], ['Digit6', 4], ['Digit7', 5]],
]

export function typingKeyLabel(code) {
  if (!code) return ''
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  if (code === 'BracketLeft') return '['
  if (code === 'BracketRight') return ']'
  return code
}

export function maxTypingOffset(whiteCount) {
  return Math.max(0, Math.floor((whiteCount - 7) / 7) * 7)
}

export function clampTypingOffset(offset, whiteCount) {
  const max = maxTypingOffset(whiteCount)
  const value = Math.max(0, Math.round(Number(offset) || 0))
  return Math.min(value - (value % 7), max)
}

export function buildTypingMap(whiteKeys, offset = 0) {
  const base = clampTypingOffset(offset, whiteKeys.length)
  const map = {}
  WHITE_ROWS.forEach((row, rowIndex) => {
    row.forEach((code, index) => {
      const midi = whiteKeys[base + rowIndex * 7 + index]
      if (midi != null) map[code] = midi
    })
  })
  BLACK_ROWS.forEach((row, rowIndex) => {
    row.forEach(([code, index]) => {
      const leftIndex = base + rowIndex * 7 + index
      const left = whiteKeys[leftIndex]
      const right = whiteKeys[leftIndex + 1]
      if (left != null && right === left + 2) map[code] = left + 1
    })
  })
  return map
}

export function typingHints(map) {
  const hints = new Map()
  for (const [code, midi] of Object.entries(map || {})) {
    hints.set(midi, typingKeyLabel(code))
  }
  return hints
}
