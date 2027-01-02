import { MathUtils, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { cloudGoing } from './cloudPlay'
import { ridden, SEA } from './clouds'

/**
 * THE BIG WIND. About every five minutes, right through the middle of everything, with most of a street in it. It is where it is by the clock, same as the dragon:
 * one number and when it started, and every game has the same house in the same place. Anybody it gets hold of goes up it, and then a long way off.
 * Three of the houses still have their floors in. Anybody going past the front door of one is in it, and it is perfectly calm in there. Seconds and metres.
 */
export const TWIST = { soonest: 4.5 * 60_000, latest: 5.5 * 60_000, /** The first one does not make anybody wait */ first: 2.5 * 60_000, lasts: 96, /** From this far it pulls, and from this far it has got them */ pulls: 40, has: 11.5, /** Metres a second up, and how long round and round */ lifts: 5.2, holds: 9, /** How hard it lets go: along, and up */ throws: [17, 15], top: 74, grace: 7 } as const
const FAR = 138, s01 = MathUtils.smoothstep
/** Where the foot of it is. In from one side and out at the other, past the edge of the first cloud, and never in a straight line. */
export function footAt(seed: number, t: number, out: Vector3) {
  const r = dice(seed * 3 + 5); r(); const a = r() * 6.283, side = (r() < 0.5 ? -1 : 1) * (15 + r() * 9), k = MathUtils.clamp(t / TWIST.lasts, 0, 1), along = (k * 2 - 1) * FAR, off = side * (1 - Math.abs(k * 2 - 1)) + Math.sin(k * 15 + r() * 6) * 7
  return out.set(Math.sin(a) * along + Math.cos(a) * off, SEA, Math.cos(a) * along - Math.sin(a) * off)
}
/** It is not straight up either: how far over it is, that high */
export const leanAt = (y: number, t: number, out: Vector3) => { const k = (y - SEA) / (TWIST.top - SEA); return out.set(Math.sin(t * 0.43 + k * 3.1) * 9 * k * k, 0, Math.cos(t * 0.37 + k * 2.3) * 8 * k * k) }
/** How big round it is, that high */
export const girthAt = (y: number) => { const k = MathUtils.clamp((y - SEA) / (TWIST.top - SEA), 0, 1); return 3.2 + 6 * k + 15 * k ** 3 }
/** How much of it there is: it comes up out of nothing and goes back to it */
export const forceAt = (t: number) => s01(t, 0, 7) * (1 - s01(t, TWIST.lasts - 7, TWIST.lasts))

// ---- Houses ---------------------------------------------------------------------------------------------------------------
/** From the middle of the floor of one: half as wide, half as deep, and up to the ceiling. The front door is in the +z end, and there is no door in it. */
export const HOUSE = { hx: 2.5, hz: 3, tall: 2.7, door: 0.85, turns: 0.34 } as const
export const HOUSES = [{ r: 14.5, y: 1.5, from: 0 }, { r: 15.5, y: 14, from: 2.2 }, { r: 17, y: 27, from: 4.3 }] as const
/** Crates, from the middle of the floor: three to a house */
export const CRATES = [[-1.75, -2.25, 0.3], [1.7, -1.5, -0.4], [-1.6, 0.9, 1.1]] as const
export const ALL_CRATES = (1 << (HOUSES.length * CRATES.length)) - 1
export const crateWorth = (seed: number, i: number) => { const r = dice(seed * 11 + i * 29 + 2); r(); return 25 + Math.floor(r() * 10) * 5 }
export interface Spot { readonly at: Vector3; yaw: number }
const w = new Vector3(), lean = new Vector3()
export function houseAt(seed: number, t: number, i: number, out: Spot): Spot {
  const h = HOUSES[i], a = h.from + t * HOUSE.turns, y = h.y + Math.sin(t * 0.5 + i * 2) * 0.9; footAt(seed, t, out.at).setY(y).add(leanAt(y, t, lean)); out.at.x += Math.sin(a) * h.r; out.at.z += Math.cos(a) * h.r
  // Round it goes with its back to where it is going, so that the front door comes to whoever is catching it up
  out.yaw = a - Math.PI / 2; return out
}
const inHouse = (s: Spot, at: Vector3, out: Vector3) => { const x = at.x - s.at.x, z = at.z - s.at.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return out.set(x * c - z * n, at.y - s.at.y, x * n + z * c) }
export const fromHouse = (s: Spot, x: number, y: number, z: number, out: Vector3) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return out.set(s.at.x + x * c + z * n, s.at.y + y, s.at.z - x * n + z * c) }

