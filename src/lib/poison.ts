import { Vector3 } from 'three'
import { specks } from './burstsOf'

/**
 * What the blue stuff does to people, second by second. Dinner in Last Call and a bottle bought off Jerry are the same drink, only one
 * of them wears off.
 */
export interface Course { coughs: readonly number[]; /** From and to */ sick: readonly [number, number]; /** Eyes start coming out, then are out */ bulge: number; pop: number; /** Stops holding their head up, and has it on the table */ slump?: number; down?: number; /** They get their eyes back */ mends?: number; done: number }
export const DEADLY: Course = { coughs: [0.85, 1.3, 1.85, 2.3], sick: [2.65, 5.1], bulge: 4.9, pop: 6, slump: 6.55, down: 7.15, done: 8.2 }
export const PRANK: Course = { coughs: [0.12, 0.5, 0.95], sick: [1.2, 2.7], bulge: 2.35, pop: 3, mends: 6, done: 6.1 }
const ease = (t: number, from: number, to: number) => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k) }
/** How far out both eyes are, 0 to 1 */
export const bulging = (c: Course, t: number) => t < c.bulge || t >= c.pop ? 0 : ease(t, c.bulge, c.pop - 0.15)
export const eyeless = (c: Course, t: number) => t >= c.pop && (c.mends === undefined || t < c.mends)
/** How much is coming out, 0 to 1. It arrives in waves. */
export const heaving = (c: Course, t: number) => t < c.sick[0] || t > c.sick[1] ? 0 : Math.min(1, (t - c.sick[0]) * 9, (c.sick[1] - t) * 4) * (0.62 + 0.38 * Math.sin((t - c.sick[0]) * 8.5))
/** Metres forward and down, and radians of pitch, that a head is thrown about by all that */
export function throes(c: Course, t: number) {
  let hack = 0; for (const at of c.coughs) if (t >= at && t < at + 0.42) hack = Math.max(hack, Math.sin((t - at) / 0.42 * Math.PI) ** 0.7)
  const sick = ease(t, c.sick[0] - 0.4, c.sick[0]) * (1 - ease(t, c.sick[1], c.sick[1] + 0.4)), back = ease(t, c.bulge + 0.25, c.pop) * (1 - ease(t, c.pop + 0.05, c.pop + 0.5)), shake = Math.sin(t * 47) * (sick * 0.012 + bulging(c, t) * 0.02)
  return { forward: hack * 0.07 + sick * 0.15 - back * 0.07, down: hack * 0.04 + sick * 0.05, pitch: -hack * 0.42 - sick * (0.55 + 0.12 * Math.sin(t * 8.5)) + back * 0.3, side: shake }
}

// ---- Goo --------------------------------------------------------------------------------------------
export type Hue = 'blue' | 'purple'
export interface Drop { at: Vector3; going: Vector3; size: number; age: number; hue: Hue; /** Leaves nothing behind it */ thin?: boolean; /** How far down the inside of a cup is, for anything going into one */ into?: number }
export interface Puddle { at: Vector3; size: number; wants: number; age: number; hue: Hue; turn: number; /** Seconds before it starts to go, or never */ lasts?: number }
export interface Eye { at: Vector3; going: Vector3; roll: Vector3; radius: number; age: number; lasts: number; thud: number }
export const MOST_DROPS = 420, MOST_PUDDLES = 72, MOST_EYES = 12
const JOINS = 0.2, DRIES = 5
const spread = (n: number) => (Math.random() - 0.5) * 2 * n

/** Everything wet that is in the air or on something. One of these for the whole game. */
export class Goo {
  readonly drops: Drop[] = []
  readonly puddles: Puddle[] = []
  readonly eyes: Eye[] = []
  /** What there is under somewhere to land on. Whatever map this is says so. */
  floor: (at: Vector3) => number = () => 0
  /** Seconds a puddle is there for, or undefined for as long as anybody is */
  lasts: number | undefined = 14
  onDrip: ((at: Vector3, hard: number) => void) | null = null

