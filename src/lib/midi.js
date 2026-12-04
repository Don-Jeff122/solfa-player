function pushVarLen(out, value) {
  let v = Math.max(0, Math.floor(value))
  let buffer = v & 0x7f
  const bytes = []
  while ((v >>= 7)) {
    buffer <<= 8
    buffer |= 0x80 | (v & 0x7f)
  }
  while (true) {
    bytes.push(buffer & 0xff)
    if (buffer & 0x80) buffer >>= 8
    else break
  }
  out.push(...bytes)
}

function pushBytes(out, ...bytes) { out.push(...bytes) }
function pushMeta(out, delta, type, data) { pushVarLen(out, delta); pushBytes(out, 0xff, type); pushVarLen(out, data.length); out.push(...data) }

function u16(n) { return [(n >> 8) & 0xff, n & 0xff] }
function u32(n) { return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff] }

function buildTrack(events) {
  const out = []
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order)
  let last = 0
  for (const ev of sorted) {
    const delta = Math.max(0, ev.tick - last)
    last = ev.tick
    if (ev.meta) pushMeta(out, delta, ev.meta.type, ev.meta.data)
    else { pushVarLen(out, delta); out.push(...ev.data) }
  }
  return out
}

function tempoData(tempo) {
  const mpqn = Math.max(1, Math.round(60000000 / Math.max(1, tempo || 90)))
  return [(mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff]
}

function timeSigData(meter) {
  const num = Math.max(1, meter?.num || 4)
  let den = Math.max(1, meter?.den || 4)
  let pow = 0
  while (den > 1 && pow < 8) { den /= 2; pow += 1 }
  return [num, pow, 24, 8]
}

export function buildMidiFile({ sequences = [], tempo = 90, meter = null, title = 'Solfa sheet', ppq = 480 } = {}) {
  const tracks = []
  const conductor = []
  conductor.push({ tick: 0, order: 0, meta: { type: 0x03, data: [...new TextEncoder().encode(String(title || 'Solfa sheet'))] } })
  conductor.push({ tick: 0, order: 1, meta: { type: 0x51, data: tempoData(tempo) } })
  conductor.push({ tick: 0, order: 2, meta: { type: 0x58, data: timeSigData(meter) } })
  conductor.push({ tick: 0, order: 9999, meta: { type: 0x2f, data: [] } })
  tracks.push(buildTrack(conductor))

  sequences.forEach((seq, index) => {
    const channel = index % 16
    const events = []
    events.push({ tick: 0, order: 0, meta: { type: 0x03, data: [...new TextEncoder().encode(String(seq.name || `Part ${index + 1}`))] } })
    let tick = 0
    for (const note of seq.notes || []) {
      const dur = Math.max(1, Math.round((note.beats || 0) * ppq))
      if (Number.isInteger(note.midi) && note.midi >= 0 && note.midi <= 127) {
        events.push({ tick, order: 1, data: [0x90 | channel, note.midi, 80] })
        events.push({ tick: tick + dur, order: 2, data: [0x80 | channel, note.midi, 64] })
      }
      tick += dur
    }
    events.push({ tick, order: 9999, meta: { type: 0x2f, data: [] } })
    tracks.push(buildTrack(events))
  })

  const chunks = []
  chunks.push(...[0x4d,0x54,0x68,0x64], ...u32(6), ...u16(1), ...u16(tracks.length), ...u16(ppq))
  for (const tr of tracks) {
    chunks.push(...[0x4d,0x54,0x72,0x6b], ...u32(tr.length), ...tr)
  }
  return new Uint8Array(chunks)
}

export function midiBlobFromSequences(opts) {
  return new Blob([buildMidiFile(opts)], { type: 'audio/midi' })
}

export function midiFilename(key, parts, allSelected) {
  const slug = allSelected
    ? 'all'
    : parts.length
      ? parts.map((name) => name.toLowerCase().replace(/\s+/g, '-')).join('-')
      : 'none'
  return `solfa-${key}-major-${slug}.mid`
}


