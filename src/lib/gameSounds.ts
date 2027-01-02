import { getAudio, speakers as straightOut } from './audioOutput'
import type { GunItem } from './guns'
import { getSample, loadSample, loadSamples, type SampleId } from './samples'
import { pluck } from './toys'

// ---- Where sounds come from --------------------------------------------------------------------
export interface Place { x: number; y: number; z: number; /** Something solid in between */ muffled?: boolean }
let place: AudioNode | null = null
let echo: { room: GainNode; near: ConvolverNode; level: GainNode; /** The silo's own, made the first time anybody goes down there */ deep: { shaft: ConvolverNode; level: GainNode } | null; cut: ReturnType<typeof setTimeout> | null } | null = null
/** A concrete shaft forty metres deep: the far wall comes back, then the bottom, then the top, and none of it dies for a long while */
export function shaftEcho(rate: number, seconds = 5.2, random: () => number = Math.random): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const sides = [0, 1].map(side => {
    const data = new Float32Array(Math.ceil(rate * seconds))
    let dull = 0, low = 0
    // Gets darker as it goes: concrete keeps the bottom end and eats the rest
    for (let i = 0; i < data.length; i++) { const t = i / rate, white = random() * 2 - 1; dull += (white - dull) * Math.max(0.03, 0.4 - t * 0.2); low += (dull - low) * 0.12; data[i] = (dull * Math.exp(-t * 1.9) * 0.5 + low * Math.exp(-t * 0.85) * 1.1) * Math.min(1, t * 14) * Math.min(1, (seconds - t) * 2) }
    for (const [at, level] of [[0.064 + side * 0.006, 0.5], [0.121 - side * 0.007, 0.3], [0.187 + side * 0.009, 0.22], [0.241, 0.34], [0.482 + side * 0.012, 0.16]]) for (let k = 0; k < rate * 0.004; k++) { const i = Math.floor(at * rate) + k; if (i < data.length) data[i] += level * (random() * 2 - 1) * Math.exp(-k / rate * 700) * 1.6 }
    return data
  })
  return [sides[0], sides[1]]
}
/** Everything here plays through this: straight to both ears, or from a spot in the world while `from` is running */
const speakers = (ctx: BaseAudioContext): AudioNode => place?.context === ctx ? place : straightOut(ctx)
/** When the sound being put together right now will be over */
let over = 0
const until = (time: number) => { over = Math.max(over, time) }

/** How much the level rings: 0 for none */
export function setEcho(amount: number, deep = false) {
  const ctx = getAudio()
  if (!ctx || !echo && !amount) return
  if (!echo) {
    // A steel corridor: a couple of hard slaps off the walls, then a dark tail
    const seconds = 1.6, impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
    for (let side = 0; side < 2; side++) {
      const data = impulse.getChannelData(side)
      let dull = 0
      for (let i = 0; i < data.length; i++) { const t = i / ctx.sampleRate; dull += ((Math.random() * 2 - 1) - dull) * Math.max(0.06, 0.6 - t * 0.7); data[i] = dull * Math.exp(-t * 3.4) * Math.min(1, t * 90) }
      for (const [at, level] of [[0.013 + side * 0.004, 0.6], [0.031 - side * 0.005, 0.42], [0.058 + side * 0.007, 0.28]]) data[Math.floor(at * ctx.sampleRate)] += level
    }
    const room = ctx.createGain(), near = ctx.createConvolver(), level = ctx.createGain()
    near.buffer = impulse; level.gain.value = 0; room.connect(near).connect(level).connect(straightOut(ctx))
    echo = { room, near, level, deep: null, cut: null }
  }
  const it = echo
  if (deep && !it.deep) {
    const shaft = ctx.createConvolver(), level = ctx.createGain(), impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 5.2), ctx.sampleRate)
    shaftEcho(ctx.sampleRate).forEach((data, side) => impulse.copyToChannel(data, side))
    shaft.buffer = impulse; level.gain.value = 0; shaft.connect(level).connect(straightOut(ctx)); it.deep = { shaft, level }
  }
  it.level.gain.setTargetAtTime(deep ? 0 : amount, ctx.currentTime, 0.4); it.deep?.level.gain.setTargetAtTime(deep ? amount : 0, ctx.currentTime, 0.4)
  // Only one of the two is fed. Working out an echo nobody can hear costs as much as one they can.
  it.room.connect(deep ? it.deep!.shaft : it.near)
  if (it.cut) clearTimeout(it.cut)
  it.cut = setTimeout(() => { it.cut = null; const other = deep ? it.near : it.deep?.shaft; try { if (other) it.room.disconnect(other) } catch { /* Was not joined up */ } }, 1500)
}
interface Spot { input: AudioNode; panner: PannerNode; wall: BiquadFilterNode; free: number }
/** A chain into the speakers that starts at a spot in the world. Loudness is up to the sound; this only gives it a direction, walls and a room. */
export function spot(ctx: AudioContext, { x, y, z, muffled }: Place, plain = false): Spot {
  const panner = ctx.createPanner(), wall = ctx.createBiquadFilter()
  // Placing a sound by the shape of the ear is lovely and expensive. Only a few at once get it.
  panner.panningModel = plain ? 'equalpower' : 'HRTF'; panner.rolloffFactor = 0
  panner.positionX.value = x; panner.positionY.value = y; panner.positionZ.value = z
  wall.type = 'lowpass'; wall.frequency.value = muffled ? 620 : 20000
  wall.connect(panner).connect(straightOut(ctx))
  if (echo) wall.connect(echo.room)
  return { input: wall, panner, wall, free: 0 }
}
/** Places that have been used before and can be used again. Building new ones for every footstep is what made busy moments crackle. */
const fine: Spot[] = [], coarse: Spot[] = []
const MOST_FINE = 8, MOST_COARSE = 14
function borrow(ctx: AudioContext, at: Place): Spot | null {
  const now = ctx.currentTime
  for (const [pool, most, plain] of [[fine, MOST_FINE, false], [coarse, MOST_COARSE, true]] as const) {
    const idle = pool.find(one => one.free < now)
    if (idle) {
      idle.panner.positionX.value = at.x; idle.panner.positionY.value = at.y; idle.panner.positionZ.value = at.z
      idle.wall.frequency.value = at.muffled ? 620 : 20000
      return idle
    }
    if (pool.length < most) { const made = spot(ctx, at, plain); pool.push(made); return made }
  }
  return null // Two dozen sounds are already playing. Nobody will miss this one.
}
/** How loud something is from here, when it cannot be heard past `reach` metres: full beside it, half a third of the way off, and gone by the end */
export const fades = (metres: number, reach: number) => Math.max(0, 1 - metres / reach) ** 1.7
/** Everything played inside `sound` comes from `at`. Give it a `reach` and it gets quieter with distance too; `near` is how much is left of it. */
export function from(at: Place, sound: (near: number) => void, reach = Infinity) {
  const near = reach === Infinity ? 1 : fades(Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z), reach)
  if (near < 0.03) return
  const ctx = getAudio(), before = place, ending = over
  if (!ctx) return
  try {
    const here = borrow(ctx, at)
    if (!here) return
    place = here.input; over = ctx.currentTime
    sound(near)
    here.free = over + 0.12
  } catch { /* Audio is optional */ } finally { place = before; over = ending }
}
/** Where the ears were last put */
const ear = { x: 1e9, y: 0, z: 0, fx: 0, fy: 0, fz: 0, ux: 0, uy: 0, uz: 0 }
/** Puts the player's ears where their eyes are. */
export function placeEars(x: number, y: number, z: number, ahead: { x: number; y: number; z: number }, up: { x: number; y: number; z: number }) {
  // A head is never quite still. Following every tremble makes each sound around it shiver, so tiny moves are let go.
  if (Math.abs(x - ear.x) + Math.abs(y - ear.y) + Math.abs(z - ear.z) < 0.012 && Math.abs(ahead.x - ear.fx) + Math.abs(ahead.y - ear.fy) + Math.abs(ahead.z - ear.fz) + Math.abs(up.x - ear.ux) + Math.abs(up.y - ear.uy) + Math.abs(up.z - ear.uz) < 0.02) return
  const ctx = getAudio()
  if (!ctx) return
  Object.assign(ear, { x, y, z, fx: ahead.x, fy: ahead.y, fz: ahead.z, ux: up.x, uy: up.y, uz: up.z })
  const ears = ctx.listener
  if (ears.positionX) {
    ears.positionX.value = x; ears.positionY.value = y; ears.positionZ.value = z
    ears.forwardX.value = ahead.x; ears.forwardY.value = ahead.y; ears.forwardZ.value = ahead.z
    ears.upX.value = up.x; ears.upY.value = up.y; ears.upZ.value = up.z
  } else { ears.setPosition(x, y, z); ears.setOrientation(ahead.x, ahead.y, ahead.z, up.x, up.y, up.z) } // Firefox
}

/** Lava burn sizzle sound */
let lastBurnSound = 0
export function playBurnSound() {
  const now = performance.now()
  if (now - lastBurnSound < 220) return
  lastBurnSound = now
  play(1, ctx => { hiss(ctx, { length: 0.24, from: 2600, to: 5200, volume: 0.14, q: 0.7, type: 'highpass', attack: 0.012 }); hiss(ctx, { length: 0.3, from: 900, to: 420, volume: 0.08, q: 1.4, rasp: 21 }) })
}

/** Two crunchy bites */
export const playEatSound = () => play(1, ctx => [0, 0.16].forEach((at, bite) => {
  hiss(ctx, { at, length: 0.13, from: 2500 + bite * 450, to: 1400, volume: 0.15, q: 1.8, attack: 0.01 })
  hiss(ctx, { at: at + 0.02, length: 0.12, from: 620, to: 260, volume: 0.1, q: 2.4, attack: 0.012 })
}))

// ---- Gore and the goose ------------------------------------------------------------------------

interface Hiss { at?: number; length: number; from: number; to: number; volume: number; q?: number; type?: BiquadFilterType; attack?: number; /** Flutters per second, for rasping and gurgling */ rasp?: number }
let whiteNoise: AudioBuffer | null = null

type Ctx = BaseAudioContext
/** The shortest a sound may take to arrive or leave. Anything quicker is heard as a click. */
const SOFT = 0.003
function output(ctx: Ctx, volume: number, start: number, length: number, attack: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.max(SOFT, attack))
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  gain.gain.linearRampToValueAtTime(0, start + length + 0.015)
  until(start + length + 0.02)
  gain.connect(speakers(ctx))
  return gain
}
/** A pulse that swells and falls like a real throat. A plain sawtooth snaps back instantly, and each snap is a click. */
const rounds = new WeakMap<BaseAudioContext, PeriodicWave>()
function roundWave(ctx: Ctx) {
  let wave = rounds.get(ctx)
  if (!wave) rounds.set(ctx, wave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.38, 0.12])))
  return wave
}
/** Rapid volume flutter in front of a sound's output */
function flutter(ctx: Ctx, into: AudioNode, rate: number, start: number, length: number) {
  const tremble = ctx.createGain()
  tremble.gain.value = 0.55; tremble.connect(into)
  // Two that never agree, so it rattles instead of buzzing
  for (const [speed, amount] of [[1, 0.32], [1.37, 0.16]]) {
    const wobble = ctx.createOscillator(), depth = ctx.createGain()
    depth.gain.value = amount
    wobble.setPeriodicWave(roundWave(ctx)); wobble.frequency.setValueAtTime(rate * speed, start); wobble.frequency.linearRampToValueAtTime(rate * speed * 0.7, start + length)
    wobble.connect(depth).connect(tremble.gain)
    wobble.start(start); wobble.stop(start + length + 0.02)
  }
  return tremble
}
export function hiss(ctx: Ctx, { at = 0, length, from, to, volume, q = 1, type = 'bandpass', attack = 0.01, rasp }: Hiss) {
  whiteNoise ??= (() => { const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; return buffer })()
  const start = ctx.currentTime + at, noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
  noise.buffer = whiteNoise; noise.loop = true
  filter.type = type; filter.Q.value = q
  filter.frequency.setValueAtTime(from, start); filter.frequency.exponentialRampToValueAtTime(to, start + length)
  const end = output(ctx, volume, start, length, attack)
  noise.connect(filter).connect(rasp ? flutter(ctx, end, rasp, start, length) : end)
  noise.start(start, Math.random() * 1.9); noise.stop(start + length + 0.02)
}
export function voice(ctx: Ctx, { at = 0, length, from, to, volume, attack = 0.02, rasp, type = 'sawtooth' }: { at?: number; length: number; from: number; to: number; volume: number; attack?: number; rasp?: number; type?: OscillatorType }) {
  const start = ctx.currentTime + at, tone = ctx.createOscillator(), filter = ctx.createBiquadFilter()
  tone.type = type; tone.frequency.setValueAtTime(from, start); tone.frequency.exponentialRampToValueAtTime(to, start + length)
  filter.type = 'lowpass'; filter.frequency.value = Math.max(from, to) * 5
  const end = output(ctx, volume, start, length, attack)
  tone.connect(filter).connect(rasp ? flutter(ctx, end, rasp, start, length) : end)
  tone.start(start); tone.stop(start + length + 0.02)
}
/** `volume` fades sounds with distance: 1 up close, 0 out of earshot. */
export function play(volume: number, sound: (ctx: AudioContext) => void) {
  if (volume < 0.03) return
  const ctx = getAudio()
  if (!ctx) return
  try { sound(ctx) } catch { /* Audio is optional */ }
}

/** Plays part of a recording. Returns false when it has not arrived yet. */
function sample(ctx: Ctx, id: SampleId, { volume, rate = 1, at = 0, skip = 0, length, attack = 0, fade = 0.06, dull, send = 0 }: { volume: number; /** Speed, and pitch with it */ rate?: number; at?: number; /** Seconds of the recording to leave out at the start */ skip?: number; /** Seconds heard, or all of it */ length?: number; attack?: number; fade?: number; /** Takes the top off, above this */ dull?: number; /** How much of it goes round the room when it is not coming from a spot in the world */ send?: number }): boolean {
  const buffer = getSample(id)
  if (!buffer) return false
  const start = ctx.currentTime + at, most = (buffer.duration - skip) / rate, heard = Math.min(length ?? most, most), source = ctx.createBufferSource(), gain = ctx.createGain()
  source.buffer = buffer; source.playbackRate.value = rate
  // Starting partway in would snap, so that always gets a moment to rise
  const rise = Math.max(attack, skip ? SOFT : 0), sink = Math.min(fade, heard * 0.6)
  gain.gain.setValueAtTime(rise ? 0 : volume, start)
  if (rise) gain.gain.linearRampToValueAtTime(volume, start + rise)
  gain.gain.setValueAtTime(volume, Math.max(start + rise, start + heard - sink)); gain.gain.linearRampToValueAtTime(0, start + heard)
  let tail: AudioNode = source.connect(gain)
  if (dull) { const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = dull; tail = tail.connect(filter) }
  tail.connect(speakers(ctx))
  if (send && echo && !place) { const round = ctx.createGain(); round.gain.value = send; tail.connect(round).connect(echo.room) }
  source.start(start, skip); source.stop(start + heard + 0.01)
  until(start + heard)
  return true
}

const BAKE_RATE = 32000
let oven: Promise<unknown> = Promise.resolve()
const recipes: (() => void)[] = []
/**
 * A sound built from many parts, recorded a few times over in advance. Playing it back costs next to nothing, where building it
 * on the spot sets off dozens of oscillators and filters in the same instant. Each take differs, and so does each playing.
 */
function baked(seconds: number, takes: number, sound: (ctx: Ctx, volume: number) => void) {
  let ready: AudioBuffer[] = [], asked = false, last = -1
  const prepare = () => {
    if (asked || typeof OfflineAudioContext === 'undefined') return
    asked = true
    // One after another, so they never hold up the game together
    oven = oven.then(() => Promise.all((['gun', 'rip', 'crack'] as const).map(loadSample))).then(async () => {
      const made: AudioBuffer[] = []
      for (let i = 0; i < takes; i++) {
        const booth = new OfflineAudioContext(1, Math.ceil(seconds * BAKE_RATE), BAKE_RATE), mine = place, ending = over
        place = null
        try { sound(booth, 1) } finally { place = mine; over = ending }
        made.push(await booth.startRendering())
      }
      ready = made
    }).catch(() => { asked = false })
  }
  recipes.push(prepare)
  return (volume: number) => play(volume, ctx => {
    if (!ready.length) { prepare(); sound(ctx, volume); return }
    let pick = Math.floor(Math.random() * ready.length)
    if (pick === last) pick = (pick + 1) % ready.length
    last = pick
    const source = ctx.createBufferSource(), gain = ctx.createGain(), rate = 0.95 + Math.random() * 0.1
    source.buffer = ready[pick]; source.playbackRate.value = rate; gain.gain.value = volume
    source.connect(gain).connect(speakers(ctx)); source.start()
    until(ctx.currentTime + ready[pick].duration / rate)
  })
}
/** Plays the recording if it has turned up, and whatever used to stand in for it if it has not */
const recorded = (take: (ctx: AudioContext, volume: number) => boolean, otherwise: (volume: number) => void) => (volume: number) => { let heard = false; play(volume, ctx => { heard = take(ctx, volume) }); if (!heard) otherwise(volume) }
/**
 * A recording that goes on for as long as it is asked for again. Every piece starts where the clock says the last one had got to,
 * so they lie on top of each other exactly and nobody can hear the joins. It only ever goes round the steady part in the middle.
 */
const running = (id: SampleId, from: number, to: number, long: number, loud: number) => (ctx: AudioContext, volume: number) => sample(ctx, id, { volume: volume * loud, skip: from + ctx.currentTime % (to - from), length: long, attack: long * 0.35, fade: long * 0.35 })
/** Fetches every recording and prepares every take, so the first of each is not late. */
export function warmSounds() { loadSamples(); for (const prepare of recipes) prepare() }

/** Two quick clicks, like a camera's mirror flipping up and down */
export const playShutterSound = () => play(1, ctx => {
  hiss(ctx, { length: 0.035, from: 5200, to: 2600, volume: 0.22, q: 1.2 })
  hiss(ctx, { at: 0.085, length: 0.05, from: 3600, to: 1500, volume: 0.2, q: 1.2 })
})

/** How far into the recording each wet part of it is */
const WET = [0, 0.09, 0.2, 0.42] as const
/** Flesh tearing open */
export const playTearSound = (volume = 1) => play(volume, ctx => {
  const rate = 0.88 + Math.random() * 0.24
  if (!sample(ctx, 'rip', { volume: 0.95 * volume, rate, send: 0.35 })) {
    hiss(ctx, { length: 0.5, from: 1900, to: 240, volume: 0.2 * volume, q: 2.2, rasp: 34 })
    hiss(ctx, { at: 0.05, length: 0.6, from: 420, to: 120, volume: 0.24 * volume, q: 3, rasp: 13 })
  } else sample(ctx, 'rip', { volume: 0.4 * volume, rate: rate * 0.55, at: 0.05, dull: 900, length: 1.2, fade: 0.5 }) // The heavy, wet part of it
  voice(ctx, { length: 0.2, from: 120, to: 42, volume: 0.24 * volume, type: 'sine' })
})
/** A strand letting go, or a small piece coming away */
export const playSnapSound = (volume: number) => play(volume, ctx => {
  const skip = WET[Math.floor(Math.random() * WET.length)]
  if (!sample(ctx, 'rip', { volume: 0.55 * volume, rate: 1.25 + Math.random() * 0.5, skip, length: 0.16, fade: 0.1 })) hiss(ctx, { length: 0.12, from: 1500, to: 420, volume: 0.2 * volume, q: 2.4, attack: 0.004 })
})
/** One heartbeat's worth of blood hitting the deck */
export const playSpurtSound = baked(0.4, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.26, from: 900, to: 330, volume: 0.06 * volume, q: 3, attack: 0.02, rasp: 22 })
  sample(ctx, 'rip', { volume: 0.05 * volume, rate: 0.8, skip: 0.42 + Math.random() * 0.2, length: 0.22, fade: 0.14, attack: 0.02, dull: 1800 })
})
export const playPantSound = (volume: number, inward: boolean) => play(volume, ctx => {
  hiss(ctx, { length: 0.17, from: inward ? 900 : 1500, to: inward ? 1700 : 650, volume: 0.07 * volume, q: 1.6, attack: 0.05 })
})
export const playCoughSound = baked(0.6, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.28, from: 1300, to: 260, volume: 0.34 * volume, q: 1.1, rasp: 46 })
  voice(ctx, { length: 0.24, from: 210, to: 70, volume: 0.2 * volume, rasp: 38 })
  hiss(ctx, { at: 0.12, length: 0.34, from: 520, to: 190, volume: 0.2 * volume, q: 6, rasp: 17 })
})
export const playChewSound = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 0.09, from: 2600, to: 900, volume: 0.2 * volume, q: 2 })
  hiss(ctx, { at: 0.07, length: 0.3, from: 640, to: 170, volume: 0.24 * volume, q: 4, rasp: 19 })
  voice(ctx, { at: 0.02, length: 0.08, from: 190, to: 60, volume: 0.12 * volume, type: 'square' })
})
/** A little run of delighted yips */
export const playHappySound = (volume: number) => play(volume, ctx => {
  let at = 0
  for (let i = 0, yips = 2 + Math.floor(Math.random() * 2); i < yips; i++) {
    const pitch = 560 + Math.random() * 180
    voice(ctx, { at, length: 0.1, from: pitch, to: pitch * 1.9, volume: 0.16 * volume, attack: 0.012, type: 'triangle' })
    voice(ctx, { at: at + 0.075, length: 0.09, from: pitch * 1.8, to: pitch * 0.9, volume: 0.12 * volume, attack: 0.01, type: 'triangle' })
    hiss(ctx, { at, length: 0.09, from: 1500, to: 2600, volume: 0.035 * volume, q: 2 })
    at += 0.2 + Math.random() * 0.07
  }
})
/** A long, rising, wobbly whine of pure joy */
export const playWhineSound = (volume: number) => play(volume, ctx => {
  voice(ctx, { length: 0.55, from: 620, to: 1080, volume: 0.09 * volume, attack: 0.12, rasp: 9, type: 'sine' })
  voice(ctx, { at: 0.45, length: 0.35, from: 1060, to: 700, volume: 0.07 * volume, attack: 0.06, type: 'sine' })
})
/** One slow, sleepy breath */
export const playSighSound = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 1.1, from: 700, to: 260, volume: 0.07 * volume, q: 1.2, attack: 0.35 })
  voice(ctx, { at: 0.1, length: 0.9, from: 150, to: 96, volume: 0.06 * volume, attack: 0.3, type: 'triangle' })
})
export const playSnarlSound = (volume: number) => play(volume, ctx => {
  voice(ctx, { length: 1.3, from: 74, to: 128, volume: 0.24 * volume, attack: 0.35, rasp: 27 })
  hiss(ctx, { length: 1.3, from: 380, to: 1500, volume: 0.16 * volume, attack: 0.5, q: 1.4, rasp: 31 })
})
export const playClawSound = baked(0.1, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.035, from: 3600, to: 2100, volume: 0.07 * volume, q: 5, attack: 0.002 })
})
let harsh: Float32Array<ArrayBuffer> | null = null
/**
 * The jump scare: a boom under a torn, many-throated shriek, with a roar that outlasts it.
 * Overdriven, then held just under full volume by a limiter: as loud as the device is set, never louder.
 */