  drop(at: Vector3, going: Vector3, size: number, hue: Hue, thin = false) { if (this.drops.length >= MOST_DROPS) this.drops.shift(); this.drops.push({ at: at.clone(), going: going.clone(), size, age: 0, hue, thin }) }
  /** `amount` is 0 to 1: a mouthful a frame, whatever a frame is */
  spew(at: Vector3, aim: Vector3, amount: number, dt: number, hue: Hue = 'blue') {
    const many = amount * dt * 190, whole = Math.floor(many) + (Math.random() < many % 1 ? 1 : 0)
    for (let i = 0; i < whole; i++) { const fast = 1.5 + Math.random() * 1.3 * amount; this.drop(this.a.copy(at).add(this.b.set(spread(0.018), spread(0.012), spread(0.018))), this.b.copy(aim).multiplyScalar(fast).add(this.c.set(spread(0.24), spread(0.2), spread(0.24))), 0.008 + Math.random() ** 2 * 0.02, hue) }
  }
  /** `into` is the height of whatever is there to catch it */
  pour(at: Vector3, going: Vector3, dt: number, into?: number) { const many = dt * 110, whole = Math.floor(many) + (Math.random() < many % 1 ? 1 : 0); for (let i = 0; i < whole; i++) this.drop(this.a.copy(at).addScaledVector(going, Math.random() * dt), this.b.copy(going).add(this.c.set(spread(0.025), 0, spread(0.025))), 0.0055 + Math.random() * 0.004, 'purple'); if (whole && into !== undefined) for (const d of this.drops.slice(-whole)) d.into = into }
  /** Both of them, and everything that was behind them */
  pop(eyes: readonly Vector3[], ahead: Vector3, radius = 0.05) {
    for (const [i, at] of eyes.entries()) {
      for (let k = 0; k < 20; k++) this.drop(at, this.b.copy(ahead).multiplyScalar(0.6 + Math.random() * 2.4).add(this.c.set(spread(1.7), spread(1.4) + 0.7, spread(1.7))), 0.006 + Math.random() ** 2 * 0.018, 'blue')
      // A comic's worth of it: a flash, a ring, and a lot of small bright bits
      specks.add(at, this.b.set(0, 0, 0), { life: 0.17, size: 0.06, grows: 0.55, colour: [1.7, 2.1, 2.8], alpha: 0.9, hot: true })
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; specks.add(at, this.b.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0).addScaledVector(ahead, 0.7), { life: 0.24, size: 0.02, drag: 3, colour: [0.5, 1.3, 2.6], hot: true }) }
      if (this.eyes.length >= MOST_EYES) this.eyes.shift()
      const right = this.c.crossVectors(ahead, UP).normalize()
      this.eyes.push({ at: at.clone(), going: ahead.clone().multiplyScalar(1.05 + Math.random() * 0.5).addScaledVector(right, (i ? 1 : -1) * (0.35 + Math.random() * 0.5)).add(new Vector3(0, 1.7 + Math.random() * 0.8, 0)), roll: new Vector3(spread(9), spread(9), spread(9)), radius, age: 0, lasts: this.lasts ?? Infinity, thud: 0 })
    }
  }
  step(dt: number) {
    let kept = 0
    for (const d of this.drops) {
      d.age += dt; d.going.y -= 9.81 * dt; d.at.addScaledVector(d.going, dt)
      if (d.into !== undefined && d.at.y < d.into) continue
      const floor = this.floor(d.at)
      if (d.at.y <= floor + d.size * 0.4 && d.going.y < 0) { if (!d.thin) this.splash(d, floor); continue }
      if (d.age < 4) this.drops[kept++] = d
    }
    this.drops.length = kept
    kept = 0
    for (const p of this.puddles) { p.age += dt; p.size += (p.wants - p.size) * (1 - Math.exp(-7 * dt)); if (p.lasts === undefined || p.age < p.lasts + DRIES) this.puddles[kept++] = p }
    this.puddles.length = kept
    kept = 0
    for (const e of this.eyes) {
      if ((e.age += dt) > e.lasts) continue
      this.eyes[kept++] = e; e.going.y -= 9.81 * dt; e.at.addScaledVector(e.going, dt)
      const floor = this.floor(e.at) + e.radius
      if (e.at.y < floor) { const hard = -e.going.y; e.at.y = floor; e.going.y = hard > 0.35 ? hard * 0.46 : 0; const drag = Math.exp(-2.2 * dt); e.going.x *= hard > 0.35 ? 0.75 : drag; e.going.z *= hard > 0.35 ? 0.75 : drag; e.roll.set(e.going.z / e.radius, 0, -e.going.x / e.radius); if (hard > 0.5 && e.age - e.thud > 0.09) { e.thud = e.age; this.onDrip?.(e.at, Math.min(1, hard / 3)) } }
    }
    this.eyes.length = kept
  }
  private splash(d: Drop, floor: number) {
    const near = this.puddles.find(p => p.hue === d.hue && Math.abs(p.at.y - floor) < 0.02 && Math.hypot(p.at.x - d.at.x, p.at.z - d.at.z) < JOINS + p.wants * 0.35)
    if (near) { near.wants = Math.min(0.36, near.wants + d.size * 0.05); near.at.x += (d.at.x - near.at.x) * 0.03; near.at.z += (d.at.z - near.at.z) * 0.03; near.age = Math.min(near.age, 0.5) }
    // Hits the floor in the same place as something else, so it all runs together
    if (near && Math.random() > 0.05) return
    if (this.puddles.length >= MOST_PUDDLES) this.puddles.splice(this.puddles.findIndex(p => p.wants < 0.12) + 1 || 1, 1)
    this.puddles.push({ at: new Vector3(d.at.x, floor + 0.0015 + Math.random() * 0.002, d.at.z), size: 0.01, wants: near ? 0.02 + Math.random() * 0.03 : 0.035 + d.size * 1.4, age: 0, hue: d.hue, turn: Math.random() * 7, lasts: this.lasts })
    if (Math.random() < 0.35) this.drop(d.at.clone().setY(floor + 0.02), this.b.set(spread(0.7), 0.5 + Math.random() * 0.7, spread(0.7)), d.size * 0.45, d.hue, true)
  }
  /** 1, until it starts drying up */
  static left = (p: Puddle) => p.lasts === undefined ? 1 : Math.max(0, Math.min(1, 1 - (p.age - p.lasts) / DRIES))
  clear() { this.drops.length = this.puddles.length = this.eyes.length = 0 }
  private a = new Vector3(); private b = new Vector3(); private c = new Vector3()
}
const UP = new Vector3(0, 1, 0)
export const goo = new Goo()

// ---- Who has had some --------------------------------------------------------------------------------
/** Pranks going on, and since when. Dinner keeps its own time. */
export const pranks = new Map<string, number>()
export const prank = (id: string) => { pranks.set(id, performance.now()) }
export const prankAge = (id: string) => { const at = pranks.get(id); return at === undefined ? -1 : (performance.now() - at) / 1000 }
/** And who has no eyes at the moment because of dinner */
export const dined = { eyeless: new Set<string>(), bulging: new Map<string, number>() }
export const noEyes = (id: string) => dined.eyeless.has(id) || eyeless(PRANK, prankAge(id))
export const eyesOut = (id: string): readonly [number, number] => { const k = dined.bulging.get(id) ?? (pranks.has(id) ? bulging(PRANK, prankAge(id)) : 0); return [k, k] }
