import type { Level } from './soundscape'

/** The only places with anything in the air when nobody is doing anything: the cargo ship, the surf shack, and the Clouds */
export type Aired = 'cargo' | 'shop' | 'clouds'

/**
 * WHAT SOME MAPS ARE LIKE TO STAND IN. One long loop to a map, under everything else in it. The Clouds have a recording of wind coming over a lake.
 * The other two are made here, out of noise. There used to be one of these for every map. People asked for them to go, so the rest are quiet.
 */
export const AIR_RATE = 16000
/** Seconds each of them goes on for before it comes round again */
export const AIR_LONG: Record<Exclude<Aired, 'clouds'>, number> = { shop: 30, cargo: 27 }
/** How loud each is against the machines and the footsteps. */
export const AIR_LOUD: Record<Aired, number> = { shop: 0.2, cargo: 0.24, clouds: 0.7 }
export const isAired = (level: Level): level is Aired => level in AIR_LOUD

interface Hiss { /** Keeps what is under this, and leaves out what is under that, in Hz */ under: number; over?: number; loud: number; /** Comes up and goes down this many times in the loop, and how much of it is left at the bottom */ swells?: number; least?: number; late?: number }
const TAU = Math.PI * 2

/** A loop being written. Whatever runs off the end of it comes back in at the beginning, so there is never a join. */
export class Tape {
  readonly left: Float32Array<ArrayBuffer>; readonly right: Float32Array<ArrayBuffer>; readonly length: number
  constructor(readonly seconds: number, readonly rate: number, readonly random: () => number) { this.length = Math.floor(seconds * rate); this.left = new Float32Array(this.length); this.right = new Float32Array(this.length) }
  /** Something a long way off going bang: all bottom, and a tail that takes its time */
  thud(at: number, loud: number, pan: number, dies = 1.6, dull = 0.03) {
    const { rate, length, random, left, right } = this, many = Math.floor(5 / dies * rate), first = Math.floor(at * rate), l = loud * Math.sqrt((1 - pan) / 2), r = loud * Math.sqrt((1 + pan) / 2); let low = 0, lower = 0
    for (let i = 0; i < many; i++) { const t = i / rate; low += (random() * 2 - 1 - low) * dull; lower += (low - lower) * dull; const v = (lower * 22 + Math.sin(TAU * (34 + 26 * Math.exp(-t * 7)) * t) * 0.5 * Math.exp(-t * 3)) * Math.exp(-t * dies) * Math.min(1, t * 60) * Math.min(1, (many - i) / 900), n = (first + i) % length; left[n] += v * l; right[n] += v * r }
  }
  hiss({ under, over = 0, loud, swells = 0, least = 0, late = 0 }: Hiss) {
    const { rate, length, random } = this, blend = Math.floor(rate * 1.5), cut = 1 - Math.exp(-TAU * under / rate), keep = over ? 1 - Math.exp(-TAU * over / rate) : 0
    for (const [side, out] of [this.left, this.right].entries()) {
      let a = 0, b = 0, c = 0; const raw = new Float32Array(length + blend)
      for (let i = 0; i < raw.length; i++) { a += (random() * 2 - 1 - a) * cut; b += (a - b) * cut; c += (b - c) * keep; raw[i] = b - c }
      for (let i = 0; i < length; i++) { const k = i < blend ? i / blend : 1, v = i < blend ? raw[i] * Math.sqrt(k) + raw[length + i] * Math.sqrt(1 - k) : raw[i]; out[i] += v * loud * (swells ? least + (1 - least) * (0.5 + 0.5 * Math.sin(TAU * swells * i / length + late + side * 0.7)) ** 2 : 1) }
    }
  }
}