export function buildScream(ctx: BaseAudioContext, volume: number) {
  const now = ctx.currentTime, length = 2.1
  harsh ??= Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 5))
  const mix = ctx.createGain(), drive = ctx.createWaveShaper(), bite = ctx.createBiquadFilter(), limit = ctx.createDynamicsCompressor(), out = ctx.createGain()
  drive.curve = harsh; drive.oversample = '2x'
  // Lifts the range ears are most sensitive to
  bite.type = 'peaking'; bite.frequency.value = 3000; bite.Q.value = 0.8; bite.gain.value = 7
  limit.threshold.value = -9; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.08; limit.knee.value = 0
  mix.gain.setValueAtTime(0.0001, now); mix.gain.exponentialRampToValueAtTime(1, now + 0.006)
  mix.gain.setValueAtTime(1, now + 1.1); mix.gain.exponentialRampToValueAtTime(0.02, now + length)
  out.gain.value = volume
  mix.connect(drive).connect(bite).connect(limit).connect(out).connect(speakers(ctx))
  const throat = (from: number, peak: number, to: number, level: number, rasp: number, type: OscillatorType = 'sawtooth') => {
    const tone = ctx.createOscillator(), gain = ctx.createGain(), wobble = ctx.createOscillator(), depth = ctx.createGain()
    tone.type = type; gain.gain.value = level
    tone.frequency.setValueAtTime(from, now); tone.frequency.exponentialRampToValueAtTime(peak, now + 0.09)
    tone.frequency.setValueAtTime(peak, now + 0.55); tone.frequency.exponentialRampToValueAtTime(to, now + length)
    // Fast pitch flutter is what turns a note into a scream
    wobble.type = 'square'; wobble.frequency.value = rasp; depth.gain.value = peak * 0.11
    wobble.connect(depth).connect(tone.frequency); tone.connect(gain).connect(mix)
    for (const source of [tone, wobble]) { source.start(now); source.stop(now + length) }
  }
  // Neighbouring notes that grind against each other
  throat(700, 1480, 520, 0.24, 61); throat(760, 1570, 480, 0.22, 73); throat(1100, 2230, 760, 0.16, 47); throat(1900, 3340, 1200, 0.09, 88)
  throat(140, 96, 48, 0.42, 29); throat(150, 101, 52, 0.36, 34, 'square')
  const boom = ctx.createOscillator(), thud = ctx.createGain()
  boom.frequency.setValueAtTime(130, now); boom.frequency.exponentialRampToValueAtTime(30, now + 0.7)
  thud.gain.setValueAtTime(1.1, now); thud.gain.exponentialRampToValueAtTime(0.001, now + 0.8)
  boom.connect(thud).connect(mix); boom.start(now); boom.stop(now + 0.8)
  const breath = ctx.createBufferSource(), air = ctx.createBiquadFilter(), hush = ctx.createGain(), buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate), data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sign(Math.sin(i / ctx.sampleRate * 52 * Math.PI)))
  breath.buffer = buffer; air.type = 'bandpass'; air.Q.value = 0.6; hush.gain.value = 0.55
  air.frequency.setValueAtTime(3800, now); air.frequency.exponentialRampToValueAtTime(1100, now + length)
  breath.connect(air).connect(hush).connect(mix); breath.start(now)
  breath.onended = () => out.disconnect()
}
/** The jump scare: a recording, or the made-up scream when that has not arrived. `length` cuts it short. */
export const playScreamSound = (volume: number, length?: number) => play(volume, ctx => {
  if (!sample(ctx, 'scream', { volume: volume * 0.95, length, fade: length ? 0.35 : 0.1, send: 0.25 })) buildScream(ctx, volume)
})
/** One of the Mimic's own three lines. Seconds it lasts, or 0 if it has not arrived. */
export function playMimicSound(which: number, volume: number): number {
  const id = (['mimic0', 'mimic1', 'mimic2'] as const)[which] ?? 'mimic0'
  play(volume, ctx => { sample(ctx, id, { volume: 0.9 * volume, send: 0.2 }) })
  return getSample(id)?.duration ?? 0
}
/** Somebody's own words, a shade too slow and coming out of something else's throat */
export const playCopiedVoice = (words: Float32Array, rate: number, volume: number) => play(volume, ctx => {
  const buffer = ctx.createBuffer(1, words.length, rate), source = ctx.createBufferSource(), gain = ctx.createGain(), warm = ctx.createBiquadFilter()
  buffer.getChannelData(0).set(words)
  source.buffer = buffer; source.playbackRate.value = 0.93; gain.gain.value = 0.85 * volume; warm.type = 'peaking'; warm.frequency.value = 280; warm.gain.value = 5
  source.connect(warm).connect(gain).connect(speakers(ctx)); source.start(); until(ctx.currentTime + buffer.duration / 0.93)
})
export const playGulpSound = baked(0.8, 2, (ctx, volume) => {
  voice(ctx, { length: 0.3, from: 240, to: 62, volume: 0.32 * volume, type: 'sine' })
  hiss(ctx, { at: 0.05, length: 0.55, from: 480, to: 130, volume: 0.24 * volume, q: 6, rasp: 12 })
  voice(ctx, { at: 0.34, length: 0.36, from: 150, to: 48, volume: 0.26 * volume, type: 'sine' })
})

// ---- The cargo ship ----------------------------------------------------------------------------
/** One recorded gunshot, reshaped for each gun: speed, seconds heard, loudness, and the boom under it */
const SHOTS: Record<GunItem, { rate: number; length: number; volume: number; boom: number }> = {
  'gun-carbine': { rate: 1, length: 0.9, volume: 0.95, boom: 0.3 },
  'gun-shotgrip': { rate: 0.76, length: 1.3, volume: 1.1, boom: 0.6 },
  'gun-rapid': { rate: 1.3, length: 0.26, volume: 0.72, boom: 0.14 },
  'gun-scatter': { rate: 0.68, length: 1.2, volume: 1.15, boom: 0.75 }, 'gun-bounce': { rate: 1.5, length: 0.2, volume: 0.5, boom: 0.1 }, 'gun-frost': { rate: 1.7, length: 0.16, volume: 0.35, boom: 0.08 },
  'gun-arc': { rate: 1.6, length: 0.14, volume: 0.4, boom: 0.2 }, 'gun-thump': { rate: 0.5, length: 1.4, volume: 1.1, boom: 0.95 }, 'gun-leech': { rate: 1.15, length: 0.3, volume: 0.6, boom: 0.2 },
}
export const playGunSound = (volume: number, gun: GunItem) => play(volume, ctx => {
  const { rate, length, volume: loud, boom } = SHOTS[gun], off = 0.96 + Math.random() * 0.08
  if (!sample(ctx, 'gun', { volume: loud * volume, rate: rate * off, length, fade: length * 0.5, send: 0.4 })) hiss(ctx, { length: 0.2, from: 5200 * off, to: 420, volume: 0.45 * volume, q: 0.5, attack: 0.003 })
  voice(ctx, { length: 0.1 + boom * 0.25, from: 150 * off, to: 40, volume: boom * volume, type: 'sine', attack: 0.004 })
  // The ones off the back of the bus each say something of their own as well
  if (gun === 'gun-bounce') voice(ctx, { length: 0.16, from: 240 * off, to: 760, volume: 0.3 * volume, type: 'sine', attack: 0.004 })
  else if (gun === 'gun-frost') hiss(ctx, { length: 0.42, from: 7200, to: 2600, volume: 0.34 * volume, q: 0.8, type: 'highpass', attack: 0.01 })
  else if (gun === 'gun-arc') for (let i = 0; i < 5; i++) voice(ctx, { at: i * 0.028 + Math.random() * 0.012, length: 0.03, from: 1300 + Math.random() * 1900, to: 240, volume: 0.17 * volume, type: 'sawtooth', attack: 0.001 })
  else if (gun === 'gun-leech') voice(ctx, { at: 0.05, length: 0.2, from: 190 * off, to: 420, volume: 0.24 * volume, type: 'triangle', attack: 0.03 })
})
export const playOverheatSound = () => play(1, ctx => {
  hiss(ctx, { length: 1.1, from: 5200, to: 1500, volume: 0.16, q: 0.7, type: 'highpass', attack: 0.02 })
  ;[0, 0.16].forEach(at => voice(ctx, { at, length: 0.1, from: 260, to: 170, volume: 0.13, type: 'square' }))
})
/** Bullet on armour */
export const playClangSound = baked(0.4, 5, (ctx, volume) => {
  ;[1870, 2790, 4130].forEach((pitch, i) => voice(ctx, { length: 0.22 - i * 0.05, from: pitch * (0.95 + Math.random() * 0.1), to: pitch * 0.93, volume: 0.06 * volume, type: 'triangle', attack: 0.002 }))
  hiss(ctx, { length: 0.05, from: 6000, to: 2500, volume: 0.16 * volume, attack: 0.002 })
})
/**
 * A monster's whole weight coming down on a steel deck: the blow itself, the plate ringing under it, and grit under the foot.
 * The ring is a slowed-down slice of the same cracking metal the ship groans with.
 */
const heavyStep = (ctx: Ctx, volume: number, { weight, pitch, ring, grit }: { weight: number; pitch: number; ring: number; grit: number }) => {
  const off = 0.92 + Math.random() * 0.16
  voice(ctx, { length: 0.34 * weight + 0.1, from: pitch * off, to: 31, volume: 0.62 * weight * volume, type: 'sine', attack: 0.005 })
  voice(ctx, { length: 0.09, from: pitch * 2.3 * off, to: 70, volume: 0.24 * volume, type: 'triangle', attack: 0.003 })
  hiss(ctx, { length: 0.16, from: 760 * off, to: 130, volume: 0.42 * weight * volume, q: 0.7, attack: 0.004 })
  hiss(ctx, { at: 0.012, length: 0.05, from: 2600 * off, to: 900, volume: grit * volume, q: 0.9, attack: 0.004 })
  // Heel first, and then the rest of it
  hiss(ctx, { at: 0.085 + Math.random() * 0.02, length: 0.12, from: 540 * off, to: 150, volume: 0.24 * weight * volume, q: 0.8, attack: 0.008 })
  sample(ctx, 'crack', { volume: ring * volume, rate: (0.42 + Math.random() * 0.12) * (1.5 - weight * 0.5), at: 0.008, skip: 0.02, length: 0.75, fade: 0.55, dull: 1100 })
}
export const playStompSound = baked(1.1, 5, (ctx, volume) => {
  heavyStep(ctx, volume, { weight: 1, pitch: 96, ring: 0.5, grit: 0.1 })
  hiss(ctx, { at: 0.2, length: 0.26, from: 2400, to: 3600, volume: 0.03 * volume, q: 4, attack: 0.05 }) // Hydraulics letting go
})
/** It has noticed someone: a grinding metal bark */
export const playAlertSound = baked(0.9, 2, (ctx, volume) => {
  voice(ctx, { length: 0.75, from: 95, to: 240, volume: 0.32 * volume, rasp: 34 })
  hiss(ctx, { length: 0.6, from: 1500, to: 3400, volume: 0.13 * volume, q: 4, rasp: 40 })
})
export const playServoSound = baked(0.7, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.5, from: 300 + Math.random() * 80, to: 520, volume: 0.09 * volume, q: 3, attack: 0.1, rasp: 44 })
  hiss(ctx, { length: 0.5, from: 1400, to: 2300, volume: 0.05 * volume, q: 2.4, attack: 0.1 })
})
export const playSwipeSound = baked(0.4, 3, (ctx, volume) => hiss(ctx, { length: 0.28, from: 420, to: 2400, volume: 0.32 * volume, q: 1.4, attack: 0.08 }))
export const playHurtSound = () => play(1, ctx => {
  voice(ctx, { length: 0.22, from: 170, to: 60, volume: 0.5, type: 'triangle', attack: 0.003 })
  hiss(ctx, { length: 0.14, from: 1800, to: 380, volume: 0.35, q: 0.9, attack: 0.003 })
})
export const playLockerSound = baked(0.5, 2, (ctx, volume) => {
  ;[0, 0.17].forEach((at, i) => { voice(ctx, { at, length: 0.16, from: i ? 210 : 330, to: 95, volume: 0.22 * volume, type: 'square', attack: 0.003 }); hiss(ctx, { at, length: 0.12, from: 2200, to: 500, volume: 0.2 * volume, q: 2, attack: 0.003 }) })
})
/** Metal closing on a skull */
export const playCrunchSound = (volume: number) => play(volume, ctx => {
  if (sample(ctx, 'rip', { volume: Math.min(1.2, 0.9 * volume), rate: 0.8 + Math.random() * 0.12, send: 0.3 })) sample(ctx, 'rip', { volume: 0.5 * volume, rate: 0.5, dull: 700, length: 1.6, fade: 0.8 })
  else hiss(ctx, { at: 0.16, length: 0.6, from: 900, to: 120, volume: 0.55 * volume, q: 1.1, rasp: 22 })
  // Bone giving way, in splinters
  for (let i = 0; i < 5; i++) hiss(ctx, { at: i * 0.045 + Math.random() * 0.025, length: 0.06, from: 1700 + Math.random() * 1500, to: 400, volume: 0.26 * volume, q: 1.4, attack: 0.003 })
  voice(ctx, { at: 0.1, length: 0.4, from: 120, to: 36, volume: 0.6 * volume, type: 'sine', attack: 0.005 })
})
export const playThudSound = baked(0.5, 3, (ctx, volume) => {
  voice(ctx, { length: 0.28, from: 105, to: 40, volume: 0.5 * volume, type: 'sine', attack: 0.004 })
  hiss(ctx, { length: 0.16, from: 600, to: 140, volume: 0.24 * volume, attack: 0.004 })
})
export const playPowerDownSound = baked(2.3, 1, (ctx, volume) => {
  voice(ctx, { length: 2.1, from: 460, to: 26, volume: 0.34 * volume, rasp: 26 })
  hiss(ctx, { length: 0.7, from: 4200, to: 700, volume: 0.24 * volume, rasp: 48 })
})
/**
 * A machine screaming: sirens ring-modulated into metal, a grinding roar underneath, and tearing steel on top.
 * Everything runs through a limiter, so it is as loud as it can be without crackling.
 */
export const playMechanicalScream = (volume: number, length = 2.6) => play(volume, ctx => {
  const now = ctx.currentTime, limiter = ctx.createDynamicsCompressor(), master = ctx.createGain()
  limiter.threshold.value = -14; limiter.knee.value = 4; limiter.ratio.value = 18; limiter.attack.value = 0.002; limiter.release.value = 0.09
  master.gain.setValueAtTime(0.0001, now)
  master.gain.exponentialRampToValueAtTime(1.15 * volume, now + 0.03)
  master.gain.setValueAtTime(1.15 * volume, now + length - 0.35)
  master.gain.exponentialRampToValueAtTime(0.0001, now + length)
  limiter.connect(master).connect(speakers(ctx))
  const curve = new Float32Array(1024).map((_, i) => Math.tanh((i / 512 - 1) * 5)), drive = ctx.createWaveShaper()
  drive.curve = curve; drive.oversample = '2x'; drive.connect(limiter)
  // Metal: tones multiplied together, which leaves only clashing overtones
  for (const [from, peak, to, metal, level] of [[340, 1480, 820, 187, 0.5], [515, 2230, 1190, 263, 0.38], [205, 890, 410, 71, 0.55]]) {
    const tone = ctx.createOscillator(), ring = ctx.createGain(), clash = ctx.createOscillator(), out = ctx.createGain(), shiver = ctx.createOscillator(), depth = ctx.createGain()
    tone.type = 'sawtooth'; tone.frequency.setValueAtTime(from, now); tone.frequency.exponentialRampToValueAtTime(peak, now + 0.22); tone.frequency.setValueAtTime(peak, now + length * 0.55); tone.frequency.exponentialRampToValueAtTime(to, now + length)
    shiver.setPeriodicWave(roundWave(ctx)); shiver.frequency.value = 27 + metal % 9; depth.gain.value = peak * 0.09; shiver.connect(depth).connect(tone.frequency)
    clash.type = 'square'; clash.frequency.setValueAtTime(metal, now); clash.frequency.linearRampToValueAtTime(metal * 1.6, now + length)
    ring.gain.value = 0; clash.connect(ring.gain); out.gain.value = level
    tone.connect(ring).connect(out).connect(drive)
    for (const source of [tone, clash, shiver]) { source.start(now); source.stop(now + length) }
  }
  // The roar underneath and the shriek of tearing steel
  for (const [type, from, to, q, level, rate] of [['bandpass', 260, 480, 1.2, 1.5, 19], ['bandpass', 3100, 5200, 7, 1.3, 43]] as const) {
    const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), out = ctx.createGain(), wobble = ctx.createOscillator(), depth = ctx.createGain()
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noise.buffer = buffer; noise.loop = true
    filter.type = type; filter.Q.value = q; filter.frequency.setValueAtTime(from, now); filter.frequency.linearRampToValueAtTime(to, now + length)
    out.gain.value = level * 0.6; depth.gain.value = level * 0.4; wobble.setPeriodicWave(roundWave(ctx)); wobble.frequency.value = rate; wobble.connect(depth).connect(out.gain)
    noise.connect(filter).connect(out).connect(drive)
    noise.start(now); noise.stop(now + length); wobble.start(now); wobble.stop(now + length)
  }
})

// ---- The Creature and the Mannequin --------------------------------------------------------------
/** A throat: a buzzing note shaped by two resonances that slide like a mouth opening and closing */
function throat(ctx: Ctx, { at = 0, length, pitch, to, mouth, volume, rasp, attack = 0.08 }: { at?: number; length: number; pitch: number; to: number; mouth: readonly [number, number, number, number]; volume: number; rasp?: number; attack?: number }) {
  const start = ctx.currentTime + at, tone = ctx.createOscillator(), wobble = ctx.createOscillator(), depth = ctx.createGain(), end = output(ctx, volume, start, length, attack)
  const into = rasp ? flutter(ctx, end, rasp, start, length) : end
  tone.type = 'sawtooth'; tone.frequency.setValueAtTime(pitch, start); tone.frequency.exponentialRampToValueAtTime(to, start + length)
  wobble.frequency.value = 5 + Math.random() * 4; depth.gain.value = pitch * 0.05; wobble.connect(depth).connect(tone.frequency)
  for (const [from, till] of [[mouth[0], mouth[1]], [mouth[2], mouth[3]]]) {
    const shape = ctx.createBiquadFilter()
    shape.type = 'bandpass'; shape.Q.value = 5; shape.frequency.setValueAtTime(from, start); shape.frequency.exponentialRampToValueAtTime(till, start + length)
    tone.connect(shape).connect(into)
  }
  for (const source of [tone, wobble]) { source.start(start); source.stop(start + length + 0.02) }
}
/**
 * The Creature is never quite silent. A recorded groan comes and goes, a little different each time, from wherever it is.
 * It moves with it, so it can be followed by ear through the walls.
 */
