const KEY = 'solfa-piano.keyboard-play.v1'

function storage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function defaultEnabled() {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches
  } catch {
    return false
  }
}

export function loadKeyboardPlay() {
  const s = storage()
  if (!s) return defaultEnabled()
  try {
    const value = s.getItem(KEY)
    if (value == null) return defaultEnabled()
    return value === '1'
  } catch {
    return defaultEnabled()
  }
}

export function saveKeyboardPlay(on) {
  const s = storage()
  if (!s) return
  try {
    s.setItem(KEY, on ? '1' : '0')
  } catch {
    /* ignore */
  }
}
