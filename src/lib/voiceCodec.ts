/** Voice sent through the room: telephone-style mono, small enough for the host to pass along. */
export const VOICE_RATE = 16000
/** 60 ms per packet */
export const VOICE_FRAME = 960
const BIAS = 0x84, CLIP = 32635

/** One byte per sample (mu-law): keeps quiet speech clear at half the size. */
export function encodeVoice(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(samples.length)
  for (let i = 0; i < samples.length; i++) {
    const value = Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767)
    const sign = value < 0 ? 0x80 : 0, size = Math.min(CLIP, Math.abs(value)) + BIAS
    const exponent = Math.max(0, 31 - Math.clz32(size) - 7)
    out[i] = ~(sign | exponent << 4 | (size >> exponent + 3 & 0x0f)) & 0xff
  }
  return out
}

export function decodeVoice(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const out = new Float32Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const byte = ~bytes[i] & 0xff, exponent = byte >> 4 & 7
    const size = ((byte & 0x0f) << 3 | BIAS) << exponent
    out[i] = (byte & 0x80 ? BIAS - size : size - BIAS) / 32768
  }
  return out
}

export interface VoicePacket {
  /** Only these players should hear it */
  to: string[]
  /** Counts up, so a packet arriving by two routes is played once */
  seq: number
  audio: Uint8Array
}

/** Other browsers send this, so check it before playing it or passing it on. */
export function readVoice(value: unknown): VoicePacket | null {
  const v = value as { to?: unknown; seq?: unknown; audio?: unknown } | null | undefined
  if (!v || typeof v.seq !== 'number' || !Number.isFinite(v.seq)) return null
  if (!Array.isArray(v.to) || v.to.length > 32 || !v.to.every(id => typeof id === 'string')) return null
  const audio = v.audio instanceof ArrayBuffer ? new Uint8Array(v.audio) : v.audio instanceof Uint8Array ? v.audio : null
  if (!audio || !audio.length || audio.length > VOICE_FRAME * 2) return null
  return { to: v.to as string[], seq: v.seq, audio }
}
