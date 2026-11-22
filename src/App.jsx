import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Controls from './components/Controls.jsx'
import MobileTransport from './components/MobileTransport.jsx'
import OmrConverter from './components/OmrConverter.jsx'
import Piano from './components/Piano.jsx'
import SaveSheet from './components/SaveSheet.jsx'
import SavedSheets from './components/SavedSheets.jsx'
import SheetScanner from './components/SheetScanner.jsx'
import { isOmrConfigured } from './lib/omr/omrService.js'
import { isGeminiConfigured } from './lib/scan/geminiService.js'
import { Synth } from './audio/Synth.js'
import {
  DEFAULT_SUSTAIN_ID,
  DEFAULT_VOICE_ID,
  getVoice,
  sustainSeconds,
} from './audio/voices.js'
import { audioBufferToWavBlob } from './audio/wav.js'
import { parseSolfa } from './lib/parseSolfa.js'
import {
  buildSequences,
  clampVoiceOctave,
  partOctave,
  sequenceBeats,
  tonicMidiForKey,
} from './lib/notes.js'
import {
  deleteSheet,
  describeSheet,
  duplicateSheet,
  exportLibrary,
  importLibrary,
  loadSheets,
  MAX_SHEETS,
  renameSheet,
  restoreSheet,
  saveSheet,
  uniqueSheetName,
} from './lib/sheetStore.js'
import { clearDraft, loadDraft, saveDraft } from './lib/draftStore.js'
import {
  normalizePracticeSettings,
  practiceSettingsFromState,
} from './lib/practiceSettings.js'
import { buildTimeline, timelineAt } from './lib/timeline.js'
import {
  applyPwaUpdate,
  installPwaUpdateHandlers,
  registerPwaUpdates,
} from './lib/pwaUpdate.js'

const nextFrame =
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : (fn) => setTimeout(fn, 16)
const cancelFrame =
  typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout
const debugAudio =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

/**
 * Safari uses this to treat the page as media playback rather than a short
 * sound effect, which is what lets audio continue past the lock screen.
 */
function setAudioSessionType(type) {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = type
    }
  } catch {
    /* not supported */
  }
}

function mediaArtwork() {
  if (typeof document === 'undefined') return []
  try {
    return [
      {
        src: new URL('icons/pwa-192x192.png', document.baseURI).href,
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: new URL('icons/pwa-512x512.png', document.baseURI).href,
        sizes: '512x512',
        type: 'image/png',
      },
    ]
  } catch {
    return []
  }
}

const DEFAULT_TEXT = `Key: C
Do Do So So Re Re Do- Mi Mi Fa Fa So So Mi-
La La So So Fa Fa Re- Do Do So So Re Re Do-`

function wavFilename(key, parts, allSelected, voice) {
  const slug = allSelected
    ? 'all'
    : parts.length
      ? parts.map((name) => name.toLowerCase().replace(/\s+/g, '-')).join('-')
      : 'none'
  return `solfa-${key}-major-${slug}-${voice}.wav`
}

function saveDropMessage(saved, result, prefix) {
  if (!result?.dropped) return `${prefix} “${saved.name}”.`
  const oldest = result.evicted?.[result.evicted.length - 1]?.name
  return `${prefix} “${saved.name}”. Library is full: removed “${oldest || 'the oldest sheet'}”. Export or delete a sheet to keep more.`
}

function SolfaChip({ note, current, onClick, innerRef }) {
  const cls = `chip${current ? ' current' : ''}${onClick ? ' interactive' : ''}`
  const props = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onClick()
          }
        },
        title: 'Play from this note',
      }
    : {}
  if (note.solfa == null) {
    return (
      <span className={`${cls} rest`} ref={innerRef} {...props}>
        {note.token === '0' ? '0' : 'rest'}
        {note.beats > 1 && <span className="beats">{'-'.repeat(note.beats - 1)}</span>}
      </span>
    )
  }
  let name = note.solfa.charAt(0).toUpperCase() + note.solfa.slice(1)
  if (name === 'Sol') name = 'So'
  const marks = "'".repeat(note.up) + ','.repeat(note.down)
  return (
    <span className={cls} ref={innerRef} {...props}>
      {name}
      {marks}
      {note.beats > 1 && <span className="beats">{'-'.repeat(note.beats - 1)}</span>}
    </span>
  )
}

/**
 * Consecutive notes that share a slur id form one underlined run; every other
 * note is a run of its own.
 */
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