export class Groaner {
  private chain: Spot | null = null
  private level: GainNode | null = null
  private source: AudioBufferSourceNode | null = null
  private wait = 0.5
  /** `loud` is 1 beside it and 0 out of earshot */
  update(dt: number, at: Place, loud: number, quiet: boolean) {
    const ctx = getAudio()
    if (!ctx) return
    if (!this.chain || !this.level) {
      this.chain = spot(ctx, at); this.level = ctx.createGain(); this.level.gain.value = 0; this.level.connect(this.chain.input)
    }
    const { panner, wall } = this.chain, now = ctx.currentTime
    if (Math.abs(panner.positionX.value - at.x) + Math.abs(panner.positionZ.value - at.z) + Math.abs(panner.positionY.value - at.y) > 0.05) { panner.positionX.value = at.x; panner.positionY.value = at.y; panner.positionZ.value = at.z }
    wall.frequency.setTargetAtTime(at.muffled ? 700 : 16000, now, 0.25)
    this.level.gain.setTargetAtTime(quiet ? 0 : loud, now, quiet ? 0.08 : 0.3)
    if (this.source || quiet || loud < 0.02 || (this.wait -= dt) > 0) return
    const buffer = getSample('groan')
    if (!buffer) return
    const source = this.source = ctx.createBufferSource(), rate = 0.72 + Math.random() * 0.4
    source.buffer = buffer; source.playbackRate.value = rate
    // It bends as it goes, like something running out of breath
    source.playbackRate.linearRampToValueAtTime(rate * (0.86 + Math.random() * 0.2), now + buffer.duration / rate)
    source.connect(this.level); source.start()
    source.onended = () => { source.disconnect(); if (this.source === source) this.source = null }
    this.wait = 0.4 + Math.random() * 2.6
  }
  stop() {
    const { source, level, chain } = this, ctx = getAudio()
    this.source = null; this.level = null; this.chain = null
    if (ctx) level?.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    setTimeout(() => { try { source?.stop() } catch { /* Already over */ } level?.disconnect(); chain?.wall.disconnect(); chain?.panner.disconnect() }, 400)
  }
}
/** It has seen someone */
export const playCreatureShriek = baked(1.9, 2, (ctx, volume) => {
  throat(ctx, { length: 1.5, pitch: 300, to: 880, mouth: [900, 1900, 2300, 3300], volume: 1.5 * volume, rasp: 43, attack: 0.06 })
  throat(ctx, { length: 1.5, pitch: 415, to: 640, mouth: [700, 1500, 1900, 2800], volume: 1.2 * volume, rasp: 57, attack: 0.06 })
  throat(ctx, { length: 1.7, pitch: 104, to: 58, mouth: [420, 300, 1000, 700], volume: 1.6 * volume, rasp: 23, attack: 0.05 })
  hiss(ctx, { length: 1.4, from: 2600, to: 1200, volume: 0.2 * volume, q: 1.2, rasp: 37 })
})
/** Breathing in its victim's face */
export const playCreatureBreath = baked(1.9, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.8, from: 380, to: 1300, volume: 0.24 * volume, q: 2, attack: 0.3, rasp: 15 })
  throat(ctx, { at: 0.55, length: 1.1, pitch: 82 + Math.random() * 20, to: 54, mouth: [560, 280, 1200, 700], volume: 1.3 * volume, rasp: 19, attack: 0.12 })
})
export const playCreatureDeath = baked(2.7, 1, (ctx, volume) => {
  throat(ctx, { length: 2.4, pitch: 520, to: 46, mouth: [1600, 260, 2700, 620], volume: 1.7 * volume, rasp: 26, attack: 0.04 })
  hiss(ctx, { at: 0.4, length: 2, from: 900, to: 160, volume: 0.24 * volume, q: 3, rasp: 12, attack: 0.3 })
})
/** Bare, wet feet with far too much on top of them */
export const playWetStepSound = baked(1, 5, (ctx, volume) => {
  heavyStep(ctx, volume, { weight: 0.75, pitch: 88, ring: 0.2, grit: 0.05 })
  sample(ctx, 'rip', { volume: 0.2 * volume, rate: 0.7 + Math.random() * 0.2, skip: 0.42, length: 0.2, fade: 0.14, attack: 0.012, dull: 1500 })
  hiss(ctx, { at: 0.1, length: 0.11, from: 800, to: 1900, volume: 0.09 * volume, q: 3.4, attack: 0.03 }) // Peeling off again
})
/** Hard, hollow feet on a steel deck, set down like heels: the only sound the Mannequin makes on its own */
export const playPlasticStepSound = baked(0.9, 5, (ctx, volume) => {
  const off = 0.92 + Math.random() * 0.16
  heavyStep(ctx, volume * 0.8, { weight: 0.4, pitch: 120, ring: 0.24, grit: 0.12 })
  voice(ctx, { length: 0.08, from: 610 * off, to: 350 * off, volume: 0.34 * volume, type: 'triangle', attack: 0.003 })
  hiss(ctx, { at: 0.07, length: 0.035, from: 3100, to: 1500, volume: 0.14 * volume, q: 2, attack: 0.003 })
  voice(ctx, { at: 0.07, length: 0.06, from: 820 * off, to: 540 * off, volume: 0.14 * volume, type: 'triangle', attack: 0.003 })
})
/** Bullets landing in flesh and in plastic */
export const playFleshHitSound = baked(0.5, 5, (ctx, volume) => {
  hiss(ctx, { length: 0.1, from: 1300, to: 240, volume: 0.34 * volume, q: 1.1, attack: 0.003 })
  voice(ctx, { length: 0.12, from: 150, to: 55, volume: 0.34 * volume, type: 'triangle', attack: 0.003 })
  sample(ctx, 'rip', { volume: 0.5 * volume, rate: 1.1 + Math.random() * 0.4, skip: WET[Math.floor(Math.random() * WET.length)], length: 0.22, fade: 0.16 })
})
export const playPlasticHitSound = baked(0.2, 4, (ctx, volume) => {
  voice(ctx, { length: 0.08, from: 980 + Math.random() * 200, to: 420, volume: 0.26 * volume, type: 'triangle', attack: 0.002 })
  hiss(ctx, { length: 0.06, from: 3800, to: 1100, volume: 0.32 * volume, q: 1.6, attack: 0.001 })
})
/** A skull meeting something harder */
export const playSkullKnockSound = baked(0.3, 4, (ctx, volume) => {
  voice(ctx, { length: 0.16, from: 300, to: 62, volume: 0.75 * volume, type: 'triangle', attack: 0.002 })
  voice(ctx, { length: 0.09, from: 720, to: 260, volume: 0.35 * volume, type: 'square', attack: 0.002 })
  hiss(ctx, { length: 0.11, from: 2600, to: 350, volume: 0.5 * volume, q: 0.9, attack: 0.002 })
})
/** Tearing loose from something's grip */
export const playBreakFreeSound = () => play(1, ctx => {
  hiss(ctx, { length: 0.32, from: 500, to: 3200, volume: 0.36, q: 1.1, attack: 0.03 })
})
export const playStruggleSound = () => play(1, ctx => hiss(ctx, { length: 0.07, from: 900 + Math.random() * 500, to: 420, volume: 0.15, q: 1.2, attack: 0.006 }))

// ---- Feet, hands and bullets on different things ---------------------------------------------------
/** What is underfoot: open deck, a thin plate over a long drop, or somewhere wet */
export type Ground = 'deck' | 'plate' | 'wet'
const BOOTS: Record<Ground, (volume: number) => void> = Object.fromEntries((['deck', 'plate', 'wet'] as const).map(ground => [ground, baked(0.6, 6, (ctx, v) => {
  const off = 0.88 + Math.random() * 0.26
  // Heel, then the ball of the foot a moment later
  voice(ctx, { length: 0.12, from: (ground === 'plate' ? 150 : 98) * off, to: 44, volume: 0.17 * v, type: 'sine', attack: 0.004 })
  hiss(ctx, { length: 0.05, from: 1400 * off, to: 380, volume: 0.1 * v, q: 0.8, attack: 0.003 })
  hiss(ctx, { at: 0.055 + Math.random() * 0.02, length: 0.06, from: 2300 * off, to: 800, volume: 0.045 * v, q: 1.3, attack: 0.005 })
  if (ground === 'plate') [417, 688, 1121].forEach((pitch, i) => voice(ctx, { length: 0.42 - i * 0.1, from: pitch * off, to: pitch * off * 0.985, volume: 0.022 * v / (i + 1), type: 'sine', attack: 0.004 }))
  else sample(ctx, 'crack', { volume: 0.035 * v, rate: 0.6 + Math.random() * 0.25, skip: 0.05, length: 0.3, fade: 0.25, dull: 1400 }) // The deck answering, very quietly
  if (ground === 'wet') { hiss(ctx, { length: 0.14, from: 900, to: 2100, volume: 0.07 * v, q: 2.6, attack: 0.025, rasp: 30 }); hiss(ctx, { at: 0.1, length: 0.09, from: 2400, to: 1100, volume: 0.03 * v, q: 4, attack: 0.012 }) }
})])) as Record<Ground, (volume: number) => void>
/** One of the player's own steps. No two land quite the same. */
export const playStep = (ground: Ground, strength: number) => BOOTS[ground](strength * (0.75 + Math.random() * 0.5))
/** A palm on steel */
export const playPalmSound = baked(0.4, 4, (ctx, strength) => {
  const off = 0.9 + Math.random() * 0.2
  hiss(ctx, { length: 0.05, from: 900 * off, to: 300, volume: 0.12 * strength, q: 0.8, attack: 0.002 })
  voice(ctx, { length: 0.26, from: 188 * off, to: 176 * off, volume: 0.045 * strength, type: 'triangle', attack: 0.003 })
})
/** Two feet arriving at once */
export const playLandSound = baked(0.4, 3, (ctx, strength) => {
  voice(ctx, { length: 0.2, from: 112, to: 38, volume: 0.3 * strength, type: 'sine', attack: 0.003 })
  hiss(ctx, { length: 0.1, from: 1100, to: 220, volume: 0.17 * strength, q: 0.8, attack: 0.002 })
  hiss(ctx, { at: 0.07, length: 0.12, from: 3200, to: 1700, volume: 0.03 * strength, q: 4, rasp: 41 }) // Whatever is on the belt rattles
})
/** A short scrape. Played over and over while sliding, each one overlapping the last, so it never sounds like a loop. */
export const playScrapeSound = (strength: number) => play(strength, ctx => {
  hiss(ctx, { length: 0.34, from: 1700 + Math.random() * 1500, to: 900 + Math.random() * 700, volume: 0.075 * strength, q: 2.2, attack: 0.08, rasp: 24 + Math.random() * 30 })
  if (Math.random() < 0.35) voice(ctx, { length: 0.22, from: 720 + Math.random() * 500, to: 610 + Math.random() * 300, volume: 0.014 * strength, type: 'triangle', attack: 0.05 })
})
/** A bullet that found the ship instead */
export const playRicochetSound = baked(0.8, 6, (ctx, volume) => {
  const pitch = 1500 + Math.random() * 1700
  hiss(ctx, { length: 0.04, from: 5200, to: 1900, volume: 0.24 * volume, attack: 0.001 })
  voice(ctx, { length: 0.13, from: pitch * 0.5, to: pitch * 0.48, volume: 0.09 * volume, type: 'triangle', attack: 0.001 })
  if (Math.random() < 0.45) voice(ctx, { at: 0.02, length: 0.3 + Math.random() * 0.2, from: pitch, to: pitch * 0.42, volume: 0.05 * volume, type: 'sine', attack: 0.006 })
})
/** An empty shell bouncing away */
export const playShellSound = baked(1.1, 4, (ctx, volume) => {
  for (let i = 0, at = 0.32 + Math.random() * 0.1, gap = 0.12; i < 4; i++, at += gap, gap *= 0.62) voice(ctx, { at, length: 0.07, from: 3900 + Math.random() * 900, to: 3700, volume: 0.03 * volume / (i + 1), type: 'sine', attack: 0.001 })
})
/** Something taken off the belt, or put back on it */
export const playGrabSound = (taken: boolean) => play(1, ctx => {
  hiss(ctx, { length: 0.12, from: taken ? 700 : 1500, to: taken ? 1700 : 600, volume: 0.09, q: 1.1, attack: 0.02 }) // Webbing
  hiss(ctx, { at: taken ? 0.05 : 0.09, length: 0.03, from: 2600, to: 1100, volume: 0.2, q: 1, attack: 0.001 }) // A clip
})

// ---- The player's own body -------------------------------------------------------------------------
/** `fear` runs from 0 to 1 */
export const playHeartSound = (fear: number) => play(fear, ctx => {
  ;[0, 0.17 - fear * 0.05].forEach((at, i) => voice(ctx, { at, length: 0.15, from: 68 - i * 8, to: 34, volume: (i ? 0.26 : 0.4) * fear, type: 'sine', attack: 0.012 }))
})
export const playBreathSound = (fear: number, inward: boolean) => play(fear, ctx => {
  hiss(ctx, { length: inward ? 0.55 : 0.75, from: inward ? 700 : 1300, to: inward ? 1600 : 480, volume: 0.045 * fear, q: 1.3, attack: 0.2 })
})

// ---- The ship settling, and whoever else is on it --------------------------------------------------
/** A plate giving way somewhere in the hull */
// ---- The arcade ---------------------------------------------------------------------------------
/** A coin, dropped in a slot by nobody, all the way down to the tray */
export const playCoinSound = baked(1.6, 4, (ctx, volume) => {
  for (let i = 0, at = 0, falls = 3 + Math.floor(Math.random() * 3); i < falls; i++, at += 0.07 + Math.random() * 0.13) hiss(ctx, { at, length: 0.05, from: 5200 + Math.random() * 1600, to: 3600, volume: 0.13 * volume, q: 3, attack: 0.001 })
  hiss(ctx, { at: 0.5, length: 0.12, from: 900, to: 300, volume: 0.09 * volume, q: 1.2, attack: 0.002 })
})
export const playPlateSound = (volume: number) => play(volume, ctx => {
  const rate = 0.45 + Math.random() * 0.4
  if (!sample(ctx, 'crack', { volume: 0.7 * volume, rate, fade: 0.4, dull: 5200 })) voice(ctx, { length: 0.9, from: 88, to: 31, volume: 0.4 * volume, type: 'sine', attack: 0.004 })
  if (Math.random() < 0.5) sample(ctx, 'crack', { at: 0.5 + Math.random() * 0.7, volume: 0.3 * volume, rate: rate * 0.8, fade: 0.5, dull: 1500 })
})
/** Steel taking weight somewhere: a stick-slip groan that slides and catches */
export const playCreakSound = baked(5.6, 4, (ctx, volume) => {
  let at = 0
  for (let i = 0, slips = 2 + Math.floor(Math.random() * 3); i < slips; i++) {
    const pitch = 74 + Math.random() * 120, length = 0.35 + Math.random() * 0.9
    voice(ctx, { at, length, from: pitch, to: pitch * (0.7 + Math.random() * 0.7), volume: 0.11 * volume, rasp: 17 + Math.random() * 26, attack: length * 0.4 })
    hiss(ctx, { at, length, from: pitch * 7, to: pitch * 5, volume: 0.05 * volume, q: 11, attack: length * 0.3, rasp: 31 })
    at += length * (0.5 + Math.random() * 0.6)
  }
})
/** Forty metres of old scaffolding shifting its weight: slow, low, and it does not stop when it ought to */
export const playGroanSound = baked(6.8, 4, (ctx, volume) => {
  const root = 43 + Math.random() * 22, long = 2.6 + Math.random() * 1.8
  for (const [ratio, level, rasp] of [[1, 0.13, 6], [1.51, 0.07, 9], [2.76, 0.035, 13]]) voice(ctx, { length: long, from: root * ratio, to: root * ratio * (0.78 + Math.random() * 0.34), volume: level * volume, rasp: rasp + Math.random() * 5, attack: long * 0.45 })
  hiss(ctx, { at: 0.2, length: long * 0.9, from: root * 13, to: root * 8, volume: 0.045 * volume, q: 14, attack: long * 0.4, rasp: 19 })
  // Then something gives, a little
  sample(ctx, 'crack', { at: long * 0.82, volume: 0.34 * volume, rate: 0.26 + Math.random() * 0.12, fade: 0.9, dull: 1100 })
  if (Math.random() < 0.6) { const ring = 210 + Math.random() * 130; [1, 2.76, 5.4].forEach((ratio, n) => voice(ctx, { at: long * 0.84, length: 1.5 / (n + 1), from: ring * ratio, to: ring * ratio * 0.995, volume: 0.05 * volume / (n + 1), type: 'sine', attack: 0.003 })) }
})
/** Someone, or something, knocking along a pipe */
export const playKnockSound = baked(3, 4, (ctx, volume) => {
  const pitch = 290 + Math.random() * 220
  for (let i = 0, at = 0, knocks = 1 + Math.floor(Math.random() * 4); i < knocks; i++, at += 0.2 + Math.random() * 0.45) [1, 2.76, 5.4].forEach((ratio, n) => voice(ctx, { at, length: 0.55 / (n + 1), from: pitch * ratio, to: pitch * ratio * 0.99, volume: 0.12 * volume / (n + 1), type: 'sine', attack: 0.002 }))
})
export const playVentSound = baked(3.6, 3, (ctx, volume) => {
  const length = 1.4 + Math.random() * 1.8
  hiss(ctx, { length, from: 900 + Math.random() * 700, to: 420, volume: 0.09 * volume, q: 0.8, attack: length * 0.3 })
  hiss(ctx, { at: 0.2, length: length * 0.7, from: 230, to: 190, volume: 0.1 * volume, q: 5, attack: 0.3, rasp: 13 + Math.random() * 8 }) // Its cover buzzing
})
export const playDripSound = baked(3.6, 4, (ctx, volume) => {
  for (let i = 0, at = 0, drips = 1 + Math.floor(Math.random() * 3); i < drips; i++, at += 0.5 + Math.random() * 1.1) { const pitch = 620 + Math.random() * 500; voice(ctx, { at, length: 0.09, from: pitch, to: pitch * 1.9, volume: 0.09 * volume, type: 'sine', attack: 0.004 }) }
})
export const playSlamSound = baked(1.2, 2, (ctx, volume) => {
  voice(ctx, { length: 0.9, from: 88, to: 31, volume: 0.5 * volume, type: 'sine', attack: 0.004 })
  hiss(ctx, { length: 0.5, from: 700, to: 110, volume: 0.24 * volume, q: 0.7, attack: 0.003 })
  voice(ctx, { at: 0.09, length: 0.8, from: 171, to: 164, volume: 0.09 * volume, type: 'triangle', attack: 0.004 })
})
export const playChainSound = baked(2, 3, (ctx, volume) => {
  for (let i = 0, at = 0; i < 9; i++, at += 0.05 + Math.random() * 0.16) voice(ctx, { at, length: 0.09, from: 1700 + Math.random() * 1500, to: 1600, volume: 0.03 * volume, type: 'triangle', attack: 0.001 })
})
/** One footfall of nobody in particular. A walk is several of these, further on each time. */
export const playFarStepSound = baked(0.3, 4, (ctx, volume) => {
  voice(ctx, { length: 0.13, from: 104 + Math.random() * 16, to: 46, volume: 0.24 * volume, type: 'sine', attack: 0.004 })
  hiss(ctx, { length: 0.06, from: 900, to: 260, volume: 0.09 * volume, attack: 0.003 })
})

// ---- Things people wear ------------------------------------------------------------------------
const strings = new Map<number, AudioBuffer>()
let amp: Float32Array<ArrayBuffer> | null = null
/** One note on the bass, through an amp that has been dropped */
export const playBassSound = (semitones: number, volume: number) => play(volume, ctx => {
  let string = strings.get(semitones)
  if (!string) {
    const made = pluck(41.2 * 2 ** (semitones / 12), 1.7, 32000)
    string = ctx.createBuffer(1, made.length, 32000); string.copyToChannel(made, 0); strings.set(semitones, string)
  }
  amp ??= Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.2) * 0.8)
  const source = ctx.createBufferSource(), drive = ctx.createWaveShaper(), body = ctx.createBiquadFilter(), top = ctx.createBiquadFilter(), gain = ctx.createGain()
  source.buffer = string; drive.curve = amp
  // Headsets and laptops have no real bass, so the growl above it has to carry the note
  body.type = 'peaking'; body.frequency.value = 180; body.gain.value = 7; top.type = 'lowpass'; top.frequency.value = 2100; gain.gain.value = volume * 0.62
  source.connect(drive).connect(body).connect(top).connect(gain).connect(speakers(ctx)); source.start()
  until(ctx.currentTime + string.duration)
})
export const playBubbleSound = baked(0.12, 5, (ctx, volume) => hiss(ctx, { length: 0.07, from: 420 + Math.random() * 380, to: 900 + Math.random() * 500, volume: 0.2 * volume, q: 4, attack: 0.012 }))
/** Everybody, everywhere, has just been found: something very large, hit once, and the hall it was hit in. No note to it at all. */
export const playPingSound = baked(1.4, 2, (ctx, volume) => {
  hiss(ctx, { length: 0.16, from: 420, to: 90, volume: 0.9 * volume, q: 0.6, attack: 0.002 }); hiss(ctx, { length: 0.03, from: 1700, to: 600, volume: 0.3 * volume, q: 0.7, attack: 0.001 }); hiss(ctx, { at: 0.1, length: 1.1, from: 260, to: 70, volume: 0.22 * volume, q: 0.6, attack: 0.06 })
})

