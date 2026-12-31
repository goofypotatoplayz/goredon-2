import { Quaternion, Vector3 } from 'three'

/**
 * The arithmetic of a mess: how long it stays wet, which way it was going, how far it gets down a wall and what somebody
 * carries off on their hands. Nothing in here knows about a screen or a map, so all of it can be tried out without either.
 */

/** Which square of the sheet (./goreSheet) a mark is cut from. The first four are splats, and any of them will do. */
export const TILE = { splat: 0, streak: 4, smear: 6, pool: 8, spray: 10, hand: 11, claw: 12, foot: 13, scab: 14, run: 15 } as const
/** Anything over this is the same picture the other way round: a left hand */
export const MIRRORED = 16

/** 0 is wet and 1 is a stain. Thin ones go first: a speck has a quarter of a minute, a pool has most of a hunt. */
export function dryness(age: number, /** How far across, in metres */ wide: number): number {
  const lasts = 14 + Math.min(1, wide / 0.8) ** 0.7 * 105, t = Math.min(1, Math.max(0, (age - lasts * 0.12) / (lasts * 0.88)))
  return t * t * (3 - 2 * t)
}
/** How much of itself a pool still has to give to whoever goes through it */
export const wetness = (age: number, wide: number) => 1 - dryness(age, wide)

/** What something wet does when it arrives: which way along the surface it was going, and how many times longer than wide that leaves it */
export function skid(going: Vector3, normal: Vector3, out: Vector3): number {
  const into = Math.abs(going.dot(normal)), fast = going.length()
  out.copy(going).addScaledVector(normal, -going.dot(normal))
  const along = out.length()
  if (along < 0.05 || fast < 0.05) { out.set(0, 0, 0); return 1 }
  out.divideScalar(along)
  // Straight on is round. The flatter it comes in the longer it goes, and a slow one only slumps.
  return 1 + Math.min(3.2, along / Math.max(into, fast * 0.16) * 0.7) * Math.min(1, fast / 3)
}

const across = new Vector3(), z = new Vector3(), basis = { x: new Vector3(), y: new Vector3() }
/** Lies a flat thing on a surface with its top pointing `along` it. Any way up will do if it has no particular way to point. */
export function lieOn(normal: Vector3, along: Vector3, out: Quaternion, spin = 0): Quaternion {
  z.copy(normal).normalize(); basis.y.copy(along).addScaledVector(z, -along.dot(z))
  if (basis.y.lengthSq() < 1e-6) basis.y.set(Math.abs(z.y) > 0.8 ? 1 : 0, Math.abs(z.y) > 0.8 ? 0 : 1, 0).addScaledVector(z, -(Math.abs(z.y) > 0.8 ? z.x : z.y))
  basis.y.normalize(); basis.x.crossVectors(basis.y, z)
  if (spin) { across.copy(basis.y); basis.y.multiplyScalar(Math.cos(spin)).addScaledVector(basis.x, Math.sin(spin)); basis.x.multiplyScalar(Math.cos(spin)).addScaledVector(across, -Math.sin(spin)) }
  // Straight from the three sides of it, rather than building a matrix for every drop
  const m00 = basis.x.x, m10 = basis.x.y, m20 = basis.x.z, m01 = basis.y.x, m11 = basis.y.y, m21 = basis.y.z, m02 = z.x, m12 = z.y, m22 = z.z, trace = m00 + m11 + m22
  if (trace > 0) { const s = 0.5 / Math.sqrt(trace + 1); return out.set((m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s) }
  if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); return out.set(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s) }
  if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); return out.set((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s) }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11); return out.set((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s)
}

export type Touch = (at: Vector3) => Vector3 | null
/** How near a hand has to be to a surface before a map says it is touching it, which is not how near blood has to be */
export const HAND = 0.12
const mid = new Vector3(), open = new Vector3(), shut = new Vector3()
/** Somewhere between clear air and a wall is the front of the wall. Halves the difference until it is found, and puts it in `out`. */
export function faceOf(touch: Touch, clear: Vector3, hit: Vector3, normal: Vector3, out: Vector3, halves = 6): Vector3 {
  open.copy(clear); shut.copy(hit); let n = normal
  for (let i = 0; i < halves; i++) { mid.copy(open).add(shut).multiplyScalar(0.5); const got = touch(mid); if (got) { shut.copy(mid); n = got } else open.copy(mid) }
  const is = n === normal ? normal : normal.copy(n)
  return out.copy(open).addScaledVector(is, -HAND)
}