export type TwistNews = 'comes' | 'over'
export class Twister {
  /** Milliseconds on this computer's clock. Nothing, when there is not one. */
  start: number | null = null; seed = 1; next: number
  /** A bit for each of the crates somebody has had */
  got = 0
  readonly foot = new Vector3(); readonly houses: readonly Spot[] = HOUSES.map(() => ({ at: new Vector3(), yaw: 0 })); private readonly were: readonly Spot[] = HOUSES.map(() => ({ at: new Vector3(), yaw: 0 }))
  /** Which house this player is stood in, or none, and which one they have just walked out of */
  inside = -1; private left = -1
  private held = 0; private free = 0; private placed = false; private heard = false
  constructor(now = typeof performance === 'undefined' ? 0 : performance.now(), private readonly random: () => number = Math.random) { this.next = now + TWIST.first }
  gap() { return TWIST.soonest + this.random() * (TWIST.latest - TWIST.soonest) }
  get on() { return this.start !== null }
  age(now: number) { return this.start === null ? 0 : (now - this.start) / 1000 }
  begin(now: number, seed: number, age = 0, got = 0) { this.start = now - age * 1000; this.seed = seed; this.got = got; this.next = now - age * 1000 + this.gap(); this.letGo(); this.placed = false; this.heard = false; this.place(now) }
  letGo() { this.inside = this.left = -1; this.held = 0; this.free = 0; cloudGoing.swept = false }
  /** Once a frame, before anything asks */
  place(now: number) {
    if (this.start === null) return; const t = this.age(now); footAt(this.seed, t, this.foot)
    this.houses.forEach((h, i) => { const was = this.were[i]; if (this.placed) { was.at.copy(h.at); was.yaw = h.yaw } houseAt(this.seed, t, i, h); if (!this.placed) { was.at.copy(h.at); was.yaw = h.yaw } }); this.placed = true
  }
  step(now: number): TwistNews | null {
    if (this.start === null) return null; if (this.age(now) >= TWIST.lasts) { this.start = null; this.letGo(); return 'over' }
    if (this.heard) return null; this.heard = true; return 'comes'
  }
  take(i: number) { if (!this.on || this.got & 1 << i) return 0; this.got |= 1 << i; return crateWorth(this.seed, i) }
  /** Somebody stood in one of them goes where it goes, and not through the walls of it. `out` is how far that is. */
  carry(feet: Vector3, out: Vector3) {
    if (!this.on || this.inside < 0) return false; const was = this.were[this.inside], is = this.houses[this.inside], l = inHouse(was, feet, w), { hx, hz, tall, door } = HOUSE, edge = 0.34
    const gap = Math.abs(l.x) < door && l.z > hz - edge - 0.2; if (l.z > hz + 0.75 || l.y < -1.2) { this.left = this.inside; this.inside = -1; this.held = TWIST.holds - 3.2; return false }
    if (!gap || l.z < hz - edge) l.x = MathUtils.clamp(l.x, -hx + edge, hx - edge); else l.x = MathUtils.clamp(l.x, -door + 0.2, door - 0.2); l.z = Math.max(l.z, -hz + edge); if (!gap) l.z = Math.min(l.z, hz - edge); l.y = Math.min(l.y, tall - 1.5)
    fromHouse(is, l.x, l.y, l.z, out).sub(feet); return out.lengthSq() < 16
  }
  /** The floor of whichever of them that is over */
  floor(at: Vector3, feet: number) { if (!this.on) return -Infinity; for (const h of this.houses) { const l = inHouse(h, w.copy(at), w); if (Math.abs(l.x) < HOUSE.hx && Math.abs(l.z) < HOUSE.hz + 0.5 && feet > h.at.y - 0.8 && feet < h.at.y + HOUSE.tall + 1) return h.at.y } return -Infinity }
  /**
   * What it does to somebody, this frame: changes where they are going. 'pulls' is only a strong wind, 'has' is that it has got them and nothing they do makes any
   * difference, 'house' is that they have just gone in at a front door, and 'throws' is that it has finished with them.
   */
  blow(dt: number, feet: Vector3, going: Vector3, now: number, into: Vector3): 'pulls' | 'has' | 'house' | 'throws' | null {
    if (!this.on) { cloudGoing.swept = false; return null } this.free = Math.max(0, this.free - dt); if (this.inside >= 0) { cloudGoing.swept = false; return null }
    const t = this.age(now), force = forceAt(t), mid = leanAt(feet.y, t, lean).add(this.foot), dx = feet.x - mid.x, dz = feet.z - mid.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d
    if (this.free || force < 0.5 || d > TWIST.pulls || feet.y > TWIST.top) { cloudGoing.swept = false; return null }
    if (!cloudGoing.swept && d > TWIST.has) { const k = (1 - (d - TWIST.has) / (TWIST.pulls - TWIST.has)) ** 1.5 * force, pull = 27 * k; going.x += (-nx * pull + nz * pull * 0.45) * dt; going.z += (-nz * pull - nx * pull * 0.45) * dt; if (k > 0.6) going.y += 8 * (k - 0.6) * dt; return k > 0.03 ? 'pulls' : null }
    if (!cloudGoing.swept) { cloudGoing.swept = true; if (this.left < 0) this.held = 0 } this.held += dt
    // ---- Past a front door, and in
    for (const [i, h] of this.houses.entries()) { if (i === this.left) continue; const l = inHouse(h, w.copy(feet), w); if (Math.abs(l.x) < 2.6 && l.z > -1 && l.z < HOUSE.hz + 3.4 && l.y > -2.6 && l.y < 3.6) { this.inside = i; cloudGoing.swept = false; fromHouse(h, 0, 0.05, HOUSE.hz - 1.1, into); going.set(0, 0, 0); return 'house' } }
    // ---- Round and round, and up. A good deal quicker than the furniture is going.
    // Anybody who has not been in one yet is brought past the nearest front door at the right height for it
    let door: number | null = null; if (this.left < 0) for (const [i, h] of this.houses.entries()) if (door === null || Math.abs(h.at.y - feet.y) < Math.abs(this.houses[door].at.y - feet.y)) door = i
    const want = door === null ? 12 + Math.min(4, this.held * 0.5) : HOUSES[door].r, up = door === null ? TWIST.lifts + Math.sin(t * 2.3) * 1.6 : MathUtils.clamp((this.houses[door].at.y + 0.5 - feet.y) * 1.4, -TWIST.lifts, TWIST.lifts), round = 1.35, k = 1 - Math.exp(-5 * dt), out = (want - d) * 2.2, vx = nz * round * want + nx * out, vz = -nx * round * want + nz * out
    // Not before it is pointing at somewhere with something to land on
    const home = Math.hypot(feet.x, feet.z) || 1, fx = nz, fz = -nx, aimed = -(fx * feet.x + fz * feet.z) / home
    if (this.held > TWIST.holds && (aimed > 0.72 || this.held > TWIST.holds + 5) || feet.y > TWIST.top - 12) { const hard = TWIST.throws[0] * MathUtils.clamp(home / 45, 0.55, 1.35); going.set(MathUtils.lerp(fx, -feet.x / home, 0.55) * hard, TWIST.throws[1], MathUtils.lerp(fz, -feet.z / home, 0.55) * hard); this.free = TWIST.grace; this.left = -1; this.held = 0; cloudGoing.swept = false; return 'throws' }
    going.x += (vx - going.x) * k; going.z += (vz - going.z) * k; going.y += (up - going.y) * k; return 'has'
  }
}
export const twister = new Twister()
export const mountTwister = () => { ridden.house = (at, feet) => twister.floor(at, feet); return () => { ridden.house = null; twister.start = null; twister.letGo(); twister.next = performance.now() + TWIST.first } }