// ---- Dredge ------------------------------------------------------------------------------------
/** A third of a ton of iron leaving his arm, and the chain going out after it */
export const playAnchorSound = baked(1.3, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.42, from: 260, to: 1500, volume: 0.42 * volume, q: 1, attack: 0.05 })
  voice(ctx, { length: 0.5, from: 74, to: 48, volume: 0.36 * volume, rasp: 21 })
  for (let i = 0; i < 17; i++) { const at = 0.03 + i * 0.047 + Math.random() * 0.012; hiss(ctx, { at, length: 0.035, from: 2300 + Math.random() * 1900, to: 1400, volume: 0.12 * volume, q: 9, attack: 0.001 }); hiss(ctx, { at, length: 0.05, from: 540 + Math.random() * 180, to: 330, volume: 0.13 * volume, q: 7, attack: 0.001 }) }
})
/** And stopping */
export const playAnchorHitSound = baked(2.1, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.2, from: 230, to: 60, volume: 0.95 * volume, q: 0.7, attack: 0.002 })
  for (const [pitch, long, loud] of [[212, 1.7, 0.2], [341, 1.2, 0.13], [587, 0.8, 0.09], [893, 0.5, 0.06]]) voice(ctx, { length: long, from: pitch * (0.98 + Math.random() * 0.04), to: pitch * 0.985, volume: loud * volume, attack: 0.002, type: 'triangle' })
  hiss(ctx, { length: 0.35, from: 3100, to: 900, volume: 0.24 * volume, q: 1.2, attack: 0.002 })
})
/** The winch in his chest taking in chain, a pawl at a time */
export const playWinchSound = baked(0.42, 5, (ctx, volume) => {
  voice(ctx, { length: 0.38, from: 58, to: 66, volume: 0.17 * volume, rasp: 27, attack: 0.04 })
  for (let i = 0; i < 6; i++) { hiss(ctx, { at: i * 0.062, length: 0.03, from: 1700 + Math.random() * 700, to: 1100, volume: 0.17 * volume, q: 8, attack: 0.001 }); hiss(ctx, { at: i * 0.062 + 0.012, length: 0.05, from: 420, to: 260, volume: 0.14 * volume, q: 5, attack: 0.001 }) }
})
/** Somebody's whole chassis coming apart at once, and then landing */
export const playBlowApartSound = baked(2.6, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.9, from: 420, to: 38, volume: 1.2 * volume, q: 0.5, attack: 0.002 }); voice(ctx, { length: 0.7, from: 120, to: 26, volume: 0.7 * volume, attack: 0.002, type: 'sine' })
  // Wet, coming down over the next couple of seconds
  for (let i = 0; i < 26; i++) { const at = 0.35 + Math.random() ** 1.5 * 2; hiss(ctx, { at, length: 0.05 + Math.random() * 0.09, from: 380 + Math.random() * 900, to: 160, volume: (0.42 - at * 0.13) * volume, q: 1.6, attack: 0.002 }) }
  hiss(ctx, { length: 0.3, from: 170, to: 45, volume: 1.1 * volume, q: 0.7, attack: 0.002 })
  hiss(ctx, { length: 0.62, from: 1900, to: 260, volume: 0.42 * volume, q: 1.4, attack: 0.004, rasp: 44 })
  voice(ctx, { length: 0.55, from: 410, to: 62, volume: 0.3 * volume, rasp: 63, type: 'square', attack: 0.003 })
  for (let i = 0; i < 9; i++) hiss(ctx, { at: 0.02 + Math.random() * 0.42, length: 0.045, from: 1200 + Math.random() * 3200, to: 700, volume: 0.2 * volume, q: 6, attack: 0.001 })
  for (let i = 0; i < 4; i++) hiss(ctx, { at: 0.5 + Math.random() * 0.8, length: 0.05, from: 3600 + Math.random() * 1500, to: 2400, volume: 0.05 * volume, q: 14, attack: 0.001 })
})

// ---- Weather -----------------------------------------------------------------------------------
/** Overhead: the tear first, then the weight of it coming down, then it rolling away along the bottom of the cloud for as long as it feels like */
export const playThunderSound = baked(8.5, 4, (ctx, volume) => {
  for (let i = 0, at = 0; i < 6; i++) { hiss(ctx, { at, length: 0.12 + Math.random() * 0.16, from: 1500 + Math.random() * 1700, to: 240, volume: (0.42 - i * 0.05) * volume, q: 0.7, attack: 0.004 }); at += 0.03 + Math.random() * 0.09 }
  sample(ctx, 'crack', { at: 0.05, volume: 0.5 * volume, rate: 0.22 + Math.random() * 0.08, fade: 1, dull: 1500 })
  hiss(ctx, { at: 0.12, length: 2.6, from: 190, to: 48, volume: 1.3 * volume, q: 0.6, attack: 0.09 })
  let at = 0.5
  for (let i = 0; i < 7; i++) { const long = 1 + Math.random() * 1.7; hiss(ctx, { at, length: long, from: 70 + Math.random() * 90, to: 34 + Math.random() * 18, volume: (0.95 - i * 0.11) * (0.55 + Math.random() * 0.5) * volume, q: 0.9, attack: long * (0.2 + Math.random() * 0.25), rasp: 5 + Math.random() * 7 }); at += 0.45 + Math.random() * 0.75 }
  voice(ctx, { at: 0.1, length: 3.8, from: 44, to: 27, volume: 0.26 * volume, attack: 0.12, type: 'sine' })
})
/** A sea with some weight behind it, arriving at the side of the ship */
export const playWaveHitSound = baked(3.4, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.5, from: 120, to: 42, volume: 0.9 * volume, q: 0.7, attack: 0.03 })
  hiss(ctx, { at: 0.06, length: 1.5, from: 900, to: 300, volume: 0.32 * volume, q: 0.6, attack: 0.16 })
  hiss(ctx, { at: 0.5, length: 2.6, from: 2600, to: 1300, volume: 0.12 * volume, q: 0.5, attack: 0.5 })
  for (let i = 0; i < 9; i++) hiss(ctx, { at: 0.7 + Math.random() * 1.9, length: 0.06, from: 1800 + Math.random() * 2600, to: 1000, volume: 0.035 * volume, q: 4, attack: 0.002 })
})

// ---- Water -------------------------------------------------------------------------------------
/** Somebody going into it, or coming out of it. A slap, then all of it falling back in. */
export const playSplashSound = baked(1.5, 5, (ctx, volume) => {
  hiss(ctx, { length: 0.16, from: 260, to: 90, volume: 0.75 * volume, q: 0.7, attack: 0.003 })
  hiss(ctx, { length: 0.5, from: 1500, to: 620, volume: 0.4 * volume, q: 0.6, attack: 0.008 }); hiss(ctx, { at: 0.09, length: 1.1, from: 3400, to: 1100, volume: 0.17 * volume, q: 0.5, attack: 0.12 })
  for (let i = 0; i < 9; i++) { const pitch = 380 + Math.random() * 900; voice(ctx, { at: 0.12 + Math.random() * 0.9, length: 0.05 + Math.random() * 0.06, from: pitch, to: pitch * 1.7, volume: 0.045 * volume, type: 'sine', attack: 0.006 }) }
})
/** One arm going through it */
export const playPaddleSound = baked(0.8, 6, (ctx, volume) => {
  hiss(ctx, { length: 0.6, from: 340, to: 900, volume: 0.24 * volume, q: 0.7, attack: 0.16 }); hiss(ctx, { at: 0.1, length: 0.45, from: 1900, to: 1200, volume: 0.06 * volume, q: 0.6, attack: 0.12 })
  for (let i = 0; i < 4; i++) { const pitch = 260 + Math.random() * 520; voice(ctx, { at: 0.12 + Math.random() * 0.45, length: 0.06 + Math.random() * 0.05, from: pitch, to: pitch * 1.8, volume: 0.05 * volume, type: 'sine', attack: 0.008 }) }
})
/** What is left of a breath, on its way up */
export const playBubblesSound = baked(1.3, 4, (ctx, volume) => { for (let i = 0; i < 16; i++) { const pitch = 170 + Math.random() * 420; voice(ctx, { at: i * 0.06 + Math.random() * 0.12, length: 0.07 + Math.random() * 0.05, from: pitch, to: pitch * 1.9, volume: (0.13 - i * 0.005) * volume, type: 'sine', attack: 0.008 }) } })

// ---- Molten's hand, on somebody ----------------------------------------------------------------
/** Fat in a pan, a very great deal of it, and then several seconds of somebody getting off their own bones: suction, bubbles, things letting go, and a pile of bones at the end */
export const playMeltSound = baked(7.2, 2, (ctx, volume) => {
  hiss(ctx, { length: 0.5, from: 5200, to: 7600, volume: 0.46 * volume, q: 0.5, attack: 0.004 }); hiss(ctx, { at: 0.05, length: 4.6, from: 6200, to: 2400, volume: 0.26 * volume, q: 0.45, attack: 0.05, rasp: 27 }); hiss(ctx, { length: 5.2, from: 210, to: 74, volume: 0.42 * volume, q: 0.8, attack: 0.3, rasp: 7 })
  for (let i = 0; i < 38; i++) { const at = Math.random() ** 1.3 * 4.4; hiss(ctx, { at, length: 0.012 + Math.random() * 0.03, from: 2600 + Math.random() * 5200, to: 1800 + Math.random() * 1400, volume: 0.2 * volume, q: 2.5, attack: 0.001 }) }
  // Big slow bubbles, coming up through something thick
  for (let i = 0; i < 30; i++) { const at = 0.6 + i * 0.17 + Math.random() * 0.2, pitch = 48 + Math.random() * 95; voice(ctx, { at, length: 0.1 + Math.random() * 0.14, from: pitch, to: pitch * (1.7 + Math.random() * 0.9), volume: (0.24 - at * 0.02) * volume, type: 'sine', attack: 0.014 }); hiss(ctx, { at: at + 0.09, length: 0.05, from: 900 + Math.random() * 700, to: 300, volume: 0.13 * volume, q: 3, attack: 0.002 }) }
  // Lumps of it dropping off, and landing in the rest of it
  for (let i = 0; i < 13; i++) { const at = 0.9 + Math.random() * 3.6; hiss(ctx, { at, length: 0.13, from: 1500, to: 240, volume: 0.3 * volume, q: 1.3, attack: 0.02 }); hiss(ctx, { at: at + 0.16, length: 0.2, from: 330, to: 95, volume: 0.5 * volume, q: 0.9, attack: 0.003 }) }
  // What was holding the jaw on
  for (const at of [1.7, 2.6, 3.3]) { voice(ctx, { at, length: 0.5, from: 130, to: 52, volume: 0.17 * volume, rasp: 19, attack: 0.1 }); hiss(ctx, { at: at + 0.4, length: 0.05, from: 2400, to: 700, volume: 0.32 * volume, q: 4, attack: 0.001 }) }
  // Bones, with nothing left to hold them up
  for (let i = 0; i < 15; i++) { const pitch = 520 + Math.random() * 1100, at = 4.7 + Math.random() ** 1.6 * 1.5; voice(ctx, { at, length: 0.07, from: pitch, to: pitch * 0.93, volume: 0.15 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at, length: 0.035, from: pitch * 2.2, to: pitch, volume: 0.24 * volume, q: 6, attack: 0.001 }) }
})
/** An iron hand taking heat: a tick or two, and air going the wrong way through a grate */
export const playHeatSound = baked(1.1, 4, (ctx, volume) => {
  hiss(ctx, { length: 1, from: 170, to: 520, volume: 0.34 * volume, q: 0.8, attack: 0.5, rasp: 23 }); hiss(ctx, { length: 1, from: 2200, to: 4200, volume: 0.045 * volume, q: 0.7, attack: 0.6 })
  for (let i = 0; i < 4; i++) { const pitch = 1500 + Math.random() * 1400; voice(ctx, { at: 0.15 + Math.random() * 0.8, length: 0.07, from: pitch, to: pitch * 0.98, volume: 0.045 * volume, type: 'triangle', attack: 0.001 }) }
})

// ---- Jackpot's wires ----------------------------------------------------------------------------
/** Four hundred volts finding out how far it has to jump. Higher the more of it there is: `volume` is that as well. */
export const playChargeSound = baked(0.6, 6, (ctx, volume) => {
  const hum = 100 * (1 + volume * 0.5)
  voice(ctx, { length: 0.5, from: hum, to: hum * 1.12, volume: 0.12 * volume, type: 'sawtooth', attack: 0.06 }); voice(ctx, { length: 0.5, from: hum * 6.02, to: hum * 7.4, volume: 0.035 * volume, type: 'square', attack: 0.1 })
  for (let i = 0; i < 9; i++) hiss(ctx, { at: Math.random() * 0.5, length: 0.008 + Math.random() * 0.02, from: 3200 + Math.random() * 4200, to: 2200, volume: (0.12 + Math.random() * 0.2) * volume, q: 1.4, attack: 0.001 })
})
/** Out of his hands all at once: a crack, and then a lot of thin things going past very quickly */
export const playWireSound = recorded((ctx, volume) => sample(ctx, 'wire', { volume, skip: 0.4 + Math.random() * 2, length: 0.8, attack: 0.004, fade: 0.4 }), baked(1.1, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.07, from: 6800, to: 900, volume: 0.62 * volume, q: 0.6, attack: 0.001 }); voice(ctx, { length: 0.24, from: 190, to: 46, volume: 0.34 * volume, type: 'sawtooth', attack: 0.002 })
  for (let i = 0; i < 4; i++) voice(ctx, { at: i * 0.02, length: 0.32, from: 1900 + Math.random() * 1500, to: 380 + Math.random() * 200, volume: 0.05 * volume, type: 'triangle', attack: 0.004 })
  for (let i = 0; i < 16; i++) hiss(ctx, { at: 0.05 + Math.random() ** 1.6 * 0.8, length: 0.01 + Math.random() * 0.018, from: 2600 + Math.random() * 4600, to: 1800, volume: 0.24 * volume, q: 1.6, attack: 0.001 })
}))
/** And it finds somebody, or a radiator */
export const playZapSound = recorded((ctx, volume) => sample(ctx, 'wire', { volume: volume * 0.95, skip: 1.6 + Math.random() * 1.8, length: 1.1, attack: 0.004, fade: 0.6 }), baked(1.3, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.05, from: 7800, to: 1500, volume: 0.7 * volume, q: 0.5, attack: 0.001 })
  for (let i = 0, at = 0.02; at < 0.9; i++) { const long = 0.03 + Math.random() * 0.07; voice(ctx, { at, length: long, from: 118 + Math.random() * 14, to: 96, volume: (0.34 - at * 0.26) * volume, type: 'sawtooth', attack: 0.002, rasp: 60 + Math.random() * 40 }); hiss(ctx, { at, length: long, from: 4200 + Math.random() * 2600, to: 2400, volume: (0.3 - at * 0.24) * volume, q: 0.9, attack: 0.001 }); at += long + Math.random() * 0.05 }
}))

/** The Gantry's, for as long as they are on somebody: mains hum with the top torn off it, and a crackle that never lands on the beat */
export const playBuzzSound = recorded(running('wire', 0.9, 4.4, 0.42, 0.75), baked(0.42, 6, (ctx, volume) => {
  voice(ctx, { length: 0.36, from: 120, to: 118, volume: 0.24 * volume, type: 'sawtooth', attack: 0.012, rasp: 50 }); voice(ctx, { length: 0.36, from: 720, to: 690, volume: 0.06 * volume, type: 'square', attack: 0.012, rasp: 100 })
  for (let at = 0.01; at < 0.3; at += 0.02 + Math.random() * 0.06) hiss(ctx, { at, length: 0.018 + Math.random() * 0.03, from: 5200 + Math.random() * 3200, to: 2600, volume: 0.24 * volume, q: 0.8, attack: 0.001 })
}))

// ---- Gunner's trench gun ------------------------------------------------------------------------
/** Half of it each: `home` is the second half, which is the one everybody runs from */
const rackOf = (home: boolean) => baked(0.55, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.1, from: home ? 1500 : 2300, to: home ? 2700 : 1200, volume: 0.26 * volume, q: 1.1, attack: 0.02 })
  hiss(ctx, { at: 0.085, length: 0.035, from: home ? 3400 : 2500, to: 900, volume: 0.6 * volume, q: 0.7, attack: 0.001 }); hiss(ctx, { at: 0.09, length: 0.08, from: home ? 520 : 760, to: 260, volume: 0.42 * volume, q: 1.3, attack: 0.001 })
  for (const [pitch, loud] of [[1380, 0.1], [2140, 0.07], [3320, 0.045]]) voice(ctx, { at: 0.087, length: 0.16, from: pitch * (home ? 1.14 : 1), to: pitch, volume: loud * volume, type: 'triangle', attack: 0.001 })
})
/** Back, and then home: the recording has both, one after the other */
export const playRackBackSound = recorded((ctx, volume) => sample(ctx, 'pump', { volume, length: 0.28, fade: 0.05 }), rackOf(false)), playRackHomeSound = recorded((ctx, volume) => sample(ctx, 'pump', { volume, skip: 0.285, length: 0.4, fade: 0.1 }), rackOf(true))
export const playBuckshotSound = recorded((ctx, volume) => sample(ctx, 'shotgun', { volume: volume * 1.15, rate: 0.98 + Math.random() * 0.04, fade: 0.4, send: 0.2 }), baked(2.6, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.03, from: 9000, to: 2400, volume: 1.1 * volume, q: 0.4, attack: 0.0005 }); hiss(ctx, { length: 0.22, from: 1900, to: 240, volume: 1 * volume, q: 0.5, attack: 0.001 })
  voice(ctx, { length: 0.34, from: 118, to: 34, volume: 0.95 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { at: 0.05, length: 2.1, from: 620, to: 90, volume: 0.32 * volume, q: 0.5, attack: 0.03 })
}))
/** What it says when there is nothing in it, and all it ever says in a lobby */
export const playDrySound = baked(0.3, 3, (ctx, volume) => { hiss(ctx, { length: 0.02, from: 4200, to: 1700, volume: 0.42 * volume, q: 0.8, attack: 0.0005 }); voice(ctx, { length: 0.07, from: 1720, to: 1500, volume: 0.09 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at: 0.03, length: 0.03, from: 900, to: 500, volume: 0.24 * volume, q: 1, attack: 0.001 }) })

