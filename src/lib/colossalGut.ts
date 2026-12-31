import { Vector3 } from 'three'
import { BODY_RADIUS, STEP_HEIGHT, stopInto } from './solids'
import type { Triple } from './colossalBricks'

/**
 * INSIDE SOMEBODY. All of it is blue, for the same reason everything else that comes out of people in Colossal is.
 *
 * There are two places in there, and no way from one to the other. A mouth, a throat and a stomach, which is a bag with one hole in it,
 * and that is at the top. And a chest, which nobody gets into without a knife, with everything in it that a giant would rather keep.
 * Each is a line down the middle and how wide it is on the way along. Hands, feet and the picture of it all ask that same line.
 * In the metres of whoever is in there.
 */
type Bend = readonly [x: number, y: number, z: number, wide: number]
/** One place down the middle: where, how wide, which way on, and how far along that is, in metres */
export interface Ring { at: Vector3; r: number; along: number; way: Vector3 }
/** Something round in the way: an organ */
export interface Lump { at: Vector3; r: number }
const EACH = 9, u = new Vector3(), w = new Vector3(), n = new Vector3()
export class Passage {
  readonly rings: readonly Ring[]; private readonly near = { i: 0, t: 0 }
  constructor(readonly bends: readonly Bend[], readonly home: Vector3, readonly lumps: readonly Lump[] = []) {
    const out: Ring[] = [], m = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); let along = 0
    for (let i = 0; i < bends.length - 1; i++) { const a = bends[Math.max(0, i - 1)], b = bends[i], c = bends[i + 1], d = bends[Math.min(bends.length - 1, i + 2)]; for (let k = 0; k < EACH + (i === bends.length - 2 ? 1 : 0); k++) { const t = k / EACH, at = new Vector3(m(a[0], b[0], c[0], d[0], t), m(a[1], b[1], c[1], d[1], t), m(a[2], b[2], c[2], d[2], t)).add(home); along += out.length ? out[out.length - 1].at.distanceTo(at) : 0; out.push({ at, r: m(a[3], b[3], c[3], d[3], t), along, way: new Vector3() }) } }
    out.forEach((ring, i) => ring.way.copy(out[Math.min(out.length - 1, i + 1)].at).sub(out[Math.max(0, i - 1)].at).normalize()); this.rings = out
  }
  get end() { return this.rings[this.rings.length - 1] }
  /** How far outside the bag a place is. Less than nothing is inside it, which is where everybody has to be: past either end of the line is outside as well. */
  skin(p: Vector3, first = 0, last = this.rings.length - 1): number {
    const { rings, near } = this; let best = Infinity; for (let i = Math.max(0, first); i < Math.min(last, rings.length - 1); i++) {
      const a = rings[i], b = rings[i + 1], dx = b.at.x - a.at.x, dy = b.at.y - a.at.y, dz = b.at.z - a.at.z, px = p.x - a.at.x, py = p.y - a.at.y, pz = p.z - a.at.z
      // Not even close, and not worth a square root
      const far = best + Math.max(a.r, b.r) + 1.6; if (px * px + py * py + pz * pz > far * far) continue
      const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))), d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (a.r + (b.r - a.r) * t); if (d < best) { best = d; near.i = i; near.t = t }
    } return best
  }
  /** The same, with anything that is hanging about in the middle of it */
  wall(p: Vector3): number { let d = this.skin(p); for (const l of this.lumps) d = Math.max(d, l.r - Math.hypot(p.x - l.at.x, p.y - l.at.y, p.z - l.at.z)); return d }
  /** How far along somebody has got, in metres */
  progress(p: Vector3): number { this.skin(p); const { i, t } = this.near, a = this.rings[i], b = this.rings[i + 1]; return a.along + (b.along - a.along) * t }
  /** The middle of it, that far along. Says how wide it is there. */
  middle(along: number, out: Vector3): number { const { rings } = this, i = Math.max(1, rings.findIndex(r => r.along >= along)), b = rings[along >= this.end.along ? rings.length - 1 : i], a = rings[along >= this.end.along ? rings.length - 2 : i - 1], t = Math.min(1, Math.max(0, (along - a.along) / Math.max(1e-6, b.along - a.along))); out.copy(a.at).lerp(b.at, t); return a.r + (b.r - a.r) * t }
  /** Away from the wall, back towards the middle */
  inward(p: Vector3, out: Vector3, first?: number, last?: number): Vector3 { const h = 0.02, at = u.copy(p), ask = (q: Vector3) => first === undefined ? this.wall(q) : this.skin(q, first, last), d = ask(at); out.x = d - ask(at.set(p.x + h, p.y, p.z)); out.y = d - ask(at.set(p.x, p.y + h, p.z)); out.z = d - ask(at.set(p.x, p.y, p.z + h)); return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize() }
  contact(p: Vector3, hand = 0.12): Vector3 | null { return this.wall(p) > -hand ? this.inward(p, new Vector3()) : null }
  /** What there is under some feet. Too steep is not a floor. */
  floor(p: Vector3, step = STEP_HEIGHT): number {
    const at = n.set(p.x, p.y + step, p.z); let d = this.wall(at); for (let i = 0; i < 6 && d > -0.02; i++) { at.y -= step / 6; d = this.wall(at) } if (d > -0.004) { return p.y + step * 0.2 }
    for (let i = 0; i < 60 && at.y > 0; i++) { d = this.wall(at); if (d > -0.004) break; at.y -= Math.max(0.004, -d) } const y = at.y; return this.inward(at, w).y > 0.42 ? y : -Infinity
  }
  collide(position: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
    const at = new Vector3(), way = new Vector3(); for (let pass = 0; pass < 3; pass++) for (const share of [0, 0.5, 1]) {
      at.set(position.x, position.y + radius + Math.max(0, height - radius * 2) * share, position.z); const deep = this.wall(at) + radius; if (deep <= 0) continue; this.inward(at, way)
      // Feet are looked after by the floor. Everything else gets pushed back where it came from.
      if (way.y > 0.42) continue; position.addScaledVector(way, Math.min(deep, 0.6)); stopInto(velocity, way)
    }
    return this.floor(position)
  }
  /** Where a straight line from the middle of it comes out */
  poke(from: Triple, way: Triple): { at: Vector3; way: Vector3 } { const at = new Vector3(...from).add(this.home), d = new Vector3(...way).normalize(); for (let i = 0; i < 80; i++) { const gone = -this.skin(at); if (gone < 0.01) break; at.addScaledVector(d, gone) } return { at, way: this.inward(at, new Vector3()) } }
  /** What the inside of it looks like, going by the same line as everything else: rings of points, each pushed out from the middle until it gets to the wall */
  lining(round = 44): { at: Float32Array; way: Float32Array; along: Float32Array; turn: Float32Array; faces: Uint32Array } {
    const { rings } = this, many = rings.length, at = new Float32Array((many * (round + 1) + 2) * 3), way = new Float32Array(at.length), along = new Float32Array(at.length / 3), turn = new Float32Array(at.length / 3), faces: number[] = [], side = new Vector3(1, 0, 0), over = new Vector3(), d = new Vector3(), spot = new Vector3(), inn = new Vector3(), REACH = 26
    rings.forEach((ring, i) => {
      // The same way up as the last one, near enough, so there is no twist in it
      side.addScaledVector(ring.way, -side.dot(ring.way)).normalize(); over.crossVectors(ring.way, side)
      for (let k = 0; k <= round; k++) { const a = k / round * Math.PI * 2, n = i * (round + 1) + k; d.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a)); spot.copy(ring.at).addScaledVector(d, ring.r * 0.9); for (let step = 0; step < 6; step++) { const gone = -this.skin(spot, i - REACH, i + REACH); spot.addScaledVector(d, gone); if (Math.abs(gone) < 0.004) break } this.inward(spot, inn, i - REACH, i + REACH); spot.toArray(at, n * 3); inn.toArray(way, n * 3); along[n] = ring.along; turn[n] = k / round; if (i && k) { const a0 = n - 1, b0 = a0 - round - 1; faces.push(b0, a0, n, b0, n, b0 + 1) } }
    })
    // And something over both ends. Neither of them goes anywhere.
    for (const [e, ring] of [rings[0], rings[many - 1]].entries()) { const n = many * (round + 1) + e, row = e ? (many - 1) * (round + 1) : 0; spot.copy(ring.at).addScaledVector(ring.way, (e ? 1 : -1) * ring.r * 0.8).toArray(at, n * 3); inn.copy(ring.way).multiplyScalar(e ? -1 : 1).toArray(way, n * 3); along[n] = ring.along; for (let k = 0; k < round; k++) faces.push(row + k, row + k + 1, n) }
    return { at, way, along, turn, faces: new Uint32Array(faces) }
  }
}

