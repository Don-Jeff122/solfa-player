import { normalizePracticeSettings, practiceSettingsFromState } from './practiceSettings.js'

const STORAGE_KEY = 'solfa-piano.draft.v1'
const DRAFT_VERSION = 2

function defaultStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** The last draft, or null when there is nothing useful to restore. */
export function loadDraft(store = defaultStorage()) {
  if (!store) return null
  let raw
  try {
    raw = store.getItem(STORAGE_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null

  const text = typeof parsed.text === 'string' ? parsed.text : ''
  const activeSheetId =
    typeof parsed.activeSheetId === 'string' && parsed.activeSheetId
      ? parsed.activeSheetId
      : null
  if (!text.trim() && !activeSheetId) return null

  return {
    text,
    sheetName: typeof parsed.sheetName === 'string' ? parsed.sheetName : '',
    ...normalizePracticeSettings(parsed.settings ?? parsed),
    activeSheetId,
    savedAt: Number.isFinite(parsed.savedAt) ? parsed.savedAt : 0,
  }
}

/** Save the current work space. Returns false when storage is unavailable. */
export function saveDraft(draft, store = defaultStorage()) {
  if (!store || !draft || typeof draft !== 'object') return false
  const settings = practiceSettingsFromState(draft)
  const payload = {
    version: DRAFT_VERSION,
    text: typeof draft.text === 'string' ? draft.text : '',
    sheetName: typeof draft.sheetName === 'string' ? draft.sheetName : '',
    ...settings,
    settings,
    activeSheetId:
      typeof draft.activeSheetId === 'string' && draft.activeSheetId
        ? draft.activeSheetId
        : null,
    savedAt: Date.now(),
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}

/** Clear the remembered draft, for example when starting over. */
export function clearDraft(store = defaultStorage()) {
  if (!store) return
  try {
    store.removeItem(STORAGE_KEY)
  } catch {
    /* storage is blocked */
  }
}

export const DRAFT_STORAGE_KEY = STORAGE_KEY
