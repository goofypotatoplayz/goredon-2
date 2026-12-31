import type { Object3D } from 'three'
import type { BuddyNow } from './buddy'
import type { Trick } from './busToys'
import type { Tipple } from './multiplayer'

/** What this player is doing with the things they wear, for everybody else to be told about */
export const toys = {
  /** The hand the bass is in, or undefined while it is on their back */
  playing: undefined as 'left' | 'right' | undefined,
  /** Goes up with every note, 0 to 255. Everybody plays the same riff, so this is all they need to hear the same note. */
  notes: 0,
  blowing: false,
  /** A trigger is down in a Molten glove */
  glowing: false,
  /** The hand the anchor fidget is in, or undefined while it is on their arm */
  fidget: undefined as 'left' | 'right' | undefined,
  /** The hand a Toy Monster is in, or undefined while it is holding on to their arm */
  pocket: undefined as 'left' | 'right' | undefined,
  /** Where it has flown off to, while it has */
  flown: undefined as [number, number, number] | undefined,
  /** Where Baby Apex has got to, while he is not on their shoulder */
  buddy: undefined as BuddyNow | undefined,
  /** Whichever of the bottle and the cup is in a hand, or undefined while both are on their belt */
  tipple: undefined as Tipple | undefined,
  /** The toy bus or the ticket puncher, if either is in a hand */
  trick: undefined as Trick | undefined,
  /** Which controllers have hold of him, and so are no use for anything else */
  cuddling: [false, false] as [boolean, boolean],
  /** Where this player's own left hand is on a flat screen, for standing something in */
  palm: null as Object3D | null,
}
/** Semitones above a low E. It is the only song anybody aboard knows. */
const RIFF = [0, 0, 12, 0, 3, 5, 0, 10, 0, 0, 12, 0, 6, 5, 3, 1]
export const noteOf = (notes: number) => RIFF[notes % RIFF.length]

/** A plucked string: a burst of noise going round and round, losing its edges every time. `hertz` is how often it comes round. */
export function pluck(hertz: number, seconds: number, rate: number, random = Math.random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(seconds * rate)), long = rate / hertz, size = Math.ceil(long) + 2, loop = new Float32Array(size)
  let dull = 0
  // Fingers, not a pick: the noise starts out soft
  for (let i = 0; i < size; i++) { dull += (random() * 2 - 1 - dull) * 0.32; loop[i] = dull }
  let before = 0, peak = 0
  for (let i = 0; i < out.length; i++) {
    // Read from exactly one length ago, between samples, or low notes come out flat
    const back = i - long, whole = Math.floor(back), part = back - whole, at = (n: number) => n < 0 ? loop[(n + size * 4) % size] : out[n]
    const heard = back < 0 ? loop[i % size] : at(whole) * (1 - part) + at(whole + 1) * part
    out[i] = (heard * 0.62 + before * 0.38) * 0.9985; before = heard
    peak = Math.max(peak, Math.abs(out[i]))
  }
  const ease = rate * 0.03
  for (let i = 0; i < out.length; i++) out[i] = out[i] / (peak || 1) * Math.min(1, i / (rate * 0.002), (out.length - i) / ease)
  return out
}
