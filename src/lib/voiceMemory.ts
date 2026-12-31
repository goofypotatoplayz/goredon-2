import { VOICE_FRAME, VOICE_RATE } from './voiceCodec'

/** Louder than this is somebody talking, quieter for this long is the end of what they were saying */
const TALKING = 0.012, SILENCE = 0.42
const SHORTEST = 0.6, LONGEST = 3, KEPT = 4
interface Ear { frames: Float32Array[]; quiet: number; loud: number; phrases: Float32Array[] }

/**
 * What the Mimic has heard people say. A few short scraps of each voice, in this device's memory and nowhere else:
 * never saved, never sent, and gone as soon as they leave, are muted, or the room is not private any more.
 */
export class VoiceMemory {
  private ears = new Map<string, Ear>()

  /** One frame of somebody's voice, as it is heard */
  hear(id: string, frame: Float32Array) {
    let ear = this.ears.get(id)
    if (!ear) this.ears.set(id, ear = { frames: [], quiet: 0, loud: 0, phrases: [] })
    let energy = 0
    for (const v of frame) energy += v * v
    const seconds = frame.length / VOICE_RATE, talking = Math.sqrt(energy / Math.max(1, frame.length)) > TALKING
    if (!talking && !ear.frames.length) return
    ear.frames.push(frame.slice())
    if (talking) { ear.quiet = 0; ear.loud += seconds } else ear.quiet += seconds
    if (ear.quiet < SILENCE && ear.frames.length * seconds < LONGEST) return
    // A cough is not worth repeating
    if (ear.loud >= SHORTEST) { ear.phrases.push(join(ear.frames)); if (ear.phrases.length > KEPT) ear.phrases.shift() }
    ear.frames = []; ear.quiet = 0; ear.loud = 0
  }
  /** Something they said a while ago, or null if they have been quiet */
  recall(id: string | null, random: () => number = Math.random): Float32Array | null {
    const phrases = id === null ? undefined : this.ears.get(id)?.phrases
    return phrases?.length ? phrases[Math.min(phrases.length - 1, Math.floor(random() * phrases.length))] : null
  }
  /** Forgets everyone who may not be remembered */
  keepOnly(allowed: (id: string) => boolean) { for (const id of this.ears.keys()) if (!allowed(id)) this.ears.delete(id) }
  get size() { return this.ears.size }
}
/** Sticks a phrase together at an even loudness, with both ends eased so neither clicks */
function join(frames: readonly Float32Array[]) {
  const all = new Float32Array(frames.reduce((sum, f) => sum + f.length, 0))
  let at = 0, peak = 0
  for (const frame of frames) { all.set(frame, at); at += frame.length }
  for (const v of all) peak = Math.max(peak, Math.abs(v))
  const gain = peak > 0 ? Math.min(6, 0.8 / peak) : 0, edge = VOICE_FRAME / 4
  return all.map((v, i) => v * gain * Math.min(1, i / edge, (all.length - 1 - i) / edge))
}
