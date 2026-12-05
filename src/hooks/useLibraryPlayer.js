import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Synth } from '../audio/Synth.js'
import { getVoice, sustainSeconds } from '../audio/voices.js'
import { audioBufferToWavBlob } from '../audio/wav.js'
import { sheetToTrack } from '../lib/libraryTrack.js'

const IDLE = 'idle'

/**
 * A playback session for the saved-sheet library, independent of the editor.
 *
 * It renders one track at a time to a WAV the browser treats as real media, so
 * playback keeps going when the tab is hidden or the screen locks. The queue is
 * a snapshot of the sheets shown when playback started; Previous/Next and
 * auto-advance walk that snapshot, skipping sheets that cannot be read.
 */
export default function useLibraryPlayer({ onRequestStop } = {}) {
  const [synth] = useState(() => new Synth())
  const [queue, setQueue] = useState([])
  const [index, setIndex] = useState(-1)
  const [track, setTrack] = useState(null)
  const [status, setStatus] = useState(IDLE)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState(null)

  const audioRef = useRef(null)
  const queueRef = useRef([])
  const indexRef = useRef(-1)
  const trackRef = useRef(null)
  const statusRef = useRef(IDLE)
  const durationRef = useRef(0)
  const suppressPauseRef = useRef(false)
  const jobRef = useRef(0)
  const cacheRef = useRef(null)
  const onRequestStopRef = useRef(onRequestStop)
  useEffect(() => {
    onRequestStopRef.current = onRequestStop
  }, [onRequestStop])

  const setPlaybackStatus = useCallback((next) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const pauseForSwitch = useCallback((audio) => {
    if (!audio || audio.paused) return
    suppressPauseRef.current = true
    audio.pause()
  }, [])

  const loadIndex = useCallback(
    async (targetIndex, { autoplay = false, endSilently = false, wrap = false } = {}) => {
      const list = queueRef.current
      if (!list.length) return
      const job = ++jobRef.current
      const startAt = Math.max(0, Math.min(targetIndex, list.length - 1))

      // Find the first readable sheet at or after the target. A broken sheet
      // should not stall the queue.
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

      const { at, info } = chosen
      indexRef.current = at
      setIndex(at)
      trackRef.current = info
      setTrack(info)
      setError(null)
      setPosition(0)
      setDuration(0)
      durationRef.current = 0

      const audio = audioRef.current
      if (!audio) {
        setPlaybackStatus('error')
        setError('Playback is not available in this browser.')
        return
      }

      const cacheKey = JSON.stringify({
        id: info.sheetId,
        key: info.key,
        parts: info.activeParts,
        settings: info.settings,
      })

      let url
      if (cacheRef.current?.key === cacheKey) {
        url = cacheRef.current.url
        durationRef.current = cacheRef.current.duration
        setDuration(cacheRef.current.duration)
        setPlaybackStatus('ready')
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
        if (cacheRef.current?.url) URL.revokeObjectURL(cacheRef.current.url)
        cacheRef.current = { key: cacheKey, url, duration: buffer.duration }
        durationRef.current = buffer.duration
        setDuration(buffer.duration)
        setPlaybackStatus('ready')
      }

      if (job !== jobRef.current) return
      if (audio.src !== url) {
        pauseForSwitch(audio)
        audio.src = url
        audio.load()
      }
      try {
        audio.currentTime = 0
      } catch {
        /* metadata is not ready yet */
      }

      if (autoplay) {
        try {
          await audio.play()
          if (job !== jobRef.current) return
          setPlaybackStatus('playing')
        } catch {
          // Autoplay was blocked (common on iOS after a long render). The bar
          // shows Play, and the next tap is a real user gesture.
          if (job !== jobRef.current) return
          setPlaybackStatus('ready')
        }
      }
    },
    [pauseForSwitch, setPlaybackStatus, synth]
  )

  const start = useCallback(
    (sheets, sheetId) => {
      const list = (Array.isArray(sheets) ? sheets : []).filter(
        (sheet) => sheet && typeof sheet.id === 'string' && typeof sheet.text === 'string'
      )
      if (!list.length) return
      const found = list.findIndex((sheet) => sheet.id === sheetId)
      onRequestStopRef.current?.()
      queueRef.current = list
      setQueue(list)
      void loadIndex(found >= 0 ? found : 0, { autoplay: true })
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
    if (cacheRef.current?.url) URL.revokeObjectURL(cacheRef.current.url)
    cacheRef.current = null
    queueRef.current = []
    indexRef.current = -1
    trackRef.current = null
    durationRef.current = 0
    setQueue([])
    setIndex(-1)
    setTrack(null)
    setPosition(0)
    setDuration(0)
    setError(null)
  }, [pauseForSwitch, setPlaybackStatus])

  const seek = useCallback((seconds) => {
    const audio = audioRef.current
    if (!audio) return
    const total =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : durationRef.current
    const next = Math.max(0, Math.min(Number(seconds) || 0, total || 0))
    try {
      audio.currentTime = next
    } catch {
      /* no source */
    }
    setPosition(next)
  }, [])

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
  }
}
