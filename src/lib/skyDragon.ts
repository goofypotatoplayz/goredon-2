import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { ridden } from './clouds'

/**
 * WHAT COMES UP OUT OF THE CLOUDS. Every ten to twenty five minutes, or whenever somebody leans on B. It is where it is by the clock, so
 * once a game knows when it started and which one it is, it knows where every part of it is for the rest of the minute, and nobody has to say.
 * What it looks like is in components/StormDragon.tsx. Seconds and metres.
 */
export const STORM = {
  /** Milliseconds between one and the next: no less than this, and no more */
  soonest: 10 * 60_000, latest: 25 * 60_000,
  /** The sky goes over and it comes up; it is there to be got at; and if nobody has, it goes */
  gathers: 6, fight: 50, leaves: 6,
  /** So many goes at people, each of them this long all told, and this much of that spent throwing lightning about */
  rounds: 3, throws: 5.2,
  dna: 400,
} as const
const CYCLE = STORM.fight / STORM.rounds, END = STORM.gathers + STORM.fight, GONE = END + STORM.leaves
/** Metres to each of whatever it was modelled in. It is two of those from the chin to where it was cut off, and there is a tail after that. */
export const DRAGON = { size: 7.5, tail: -2.35 } as const

/** The height of the middle of its back every tenth of the way from the cut end (-1) to the top of its head (1), and how wide it is there. Measured off the model. */
export const BACK = [0, 0.05, 0.09, 0.09, 0.08, 0.02, -0.06, -0.15, -0.18, -0.15, -0.09, -0.01, 0.05, 0.1, 0.15, 0.17, 0.16, 0.14, 0.07, 0.02, 0.03], LEVEL = 0.04
const WIDE = [0.09, 0.1, 0.1, 0.11, 0.11, 0.13, 0.13, 0.14, 0.16, 0.16, 0.18, 0.19, 0.19, 0.18, 0.16, 0.14, 0.14, 0.13, 0.12, 0.1, 0.08]
const along = (table: readonly number[], y: number) => { const k = MathUtils.clamp((y + 1) * 10, 0, 20), i = Math.min(19, Math.floor(k)); return table[i] + (table[i + 1] - table[i]) * (k - i) }
/** Half as wide as it is there. What was cut off goes down to a point. */
export const halfAt = (y: number) => y >= -1 ? along(WIDE, y) : 0.09 * MathUtils.clamp((y - DRAGON.tail) / (-1 - DRAGON.tail), 0, 1)
/** How high its back is there, when it has pulled itself out straight by this much. It only does that when it is tired. */
export const backAt = (y: number, flat: number) => { const b = along(BACK, y); return b - flat * (b - LEVEL) * (1 - MathUtils.smoothstep(y, 0.5, 0.78)) }
/** Side to side, more of it the further back. The same sum is in the shader that draws it. */
export const swayAt = (y: number, t: number) => Math.sin(y * 2.6 + t * 1.9) * 0.055 * MathUtils.clamp(0.8 - y, 0, 2.4) ** 1.35

/** What there is to pull out of it, in the order anybody gets to them from behind: where, and what colour it was before it had been in there */
export const GEMS = [
  { y: -0.72, x: 0.045, colour: '#7d2f33' }, { y: -0.4, x: -0.07, colour: '#a9763c' }, { y: -0.08, x: 0.085, colour: '#5d7347' }, { y: 0.19, x: -0.09, colour: '#4a6884' }, { y: 0.44, x: 0.07, colour: '#6c4b6f' },
] as const
export const ALL_GEMS = (1 << GEMS.length) - 1

