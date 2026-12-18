export default function SyntaxGuide({ compact = false }) {
  return (
    <div className={`syntax-guide${compact ? ' compact' : ''}`}>
      <p>
        Type tonic solfa on its own, or paste a full choir sheet with parts. The player
        updates as you type.
      </p>
      <dl>
        <dt>Notes</dt>
        <dd>
          <code>Do Re Mi Fa So La Ti</code> or letters <code>D R M F S L T</code>
        </dd>
        <dt>Sharps</dt>
        <dd>
          <code>Di Ri Fi Si Li</code> raise do, re, fa, so and la by a semitone.
        </dd>
        <dt>Flats</dt>
        <dd>
          <code>Ra Me Se Le Te</code> lower them by a semitone, so <code>Do Ra</code> is a
          falling semitone. They follow the key: in <code>Key: G</code> the key&apos;s F# is{' '}
          <code>Ti</code>, while <code>Fi</code> raises fa (C) to C#.
        </dd>
        <dt>Octave</dt>
        <dd>
          <code>Do&apos;</code> up one octave, <code>,Do</code> down one. Marks can repeat and
          combine.
        </dd>
        <dt>Rest</dt>
        <dd>
          <code>0</code> or <code>rest</code>.
        </dd>
        <dt>Longer notes</dt>
        <dd>
          Add dashes or a length: <code>Do-</code> is two beats, <code>Do---</code> is four, or
          write <code>Do(3)</code>.
        </dd>
        <dt>Eighths &amp; triplets</dt>
        <dd>
          Fractions: <code>Do(1/2)</code> is half a beat; <code>Do(1/3)</code> is a triplet.
        </dd>
        <dt>Split a beat</dt>
        <dd>
          A dot divides one beat in two: <code>Do.Re</code>. An empty side is a rest, so{' '}
          <code>.Do</code> and <code>Do.</code> start or end with half a beat of rest. Only one
          dot splits a beat.
        </dd>
        <dt>Slur</dt>
        <dd>
          Join notes sung to one syllable with an underscore: <code>Do_Re</code> or{' '}
          <code>Do _ Re</code>. The run is underlined and played legato; it can cross beats and
          bars.
        </dd>
        <dt>Key</dt>
        <dd>
          First line <code>Key: G</code> (also <code>tonic: D</code>, <code>1=F#</code>).
        </dd>
        <dt>Meter &amp; bars</dt>
        <dd>
          A line like <code>Meter: 4/4</code> (also <code>Time: 6/8</code>, a bare{' '}
          <code>4/4</code>, or <code>C</code>) sets the bar length. Split music with{' '}
          <code>|</code>: <code>Do Re | Mi Fa | So Do</code>. Bars must add up to the meter; a
          short pickup and a short final bar are allowed. A wrong bar names the part and counts
          the beats.
        </dd>
        <dt>Real choir sheet</dt>
        <dd>
          Paste a hymnal line: <code>{'{ m :- /m :r | d :- /s :- }'}</code>. Beat marks{' '}
          <code>:</code> and <code>/</code> split each bar into beats, <code>.</code> splits a
          beat, <code>_</code> slurs, <code>-</code> holds a beat, <code>0</code> rests, and{' '}
          <code>de fe se le lo ta</code> are chromatics. A subscript like <code>f₁</code> or{' '}
          <code>t₁</code> is an octave down. Title, lyric and composer lines are ignored; rows
          of a <code>{'{ }'}</code> block become Soprano, Alto, Tenor and Bass.
        </dd>
        <dt>Repeats</dt>
        <dd>
          <code>|: Do Re :|</code> plays the section twice. A <code>:|</code> with no{' '}
          <code>|:</code> repeats from the song start.
        </dd>
        <dt>First &amp; second endings</dt>
        <dd>
          <code>|: Do Re | 1. Mi Fa :| 2. So Do |</code> plays Do Re Mi Fa, then Do Re So Do.
          All parts must share the same bars and repeats.
        </dd>
        <dt>Metronome</dt>
        <dd>
          With a meter in the sheet, Metronome ticks each bar&apos;s downbeat while playing and
          recording.
        </dd>
        <dt>Practice</dt>
        <dd>
          Click a note in the score to play from there. Count-in gives one bar of clicks before
          playback, and Follow notes keeps the current note in view. Set A and B at the
          playhead to loop a section. Keyboard: <code>Space</code> play/pause, <code>R</code>{' '}
          repeat, <code>M</code> metronome, <code>A</code>/<code>B</code> set loop,{' '}
          <code>X</code> clear loop, arrow keys seek five seconds. Turn on{' '}
          <code>Type to play</code> under the piano to use your laptop keyboard:{' '}
          <code>Z X C V B N M</code> and <code>Q W E R T Y U</code> for white keys,{' '}
          <code>S D G H J</code> and <code>2 3 5 6 7</code> for black keys, <code>[</code> and{' '}
          <code>]</code> shift octaves. Hold <code>Shift</code> for a sustain pedal. Under{' '}
          <code>Live performance</code>, Layer adds a second sound and Split gives the bass
          zone its own sound; both affect live keys only, not song playback or WAV export.
        </dd>
        <dt>Parts</dt>
        <dd>
          Put <code>Bass</code>, <code>Tenor</code>, <code>Alto</code>, <code>Soprano</code> or{' '}
          <code>[Any Name]</code> on its own line, then its notes. Repeat a name to continue
          that voice on a new line.
        </dd>
        <dt>Voice octaves</dt>
        <dd>
          Soprano and Alto play at written pitch, Tenor an octave below and Bass two octaves
          below. Use <code>−</code>/<code>+</code> next to a voice to move just that one; the
          global Octave dropdown moves them all. Marks like <code>Do&apos;</code> still apply
          on top.
        </dd>
        <dt>Sound</dt>
        <dd>
          The Sound dropdown changes the instrument for playback, key taps and recorded WAV
          alike. Try Piano, Church Organ, Hymn Organ or Voice (ah).
        </dd>
        <dt>Repeat</dt>
        <dd>
          With Repeat on, the song keeps playing until Stop. Switching it off mid-song lets the
          current pass finish.
        </dd>
        <dt>Playback</dt>
        <dd>
          The audio track is prepared automatically before Play, then keeps playing when you
          switch tabs or lock the screen. Closing the tab stops it; Record WAV and Download
          keep a copy.
        </dd>
        <dt>Sustain</dt>
        <dd>
          Sustain adds ring-out after each note so chords keep sounding. Off leaves the
          instrument&apos;s own release alone; Long suits slow hymn singing.
        </dd>
      </dl>
    </div>
  )
}
