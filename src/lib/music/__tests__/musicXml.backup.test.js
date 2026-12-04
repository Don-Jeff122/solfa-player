import { describe, expect, it } from 'vitest'
import { parseMusicXml } from '../musicXml.js'

function measure(nodes, number = '1', attrs = '') {
  return `<measure number="${number}">${attrs}${nodes}</measure>`
}

describe('MusicXML backup/forward', () => {
  it('keeps voices aligned when a measure uses backup', () => {
    const xml = `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>Soprano</part-name></score-part></part-list><part id="P1">${measure(
      '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' +
        '<note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>' +
        '<backup><duration>4</duration></backup>' +
        '<note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><voice>2</voice><type>half</type></note>' +
        '<note><pitch><step>B</step><octave>4</octave></pitch><duration>2</duration><voice>2</voice><type>half</type></note>'
    )}</part></score-partwise>`
    const score = parseMusicXml(xml)
    const notes = score.parts
      .flatMap((p) => p.measures[0].notes.map((n) => [n.pitch.step, n.onset, n.duration, p.voice]))
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    expect(notes).toEqual([
      ['A', 0, 2, '2'],
      ['C', 0, 4, '1'],
      ['B', 2, 2, '2'],
    ])
  })
})