// ---- The stomach -------------------------------------------------------------------------------
export const GUT = new Vector3(0, 0, 320)
/** Teeth, tongue, throat, and then a bag, which ends. It used to go on from there. It was not popular. */
export const stomach = new Passage([
  [0.5, 38.5, 4.6, 1.5], [0.2, 38.3, 2.1, 1.85], [0, 36.4, 0, 1.45], [0.5, 32, 0.5, 1.32], [-0.7, 28, 1.1, 1.24], [0.1, 24.4, 0.1, 1.45], [0.3, 21.4, -0.7, 3.1], [0.5, 18, -1.6, 5.4], [0.2, 14.2, -1.8, 6.5], [-1.6, 10.8, 0.4, 5.9], [-5.6, 9.1, 3.6, 4.3], [-9.2, 9.9, 5.6, 3], [-11.4, 10.7, 6.4, 2.1], [-12.6, 11, 6.8, 1],
], GUT)
const ring = (bend: number) => stomach.rings[bend * EACH]
/** Behind the teeth, on the back of a tongue, which is where everybody starts, and which way they are looking when they do */
export const MOUTH = ring(1).at.clone().setY(ring(1).at.y - 0.9), FACING = 0
/** On the way down nobody is driving. How far along it starts and stops, how fast it gets, and how quickly it gets there. */
export const SLIDE = { from: ring(1).along, to: ring(6).along + 0.8, waits: 1.1, pulls: 8, most: 12 } as const
/** One step of that. True when they have come out of the bottom of the throat. */
export function slide(s: { along: number; fast: number; wait: number }, dt: number): boolean { if ((s.wait -= dt) > 0) return false; s.fast = Math.min(SLIDE.most, s.fast + SLIDE.pulls * dt); s.along += s.fast * dt; return s.along >= SLIDE.to }
/** Sore places on the wall of the stomach. All three, inside of `within` seconds, and up everything comes. */
export const SORE = { reach: 0.55, smack: 1.1, within: 24 } as const
export const SORES = [stomach.poke([-1.4, 6.6, 0.2], [0.9, 0.05, 0.75]), stomach.poke([-1.6, 6.9, 0.2], [-0.6, 0.05, -1]), stomach.poke([-5.4, 6.5, 3.4], [-0.3, 0.05, 1])] as const
/** How high it has come up. It is not water. */
export const TIDE = { low: 5.35, high: 10.4, takes: 115, /** Seconds up to the waist in it before there is nothing left */ eats: 11, heals: 34 } as const
/** Seconds anybody gets in there, however dry they keep */
export const STAY = 95
export const tide = (seconds: number) => TIDE.low + (TIDE.high - TIDE.low) * Math.min(1, Math.max(0, seconds) / TIDE.takes) ** 0.85 + Math.sin(seconds * 0.7) * 0.07
export const inAcid = (feet: Vector3, seconds: number) => Math.max(0, tide(seconds) - (feet.y - GUT.y))
/** Somebody got here first. Round the corner at the far end, sat down, as dry as it gets. He has nearly finished it. */
export const SMOKER = (() => { const at = ring(12).at.clone(), low = stomach.floor(at.setY(at.y - 1)); return { at: new Vector3(at.x, low, at.z), yaw: Math.atan2(GUT.x - 1.6 - at.x, GUT.z + 0.4 - at.z) } })()