/** Places in a pool, used in turn. The oldest goes first, and starts to fade a little before its turn comes. */
export class Ring {
  head = 0
  constructor(readonly from: number, readonly size: number) {}
  take(): number { const at = this.from + this.head; this.head = (this.head + 1) % this.size; return at }
  /** How many turns are left before this one is wanted for something else */
  left(at: number): number { return (at - this.from - this.head + this.size) % this.size }
  has(at: number) { return at >= this.from && at < this.from + this.size }
}

/** How far a run has got down a wall after this long: quickly to begin with, in stops and starts, and never quite all the way */
export function runOf(age: number, far: number, /** So that no two stop in the same place */ which: number): number {
  const t = 1 - Math.exp(-age / (1.6 + (which * 0.37 % 1) * 3.4)), stuck = 0.035 * Math.sin(age * 2.1 + which * 1.7) * Math.exp(-age * 0.22)
  return far * Math.min(1, Math.max(0.04, t + stuck * t))
}

/** What somebody leaves behind them on the floor when they have been through it. They have no feet, so it is one long smear. */
export class Trail {
  /** 0 to 1: how much of it is still on them */
  wet = 0
  private last = new Vector3(); private going = false; private left = false
  /** Goes to `at`. Says when there is something to put down, from where to where, how strong, and which foot, if there are any. */
  step(at: Vector3, /** How deep the wettest thing under them is, 0 to 1 */ under: number, down: boolean, stride: number, lay: (from: Vector3, to: Vector3, strength: number, left: boolean) => void) {
    if (!down) { this.going = false; return }
    if (under > 0) this.wet = Math.max(this.wet, under)
    if (!this.going) { this.last.copy(at); this.going = true; return }
    const far = this.last.distanceTo(at)
    // They have been put somewhere, not gone there
    if (far > 3) { this.last.copy(at); return }
    if (far < stride) return
    // Nobody can see it inside the pool it came out of
    if (this.wet > 0.04 && under < 0.2) { lay(this.last, at, this.wet, this.left); this.left = !this.left }
    this.wet *= Math.exp(-far / 2.6); if (this.wet < 0.04) this.wet = 0
    this.last.copy(at)
  }
}

/** One hand, and what is on it */
export class Palm {
  wet = 0
  private last = new Vector3(1e6, 0, 0); private on = false
  /** `touching` is the surface under it, if there is one. Says when it has left a print, or is being dragged along something. */
  step(at: Vector3, touching: Vector3 | null, under: number, print: (strength: number) => void, drag: (from: Vector3, strength: number) => void) {
    if (under > 0) this.wet = Math.max(this.wet, under)
    if (!touching) { this.on = false; return }
    const far = this.last.distanceTo(at)
    if (this.wet < 0.06 || under > 0.3) { this.on = true; this.last.copy(at); return }
    if (!this.on) { this.on = true; if (far > 0.12) { print(this.wet); this.wet *= 0.74; this.last.copy(at) } } else if (far > 0.09) { if (far < 0.8) drag(this.last, this.wet); this.wet *= 0.86; this.last.copy(at) }
  }
}

/** Something on somebody's hands or face. It goes on all at once and it takes the best part of a minute to go. */
export class Stain {
  much = 0; age = 0
  add(amount: number) { this.age *= Math.max(0, 1 - amount * 1.6); this.much = Math.min(1, this.much + amount) }
  step(dt: number) { if (!this.much) return; this.age += dt; if (this.age > 28) this.much = Math.max(0, this.much - dt / 45) }
  /** 0 is running down their wrists, 1 has gone hard */
  get dry() { return Math.min(1, Math.max(0, (this.age - 5) / 26)) }
}