// ---- The Outlaw's revolver -------------------------------------------------------------------------
/** Round it goes, twice: a wheel being let run, quick to begin with and then not, and nearly a foot of iron cutting the air up as it comes past */
export const playTwirlSound = baked(0.95, 4, (ctx, volume) => {
  for (let i = 0, at = 0.01, gap = 0.0155; at < 0.7; i++, at += gap, gap *= 1.055) { const last = Math.min(1, at / 0.7); hiss(ctx, { at, length: 0.012, from: 5200 - last * 1900, to: 2300, volume: (0.2 + last * 0.17) * volume, q: 2.6, attack: 0.0006 }); voice(ctx, { at, length: 0.026, from: 2850 - last * 700 + i % 3 * 90, to: 2300 - last * 600, volume: (0.032 + last * 0.03) * volume, type: 'triangle', attack: 0.0006 }) }
  for (const at of [0.05, 0.31]) { hiss(ctx, { at, length: 0.24, from: 260, to: 1150, volume: 0.42 * volume, q: 1.5, attack: 0.11 }); hiss(ctx, { at: at + 0.12, length: 0.15, from: 1100, to: 300, volume: 0.3 * volume, q: 1.3, attack: 0.02 }) }
  hiss(ctx, { at: 0.63, length: 0.05, from: 1500, to: 480, volume: 0.6 * volume, q: 0.9, attack: 0.001 }); voice(ctx, { at: 0.63, length: 0.12, from: 230, to: 118, volume: 0.26 * volume, type: 'triangle', attack: 0.001 })
})
/** Four clicks, one on top of the other, and everybody in the street stops talking */
export const playCockSound = baked(0.4, 4, (ctx, volume) => { [0, 0.034, 0.066, 0.108].forEach((at, i) => { hiss(ctx, { at, length: 0.016, from: 3300 + i * 520, to: 1300, volume: (0.34 + i * 0.12) * volume, q: 1.1, attack: 0.0005 }); voice(ctx, { at, length: 0.05 + i * 0.022, from: 1180 + i * 170, to: 1060 + i * 150, volume: (0.09 + i * 0.035) * volume, type: 'triangle', attack: 0.0006 }) }); voice(ctx, { at: 0.108, length: 0.2, from: 3150, to: 3090, volume: 0.03 * volume, type: 'sine', attack: 0.001 }) })
/** Bigger than a shotgun and a good deal more pleased with itself. It comes back off the other side of the street. */
export const playSixSound = baked(3.1, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.022, from: 11000, to: 3600, volume: 1.2 * volume, q: 0.35, attack: 0.0004 }); hiss(ctx, { length: 0.17, from: 2700, to: 330, volume: 1.1 * volume, q: 0.5, attack: 0.0008 }); voice(ctx, { length: 0.42, from: 172, to: 31, volume: 1.1 * volume, type: 'sine', attack: 0.0015 }); voice(ctx, { length: 0.12, from: 640, to: 140, volume: 0.42 * volume, type: 'square', attack: 0.001 })
  voice(ctx, { at: 0.012, length: 0.5, from: 940, to: 905, volume: 0.045 * volume, type: 'triangle', attack: 0.002 }); [0.19, 0.4, 0.71].forEach((at, i) => { hiss(ctx, { at, length: 0.3 + i * 0.16, from: 1250 - i * 290, to: 210, volume: (0.3 - i * 0.08) * volume, q: 0.6, attack: 0.012 + i * 0.012 }); voice(ctx, { at, length: 0.26, from: 92 - i * 12, to: 36, volume: (0.2 - i * 0.05) * volume, type: 'sine', attack: 0.01 }) }); hiss(ctx, { at: 0.08, length: 2.8, from: 520, to: 80, volume: 0.24 * volume, q: 0.5, attack: 0.05 })
})
/** Off a wall, and away. Every one is lower than the last, since it is slower than it was, and all of them go straight past somebody's ear. */
const whine = (n: number) => baked(1.25, 3, (ctx, volume) => {
  const high = (3300 - n * 330) * (0.94 + Math.random() * 0.12), long = 0.62 + n * 0.045; hiss(ctx, { length: 0.03, from: 7800, to: 2100, volume: 0.72 * volume, q: 0.5, attack: 0.0004 }); voice(ctx, { length: 0.1, from: 420 - n * 26, to: 130, volume: 0.42 * volume, type: 'triangle', attack: 0.0008 })
  voice(ctx, { at: 0.012, length: long, from: high, to: high * 0.27, volume: 0.17 * volume, type: 'sine', attack: 0.006 }); voice(ctx, { at: 0.012, length: long * 0.86, from: high * 1.507, to: high * 0.39, volume: 0.055 * volume, type: 'triangle', attack: 0.01, rasp: 62 - n * 5 }); hiss(ctx, { at: 0.014, length: long * 0.8, from: high * 1.1, to: high * 0.35, volume: 0.13 * volume, q: 9, attack: 0.012 })
  for (let i = 0; i < 4; i++) hiss(ctx, { at: 0.07 + Math.random() * 0.4, length: 0.02, from: 3000 + Math.random() * 1800, to: 1400, volume: 0.08 * volume, q: 1.6, attack: 0.001 })
})
const WHINES = [0, 1, 2, 3, 4, 5].map(whine)
export const playGlanceSound = (n: number, volume: number) => WHINES[Math.min(WHINES.length - 1, Math.max(0, n))](volume)
/** The drum, out on its arm. Then what was in it, on the floor. Then six more, and home. */
export const playDrumOutSound = baked(0.45, 3, (ctx, volume) => { hiss(ctx, { length: 0.022, from: 3900, to: 1500, volume: 0.42 * volume, q: 1, attack: 0.0006 }); hiss(ctx, { at: 0.03, length: 0.16, from: 1400, to: 2700, volume: 0.13 * volume, q: 2.6, attack: 0.05 }); voice(ctx, { at: 0.17, length: 0.13, from: 690, to: 610, volume: 0.13 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at: 0.17, length: 0.03, from: 1900, to: 700, volume: 0.42 * volume, q: 1, attack: 0.0006 }) })
export const playEmptiesSound = baked(1.5, 3, (ctx, volume) => { for (let i = 0; i < 6; i++) for (let k = 0, at = 0.3 + i * 0.043 + Math.random() * 0.05, gap = 0.15; k < 4; k++, at += gap, gap *= 0.56) { const ring = 2350 + i * 210 + Math.random() * 160; voice(ctx, { at, length: 0.11, from: ring, to: ring * 0.99, volume: 0.062 * volume / (k + 1), type: 'sine', attack: 0.0008 }); voice(ctx, { at, length: 0.05, from: ring * 2.41, to: ring * 2.4, volume: 0.024 * volume / (k + 1), type: 'triangle', attack: 0.0008 }) } for (let i = 0; i < 6; i++) hiss(ctx, { at: 0.42 + i * 0.105, length: 0.026, from: 2400 + i * 130, to: 950, volume: 0.24 * volume, q: 1.5, attack: 0.001 }) })
export const playDrumHomeSound = baked(0.5, 3, (ctx, volume) => { hiss(ctx, { length: 0.04, from: 2700, to: 640, volume: 0.8 * volume, q: 0.8, attack: 0.0006 }); voice(ctx, { length: 0.16, from: 340, to: 176, volume: 0.36 * volume, type: 'triangle', attack: 0.001 }); voice(ctx, { at: 0.006, length: 0.26, from: 1520, to: 1490, volume: 0.07 * volume, type: 'sine', attack: 0.001 }) })
/** A burner being leaned on for a moment, and something loose in the housing */
export const playBurnerSound = baked(0.7, 5, (ctx, volume) => { hiss(ctx, { length: 0.42, from: 520, to: 210, volume: 0.42 * volume, q: 0.6, attack: 0.07, rasp: 38 + Math.random() * 16 }); hiss(ctx, { length: 0.3, from: 2600, to: 1500, volume: 0.09 * volume, q: 1.2, attack: 0.06 }); voice(ctx, { length: 0.34, from: 74, to: 58, volume: 0.34 * volume, type: 'sine', attack: 0.05 }); for (let i = 0; i < 2; i++) voice(ctx, { at: 0.12 + i * 0.07 + Math.random() * 0.03, length: 0.07, from: 1180 + Math.random() * 240, to: 1120, volume: 0.035 * volume / (i + 1), type: 'triangle', attack: 0.0008 }) })

// ---- Things that get dropped, and things that go off --------------------------------------------
/** What each sort of thing says to the floor */
const KNOCKS = {
  china: baked(0.5, 4, (ctx, volume) => { const ring = 1900 + Math.random() * 700; voice(ctx, { length: 0.16, from: ring, to: ring * 0.99, volume: 0.16 * volume, type: 'triangle', attack: 0.001 }); voice(ctx, { length: 0.09, from: ring * 2.7, to: ring * 2.6, volume: 0.07 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { length: 0.02, from: 4600, to: 2400, volume: 0.3 * volume, attack: 0.0005 }) }),
  stone: baked(0.4, 4, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 1100 + Math.random() * 400, to: 320, volume: 0.7 * volume, q: 0.7, attack: 0.001 }); voice(ctx, { length: 0.07, from: 150, to: 70, volume: 0.36 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { at: 0.04, length: 0.12, from: 2600, to: 1200, volume: 0.08 * volume, attack: 0.01 }) }),
  metal: baked(0.8, 5, (ctx, volume) => { const ring = 420 + Math.random() * 260; hiss(ctx, { length: 0.03, from: 3200, to: 1200, volume: 0.5 * volume, attack: 0.0005 }); for (const [k, loud, long] of [[1, 0.14, 0.4], [2.76, 0.09, 0.3], [5.4, 0.05, 0.2]]) voice(ctx, { length: long, from: ring * k, to: ring * k * 0.985, volume: loud * volume, type: 'triangle', attack: 0.001 }) }),
  wood: baked(0.4, 4, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 620 + Math.random() * 240, to: 240, volume: 0.6 * volume, q: 1.6, attack: 0.001 }); voice(ctx, { length: 0.08, from: 210, to: 120, volume: 0.32 * volume, type: 'sine', attack: 0.001 }) }),
  meat: baked(0.5, 4, (ctx, volume) => { voice(ctx, { length: 0.14, from: 110, to: 44, volume: 0.6 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { length: 0.1, from: 520, to: 160, volume: 0.42 * volume, q: 0.7, attack: 0.002 }); hiss(ctx, { at: 0.03, length: 0.08, from: 1500, to: 700, volume: 0.1 * volume, attack: 0.01 }) }),
}
export const playKnockOf = (kind: keyof typeof KNOCKS, volume: number) => KNOCKS[kind](volume)
// ---- The bedroom, 1986, and what lives on its floor
/** A sash that has been painted shut at least once */
export const playSashSound = baked(1.1, 3, (ctx, volume) => { hiss(ctx, { length: 0.75, from: 480, to: 1150, volume: 0.42 * volume, q: 2.4, attack: 0.08, rasp: 24 }); voice(ctx, { length: 0.6, from: 190, to: 260, volume: 0.06 * volume, rasp: 11, attack: 0.1 }); hiss(ctx, { at: 0.78, length: 0.06, from: 900, to: 260, volume: 0.9 * volume, attack: 0.001 }); voice(ctx, { at: 0.78, length: 0.12, from: 150, to: 70, volume: 0.5 * volume, type: 'sine', attack: 0.001 }) })
/** Thirty slats, all of them in a hurry */
export const playBlindSound = baked(1, 3, (ctx, volume) => { hiss(ctx, { length: 0.5, from: 1400, to: 3000, volume: 0.12 * volume, q: 1.2, attack: 0.03 }); for (let i = 0; i < 26; i++) hiss(ctx, { at: i * 0.024 + Math.random() * 0.012, length: 0.018, from: 2600 + Math.random() * 2200, to: 1500, volume: (0.42 - i * 0.008) * volume, q: 2.2, attack: 0.0006 }) })
/** Down goes the key, and round goes the tape */
export const playTapeSound = baked(0.6, 3, (ctx, volume) => { hiss(ctx, { length: 0.022, from: 3000, to: 900, volume: 0.9 * volume, attack: 0.0006 }); voice(ctx, { length: 0.06, from: 260, to: 120, volume: 0.5 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at: 0.07, length: 0.02, from: 2400, to: 1100, volume: 0.45 * volume, attack: 0.0006 }); voice(ctx, { at: 0.1, length: 0.34, from: 90, to: 320, volume: 0.05 * volume, attack: 0.05 }) })
/** Through a slot it does not fit through, at some speed */
export const playSlurpSound = baked(1.4, 3, (ctx, volume) => { hiss(ctx, { length: 0.5, from: 500, to: 4200, volume: 0.7 * volume, q: 1.1, attack: 0.16 }); voice(ctx, { length: 0.42, from: 130, to: 760, volume: 0.24 * volume, attack: 0.1, rasp: 38 }); for (let i = 0; i < 12; i++) hiss(ctx, { at: 0.44 + Math.random() * 0.55, length: 0.03, from: 1800 + Math.random() * 1600, to: 600, volume: 0.6 * volume, attack: 0.0008 }); voice(ctx, { at: 0.44, length: 0.24, from: 180, to: 60, volume: 0.7 * volume, type: 'sine', attack: 0.002 }) })
/** Out of the other end of it, with the dust */
export const playVacEndSound = baked(1.5, 3, (ctx, volume) => { hiss(ctx, { length: 0.12, from: 2600, to: 500, volume: 1 * volume, q: 0.6, attack: 0.001 }); voice(ctx, { length: 0.22, from: 210, to: 52, volume: 0.8 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { at: 0.05, length: 1.2, from: 2400, to: 420, volume: 0.42 * volume, q: 0.7, attack: 0.02 }) })
/** A bone that was one, and is two */
export const playBoneSound = baked(0.7, 4, (ctx, volume) => { hiss(ctx, { length: 0.018, from: 4200, to: 900, volume: 1.1 * volume, attack: 0.0005 }); voice(ctx, { length: 0.05, from: 420, to: 130, volume: 0.6 * volume, type: 'triangle', attack: 0.0008 }); for (let i = 0; i < 5; i++) hiss(ctx, { at: 0.03 + Math.random() * 0.1, length: 0.014, from: 3000 + Math.random() * 1800, to: 800, volume: 0.6 * volume, attack: 0.0005 }); voice(ctx, { at: 0.01, length: 0.2, from: 110, to: 42, volume: 0.9 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { at: 0.08, length: 0.3, from: 640, to: 210, volume: 0.4 * volume, q: 1.4, attack: 0.02, rasp: 26 }) })
/** Something that does not want to open */
export const playStrainSound = baked(0.6, 5, (ctx, volume) => { voice(ctx, { length: 0.42, from: 74 + Math.random() * 40, to: 116 + Math.random() * 60, volume: 0.32 * volume, rasp: 21, attack: 0.07 }); hiss(ctx, { length: 0.4, from: 320, to: 680, volume: 0.32 * volume, q: 2.6, attack: 0.08, rasp: 17 }); hiss(ctx, { at: 0.2 + Math.random() * 0.15, length: 0.02, from: 1500, to: 500, volume: 0.4 * volume, attack: 0.001 }) })
/** A lot of kerosene, on fire, going past. Asked for again for as long as it is. */
export const playFlameSound = baked(0.9, 4, (ctx, volume) => { hiss(ctx, { length: 0.8, from: 320, to: 210, volume: 0.9 * volume, q: 0.5, attack: 0.18 }); hiss(ctx, { length: 0.8, from: 1300, to: 900, volume: 0.26 * volume, q: 0.6, attack: 0.2 }); voice(ctx, { length: 0.8, from: 410, to: 330, volume: 0.09 * volume, attack: 0.2 }); for (let i = 0; i < 7; i++) hiss(ctx, { at: Math.random() * 0.7, length: 0.02, from: 1800 + Math.random() * 1500, to: 700, volume: 0.35 * volume, attack: 0.0006 }) })
/** Outside, at night, in a warm year: something small in the grass, and somebody driving home */
export const playCricketSound = baked(1.2, 4, (ctx, volume) => { const note = 3900 + Math.random() * 500; for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) voice(ctx, { at: k * 0.34 + i * 0.034, length: 0.024, from: note, to: note * 1.02, volume: 0.09 * volume, type: 'sine', attack: 0.004 }) })
export const playPasserSound = baked(4.4, 3, (ctx, volume) => { hiss(ctx, { length: 2.1, from: 260, to: 620, volume: 0.32 * volume, q: 0.6, attack: 1.7 }); hiss(ctx, { at: 1.9, length: 2.3, from: 560, to: 200, volume: 0.32 * volume, q: 0.6, attack: 0.1 }); voice(ctx, { length: 2, from: 92, to: 98, volume: 0.06 * volume, attack: 1.5 }); voice(ctx, { at: 1.9, length: 2.2, from: 84, to: 74, volume: 0.06 * volume, attack: 0.1 }) })
export const playDogSound = baked(1.1, 3, (ctx, volume) => { for (const at of [0, 0.38]) { voice(ctx, { at, length: 0.12, from: 520, to: 260, volume: 0.13 * volume, rasp: 45, attack: 0.008 }); hiss(ctx, { at, length: 0.1, from: 900, to: 500, volume: 0.1 * volume, attack: 0.008 }) } })
/** Close enough to matter */
export const playBoomSound = baked(3.4, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.05, from: 7000, to: 1200, volume: 1.1 * volume, q: 0.4, attack: 0.0005 }); hiss(ctx, { length: 0.9, from: 900, to: 90, volume: 1.1 * volume, q: 0.4, attack: 0.002 }); voice(ctx, { length: 0.9, from: 84, to: 24, volume: 1.1 * volume, type: 'sine', attack: 0.003 })
  hiss(ctx, { at: 0.12, length: 2.8, from: 380, to: 60, volume: 0.42 * volume, q: 0.4, attack: 0.08 }); for (let i = 0; i < 14; i++) hiss(ctx, { at: 0.4 + Math.random() * 1.7, length: 0.03, from: 1500 + Math.random() * 2600, to: 700, volume: 0.09 * volume, attack: 0.001 })
})
/** The same, from a mile off: nothing left of it but the bottom, and it goes on rolling */
export const playFarBoomSound = baked(5, 5, (ctx, volume) => {
  voice(ctx, { length: 1.5, from: 58, to: 24, volume: 0.9 * volume, type: 'sine', attack: 0.02 }); hiss(ctx, { length: 1.2, from: 210, to: 60, volume: 0.9 * volume, q: 0.5, attack: 0.015 })
  for (let i = 0; i < 5; i++) hiss(ctx, { at: 0.5 + i * 0.55 + Math.random() * 0.3, length: 1.3, from: 150, to: 50, volume: (0.42 - i * 0.07) * volume, q: 0.5, attack: 0.3 })
})
/** Wound up by hand, so it takes a while to get there, and never quite gets back down */
export const playSirenSound = baked(6.4, 1, (ctx, volume) => { for (const [k, loud] of [[1, 0.17], [1.335, 0.11], [2.01, 0.04]]) { voice(ctx, { length: 3.2, from: 210 * k, to: 520 * k, volume: loud * volume, type: 'sawtooth', attack: 0.5 }); voice(ctx, { at: 3, length: 3.3, from: 520 * k, to: 215 * k, volume: loud * volume, type: 'sawtooth', attack: 0.25 }) } })
/** A tin of smoke with its pin out */
export const playSmokeSound = baked(4.2, 2, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 2400, to: 700, volume: 0.6 * volume, attack: 0.001 }); hiss(ctx, { at: 0.05, length: 4, from: 3600, to: 1500, volume: 0.34 * volume, q: 0.5, attack: 0.12 }) })
/** A big switch, or a lever with a long way to go */
export const playLeverSound = baked(0.5, 3, (ctx, volume) => { hiss(ctx, { length: 0.12, from: 700, to: 1500, volume: 0.2 * volume, q: 3, attack: 0.03 }); hiss(ctx, { at: 0.13, length: 0.04, from: 2400, to: 700, volume: 0.7 * volume, attack: 0.0005 }); voice(ctx, { at: 0.13, length: 0.13, from: 190, to: 88, volume: 0.42 * volume, type: 'triangle', attack: 0.001 }) })
/** Forty tons on its way down */
export const playPressSound = baked(1.6, 2, (ctx, volume) => { voice(ctx, { length: 1.1, from: 62, to: 118, volume: 0.32 * volume, rasp: 30, attack: 0.08 }); hiss(ctx, { length: 1.1, from: 700, to: 1600, volume: 0.22 * volume, q: 1.4, attack: 0.1 }) })
export const playSquashSound = baked(1.2, 3, (ctx, volume) => { voice(ctx, { length: 0.4, from: 92, to: 26, volume: 1 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { length: 0.12, from: 1900, to: 300, volume: 0.9 * volume, q: 0.6, attack: 0.001 }); hiss(ctx, { at: 0.2, length: 0.8, from: 5200, to: 2200, volume: 0.24 * volume, attack: 0.05 }) })
/** Teeth going round, for as long as it is asked for again */
export const playSawSound = baked(0.7, 4, (ctx, volume) => { voice(ctx, { length: 0.62, from: 138, to: 142, volume: 0.17 * volume, rasp: 58, attack: 0.05 }); voice(ctx, { length: 0.62, from: 1240, to: 1290, volume: 0.05 * volume, rasp: 90, type: 'triangle', attack: 0.05 }); hiss(ctx, { length: 0.62, from: 3100, to: 3500, volume: 0.1 * volume, q: 2, attack: 0.05 }) })
/** Subject-09's: two strokes, no guard, and no silencer. Asked for again every quarter of a second for as long as the trigger is down, so one runs into the next. */
export const playChainsawSound = recorded(running('saw', 1.3, 3.7, 0.42, 0.85), baked(0.62, 6, (ctx, volume) => {
  const rev = 0.94 + Math.random() * 0.12
  voice(ctx, { length: 0.5, from: 92 * rev, to: 101 * rev, volume: 0.36 * volume, rasp: 46, attack: 0.05 }); voice(ctx, { length: 0.5, from: 187 * rev, to: 204 * rev, volume: 0.16 * volume, type: 'square', rasp: 46, attack: 0.05 })
  hiss(ctx, { length: 0.5, from: 1500, to: 1900, volume: 0.3 * volume, q: 1.1, attack: 0.05, rasp: 46 }); hiss(ctx, { length: 0.48, from: 4400, to: 5200, volume: 0.12 * volume, q: 2.4, attack: 0.04, rasp: 92 })
}))
/** The arm coming open, and somebody finding the cord first time */
export const playSawStartSound = recorded((ctx, volume) => sample(ctx, 'saw', { volume: volume * 0.8, length: 0.95, fade: 0.4 }), baked(0.9, 2, (ctx, volume) => {
  hiss(ctx, { length: 0.16, from: 900, to: 3000, volume: 0.36 * volume, q: 1.3, attack: 0.03 }); hiss(ctx, { at: 0.12, length: 0.03, from: 3800, to: 900, volume: 0.7 * volume, q: 0.7, attack: 0.001 }); voice(ctx, { at: 0.14, length: 0.5, from: 58, to: 128, volume: 0.42 * volume, rasp: 30, attack: 0.02 }); hiss(ctx, { at: 0.16, length: 0.5, from: 900, to: 2200, volume: 0.3 * volume, q: 0.9, attack: 0.05, rasp: 34 })
}))
/** And shutting on it */
export const playSawStopSound = recorded((ctx, volume) => sample(ctx, 'saw', { volume: volume * 0.8, skip: 4.35, attack: 0.05, fade: 0.25 }), baked(0.8, 2, (ctx, volume) => { voice(ctx, { length: 0.42, from: 104, to: 34, volume: 0.36 * volume, rasp: 26, attack: 0.01 }); hiss(ctx, { length: 0.34, from: 2100, to: 500, volume: 0.22 * volume, q: 1, attack: 0.02, rasp: 24 }); hiss(ctx, { at: 0.36, length: 0.035, from: 2800, to: 600, volume: 0.75 * volume, q: 0.7, attack: 0.001 }); voice(ctx, { at: 0.36, length: 0.2, from: 640, to: 610, volume: 0.07 * volume, type: 'triangle', attack: 0.001 }) }))
/** Where each footfall is in the recording of somebody running, in seconds. One is played for every time it puts a foot down, so it keeps time with its legs at any speed. */
const FOOTFALLS = [0.44, 0.69, 0.94, 1.21, 1.46, 1.73, 2.01, 2.29, 2.55, 2.81, 3.08, 3.35, 3.65, 3.94, 4.32, 4.59, 4.85, 5.12, 5.38, 5.86, 6.13, 6.41, 6.66, 6.95, 7.22, 7.5].map(at => at - 0.255)
let footfall = 0
const stepOf = (ctx: AudioContext, volume: number, rate: number) => { footfall = (footfall + 1) % FOOTFALLS.length; return sample(ctx, 'running', { volume: volume * 1.25, rate: rate * (0.97 + Math.random() * 0.06), skip: FOOTFALLS[footfall], length: 0.24 / rate, attack: 0.003, fade: 0.08 }) }
/** One of its feet: a clank, what it is bolted to, and a breath of oil going back up the pipe */
export const playPistonStepSound = recorded((ctx, volume) => stepOf(ctx, volume, 1), baked(0.4, 6, (ctx, volume) => {
  hiss(ctx, { length: 0.018, from: 3600, to: 900, volume: 0.6 * volume, q: 0.7, attack: 0.0005 }); voice(ctx, { length: 0.09, from: 128, to: 52, volume: 0.6 * volume, type: 'sine', attack: 0.001 })
  const ring = 0.9 + Math.random() * 0.25; for (const [pitch, loud] of [[410, 0.13], [967, 0.09], [1730, 0.05]]) voice(ctx, { at: 0.002, length: 0.13, from: pitch * ring, to: pitch * ring * 0.985, volume: loud * volume, type: 'triangle', attack: 0.001 })
  hiss(ctx, { at: 0.05, length: 0.11, from: 2400, to: 5200, volume: 0.1 * volume, q: 1.4, attack: 0.03 })
}))
/** The same on all fours: quicker, lighter, and too many of them */
export const playTalonSound = recorded((ctx, volume) => stepOf(ctx, volume * 0.8, 1.3), baked(0.16, 8, (ctx, volume) => { const at = Math.random() * 0.012; hiss(ctx, { at, length: 0.014, from: 5200, to: 1700, volume: 0.42 * volume, q: 0.9, attack: 0.0005 }); voice(ctx, { at, length: 0.05, from: 1240 + Math.random() * 700, to: 1100, volume: 0.09 * volume, type: 'triangle', attack: 0.001 }); voice(ctx, { at, length: 0.04, from: 210, to: 90, volume: 0.24 * volume, type: 'sine', attack: 0.001 }) }))
/** All of the oil at once */
export const playLeapSound = baked(0.7, 3, (ctx, volume) => { hiss(ctx, { length: 0.3, from: 5200, to: 900, volume: 0.4 * volume, q: 0.7, attack: 0.004 }); voice(ctx, { length: 0.2, from: 70, to: 190, volume: 0.5 * volume, type: 'sine', attack: 0.004 }); hiss(ctx, { length: 0.02, from: 3000, to: 800, volume: 0.7 * volume, q: 0.7, attack: 0.0005 }); hiss(ctx, { at: 0.24, length: 0.36, from: 3400, to: 6200, volume: 0.09 * volume, q: 1.2, attack: 0.1 }) })
export const playFanSound = baked(1.1, 3, (ctx, volume) => { hiss(ctx, { length: 1, from: 320, to: 300, volume: 0.42 * volume, q: 0.7, attack: 0.2, rasp: 9 }); voice(ctx, { length: 1, from: 54, to: 54, volume: 0.2 * volume, attack: 0.2, rasp: 9 }) })
export const playCannonSound = baked(2.4, 2, (ctx, volume) => { hiss(ctx, { length: 0.4, from: 1500, to: 120, volume: 1.1 * volume, q: 0.5, attack: 0.001 }); voice(ctx, { length: 0.6, from: 130, to: 28, volume: 1.05 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { at: 0.05, length: 1.6, from: 900, to: 2600, volume: 0.16 * volume, q: 0.9, attack: 0.1 }) })

/** A ton and a half of door let go of, all at once, and then the floor */
export const playBlastDropSound = baked(2.2, 3, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 3400, to: 900, volume: 0.6 * volume, q: 0.8, attack: 0.001 }); hiss(ctx, { at: 0.02, length: 0.24, from: 700, to: 2600, volume: 0.5 * volume, q: 1.2, attack: 0.02, rasp: 60 }); hiss(ctx, { at: 0.26, length: 0.07, from: 2600, to: 240, volume: 1.2 * volume, q: 0.5, attack: 0.0005 }); voice(ctx, { at: 0.26, length: 0.5, from: 96, to: 27, volume: 1.1 * volume, type: 'sine', attack: 0.001 }); for (const [pitch, loud] of [[143, 0.2], [391, 0.13], [877, 0.07]]) voice(ctx, { at: 0.265, length: 1.3, from: pitch, to: pitch * 0.985, volume: loud * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at: 0.4, length: 1, from: 4200, to: 2000, volume: 0.14 * volume, q: 0.8, attack: 0.05 }) })
/** And the pump that has to put it back */
export const playBlastLiftSound = baked(1.6, 2, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 2400, to: 700, volume: 0.6 * volume, q: 0.7, attack: 0.001 }); voice(ctx, { length: 0.85, from: 74, to: 128, volume: 0.3 * volume, rasp: 27, attack: 0.05 }); hiss(ctx, { length: 0.85, from: 900, to: 1900, volume: 0.24 * volume, q: 1.4, attack: 0.06, rasp: 27 }); hiss(ctx, { at: 0.86, length: 0.05, from: 2000, to: 500, volume: 0.7 * volume, q: 0.7, attack: 0.001 }); hiss(ctx, { at: 0.92, length: 0.5, from: 5600, to: 3000, volume: 0.16 * volume, q: 0.9, attack: 0.01 }) })
/** Wrong code. Low, short, and nothing to make anybody jump. */
export const playWrongCodeSound = (volume = 1) => play(volume, ctx => { for (const at of [0, 0.17]) voice(ctx, { at, length: 0.15, from: 132, to: 118, volume: 0.09 * volume, attack: 0.02, rasp: 34 }) })
/** Four keys, hit with the flat of a hand. Then what it thinks of that. */
export const playKeypadSound = (volume: number, yes: boolean) => play(volume, ctx => { hiss(ctx, { length: 0.02, from: 2600, to: 900, volume: 0.5, q: 0.8, attack: 0.0005 }); for (const at of yes ? [0.05, 0.13] : [0.06]) { hiss(ctx, { at, length: 0.03, from: yes ? 1500 : 700, to: 300, volume: 0.6, q: 0.8, attack: 0.001 }); hiss(ctx, { at: at + 0.01, length: 0.09, from: 240, to: 110, volume: 0.4, q: 0.8, attack: 0.002 }) } })