// ---- The chest ---------------------------------------------------------------------------------
export const CHEST = new Vector3(0, 0, 420)
export const ORGANS = ['heart', 'left-lung', 'right-lung', 'liver', 'kidney'] as const
export type Organ = typeof ORGANS[number]
/** Where each is, how big, what a knife in it takes off whoever it belongs to, how many of those it can stand, and what it is worth when it goes */
export const ORGAN: Record<Organ, { at: Vector3; r: number; takes: number; stands: number; bursts: number }> = {
  heart: { at: new Vector3(0, 3.5, -3.2).add(CHEST), r: 1.75, takes: 3, stands: 14, bursts: 30 },
  'left-lung': { at: new Vector3(-4.3, 4.7, -1.4).add(CHEST), r: 1.95, takes: 2, stands: 10, bursts: 14 }, 'right-lung': { at: new Vector3(4.3, 4.7, -1.4).add(CHEST), r: 1.95, takes: 2, stands: 10, bursts: 14 },
  liver: { at: new Vector3(-3.1, 1.35, 2.2).add(CHEST), r: 1.15, takes: 2, stands: 9, bursts: 10 }, kidney: { at: new Vector3(3, 1.2, 1.7).add(CHEST), r: 0.72, takes: 2, stands: 7, bursts: 8 },
}
/** A cut, a short crawl through somebody, and then a room with ribs */
export const chest = new Passage([[0, 3.5, 9.6, 1.05], [0, 3.3, 7.4, 1.15], [0, 4.4, 4, 3.9], [0, 6.5, -0.8, 6.5], [0, 6.7, -5, 5.2], [0, 7.4, -8.6, 2.2]], CHEST, ORGANS.map(o => ORGAN[o]))
/** Where the cut is, from the inside, and where somebody who has come through it stands up */
export const CUT = chest.rings[0].at.clone(), INSIDE = chest.rings[EACH].at.clone().setY(chest.rings[EACH].at.y - 0.9)