const pull = new Vector3(), was = new Vector3()
/** A length of something that used to hold somebody together. Sticks where it hits, and hangs from there until it lets go. */
export class Strand {
  at: Vector3[]; before: Vector3[]; stuck: boolean[]; alive = false; asleep = false; age = 0; link = 0.05; r = 0.01; shade = 0; lets = 8; private calm = 0
  constructor(readonly many = 7) { this.at = Array.from({ length: many }, () => new Vector3()); this.before = this.at.map(() => new Vector3()); this.stuck = this.at.map(() => false) }
  fling(from: Vector3, speed: Vector3, long: number, r: number, random: () => number = Math.random) {
    this.alive = true; this.asleep = false; this.age = 0; this.calm = 0; this.link = long / (this.many - 1); this.r = r; this.shade = random(); this.lets = 5 + random() * 40
    this.at.forEach((p, i) => { p.copy(from); p.x += (random() - 0.5) * this.link; p.y += (random() - 0.5) * this.link; p.z += (random() - 0.5) * this.link; const k = (0.6 + 0.55 * i / this.many) / 60; this.before[i].copy(p).addScaledVector(speed, -k); this.stuck[i] = false })
  }
  /** `ground` is what is under a place, and `wall` puts it on whatever it has just gone into. One `dt` is a sixtieth or less. */
  step(dt: number, ground: (at: Vector3) => number, wall: (at: Vector3, sticks: boolean) => boolean) {
    if (!this.alive || this.asleep) return
    this.age += dt
    const drag = Math.exp(-0.9 * dt); let moved = 0
    for (let i = 0; i < this.many; i++) {
      const p = this.at[i], q = this.before[i]
      if (this.stuck[i]) {
        // Slides, the way anything wet does, and in the end it comes away
        if (this.age > this.lets) this.stuck[i] = false
        else { const down = 0.02 * dt * Math.max(0, 1 - this.age / 12); p.y -= down; q.copy(p); moved += down; continue }
      }
      pull.copy(p).sub(q); const fast = pull.length(), most = 14 * dt; if (fast > most) pull.multiplyScalar(most / fast)
      was.copy(p); p.addScaledVector(pull, drag); p.y -= 9.81 * dt * dt; q.copy(was)
      const floor = ground(was) + this.r
      if (p.y < floor) { p.y = floor; q.x += (p.x - q.x) * 0.7; q.z += (p.z - q.z) * 0.7; q.y = p.y }
      else if (this.age < 4) { const sticks = i === 0 || i === this.many - 1 || !this.stuck.includes(true); if (wall(p, sticks)) { q.copy(p); this.stuck[i] = sticks } }
      moved += p.distanceTo(was)
    }
    // It has some give in it, and more the longer it has been hanging there
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < this.many; i++) {
      const a = this.at[i - 1], b = this.at[i], far = pull.copy(b).sub(a).length(), most = this.link * (this.stuck.includes(true) ? 1.25 : 1)
      if (far <= most || far < 1e-6) continue
      const k = (far - most) / far, pa = this.stuck[i - 1] ? 0 : this.stuck[i] ? 1 : 0.5
      a.addScaledVector(pull, k * pa); b.addScaledVector(pull, -k * (this.stuck[i] ? 0 : 1 - pa))
    }
    this.calm = moved / this.many < 0.05 * dt ? this.calm + dt : 0
    if (this.calm > 0.7 && (!this.stuck.includes(true) || this.age > 12 && this.lets > 60)) this.asleep = true
  }
}

/** A fly. It has found something. `t` is the time, and it is never in the same place twice. */
export function flyAt(t: number, which: number, /** 0 is settled on it, 1 is up and about */ up: number, out: Vector3): Vector3 {
  const a = which * 2.399, w = 1.7 + (which * 0.618 % 1) * 2.1, wide = 0.1 + (which * 0.31 % 1) * 0.3
  out.set(Math.sin(t * w + a) + 0.5 * Math.sin(t * w * 2.7 + a * 3), 0.9 + 0.7 * Math.sin(t * w * 0.8 + a * 2) + 0.35 * Math.sin(t * w * 3.1 + a), Math.cos(t * w * 1.13 + a * 1.3) + 0.5 * Math.cos(t * w * 2.3 + a)).multiplyScalar(wide * up)
  out.x += Math.cos(a) * wide * 0.7; out.z += Math.sin(a) * wide * 0.7
  return out
}
