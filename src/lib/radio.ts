import { getAudio, speakers } from './audioOutput'

/**
 * THE RADIO. Every tune there is in the game, out of a speaker the size of a biscuit, in anything with wheels.
 *
 * It is a broadcast: everybody listening to the same station hears the same bit of it at the same time, whoever's car it is coming out
 * of and whenever they turned it on. So there is one player to a station, and one speaker to a car.
 */
export const TUNES = [
  { name: 'Colossal FM', what: 'Brain Empty', src: '/audio/brain-empty.mp3' },
  { name: 'Sand 106', what: 'Synth Kobra', src: '/audio/synth-kobra.mp3' },
  { name: 'The Boiler Room', what: 'the ship, humming', src: '/audio/ship-ambient.mp3' },
  { name: 'Ledge Radio', what: 'the easy climb', src: '/audio/challenge-easy.mp3' },
  { name: 'Hard Shoulder', what: 'the hard climb', src: '/audio/challenge-hard.mp3' },
  { name: 'Radio Impossible', what: 'the other climb', src: '/audio/challenge-impossible.mp3' },
] as const
/** Off is nothing, and then there is one for each of those */
export const STATIONS = TUNES.length
export const tuneOf = (on: number) => TUNES[on - 1] ?? null
/** What a cheap speaker lets through, and how hard it is being asked to. Nothing under 380, nothing over 3300, and a lump in the middle. */
export const SPEAKER = { low: 380, high: 3300, lump: 1500, by: 8, hard: 3.2, hiss: 0.012 } as const
/** How far into a tune that long everybody is by now */
export const bitOf = (now: number, length: number) => Number.isFinite(length) && length > 1 ? now / 1000 % length : 0
const bent = (hard: number) => { const curve = new Float32Array(1025); for (let i = 0; i < curve.length; i++) { const v = i / 512 - 1; curve[i] = Math.tanh(v * hard) / Math.tanh(hard) } return curve }
let hiss: AudioBuffer | null = null
/** What is on when nothing is: air, with a crackle in it */
const air = (ctx: AudioContext) => { if (hiss) return hiss; hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); let pop = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 0.00022) pop = (Math.random() - 0.5) * 5; pop *= 0.985; d[i] = (Math.random() - 0.5) * 1.2 + pop } return hiss }
interface Station { tape: HTMLAudioElement; out: GainNode; wants: number; set: number }
const stations = new Map<number, Station>()
function station(ctx: AudioContext, on: number): Station | null {
  const had = stations.get(on), tune = tuneOf(on); if (had || !tune) return had ?? null
  const tape = new Audio(tune.src); tape.loop = true; tape.preload = 'auto'; const from = ctx.createMediaElementSource(tape), one = ctx.createGain(), low = ctx.createBiquadFilter(), low2 = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), high2 = ctx.createBiquadFilter(), lump = ctx.createBiquadFilter(), edge = ctx.createWaveShaper(), out = ctx.createGain()
  // One speaker, so one side of it
  one.channelCount = 1; one.channelCountMode = 'explicit'; one.gain.value = 0.9; low.type = low2.type = 'highpass'; low.frequency.value = low2.frequency.value = SPEAKER.low; high.type = high2.type = 'lowpass'; high.frequency.value = high2.frequency.value = SPEAKER.high; lump.type = 'peaking'; lump.frequency.value = SPEAKER.lump; lump.Q.value = 0.9; lump.gain.value = SPEAKER.by; edge.curve = bent(SPEAKER.hard)
  from.connect(one).connect(low).connect(low2).connect(lump).connect(edge).connect(high).connect(high2).connect(out)
  const made: Station = { tape, out, wants: 0, set: 0 }; stations.set(on, made); return made
}
/** A place with a radio in it: what it is tuned to, and how loud it is from here, 0 to 1 */
export interface Set { at: { x: number; y: number; z: number }; on: number; loud: number }
interface Speaker { panner: PannerNode; level: GainNode; hiss: AudioBufferSourceNode; air: GainNode; on: number }
/** Every radio anybody can hear. Told about all of them every frame, and sorts out which of them are worth it. */
export class Radios {
  private readonly made = new Map<string, Speaker>()
  update(sets: ReadonlyMap<string, Set>) {
    const ctx = getAudio(); if (!ctx) return; const now = ctx.currentTime; for (const s of stations.values()) s.wants = 0
    for (const [key, set] of sets) {
      if (!set.on || set.loud < 0.02) { this.drop(key); continue } let one = this.made.get(key); if (!one) this.made.set(key, one = this.speaker(ctx)); const s = station(ctx, set.on); if (!s) continue; s.wants++
      if (one.on !== set.on) { stations.get(one.on)?.out.disconnect(one.level); s.out.connect(one.level); one.on = set.on; one.air.gain.cancelScheduledValues(now); one.air.gain.setValueAtTime(0.3, now); one.air.gain.setTargetAtTime(SPEAKER.hiss, now + 0.16, 0.09) }
      one.panner.positionX.value = set.at.x; one.panner.positionY.value = set.at.y; one.panner.positionZ.value = set.at.z; one.level.gain.setTargetAtTime(set.loud * 0.62, now, 0.08)
    }
    for (const key of [...this.made.keys()]) if (!sets.has(key)) this.drop(key)
    for (const s of stations.values()) { const { tape } = s; if (s.wants && tape.paused) { const at = bitOf(Date.now(), tape.duration); if (at) tape.currentTime = at; void tape.play().catch(() => {}) } else if (s.wants && tape.duration && performance.now() - s.set > 4000) { s.set = performance.now(); const off = bitOf(Date.now(), tape.duration) - tape.currentTime; if (Math.abs(off) > 0.6 && Math.abs(off) < tape.duration - 1) tape.currentTime = bitOf(Date.now(), tape.duration) } else if (!s.wants && !tape.paused) tape.pause() }
  }
  private speaker(ctx: AudioContext): Speaker { const panner = ctx.createPanner(), level = ctx.createGain(), noise = ctx.createBufferSource(), gain = ctx.createGain(), tin = ctx.createBiquadFilter(); panner.panningModel = 'equalpower'; panner.rolloffFactor = 0; level.gain.value = 0; noise.buffer = air(ctx); noise.loop = true; tin.type = 'bandpass'; tin.frequency.value = 1900; tin.Q.value = 0.5; gain.gain.value = 0; noise.connect(tin).connect(gain).connect(level).connect(panner).connect(speakers(ctx)); noise.start(); return { panner, level, hiss: noise, air: gain, on: 0 } }
  private drop(key: string) { const one = this.made.get(key), ctx = getAudio(); if (!one) return; this.made.delete(key); if (ctx) one.level.gain.setTargetAtTime(0, ctx.currentTime, 0.04); const from = stations.get(one.on)?.out; setTimeout(() => { try { from?.disconnect(one.level); one.hiss.stop() } catch { /* Already off */ } one.level.disconnect(); one.panner.disconnect() }, 260) }
  stop() { for (const key of [...this.made.keys()]) this.drop(key); setTimeout(() => { if (!this.made.size) for (const s of stations.values()) s.tape.pause() }, 300) }
}