// ---- Coil's arms -------------------------------------------------------------------------------
/** Forty kilos of rusted spring being asked to get shorter. Goes up as it gets tighter: `volume` is that as well. */
export const playSpringCreakSound = baked(0.75, 7, (ctx, volume) => {
  const low = 78 + Math.random() * 46
  voice(ctx, { length: 0.6, from: low, to: low * 1.55, volume: 0.24 * volume, rasp: 24 + Math.random() * 18, attack: 0.05 })
  for (const [k, loud] of [[5.3, 0.1], [8.9, 0.07], [13.7, 0.04]]) voice(ctx, { at: Math.random() * 0.06, length: 0.5, from: low * k, to: low * k * 1.16, volume: loud * volume, rasp: 38 + Math.random() * 30, type: 'triangle', attack: 0.07 })
  hiss(ctx, { length: 0.5, from: 900, to: 2300, volume: 0.13 * volume, q: 5, attack: 0.05, rasp: 46 })
  for (let i = 0; i < 3; i++) hiss(ctx, { at: Math.random() * 0.5, length: 0.02, from: 3400, to: 1500, volume: 0.2 * volume, q: 3, attack: 0.001 })
})
/** All of it let go of at once */
export const playSpringLaunchSound = recorded((ctx, volume) => sample(ctx, 'spring', { volume: volume * 0.95, rate: 0.94 + Math.random() * 0.12, fade: 0.3 }), baked(1.7, 3, (ctx, volume) => {
  hiss(ctx, { length: 0.14, from: 300, to: 90, volume: 1 * volume, q: 0.7, attack: 0.001 }); hiss(ctx, { length: 0.45, from: 700, to: 3600, volume: 0.32 * volume, q: 1, attack: 0.03 })
  // A spring rings from the top down, every coil a little after the last
  for (let i = 0; i < 9; i++) { const pitch = 1450 / (1 + i * 0.42); voice(ctx, { at: i * i * 0.0085, length: 0.35 + i * 0.09, from: pitch * 1.3, to: pitch * 0.72, volume: 0.13 * volume, type: 'triangle', attack: 0.002, rasp: 34 - i * 2 }) }
  voice(ctx, { length: 1.3, from: 128, to: 74, volume: 0.24 * volume, rasp: 15, attack: 0.004 })
}))
/** Three iron fingers shutting on whatever it was */
export const playClampSound = baked(1, 3, (ctx, volume) => {
  for (const at of [0, 0.028, 0.05]) { hiss(ctx, { at, length: 0.09, from: 480, to: 130, volume: 0.6 * volume, q: 0.8, attack: 0.001 }); hiss(ctx, { at, length: 0.05, from: 3800, to: 1600, volume: 0.26 * volume, q: 1.4, attack: 0.001 }) }
  for (const [pitch, long] of [[246, 0.8], [517, 0.5], [1130, 0.26]]) voice(ctx, { at: 0.03, length: long, from: pitch, to: pitch * 0.985, volume: 0.15 * volume, type: 'triangle', attack: 0.001 })
})

// ---- The waterpark -----------------------------------------------------------------------------
/** Wind finding the end of a tube. It holds the note for a while, thinks better of it, and slides off. */
export const playTubeSound = baked(4.6, 4, (ctx, volume) => {
  const low = 150 + Math.random() * 90, bend = 0.86 + Math.random() * 0.34
  hiss(ctx, { length: 4.2, from: low, to: low * bend, volume: 0.85 * volume, q: 26, attack: 1.5 }); hiss(ctx, { at: 0.3, length: 3.7, from: low * 3.02, to: low * 3.02 * bend, volume: 0.5 * volume, q: 34, attack: 1.7 }); hiss(ctx, { at: 0.8, length: 2.9, from: low * 5.1, to: low * 4.8 * bend, volume: 0.2 * volume, q: 30, attack: 1.2 })
})

// ---- Baby Apex ------------------------------------------------------------------------------------
/** All of what he says. None of it is a word, or a note: he has a very small bellows in him, and that is the lot. */
const puff = (ctx: Ctx, at: number, length: number, from: number, to: number, volume: number, q = 2.2) => hiss(ctx, { at, length, from, to, volume, q, attack: length * 0.3 })
const CHIRPS = {
  happy: baked(0.5, 4, (ctx, volume) => { [0, 0.12].forEach((at, i) => puff(ctx, at, 0.1, 1300 + i * 300 + Math.random() * 200, 2100 + i * 300, 0.16 * volume)) }),
  whee: baked(0.9, 3, (ctx, volume) => puff(ctx, 0, 0.7, 900, 3400, 0.2 * volume, 1.6)),
  oof: baked(0.4, 4, (ctx, volume) => { puff(ctx, 0, 0.16, 1200, 380, 0.24 * volume, 1.2); hiss(ctx, { length: 0.07, from: 500, to: 180, volume: 0.24 * volume, q: 0.8, attack: 0.003 }) }),
  gasp: baked(0.5, 3, (ctx, volume) => puff(ctx, 0, 0.3, 1300, 3400, 0.13 * volume, 2)),
  what: baked(0.4, 3, (ctx, volume) => puff(ctx, 0, 0.2, 900, 1900, 0.15 * volume)),
  purr: baked(0.8, 2, (ctx, volume) => { for (let i = 0; i < 9; i++) hiss(ctx, { at: i * 0.06, length: 0.05, from: 420, to: 260, volume: 0.14 * volume, q: 1.4, attack: 0.012 }) }),
  slap: baked(0.3, 3, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 2600, to: 900, volume: 0.34 * volume, q: 0.8, attack: 0.001 }); puff(ctx, 0.07, 0.1, 1200, 2200, 0.1 * volume) }),
  step: baked(0.1, 5, (ctx, volume) => hiss(ctx, { length: 0.035, from: 1500 + Math.random() * 500, to: 700, volume: 0.05 * volume, q: 1.6, attack: 0.002 })),
}
export type Chirp = keyof typeof CHIRPS
export const playBuddySound = (what: Chirp, volume = 1) => CHIRPS[what](volume)

// ---- Downtown -----------------------------------------------------------------------------------
/** One blast of a car's own horn, which is two reeds and a tin can, neither of them well. Six seconds of these is a car alarm. */
export const playHornSound = baked(0.62, 3, (ctx, volume) => {
  for (const [pitch, loud] of [[392, 0.26], [466, 0.24], [784, 0.07]]) voice(ctx, { length: 0.4, from: pitch * 0.97, to: pitch, volume: loud * volume, rasp: 61, attack: 0.012 })
  hiss(ctx, { length: 0.4, from: 1500, to: 1450, volume: 0.2 * volume, q: 1.6, attack: 0.012, rasp: 61 })
})
/** A flat hand, or a whole body, on a bonnet */
export const playBonnetSound = baked(1.1, 4, (ctx, volume) => {
  hiss(ctx, { length: 0.05, from: 1500, to: 300, volume: 0.9 * volume, q: 0.6, attack: 0.001 }); hiss(ctx, { length: 0.3, from: 260, to: 120, volume: 0.9 * volume, q: 1.6, attack: 0.002, rasp: 34 }); hiss(ctx, { at: 0.06, length: 0.6, from: 900, to: 600, volume: 0.16 * volume, q: 2, attack: 0.01, rasp: 23 })
})
/** A roll-down gate: forty slats, one after another, and then the pavement. `up` is the same with no slam. */
const gateOf = (down: boolean) => baked(1.5, 3, (ctx, volume) => {
  for (let i = 0; i < 22; i++) hiss(ctx, { at: i * (down ? 0.021 : 0.04), length: 0.03, from: 2300 + Math.random() * 1100, to: 1100, volume: (0.26 + Math.random() * 0.14) * volume, q: 1.4, attack: 0.001 })
  hiss(ctx, { length: down ? 0.46 : 0.9, from: 420, to: 700, volume: 0.24 * volume, q: 1, attack: 0.03, rasp: 40 })
  if (down) { hiss(ctx, { at: 0.47, length: 0.1, from: 2600, to: 260, volume: 1.1 * volume, q: 0.5, attack: 0.001 }); hiss(ctx, { at: 0.48, length: 0.7, from: 700, to: 420, volume: 0.36 * volume, q: 1.4, attack: 0.002, rasp: 52 }) }
})
export const playGateDownSound = gateOf(true), playGateUpSound = gateOf(false)

// ---- The cart --------------------------------------------------------------------------------
/** Four small motors and a gearbox somebody was proud of. One of these to a cart, and it goes wherever that goes. */
export class CartHum {
  private chain: Spot | null = null
  private level: GainNode | null = null
  private tone: BiquadFilterNode | null = null
  private notes: OscillatorNode[] = []
  /** `quick` is 0 standing still and 1 flat out. `loud` is 0 out of earshot. */
  update(at: Place, quick: number, loud: number) {
    const ctx = getAudio(); if (!ctx) return
    if (!this.chain) {
      if (loud < 0.02 || quick < 0.02) return
      this.chain = spot(ctx, at, true); this.level = ctx.createGain(); this.level.gain.value = 0; this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 400
      this.tone.connect(this.level).connect(this.chain.input)
      this.notes = (['sawtooth', 'triangle', 'sine'] as const).map((type, i) => { const note = ctx.createOscillator(), turn = ctx.createGain(); note.type = type; turn.gain.value = [0.1, 0.3, 0.16][i]; note.connect(turn).connect(this.tone!); note.start(); return note })
    }
    const { panner, wall } = this.chain, now = ctx.currentTime
    panner.positionX.value = at.x; panner.positionY.value = at.y; panner.positionZ.value = at.z; wall.frequency.setTargetAtTime(at.muffled ? 620 : 20000, now, 0.2)
    this.notes.forEach((note, i) => note.frequency.setTargetAtTime([46 + quick * 88, 93 + quick * 178, 310 + quick * 690][i], now, 0.07))
    this.tone!.frequency.setTargetAtTime(320 + quick * 1700, now, 0.1); this.level!.gain.setTargetAtTime(quick < 0.02 ? 0 : loud * (0.12 + quick * 0.3), now, 0.12)
  }
  stop() {
    const { chain, level, tone, notes } = this, ctx = getAudio(); this.chain = this.level = this.tone = null; this.notes = []
    if (ctx) level?.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
    setTimeout(() => { notes.forEach(note => { try { note.stop() } catch { /* Already over */ } note.disconnect() }); tone?.disconnect(); level?.disconnect(); chain?.wall.disconnect(); chain?.panner.disconnect() }, 400)
  }
}
/** One being made, from the wheels up: a rising note, a good deal of fizzing, and then it is dropped */
export const playPrintSound = baked(2.9, 1, (ctx, volume) => {
  voice(ctx, { length: 1.95, from: 82, to: 330, volume: 0.2 * volume, attack: 0.25, rasp: 24, type: 'triangle' }); voice(ctx, { length: 1.95, from: 660, to: 1980, volume: 0.05 * volume, attack: 0.5, type: 'sine' })
  for (let i = 0; i < 26; i++) hiss(ctx, { at: i * 0.074 + Math.random() * 0.03, length: 0.04 + Math.random() * 0.05, from: 2600 + i * 120, to: 1500 + i * 90, volume: (0.1 + Math.random() * 0.16) * volume, q: 4 })
  hiss(ctx, { at: 2.12, length: 0.26, from: 420, to: 70, volume: 0.9 * volume, type: 'lowpass' }); voice(ctx, { at: 2.12, length: 0.3, from: 92, to: 38, volume: 0.6 * volume, attack: 0.004, type: 'sine' })
  ;[523, 659, 988].forEach((pitch, i) => voice(ctx, { at: 2.34 + i * 0.09, length: 0.3, from: pitch, to: pitch, volume: 0.13 * volume, attack: 0.006, type: 'triangle' }))
})

