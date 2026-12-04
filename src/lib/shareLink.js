import { defaultPracticeSettings, normalizePracticeSettings, practiceSettingsFromState } from './practiceSettings.js'

export const MAX_SHARE_HASH_CHARS = 8000
const PREFIX = 'share='

function toBase64Url(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(str) {
  const normalized = String(str || '').replace(/-/g, '+').replace(/_/g, '/')
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + pad)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function deflateRaw(bytes) {
  if (typeof CompressionStream !== 'function') return null
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'function') return null
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

function compactSettings(settings) {
  if (!settings || typeof settings !== 'object') return undefined
  const normalized = practiceSettingsFromState(settings)
  const defaults = defaultPracticeSettings()
  const out = {}
  for (const [key, value] of Object.entries(normalized)) {
    if (JSON.stringify(value) !== JSON.stringify(defaults[key])) out[key] = value
  }
  return Object.keys(out).length ? out : undefined
}

export async function encodeSharePayload({ text = '', name = '', settings = null, maxHashChars = MAX_SHARE_HASH_CHARS } = {}) {
  const bodyText = String(text ?? '')
  if (!bodyText.trim()) return { ok: false, error: 'There is no sheet to share.' }

  const payload = { v: 1, t: bodyText }
  const trimmedName = String(name ?? '').trim()
  if (trimmedName) payload.n = trimmedName
  const compact = compactSettings(settings)
  if (compact) payload.s = compact

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload))
  const compressed = await deflateRaw(jsonBytes)
  const useCompressed = compressed && compressed.length < jsonBytes.length
  const encoded = `${useCompressed ? 'd' : 'u'}.${toBase64Url(useCompressed ? compressed : jsonBytes)}`
  const hash = `#${PREFIX}${encoded}`
  if (hash.length > maxHashChars) {
    return { ok: false, error: 'This sheet is too large to share as a link.' }
  }
  return { ok: true, hash }
}

export async function decodeShareHash(hash = '') {
  const raw = String(hash || '').replace(/^#/, '')
  if (!raw.startsWith(PREFIX)) return null
  const value = raw.slice(PREFIX.length)
  const dot = value.indexOf('.')
  if (dot < 1) return { ok: false, error: 'This share link is invalid.' }
  const encoding = value.slice(0, dot)
  const body = value.slice(dot + 1)
  if (!body) return { ok: false, error: 'This share link is invalid.' }

  let bytes
  try {
    bytes = fromBase64Url(body)
  } catch {
    return { ok: false, error: 'This share link is invalid.' }
  }

  let jsonBytes = bytes
  if (encoding === 'd') {
    const inflated = await inflateRaw(bytes)
    if (!inflated) return { ok: false, error: 'This share link cannot be opened in this browser.' }
    jsonBytes = inflated
  } else if (encoding !== 'u') {
    return { ok: false, error: 'This share link is invalid.' }
  }

  let payload
  try {
    payload = JSON.parse(new TextDecoder().decode(jsonBytes))
  } catch {
    return { ok: false, error: 'This share link is invalid.' }
  }

  if (!payload || payload.v !== 1 || typeof payload.t !== 'string') {
    return { ok: false, error: 'This share link is invalid.' }
  }

  return {
    ok: true,
    text: payload.t,
    name: typeof payload.n === 'string' ? payload.n : '',
    settings: payload.s ? normalizePracticeSettings(payload.s) : null,
  }
}

export function shareUrlFromHash(hash, locationLike = globalThis.location) {
  if (!locationLike) return hash
  return `${locationLike.origin}${locationLike.pathname}${locationLike.search}${hash}`
}

export function clearShareHash(locationLike = globalThis.location, historyLike = globalThis.history) {
  if (!locationLike || !historyLike?.replaceState) return
  const next = `${locationLike.pathname}${locationLike.search}`
  historyLike.replaceState(null, '', next)
}
