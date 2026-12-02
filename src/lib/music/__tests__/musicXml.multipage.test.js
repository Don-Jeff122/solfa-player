import { describe, expect, it } from 'vitest'
import { parseMusicXml } from '../musicXml.js'

function partBody(id, step, octave, measureStart = 1) {
  const m1 = `<measure number="${measureStart}">${measureStart === 1 ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' : ''}<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note></measure>`
  const m2 = `<measure number="${measureStart + 1}"><note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note></measure>`
  return `<part id="${id}">${m1}${m2}</part>`
}

describe('MusicXML repeated SATB groups', () => {
  it('merges repeated 4-part SATB groups into continuing voices', () => {
    const xml = `<?xml version="1.0"?><score-partwise><part-list>
      <score-part id="P1"><part-name>Soprano</part-name></score-part>
      <score-part id="P2"><part-name>Alto</part-name></score-part>
      <score-part id="P3"><part-name>Tenor</part-name></score-part>
      <score-part id="P4"><part-name>Bass</part-name></score-part>
      <score-part id="P5"><part-name>Soprano</part-name></score-part>
      <score-part id="P6"><part-name>Alto</part-name></score-part>
      <score-part id="P7"><part-name>Tenor</part-name></score-part>
      <score-part id="P8"><part-name>Bass</part-name></score-part>
    </part-list>
      ${partBody('P1','C',5,1)}${partBody('P2','G',4,1)}${partBody('P3','E',4,1)}${partBody('P4','C',3,1)}
      ${partBody('P5','D',5,1)}${partBody('P6','A',4,1)}${partBody('P7','F',4,1)}${partBody('P8','D',3,1)}
    </score-partwise>`
    const score = parseMusicXml(xml)
    expect(score.parts.map((p) => p.name)).toEqual(['Soprano','Alto','Tenor','Bass'])
    expect(score.parts[0].measures).toHaveLength(4)
    expect(score.parts[0].measures.map((m) => m.number)).toEqual(['1','2','3','4'])
    expect(score.parts[0].measures[2].notes[0].pitch.step).toBe('D')
    expect(score.warnings.join(' ')).toMatch(/merged them into continuing/i)
  })
})
