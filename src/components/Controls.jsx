import PlayerTransport from './PlayerTransport.jsx'
import PracticeBar from './PracticeBar.jsx'

export default function Controls({
  canPlay,
  isPlaying,
  mediaPlayback,
  preparing,
  onPlay,
  onStop,
  isPaused,
  onPause,
  progress,
  duration,
  onSeek,
  autoFollow,
  onAutoFollow,
  countIn,
  onCountIn,
  loopRange,
  onSetLoopStart,
  onSetLoopEnd,
  onClearLoop,
  tempo,
  onTempo,
  rendering,
  repeat,
  onRepeat,
  metronome,
  onMetronome,
  meter,
  canRecord,
  onRecord,
  wavUrl,
  wavName,
  onExportMidi,
}) {
  return (
    <div className="player-controls">
      <PlayerTransport
        canPlay={canPlay}
        isPlaying={isPlaying}
        isPaused={isPaused}
        mediaPlayback={mediaPlayback}
        preparing={preparing}
        progress={progress}
        duration={duration}
        onPlay={onPlay}
        onPause={onPause}
        onStop={onStop}
        onSeek={onSeek}
        tempo={tempo}
        onTempo={onTempo}
        canRecord={canRecord}
        onRecord={onRecord}
        rendering={rendering}
        wavUrl={wavUrl}
        wavName={wavName}
        onExportMidi={onExportMidi}
      />
      <PracticeBar
        mediaPlayback={mediaPlayback}
        duration={duration}
        meter={meter}
        repeat={repeat}
        metronome={metronome}
        countIn={countIn}
        autoFollow={autoFollow}
        loopRange={loopRange}
        onRepeat={onRepeat}
        onMetronome={onMetronome}
        onCountIn={onCountIn}
        onAutoFollow={onAutoFollow}
        onSetLoopStart={onSetLoopStart}
        onSetLoopEnd={onSetLoopEnd}
        onClearLoop={onClearLoop}
      />
    </div>
  )
}