// ---- Where it is ----------------------------------------------------------------------------------------------------------
export interface Pose { readonly at: Vector3; readonly turn: Quaternion; /** 0 to 1: how far it has gone slack */ flat: number; /** Seconds since it started */ t: number; /** Which way it is heading, and how steeply it is holding itself */ yaw: number; pitch: number }
export const newPose = (): Pose => ({ at: new Vector3(), turn: new Quaternion(), flat: 0, t: 0, yaw: 0, pitch: 0 })
const s01 = MathUtils.smoothstep
/** How far gone it is. All the way in two seconds, and it is a bit quicker coming round. */
export function tiredAt(t: number) { const f = t - STORM.gathers; if (f < 0 || f >= STORM.fight) return 0; const s = f % CYCLE; return s01(s, STORM.throws, STORM.throws + 2) * (1 - s01(s, CYCLE - 1.1, CYCLE)) }
/** Whether anything will come out of it */
export const looseAt = (t: number) => tiredAt(t) > 0.55
const WALK = 0.05, paths = new Map<number, Float32Array>()
/** How far round it has got, all the way through. Quick and wide when it is awake, slow and close in when it is not. */
function round(seed: number) {
  let path = paths.get(seed); if (path) return path
  const r = dice(seed + 11); r(); const from = r() * Math.PI * 2, way = r() < 0.5 ? -1 : 1, many = Math.ceil(GONE / WALK) + 2; path = new Float32Array(many + 1); path[many] = way
  for (let i = 0, a = from; i < many; i++) { path[i] = a; const k = tiredAt(i * WALK); a += way * MathUtils.lerp(0.42, 0.27, k) * WALK }
  if (paths.size > 4) paths.clear(); paths.set(seed, path); return path
}
const euler = new Euler(0, 0, 0, 'YXZ')
/** Out past everything with its head up, and then right in under the edge of the first cloud, where somebody could step off onto it */
export function poseAt(seed: number, t: number, out: Pose): Pose {
  const path = round(seed), many = path.length - 1, way = path[many], k = MathUtils.clamp(t / WALK, 0, many - 1.001), i = Math.floor(k), a = path[i] + (path[i + 1] - path[i]) * (k - i), tired = tiredAt(t)
  const up = s01(t, 0, STORM.gathers), off = s01(t, END, GONE)
  const r = MathUtils.lerp(34, 17.2, tired) + off * 38, high = MathUtils.lerp(11 + Math.sin(t * 0.7) * 1.1, -2.5 + Math.sin(t * 0.9) * 0.12, tired)
  out.at.set(Math.sin(a) * r, MathUtils.lerp(-48, high, up) + off * off * 74, Math.cos(a) * r); out.t = t; out.flat = tired
  out.yaw = a + way * Math.PI / 2 + Math.PI; out.pitch = MathUtils.lerp(0.5, 0.04, tired) + (1 - up) * 0.75 * up * 2 + off * 0.45
  out.turn.setFromEuler(euler.set(out.pitch, out.yaw, way * -MathUtils.lerp(0.22, 0.03, tired))); return out
}
/** A place on it, from what it was modelled in, to the world. Its belly was made facing +z and the top of its head +y. */
export const onIt = (p: Pose, x: number, y: number, up: number, out: Vector3) => out.set(-(x + swayAt(y, p.t)), up, -y).multiplyScalar(DRAGON.size).applyQuaternion(p.turn).add(p.at)
export const gemAt = (p: Pose, i: number, out: Vector3) => onIt(p, GEMS[i].x, GEMS[i].y, backAt(GEMS[i].y, p.flat) + 0.012, out)
/** Where it all comes out of */
export const mouthAt = (p: Pose, out: Vector3) => onIt(p, 0, 0.62, -0.42, out)
const back = new Quaternion(), l = new Vector3()
/** How high its back is under, or over, somebody. Nothing at all if they are not over it, or are somewhere underneath. */
export function backUnder(p: Pose, at: Vector3, feet: number) {
  l.copy(at).sub(p.at); if (Math.abs(l.x) > 17 || Math.abs(l.z) > 17) return -Infinity
  l.y = 0; for (let n = 0; n < 2; n++) { // Once to find out which bit of it, and again now that is known
    const y0 = l.y; l.copy(at).sub(p.at); l.y = y0; const x = l.x, z = l.z; l.applyQuaternion(back.copy(p.turn).invert()); const y = -l.z / DRAGON.size, side = -l.x / DRAGON.size - swayAt(y, p.t), wide = halfAt(y) * 1.12
    if (y > 0.66 || y < DRAGON.tail + 0.25 || Math.abs(side) > wide) return -Infinity
    const top = backAt(y, p.flat) - 0.55 * (wide - Math.sqrt(Math.max(0, wide * wide - side * side)))
    l.y = top * DRAGON.size; l.applyQuaternion(p.turn); const high = l.y; l.set(x, high, z)
  }
  const top = l.y + p.at.y; return feet >= top - 0.75 ? top : -Infinity
}

// ---- What it throws -------------------------------------------------------------------------------------------------------
export interface Bolt { n: number; /** When it lands. There is a second of warning. */ t: number }
export const WARNS = 1
/** Five to a go, and the last of them lands just before it runs out */
export const BOLTS: readonly Bolt[] = Array.from({ length: STORM.rounds * 5 }, (_, n) => ({ n, t: STORM.gathers + Math.floor(n / 5) * CYCLE + 1.15 + (n % 5) * 0.95 }))
/** Who is next, out of however many there are, and how far off it is when it gets there. Nearly always far enough. */
export function aimOf(seed: number, n: number, many: number, out: Vector3) { const r = dice(seed * 31 + n * 97 + 5); r(); const who = Math.min(many - 1, Math.floor(r() * many)), a = r() * 6.28, far = 0.4 + r() * 3.2; out.set(Math.sin(a) * far, 0, Math.cos(a) * far); return who }
/** Metres: knocked flying inside this */
export const STRUCK = 2.7