/** Whichever of them this player is in */
/** Anywhere somebody can be instead of the room: what hands, feet and the rest of them come up against */
export interface Inside { contact(p: Vector3): Vector3 | null; floor(p: Vector3): number; collide(position: Vector3, velocity: Vector3, height: number, radius?: number, previous?: Vector3): number }
export const gut = { /** Seconds since anybody in here was swallowed: what the tide goes by */ clock: 0, now: stomach as Inside }
/** Behind the teeth: where somebody stands to get hold of them, which way they are looking, and where there is anything to hold. Seconds before it swallows, seconds of pulling to get it open, and how quickly it shuts. */
export const TEETH = { at: new Vector3(0.5, 38.5, 4.35).add(GUT), yaw: Math.PI, z: GUT.z + 5.08, y: 38.5, /** How far from the middle each row is, shut, and how much further it goes */ row: 0.3, opens: 0.46, reach: 0.42, waits: 5.5, takes: 2.6, shuts: 0.55 } as const
/** Somebody swallowed a bootlace once. It goes all the way up. How far along each way of climbing gets in a second, and how near somebody has to be to have hold of it. */
export const LACE = { x: GUT.x + 0.2, z: GUT.z - 1.8, low: 7.2, high: 24.5, near: 1.15, climbs: 2.6, drives: 6.4, slips: 1.6 } as const
/** One step back up. True once they are behind the teeth again; `null` once there is nothing left under them. */
export function climb(way: { along: number; fast: number; wait: number; up?: boolean; car?: number }, go: number, dt: number): boolean | null {
  const most = way.car === undefined ? LACE.climbs : LACE.drives; way.fast += ((go > 0 ? go * most : way.car === undefined ? go * most : -LACE.slips) - way.fast) * Math.min(1, dt * (way.car === undefined ? 12 : 3)); way.along -= way.fast * dt
  if (way.along >= SLIDE.to + 9) { way.along = SLIDE.to + 9; if (go <= 0) return null } if (way.along > SLIDE.from) return false; way.along = SLIDE.from; way.fast = 0; way.up = false; way.wait = TEETH.waits; return true
}
/** Where something that has been swallowed has drifted to. The same for everybody, going by which one it is and how long it has all been in there. */
export function afloat(n: number, seconds: number, out: Vector3): Vector3 { const a = n * 2.399 + Math.sin(seconds * 0.05 + n) * 0.5, r = 1.1 + (n * 0.618 % 1) * 2.3; return out.set(GUT.x - 1.4 + Math.cos(a) * r, GUT.y + tide(seconds) + Math.sin(seconds * 0.9 + n * 1.7) * 0.06, GUT.z - 0.4 + Math.sin(a) * r) }
/** How much of somebody that deep in it is being held up by it, in metres a second each second. It is thick. About the armpits is where they stop. */
export const FLOATS = { at: 1.15, most: 19, drag: 2.2 } as const
export const lifted = (deep: number) => Math.min(FLOATS.most, Math.max(0, deep) / FLOATS.at * 9.81)
/** Whoever has them has moved, and so has everything in here. Which way it is all leaning by now, and how fast. */
export class Slosh {
  readonly lean = new Vector3(); private readonly going = new Vector3(); private readonly was = new Vector3(); private readonly speed = new Vector3(); private fresh = true
  step(at: Vector3, dt: number) { if (dt <= 0) return; if (this.fresh) { this.was.copy(at); this.fresh = false } u.copy(at).sub(this.was).divideScalar(dt).clampLength(0, 4); this.was.copy(at); w.copy(u).sub(this.speed).multiplyScalar(-0.9); this.speed.lerp(u, Math.min(1, dt * 8)); this.going.addScaledVector(w, dt * 3).addScaledVector(this.lean, -14 * dt).multiplyScalar(Math.exp(-1.6 * dt)); this.lean.addScaledVector(this.going, dt).clampLength(0, 0.34) }
  forget() { this.fresh = true; this.lean.set(0, 0, 0); this.going.set(0, 0, 0); this.speed.set(0, 0, 0) }
}