/** Nothing in here has a tune, a note or a beep in it. It is air, being moved about, and things a long way off falling over. */
const SCORES: Record<keyof typeof AIR_LONG, (t: Tape) => Generator<void>> = {
  // The core, going round like something with a pulse
  *cargo(t) { for (let i = 0; i < 18; i++) { t.thud(i * 1.5, 0.34, i % 2 ? 0.2 : -0.2, 3.4); yield } t.hiss({ under: 130, loud: 1.0, swells: 2, least: 0.4 }) },
  // The sea, on the other side of a thin wall
  *shop(t) { t.hiss({ under: 520, over: 90, loud: 0.7, swells: 4, least: 0.2 }); yield; t.hiss({ under: 2600, over: 900, loud: 0.3, swells: 4, least: 0.02, late: 1.1 }); yield; t.hiss({ under: 90, loud: 0.4 }); yield; t.hiss({ under: 1200, loud: 0.02 }) },
}
/** Writes one out, a bit at a time, so that nothing else has to stop for it. What comes out at the end is as loud as the rest of them. */
export function* drawAir(level: keyof typeof AIR_LONG, rate = AIR_RATE, random: () => number = Math.random): Generator<void, readonly [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]> {
  const tape = new Tape(AIR_LONG[level], rate, random); yield* SCORES[level](tape)
  let sum = 0; for (let i = 0; i < tape.length; i++) sum += tape.left[i] ** 2 + tape.right[i] ** 2
  const gain = 0.16 / Math.max(1e-6, Math.sqrt(sum / tape.length / 2)); yield
  for (const side of [tape.left, tape.right]) for (let i = 0; i < side.length; i++) side[i] = Math.tanh(side[i] * gain * 1.1) / 1.1
  return [tape.left, tape.right]
}

const ready = new Map<Aired, Promise<AudioBuffer | null>>()
const breath = () => new Promise<void>(resolve => { setTimeout(resolve, 0) })
/** Seconds of the recording's end that play over its beginning, so the wind never stops to start again */
const JOIN = 3
async function wind(ctx: AudioContext): Promise<AudioBuffer> {
  const reply = await fetch('/audio/wind-lake.mp3'); if (!reply.ok) throw new Error(String(reply.status))
  const raw = await ctx.decodeAudioData(await reply.arrayBuffer()), long = raw.duration - JOIN, off = new OfflineAudioContext(2, Math.floor(long * 32000), 32000)
  for (const [from, rises] of [[0, true], [long, false]] as const) { const node = off.createBufferSource(), gain = off.createGain(); node.buffer = raw; for (let i = 0; i <= 24; i++) gain.gain.linearRampToValueAtTime(Math.sin((rises ? i : 24 - i) / 24 * Math.PI / 2), i / 24 * JOIN); node.connect(gain).connect(off.destination); node.start(0, from) }
  // Brought to about as loud as everywhere else, whatever it was recorded at, with the worst of the gusts rounded off
  const made = await off.startRendering(), sides = [made.getChannelData(0), made.getChannelData(1)]; let sum = 0; for (const side of sides) for (const v of side) sum += v * v
  const gain = Math.min(16, 0.12 / Math.max(1e-4, Math.sqrt(sum / made.length / 2))); for (const side of sides) for (let i = 0; i < side.length; i++) side[i] = Math.tanh(side[i] * gain)
  return made
}
/** The loop for a map. Kept once it has been made, because somebody is sure to come back. */
export function airOf(ctx: AudioContext, level: Aired): Promise<AudioBuffer | null> {
  let job = ready.get(level); if (job) return job
  job = (async () => {
    if (level === 'clouds') return wind(ctx)
    const work = drawAir(level); let from = performance.now(), step = work.next()
    while (!step.done) { if (performance.now() - from > 5) { await breath(); from = performance.now() } step = work.next() }
    const buffer = ctx.createBuffer(2, step.value[0].length, AIR_RATE); step.value.forEach((side, i) => buffer.copyToChannel(side, i)); return buffer
  })().catch(() => { ready.delete(level); return null })
  ready.set(level, job); return job
}