// ---- This one -------------------------------------------------------------------------------------------------------------
export type StormNews = 'gathers' | 'wakes' | 'tires' | 'warns' | 'flees' | 'over'
const gap = (random: () => number) => STORM.soonest + random() * (STORM.latest - STORM.soonest)
export class Storm {
  /** Milliseconds, on this computer's clock. Nothing, when there is not one. */
  start: number | null = null; seed = 1
  /** A bit to each of the ones that are out of it */
  got = 0
  /** When it ended, and how */
  ended: { at: number; won: boolean } | null = null
  /** Milliseconds: the next one that nobody asked for */
  next: number
  readonly pose = newPose(); private readonly was = newPose()
  /** Somebody was stood on it, last time anybody looked */
  riding = false
  /** One of the things in it is right in front of them, and the next thing they press is for that */
  offered = false
  private heard: StormNews | null = null; private round = -1
  constructor(now = typeof performance === 'undefined' ? 0 : performance.now(), private readonly random: () => number = Math.random) { this.next = now + gap(random) }
  get on() { return this.start !== null && !this.ended }
  begin(now: number, seed: number, age = 0, got = 0) { this.start = now - age * 1000; this.seed = seed; this.got = got; this.ended = null; this.riding = false; this.heard = null; this.round = -1; this.next = now + gap(this.random); this.place(now); this.was.t = -1 }
  age(now: number) { return this.start === null ? 0 : (now - this.start) / 1000 }
  /** Where it is, now. Once a frame, before anything asks. */
  place(now: number) { const { pose, was } = this; was.at.copy(pose.at); was.turn.copy(pose.turn); was.t = pose.t; was.flat = pose.flat; if (this.start !== null) poseAt(this.seed, this.age(now), pose) }
  /** One of them is out. Says whether that is the lot. */
  pluck(i: number, now: number) { if (!this.on || this.got & 1 << i) return false; this.got |= 1 << i; if (this.got !== ALL_GEMS) return false; this.ended = { at: now, won: true }; this.riding = false; return true }
  /** How dark it has got, 0 to 1 */
  dark(now: number) { if (this.start === null) return 0; const came = s01(this.age(now), 0, STORM.gathers * 0.8); return this.ended ? came * (1 - s01((now - this.ended.at) / 1000, 0.6, 6)) : came }
  /** What has just happened, once each */
  step(now: number): StormNews | null {
    if (this.start === null) return null
    const t = this.age(now), say = (what: StormNews) => { if (this.heard === what) return null; this.heard = what; return what }
    if (this.ended) { if (now - this.ended.at > 7000) { this.start = null; this.ended = null; return say('over') } return null }
    if (t < STORM.gathers) return say('gathers')
    if (t >= GONE) { this.start = null; return say('over') }
    if (t >= END) { this.riding = false; return say('flees') }
    const s = (t - STORM.gathers) % CYCLE, n = Math.floor((t - STORM.gathers) / CYCLE); if (n !== this.round && s < STORM.throws) { this.round = n; this.heard = null; return say('wakes') }
    return s < STORM.throws ? null : s < CYCLE - 2.2 ? say('tires') : say('warns')
  }
  /** Anybody stood on it goes with it: how far that is, since last time */
  carry(feet: Vector3, out: Vector3) {
    if (!this.on || !this.riding || this.was.t < 0) return false
    out.copy(feet).sub(this.was.at).applyQuaternion(back.copy(this.was.turn).invert()); out.x -= (swayAt(-out.z / DRAGON.size, this.pose.t) - swayAt(-out.z / DRAGON.size, this.was.t)) * DRAGON.size
    out.applyQuaternion(this.pose.turn).add(this.pose.at).sub(feet); return out.lengthSq() < 9
  }
  /** Seconds left to do something about it */
  left(now: number) { return this.on ? Math.max(0, Math.min(STORM.fight, END - this.age(now))) : 0 }
}
export const storm = new Storm()
/** Only while it is there. Its tail end goes straight up when it leaves, and nobody gets to go with it. */
export const mount = () => { ridden.floor = (at, feet) => storm.on && storm.pose.t < END ? backUnder(storm.pose, at, feet) : -Infinity; return () => { ridden.floor = null } }