// ---- Colossal --------------------------------------------------------------------------------------
/** One brick going onto another: two hard little clicks, so close together that they are nearly one */
export const playBrickOnSound = baked(0.2, 5, (ctx, volume) => { for (const [at, pitch, loud] of [[0, 2300, 0.8], [0.017, 3300, 0.5]] as const) { hiss(ctx, { at, length: 0.016, from: pitch * (1 + Math.random() * 0.12), to: pitch * 0.6, volume: loud * volume, q: 2.2, attack: 0.0005 }); voice(ctx, { at, length: 0.035, from: pitch * 0.42, to: pitch * 0.3, volume: 0.2 * loud * volume, type: 'triangle', attack: 0.0005 }) } })
/** And coming off again, which is lower, longer, and hollow */
export const playBrickOffSound = baked(0.4, 6, (ctx, volume) => { for (let i = 0; i < 4; i++) { const at = i * 0.022 + Math.random() * 0.015, pitch = 900 + Math.random() * 900; hiss(ctx, { at, length: 0.03, from: pitch * 1.9, to: pitch, volume: (0.75 - i * 0.12) * volume, q: 1.6, attack: 0.0006 }); voice(ctx, { at, length: 0.06, from: pitch * 0.42, to: pitch * 0.26, volume: 0.26 * volume, type: 'triangle', attack: 0.0006 }) } })
/** One of them landing on anything */
export const playBrickLandSound = baked(0.22, 8, (ctx, volume) => { const pitch = 700 + Math.random() * 1300; hiss(ctx, { length: 0.02, from: pitch * 2.2, to: pitch, volume: 0.6 * volume, q: 1.4, attack: 0.0006 }); voice(ctx, { length: 0.05, from: pitch * 0.5, to: pitch * 0.32, volume: 0.22 * volume, type: 'triangle', attack: 0.0006 }) })
/** Somebody ten times your size putting their foot down */
export const playGiantStepSound = baked(1.9, 4, (ctx, volume) => { voice(ctx, { length: 0.75, from: 74 + Math.random() * 8, to: 22, volume: 1.25 * volume, type: 'sine', attack: 0.002 }); voice(ctx, { at: 0.02, length: 0.4, from: 128, to: 40, volume: 0.5 * volume, type: 'triangle', attack: 0.002 }); hiss(ctx, { length: 0.22, from: 420, to: 70, volume: 0.9 * volume, q: 0.6, attack: 0.002 }); hiss(ctx, { at: 0.07, length: 1.5, from: 190, to: 50, volume: 0.4 * volume, q: 0.6, attack: 0.06 }) })
/** One blade going past, and then the next one */
export const playRotorSound = baked(0.16, 4, (ctx, volume) => { hiss(ctx, { length: 0.09, from: 300, to: 110, volume: 0.6 * volume, q: 0.9, attack: 0.012 }); voice(ctx, { length: 0.08, from: 96, to: 64, volume: 0.3 * volume, type: 'triangle', attack: 0.008 }) })
/** A great many small blue cubes, all leaving at once */
export const playMiniBurstSound = baked(1.1, 3, (ctx, volume) => { voice(ctx, { length: 0.22, from: 240, to: 48, volume: 0.9 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { length: 0.16, from: 1500, to: 240, volume: 0.8 * volume, q: 0.7, attack: 0.001 }); for (let i = 0; i < 12; i++) { const pitch = 420 + Math.random() * 1500; voice(ctx, { at: 0.05 + Math.random() * 0.6, length: 0.05, from: pitch, to: pitch * 0.6, volume: 0.16 * volume, type: 'triangle', attack: 0.001 }) } })
/** Going down, or coming back up */
export const playResizeSound = (small: boolean) => play(1, ctx => { voice(ctx, { length: 0.7, from: small ? 760 : 130, to: small ? 1900 : 52, volume: 0.24, type: 'triangle', attack: 0.02 }); voice(ctx, { length: 0.62, from: small ? 1500 : 210, to: small ? 260 : 900, volume: 0.13, type: 'sine', attack: 0.02 }); hiss(ctx, { length: 0.7, from: small ? 900 : 3200, to: small ? 4200 : 300, volume: 0.24, q: 1.1, attack: 0.05 }) })

// ---- Bricks with motors in them, and the insides of people -------------------------------------------
/** One stud letting go of another, when somebody is pulling and the rest of them have not made up their minds */
export const playStudSound = baked(0.16, 6, (ctx, volume) => { const pitch = 1500 + Math.random() * 900; hiss(ctx, { length: 0.012, from: pitch * 2, to: pitch, volume: 0.7 * volume, q: 2.4, attack: 0.0004 }); voice(ctx, { at: 0.004, length: 0.07, from: pitch * 0.24, to: pitch * 0.36, volume: 0.16 * volume, type: 'sawtooth', attack: 0.004, rasp: 74 }) })
/** A quarter of a second of a small motor that was sold as a bigger one. Played over and over, for as long as it takes. */
export const playMotorSound = baked(0.34, 5, (ctx, volume) => { const pitch = 96 + Math.random() * 7; voice(ctx, { length: 0.27, from: pitch, to: pitch * 1.03, volume: 0.17 * volume, type: 'sawtooth', attack: 0.03, rasp: 31 }); voice(ctx, { length: 0.27, from: pitch * 4.02, to: pitch * 4.1, volume: 0.05 * volume, type: 'square', attack: 0.04 }); for (let i = 0; i < 4; i++) hiss(ctx, { at: i * 0.066, length: 0.016, from: 3100 + Math.random() * 500, to: 1500, volume: 0.3 * volume, q: 3, attack: 0.0006 }) })
/** The lever, over */
export const playCrankSound = baked(0.3, 4, (ctx, volume) => { hiss(ctx, { length: 0.02, from: 1900, to: 900, volume: 0.6 * volume, q: 1.8, attack: 0.0006 }); voice(ctx, { at: 0.05, length: 0.06, from: 240, to: 120, volume: 0.5 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at: 0.05, length: 0.05, from: 3300, to: 700, volume: 0.7 * volume, q: 1, attack: 0.0006 }) })
/** All the way up, or all the way down, and not slowly */
export const playMotorEndSound = baked(0.7, 4, (ctx, volume) => { voice(ctx, { length: 0.2, from: 150, to: 58, volume: 0.9 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { length: 0.05, from: 1700, to: 240, volume: 0.9 * volume, q: 0.7, attack: 0.0008 }); for (let i = 0; i < 4; i++) hiss(ctx, { at: 0.06 + i * 0.05, length: 0.03, from: 3900 - i * 300, to: 2600, volume: (0.34 - i * 0.07) * volume, q: 4, attack: 0.0008 }) })
/** Something is in the way, and the gears have noticed */
export const playMotorStuckSound = baked(0.6, 3, (ctx, volume) => { for (let i = 0; i < 7; i++) { hiss(ctx, { at: i * 0.062, length: 0.035, from: 1300 + Math.random() * 800, to: 420, volume: 0.75 * volume, q: 1.2, attack: 0.0008 }); voice(ctx, { at: i * 0.062, length: 0.04, from: 118, to: 84, volume: 0.4 * volume, type: 'square', attack: 0.001 }) } })
/** Whoever was standing there is not */
export const playSproingSound = baked(1.1, 4, (ctx, volume) => { hiss(ctx, { length: 0.03, from: 2400, to: 500, volume: 0.9 * volume, q: 0.8, attack: 0.0005 }); voice(ctx, { length: 0.75, from: 150, to: 420, volume: 0.42 * volume, type: 'triangle', attack: 0.002, rasp: 19 }); voice(ctx, { at: 0.02, length: 0.6, from: 310, to: 760, volume: 0.18 * volume, type: 'sawtooth', attack: 0.003, rasp: 26 }) })
/** A whole person, going down in one */
export const playSwallowSound = baked(1.3, 4, (ctx, volume) => { hiss(ctx, { length: 0.16, from: 700, to: 1900, volume: 0.5 * volume, q: 1.4, attack: 0.05 }); voice(ctx, { at: 0.16, length: 0.2, from: 210, to: 70, volume: 1.1 * volume, type: 'sine', attack: 0.004 }); voice(ctx, { at: 0.3, length: 0.16, from: 90, to: 230, volume: 0.7 * volume, type: 'sine', attack: 0.01 }); hiss(ctx, { at: 0.18, length: 0.3, from: 520, to: 130, volume: 0.9 * volume, q: 1.1, attack: 0.01, rasp: 24 }); voice(ctx, { at: 0.55, length: 0.5, from: 74, to: 38, volume: 0.5 * volume, type: 'triangle', attack: 0.03, rasp: 9 }) })
/** Up it all comes. Excuse them. */
export const playBelchSound = baked(1.6, 3, (ctx, volume) => { const pitch = 78 + Math.random() * 12; voice(ctx, { length: 1.05, from: pitch * 1.25, to: pitch * 0.72, volume: 0.9 * volume, type: 'sawtooth', attack: 0.03, rasp: 27 }); voice(ctx, { at: 0.02, length: 0.9, from: pitch * 2.6, to: pitch * 1.4, volume: 0.4 * volume, type: 'square', attack: 0.05, rasp: 33 }); hiss(ctx, { length: 1.1, from: 640, to: 260, volume: 0.9 * volume, q: 0.9, attack: 0.04, rasp: 30 }); hiss(ctx, { at: 0.9, length: 0.4, from: 420, to: 1500, volume: 0.3 * volume, q: 1.6, attack: 0.05 }) })
/** And the other way, about which the less said */
export const playSquelchSound = baked(1.2, 4, (ctx, volume) => { for (let i = 0; i < 6; i++) { const at = i * 0.07 + Math.random() * 0.03; hiss(ctx, { at, length: 0.09, from: 260 + Math.random() * 500, to: 900 + Math.random() * 700, volume: (0.8 - i * 0.09) * volume, q: 2.6, attack: 0.012 }); voice(ctx, { at, length: 0.08, from: 90 + Math.random() * 60, to: 190, volume: 0.36 * volume, type: 'triangle', attack: 0.008 }) } hiss(ctx, { at: 0.44, length: 0.12, from: 2100, to: 300, volume: 1.1 * volume, q: 0.7, attack: 0.001 }) })
/** Something in there thinking it over */
export const playGurgleSound = baked(2.2, 6, (ctx, volume) => { const many = 7 + Math.floor(Math.random() * 8); let at = 0; for (let i = 0; i < many; i++) { const pitch = 85 + Math.random() * 190; voice(ctx, { at, length: 0.07 + Math.random() * 0.13, from: pitch, to: pitch * (1.35 + Math.random() * 0.8), volume: (0.22 + Math.random() * 0.24) * volume, type: 'sine', attack: 0.012 }); at += 0.05 + Math.random() * 0.17 } hiss(ctx, { length: Math.min(1.9, at + 0.3), from: 210, to: 330, volume: 0.34 * volume, q: 1.3, attack: 0.2, rasp: 7 }) })
/** A heart the size of a van, one room over. Twice. */
export const playBigHeartSound = baked(0.95, 3, (ctx, volume) => { for (const [at, loud, pitch] of [[0, 1, 58], [0.27, 0.68, 49]] as const) { voice(ctx, { at, length: 0.26, from: pitch, to: pitch * 0.58, volume: 1.15 * loud * volume, type: 'sine', attack: 0.012 }); hiss(ctx, { at, length: 0.12, from: 170, to: 70, volume: 0.6 * loud * volume, q: 0.7, attack: 0.012 }) } })
/** A fist, into something that felt it */
export const playSoreSound = baked(0.8, 4, (ctx, volume) => { hiss(ctx, { length: 0.09, from: 900, to: 160, volume: 1.1 * volume, q: 0.8, attack: 0.001 }); voice(ctx, { length: 0.24, from: 170, to: 62, volume: 0.9 * volume, type: 'sine', attack: 0.002 }); voice(ctx, { at: 0.12, length: 0.5, from: 120, to: 210, volume: 0.34 * volume, type: 'sawtooth', attack: 0.06, rasp: 17 }) })
/** A car, off the floor, in one hand. The wheels are still going round. */
export const playHoistSound = baked(0.5, 3, (ctx, volume) => { for (let i = 0; i < 5; i++) hiss(ctx, { at: i * 0.05, length: 0.03, from: 1700 + Math.random() * 1300, to: 800, volume: (0.6 - i * 0.09) * volume, q: 1.8, attack: 0.0008 }); voice(ctx, { length: 0.14, from: 190, to: 120, volume: 0.5 * volume, type: 'triangle', attack: 0.002 }) })

// ---- Small people, armed, and what is done about them ------------------------------------------------
/** A gun about the size of a comma */
export const playMiniGunSound = baked(0.3, 5, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 4200, to: 900, volume: 1.1 * volume, q: 0.6, attack: 0.0004 }); voice(ctx, { length: 0.07, from: 620 + Math.random() * 90, to: 170, volume: 0.6 * volume, type: 'square', attack: 0.0006 }); hiss(ctx, { at: 0.05, length: 0.14, from: 1900, to: 500, volume: 0.22 * volume, q: 0.7, attack: 0.004 }) })
/** What a tank that size has to say, which is more than it looks */
export const playMiniShellSound = baked(0.9, 3, (ctx, volume) => { hiss(ctx, { length: 0.16, from: 1700, to: 170, volume: 1.4 * volume, q: 0.5, attack: 0.0006 }); voice(ctx, { length: 0.34, from: 150, to: 44, volume: 1.1 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { at: 0.1, length: 0.6, from: 700, to: 160, volume: 0.4 * volume, q: 0.7, attack: 0.02 }) })
/** One small knife, going into something a good deal bigger */
export const playStabSound = baked(0.4, 5, (ctx, volume) => { hiss(ctx, { length: 0.03, from: 5200, to: 2200, volume: 0.5 * volume, q: 1.4, attack: 0.0006 }); hiss(ctx, { at: 0.012, length: 0.13, from: 620 + Math.random() * 240, to: 190, volume: 1.1 * volume, q: 1.3, attack: 0.002 }); hiss(ctx, { at: 0.1, length: 0.12, from: 380, to: 1100, volume: 0.45 * volume, q: 2.4, attack: 0.02 }) })
/** A white one, objecting; and the last one it will be making */
export const playCellSquashSound = baked(0.3, 5, (ctx, volume) => { const pitch = 260 + Math.random() * 90; voice(ctx, { length: 0.14, from: pitch, to: pitch * 1.9, volume: 0.5 * volume, type: 'sine', attack: 0.003 }); hiss(ctx, { length: 0.09, from: 800, to: 1700, volume: 0.5 * volume, q: 2.2, attack: 0.006 }) })
export const playCellPopSound = baked(0.7, 4, (ctx, volume) => { hiss(ctx, { length: 0.05, from: 2600, to: 400, volume: 1.2 * volume, q: 0.7, attack: 0.0006 }); voice(ctx, { length: 0.12, from: 520, to: 90, volume: 0.8 * volume, type: 'sine', attack: 0.001 }); for (let i = 0; i < 6; i++) hiss(ctx, { at: 0.06 + Math.random() * 0.3, length: 0.05, from: 500 + Math.random() * 900, to: 1500, volume: 0.35 * volume, q: 3, attack: 0.008 }) })
/** One of them, with its mouth full of somebody. It has not got a mouth. */
export const playCellBiteSound = baked(0.6, 4, (ctx, volume) => { hiss(ctx, { length: 0.22, from: 420, to: 1500, volume: 0.9 * volume, q: 2.8, attack: 0.03, rasp: 38 }); voice(ctx, { length: 0.26, from: 300, to: 110, volume: 0.5 * volume, type: 'sawtooth', attack: 0.01, rasp: 31 }) })
/** Clockwork, being wound by somebody with much bigger fingers, and set down */
export const playWindUpSound = baked(0.9, 3, (ctx, volume) => { for (let i = 0; i < 9; i++) { hiss(ctx, { at: i * 0.052, length: 0.014, from: 2600 + i * 180, to: 1500, volume: 0.6 * volume, q: 3, attack: 0.0005 }); voice(ctx, { at: i * 0.052, length: 0.02, from: 760 + i * 46, to: 640, volume: 0.24 * volume, type: 'square', attack: 0.0008 }) } hiss(ctx, { at: 0.56, length: 0.07, from: 1900, to: 420, volume: 1 * volume, q: 0.9, attack: 0.0006 }) })
/** A spring, a tube, and a small orange dart */
export const playDartSound = baked(0.4, 5, (ctx, volume) => { voice(ctx, { length: 0.05, from: 260, to: 880, volume: 0.55 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { length: 0.16, from: 1100, to: 3200, volume: 0.4 * volume, q: 1.6, attack: 0.004 }); voice(ctx, { at: 0.03, length: 0.2, from: 210, to: 170, volume: 0.16 * volume, type: 'sawtooth', attack: 0.004, rasp: 44 }) })
/** Hollow plastic, being hit, and hollow plastic, going to pieces */
export const playPlasticSound = baked(0.25, 5, (ctx, volume) => { const pitch = 900 + Math.random() * 500; hiss(ctx, { length: 0.03, from: 3400, to: 1200, volume: 0.9 * volume, q: 1.1, attack: 0.0005 }); voice(ctx, { length: 0.06, from: pitch, to: pitch * 0.7, volume: 0.4 * volume, type: 'triangle', attack: 0.0008 }) })
export const playBotDownSound = baked(1.5, 4, (ctx, volume) => { const pitch = 420 + Math.random() * 120; voice(ctx, { length: 1.05, from: pitch * 1.6, to: pitch * 0.18, volume: 0.42 * volume, type: 'square', attack: 0.004, rasp: 21 }); for (let i = 0; i < 9; i++) { const at = 0.18 + Math.random() * 0.8; hiss(ctx, { at, length: 0.03, from: 2400 + Math.random() * 1800, to: 1100, volume: 0.55 * volume, q: 1.3, attack: 0.0006 }) } voice(ctx, { at: 0.02, length: 0.12, from: 1500, to: 300, volume: 0.4 * volume, type: 'sawtooth', attack: 0.001 }) })
/** One moment of a jet that size. Asked for again for as long as it is going. */
export const playMiniJetSound = baked(0.32, 5, (ctx, volume) => { hiss(ctx, { length: 0.29, from: 1500, to: 1250, volume: 0.62 * volume, q: 0.5, attack: 0.09 }); hiss(ctx, { length: 0.29, from: 340, to: 300, volume: 0.6 * volume, q: 0.6, attack: 0.09 }); voice(ctx, { length: 0.28, from: 1180, to: 1160, volume: 0.05 * volume, type: 'sawtooth', attack: 0.1 }) })
/** Somebody, turning into something else. It fizzes. */
export const playGooSound = baked(1.4, 3, (ctx, volume) => { hiss(ctx, { length: 1.1, from: 2600, to: 5200, volume: 0.32 * volume, q: 0.8, attack: 0.08, rasp: 33 }); for (let i = 0; i < 16; i++) { const pitch = 240 + Math.random() * 700 + i * 34; voice(ctx, { at: Math.random() * 0.9, length: 0.07, from: pitch, to: pitch * 2.1, volume: 0.22 * volume, type: 'sine', attack: 0.004 }) } hiss(ctx, { at: 0.1, length: 0.8, from: 420, to: 180, volume: 0.6 * volume, q: 1.6, attack: 0.05, rasp: 18 }) })
/** Everything a giant had, all at once */
export const playFelledSound = baked(2.8, 2, (ctx, volume) => { voice(ctx, { length: 0.9, from: 190, to: 34, volume: 1.5 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { length: 0.5, from: 1600, to: 130, volume: 1.5 * volume, q: 0.5, attack: 0.001 }); hiss(ctx, { at: 0.12, length: 1.5, from: 900, to: 180, volume: 0.8 * volume, q: 1.1, attack: 0.05, rasp: 22 }); for (let i = 0; i < 16; i++) { const at = 0.25 + Math.random() * 1.9; hiss(ctx, { at, length: 0.1, from: 240 + Math.random() * 500, to: 700 + Math.random() * 500, volume: 0.5 * volume, q: 2.6, attack: 0.012 }) } })

// ---- Small Mercy ---------------------------------------------------------------------------------
/** A wall, no longer. `volume` over 1 is for more than one of them. */
export const playTimberSound = baked(1.1, 6, (ctx, volume) => { hiss(ctx, { length: 0.06, from: 2600, to: 420, volume: 1.3 * volume, q: 0.7, attack: 0.0008 }); voice(ctx, { length: 0.16, from: 150 + Math.random() * 60, to: 58, volume: 0.9 * volume, type: 'triangle', attack: 0.001 }); let at = 0.03; for (let i = 0; i < 9; i++) { hiss(ctx, { at, length: 0.02 + Math.random() * 0.05, from: 900 + Math.random() * 2600, to: 300 + Math.random() * 400, volume: (0.95 - i * 0.09) * volume, q: 1.5 + Math.random() * 2, attack: 0.0008 }); at += 0.02 + Math.random() * 0.09 } for (let i = 0; i < 4; i++) { const pitch = 260 + Math.random() * 420; voice(ctx, { at: 0.28 + i * 0.11 + Math.random() * 0.08, length: 0.05, from: pitch, to: pitch * 0.72, volume: 0.24 * volume, type: 'triangle', attack: 0.001 }) } })
/** Mud and stone, coming down in lumps, and then the dust thinking about it */
export const playRubbleSound = baked(1.6, 5, (ctx, volume) => { hiss(ctx, { length: 0.5, from: 520, to: 90, volume: 1.4 * volume, q: 0.6, attack: 0.003, rasp: 21 }); voice(ctx, { length: 0.3, from: 82, to: 34, volume: 1.2 * volume, type: 'sine', attack: 0.003 }); for (let i = 0; i < 9; i++) { const at = 0.1 + i * 0.09 + Math.random() * 0.07; hiss(ctx, { at, length: 0.07, from: 700 + Math.random() * 500, to: 180, volume: (0.7 - i * 0.06) * volume, q: 1, attack: 0.001 }) } hiss(ctx, { at: 0.2, length: 1.3, from: 2600, to: 900, volume: 0.1 * volume, q: 0.5, attack: 0.3 }) })
/** All of a window, onto boards */
export const playPaneSound = baked(1.2, 5, (ctx, volume) => { hiss(ctx, { length: 0.09, from: 7200, to: 2600, volume: 1 * volume, q: 0.7, attack: 0.0006 }); for (let i = 0; i < 16; i++) { const pitch = 2300 + Math.random() * 4600; voice(ctx, { at: 0.02 + Math.random() ** 1.6 * 0.8, length: 0.05 + Math.random() * 0.12, from: pitch, to: pitch * 0.96, volume: 0.1 * volume, type: 'sine', attack: 0.0006 }) } for (let i = 0; i < 6; i++) hiss(ctx, { at: 0.1 + Math.random() * 0.6, length: 0.03, from: 6000, to: 3800, volume: 0.3 * volume, q: 2.2, attack: 0.0006 }) })
/** Something the size of a house deciding to lie down. It gives everybody a second and a half. */
export const playToppleSound = baked(3, 3, (ctx, volume) => { let at = 0; for (let i = 0; i < 9; i++) { const pitch = 190 - i * 11 + Math.random() * 40; voice(ctx, { at, length: 0.24, from: pitch, to: pitch * (0.7 + Math.random() * 0.5), volume: (0.2 + i * 0.05) * volume, type: 'sawtooth', attack: 0.04, rasp: 19 + i * 3 }); at += 0.2 - i * 0.012 } voice(ctx, { at: 1.5, length: 0.9, from: 70, to: 26, volume: 1.6 * volume, type: 'sine', attack: 0.004 }); hiss(ctx, { at: 1.5, length: 1.1, from: 900, to: 110, volume: 1.6 * volume, q: 0.5, attack: 0.004, rasp: 14 }); for (let i = 0; i < 9; i++) hiss(ctx, { at: 1.55 + Math.random() * 0.9, length: 0.06, from: 800 + Math.random() * 1700, to: 260, volume: 0.6 * volume, q: 1.4, attack: 0.001 }) })
/** Two thousand gallons with nowhere to be */
export const playTorrentSound = baked(2.6, 3, (ctx, volume) => { hiss(ctx, { length: 2.2, from: 1500, to: 320, volume: 1.5 * volume, q: 0.4, attack: 0.06 }); hiss(ctx, { at: 0.1, length: 2.4, from: 4200, to: 1300, volume: 0.5 * volume, q: 0.5, attack: 0.2, rasp: 9 }); for (let i = 0; i < 12; i++) { const pitch = 160 + Math.random() * 320; voice(ctx, { at: 0.4 + Math.random() * 1.8, length: 0.08, from: pitch, to: pitch * 1.7, volume: 0.24 * volume, type: 'sine', attack: 0.01 }) } })
/** One click of a drum with a chain on it. Asked for again for as long as it is going round. */
export const playPawlSound = baked(0.4, 6, (ctx, volume) => { hiss(ctx, { length: 0.035, from: 2100 + Math.random() * 500, to: 900, volume: 0.8 * volume, q: 2, attack: 0.0008 }); voice(ctx, { length: 0.09, from: 128 + Math.random() * 14, to: 86, volume: 0.55 * volume, type: 'triangle', attack: 0.001 }); for (let i = 0; i < 3; i++) { const pitch = 1500 + Math.random() * 1400; voice(ctx, { at: 0.06 + i * 0.05 + Math.random() * 0.03, length: 0.05, from: pitch, to: pitch * 0.94, volume: 0.09 * volume, type: 'square', attack: 0.0008 }) } hiss(ctx, { at: 0.08, length: 0.26, from: 310, to: 420, volume: 0.36 * volume, q: 6, attack: 0.05, rasp: 31 }) })
/** A bridge, arriving */
export const playBridgeSound = baked(1.6, 3, (ctx, volume) => { voice(ctx, { length: 0.6, from: 74, to: 30, volume: 1.7 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { length: 0.22, from: 1200, to: 130, volume: 1.5 * volume, q: 0.6, attack: 0.001 }); for (let i = 0; i < 6; i++) hiss(ctx, { at: 0.06 + i * 0.05, length: 0.05, from: 900 - i * 60, to: 300, volume: (0.7 - i * 0.09) * volume, q: 1.6, attack: 0.001 }); for (let i = 0; i < 7; i++) { const pitch = 1100 + Math.random() * 1900; voice(ctx, { at: 0.08 + Math.random() * 0.7, length: 0.09, from: pitch, to: pitch * 0.96, volume: 0.09 * volume, type: 'square', attack: 0.001 }) } hiss(ctx, { at: 0.1, length: 1.4, from: 1500, to: 600, volume: 0.14 * volume, q: 0.5, attack: 0.2 }) })
/** For whom it does it */
export const playChapelSound = baked(4.6, 2, (ctx, volume) => { for (const [k, loud, long] of [[0.5, 0.5, 4.4], [1, 0.8, 3.8], [1.19, 0.5, 3], [1.5, 0.34, 2.4], [2, 0.42, 2.2], [2.67, 0.2, 1.5], [3.01, 0.16, 1.1], [4.2, 0.1, 0.7]]) voice(ctx, { length: long, from: 311 * k * 1.002, to: 311 * k, volume: 0.6 * loud * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { length: 0.05, from: 3800, to: 1500, volume: 0.5 * volume, q: 1.4, attack: 0.0006 }) })
/** Somebody at the other end, who has not heard. It says the same thing every time. */
export const playTelegraphSound = baked(2.6, 2, (ctx, volume) => { let at = 0; for (const c of '... - --- .--.') { if (c === ' ') { at += 0.16; continue } const long = c === '-' ? 0.17 : 0.06; for (const [t, p] of [[at, 2300], [at + long, 1750]]) { hiss(ctx, { at: t, length: 0.016, from: p * 1.4, to: p * 0.8, volume: 0.8 * volume, q: 3, attack: 0.0005 }); voice(ctx, { at: t, length: 0.022, from: p, to: p * 0.9, volume: 0.24 * volume, type: 'square', attack: 0.0005 }) } at += long + 0.07 } })
/** No. 7, letting go of a bit more of it */
export const playBoilerSound = baked(2.4, 3, (ctx, volume) => { hiss(ctx, { length: 2, from: 3600, to: 1500, volume: 0.7 * volume, q: 0.5, attack: 0.12 }); hiss(ctx, { at: 0.04, length: 1.7, from: 620, to: 240, volume: 0.5 * volume, q: 0.8, attack: 0.2 }); for (let i = 0; i < 3; i++) voice(ctx, { at: 1.4 + i * 0.24, length: 0.08, from: 420 - i * 40, to: 330, volume: 0.2 * volume, type: 'triangle', attack: 0.001 }) })
/** A piano that has been hit, which is most of what was ever done to it */
export const playPianoHurtSound = baked(2.6, 4, (ctx, volume) => { for (let i = 0; i < 9; i++) { const pitch = 82 * 2 ** (Math.floor(Math.random() * 40) / 12), at = Math.random() ** 2 * 0.5; for (const [k, loud] of [[1, 0.3], [2.01, 0.14], [3.02, 0.07]]) voice(ctx, { at, length: 1.8 / k, from: pitch * k * 1.004, to: pitch * k, volume: loud * volume, type: 'triangle', attack: 0.002 }) } hiss(ctx, { length: 0.08, from: 1300, to: 300, volume: 1 * volume, q: 0.8, attack: 0.0008 }) })
/** A plant, going past */
export const playTumbleSound = baked(0.7, 6, (ctx, volume) => { for (let i = 0; i < 6; i++) hiss(ctx, { at: Math.random() * 0.4, length: 0.05 + Math.random() * 0.06, from: 3200 + Math.random() * 2400, to: 1800, volume: 0.28 * volume, q: 1.1, attack: 0.012 }) })
/** Something a long way up that has seen you, and can wait */
export const playVultureSound = baked(1.6, 4, (ctx, volume) => { const pitch = 1250 + Math.random() * 260; voice(ctx, { length: 0.9, from: pitch * 1.3, to: pitch * 0.72, volume: 0.24 * volume, type: 'sawtooth', attack: 0.05, rasp: 46 }); hiss(ctx, { length: 0.9, from: 2700, to: 1500, volume: 0.2 * volume, q: 3, attack: 0.06, rasp: 40 }) })

// ---- Last Call ---------------------------------------------------------------------------------------
/** Everything from the first gag to the last of it: one take, stopped after `lasts` seconds, because by then they have */
export const playVomitSound = (volume: number, lasts: number) => play(volume, ctx => {
  if (sample(ctx, 'vomit', { volume: 2.1 * volume, length: lasts, fade: 0.35 })) return
  hiss(ctx, { length: Math.min(0.9, lasts), from: 1250, to: 340, volume: 0.55 * volume, q: 1.4, rasp: 38, attack: 0.05 })
})
/** Two corks, one just after the other */
export const playEyePopSound = baked(0.9, 3, (ctx, volume) => {
  for (const [at, pitch] of [[0, 1], [0.085, 1.22]] as const) {
    voice(ctx, { at, length: 0.09, from: 260 * pitch, to: 1150 * pitch, volume: 0.62 * volume, type: 'sine', attack: 0.002 })
    hiss(ctx, { at, length: 0.05, from: 3400, to: 900, volume: 0.6 * volume, q: 0.8, attack: 0.0008 })
    hiss(ctx, { at: at + 0.05, length: 0.34, from: 1000, to: 220, volume: 0.36 * volume, q: 3, rasp: 26 })
  }
})
/** A neck. All of it at once, and then the bit that was holding on. */
export const playNeckSound = baked(1, 3, (ctx, volume) => {
  for (const [at, loud] of [[0, 1], [0.028, 0.8], [0.055, 0.9], [0.12, 0.45], [0.19, 0.25]] as const) {
    sample(ctx, 'crack', { at, volume: 0.9 * loud * volume, rate: 0.62 + Math.random() * 0.25, length: 0.22, fade: 0.1 })
    hiss(ctx, { at, length: 0.035, from: 4200, to: 1300, volume: 1.1 * loud * volume, q: 0.7, attack: 0.0006 })
    voice(ctx, { at, length: 0.07, from: 240, to: 70, volume: 0.7 * loud * volume, type: 'square', attack: 0.001 })
  }
  hiss(ctx, { at: 0.05, length: 0.4, from: 640, to: 150, volume: 0.3 * volume, q: 4, rasp: 19 })
})
/** A finger, and everybody finding out whose turn it is: three strings that were never in tune with each other */
export const playPointSound = baked(2.3, 3, (ctx, volume) => {
  const low = 92 * 2 ** (Math.floor(Math.random() * 3) / 12)
  for (const [k, at] of [[1, 0], [1.059, 0.02], [2.83, 0.05], [5.99, 0.05], [6.4, 0.07]] as const) voice(ctx, { at, length: 1.9, from: low * k * 0.985, to: low * k, volume: (k > 2 ? 0.1 : 0.27) * volume, type: 'sawtooth', attack: 0.012 })
  voice(ctx, { length: 1.3, from: 58, to: 36, volume: 0.6 * volume, type: 'sine', attack: 0.004 })
  hiss(ctx, { length: 0.05, from: 2600, to: 700, volume: 0.4 * volume, q: 0.8, attack: 0.001 })
})
/** The clock. The last three are for whoever has not. */
export const playTickSound = (volume: number, late = false) => play(volume, ctx => { hiss(ctx, { length: 0.022, from: late ? 3300 : 2500, to: 1500, volume: 0.5 * volume, q: 2.4, attack: 0.0008 }); voice(ctx, { length: 0.05, from: late ? 1150 : 820, to: late ? 1000 : 700, volume: 0.13 * volume, type: 'square', attack: 0.001 }); if (late) voice(ctx, { length: 0.28, from: 66, to: 44, volume: 0.6 * volume, type: 'sine', attack: 0.003 }) })
/** Pewter, on wood */
export const playCupSound = baked(0.6, 4, (ctx, volume) => { hiss(ctx, { length: 0.03, from: 1500, to: 500, volume: 0.8 * volume, q: 0.9, attack: 0.0008 }); voice(ctx, { length: 0.1, from: 150, to: 84, volume: 0.5 * volume, type: 'sine', attack: 0.001 }); for (const k of [1, 2.76, 5.4]) voice(ctx, { length: 0.4 / k ** 0.5, from: 1010 * k, to: 1004 * k, volume: 0.07 / k * volume, type: 'sine', attack: 0.001 }) })
/** Out of a narrow neck into something. `full` is 0 to 1, and the note goes up as it fills. */
export const playPourSound = (volume: number, full: number) => play(volume, ctx => { const note = 420 + full * 900; hiss(ctx, { length: 0.16, from: note * (0.9 + Math.random() * 0.3), to: note, volume: 0.3 * volume, q: 6, attack: 0.03 }); voice(ctx, { at: Math.random() * 0.06, length: 0.06, from: note * 0.55, to: note * 0.95, volume: 0.13 * volume, type: 'sine', attack: 0.01 }) })
/** One of his three, put down in front of somebody */
export const playServeSound = (volume: number) => play(volume, ctx => { if (!sample(ctx, 'cup', { volume, rate: 0.96 + Math.random() * 0.08 })) voice(ctx, { length: 0.1, from: 150, to: 84, volume: 0.5 * volume, type: 'sine', attack: 0.001 }) })
/** A head, on a table, with nobody in it */
export const playHeadThudSound = (volume: number) => play(volume, ctx => { if (!sample(ctx, 'headfall', { volume: 1.2 * volume })) voice(ctx, { length: 0.24, from: 132, to: 42, volume: 1.1 * volume, type: 'sine', attack: 0.002 }) })
/** He is over there. Now he is here. */
export const playVanishSound = baked(0.9, 3, (ctx, volume) => { hiss(ctx, { length: 0.42, from: 260, to: 2700, volume: 0.42 * volume, q: 1.2, attack: 0.3 }); voice(ctx, { at: 0.4, length: 0.4, from: 74, to: 34, volume: 0.8 * volume, type: 'sine', attack: 0.004 }) })
// ---- Mr. Peanut's, upstairs ----------------------------------------------------------------------
/** Semitones over a low C, half a second each, and a rest wherever there is nothing. He wrote it himself. */
const TUNE = [16, 12, 19, 16, 21, 19, null, 16, 14, 17, 14, 11, 12, null, 7, null, 16, 12, 19, 24, 23, 19, 20, null] as const
/** A comb, a drum with pins in it, and a spring that is nearly down: every note is a bit later and a bit flatter than the one before */
export const playMusicBoxSound = baked(10.4, 1, (ctx, volume) => {
  let at = 0.05
  TUNE.forEach((note, i) => {
    const slow = 1 + (i / TUNE.length) ** 2 * 0.55
    if (note !== null) { const hertz = 261.6 * 2 ** ((note - i * 0.012) / 12); for (const [k, loud, long] of [[2, 0.34, 1.5], [4.02, 0.13, 0.7], [10.8, 0.05, 0.14]] as const) voice(ctx, { at, length: long, from: hertz * k, to: hertz * k * 0.998, volume: loud * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { at, length: 0.02, from: 5200, to: 3000, volume: 0.1 * volume, attack: 0.0006 }) }
    at += 0.3 * slow
  })
})
/** One stick, on a toy drum with the skin gone slack */
export const playToyDrumSound = baked(0.4, 4, (ctx, volume) => { voice(ctx, { length: 0.2, from: 190, to: 92, volume: 0.9 * volume, type: 'sine', attack: 0.001 }); hiss(ctx, { length: 0.12, from: 2300, to: 1100, volume: 0.5 * volume, q: 0.7, attack: 0.001, rasp: 90 }); hiss(ctx, { length: 0.012, from: 4200, to: 2200, volume: 0.4 * volume, attack: 0.0005 }) })
/** A wooden shoe on lino, with a whole lot of shell over it */
export const playNutStepSound = baked(0.3, 5, (ctx, volume) => { voice(ctx, { length: 0.07, from: 330, to: 120, volume: 0.7 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { length: 0.03, from: 1900, to: 600, volume: 0.6 * volume, attack: 0.0006 }); hiss(ctx, { at: 0.06 + Math.random() * 0.04, length: 0.09, from: 900, to: 400, volume: 0.2 * volume, rasp: 40 }) })
/** Elbows and knees, in a duct */
export const playDuctSound = baked(0.9, 4, (ctx, volume) => { for (let i = 0; i < 4; i++) { const at = i * 0.19 + Math.random() * 0.05; voice(ctx, { at, length: 0.16, from: 210 + Math.random() * 60, to: 96, volume: 0.5 * volume, attack: 0.002, rasp: 55 }); hiss(ctx, { at, length: 0.05, from: 1500, to: 500, volume: 0.45 * volume, attack: 0.001 }) } })
/** Children, having a lovely time in 1987, off a tape that has been left on a heater */
export const playLureSound = baked(3.2, 2, (ctx, volume) => { for (const [start, high] of [[0.05, 620], [0.9, 760], [1.65, 560], [2.3, 700]] as const) for (let i = 0; i < 5; i++) { const at = start + i * 0.115, hertz = high * (1.12 - i * 0.045); voice(ctx, { at, length: 0.085, from: hertz, to: hertz * 1.16, volume: 0.32 * volume, type: 'triangle', attack: 0.012 }); hiss(ctx, { at, length: 0.05, from: 2600, to: 1800, volume: 0.09 * volume, q: 2 }) } hiss(ctx, { length: 3.1, from: 3100, to: 2700, volume: 0.05 * volume, q: 0.5, attack: 0.05 }) })
/** Two hundredweight of door, one way or the other */
export const playBlastDoorSound = baked(1, 2, (ctx, volume) => { hiss(ctx, { length: 0.34, from: 700, to: 1700, volume: 0.45 * volume, q: 1.4, attack: 0.02, rasp: 48 }); voice(ctx, { at: 0.3, length: 0.5, from: 96, to: 34, volume: 1 * volume, type: 'sine', attack: 0.002 }); hiss(ctx, { at: 0.3, length: 0.16, from: 1600, to: 220, volume: 0.9 * volume, attack: 0.001 }) })
/** A big soft key that has had a thumb on it every night since it was fitted */
export const playOfficeKeySound = baked(0.14, 4, (ctx, volume) => { hiss(ctx, { length: 0.014, from: 2600, to: 900, volume: 0.8 * volume, attack: 0.0005 }); voice(ctx, { length: 0.05, from: 280, to: 160, volume: 0.35 * volume, type: 'triangle', attack: 0.001 }); hiss(ctx, { at: 0.055, length: 0.012, from: 1900, to: 800, volume: 0.35 * volume, attack: 0.0005 }) })
/** Changing channel */
export const playStaticSound = baked(0.5, 3, (ctx, volume) => { hiss(ctx, { length: 0.4, from: 5200, to: 1500, volume: 0.36 * volume, q: 0.4, attack: 0.003, rasp: 70 }); voice(ctx, { length: 0.07, from: 1300, to: 1240, volume: 0.1 * volume, type: 'square', attack: 0.002 }) })
/** A tube warming up, or a strip light that would sooner not */
export const playStripLightSound = baked(0.9, 2, (ctx, volume) => { for (const at of [0, 0.09, 0.24]) hiss(ctx, { at, length: 0.02, from: 3800, to: 1500, volume: 0.4 * volume, attack: 0.0006 }); voice(ctx, { at: 0.24, length: 0.6, from: 100, to: 100, volume: 0.22 * volume, rasp: 50, attack: 0.02 }) })
/** Right over the top of somebody */
export const playSkyThunderSound = (volume: number) => play(volume, ctx => { if (!sample(ctx, 'thunder', { volume, rate: 0.94 + Math.random() * 0.12, send: 0.2, fade: 0.8 })) { hiss(ctx, { length: 0.3, from: 2600, to: 300, volume: volume * 0.9, attack: 0.001 }); voice(ctx, { length: 1.6, from: 70, to: 28, volume: volume * 0.8, type: 'sine', attack: 0.004 }) } })
/** And a good way off. It is always going to be a good way off. */
export const playFarThunderSound = (volume: number) => play(volume, ctx => { sample(ctx, 'faraway', { volume, rate: 0.82 + Math.random() * 0.2, dull: 900 + Math.random() * 900, attack: 0.2, fade: 1.6 }) })
export const playDragonSound = (volume: number, rate = 1) => play(volume, ctx => { if (!sample(ctx, 'dragon', { volume, rate, send: 0.35, fade: 0.5 })) voice(ctx, { length: 1.8, from: 120, to: 44, volume, rasp: 31, attack: 0.08 }) })
/** All the air there is, going past both ears */
export const playFallSound = (volume = 1) => play(volume, ctx => { hiss(ctx, { length: 2.6, from: 240, to: 1500, volume: 0.8 * volume, q: 0.7, attack: 0.9 }); hiss(ctx, { at: 0.2, length: 2.2, from: 900, to: 3200, volume: 0.3 * volume, q: 1.6, attack: 1.1 }); voice(ctx, { length: 2.2, from: 52, to: 88, volume: 0.35 * volume, type: 'sine', attack: 0.8 }) })
/** Something coming down on something with nothing in it */
export const playPuffSound = (volume = 1) => play(volume, ctx => { hiss(ctx, { length: 0.22, from: 420, to: 150, volume: 0.7 * volume, q: 0.5, attack: 0.02 }); hiss(ctx, { at: 0.03, length: 0.3, from: 1100, to: 380, volume: 0.16 * volume, q: 0.4, attack: 0.06 }) })
/** One beat of a big canvas wing, or cloth of any sort with a lot of wind in it */
export const playCanvasSound = (volume = 1) => play(volume, ctx => { hiss(ctx, { length: 0.26, from: 340, to: 130, volume: 0.9 * volume, q: 0.8, attack: 0.03 }); hiss(ctx, { at: 0.05, length: 0.1, from: 1500, to: 600, volume: 0.24 * volume, attack: 0.006, rasp: 34 }) })
/** A jet with the wick turned up. Short, and it runs into the next one. */
export const playJetSound = (volume = 1) => play(volume, ctx => { hiss(ctx, { length: 0.42, from: 190, to: 130, volume: 0.9 * volume, q: 0.6, attack: 0.07, rasp: 46 }); hiss(ctx, { length: 0.4, from: 1900, to: 1400, volume: 0.17 * volume, q: 0.7, attack: 0.08 }); voice(ctx, { length: 0.4, from: 74, to: 68, volume: 0.16 * volume, attack: 0.08 }) })
/** A crow, if somebody had made one out of a tin and a door */
export const playTinCawSound = (volume = 1) => play(volume, ctx => { for (const at of [0, 0.16]) { voice(ctx, { at, length: 0.13, from: 520 + Math.random() * 90, to: 330, volume: 0.35 * volume, rasp: 62, attack: 0.012 }); hiss(ctx, { at, length: 0.1, from: 1900, to: 1100, volume: 0.3 * volume, rasp: 62, attack: 0.008 }) } })
/** Shell, and whatever was holding it up from the inside */
export const playShellBreakSound = baked(1.4, 3, (ctx, volume) => { hiss(ctx, { length: 0.1, from: 3000, to: 400, volume: 1.1 * volume, attack: 0.0008, q: 0.6 }); voice(ctx, { length: 0.2, from: 230, to: 48, volume: 0.8 * volume, type: 'triangle', attack: 0.001 }); for (let i = 0; i < 13; i++) hiss(ctx, { at: 0.05 + Math.random() * 0.9, length: 0.03, from: 1500 + Math.random() * 2600, to: 700, volume: 0.32 * volume * (1 - i / 16), attack: 0.0008 }); for (let i = 0; i < 5; i++) voice(ctx, { at: 0.12 + Math.random() * 0.7, length: 0.12, from: 900 + Math.random() * 1500, to: 700, volume: 0.1 * volume, type: 'square', attack: 0.001 }) })
