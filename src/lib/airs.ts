import type { Level } from './soundscape'

/** Everywhere but dinner, which has a recording to itself and nothing under it (lib/gameMusic.ts) */
type Aired = Exclude<Level, 'lastcall'>

/**
 * WHAT EACH MAP IS LIKE TO STAND IN. One long loop to a map, under everything else in it, and no two alike. The Water Park's is
 * a recording of running water. The rest are made here, out of noise. There used to be tunes in them. People asked for the tunes to go.
 */
export const AIR_RATE = 16000
/** Seconds each of them goes on for before it comes round again */
export const AIR_LONG: Record<Exclude<Aired, 'park'>, number> = { mall: 32, silo: 36, arcade: 28, liner: 40, warzone: 34, laboratory: 30, sandbox: 26, shop: 30, ship: 24, cargo: 27, challenge: 25, stripmall: 33, wildwest: 38, manor: 37, colossal: 29, clouds: 41 }
/** How loud each is against the machines and the footsteps. */
export const AIR_LOUD: Record<Aired, number> = { mall: 0.3, silo: 0.4, arcade: 0.3, liner: 0.36, park: 0.6, warzone: 0.42, laboratory: 0.28, sandbox: 0.24, shop: 0.2, ship: 0.1, cargo: 0.24, challenge: 0.12, stripmall: 0.34, wildwest: 0.36, manor: 0.34, colossal: 0.14, clouds: 0.5 }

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
  // A very big room with the doors shut
  *mall(t) { t.hiss({ under: 190, loud: 0.9, swells: 3, least: 0.3 }); yield; t.hiss({ under: 3800, over: 1500, loud: 0.12 }); yield; for (const [at, pan] of [[6.2, -0.7], [19.5, 0.8], [27.1, 0.2]] as const) { t.thud(at, 0.26, pan, 1.4); yield } },
  // Down a hole with eleven warheads: what comes in at the top, by the time it has got to the bottom
  *silo(t) { t.hiss({ under: 90, loud: 2.6, swells: 2, least: 0.35 }); yield; t.hiss({ under: 420, over: 210, loud: 1.5, swells: 3, least: 0.1 }); yield; for (const [at, pan] of [[9, 0.4], [24.5, -0.5]] as const) { t.thud(at, 0.5, pan, 0.8); yield } },
  // Extractor fans, and whatever they are extracting
  *arcade(t) { t.hiss({ under: 420, over: 90, loud: 0.8, swells: 7, least: 0.75 }); yield; t.hiss({ under: 1500, over: 700, loud: 0.12 }); yield; for (const [at, pan] of [[4.4, -0.8], [17.9, 0.7]] as const) { t.thud(at, 0.12, pan, 5, 0.09); yield } },
  // She is still going down. The sea says so, and every so often one of the plates does.
  *liner(t) { for (const [at, loud, pan] of [[3, 0.7, -0.6], [16.4, 0.5, 0.5], [29.2, 0.8, -0.2]] as const) { t.thud(at, loud, pan, 0.9); yield } t.hiss({ under: 260, loud: 1.7, swells: 5, least: 0.14 }); yield; t.hiss({ under: 1700, over: 500, loud: 0.9, swells: 5, least: 0.05, late: 0.8 }) },
  // The guns are over the hill. They have not stopped.
  *warzone(t) {
    for (const [at, loud, pan, dies] of [[0.6, 0.9, -0.7, 1.3], [1.5, 0.5, -0.5, 1.6], [4.9, 0.7, 0.6, 1.1], [8.2, 0.42, 0.2, 1.8], [8.9, 0.5, 0.3, 1.8], [9.5, 0.4, 0.15, 1.8], [13.7, 1, -0.2, 0.9], [18.1, 0.46, 0.8, 1.6], [21.6, 0.75, -0.8, 1.2], [23, 0.38, -0.6, 1.9], [27.4, 0.95, 0.5, 1], [30.8, 0.5, 0, 1.5]] as const) { t.thud(at, loud * 0.8, pan, dies); yield }
    for (const [at, many, pan] of [[6.1, 9, 0.8], [15.6, 14, -0.8], [25.2, 7, 0.4]] as const) for (let i = 0; i < many; i++) { t.thud(at + i * 0.105, 0.12, pan, 22, 0.24); yield }
    t.hiss({ under: 330, over: 60, loud: 1.1, swells: 4, least: 0.2 })
  },
  // Air conditioning, for a building this size, with nobody in it to be kept cool
  *laboratory(t) { t.hiss({ under: 900, over: 300, loud: 0.8, swells: 6, least: 0.5 }); yield; t.hiss({ under: 140, loud: 0.8, swells: 2, least: 0.5 }); yield; for (const [at, pan] of [[7, 0.8], [21.3, -0.7]] as const) { t.thud(at, 0.36, pan, 1); yield } },
  // Stone, a long way up, and one door that has never shut properly
  *manor(t) { t.hiss({ under: 170, loud: 1.2, swells: 4, least: 0.25 }); yield; t.hiss({ under: 620, over: 340, loud: 0.8, swells: 3, least: 0, late: 1 }); yield; t.hiss({ under: 1700, over: 1050, loud: 0.42, swells: 5, least: 0, late: 2 }); yield; for (const [at, loud, pan] of [[5.2, 0.4, -0.8], [16.6, 0.3, 0.7], [17.3, 0.2, 0.7], [29.4, 0.36, 0.1]] as const) { t.thud(at, loud, pan, 1.1); yield } },
  // A great deal of air, none of it in any hurry, going past the edge of something soft
  *clouds(t) { t.hiss({ under: 240, loud: 1.5, swells: 3, least: 0.3 }); yield; t.hiss({ under: 900, over: 260, loud: 0.8, swells: 5, least: 0.1, late: 1.3 }); yield; t.hiss({ under: 2600, over: 1300, loud: 0.16, swells: 7, least: 0, late: 2.2 }); yield; t.hiss({ under: 560, over: 430, loud: 0.3, swells: 4, least: 0, late: 3.1 }) },
  // A hangar with nobody in charge, and a compressor that cuts in when it feels like it
  *sandbox(t) { for (let i = 0; i < 44; i++) { t.thud(4 + i * 0.14, 0.05 * Math.min(1, i / 5, (44 - i) / 9), 0.7, 14, 0.09); yield } t.hiss({ under: 700, over: 120, loud: 0.5, swells: 3, least: 0.25 }) },
  // The sea, on the other side of a thin wall
  *shop(t) { t.hiss({ under: 520, over: 90, loud: 0.7, swells: 4, least: 0.2 }); yield; t.hiss({ under: 2600, over: 900, loud: 0.3, swells: 4, least: 0.02, late: 1.1 }); yield; t.hiss({ under: 90, loud: 0.4 }); yield; t.hiss({ under: 1200, loud: 0.02 }) },
  // A house with nobody else in it: a road a long way off, leaves, next door's lawnmower, and somebody upstairs
  *colossal(t) { t.hiss({ under: 240, over: 60, loud: 0.5, swells: 2, least: 0.4 }); yield; t.hiss({ under: 2300, over: 1100, loud: 0.26, swells: 4, least: 0.08 }); yield; t.hiss({ under: 420, over: 250, loud: 0.3, swells: 1, least: 0.02, late: 2 }); yield; for (const [at, pan] of [[8.3, 0.7], [20.6, -0.5]] as const) { t.thud(at, 0.05, pan, 6, 0.07); yield } },
  // A room with no windows, a long way under something, and a kitchen on the other side of the wall that nobody comes out of
  // Air being pushed round
  *ship(t) { t.hiss({ under: 800, over: 200, loud: 0.4, swells: 2, least: 0.6 }); yield; t.hiss({ under: 2400, over: 1200, loud: 0.32 }); yield; t.hiss({ under: 70, loud: 1.1, swells: 3, least: 0.7 }); yield; t.hiss({ under: 1600, over: 1100, loud: 0.2 }) },
  // The core, going round like something with a pulse
  *cargo(t) { for (let i = 0; i < 18; i++) { t.thud(i * 1.5, 0.34, i % 2 ? 0.2 : -0.2, 3.4); yield } t.hiss({ under: 130, loud: 1.0, swells: 2, least: 0.4 }) },
  // A furnace with a very long way down in it
  *challenge(t) { t.hiss({ under: 240, loud: 2.6, swells: 5, least: 0.3 }); yield; t.hiss({ under: 60, loud: 1.4, swells: 3, least: 0.4 }); yield; t.hiss({ under: 1100, over: 600, loud: 0.1, swells: 9, least: 0 }); yield; t.thud(11, 0.4, 0, 0.8) },
  // Fog, wet tarmac, and a main road on the far side of a lot of houses
  *stripmall(t) { t.hiss({ under: 300, over: 110, loud: 0.6, swells: 3, least: 0.4 }); yield; t.hiss({ under: 3200, over: 1700, loud: 0.26, swells: 2, least: 0.6 }); yield; t.hiss({ under: 760, over: 320, loud: 0.7, swells: 5, least: 0, late: 2 }); yield; for (const [at, pan] of [[8.6, -0.8], [25.4, 0.7]] as const) { t.thud(at, 0.3, pan, 1.2); yield } },
  // A wind that has come a long way with nothing to stop it, sand going along the ground underneath it, and a door that somebody left on their way out of town
  *wildwest(t) {
    t.hiss({ under: 520, over: 150, loud: 0.95, swells: 4, least: 0.18 }); yield; t.hiss({ under: 1500, over: 900, loud: 0.24, swells: 7, least: 0, late: 3 }); yield; t.hiss({ under: 5200, over: 3100, loud: 0.13, swells: 5, least: 0.05, late: 1 }); yield; t.hiss({ under: 90, loud: 0.8, swells: 2, least: 0.5 }); yield
    for (const [at, loud, pan] of [[7.1, 0.14, -0.7], [7.9, 0.08, -0.7], [22.8, 0.12, 0.6], [31.4, 0.42, 0.1]] as const) { t.thud(at, loud, pan, loud > 0.3 ? 0.9 : 6, loud > 0.3 ? 0.03 : 0.1); yield }
  },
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
/** Seconds of the recording's end that play over its beginning, so the water never stops to start again */
const JOIN = 3
async function water(ctx: AudioContext): Promise<AudioBuffer> {
  const reply = await fetch('/audio/water-stream.mp3'); if (!reply.ok) throw new Error(String(reply.status))
  const raw = await ctx.decodeAudioData(await reply.arrayBuffer()), long = raw.duration - JOIN, off = new OfflineAudioContext(2, Math.floor(long * 32000), 32000)
  for (const [from, rises] of [[0, true], [long, false]] as const) { const node = off.createBufferSource(), gain = off.createGain(); node.buffer = raw; for (let i = 0; i <= 24; i++) gain.gain.linearRampToValueAtTime(Math.sin((rises ? i : 24 - i) / 24 * Math.PI / 2), i / 24 * JOIN); node.connect(gain).connect(off.destination); node.start(0, from) }
  // It was recorded from a polite distance. Brought up to where everything else is, with the splashes rounded off.
  const wet = await off.startRendering(), sides = [wet.getChannelData(0), wet.getChannelData(1)]; let sum = 0; for (const side of sides) for (const v of side) sum += v * v
  const gain = Math.min(16, 0.1 / Math.max(1e-4, Math.sqrt(sum / wet.length / 2))); for (const side of sides) for (let i = 0; i < side.length; i++) side[i] = Math.tanh(side[i] * gain)
  return wet
}
/** The loop for a map. Kept once it has been made, because somebody is sure to come back. */
export function airOf(ctx: AudioContext, level: Aired): Promise<AudioBuffer | null> {
  let job = ready.get(level); if (job) return job
  job = (async () => {
    if (level === 'park') return water(ctx)
    const work = drawAir(level); let from = performance.now(), step = work.next()
    while (!step.done) { if (performance.now() - from > 5) { await breath(); from = performance.now() } step = work.next() }
    const buffer = ctx.createBuffer(2, step.value[0].length, AIR_RATE); step.value.forEach((side, i) => buffer.copyToChannel(side, i)); return buffer
  })().catch(() => { ready.delete(level); return null })
  ready.set(level, job); return job
}
