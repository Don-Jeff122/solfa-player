import { describe, expect, it } from 'vitest'
import { parseMusicXml } from '../musicXml.js'

describe('MusicXML alignment warnings', () => {
  it('warns when a measure is shorter than the time signature', () => {
    const xml = `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>S</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type></note></measure></part></score-partwise>`
    const score = parseMusicXml(xml)
    expect(score.warnings.join(' ')).toMatch(/2 beats found but time signature expects 4/i)
  })
})
