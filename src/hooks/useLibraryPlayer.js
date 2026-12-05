import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Synth } from '../audio/Synth.js'
import { getVoice, sustainSeconds } from '../audio/voices.js'
import { audioBufferToWavBlob } from '../audio/wav.js'
import { sheetToTrack } from '../lib/libraryTrack.js'
import { normalizePracticeSettings } from '../lib/practiceSettings.js'
import { timelineAt } from '../lib/timeline.js'

const IDLE = 'idle'

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function trackCacheKey(info) {
  return JSON.stringify({
    id: info.sheetId,
    key: info.key,
    parts: info.activeParts,
    settings: info.settings,
  })
}

/**
 * A playback session for the saved-sheet library, independent of the editor.
 *
 * Renders tracks to WAV for background/lock-screen-safe playback via <audio>.
 * The queue is a snapshot of sheets passed to start(); auto-advance walks it.
 */
export default function useLibraryPlayer({ onRequestStop, onPersistSettings } = {}) {
  const [synth] = useState(() => new Synth())
  const [queue, setQueue] = useState([])
  const [index, setIndex] = useState(-1)
  const [track, setTrack] = useState(null)
  const [status, setStatus] = useState(IDLE)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [repeatOne, setRepeatOneState] = useState(false)

  const audioRef = useRef(null)
  const queueRef = useRef([])
  const indexRef = useRef(-1)
  const trackRef = useRef(null)
  const statusRef = useRef(IDLE)
  const durationRef = useRef(0)
  const suppressPauseRef = useRef(false)
  const jobRef = useRef(0)
  const cacheRef = useRef(null)
  const repeatOneRef = useRef(false)
  const onRequestStopRef = useRef(onRequestStop)
  const onPersistSettingsRef = useRef(onPersistSettings)
  useEffect(() => {
    onRequestStopRef.current = onRequestStop
  }, [onRequestStop])
  useEffect(() => {
    onPersistSettingsRef.current = onPersistSettings
  }, [onPersistSettings])

  const setPlaybackStatus = useCallback((next) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const pauseForSwitch = useCallback((audio) => {
    if (!audio || audio.paused) return
    suppressPauseRef.current = true
    audio.pause()
  }, [])

  const revokeCache = useCallback(() => {
    if (cacheRef.current?.url) URL.revokeObjectURL(cacheRef.current.url)
    cacheRef.current = null
  }, [])

  const renderTrack = useCallback(
    async (info, { autoplay = false, resumeAt = 0, job } = {}) => {
      const audio = audioRef.current
      if (!audio) {
        setPlaybackStatus('error')
        setError('Playback is not available in this browser.')
        return
      }

      const cacheKey = trackCacheKey(info)
      let url
      let nextDuration

      if (cacheRef.current?.key === cacheKey) {
        url = cacheRef.current.url
        nextDuration = cacheRef.current.duration
      } else {
        setPlaybackStatus('preparing')
        const ring = sustainSeconds(info.settings.sustain)
        const tail = Math.max(1.4, getVoice(info.settings.sound).release + ring + 0.3)
        let buffer
        try {
          buffer = await synth.render(info.sequences, {
            tempo: info.settings.tempo,
            tail,
            voice: info.settings.sound,
            sustain: ring,
            metronome: info.settings.metronome,
          })
        } catch (err) {
          if (job !== jobRef.current) return
          console.error('Library audio preparation failed:', err)
          setPlaybackStatus('error')
          setError('Could not prepare this track for playback.')
          return
        }
        if (job !== jobRef.current) return
        const blob = audioBufferToWavBlob(buffer)
        url = URL.createObjectURL(blob)
        const previous = cacheRef.current
        cacheRef.current = { key: cacheKey, url, duration: buffer.duration }
        if (previous?.url && previous.url !== url) URL.revokeObjectURL(previous.url)
        nextDuration = buffer.duration
      }

      if (job !== jobRef.current) return
      durationRef.current = nextDuration
      setDuration(nextDuration)

      const at = clamp(resumeAt, 0, Math.max(nextDuration - 0.05, 0))
      if (audio.src !== url) {
        pauseForSwitch(audio)
        audio.src = url
        audio.load()
      }
      try {
        audio.currentTime = at
      } catch {
        /* metadata not ready yet */
      }
      setPosition(at)

      if (autoplay) {
        try {
          await audio.play()
          if (job !== jobRef.current) return
          setPlaybackStatus('playing')
        } catch {
          if (job !== jobRef.current) return
          setPlaybackStatus('ready')
        }
      } else {
        setPlaybackStatus('ready')
      }
    },
    [pauseForSwitch, setPlaybackStatus, synth]
  )

  const loadIndex = useCallback(
    async (targetIndex, { autoplay = false, endSilently = false, wrap = false, resumeAt = 0 } = {}) => {
      const list = queueRef.current
      if (!list.length) return
      const job = ++jobRef.current
      const startAt = clamp(targetIndex, 0, list.length - 1)

      let chosen = null
      for (let at = startAt; at < list.length; at++) {
        const info = sheetToTrack(list[at])
        if (!info.error) {
          chosen = { at, info }
          break
        }
      }
      if (!chosen && wrap) {
        for (let at = 0; at < startAt; at++) {
          const info = sheetToTrack(list[at])
          if (!info.error) {
            chosen = { at, info }
            break
          }
        }
      }
      if (!chosen) {
        if (endSilently) {
          setPlaybackStatus('ready')
          setPosition(durationRef.current)
        } else {
          setPlaybackStatus('error')
          setError('None of the sheets in this list can be played.')
        }
        return
      }

      indexRef.current = chosen.at
      setIndex(chosen.at)
      trackRef.current = chosen.info
      setTrack(chosen.info)
      setError(null)
      setPosition(0)
      setDuration(0)
      durationRef.current = 0
      await renderTrack(chosen.info, { autoplay, resumeAt, job })
    },
    [renderTrack, setPlaybackStatus]
  )

  const start = useCallback(
    (sheets, sheetId, { autoplay = true } = {}) => {
      const list = (Array.isArray(sheets) ? sheets : []).filter(
        (sheet) => sheet && typeof sheet.id === 'string' && typeof sheet.text === 'string'
      )
      if (!list.length) return
      const found = list.findIndex((sheet) => sheet.id === sheetId)
      onRequestStopRef.current?.()
      queueRef.current = list
      setQueue(list)
      void loadIndex(found >= 0 ? found : 0, { autoplay })
    },
    [loadIndex]
  )

  const play = useCallback(async () => {
    const audio = audioRef.current
    const current = statusRef.current
    if (!audio || current === IDLE || current === 'preparing' || current === 'error') return
    if (audio.duration && audio.currentTime >= audio.duration - 0.05) {
      try {
        audio.currentTime = 0
      } catch {
        /* no source */
      }
    }
    try {
      await audio.play()
      setPlaybackStatus('playing')
    } catch {
      setPlaybackStatus('ready')
    }
  }, [setPlaybackStatus])

  const pause = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    if (statusRef.current === 'playing') setPlaybackStatus('paused')
  }, [setPlaybackStatus])

  const stop = useCallback(() => {
    jobRef.current++
    setPlaybackStatus(IDLE)
    const audio = audioRef.current
    if (audio) {
      pauseForSwitch(audio)
      try {
        audio.removeAttribute('src')
        audio.load()
      } catch {
        /* nothing to release */
      }
    }
    revokeCache()
    queueRef.current = []
    indexRef.current = -1
    trackRef.current = null
    durationRef.current = 0
    setQueue([])
    setIndex(-1)
    setTrack(null)
    setExpanded(false)
    setPosition(0)
    setDuration(0)
    setError(null)
  }, [pauseForSwitch, revokeCache, setPlaybackStatus])

  const seek = useCallback((seconds) => {
    const audio = audioRef.current
    if (!audio) return
    const total =
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : durationRef.current
    const next = clamp(Number(seconds) || 0, 0, total || 0)
    try {
      audio.currentTime = next
    } catch {
      /* no source */
    }
    setPosition(next)
  }, [])

  const seekToNote = useCallback(
    (seqIndex, noteIndex) => {
      const current = trackRef.current
      const seq = current?.timeline?.[seqIndex]
      const note = seq?.notes?.find((entry) => entry.index === noteIndex)
      if (!note) return
      seek(note.start)
    },
    [seek]
  )

  const next = useCallback(() => {
    const list = queueRef.current
    if (!list.length || indexRef.current >= list.length - 1) return
    const shouldPlay = statusRef.current === 'playing' || statusRef.current === 'preparing'
    void loadIndex(indexRef.current + 1, { autoplay: shouldPlay, endSilently: true })
  }, [loadIndex])

  const prev = useCallback(() => {
    const audio = audioRef.current
    if (audio && audio.currentTime > 3) {
      seek(0)
      return
    }
    if (indexRef.current > 0) {
      void loadIndex(indexRef.current - 1, {
        autoplay: statusRef.current === 'playing',
        endSilently: true,
      })
    } else {
      seek(0)
    }
  }, [loadIndex, seek])

  const setRepeatOne = useCallback((value) => {
    const next = !!value
    repeatOneRef.current = next
    setRepeatOneState(next)
  }, [])

  const updateSettings = useCallback(
    (patch) => {
      const current = trackRef.current
      if (!current) return
      const merged = normalizePracticeSettings({ ...current.settings, ...(patch || {}) })
      const sheet = queueRef.current[indexRef.current]
      if (!sheet) return
      const updatedSheet = { ...sheet, settings: merged }
      queueRef.current = queueRef.current.map((entry, at) =>
        at === indexRef.current ? updatedSheet : entry
      )
      setQueue((items) => items.map((entry, at) => (at === indexRef.current ? updatedSheet : entry)))

      const info = sheetToTrack(updatedSheet)
      if (info.error) {
        setError(info.error)
        setPlaybackStatus('error')
        return
      }

      trackRef.current = info
      setTrack(info)
      setError(null)
      onPersistSettingsRef.current?.(info.sheetId, merged)

      const audio = audioRef.current
      const resumeAt = audio?.currentTime || 0
      const shouldPlay = statusRef.current === 'playing'
      const job = ++jobRef.current
      void renderTrack(info, { autoplay: shouldPlay, resumeAt, job })
    },
    [renderTrack, setPlaybackStatus]
  )

  const handleAudioPlay = useCallback(() => {
    suppressPauseRef.current = false
    setPlaybackStatus('playing')
  }, [setPlaybackStatus])

  const handleAudioPause = useCallback(() => {
    if (suppressPauseRef.current) {
      suppressPauseRef.current = false
      return
    }
    if (statusRef.current === 'playing') setPlaybackStatus('paused')
  }, [setPlaybackStatus])

  const handleAudioEnded = useCallback(() => {
    if (repeatOneRef.current) {
      const audio = audioRef.current
      if (audio) {
        try {
          audio.currentTime = 0
        } catch {
          /* no source */
        }
        void audio.play().catch(() => setPlaybackStatus('ready'))
      }
      return
    }
    const list = queueRef.current
    if (indexRef.current >= 0 && indexRef.current < list.length - 1) {
      void loadIndex(indexRef.current + 1, { autoplay: true, endSilently: true })
      return
    }
    setPlaybackStatus('ready')
    setPosition(durationRef.current)
  }, [loadIndex, setPlaybackStatus])

  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current
    if (audio) setPosition(audio.currentTime)
  }, [])

  const handleLoadedMetadata = useCallback(() => {
    const audio = audioRef.current
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      durationRef.current = audio.duration
      setDuration(audio.duration)
    }
  }, [])

  const handleAudioError = useCallback(() => {
    const audio = audioRef.current
    if (statusRef.current === IDLE || !audio?.src) return
    setPlaybackStatus('error')
    setError('This track could not be played.')
  }, [setPlaybackStatus])

  useEffect(() => {
    const audio = audioRef.current
    const cache = cacheRef.current
    const job = jobRef
    const suppress = suppressPauseRef
    return () => {
      job.current++
      if (audio) {
        suppress.current = true
        audio.pause()
      }
      if (cache?.url) URL.revokeObjectURL(cache.url)
    }
  }, [])

  const audioHandlers = useMemo(
    () => ({
      onPlay: handleAudioPlay,
      onPause: handleAudioPause,
      onEnded: handleAudioEnded,
      onTimeUpdate: handleTimeUpdate,
      onLoadedMetadata: handleLoadedMetadata,
      onError: handleAudioError,
    }),
    [
      handleAudioPlay,
      handleAudioPause,
      handleAudioEnded,
      handleTimeUpdate,
      handleLoadedMetadata,
      handleAudioError,
    ]
  )

  const mediaActions = useMemo(
    () => ({ play, pause, stop, next, prev, seek }),
    [play, pause, stop, next, prev, seek]
  )

  const noteIndexes = useMemo(() => {
    if (!track?.timeline?.length) return []
    return timelineAt(track.timeline, position).indexes
  }, [track, position])

  const active = status !== IDLE
  const nowPlaying = track
    ? { title: track.title, key: track.key, meterLabel: track.meterLabel }
    : null

  return {
    active,
    status,
    track,
    nowPlaying,
    queueLength: queue.length,
    index,
    position,
    duration,
    error,
    noteIndexes,
    canNext: index >= 0 && index < queue.length - 1,
    canPrev: index >= 0,
    audioRef,
    audioHandlers,
    mediaActions,
    start,
    play,
    pause,
    stop,
    next,
    prev,
    seek,
    seekToNote,
    expanded,
    openPlayer: () => setExpanded(true),
    closePlayer: () => setExpanded(false),
    repeatOne,
    setRepeatOne,
    updateSettings,
  }
}