export default function App() {
  const geminiEnabled = isGeminiConfigured()
  const omrEnabled = isOmrConfigured()
  const [initialDraft] = useState(() => loadDraft())
  const [text, setText] = useState(() => initialDraft?.text ?? DEFAULT_TEXT)
  const [uiKey, setUiKey] = useState(() => initialDraft?.uiKey ?? 'C')
  const [partSel, setPartSel] = useState(() => initialDraft?.partSel ?? null)
  const [tempo, setTempo] = useState(() => initialDraft?.tempo ?? 90)
  const [octave, setOctave] = useState(() => initialDraft?.octave ?? 0)
  const [showScanner, setShowScanner] = useState(false)
  const [showOmr, setShowOmr] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [activeMidi, setActiveMidi] = useState(() => new Set())
  const [noteIndexes, setNoteIndexes] = useState([])
  const [rendering, setRendering] = useState(false)
  const [wavUrl, setWavUrl] = useState(null)
  const [wavName, setWavName] = useState('solfa.wav')
  const [error, setError] = useState(null)
  const [audioStats, setAudioStats] = useState(null)
  const [audioError, setAudioError] = useState(null)
  const [sheets, setSheets] = useState(() => loadSheets())
  const [activeSheet, setActiveSheet] = useState(() => {
    const id = initialDraft?.activeSheetId
    if (!id) return null
    const sheet = sheets.find((entry) => entry.id === id)
    return sheet
      ? { id: sheet.id, name: sheet.name, text: sheet.text, savedAt: sheet.savedAt }
      : null
  })
  const [sheetName, setSheetName] = useState(
    () => initialDraft?.sheetName || activeSheet?.name || ''
  )
  const [savedMsg, setSavedMsg] = useState(() => {
    if (!initialDraft) return null
    if (activeSheet) {
      return initialDraft.text === activeSheet.text
        ? `Reopened “${activeSheet.name}”.`
        : 'Restored your last draft.'
    }
    return initialDraft.text !== DEFAULT_TEXT ? 'Restored your last draft.' : null
  })
  const [pendingSave, setPendingSave] = useState(null)
  const [undoDelete, setUndoDelete] = useState(null)
  const [voiceOctaves, setVoiceOctaves] = useState(() => initialDraft?.voiceOctaves ?? {})
  const [sound, setSound] = useState(() => initialDraft?.sound || DEFAULT_VOICE_ID)
  const [sustain, setSustain] = useState(() => initialDraft?.sustain || DEFAULT_SUSTAIN_ID)
  const [repeat, setRepeat] = useState(() => initialDraft?.repeat ?? false)
  const [metronome, setMetronome] = useState(() => initialDraft?.metronome ?? false)
  const [bgStatus, setBgStatus] = useState('stale')
  const [bgDuration, setBgDuration] = useState(0)
  const [position, setPosition] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [liveFallback, setLiveFallback] = useState(false)
  const [textFocused, setTextFocused] = useState(false)
  const [mobileDockVisible, setMobileDockVisible] = useState(false)
  const [countIn, setCountIn] = useState(() => initialDraft?.countIn ?? false)
  const [autoFollow, setAutoFollow] = useState(() => initialDraft?.autoFollow ?? true)
  const [countInRemaining, setCountInRemaining] = useState(0)
  const [loopRange, setLoopRange] = useState(null)
  const [pendingReplace, setPendingReplace] = useState(null)
  const [updateReady, setUpdateReady] = useState(false)
  const [storageInfo, setStorageInfo] = useState(null)
  const ring = sustainSeconds(sustain)

  const [synth] = useState(() => new Synth())
  const handleRef = useRef(null)
  const textareaRef = useRef(null)
  const tapTimerRef = useRef(null)
  const wavUrlRef = useRef(null)
  const activeMidiRef = useRef(new Set())
  const noteIndexesRef = useRef([])
  const uiFrameRef = useRef(0)
  const audioRef = useRef(null)
  // The prepared track and the job that produced it. A render is only adopted
  // if its job is still the newest one and its settings still match.
  const bgCacheRef = useRef(null)
  const bgJobRef = useRef({ id: 0, key: null })
  const bgRetiredRef = useRef([])
  const suppressPauseRef = useRef(false)
  const pendingPlayRef = useRef(false)
  const backgroundKeyRef = useRef('')
  const backgroundPlaybackKeyRef = useRef(null)
  const mediaActionsRef = useRef({})
  const draftRef = useRef(null)
  const mobileDockAnchorRef = useRef(null)
  const chipRefsRef = useRef(new Map())
  const countInTimerRef = useRef(null)
  const shortcutActionsRef = useRef({})
  const busyRef = useRef(false)
  // Read from the synth's done callback, which is set up once per pass.
  const repeatRef = useRef(false)
  const startRef = useRef(null)
  busyRef.current = isPlaying || rendering
  draftRef.current = {
    text,
    sheetName,
    uiKey,
    tempo,
    octave,
    sound,
    sustain,
    repeat,
    metronome,
    countIn,
    autoFollow,
    voiceOctaves,
    partSel,
    activeSheetId: activeSheet?.id ?? null,
  }
  useEffect(() => {
    const timer = setTimeout(() => saveDraft(draftRef.current), 450)
    return () => clearTimeout(timer)
  }, [
    text,
    sheetName,
    uiKey,
    tempo,
    octave,
    sound,
    sustain,
    repeat,
    metronome,
    countIn,
    autoFollow,
    voiceOctaves,
    partSel,
    activeSheet,
  ])
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined
    }
    const flush = () => saveDraft(draftRef.current)
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
  useEffect(() => {
    const removeHandlers = installPwaUpdateHandlers({
      shouldDefer: () => busyRef.current,
      onUpdateReady: () => setUpdateReady(true),
    })
    const removeRegistration = registerPwaUpdates({
      onNeedRefresh: () => setUpdateReady(true),
    })
    return () => {
      removeHandlers()
      removeRegistration()
    }
  }, [])
  useEffect(() => {
    const storage = typeof navigator === 'undefined' ? null : navigator.storage
    if (!storage?.persist || !storage?.persisted || !storage?.estimate) return undefined
    let active = true
    const readEstimate = async () => {
      try {
        const estimate = await storage.estimate()
        if (active) {
          setStorageInfo({
            usage: estimate.usage || 0,
            quota: estimate.quota || 0,
            persisted: false,
          })
        }
      } catch {}
    }
    const requestPersistence = async () => {
      await readEstimate()
      try {
        const persisted = await storage.persisted()
        if (persisted) {
          if (active) setStorageInfo((previous) => ({ ...previous, persisted: true }))
          return
        }
        const granted = await storage.persist()
        if (active) setStorageInfo((previous) => ({ ...previous, persisted: granted }))
      } catch {}
    }
    void requestPersistence()
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    repeatRef.current = repeat
  }, [repeat])
  useEffect(() => {
    if (!undoDelete) return undefined
    const timer = setTimeout(() => setUndoDelete(null), 8000)
    return () => clearTimeout(timer)
  }, [undoDelete])

  const parsed = useMemo(() => parseSolfa(text), [text])
  const result = parsed.ok ? parsed.result : null
  const sheetKey = result ? result.key : null
  const meterLabel = result && result.meter ? `${result.meter.num}/${result.meter.den}` : null
  const countInBeats = result?.meter?.num > 0 ? result.meter.num : 4

  // Bar structure per voice, for the repeat/bar glyphs drawn in the preview.
  const partBars = useMemo(() => {
    const map = new Map()
    if (result) for (const p of result.parts) map.set(p.name, p.bars)
    return map
  }, [result])

  // The glyph shown where one bar hands over to the next.
  const barGlyph = (prev, next) => {
    if (prev?.closeRepeat && next?.openRepeat) return '\u2016:'
    let g = prev?.closeRepeat ? ':\u2016' : ''
    g += next?.openRepeat ? '\u2016:' : ''
    if (!g) g = prev?.double || next?.double ? '\u2016' : '|'
    return g
  }

  // Shown as the placeholder so a sheet can be saved without typing a name.
  const sheetHint = useMemo(() => describeSheet(parsed), [parsed])

  const trimmedName = sheetName.trim()
  const effectiveName = trimmedName || sheetHint
  const matchingSheet =
    sheets.find((sheet) => sheet.name.toLowerCase() === effectiveName.toLowerCase()) ?? null
  const activeId = activeSheet?.id ?? null
  const isSaved =
    !!activeSheet && text === activeSheet.text && effectiveName === activeSheet.name
  const nameChanged =
    !!activeSheet && effectiveName.toLowerCase() !== activeSheet.name.toLowerCase()
  const willReplace = !!matchingSheet && matchingSheet.id !== activeId
  const canSave = !!text.trim() && !isSaved
  const canSaveCopy = !!text.trim() && !isSaved && (!!activeSheet || !!pendingSave)
  const saveLabel = isSaved
    ? 'Saved'
    : willReplace
      ? 'Replace'
      : activeSheet && nameChanged
        ? 'Save as copy'
        : activeSheet
          ? 'Update'
          : 'Save'
  const saveStatus = (() => {
    if (pendingSave) return { tone: 'warn', label: 'Needs confirmation' }
    if (activeSheet) {
      return isSaved
        ? { tone: 'saved', label: 'Saved' }
        : { tone: 'unsaved', label: 'Unsaved changes' }
    }
    if (text === DEFAULT_TEXT) return { tone: 'muted', label: 'Example sheet' }
    if (text.trim()) return { tone: 'unsaved', label: 'Not saved' }
    return { tone: 'muted', label: 'Nothing to save' }
  })()

  const needsDiscardGuard = saveStatus.tone === 'unsaved' || !!pendingSave
  const requestReplace = useCallback(
    (apply) => {
      if (!needsDiscardGuard) {
        apply()
        return
      }
      setPendingReplace({ apply })
    },
    [needsDiscardGuard]
  )

  const partNames = useMemo(() => (result ? result.parts.map((p) => p.name) : []), [result])

  // Effective key: a key declared in the sheet always wins over the dropdown.
  const key = sheetKey ?? uiKey

  // Any combination of voices may play. `null` means "all of them".
  const activeParts = useMemo(() => {
    if (!partSel) return partNames
    return partSel.filter((n) => partNames.includes(n))
  }, [partSel, partNames])
  const allSelected = partNames.length > 0 && activeParts.length === partNames.length

  const togglePart = useCallback(
    (name) => {
      setPartSel((prev) => {
        const current = prev ?? partNames
        const next = current.includes(name)
          ? current.filter((n) => n !== name)
          : [...current, name]
        return next.length === partNames.length ? null : next
      })
    },
    [partNames]
  )

  const setAllParts = useCallback(() => setPartSel(null), [])
  const clearParts = useCallback(() => setPartSel([]), [])
  const soloPart = useCallback((name) => setPartSel([name]), [])

  // Each voice carries its own octave register, defaulting to the usual
  // choral placement. An entry here is the voice's total register, not a
  // delta, so the stepper always shows what actually sounds.
  const voiceOctaveOf = useCallback(
    (name) => (voiceOctaves[name] == null ? partOctave(name) : voiceOctaves[name]),
    [voiceOctaves]
  )
  const stepVoiceOctave = useCallback((name, delta) => {
    setVoiceOctaves((prev) => ({
      ...prev,
      [name]: clampVoiceOctave((prev[name] == null ? partOctave(name) : prev[name]) + delta),
    }))
  }, [])

  const sequences = useMemo(() => {
    if (!result) return null
    return buildSequences(result, key, octave, activeParts, voiceOctaves)
  }, [result, key, octave, activeParts, voiceOctaves])

  const pianoMidiNotes = useMemo(() => {
    if (!sequences) return []
    return sequences.flatMap((seq) => seq.notes.map((n) => n.midi))
  }, [sequences])

  const totalBeats = useMemo(
    () => (sequences ? Math.max(...sequences.map(sequenceBeats)) : 0),
    [sequences]
  )
  const totalNotes = useMemo(
    () => (sequences ? sequences.reduce((s, q) => s + q.notes.length, 0) : 0),
    [sequences]
  )
  const canPlay = !!sequences && totalBeats > 0

  useEffect(() => {
    const anchor = mobileDockAnchorRef.current
    if (!anchor || !canPlay) {
      setMobileDockVisible(false)
      return undefined
    }
    if (typeof IntersectionObserver === 'undefined') {
      setMobileDockVisible(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      ([entry]) => setMobileDockVisible(!entry.isIntersecting),
      { threshold: 0 }
    )
    observer.observe(anchor)
    return () => observer.disconnect()
  }, [canPlay])

  // Everything that changes the sound also invalidates a prepared track.
  const backgroundKey = useMemo(
    () =>
      JSON.stringify({
        text,
        key,
        octave,
        activeParts,
        voiceOctaves,
        tempo,
        sound,
        sustain,
        metronome,
      }),
    [text, key, octave, activeParts, voiceOctaves, tempo, sound, sustain, metronome]
  )
  const timeline = useMemo(
    () => (sequences ? buildTimeline(sequences, tempo) : []),
    [sequences, tempo]
  )
  backgroundKeyRef.current = backgroundKey

  const cancelUiFrame = useCallback(() => {
    if (uiFrameRef.current) {
      cancelFrame(uiFrameRef.current)
      uiFrameRef.current = 0
    }
  }, [])

  const resetUi = useCallback(() => {
    cancelUiFrame()
    activeMidiRef.current = new Set()
    noteIndexesRef.current = []
    setActiveMidi(new Set())
    setNoteIndexes([])
  }, [cancelUiFrame])

  const cancelCountIn = useCallback(() => {
    if (countInTimerRef.current) clearInterval(countInTimerRef.current)
    countInTimerRef.current = null
    setCountInRemaining(0)
  }, [])

  useEffect(() => {
    setLoopRange(null)
    cancelCountIn()
  }, [backgroundKey, cancelCountIn])

  const queueUi = useCallback(() => {
    if (uiFrameRef.current) return
    uiFrameRef.current = nextFrame(() => {
      uiFrameRef.current = 0
      setActiveMidi(new Set(activeMidiRef.current))
      setNoteIndexes(noteIndexesRef.current.slice())
      if (debugAudio && liveFallback && synth.lastBudget) {
        const b = synth.lastBudget
        setAudioStats({
          scheduled: b.scheduled,
          droppedLate: b.droppedLate,
          skipped: b.skipped,
          trimmed: b.trimmed,
          nodes: b.liveNodes,
        })
      }
    })
  }, [synth, liveFallback])

  const stopPlayback = useCallback(() => {
    cancelCountIn()
    pendingPlayRef.current = false
    backgroundPlaybackKeyRef.current = null
    if (handleRef.current) {
      handleRef.current.stop()
      handleRef.current = null
    }
    const audio = audioRef.current
    if (audio) {
      // Stop is not a pause: the state must go all the way back to the start.
      suppressPauseRef.current = true
      audio.pause()
      try {
        audio.currentTime = 0
      } catch {
        /* no source yet */
      }
    }
    setAudioSessionType('auto')
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      try {
        navigator.mediaSession.playbackState = 'none'
      } catch {
        /* unsupported */
      }
    }
    for (const url of bgRetiredRef.current) URL.revokeObjectURL(url)
    bgRetiredRef.current = []
    setIsPlaying(false)
    setIsPaused(false)
    setLiveFallback(false)
    setPosition(0)
    resetUi()
  }, [cancelCountIn, resetUi])

  const currentSettings = useMemo(
    () =>
      practiceSettingsFromState({
        uiKey,
        tempo,
        octave,
        sound,
        sustain,
        repeat,
        metronome,
        countIn,
        autoFollow,
        voiceOctaves,
        partSel,
      }),
    [
      uiKey,
      tempo,
      octave,
      sound,
      sustain,
      repeat,
      metronome,
      countIn,
      autoFollow,
      voiceOctaves,
      partSel,
    ]
  )

  const applyWorkspace = useCallback(
    ({ text: nextText, key: nextKey = null, name: nextName = '', settings = null, active = null, message = null }) => {
      cancelCountIn()
      if (isPlaying || isPaused) stopPlayback()
      const effective = normalizePracticeSettings(settings ?? currentSettings)
      chipRefsRef.current.clear()
      setText(nextText)
      setUiKey(nextKey || effective.uiKey)
      setTempo(effective.tempo)
      setOctave(effective.octave)
      setSound(effective.sound)
      setSustain(effective.sustain)
      setRepeat(effective.repeat)
      setMetronome(effective.metronome)
      setCountIn(effective.countIn)
      setAutoFollow(effective.autoFollow)
      setVoiceOctaves(effective.voiceOctaves)
      setPartSel(effective.partSel)
      setLoopRange(null)
      setSheetName(nextName)
      setActiveSheet(active)
      setError(null)
      setAudioError(null)
      setPendingSave(null)
      setShowScanner(false)
      setShowOmr(false)
      if (message !== null) setSavedMsg(message)
    },
    [cancelCountIn, currentSettings, isPlaying, isPaused, stopPlayback]
  )

  // Keep the dropdowns in sync with the sheet (so the UI reflects parsed data)
  // and stop playback when the underlying sequence changes.
  useEffect(() => {
    if (sheetKey) setUiKey(sheetKey)
  }, [sheetKey])

  useEffect(() => {
    if (isPlaying || isPaused) stopPlayback()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequences])

  // A prepared track is a snapshot of the settings. Tempo, instrument, ring,
  // metronome and part changes make it wrong, so stop instead of playing on.
  useEffect(() => {
    const playingKey = backgroundPlaybackKeyRef.current
    if (playingKey && playingKey !== backgroundKey) stopPlayback()
  }, [backgroundKey, stopPlayback])

  useEffect(() => {
    return () => {
      if (handleRef.current) handleRef.current.stop()
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const audio = audioRef.current
      if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        try {
          audio.load()
        } catch {
          /* nothing to release */
        }
      }
      if (bgCacheRef.current?.url) URL.revokeObjectURL(bgCacheRef.current.url)
      for (const url of bgRetiredRef.current) URL.revokeObjectURL(url)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      bgJobRef.current.id++
      setAudioSessionType('auto')
      if (typeof navigator !== 'undefined' && navigator.mediaSession) {
        try {
          navigator.mediaSession.metadata = null
        } catch {
          /* unsupported */
        }
      }
      cancelUiFrame()
      clearTimeout(tapTimerRef.current)
      if (wavUrlRef.current) URL.revokeObjectURL(wavUrlRef.current)
    }
  }, [synth, cancelUiFrame])

  const startLivePlayback = useCallback(() => {
    if (!sequences || !sequences.length || !totalBeats) return
    if (handleRef.current) handleRef.current.stop()
    handleRef.current = null
    resetUi()
    setAudioError(null)
    setLiveFallback(true)
    try {
      const ctx = synth._ensureCtx?.() || synth.ctx
      if (ctx?.state === 'suspended' && ctx.resume) ctx.resume()
    } catch {}
    handleRef.current = synth.play(sequences, {
      tempo,
      voice: sound,
      sustain: ring,
      metronome,
      // A note the browser refuses is otherwise swallowed silently, and the
      // notes go on highlighting over a speaker that never makes a sound.
      onError: (err) => setAudioError(err && err.message ? err.message : String(err)),
      onNoteStart: (n) => {
        if (noteIndexesRef.current[n.seqIndex] !== n.index) {
          noteIndexesRef.current[n.seqIndex] = n.index
        }
        if (n.midi != null) activeMidiRef.current.add(n.midi)
        queueUi()
      },
      onNoteEnd: (n) => {
        if (n.midi == null) return
        activeMidiRef.current.delete(n.midi)
        queueUi()
      },
      onDone: () => {
        handleRef.current = null
        resetUi()
        // Repeat restarts from here; stopping clears the synth's own done timer,
        // so this cannot fire once the player has been stopped or changed.
        if (repeatRef.current) {
          startRef.current?.()
        } else {
          setIsPlaying(false)
        }
      },
    })
    setIsPlaying(true)
  }, [sequences, totalBeats, tempo, sound, ring, synth, metronome, resetUi, queueUi])

  const updateMediaPosition = useCallback((at) => {
    if (typeof navigator === 'undefined' || !navigator.mediaSession?.setPositionState) return
    const total = bgCacheRef.current?.duration
    if (!Number.isFinite(total) || total <= 0) return
    const position = Math.min(Math.max(Number(at) || 0, 0), Math.max(total - 0.01, 0))
    try {
      navigator.mediaSession.setPositionState({
        duration: total,
        playbackRate: 1,
        position,
      })
    } catch {
      /* some browsers reject position updates */
    }
  }, [])

  /**
   * Paint the chips and piano keys for a position on the prepared track.
   * Only calls into React when the sounding notes actually change, so a long
   * song does not re-render 60 times a second.
   */
  const syncTimelineUi = useCallback(
    (at) => {
      if (!timeline.length) return
      const state = timelineAt(timeline, at)
      const previous = noteIndexesRef.current
      let changed = state.indexes.length !== previous.length
      if (!changed) {
        for (let i = 0; i < state.indexes.length; i++) {
          if (state.indexes[i] !== previous[i]) {
            changed = true
            break
          }
        }
      }
      if (!changed) {
        if (state.midi.size !== activeMidiRef.current.size) {
          changed = true
        } else {
          for (const midi of state.midi) {
            if (!activeMidiRef.current.has(midi)) {
              changed = true
              break
            }
          }
        }
      }
      if (!changed) return
      noteIndexesRef.current = state.indexes
      activeMidiRef.current = state.midi
      queueUi()
    },
    [timeline, queueUi]
  )

  /**
   * Turn the current song into a WAV the page can hand to an <audio> element.
   *
   * The browser treats that element as real media playback, unlike live Web
   * Audio, so it keeps going when the tab is hidden, another app is open, or
   * the phone locks. One render is reused for Play, Stop, Repeat, pause and
   * seek until a setting that changes the sound changes.
   */
  const prepareBackground = useCallback(async () => {
    if (!sequences || !sequences.length || !(totalBeats > 0)) return
    const cached = bgCacheRef.current
    if (cached?.key === backgroundKey) {
      setBgStatus('ready')
      setBgDuration(cached.duration)
      return
    }
    if (bgJobRef.current.key === backgroundKey) return
    const id = ++bgJobRef.current.id
    bgJobRef.current.key = backgroundKey
    setBgStatus('preparing')
    try {
      const tail = Math.max(1.4, getVoice(sound).release + ring + 0.3)
      const buffer = await synth.render(sequences, {
        tempo,
        tail,
        voice: sound,
        sustain: ring,
        metronome,
      })
      if (bgJobRef.current.id !== id || backgroundKeyRef.current !== backgroundKey) {
        return
      }
      const blob = audioBufferToWavBlob(buffer)
      const url = URL.createObjectURL(blob)
      const previous = bgCacheRef.current
      bgCacheRef.current = { key: backgroundKey, url, blob, duration: buffer.duration }
      if (previous?.url && previous.url !== url) {
        if (audioRef.current && audioRef.current.src === previous.url) {
          bgRetiredRef.current.push(previous.url)
        } else {
          URL.revokeObjectURL(previous.url)
        }
      }
      setBgDuration(buffer.duration)
      setBgStatus('ready')
    } catch (err) {
      if (bgJobRef.current.id !== id) return
      console.error('Background audio preparation failed:', err)
      setBgStatus('error')
    } finally {
      if (bgJobRef.current.id === id) bgJobRef.current.key = null
    }
  }, [backgroundKey, sequences, totalBeats, tempo, sound, ring, metronome, synth])

  const failBackgroundPlayback = useCallback(() => {
    backgroundPlaybackKeyRef.current = null
    setIsPlaying(false)
    setIsPaused(false)
    setAudioSessionType('auto')
    resetUi()
    startLivePlayback()
  }, [resetUi, startLivePlayback])

  const startBackgroundPlayback = useCallback(
    (startAt = null) => {
      const audio = audioRef.current
      const cached = bgCacheRef.current
      if (!audio || !cached || cached.key !== backgroundKey) return false
      const start = startAt ?? loopRange?.start ?? 0
      pendingPlayRef.current = false
      setAudioError(null)
      setLiveFallback(false)
      setAudioSessionType('playback')
      audio.loop = repeatRef.current && !loopRange
      if (audio.src !== cached.url) {
        audio.src = cached.url
        for (const url of bgRetiredRef.current) URL.revokeObjectURL(url)
        bgRetiredRef.current = []
      }
      try {
        audio.currentTime = start
      } catch {
        /* metadata not ready yet */
      }
      resetUi()
      setPosition(start)
      setBgDuration(cached.duration)
      backgroundPlaybackKeyRef.current = backgroundKey
      let playing
      try {
        playing = audio.play()
      } catch (err) {
        failBackgroundPlayback(err)
        return false
      }
      setIsPlaying(true)
      setIsPaused(false)
      if (typeof navigator !== 'undefined' && navigator.mediaSession) {
        try {
          navigator.mediaSession.playbackState = 'playing'
        } catch {
          /* unsupported */
        }
      }
      updateMediaPosition(start)
      if (playing && typeof playing.catch === 'function') {
        playing.catch(failBackgroundPlayback)
      }
      return true
    },
    [backgroundKey, loopRange, resetUi, updateMediaPosition, failBackgroundPlayback]
  )

  const resumeBackground = useCallback(() => {
    const audio = audioRef.current
    const cached = bgCacheRef.current
    if (!audio || !cached || cached.key !== backgroundKey) return false
    pendingPlayRef.current = false
    setAudioError(null)
    setLiveFallback(false)
    setAudioSessionType('playback')
    audio.loop = repeatRef.current && !loopRange
    if (audio.src !== cached.url) {
      audio.src = cached.url
      setPosition(loopRange?.start ?? 0)
    } else if (audio.ended || audio.currentTime >= cached.duration - 0.01) {
      try {
        audio.currentTime = loopRange?.start ?? 0
      } catch {
        /* metadata not ready yet */
      }
      setPosition(loopRange?.start ?? 0)
    }
    backgroundPlaybackKeyRef.current = backgroundKey
    let playing
    try {
      playing = audio.play()
    } catch (err) {
      failBackgroundPlayback(err)
      return false
    }
    setIsPlaying(true)
    setIsPaused(false)
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      try {
        navigator.mediaSession.playbackState = 'playing'
      } catch {
        /* unsupported */
      }
    }
    updateMediaPosition(audio.currentTime)
    if (playing && typeof playing.catch === 'function') {
      playing.catch(failBackgroundPlayback)
    }
    return true
  }, [backgroundKey, loopRange, updateMediaPosition, failBackgroundPlayback])

  const pauseBackground = useCallback(() => {
    const audio = audioRef.current
    if (!audio || audio.paused) return
    audio.pause()
    setIsPlaying(false)
    setIsPaused(true)
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      try {
        navigator.mediaSession.playbackState = 'paused'
      } catch {
        /* unsupported */
      }
    }
  }, [])

  const seekBackground = useCallback(
    (target) => {
      const audio = audioRef.current
      const total = bgCacheRef.current?.duration
      if (!audio || !Number.isFinite(total) || total <= 0) return
      const low = loopRange?.start ?? 0
      const high = Math.min(loopRange?.end ?? total - 0.01, total - 0.01)
      const at = Math.min(Math.max(Number(target) || 0, low), Math.max(high, low))
      try {
        audio.currentTime = at
      } catch {
        return
      }
      setPosition(at)
      updateMediaPosition(at)
      if (isPlaying || isPaused) syncTimelineUi(at)
    },
    [isPlaying, isPaused, loopRange, syncTimelineUi, updateMediaPosition]
  )

  const setLoopStartAtPlayhead = useCallback(() => {
    const total = bgCacheRef.current?.duration || bgDuration
    if (!total) return
    const start = Math.min(Math.max(position, 0), Math.max(total - 0.1, 0))
    setLoopRange((previous) => ({
      start,
      end: previous && previous.end > start + 0.1 ? previous.end : Math.min(total - 0.01, start + 0.5),
    }))
  }, [bgDuration, position])

  const setLoopEndAtPlayhead = useCallback(() => {
    const total = bgCacheRef.current?.duration || bgDuration
    if (!total) return
    const end = Math.min(Math.max(position, 0), Math.max(total - 0.01, 0))
    setLoopRange((previous) => ({
      start: previous ? Math.min(previous.start, Math.max(0, end - 0.1)) : 0,
      end: Math.max(end, 0.1),
    }))
  }, [bgDuration, position])

  const clearLoop = useCallback(() => setLoopRange(null), [])

  const handleSeekNote = useCallback(
    (seqIndex, noteIndex) => {
      if (liveFallback) return
      const start = timeline[seqIndex]?.notes[noteIndex]?.start
      if (start == null) return
      seekBackground(start)
    },
    [liveFallback, seekBackground, timeline]
  )

  const handleAudioPlay = useCallback(() => {
    // A fresh play is the point after which a pause is a real user pause.
    suppressPauseRef.current = false
    setLiveFallback(false)
    setIsPlaying(true)
    setIsPaused(false)
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      try {
        navigator.mediaSession.playbackState = 'playing'
      } catch {
        /* unsupported */
      }
    }
  }, [])

  const handleAudioPause = useCallback(() => {
    if (suppressPauseRef.current) return
    setIsPlaying(false)
    setIsPaused(true)
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      try {
        navigator.mediaSession.playbackState = 'paused'
      } catch {
        /* unsupported */
      }
    }
  }, [])

  const handleAudioEnded = useCallback(() => {
    const audio = audioRef.current
    if (loopRange && audio && backgroundPlaybackKeyRef.current) {
      try {
        audio.currentTime = loopRange.start
        audio.play()
        setPosition(loopRange.start)
        updateMediaPosition(loopRange.start)
        resetUi()
        return
      } catch {}
    }
    backgroundPlaybackKeyRef.current = null
    setIsPlaying(false)
    setIsPaused(false)
    setLiveFallback(false)
    setPosition(0)
    setAudioSessionType('auto')
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      try {
        navigator.mediaSession.playbackState = 'none'
      } catch {
        /* unsupported */
      }
    }
    resetUi()
  }, [loopRange, resetUi, updateMediaPosition])

  const handleAudioTimeUpdate = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (
      loopRange &&
      backgroundPlaybackKeyRef.current &&
      audio.currentTime >= loopRange.end &&
      !audio.paused
    ) {
      try {
        audio.currentTime = loopRange.start
      } catch {
        return
      }
      setPosition(loopRange.start)
      updateMediaPosition(loopRange.start)
      resetUi()
      return
    }
    setPosition(audio.currentTime)
    updateMediaPosition(audio.currentTime)
  }, [loopRange, resetUi, updateMediaPosition])

  const handleAudioError = useCallback(() => {
    backgroundPlaybackKeyRef.current = null
    setIsPlaying(false)
    setIsPaused(false)
    setAudioSessionType('auto')
    resetUi()
    startLivePlayback()
  }, [resetUi, startLivePlayback])

  const startPlayback = useCallback(() => {
    if (!liveFallback && bgCacheRef.current?.key === backgroundKey) {
      startBackgroundPlayback()
      return
    }
    startLivePlayback()
  }, [liveFallback, backgroundKey, startBackgroundPlayback, startLivePlayback])

  // The restart is triggered from the synth's done callback, which is created
  // once per pass, so it reads these refs to see the current settings.
  startRef.current = startPlayback

  const startWithCountIn = useCallback(async () => {
    if (countInTimerRef.current) return
    if (bgCacheRef.current?.key !== backgroundKey) {
      pendingPlayRef.current = true
      await prepareBackground()
      if (bgCacheRef.current?.key !== backgroundKey) return
    }
    pendingPlayRef.current = false
    let remaining = countInBeats
    setCountInRemaining(remaining)
    try {
      synth.playClick()
    } catch {}
    const beatMs = Math.max(120, (60 / tempo) * 1000)
    countInTimerRef.current = setInterval(() => {
      remaining -= 1
      setCountInRemaining(remaining)
      if (remaining <= 0) {
        clearInterval(countInTimerRef.current)
        countInTimerRef.current = null
        startBackgroundPlayback()
        return
      }
      try {
        synth.playClick()
      } catch {}
    }, beatMs)
  }, [backgroundKey, countInBeats, prepareBackground, startBackgroundPlayback, synth, tempo])

  useEffect(() => {
    if (bgStatus === 'error') cancelCountIn()
  }, [bgStatus, cancelCountIn])

  const handlePlay = () => {
    if (isPaused && bgStatus !== 'error' && bgCacheRef.current?.key === backgroundKey) {
      resumeBackground()
      return
    }
    stopPlayback()
    if (bgStatus === 'error') {
      startLivePlayback()
      return
    }
    if (countIn && canPlay) {
      void startWithCountIn()
      return
    }
    if (bgCacheRef.current?.key === backgroundKey) {
      startBackgroundPlayback()
      return
    }
    pendingPlayRef.current = true
    prepareBackground()
  }

  mediaActionsRef.current = {
    play: handlePlay,
    pause: pauseBackground,
    stop: stopPlayback,
    seek: seekBackground,
    seekBy: (delta) => seekBackground((audioRef.current?.currentTime || 0) + delta),
  }

  useEffect(() => {
    const audio = audioRef.current
    if (audio) audio.loop = repeat && !loopRange
  }, [loopRange, repeat])

  // Prepare ahead of time, but never while the editor is focused or a track is
  // already playing: typing should not start a series of expensive renders.
  useEffect(() => {
    const cached = bgCacheRef.current
    if (cached?.key === backgroundKey) {
      setBgStatus('ready')
      setBgDuration(cached.duration)
      return
    }
    if (
      isPlaying ||
      isPaused ||
      rendering ||
      textFocused ||
      !sequences ||
      !sequences.length ||
      !(totalBeats > 0)
    ) {
      setBgStatus('stale')
      return
    }
    setBgStatus('preparing')
    const timer = setTimeout(prepareBackground, 400)
    return () => clearTimeout(timer)
  }, [
    backgroundKey,
    isPlaying,
    isPaused,
    rendering,
    textFocused,
    sequences,
    totalBeats,
    prepareBackground,
  ])

  useEffect(() => {
    pendingPlayRef.current = false
  }, [backgroundKey])

  useEffect(() => {
    if (!pendingPlayRef.current) return
    if (bgCacheRef.current?.key === backgroundKey && bgStatus === 'ready') {
      pendingPlayRef.current = false
      stopPlayback()
      startBackgroundPlayback()
      return
    }
    if (bgStatus === 'error') {
      pendingPlayRef.current = false
      startLivePlayback()
    }
  }, [backgroundKey, bgStatus, stopPlayback, startBackgroundPlayback, startLivePlayback])

  useEffect(() => {
    if (!isPlaying || liveFallback) return
    let frame = 0
    const tick = () => {
      const audio = audioRef.current
      if (audio) syncTimelineUi(audio.currentTime)
      frame = nextFrame(tick)
    }
    frame = nextFrame(tick)
    return () => cancelFrame(frame)
  }, [isPlaying, liveFallback, syncTimelineUi])

  useEffect(() => {
    if (!autoFollow || !isPlaying || liveFallback) return
    const seqIndex = noteIndexes.findIndex((index) => index >= 0)
    if (seqIndex < 0) return
    const chip = chipRefsRef.current.get(`${seqIndex}:${noteIndexes[seqIndex]}`)
    chip?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  }, [autoFollow, isPlaying, liveFallback, noteIndexes])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaSession) return
    if (typeof MediaMetadata === 'undefined') return
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: effectiveName,
        artist: 'Solfa Piano',
        album: meterLabel ? `${key} major · ${meterLabel}` : `${key} major`,
        artwork: mediaArtwork(),
      })
    } catch {
      /* metadata is optional */
    }
  }, [effectiveName, key, meterLabel])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaSession) return
    const media = navigator.mediaSession
    const handlers = {
      play: () => mediaActionsRef.current.play?.(),
      pause: () => mediaActionsRef.current.pause?.(),
      stop: () => mediaActionsRef.current.stop?.(),
      seekbackward: (details) => {
        mediaActionsRef.current.seekBy?.(-(details?.seekOffset ?? 10))
      },
      seekforward: (details) => {
        mediaActionsRef.current.seekBy?.(details?.seekOffset ?? 10)
      },
      seekto: (details) => {
        if (details?.seekTime != null) mediaActionsRef.current.seek?.(details.seekTime)
      },
    }
    for (const [action, handler] of Object.entries(handlers)) {
      try {
        media.setActionHandler(action, handler)
      } catch {
        /* action not supported */
      }
    }
    return () => {
      for (const action of Object.keys(handlers)) {
        try {
          media.setActionHandler(action, null)
        } catch {
          /* action not supported */
        }
      }
    }
  }, [])

  const handleRecord = async () => {
    if (!sequences || !sequences.length || rendering) return
    setRendering(true)
    setError(null)
    const saveBlob = (blob, recordedVoice) => {
      const url = URL.createObjectURL(blob)
      if (wavUrlRef.current) URL.revokeObjectURL(wavUrlRef.current)
      wavUrlRef.current = url
      setWavUrl(url)
      setWavName(wavFilename(key, activeParts, allSelected, recordedVoice))
    }
    try {
      const cached = bgCacheRef.current
      if (cached?.key === backgroundKey && cached.blob) {
        saveBlob(cached.blob, sound)
        return
      }
      // Instruments that ring on (bell, music box, hymn organ) plus the chosen
      // ring-out need a long tail or the export is clipped mid-decay.
      const tail = Math.max(1.4, getVoice(sound).release + ring + 0.3)
      try {
        const ctx = synth._ensureCtx?.() || synth.ctx
        if (ctx?.state === 'suspended' && ctx.resume) ctx.resume()
      } catch {}
      const buffer = await synth.render(sequences, {
        tempo,
        tail,
        voice: sound,
        sustain: ring,
        metronome,
      })
      saveBlob(audioBufferToWavBlob(buffer), sound)
    } catch (err) {
      console.error('Record failed:', err)
      setError('Could not render audio. Please try again.')
    } finally {
      setRendering(false)
    }
  }

  const handleTap = (midi) => {
    try {
      const ctx = synth._ensureCtx?.() || synth.ctx
      if (ctx?.state === 'suspended' && ctx.resume) ctx.resume()
      synth.playTap(midi, { tempo, voice: sound, sustain: ring })
    } catch (err) {
      setAudioError(err && err.message ? err.message : String(err))
    }
    setActiveMidi(new Set([midi]))
    clearTimeout(tapTimerRef.current)
    tapTimerRef.current = setTimeout(() => setActiveMidi(new Set()), 280)
  }

  const commitSheetSave = (name, { copy = false, replace = false } = {}) => {
    const result = saveSheet({ name, text, settings: currentSettings })
    const { sheets: next, saved, error: saveError } = result
    if (saveError) {
      setSavedMsg(
        saveError === 'storage'
          ? 'Could not save. This browser is blocking storage.'
          : 'Add some notes before saving.'
      )
      return false
    }
    setSheets(next)
    setSheetName(saved.name)
    setActiveSheet({
      id: saved.id,
      name: saved.name,
      text: saved.text,
      savedAt: saved.savedAt,
      settings: saved.settings,
    })
    setPendingSave(null)
    const prefix = copy
      ? 'Saved copy'
      : replace
        ? 'Replaced'
        : activeSheet?.id === saved.id
          ? 'Updated'
          : 'Saved'
    setSavedMsg(saveDropMessage(saved, result, prefix))
    return true
  }

  // Saving without a name falls back to a description of the sheet, so the
  // button always does something useful.
  const handleSaveSheet = () => {
    if (!text.trim()) {
      setSavedMsg('Add some notes before saving.')
      return
    }
    const name = effectiveName
    if (willReplace) {
      setPendingSave({ name })
      setSavedMsg(null)
      return
    }
    commitSheetSave(name, { copy: nameChanged })
  }

  const handleSaveCopy = () => {
    if (!text.trim()) return
    const base = trimmedName || activeSheet?.name || sheetHint
    const name = uniqueSheetName(base, sheets)
    commitSheetSave(name, { copy: true })
  }

  const handleReplaceSheet = () => {
    if (!pendingSave) return
    commitSheetSave(pendingSave.name, { replace: true })
  }

  const finishPendingReplace = () => {
    const apply = pendingReplace?.apply
    setPendingReplace(null)
    apply?.()
  }

  const saveCurrentAndContinue = () => {
    if (!pendingReplace) return
    if (!text.trim()) {
      finishPendingReplace()
      return
    }
    const name =
      activeSheet && !nameChanged && !willReplace
        ? activeSheet.name
        : uniqueSheetName(effectiveName, sheets)
    const result = saveSheet({ name, text, settings: currentSettings })
    if (result.error) {
      setSavedMsg(
        result.error === 'storage'
          ? 'Could not save this draft. This browser is blocking storage.'
          : 'Add some notes before saving.'
      )
      return
    }
    setSheets(result.sheets)
    finishPendingReplace()
  }

  const handleLoadSheet = (sheet) => {
    requestReplace(() => {
      applyWorkspace({
        text: sheet.text,
        settings: sheet.settings,
        name: sheet.name,
        active: {
          id: sheet.id,
          name: sheet.name,
          text: sheet.text,
          savedAt: sheet.savedAt,
          settings: sheet.settings,
        },
        message: `Loaded “${sheet.name}”.`,
      })
      nextFrame(() => {
        const editor = textareaRef.current
        if (!editor || typeof window === 'undefined') return
        const rect = editor.getBoundingClientRect()
        if (rect.top < 0 || rect.bottom > window.innerHeight) {
          editor.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      })
    })
  }

  const handleDeleteSheet = (id) => {
    const index = sheets.findIndex((sheet) => sheet.id === id)
    const sheet = index >= 0 ? sheets[index] : null
    if (!sheet) return
    const next = deleteSheet(id)
    if (next.length === sheets.length) {
      setSavedMsg('Could not delete this sheet. This browser is blocking storage.')
      return
    }
    const wasActive = activeSheet?.id === id
    setSheets(next)
    setUndoDelete({ sheet, index, wasActive })
    setPendingSave(null)
    setSavedMsg(null)
    if (wasActive) setActiveSheet(null)
  }

  const handleUndoDelete = () => {
    if (!undoDelete) return
    const next = restoreSheet(undoDelete.sheet, undoDelete.index)
    if (!next.some((sheet) => sheet.id === undoDelete.sheet.id)) {
      setSavedMsg('Could not restore this sheet.')
      return
    }
    setSheets(next)
    if (undoDelete.wasActive && !activeSheet && text === undoDelete.sheet.text) {
      setActiveSheet({
        id: undoDelete.sheet.id,
        name: undoDelete.sheet.name,
        text: undoDelete.sheet.text,
        savedAt: undoDelete.sheet.savedAt,
      })
    }
    setSavedMsg(`Restored “${undoDelete.sheet.name}”.`)
    setUndoDelete(null)
  }

  const handleRenameSheet = (id, name) => {
    const current = sheets.find((sheet) => sheet.id === id) || null
    const result = renameSheet(id, name)
    if (result.error) {
      const message =
        result.error === 'duplicate'
          ? 'Another saved sheet already has that name.'
          : result.error === 'empty'
            ? 'Enter a name.'
            : result.error === 'storage'
              ? 'Could not rename. This browser is blocking storage.'
              : 'That sheet is no longer in the library.'
      return { ok: false, error: message }
    }
    setSheets(result.sheets)
    setUndoDelete(null)
    setPendingSave(null)
    if (activeSheet?.id === id && current) {
      setActiveSheet((previous) =>
        previous?.id === id ? { ...previous, name: result.sheet.name } : previous
      )
      setSheetName((previous) =>
        !previous.trim() || previous.trim().toLowerCase() === current.name.toLowerCase()
          ? result.sheet.name
          : previous
      )
    }
    return { ok: true, name: result.sheet.name }
  }

  const handleDuplicateSheet = (id) => {
    const result = duplicateSheet(id)
    if (result.error) {
      return {
        ok: false,
        error:
          result.error === 'storage'
            ? 'Could not copy. This browser is blocking storage.'
            : 'That sheet is no longer in the library.',
      }
    }
    setSheets(result.sheets)
    setUndoDelete(null)
    return { ok: true, name: result.sheet.name, dropped: result.dropped || 0 }
  }

  const handleExportSheets = () => {
    if (!sheets.length) return { ok: false, error: 'There are no saved sheets to export.' }
    try {
      const blob = new Blob([exportLibrary(sheets)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `solfa-sheets-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 0)
      return { ok: true, count: sheets.length }
    } catch {
      return { ok: false, error: 'Could not export the library from this browser.' }
    }
  }

  const handleImportSheets = async (file) => {
    try {
      const raw = await file.text()
      const result = importLibrary(raw)
      if (result.error) {
        const message =
          result.error === 'storage'
            ? 'Could not import. This browser is blocking storage.'
            : result.error === 'empty'
              ? 'No saved sheets were found in that file.'
              : 'That file is not a Solfa Piano sheet backup.'
        return { ok: false, error: message }
      }
      setSheets(result.sheets)
      setUndoDelete(null)
      setPendingSave(null)
      return { ...result, ok: true }
    } catch {
      return { ok: false, error: 'Could not read that backup file.' }
    }
  }

  const applyOmrSheet = (sheet, { save = false } = {}) => {
    requestReplace(() => {
      const settings = currentSettings
      if (save) {
        const name = uniqueSheetName(sheet.name || sheetHint, sheets)
        const result = saveSheet({ name, text: sheet.text, settings })
        if (result.error) {
          setSavedMsg('Could not save the converted sheet. This browser is blocking storage.')
          setShowOmr(false)
          return
        }
        setSheets(result.sheets)
        applyWorkspace({
          text: sheet.text,
          key: sheet.key,
          name: result.saved.name,
          settings,
          active: {
            id: result.saved.id,
            name: result.saved.name,
            text: result.saved.text,
            savedAt: result.saved.savedAt,
            settings: result.saved.settings,
          },
          message: saveDropMessage(result.saved, result, 'Saved and opened'),
        })
        return
      }
      applyWorkspace({
        text: sheet.text,
        key: sheet.key,
        name: sheet.name || sheetHint,
        settings,
        active: null,
        message: `Opened “${sheet.name || sheetHint}” in the player.`,
      })
    })
  }

  shortcutActionsRef.current = {
    playPause: () => {
      if (isPlaying && !isPaused) pauseBackground()
      else handlePlay()
    },
    stop: stopPlayback,
    seekBy: (delta) => seekBackground((audioRef.current?.currentTime || 0) + delta),
    toggleRepeat: () => setRepeat((value) => !value),
    toggleMetronome: () => {
      if (meterLabel) setMetronome((value) => !value)
    },
    setLoopStart: setLoopStartAtPlayhead,
    setLoopEnd: setLoopEndAtPlayhead,
    clearLoop,
    canPlay,
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target
      if (
        target &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName))
      ) {
        return
      }
      if (showScanner || showOmr || pendingReplace || updateReady) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const actions = shortcutActionsRef.current
      if (event.code === 'Space') {
        event.preventDefault()
        actions.playPause?.()
      } else if (event.code === 'KeyR') {
        actions.toggleRepeat?.()
      } else if (event.code === 'KeyM') {
        actions.toggleMetronome?.()
      } else if (event.code === 'KeyA') {
        actions.setLoopStart?.()
      } else if (event.code === 'KeyB') {
        actions.setLoopEnd?.()
      } else if (event.code === 'KeyX') {
        actions.clearLoop?.()
      } else if (event.code === 'ArrowLeft' && !event.metaKey && !event.ctrlKey) {
        if (!actions.canPlay) return
        event.preventDefault()
        actions.seekBy?.(-5)
      } else if (event.code === 'ArrowRight' && !event.metaKey && !event.ctrlKey) {
        if (!actions.canPlay) return
        event.preventDefault()
        actions.seekBy?.(5)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showScanner, showOmr, pendingReplace, updateReady])

  const partLabel = allSelected
      ? 'All parts'
      : activeParts.length === 1
        ? activeParts[0]
        : `${activeParts.length} parts`

  return (
    <div className={`app${mobileDockVisible ? ' has-mobile-dock' : ''}`}>
      {updateReady && (
        <div className="update-banner" role="status">
          <span>A new version is ready. Reload when you are finished playing.</span>
          <button
            type="button"
            className="btn btn-small btn-primary"
            onClick={() => {
              busyRef.current = false
              applyPwaUpdate()
            }}
          >
            Reload now
          </button>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => setUpdateReady(false)}
          >
            Later
          </button>
        </div>
      )}
      {countInRemaining > 0 && (
        <div className="count-in-badge" role="status" aria-live="assertive">
          Count in {countInRemaining}
        </div>
      )}
      <header className="app-header">
        <div className="logo" aria-hidden="true">
          <span />
          <span />
          <span />
          <span className="on" />
        </div>
        <div>
          <h1>Solfa Piano</h1>
          <p className="tagline">
            Type tonic solfa, or a full sheet with parts, and hear it on the piano.
          </p>
        </div>
      </header>

      <div className="layout">
        <section className="card input-card">
          <div className="card-head">
            <h2>Music sheet</h2>
            <div className="head-actions">
              {omrEnabled && (
                <button
                  type="button"
                  className={`btn btn-small${showOmr ? ' active' : ''}`}
                  onClick={() => {
                    setShowScanner(false)
                    setShowOmr((v) => !v)
                  }}
                >
                  PDF to MusicXML
                </button>
              )}
              {geminiEnabled && (
                <button
                  type="button"
                  className={`btn btn-small${showScanner ? ' active' : ''}`}
                  onClick={() => {
                    setShowOmr(false)
                    setShowScanner((v) => !v)
                  }}
                >
                  Read with Gemini
                </button>
              )}
              <button
                type="button"
                className="btn btn-small"
                onClick={() =>
                  requestReplace(() => {
                    clearDraft()
                    applyWorkspace({
                      text: DEFAULT_TEXT,
                      name: '',
                      settings: currentSettings,
                      active: null,
                      message: '',
                    })
                  })
                }
              >
                Reset example
              </button>
            </div>
          </div>
          {showScanner && geminiEnabled && (
            <SheetScanner
              onClose={() => setShowScanner(false)}
              onApply={(scanned, scannedKey) => {
                requestReplace(() => {
                  applyWorkspace({
                    text: scanned,
                    key: scannedKey || null,
                    name: '',
                    settings: currentSettings,
                    active: null,
                    message: '',
                  })
                })
              }}
            />
          )}
          <textarea
            ref={textareaRef}
            className="solfa-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setError(null)
              setSavedMsg(null)
              setPendingSave(null)
            }}
            onFocus={() => setTextFocused(true)}
            onBlur={() => setTextFocused(false)}
            spellCheck={false}
            aria-label="Tonic solfa input"
          />
          {parsed.ok ? (
            <p className="meta-line">
              {totalNotes} notes · {totalBeats} beats · key {key} major · playing{' '}
              {partLabel}
            </p>
          ) : (
            <div className="error-box" role="alert">
              {parsed.error.message}
            </div>
          )}

          <SaveSheet
            name={sheetName}
            placeholder={sheetHint}
            status={saveStatus}
            feedback={savedMsg}
            canSave={canSave}
            canSaveCopy={canSaveCopy}
            saveLabel={saveLabel}
            conflict={pendingSave ? { name: pendingSave.name } : null}
            onNameChange={(value) => {
              setSheetName(value)
              setSavedMsg(null)
              setPendingSave(null)
            }}
            onSave={handleSaveSheet}
            onSaveCopy={handleSaveCopy}
            onReplace={handleReplaceSheet}
            onCancelReplace={() => {
              setPendingSave(null)
              setSavedMsg(null)
            }}
          />
          <SavedSheets
            sheets={sheets}
            maxSheets={MAX_SHEETS}
            storageInfo={storageInfo}
            activeId={activeId}
            undo={undoDelete}
            onLoad={handleLoadSheet}
            onDelete={handleDeleteSheet}
            onUndoDelete={handleUndoDelete}
            onRename={handleRenameSheet}
            onDuplicate={handleDuplicateSheet}
            onExport={handleExportSheets}
            onImport={handleImportSheets}
          />

          {result && (
            <div className="preview">
              {sequences.map((seq, seqIndex) => {
                const bars = partBars.get(seq.name) || []
                return (
                  <div className="chip-group" key={seq.name}>
                    {activeParts.length > 1 && <span className="chip-label">{seq.name}</span>}
                    <div className="chips">
                      {slurRuns(seq.notes).map((run, runIndex) => {
                        const chips = run.items.map(({ note: n, i }) => {
                          const prev = i > 0 ? bars[seq.notes[i - 1].bar] : null
                          const next = bars[n.bar]
                          const boundary = i > 0 && n.bar !== seq.notes[i - 1].bar
                            ? barGlyph(prev, next)
                            : null
                          return (
                            <span key={i} className="chip-node">
                              {boundary && <span className="chip bar">{boundary}</span>}
                              <SolfaChip
                                note={n}
                                current={isPlaying && i === noteIndexes[seqIndex]}
                                onClick={() => handleSeekNote(seqIndex, i)}
                                innerRef={(element) => {
                                  const chipKey = `${seqIndex}:${i}`
                                  if (element) chipRefsRef.current.set(chipKey, element)
                                  else chipRefsRef.current.delete(chipKey)
                                }}
                              />
                            </span>
                          )
                        })
                        if (run.slur == null) return chips
                        return (
                          <span key={`slur-${runIndex}`} className="chip-slur">
                            {chips}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <details className="help">
            <summary>Solfa syntax</summary>
            <ul>
              <li>
                <b>Notes</b>: <code>Do Re Mi Fa So La Ti</code> or letters{' '}
                <code>D R M F S L T</code>
              </li>
              <li>
                <b>Sharps</b>: <code>Di Ri Fi Si Li</code> raise do, re, fa, so, la by a
                semitone
              </li>
              <li>
                <b>Flats</b>: <code>Ra Me Se Le Te</code> lower them by a semitone, so{' '}
                <code>Do Ra</code> is a falling semitone. They follow the key rather than
                naming it: in <code>Key: G</code> the key&apos;s F# is <code>Ti</code>, while{' '}
                <code>Fi</code> raises fa (C) to C#.
              </li>
              <li>
                <b>Octave</b>: <code>Do'</code> up one octave, <code>,Do</code> down one
                (repeatable, and they can be combined)
              </li>
              <li>
                <b>Rest</b>: <code>0</code> or <code>rest</code>
</li>
              <li>
                <b>Longer note</b> - add dashes: <code>Do-</code> = 2 beats, <code>Do---</code>{' '}
                = 4 beats, or <code>Do(3)</code>
              </li>
              <li>
                <b>Eighths &amp; triplets</b>: fractions: <code>Do(1/2)</code> = half a
                beat, <code>Do(1/3)</code> = triplet
              </li>
              <li>
                <b>Split a beat</b>: a dot divides one beat in two: <code>Do.Re</code> is do and
                re sharing a beat. An empty side is a rest, so <code>.Do</code> and{' '}
                <code>Do.</code> each start or end with half a beat of rest. Only one dot splits
                a beat.
              </li>
              <li>
                <b>Slur</b>: join notes sung to one syllable with an underscore:{' '}
                <code>Do_Re</code> or <code>Do _ Re</code>. The run is underlined and played
                legato, and it can cross beats and bars.
              </li>
              <li>
                <b>Key</b>: first line <code>Key: G</code> (or <code>tonic: D</code>,{' '}
                <code>1=F#</code>)
              </li>
              <li>
                <b>Meter &amp; bars</b>: a line like <code>Meter: 4/4</code> (or{' '}
                <code>Time: 6/8</code>, a bare <code>4/4</code>, or <code>C</code>) sets the bar
                length. Split the music into bars with <code>|</code>:{' '}
                <code>Do Re | Mi Fa | So Do</code>. Bars must add up to the meter: the first
                bar may be a short pickup and the last may finish the phrase. A wrong bar is an
                error that names the part and counts the beats, so slips in a hymn are caught
                before you hear them.
              </li>
              <li>
                <b>Real choir sheet</b>: paste a hymnal line straight in:{' '}
                <code>{'{ m :- /m :r | d :- /s :- }'}</code>. Beat marks{' '}
                <code>:</code> and <code>/</code> split each bar into beats, <code>.</code>{' '}
                splits one beat in two, <code>_</code> slurs two notes, <code>-</code> holds a
                beat, <code>0</code> rests, and <code>de fe se le lo ta</code> are the
                real-sheet chromatics. A subscript like <code>f₁</code> or <code>t₁</code> is an
                octave down. Title, lyric and composer lines are ignored; the rows of a{' '}
                <code>{'{ }'}</code> block become Soprano, Alto, Tenor and Bass
                automatically.
              </li>
              <li>
                <b>Repeats</b>: <code>|: Do Re :|</code> plays the section twice. A{' '}
                <code>:|</code> with no <code>|:</code> repeats from the song start.
              </li>
              <li>
                <b>First &amp; second endings</b>:{' '}
                <code>|: Do Re | 1. Mi Fa :| 2. So Do |</code> plays Do Re Mi Fa, then Do Re So
                Do. All parts must share the same bars and repeats, or the song is flagged as
                misaligned.
              </li>
              <li>
                <b>Metronome</b>: with a meter in the sheet, the <code>Metronome</code> button
                ticks each bar&apos;s downbeat while playing and while recording.
              </li>
              <li>
                <b>Practice</b>: click a note chip to play from there. <code>Count-in</code> gives
                one bar of clicks before playback, and <code>Follow notes</code> keeps the current
                note in view. Set <code>A</code> and <code>B</code> at the playhead to loop a
                section; keyboard <code>Space</code> plays or pauses, <code>R</code> repeats,{' '}
                <code>M</code> toggles the metronome, <code>A</code>/<code>B</code> set the loop,
                <code>X</code> clears it, and the arrow keys seek five seconds.
              </li>
              <li>
                <b>Parts</b>: put <code>Bass</code>, <code>Tenor</code>, <code>Alto</code>,{' '}
                <code>Soprano</code> (or <code>[Any Name]</code>) on its own line, then its
                notes. Repeat a name to continue that voice on a new line.
              </li>
              <li>
                <b>Voice octaves</b>: Soprano and Alto play at written pitch, Tenor an
                octave below and Bass two octaves below. Use <code>−</code>/<code>+</code> next
                to a voice to move just that one; the global <code>Octave</code> dropdown moves
                them all. Marks like <code>Do'</code> still apply on top of a voice&apos;s own
                octave.
              </li>
              <li>
                <b>Sound</b>: the <code>Sound</code> dropdown changes the instrument, and it
                applies to playback, the keys you tap and the recorded WAV alike. Try{' '}
                <code>Piano</code> for the default, <code>Church Organ</code> for hymns,{' '}
                <code>Hymn Organ</code> for a warm sustained pedal-and-mixture tone, and{' '}
                <code>Voice (ah)</code> to sing the solfa back at you.
              </li>
              <li>
                <b>Repeat</b>: with <code>Repeat</code> switched on the song keeps playing
                over and over, handy for practising a hymn, until you press <code>Stop</code>.
                Switching it off mid-song lets the current pass finish.
              </li>
              <li>
                <b>Playback</b>: the audio track is prepared automatically before you press
                Play, then keeps playing when you switch tabs or apps, or lock the screen.
                Closing the tab still stops it; use <code>Record WAV</code> and Download to
                keep a copy.
              </li>
              <li>
                <b>Sustain</b>: the <code>Sustain</code> dropdown adds extra ring-out after each
                note so chords keep sounding. <code>Off</code> leaves the instrument&apos;s own
                release alone; <code>Long</code> suits slow hymn singing.
              </li>
            </ul>
          </details>
        </section>

        <section className="card player-card">
          <div className="mobile-dock-anchor" ref={mobileDockAnchorRef} aria-hidden="true" />
          <Controls
            canPlay={!!sequences && totalBeats > 0}
            isPlaying={isPlaying}
            mediaPlayback={!liveFallback}
            preparing={bgStatus === 'preparing'}
            onPlay={handlePlay}
            onStop={stopPlayback}
            isPaused={isPaused}
            onPause={pauseBackground}
            progress={position}
            duration={bgDuration}
            onSeek={seekBackground}
            autoFollow={autoFollow}
            onAutoFollow={setAutoFollow}
            countIn={countIn}
            onCountIn={setCountIn}
            loopRange={loopRange}
            onSetLoopStart={setLoopStartAtPlayhead}
            onSetLoopEnd={setLoopEndAtPlayhead}
            onClearLoop={clearLoop}
            tempo={tempo}
            onTempo={setTempo}
            sheetKey={key}
            onKey={setUiKey}
            keyFromSheet={!!sheetKey}
            parts={partNames}
            activeParts={activeParts}
            onTogglePart={togglePart}
            onAllParts={setAllParts}
            onClearParts={clearParts}
            onSoloPart={soloPart}
            octave={octave}
            onOctave={setOctave}
            voiceOctaveOf={voiceOctaveOf}
            onVoiceOctave={stepVoiceOctave}
            sound={sound}
            onSound={setSound}
            sustain={sustain}
            onSustain={setSustain}
            rendering={rendering}
            repeat={repeat}
            onRepeat={setRepeat}
            metronome={metronome}
            onMetronome={setMetronome}
            meter={meterLabel}
            canRecord={!!sequences && totalBeats > 0}
            onRecord={handleRecord}
            wavUrl={wavUrl}
            wavName={wavName}
          />
          <div className="piano-holder">
            <Piano
              activeMidi={activeMidi}
              tonicMidi={tonicMidiForKey(key, octave)}
              onPlayNote={handleTap}
              midiNotes={pianoMidiNotes}
            />
          </div>

          <div className="player-status" aria-live="polite">
            {audioError && (
              <span className="status-error">
                Nothing can play right now: {audioError}
              </span>
            )}
            {!audioError && activeParts.length === 0 && sequences && !isPlaying && (
              <span className="status-error">
                No voices selected. Click a part, or All, to hear anything.
              </span>
            )}
            {!audioError && error && <span className="status-error">{error}</span>}
            {!error && rendering && <span className="status-busy">Rendering audio…</span>}
            {!audioError && !error && bgStatus === 'preparing' && (
              <span className="status-busy">Preparing audio…</span>
            )}
            {!audioError && !error && !liveFallback && bgStatus === 'error' && (
              <span className="status-error">
                Could not prepare audio. Play will use live mode.
              </span>
            )}
            {!audioError && !error && liveFallback && isPlaying && (
              <span className="status-busy">
                Playing in live mode; background audio is unavailable.
              </span>
            )}
            {!audioError &&
              !error &&
              bgStatus === 'ready' &&
              !isPlaying &&
              !isPaused && (
                <span className="status-ok">Audio ready.</span>
              )}
            {!error && !rendering && wavUrl && (
              <span className="status-ok">
                Recording ready. Use “Download” to save the WAV.
              </span>
            )}
            {debugAudio && liveFallback && audioStats && (
              <span className="status-busy">
                audio: {audioStats.scheduled} scheduled · {audioStats.droppedLate} dropped late ·{' '}
                {audioStats.skipped} skipped · {audioStats.trimmed} trimmed · {audioStats.nodes}{' '}
                live nodes
              </span>
            )}
          </div>

          <p className="tip">
            Tip: click any key to play it. Use the Part selector to hear one part alone (for
            example, the Bass), or all parts together.
          </p>
        </section>
      </div>
      {showOmr && omrEnabled && (
        <OmrConverter
          onClose={() => setShowOmr(false)}
          onOpen={(sheet) => applyOmrSheet(sheet)}
          onSave={(sheet) => applyOmrSheet(sheet, { save: true })}
        />
      )}
      <MobileTransport
        visible={mobileDockVisible}
        title={effectiveName}
        subtitle={`Solfa Piano · ${key} major${meterLabel ? ` · ${meterLabel}` : ''}`}
        canPlay={canPlay}
        isPlaying={isPlaying}
        isPaused={isPaused}
        mediaPlayback={!liveFallback}
        preparing={bgStatus === 'preparing'}
        progress={position}
        duration={bgDuration}
        tempo={tempo}
        repeat={repeat}
        metronome={metronome}
        meter={meterLabel}
        countIn={countIn}
        autoFollow={autoFollow}
        loopRange={loopRange}
        onPlay={handlePlay}
        onPause={pauseBackground}
        onStop={stopPlayback}
        onSeek={seekBackground}
        onTempo={setTempo}
        onRepeat={setRepeat}
        onMetronome={setMetronome}
        onCountIn={setCountIn}
        onAutoFollow={setAutoFollow}
        onSetLoopStart={setLoopStartAtPlayhead}
        onSetLoopEnd={setLoopEndAtPlayhead}
        onClearLoop={clearLoop}
      />
      <audio
        ref={audioRef}
        className="bg-audio"
        preload="auto"
        playsInline
        onPlay={handleAudioPlay}
        onPause={handleAudioPause}
        onEnded={handleAudioEnded}
        onTimeUpdate={handleAudioTimeUpdate}
        onError={handleAudioError}
      />
      {pendingReplace && (
        <div className="replace-overlay">
          <section className="replace-modal" role="dialog" aria-modal="true" aria-labelledby="replace-title">
            <h2 id="replace-title">Save your changes first?</h2>
            <p>
              This sheet has unsaved changes. Loading another sheet will replace what you see in
              the editor.
            </p>
            <div className="replace-actions">
              <button type="button" className="btn btn-primary" onClick={saveCurrentAndContinue}>
                Save current &amp; continue
              </button>
              <button type="button" className="btn btn-danger" onClick={finishPendingReplace}>
                Discard &amp; continue
              </button>
              <button type="button" className="btn" onClick={() => setPendingReplace(null)}>
                Cancel
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
