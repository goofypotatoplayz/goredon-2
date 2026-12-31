import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { box, drum, solidProps, type Block, type Lamp, type Plane, type Prop, type PropKind, type Sheet, type Skin, type Spot } from './blocks'
import { gapsIn, RESORT, roomAt, ROOMS, type RoomId } from './parkPlan'
import { BIT, slide, within, type Dug, type Slide } from './parkTools'
import { LEAF } from './parkShell'
import { WINGS } from './parkWings'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, solidGrid, stopInto, type Solid } from './solids'

/**
 * THE ABANDONED WATERPARK. All of it under one roof: a hall a hundred metres long, with a slide tower four storeys high rusting
 * in the middle of a river that still goes round it. A wave pool under what is left of a glass dome at one end; changing rooms,
 * and the way in, at the other; and down the east side a lagoon, with a gallery over it for whoever was holding the towels.
 * It shut one August and nobody ever pulled the plug out. It is on the same map as the rest of BTM, further out again.
 * This was all there was of it to begin with. What was built on round the outside is in src/lib/parkPlan.ts, and joined on here.
 * Everything is measured from the foot of the tower, +x east and +z south, and moved into place at the end. The ground is at
 * nothing, and the water is below it.
 */
export const PARK = { x: 0, z: -640, /** Inside its walls */ east: 62, west: -40, north: -30, south: 60, /** How far up the walls are brick */ wall: 4.3, /** The underside of the roof */ roof: 22, /** As high as anybody gets */ top: 21.7 }
/** The arcade is further out again: src/lib/arcade.ts */
export const inPark = (z: number) => z < -540 && z >= -745
type P = readonly [x: number, z: number]
const D = Math.PI / 180
/** Repeatable, so everybody runs round the same park */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
export { within, type Slide }
const blocks: Block[] = [], planes: Plane[] = [], props: Prop[] = [], solids: Solid[] = []
const unseen = (s: Solid) => { solids.push(s) }
const circle = (x: number, z: number, r: number, sides = 40): P[] => Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r] })
/** What is left of an outline between two lines across the map */
const slice = (line: readonly P[], from: number, to: number) => { const cut = (points: readonly P[], at: number, keep: number) => points.flatMap((a, i): P[] => { const b = points[(i + 1) % points.length], ia = (a[1] - at) * keep >= 0, ib = (b[1] - at) * keep >= 0, t = (at - a[1]) / (b[1] - a[1]); return [...(ia ? [a] : []), ...(ia !== ib ? [[a[0] + (b[0] - a[0]) * t, at] as P] : [])] }); return cut(cut(line, from, 1), to, -1) }

// ---- The lazy river ----------------------------------------------------------------------------
/** How far down the water is everywhere, how deep the river is, and how fast it still goes */
export const WATER = -0.32, RIVER = { deep: 1.75, flow: 1.7 } as const
const turnOf = (t: number) => { const a = 2 * Math.sin(3 * t + 0.6) + 1.1 * Math.sin(5 * t + 2.4); return [Math.sin(t) * (23.6 + a), Math.cos(t) * (18.2 + a * 0.8)] as const }
/** Down the middle of it, and how wide it is there. `t` goes round from south towards east. */
export function riverAt(t: number) { const [x, z] = turnOf(t), [bx, bz] = turnOf(t + 0.004), long = Math.hypot(bx - x, bz - z), ax = (bx - x) / long, az = (bz - z) / long; return { x, z, /** The way the water goes */ ax, az, /** Out, away from the tower */ ox: -az * -1, oz: ax * -1, half: 1.95 + 0.4 * Math.sin(2 * t + 1) } }
const REACHES = 88, course = Array.from({ length: REACHES }, (_, i) => riverAt(i / REACHES * Math.PI * 2))
export const BANKS: { outer: P[]; inner: P[] } = (() => { const out = course.map((c): P => { const s = Math.sign(c.x * c.ox + c.z * c.oz) || 1; return [c.x + c.ox * c.half * s, c.z + c.oz * c.half * s] }), into = course.map((c): P => { const s = Math.sign(c.x * c.ox + c.z * c.oz) || 1; return [c.x - c.ox * c.half * s, c.z - c.oz * c.half * s] }); return { outer: out, inner: into } })()

// ---- Pools -------------------------------------------------------------------------------------
/** What the slides come out into */
export const BASINS = [{ x: -10.6, z: 3.2, r: 4.3, deep: 2.7 }, { x: 10.6, z: -2.6, r: 4.3, deep: 2.7 }] as const
/** Two that used to be hot */
export const TUBS = [{ x: -32.4, z: 51.4, r: 2.4, deep: 1.05 }, { x: -26.6, z: 55, r: 1.9, deep: 1.05 }] as const
/** The lagoon, which is what the brochure called it */
export const LAGOON: { deep: number; line: P[] } = { deep: 1.55, line: Array.from({ length: 48 }, (_, i): P => { const a = i / 48 * Math.PI * 2; return [49.4 + Math.sin(a) * (5.9 + 0.7 * Math.sin(2 * a + 0.8) + 0.5 * Math.sin(3 * a + 2)), 1 + Math.cos(a) * (11.4 + 1.1 * Math.sin(3 * a + 0.4))] }) }
/** Up along the east wall, for watching from */
export const GALLERY = { x0: 57, x1: 62, z0: -20, z1: 42, y: 4.6, /** Its stairs, one at each end */ steps: 18, run: 0.4, from: 59.2 } as const
/** The hall round the wave pool, and the hole in its roof */
export const HALL = { x0: -21, x1: 21, z0: -59, z1: -26, high: 7.6, dome: { z: -42, r: 13, tall: 6.4, foot: 8.5, ribs: 20, rings: 5 } } as const
export const POOL: readonly P[] = [[-11, -31.4], [11, -31.4], [15.4, -37], [16.2, -55.6], [-16.2, -55.6], [-15.4, -37]]
/** Down in steps, from ankles at the near end to well over anybody's head at the far one */
export const SHELVES = ([[-31.4, 0.5], [-33.2, 0.78], [-34.8, 1.1], [-36.3, 1.5], [-37.8, 2], [-39.4, 2.6], [-41.4, 3.2], [-44, 3.8]] as const).map(([z, deep], i, all) => ({ from: z, to: all[i + 1]?.[0] ?? -55.6, deep }))
type Body = Pick<Dug, 'id' | 'holds' | 'floor' | 'level' | 'course'>
const BODIES: readonly Body[] = [
  { id: 'waves', holds: (x, z) => z < -31 && within(POOL, x, z), floor: (_x, z) => -(SHELVES.find(s => z > s.to)?.deep ?? 3.8) },
  { id: 'basin', holds: (x, z) => x > 42 && z < 15 && within(LAGOON.line, x, z), floor: () => -LAGOON.deep },
  ...[...BASINS, ...TUBS].map((b): Body => ({ id: 'basin', holds: (x, z) => (x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r, floor: () => -b.deep })),
  { id: 'river', holds: (x, z) => z > -26 && z < 26 && within(BANKS.outer, x, z) && !within(BANKS.inner, x, z), floor: () => -RIVER.deep, course },
  ...WINGS.dug.map((b): Body => ({ ...b, holds: (x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.holds(x, z) })),
]
/** Whatever is dug out of the ground there, wet or not */
const dugAt = (x: number, z: number) => BODIES.find(b => b.holds(x, z)) ?? null
const wetAt = (x: number, z: number) => { const b = dugAt(x, z); return b && b.level !== null ? b : null }
/** How far down the ground is, in the map's own numbers: nothing, but for pools, pits and cellars */
export const groundAt = (x: number, z: number) => dugAt(x - PARK.x, z - PARK.z)?.floor(x - PARK.x, z - PARK.z) ?? 0
/** Which water somewhere is over, in the map's own numbers, and where its bottom is */
export const poolAt = (x: number, z: number) => { const b = wetAt(x - PARK.x, z - PARK.z); return b && { id: b.id, bottom: b.floor(x - PARK.x, z - PARK.z), level: b.level ?? WATER } }
/** Which way the river is going there, metres a second. Nothing anywhere else. */
export function currentAt(x: number, z: number, out: Vector3) {
  out.set(0, 0, 0); const px = x - PARK.x, pz = z - PARK.z
  const river = wetAt(px, pz)?.course
  if (!river) return out
  let near = Infinity
  for (const c of river) { const d = (c.x - px) ** 2 + (c.z - pz) ** 2; if (d < near) { near = d; out.set(c.ax, 0, c.az) } }
  // Slower at the sides, and quicker where it is squeezed
  return out.multiplyScalar(RIVER.flow * MathUtils.clamp(1.25 - near / 5, 0.45, 1.2))
}

// ---- The slides --------------------------------------------------------------------------------
export const FLOORS = [3.8, 7.6, 11.4, 15.2] as const, TOWER = { hx: 4.5, hz: 4.5 } as const
/** Round the tower from one bearing to another, 0 south and 90 east */
const wind = (r: number, from: number, to: number, each = 22, r2 = r): P[] => { const n = Math.max(1, Math.round(Math.abs(to - from) / each)); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * D, q = r + (r2 - r) * i / n; return [Math.sin(a) * q, Math.cos(a) * q] }) }
/** The five that come off the old tower, or were there when it was. */
export const SLIDES: readonly Slide[] = [
  slide('long', false, 1.15, [0.62, 0.86, 0.92], FLOORS[3], 0.02, [[4.3, 1.2], [6.6, 0.6], ...wind(9.5, 105, 589), [-9.4, -3.4], [-10.4, -1.2], [-10.6, 0.6]]),
  slide('dark', true, 1.3, [0.36, 0.5, 0.42], FLOORS[2], 0.02, [[4.3, -2.2], [7, -1.8], [10.6, 1.2], ...wind(12.9, 62, -206, 24), [8.4, -9.8], [10.3, -7.4], [10.6, -5.2]]),
  slide('snapped', false, 1.15, [0.94, 0.7, 0.36], FLOORS[1], 3.5, [[4.3, -2.2], [7.6, -2.6], [11.4, -5.2], [15, -6.4], [18.8, -5.4]], 0.02, true),
  slide('drain', true, 1.3, [0.72, 0.36, 0.3], FLOORS[3], 0.3, [[1.4, 4.3], [2.2, 7.4], [6.4, 12.2], [12.6, 13.4], [17.6, 9.2], [18.9, 1.4], [17.6, -7.4], [18.6, -15.4], [15.4, -22.4], [9.4, -27.6], [5.6, -33.4], [4.8, -39.4]], 0.05),
  slide('short', false, 1.15, [0.98, 0.84, 0.36], GALLERY.y, 0.02, [[GALLERY.x0 + 0.2, -9], [54.4, -9.2], [49.6, -7.7], [46.3, -3], [47.2, 2.4], [50.4, 5.4]]),
]
/** Where the slide with nothing above it but the night comes through the hall's wall */
const drain = SLIDES[3], through = drain.at.reduce((a, b) => Math.abs(b.z - HALL.z1) < Math.abs(a.z - HALL.z1) ? b : a)
export const BREACH = { x: through.x, y: through.y, half: 1.95 } as const
/** Those, and all that came after, and every pipe that is wide enough to be in */
export const RIDES: readonly Slide[] = [...SLIDES, ...WINGS.slides]
/** Every bit of every slide, by which metres it is over */
const PATCH = 2, lanes = new Map<number, [slide: number, bit: number][]>(), patch = (x: number, z: number) => Math.floor(x / PATCH + 100) * 1000 + Math.floor(z / PATCH + 100)
RIDES.forEach((s, k) => s.at.forEach((p, i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const key = patch(p.x + a * PATCH, p.z + b * PATCH), has = lanes.get(key); if (has) has.push([k, i]); else lanes.set(key, [[k, i]]) } }))
export interface OnSlide { slide: Slide; bit: number; /** Out to its left or right, up from its middle, and how far that is altogether */ side: number; up: number; out: number }
const across = new Vector3(), over = new Vector3(), off = new Vector3()
/** The nearest slide to somewhere, and where in it that is. Everything here is measured from the tower. */
function nearestSlide(x: number, y: number, z: number, reach: number): OnSlide | null {
  let best: OnSlide | null = null, least = reach * reach
  for (const [k, i] of lanes.get(patch(x, z)) ?? []) { const p = RIDES[k].at[i], d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < least) { least = d; best = { slide: RIDES[k], bit: i, side: 0, up: 0, out: 0 } } }
  if (!best) return null
  const p = best.slide.at[best.bit], way = best.slide.way[best.bit]
  off.set(x - p.x, y - p.y, z - p.z); const along = off.dot(way)
  // Past either end of it is not in it
  if ((best.bit === 0 || best.bit === best.slide.at.length - 1) && Math.abs(along) > BIT) return null
  across.set(-way.z, 0, way.x).normalize(); over.crossVectors(across, way).normalize(); if (over.y < 0) over.negate()
  best.side = off.dot(across); best.up = off.dot(over); best.out = Math.hypot(best.side, best.up)
  return best
}
/** How high the sides of an open one come, from its middle */
const LIP = 0.12
/** How high the bottom of a slide is under somebody, or nothing if they are not in one */
function slideFloor(x: number, feet: number, z: number): { y: number; on: OnSlide } | null {
  for (const lift of [0.5, 1.1]) {
    const on = nearestSlide(x, feet + lift, z, 1.9)
    if (!on || Math.abs(on.side) > on.slide.r - 0.06 || on.out > on.slide.r + 0.1) continue
    const p = on.slide.at[on.bit], way = on.slide.way[on.bit], level = Math.hypot(way.x, way.z), ahead = ((x - p.x) * way.x + (z - p.z) * way.z) / level
    const y = p.y + ahead * way.y / level - Math.sqrt(on.slide.r ** 2 - on.side ** 2) / level
    if (feet > y - 0.55 && feet < y + on.slide.r * (on.slide.tube ? 1.9 : 1)) return { y, on }
  }
  return null
}
const RIDE = { drag: 0.021, rub: 0.24, most: 13, /** How hard it swings back to the bottom, and how soon it stops */ swing: 7, calm: 1.5 } as const
const ride = { way: new Vector3(), side: new Vector3() }
/**
 * Somebody standing, sitting or lying in a slide goes down it. Changes `velocity` for a moment of that, and gives back how
 * fast they are going, or -1 if they are not in one. `feet` is in the map's own numbers.
 */
export function rideSlide(feet: Vector3, velocity: Vector3, dt: number): number {
  const got = slideFloor(feet.x - PARK.x, feet.y, feet.z - PARK.z)
  if (!got || got.on.slide.lying || feet.y > got.y + 0.14) return -1
  const { slide: s, bit, side } = got.on, way = ride.way.copy(s.way[bit]), out = ride.side.set(-way.z, 0, way.x).normalize()
  let speed = velocity.dot(way), sway = velocity.dot(out)
  // The first metre is somewhere to stand and think about it
  const wet = MathUtils.smoothstep(s.far[bit], 0.7, 2)
  speed += (-way.y * 9.81 * wet - Math.sign(speed) * (RIDE.rub + RIDE.drag * speed * speed)) * dt
  // Round a bend it carries them up the wall, and brings them down again
  const next = s.way[Math.min(s.way.length - 1, bit + 3)], bend = (next.x * out.x + next.z * out.z) / (3 * BIT)
  sway += (-side * RIDE.swing - bend * speed * speed * 0.7) * dt; sway *= Math.exp(-RIDE.calm * dt)
  if (Math.abs(side) > s.r * 0.72 && Math.sign(sway) === Math.sign(side)) sway *= Math.max(0, 1 - 14 * dt)
  velocity.copy(way).multiplyScalar(MathUtils.clamp(speed, -5, RIDE.most)).addScaledVector(out, MathUtils.clamp(sway, -4, 4))
  return Math.abs(speed)
}
/** Which way out of a slide's own skin a hand is, if it is on it */
function slideContact(x: number, y: number, z: number): Vector3 | null {
  const on = nearestSlide(x, y, z, 1.75)
  if (!on || !on.slide.tube && on.up > LIP + 0.1) return null
  const deep = on.out - on.slide.r
  if (Math.abs(deep) > 0.13) return null
  const p = on.slide.at[on.bit], n = new Vector3(x - p.x, y - p.y, z - p.z)
  n.addScaledVector(on.slide.way[on.bit], -n.dot(on.slide.way[on.bit])).normalize()
  return deep < 0 ? n.negate() : n
}
const chest = new Vector3(), pushed = new Vector3()
/** Keeps whoever is in one in, and whoever is out of one out */
function slideWalls(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius: number) {
  const low = Math.min(0.42, height * 0.4), was = nearestSlide(previous.x - PARK.x, previous.y + low, previous.z - PARK.z, 2.4), inside = !!was && was.out < was.slide.r && (was.slide.tube || was.up < LIP + 0.5)
  for (const h of inside ? [low] : [0.1, low, height * 0.7, height]) {
    chest.set(position.x - PARK.x, position.y + h, position.z - PARK.z)
    const on = nearestSlide(chest.x, chest.y, chest.z, 2.4)
    if (!on || !on.slide.tube && on.up > LIP) continue
    const p = on.slide.at[on.bit], way = on.slide.way[on.bit]; pushed.copy(chest).sub(p); pushed.addScaledVector(way, -pushed.dot(way)).normalize()
    if (inside) { const most = on.slide.r - 0.26; if (on.out > most && Math.abs(on.side) > 0.3) { pushed.setY(0); position.addScaledVector(pushed, most - on.out); stopInto(velocity, pushed.negate().normalize()) } }
    else { const least = on.slide.r + Math.min(0.2, radius * 0.6); if (on.out < least) { position.addScaledVector(pushed, least - on.out); stopInto(velocity, pushed) } }
  }
}

// ---- Ground ------------------------------------------------------------------------------------
const flat = (skin: Skin, tint: string, x0: number, x1: number, z0: number, z1: number, y: number, more: Partial<Plane> = {}) => { planes.push({ skin, tint, x0, x1, z0, z1, y, ...more }) }
const REST = '#a9aa9c', pools = BASINS.map(b => circle(b.x, b.z, b.r))
/** Where the paving stops and the tiles of the new wing start: along under the columns */
const SEAM = 41
/** The way in, at the far end. There is a terrace on top of it. */
export const FOYER = { x0: -15, x1: 15, z0: 48, z1: 60, high: 3.9, top: 4.4, /** Stairs up either side of it */ steps: 17, run: 0.4, stair: 57 } as const
/** Somewhere to be rained on: a bucket the size of a car, on a frame, over a round of blue concrete */
export const SPLASH = { x: 49.4, z: 29, r: 7.2, deck: 2.45, half: 2.5, axle: 6.3 } as const
flat('paving', REST, PARK.west, SEAM, PARK.north + 4, 27, 0, { cuts: [BANKS.outer] })
flat('paving', REST, PARK.west, HALL.x0 - 0.5, PARK.north, PARK.north + 4, 0); flat('paving', REST, HALL.x1 + 0.5, SEAM, PARK.north, PARK.north + 4, 0)
const tubs = TUBS.map(b => circle(b.x, b.z, b.r)), pad = circle(SPLASH.x, SPLASH.z, SPLASH.r, 56)
flat('paving', REST, PARK.west, SEAM, 27, PARK.south, 0, { cuts: [[[-17, 27], [17, 27], [17, 43], [-17, 43]], [[FOYER.x0, FOYER.z0], [FOYER.x1, FOYER.z0], [FOYER.x1, FOYER.z1 + 1], [FOYER.x0, FOYER.z1 + 1]], ...tubs] })
flat('pooltile', '#b3bfb1', SEAM, PARK.east, PARK.north, PARK.south, 0, { cuts: [LAGOON.line, pad] }); flat('painted', '#6f98a0', SPLASH.x - SPLASH.r, SPLASH.x + SPLASH.r, SPLASH.z - SPLASH.r, SPLASH.z + SPLASH.r, 0, { outline: pad })
flat('checker', '#b9b7a8', FOYER.x0, FOYER.x1, FOYER.z0, FOYER.z1, 0)
const span = (line: readonly P[]) => ({ x0: Math.min(...line.map(p => p[0])), x1: Math.max(...line.map(p => p[0])), z0: Math.min(...line.map(p => p[1])), z1: Math.max(...line.map(p => p[1])) })
{ const s = span(BANKS.inner); flat('paving', '#949180', s.x0, s.x1, s.z0, s.z1, 0, { outline: BANKS.inner, cuts: pools, fine: 9 }); const o = span(BANKS.outer); flat('painted', '#8fa79c', o.x0, o.x1, o.z0, o.z1, -RIVER.deep, { outline: BANKS.outer, cuts: [BANKS.inner], fine: 2 }) }
for (const [i, b] of BASINS.entries()) { flat('pooltile', '#9fb8b0', b.x - b.r, b.x + b.r, b.z - b.r, b.z + b.r, -b.deep, { outline: pools[i], fine: 4 }); blocks.push({ ...drum('pooltile', '#c4d2cb', b.x, b.z, b.r + 0.3, -b.deep, 0.07), hole: b.r, faces: 'it' }) }
for (const [i, b] of TUBS.entries()) { flat('pooltile', '#8fb0ae', b.x - b.r, b.x + b.r, b.z - b.r, b.z + b.r, -b.deep, { outline: tubs[i], fine: 4 }); blocks.push({ ...drum('pooltile', '#4e6f78', b.x, b.z, b.r + 0.34, -b.deep, 0.09), hole: b.r, faces: 'iot' }) }
{ const s = span(LAGOON.line); flat('pooltile', '#a3c0b8', s.x0, s.x1, s.z0, s.z1, -LAGOON.deep, { outline: LAGOON.line, fine: 4 }) }
// The hall's floor, with a pool in it
flat('pooltile', '#cfd3c8', HALL.x0, HALL.x1, HALL.z0, HALL.z1, 0, { cuts: [POOL], fine: 9 })
for (const s of SHELVES) { const line = slice(POOL, s.to, s.from), b = span(line); flat('pooltile', '#b4c8c0', b.x0, b.x1, b.z0, b.z1, -s.deep, { outline: line, fine: 5 }) }
SHELVES.forEach((s, i) => { const before = i ? SHELVES[i - 1].deep : 0, line = slice(POOL, s.from - 0.02, s.from), b = span(line); blocks.push(box('pooltile', i % 2 ? '#c2d2ca' : '#b6c8c0', b.x0, b.x1, s.from, s.from + 0.16, -s.deep, -before - (i ? 0.004 : -0.05), 'z')) })
/** A straight wall from one place to another, standing on whatever side of the line is outside */
const along = (skin: Skin, tint: string, a: P, b: P, thick: number, bottom: number, top: number, faces?: string): Block => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return { skin, tint, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, hx: thick / 2, hz: long / 2, yaw, bottom, top, ...(faces !== undefined && { faces }) } }
POOL.forEach((a, i) => { if (i === 0) return; const b = POOL[(i + 1) % POOL.length], nx = b[1] - a[1], nz = -(b[0] - a[0]), n = Math.hypot(nx, nz), s = ((a[0] + b[0]) / 2 * nx + ((a[1] + b[1]) / 2 + 44) * nz > 0 ? 1 : -1) * 0.17 / n; blocks.push(along('pooltile', '#bccdc5', [a[0] + nx * s, a[1] + nz * s], [b[0] + nx * s, b[1] + nz * s], 0.34, -3.8, 0.05, 'xXt')) })
// The river's sides are bent, so src/lib/parkKit.ts draws them. These are what is bumped into.
for (const line of [BANKS.outer, BANKS.inner, LAGOON.line]) line.forEach((a, i) => { const b = line[(i + 1) % line.length], pond = line === LAGOON.line, s = along('pooltile', '', a, b, 0.24, pond ? -LAGOON.deep : -RIVER.deep, 0.05), out = line === BANKS.inner ? -1 : 1, mx = pond ? 49.4 : 0, mz = pond ? 1 : 0, d = Math.hypot(s.x - mx, s.z - mz); unseen({ x: s.x + (s.x - mx) / d * 0.11 * out, z: s.z + (s.z - mz) / d * 0.11 * out, hx: s.hx, hz: s.hz + 0.06, yaw: s.yaw, bottom: s.bottom, top: s.top }) })

// ---- Bridges -----------------------------------------------------------------------------------
/** Old boards over the river. Some of them have gone in it. */
export const BRIDGES = [0.12, 1.5, 2.86, 3.42, 4.62].map((t, k) => { const c = riverAt(t), s = Math.sign(c.x * c.ox + c.z * c.oz) || 1; return { x: c.x, z: c.z, ox: c.ox * s, oz: c.oz * s, half: c.half + 0.75, wide: k === 1 ? 1.15 : 0.95, yaw: Math.atan2(c.ox * s, c.oz * s) } })
{
  const r = dice(515)
  for (const [k, b] of BRIDGES.entries()) {
    const n = Math.round(b.half * 2 / 0.27), hump = (u: number) => 0.1 + 0.26 * Math.cos(u / b.half * Math.PI / 2)
    for (let i = 0; i < n; i++) {
      const u = -b.half + (i + 0.5) * b.half * 2 / n, lost = i > 3 && i < n - 4 && (i * 7 + k * 5) % 13 === 4
      if (lost) continue
      const y = hump(u); blocks.push({ skin: 'plank', tint: ['#a3937d', '#8b7d6a', '#b0a28c', '#7d7363'][Math.floor(r() * 4)], x: b.x + b.ox * u, z: b.z + b.oz * u, hx: b.wide + r() * 0.09, hz: 0.122, yaw: b.yaw + (r() - 0.5) * 0.05, bottom: y - 0.05, top: y, faces: 'txXzZ' })
    }
    for (const s of [-1, 1]) for (const h of [0.55, 0.96]) if (!(h < 0.6 && (k + s) % 3 === 0)) unseen({ x: b.x + b.oz * s * (b.wide - 0.05), z: b.z - b.ox * s * (b.wide - 0.05), hx: 0.045, hz: b.half - 0.1, yaw: b.yaw, bottom: h + 0.22, top: h + 0.32 })
  }
}

// ---- The tower ---------------------------------------------------------------------------------
/** Up the north side of it, one flight over another */
export const FLIGHT = { x0: -3.1, steps: 17, run: 0.275, z0: -6.15, z1: -4.75 } as const
export const LEGS: readonly P[] = [-4.3, 0, 4.3].flatMap(x => [-4.3, 0, 4.3].map((z): P => [x, z])).filter(([x, z]) => x || z)
/** Rails and gaps in them: along x or z, from where to where, and how high the floor is */
export const TOWER_RAILS: { a: P; b: P; y: number }[] = []
{
  const { hx, hz } = TOWER, { x0, steps, run, z0, z1 } = FLIGHT, head = x0 + steps * run
  for (const [x, z] of LEGS) blocks.push({ ...drum('rust', '#d8cfc4', x, z, 0.13, 0, FLOORS[3]), faces: 'o' }, { ...drum('bunker', '#bdb8ab', x, z, 0.34, 0, 0.32) })
  for (const [i, y] of FLOORS.entries()) {
    // Four sheets of grating to a floor, in frames. One sheet is missing here and there.
    for (const [k, [x, z]] of ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).entries()) { const gone = i === 1 && k === 2 || i === 2 && k === 3; if (gone) { blocks.push(box('grate', '#b9ae9f', x > 0 ? 0 : -2.1, x > 0 ? 2.1 : 0, z > 0 ? 0 : -hz, z > 0 ? hz : 0, y - 0.05, y, 't')); continue } blocks.push(box('grate', ['#d6cbbb', '#c1b6a6', '#cdc2b2', '#b5aa9b'][(i + k) % 4], x > 0 ? 0 : -hx, x > 0 ? hx : 0, z > 0 ? 0 : -hz, z > 0 ? hz : 0, y - 0.05, y, 't')) }
    for (const at of [-4.4, 0, 4.4]) blocks.push(box('tread', '#b7aea2', at - 0.07, at + 0.07, -hz, hz, y - 0.3, y - 0.052, 'xXb'), box('tread', '#b0a79b', -hx, hx, at - 0.07, at + 0.07, y - 0.29, y - 0.054, 'zZb'))
    // The stairs, a landing at each end of them
    const low = i ? FLOORS[i - 1] : 0, rise = (y - low) / steps
    for (let s = 0; s < steps - 1; s++) blocks.push(box('tread', s % 3 ? '#d6cec2' : '#beb6aa', x0 + s * run - 0.02, x0 + (s + 1) * run + 0.02, z0, z1, low + rise * (s + 1) - 0.05, low + rise * (s + 1), 'txzZ'))
    blocks.push(box('grate', '#c9beae', head - run, hx, z0, -hz, y - 0.05, y, 't'), box('tread', '#b7aea2', head - run, hx, z0 - 0.05, z0 + 0.05, y - 0.22, y, 'zZb'))
    if (i < 3) blocks.push(box('grate', '#bfb4a5', -hx, x0, z0, -hz, y - 0.05, y, 't'), box('tread', '#b7aea2', -hx, x0, z0 - 0.05, z0 + 0.05, y - 0.22, y, 'zZb'))
    const rail = (ax: number, az: number, bx: number, bz: number) => { if (Math.hypot(bx - ax, bz - az) < 0.2) return; TOWER_RAILS.push({ a: [ax, az], b: [bx, bz], y }) }
    /** One side of the tower, less whatever leaves by it */
    const side = (at: (u: number) => P, gaps: readonly (readonly [number, number])[]) => { let from = -hx; for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { rail(...at(from), ...at(a)); from = b } rail(...at(from), ...at(hx)) }
    const leaves = (test: (p: Vector3) => boolean, u: (p: Vector3) => number) => SLIDES.flatMap(s => { const p = s.at[0]; return Math.abs(p.y - s.r + 0.04 - y) < 0.1 && test(p) ? [[u(p) - 1.05, u(p) + 1.05] as const] : [] })
    side(u => [hx, u], leaves(p => p.x > 4, p => p.z)); side(u => [-hx, u], leaves(p => p.x < -4, p => p.z)); side(u => [u, hz], leaves(p => p.z > 4, p => p.x))
    side(u => [u, -hz], [[head - run, hx], ...(i < 3 ? [[-hx, x0] as const] : [])]); rail(head - run, z0, hx, z0); rail(hx, z0, hx, -hz); if (i < 3) { rail(-hx, z0, x0, z0); rail(-hx, z0, -hx, -hz) }
  }
  for (const { a, b, y } of TOWER_RAILS) for (const h of [0.52, 1.02]) unseen({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, hx: 0.035, hz: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), bottom: y + h - 0.04, top: y + h + 0.03 })
  // Up either side of the stairs
  for (let i = 0; i < 4; i++) for (const z of [z0, z1]) for (let s = 0; s < 6; s++) { const low = i ? FLOORS[i - 1] : 0, t = (s + 0.5) / 6; unseen({ x: x0 + t * steps * run, z, hx: steps * run / 12, hz: 0.035, bottom: low + t * (FLOORS[i] - low) + 0.72, top: low + t * (FLOORS[i] - low) + 1.12 }) }
}
/** A tin roof over the top of it, what there is left */
export const TIN = { y: 18.35, rise: 0.55, sheets: [[-1, -1], [1, -1], [-1, 1]] as const } as const
for (const [x, z] of TIN.sheets) unseen(box('metal', '', x > 0 ? 0 : -4.8, x > 0 ? 4.8 : 0, z > 0 ? 0 : -4.8, z > 0 ? 4.8 : 0, TIN.y, TIN.y + 0.3)); for (const [x, z] of LEGS) if (x && z) unseen({ x, z, hx: 0.07, hz: 0.07, round: true, bottom: FLOORS[3], top: TIN.y })
/** Bracing on the outside of it, thick enough to climb */
export const BRACES: readonly { from: readonly [number, number, number]; to: readonly [number, number, number] }[] = FLOORS.flatMap((y, i) => { const low = i ? FLOORS[i - 1] : 0.3; return [[[-4.42, low, -4.3], [-4.42, y - 0.3, 0]], [[-4.42, y - 0.3, 0], [-4.42, low, 4.3]], [[4.42, low, 4.3], [4.42, y - 0.3, 0]], [[4.42, y - 0.3, 0], [4.42, low, -4.3]], [[-4.3, low, 4.42], [0, y - 0.3, 4.42]], [[0, y - 0.3, 4.42], [4.3, low, 4.42]]].filter((_, k) => !(i === 0 && k < 6 && k % 3 === 0)).map(([from, to]) => ({ from: from as [number, number, number], to: to as [number, number, number] })) })
for (const b of BRACES) for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, at = [0, 1, 2].map(k => b.from[k] + (b.to[k] - b.from[k]) * t); unseen({ x: at[0], z: at[2], hx: 0.05 + Math.abs(b.to[0] - b.from[0]) / 18, hz: 0.05 + Math.abs(b.to[2] - b.from[2]) / 18, bottom: at[1] - Math.abs(b.to[1] - b.from[1]) / 18, top: at[1] + Math.abs(b.to[1] - b.from[1]) / 18 }) }
/** What holds the slides up: a pole to the ground under every few metres, where nothing is in its way */
export const POLES: readonly { x: number; z: number; foot: number; top: number; slide: number; bit: number }[] = SLIDES.flatMap((s, k) => {
  const out: { x: number; z: number; foot: number; top: number; slide: number; bit: number }[] = []; let last = -99
  s.at.forEach((p, i) => {
    if (s.far[i] < 3.5 || s.far[i] - last < 6.5 || p.y - s.r < 0.9) return
    const pool = wetAt(p.x, p.z), clear = SLIDES.every((o, j) => o.at.every((q, n) => q.y > p.y - 1 || j === k && Math.abs(n - i) < 20 || Math.hypot(q.x - p.x, q.z - p.z) > o.r + 0.35)), shut = Math.abs(p.z - HALL.z1) < 1.2 || Math.abs(p.x) < 5 && p.z > -6.6 && p.z < 4.9 || BRIDGES.some(b => Math.hypot(b.x - p.x, b.z - p.z) < 2.6)
    if (!clear || shut) return
    last = s.far[i]; out.push({ x: p.x, z: p.z, foot: pool ? pool.floor(p.x, p.z) : 0, top: p.y - s.r - 0.06, slide: k, bit: i })
  })
  return out
})
/** And the same for the newer ones. These keep out from under whatever else is there. */
export const WING_POLES: readonly { x: number; z: number; foot: number; top: number; slide: number; bit: number }[] = WINGS.slides.flatMap((s, k) => {
  const out: { x: number; z: number; foot: number; top: number; slide: number; bit: number }[] = []; let last = -99
  if (!s.lying) s.at.forEach((p, i) => {
    if (s.far[i] < 3.5 || s.far[i] - last < 6.5 || p.y - s.r < 0.9) return
    const body = dugAt(p.x, p.z), foot = body ? body.floor(p.x, p.z) : 0, top = p.y - s.r - 0.06
    const clear = WINGS.slides.every((o, j) => o.at.every((q, n) => q.y > p.y - 1 || j === k && Math.abs(n - i) < 20 || Math.hypot(q.x - p.x, q.z - p.z) > o.r + 0.35))
    const stood = [...WINGS.blocks, ...WINGS.solids].some(b => b.top > foot + 0.2 && b.bottom < top && Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(b.hx, b.hz) + 0.5 && (() => { const c = Math.cos(b.yaw ?? 0), n = Math.sin(b.yaw ?? 0), x = p.x - b.x, z = p.z - b.z; return Math.abs(x * c - z * n) < b.hx + 0.45 && Math.abs(x * n + z * c) < b.hz + 0.45 })())
    if (!clear || stood) return
    last = s.far[i]; out.push({ x: p.x, z: p.z, foot, top, slide: k, bit: i })
  })
  return out
})
for (const p of WING_POLES) { WINGS.blocks.push({ ...drum('rust', '#cfc5b8', p.x, p.z, 0.13, p.foot, p.top), faces: 'o' }); if (p.foot === 0) WINGS.blocks.push(drum('bunker', '#b9b4a6', p.x, p.z, 0.3, 0, 0.16)) }
for (const p of POLES) { blocks.push({ ...drum('rust', '#cfc5b8', p.x, p.z, 0.12, p.foot, p.top), faces: 'o' }); if (p.foot === 0) blocks.push(drum('bunker', '#b9b4a6', p.x, p.z, 0.3, 0, 0.16)) }

// ---- The hall ----------------------------------------------------------------------------------
interface Gap { from: number; to: number; low: number; high: number }
/** A wall along x at `z`, or along z at `x`, with holes in it */
function wall(skin: Skin, tint: string, way: 'x' | 'z', at: number, from: number, to: number, bottom: number, top: number, thick: number, gaps: readonly Gap[], faces?: string) {
  const put = (a: number, b: number, low: number, high: number) => { if (b - a < 0.01 || high - low < 0.01) return; blocks.push(way === 'x' ? box(skin, tint, a, b, at - thick / 2, at + thick / 2, low, high, faces) : box(skin, tint, at - thick / 2, at + thick / 2, a, b, low, high, faces)) }
  let start = from
  for (const g of gaps.filter(g => g.from >= from && g.to <= to).sort((a, b) => a.from - b.from)) { put(start, g.from, bottom, top); put(g.from, g.to, bottom, g.low); put(g.from, g.to, g.high, top); start = g.to }
  put(start, to, bottom, top)
}
/** Tall windows with most of the glass gone. Sills low enough to go over. */
export const WINDOWS: readonly { x: number; from: number; to: number; low: number; high: number }[] = [-21.25, 21.25].flatMap(x => [[-54, -50.4], [-47.6, -44], [-41.2, -37.6], [-34.8, -31.2]].map(([from, to]) => ({ x, from, to, low: 1.15, high: 5.6 })))
/** In from the yard */
export const HALL_DOORS = [{ from: -15.4, to: -11.4 }, { from: -2, to: 2 }, { from: 13.6, to: 17 }] as const
{
  const { x0, x1, z0, z1, high, dome } = HALL, TILED = '#cdd6ce', WALL = '#c8bfb0', gaps: Gap[] = [...HALL_DOORS.map(d => ({ ...d, low: 0, high: 3 })), { from: BREACH.x - BREACH.half, to: BREACH.x + BREACH.half, low: BREACH.y - 1.55, high: BREACH.y + 1.7 }]
  wall('brick', WALL, 'x', z1 + 0.25, x0 - 0.5, x1 + 0.5, 0, high + 0.5, 0.5, gaps); wall('brick', WALL, 'x', z0 - 0.25, x0 - 0.5, x1 + 0.5, 0, high + 0.5, 0.5, gapsIn('x', z0 - 0.5))
  for (const [x] of [[x0 - 0.25], [x1 + 0.25]]) wall('brick', WALL, 'z', x, z0, z1, 0, high + 0.5, 0.5, WINDOWS.filter(w => Math.sign(w.x) === Math.sign(x)))
  // Tiled up to the shoulder inside, with a darker course along the top
  const dado = (way: 'x' | 'z', at: number, from: number, to: number, into: number, gone: readonly Gap[]) => { const face = way === 'x' ? into > 0 ? 'Zt' : 'zt' : into > 0 ? 'Xt' : 'xt'; wall('pooltile', TILED, way, at + into * 0.02, from, to, 0, 1.15, 0.05, gone, face); wall('pooltile', '#4e6f78', way, at + into * 0.024, from, to, 1.15, 1.29, 0.055, gone.map(g => ({ ...g, high: Math.max(g.high, 1.4) })).filter(g => g.low < 1.1), face) }
  dado('x', z1, x0, x1, -1, gaps.filter(g => g.low < 1)); dado('x', z0, x0, x1, 1, []); dado('z', x0, z0, z1, 1, []); dado('z', x1, z0, z1, -1, [])
  // The roof: a slab with a round hole in it, a kerb round that, and beams under it
  const m = dome.z, half = 16.9; for (const [y, down] of [[high, true], [high + 0.4, false]] as const) { flat(down ? 'plaster' : 'screed', down ? '#b9b6a6' : '#8f8c84', x0 - (down ? 0 : 0.5), x1 + (down ? 0 : 0.5), m - half, m + half, y, { down, cuts: [circle(0, m, dome.r, 64)] }); if (z0 < m - half) flat(down ? 'plaster' : 'screed', down ? '#b9b6a6' : '#8f8c84', x0, x1, z0, m - half, y, { down }); }
  unseen({ x: 0, z: m, hx: 21.5, hz: half + 0.6, hole: dome.r, bottom: high, top: high + 0.4 })
  blocks.push({ ...drum('formwork', '#c9c6b8', 0, m, dome.r + 0.35, high - 0.35, dome.foot), hole: dome.r, faces: 'iotb' })
  for (const x of [-17.6, 17.6]) blocks.push(box('formwork', '#c4c1b2', x - 0.22, x + 0.22, z0, z1, high - 0.55, high, 'xXb'))
  for (const z of [-28.2, -56.4]) blocks.push(box('formwork', '#c4c1b2', x0, x1, z - 0.22, z + 0.22, high - 0.55, high, 'zZb'))
  for (const x of [-17.6, 17.6]) for (const z of [-28.2, -37.4, -46.8, -56.4]) blocks.push(drum('formwork', '#cbc8ba', x, z, 0.36, 0, high - 0.55), drum('pooltile', '#6d8b8e', x, z, 0.4, 0, 1.2))
  // Where the waves came from: a row of dark mouths along the deep end
  blocks.push(box('formwork', '#bfbcae', -16.4, 16.4, z0, -55.6, 0, 2.3, 'Zt')); for (let i = 0; i < 6; i++) blocks.push(box('grate', '#8a8073', -14.6 + i * 5, -10.4 + i * 5, -55.62, -55.56, -1.5, 1.5, 'Z'), box('painted', '#0e1210', -14.7 + i * 5, -10.3 + i * 5, -55.6, -55.585, -1.6, 1.6, 'Z'))
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = s * (21 - i * 0.575), b = s * (21 - (i + 1) * 0.575); blocks.push(box('formwork', i % 2 ? '#b5b2a4' : '#a9a698', Math.min(a, b), Math.max(a, b), z0, -57.3, 0, 2.3 * (i + 1) / 8, s < 0 ? 'Ztx' : 'ZtX')) }
}
/** Brick beds with whatever has done well in them */
export const BEDS: readonly { x: number; z: number; r: number; high: number }[] = [{ x: -18.2, z: -33.4, r: 1.7, high: 0.62 }, { x: 18.4, z: -35.2, r: 1.55, high: 0.62 }, { x: -18.6, z: -50.6, r: 1.45, high: 0.62 }, { x: 18.6, z: -51.8, r: 1.45, high: 0.62 }, { x: -0.6, z: 10.8, r: 1.9, high: 0.55 }, { x: 14.8, z: 4.4, r: 1.5, high: 0.55 }, { x: -14.8, z: -5.8, r: 1.35, high: 0.55 }, { x: -33.5, z: -13.5, r: 2.6, high: 0.6 }, { x: 33.6, z: 5.6, r: 2.8, high: 0.6 }, { x: -30.6, z: 31.4, r: 2.1, high: 0.6 }, { x: 28.4, z: 34, r: 2.3, high: 0.6 }, { x: 50.6, z: 17.6, r: 1.5, high: 0.55 }, { x: 47, z: -19, r: 2.4, high: 0.6 }, { x: -37, z: 56.6, r: 1.9, high: 0.6 }, { x: 25.2, z: 56.4, r: 1.9, high: 0.6 }]
for (const b of BEDS) blocks.push({ ...drum('brick', '#c4b8a6', b.x, b.z, b.r, 0, b.high), hole: b.r - 0.26, faces: 'iot' }, { ...drum('screed', '#6b6047', b.x, b.z, b.r - 0.26, 0, b.high - 0.1), faces: 't' })

// ---- Changing rooms ----------------------------------------------------------------------------
export const CHANGING = { x0: -17, x1: 17, z0: 27, z1: 43, high: 3.1, roof: 3.5 } as const
export const CHANGING_DOORS = [{ from: -12.6, to: -10.8 }, { from: -1.5, to: 1.5 }, { from: 9.6, to: 11.4 }] as const
{
  const { x0, x1, z0, z1, high, roof } = CHANGING, W = '#aab6ae', DARK = '#8a9a94', door = (from: number, to: number, tall = 2.3): Gap => ({ from, to, low: 0, high: tall })
  flat('pooltile', '#8f9c95', x0, x1, z0, z1, 0.004, { fine: 6 }); flat('plaster', '#96968a', x0, x1, z0, z1, high, { down: true }); flat('screed', '#85837b', x0 - 0.45, x1 + 0.45, z0 - 0.45, z1 + 0.45, roof); unseen({ x: 0, z: 35, hx: 17.45, hz: 8.45, bottom: high, top: roof })
  // Brick outside and tile inside
  const shell = (way: 'x' | 'z', at: number, from: number, to: number, out: number, gaps: readonly Gap[]) => { const f = way === 'x' ? ['z', 'Z'] : ['x', 'X']; wall('brick', '#bdb2a2', way, at + out * 0.3, from, to, 0, roof, 0.3, gaps, `${f[out > 0 ? 1 : 0]}${way === 'x' ? 'xX' : 'zZ'}b`); wall('pooltile', W, way, at + out * 0.075, from, to, 0, high, 0.15, gaps, `${f[out > 0 ? 0 : 1]}${way === 'x' ? 'xX' : 'zZ'}b`) }
  shell('x', z0, x0 - 0.45, x1 + 0.45, -1, [...CHANGING_DOORS.map(d => door(d.from, d.to)), { from: -8.6, to: -5.6, low: 2.05, high: 2.75 }, { from: 5, to: 8, low: 2.05, high: 2.75 }]); shell('x', z1, x0 - 0.45, x1 + 0.45, 1, [{ from: -15, to: -12.6, low: 2.15, high: 2.75 }, { from: 12.4, to: 14.8, low: 2.15, high: 2.75 }])
  shell('z', x0, z0, z1, -1, [door(29.2, 31)]); shell('z', x1, z0, z1, 1, [door(37.2, 39)])
  for (const [way, at, from, to, gaps] of [['z', -5.6, z0, z1, [door(29.4, 31.2), door(37.4, 39.4)]], ['z', 5.6, z0, z1, [door(30.6, 32.4), door(38.4, 40.2)]], ['x', 33.4, x0, -5.6, [door(-9.4, -7.6)]], ['x', 34.6, 5.6, x1, [door(13.6, 15.4)]]] as const) wall('pooltile', W, way, at, from, to, 0, high, 0.18, gaps)
  // Showers down both sides of a wet room, with a wall between every two of them
  for (let i = 0; i < 6; i++) blocks.push(box('pooltile', DARK, -15.4 + i * 1.75 - 0.05, -15.4 + i * 1.75 + 0.05, 41.3, z1, 0.12, 2.05)); for (let i = 0; i < 3; i++) blocks.push(box('pooltile', DARK, x0, x0 + 1.6, 35.1 + i * 1.75 - 0.05, 35.1 + i * 1.75 + 0.05, 0.12, 2.05))
  blocks.push(box('pooltile', DARK, -15.4, -5.7, 41.15, 41.3, 0, 0.12, 'zZt'))
  for (let i = 0; i < 5; i++) blocks.push(box('pooltile', DARK, 7.4 + i * 1.75 - 0.05, 7.4 + i * 1.75 + 0.05, 41.3, z1, 0.12, 2.05))
  // Somewhere to sit and do your shoes up
  for (const [x, z, hx, hz] of [[0, 32.2, 0.24, 1.5], [0, 38.4, 0.24, 1.7], [11.6, 30.6, 1.6, 0.22], [-11.4, 30.2, 1.4, 0.22]] as const) blocks.push(box('plank', '#9c8c74', x - hx, x + hx, z - hz, z + hz, 0.4, 0.46)), blocks.push(box('formwork', '#a5a295', x - hx * 0.7, x + hx * 0.7, z - hz * 0.7, z + hz * 0.7, 0, 0.4, 'xXzZ'))
}

// ---- The snack shack, the pump house, and the walls round everything ---------------------------
export const SHACK = { x0: -37, x1: -30.6, z0: 9, z1: 16.4, high: 2.7 } as const
export const PUMPS = { x0: 31, x1: 38, z0: -19.5, z1: -12.5, high: 3 } as const
{
  const s = SHACK, BOARD = '#9d8a6e'
  flat('plank', '#84765f', s.x0, s.x1, s.z0, s.z1, 0.02); flat('cane', '#8f8370', s.x0, s.x1, s.z0, s.z1, s.high, { down: true })
  // A long hatch on the river side, boarded up by somebody who ran out of boards
  wall('bamboo', BOARD, 'z', s.x1, s.z0, s.z1, 0, s.high, 0.14, [{ from: 10.2, to: 15.4, low: 1.02, high: 2.2 }]); wall('bamboo', BOARD, 'z', s.x0, s.z0, s.z1, 0, s.high, 0.14, []); wall('bamboo', BOARD, 'x', s.z0, s.x0, s.x1, 0, s.high, 0.14, [{ from: -34.4, to: -33.1, low: 0, high: 2.15 }]); wall('bamboo', BOARD, 'x', s.z1, s.x0, s.x1, 0, s.high, 0.14, [{ from: -36, to: -34.6, low: 0.9, high: 2 }])
  blocks.push(box('wood', '#b49a74', -31, -30.2, 10, 15.6, 0.98, 1.05), box('plank', '#8c7b62', -32.4, -31.9, 10.4, 15.2, 0, 0.92)); for (const [y, a, b] of [[1.24, 10, 13.2], [1.52, 12.4, 15.6], [1.96, 10, 12.2]] as const) blocks.push(box('plank', '#8f8069', -30.53, -30.49, a, b, y - 0.1, y + 0.1))
  for (const [x, z] of [[-37.6, 8.4], [-29.4, 8.4], [-37.6, 17], [-29.4, 17]]) blocks.push(drum('cane', '#9a8a70', x, z, 0.08, 0, 2.75)); unseen({ x: -33.6, z: 12.7, hx: 4.6, hz: 4.9, bottom: s.high, top: s.high + 0.12 }); for (let i = 1; i < 5; i++) unseen({ x: -33.6, z: 12.7, hx: 4.4 - i * 0.95, hz: 4.7 - i * 0.95, bottom: s.high, top: s.high + i * 0.62 })
  const p = PUMPS; flat('oilfloor', '#9c988c', p.x0, p.x1, p.z0, p.z1, 0.01); flat('bunker', '#8c887c', p.x0, p.x1, p.z0, p.z1, p.high, { down: true }); flat('screed', '#7f7c73', p.x0 - 0.3, p.x1 + 0.3, p.z0 - 0.3, p.z1 + 0.3, p.high + 0.3); unseen({ x: 34.5, z: -16, hx: 3.8, hz: 3.8, bottom: p.high, top: p.high + 0.3 })
  wall('bunker', '#c2bdae', 'z', p.x0 - 0.15, p.z0 - 0.3, p.z1 + 0.3, 0, p.high + 0.3, 0.3, [{ from: -16.6, to: -14.8, low: 0, high: 2.3 }]); wall('bunker', '#c2bdae', 'z', p.x1 + 0.15, p.z0 - 0.3, p.z1 + 0.3, 0, p.high + 0.3, 0.3, []); wall('bunker', '#c2bdae', 'x', p.z0 - 0.15, p.x0, p.x1, 0, p.high + 0.3, 0.3, []); wall('bunker', '#c2bdae', 'x', p.z1 + 0.15, p.x0, p.x1, 0, p.high + 0.3, 0.3, [{ from: 35.4, to: 36.9, low: 0, high: 2.3 }])
  blocks.push(drum('rust', '#d6cbbd', 33, -18, 0.75, 0.2, 2.2), drum('rust', '#c9beb0', 35.2, -18, 0.75, 0.2, 2.2), box('bunker', '#b4afa1', 32, 36.2, -18.9, -17.1, 0, 0.2))
}

// ---- One roof over all of it --------------------------------------------------------------------
/** Where the roof is held up: a truss right across at each of these, and the piers along the end wall */
export const TRUSSES = [-20, -8, 4, 16, 28, 40, 52] as const, PIERS = [-28, -16, -4, 8, 20, 32, 44] as const, RIG = { low: 20.2, high: 21.8, /** The only row of columns anybody had room for */ column: 40.5 } as const
/** Long lights in the roof, end to end of it, each a ridge of panes. `at` is the middle of one. */
export const LIGHTS = { at: [-24, -2, 20, 51], half: 2.2, from: -23, to: 57, bay: 2, rise: 0.9 } as const
/** Whether a pane of those is there any more. They went in patches, mostly where the leaves lie. */
export const paneGone = (light: number, bay: number, side: number) => { const h = (light * 7919 + bay * 104729 + (side + 2) * 611953) % 1009 / 1009, patch = Math.sin(bay * 0.55 + light * 2.1) + Math.sin(bay * 0.21 - light); return h < (patch > 1 ? 0.8 : patch > 0.3 ? 0.35 : 0.07) }
/** Tall windows on the side the moon is, and one through to the dome */
export const GLAZING: readonly { way: 'x' | 'z'; at: number; from: number; to: number; low: number; high: number; panes: number }[] = [
  ...[-14, -2, 10, 22, 34, 46].map(z => ({ way: 'z' as const, at: PARK.east + 0.25, from: z - 4.2, to: z + 4.2, low: 7.4, high: 17.4, panes: 4 })),
  ...[-34, -22, -10, 2, 14, 26, 38, 53].map(x => ({ way: 'x' as const, at: PARK.south + 0.25, from: x - 4.2, to: x + 4.2, low: 7.4, high: 17.4, panes: 4 })),
  { way: 'x', at: HALL.z1 + 0.25, from: -12.6, to: 12.6, low: 9.6, high: 18.6, panes: 12 },
]
{
  const { east, west, north, south, wall: tall, roof } = PARK, B = '#b3a897', C = '#a3a69b', step = HALL.high + 0.5, ledge = HALL.z1 + 0.25, side = HALL.x1 + 0.25
  const lit = (way: 'x' | 'z', at: number): Gap[] => GLAZING.filter(g => g.way === way && g.at === at)
  // Brick up to where a hose would reach, a band of the good tiles, and concrete the rest of the way
  for (const [way, at, from, to, into] of [['z', west - 0.25, north, south, 1], ['z', east + 0.25, north, south, -1], ['x', south + 0.25, west, east, -1], ['x', north - 0.25, west, HALL.x0 - 0.5, 1], ['x', north - 0.25, HALL.x1 + 0.5, east, 1]] as const) {
    const face = way === 'x' ? into > 0 ? 'Z' : 'z' : into > 0 ? 'X' : 'x', jamb = way === 'x' ? 'xX' : 'zZ'
    wall('brick', B, way, at, from, to, 0, tall, 0.5, gapsIn(way, at - into * 0.25), `${face}${jamb}b`); wall('pooltile', '#4e6f78', way, at + into * 0.03, from, to, tall, tall + 0.4, 0.5, [], `${face}tb`); wall('formwork', C, way, at, from, to, tall + 0.4, roof, 0.5, lit(way, at), `${face}${jamb}tb`)
  }
  // Nobody goes out by a window. There is only more roof out there.
  for (const g of GLAZING) if (g.at !== ledge) unseen(g.way === 'x' ? box('metal', '', g.from, g.to, g.at - 0.2, g.at + 0.2, g.low, g.high) : box('metal', '', g.at - 0.2, g.at + 0.2, g.from, g.to, g.low, g.high))
  for (const s of [-1, 1]) unseen(box('metal', '', s * side - 0.25, s * side + 0.25, HALL.z0 - 0.5, north, step, roof)); unseen(box('metal', '', -side, side, HALL.z0 - 0.5, HALL.z0, step, roof))
  // Up off the back of the wave hall, which was here first, and the roof stops at
  wall('formwork', C, 'x', ledge, -side - 0.25, side + 0.25, step, roof, 0.5, lit('x', ledge), 'zZxXtb'); for (const s of [-1, 1]) blocks.push(box('formwork', C, s * side - 0.25, s * side + 0.25, north - 0.5, HALL.z1, step, roof, s < 0 ? 'xXz' : 'xXz'))
  // Piers, and columns down the middle
  for (const z of TRUSSES) { blocks.push(box('formwork', '#b4b5a9', west, west + 0.45, z - 0.4, z + 0.4, 0, RIG.high, 'XzZ')); if (z > GALLERY.z1 || z < GALLERY.z0 + 0.5) blocks.push(box('formwork', '#b4b5a9', east - 0.45, east, z - 0.4, z + 0.4, z > GALLERY.z1 + 8 || z < GALLERY.z0 - 8 ? 0 : GALLERY.y, RIG.high, 'xzZ')); else blocks.push(box('formwork', '#b4b5a9', east - 0.45, east, z - 0.4, z + 0.4, 0, RIG.high, 'xzZ'))
    blocks.push(box('brick', '#b8ad9b', RIG.column - 0.5, RIG.column + 0.5, z - 0.5, z + 0.5, 0, 1.2, 'xXzZt'), box('formwork', '#b7b8ac', RIG.column - 0.3, RIG.column + 0.3, z - 0.3, z + 0.3, 1.2, RIG.low, 'xXzZ'), box('pooltile', '#4e6f78', RIG.column - 0.53, RIG.column + 0.53, z - 0.53, z + 0.53, 1.02, 1.22, 'xXzZtb')) }
  for (const x of PIERS) if (x < FOYER.x0 - 0.6 || x > FOYER.x1 + 0.6) blocks.push(box('formwork', '#b4b5a9', x - 0.4, x + 0.4, south - 0.45, south, 0, RIG.high, 'xXz')); else blocks.push(box('formwork', '#b4b5a9', x - 0.4, x + 0.4, south - 0.45, south, FOYER.top, RIG.high, 'xXz'))
  // The lid: tin sheets, and four long holes in them with beams down both sides
  const strips = LIGHTS.at.map((x): P[] => [[x - LIGHTS.half, LIGHTS.from], [x + LIGHTS.half, LIGHTS.from], [x + LIGHTS.half, LIGHTS.to], [x - LIGHTS.half, LIGHTS.to]])
  flat('metal', '#7d8882', west, east, ledge, south, roof, { down: true, cuts: strips }); flat('metal', '#7d8882', west, -side, north, ledge, roof, { down: true }); flat('metal', '#7d8882', side, east, north, ledge, roof, { down: true })
  for (const x of LIGHTS.at) { for (const s of [-1, 1]) blocks.push(box('formwork', '#a9aaa0', x + s * LIGHTS.half, x + s * (LIGHTS.half + 0.3), LIGHTS.from - 0.3, LIGHTS.to + 0.3, roof - 0.55, roof + 0.35, 'xXb')); for (const [z, s] of [[LIGHTS.from, -1], [LIGHTS.to, 1]] as const) blocks.push(box('formwork', '#a9aaa0', x - LIGHTS.half, x + LIGHTS.half, z, z + s * 0.3, roof - 0.55, roof + 0.35, 'zZb')) }
  // What hangs off a truss with one hand is holding on to its bottom rail
  for (const z of TRUSSES) unseen(box('metal', '', west, east, z - 0.12, z + 0.12, RIG.low - 0.1, RIG.low + 0.14))
}

// ---- The gallery, and what is under it ----------------------------------------------------------
/** Rails that are not on the tower, the same way as `TOWER_RAILS` */
export const RAILS: { a: P; b: P; y: number }[] = []
/** And the ones that go up beside stairs: from the bottom to the top */
export const BANISTERS: { from: readonly [number, number, number]; to: readonly [number, number, number] }[] = []
/** Stairs of poured concrete, from the top down. `way` is the way down. */
function stairs(way: 'x' | 'z', head: number, down: 1 | -1, a: number, b: number, top: number, steps: number, run: number, open: readonly number[]) {
  const rise = top / steps
  for (let i = 0; i < steps - 1; i++) { const p = head + down * i * run, q = head + down * (i + 1) * run, y = top - rise * (i + 1), tint = i % 3 ? '#b9b8ab' : '#adac9f', near = Math.min(p, q), far = Math.max(p, q); blocks.push(way === 'z' ? box('formwork', tint, a, b, near, far, 0, y, `t${down > 0 ? 'Z' : 'z'}xX`) : box('formwork', tint, near, far, a, b, 0, y, `t${down > 0 ? 'X' : 'x'}zZ`)) }
  const foot = head + down * (steps - 1) * run
  for (const at of open) { BANISTERS.push(way === 'z' ? { from: [at, 0, foot], to: [at, top, head] } : { from: [foot, 0, at], to: [head, top, at] }); for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, m = foot + (head - foot) * t, h = Math.abs(head - foot) / 16; unseen({ x: way === 'z' ? at : m, z: way === 'z' ? m : at, hx: way === 'z' ? 0.035 : h, hz: way === 'z' ? h : 0.035, bottom: top * t + 0.6, top: top * t + 1.06 }) } }
}
{
  const { x0, x1, z0, z1, y, steps, run, from } = GALLERY, slab = 0.36, head = SLIDES[4].at[0].z
  flat('pooltile', '#b9bfae', x0, x1, z0, z1, y); flat('plaster', '#a9aa9b', x0, x1, z0, z1, y - slab, { down: true }); blocks.push(box('formwork', '#b7b8ac', x0 - 0.2, x0, z0 - 0.2, z1 + 0.2, y - slab - 0.1, y + 0.02, 'xXtb')); for (const [z, s] of [[z0, -1], [z1, 1]] as const) blocks.push(box('formwork', '#b7b8ac', x0, x1, z, z + s * 0.2, y - slab - 0.1, y - (s ? 0.004 : 0), 'zZtb'))
  unseen(box('metal', '', x0, x1, z0, z1, y - slab, y))
  for (let i = 0; i < 7; i++) { const z = -17 + i * 9.4; blocks.push(drum('formwork', '#c2c1b3', x0 + 0.5, z, 0.3, 0, y - slab), drum('pooltile', '#4e6f78', x0 + 0.5, z, 0.34, 0, 1.2)) }
  stairs('z', z0 - 0.2, -1, from, x1, y, steps, run, [from]); stairs('z', z1 + 0.2, 1, from, x1, y, steps, run, [from])
  RAILS.push({ a: [x0 - 0.1, z0 - 0.1], b: [x0 - 0.1, head - 1.05], y }, { a: [x0 - 0.1, head + 1.05], b: [x0 - 0.1, z1 + 0.1], y }, { a: [x0 - 0.1, z0 - 0.1], b: [from, z0 - 0.1], y }, { a: [x0 - 0.1, z1 + 0.1], b: [from, z1 + 0.1], y })
  // A counter with a hatch to it, where tea was
  blocks.push(box('pooltile', '#9fb0a6', 58.9, 59.5, 17.6, 28.4, 0, 1.02, 'xXzZ'), box('wood', '#a98f6c', 58.75, 59.62, 17.5, 28.5, 1.02, 1.08), box('pooltile', '#c6cdbf', x1 - 0.06, x1, 16.8, 29.4, 0, 2.2, 'xt'), box('wood', '#9b8362', x1 - 0.5, x1 - 0.06, 18, 28.2, 0.86, 0.92), box('formwork', '#a5a295', x1 - 0.46, x1 - 0.06, 18.2, 28, 0, 0.86, 'xzZ')); for (const y0 of [1.55, 1.95]) blocks.push(box('wood', '#9b8362', x1 - 0.34, x1 - 0.06, 18.4, 27.8, y0, y0 + 0.04))
}
// The way in
{
  const { x0, x1, z0, z1, high, top, steps, run, stair } = FOYER, IN = '#c3bda9'
  flat('ceiling', '#a8a698', x0, x1, z0, z1, high, { down: true }); flat('pooltile', '#aeb3a3', x0 - 0.4, x1 + 0.4, z0 - 0.4, z1, top); unseen(box('metal', '', x0 - 0.4, x1 + 0.4, z0 - 0.4, z1, high, top))
  blocks.push(box('formwork', '#b7b8ac', x0 - 0.4, x1 + 0.4, z0 - 0.4, z0 - 0.02, high - 0.5, top + 0.02, 'zZxXtb')); for (const s of [-1, 1]) { const at = s < 0 ? x0 - 0.2 : x1 + 0.2; wall('brick', '#b8ad9b', 'z', at, z0 - 0.02, z1, 0, top + 0.004, 0.4, [], 'xXz'); wall('pooltile', '#4e6f78', 'z', at - s * 0.02, z0, z1, 0, 1.1, 0.4, [], s < 0 ? 'Xt' : 'xt') }
  wall('plaster', IN, 'x', z1 - 0.06, x0, x1, 0, high, 0.12, [], 'z'); for (const x of [-9, -3, 3, 9]) blocks.push(box('formwork', '#c2c1b3', x - 0.24, x + 0.24, z0 - 0.34, z0 + 0.14, 0, high - 0.5, 'xXzZ'), box('pooltile', '#4e6f78', x - 0.27, x + 0.27, z0 - 0.37, z0 + 0.17, 0, 1.1, 'xXzZt'))
  // Three pairs of doors with chains through the handles, and what was nailed over them
  for (const x of [-4.4, 0, 4.4]) { blocks.push(box('metal', '#5e6e6c', x - 1.5, x + 1.5, z1 - 0.2, z1 - 0.12, 0, 2.62, 'zxXt')); for (const s of [-1, 1]) blocks.push(box('painted', '#7d3c30', x + s * 0.7 - 0.66, x + s * 0.7 + 0.66, z1 - 0.25, z1 - 0.2, 0.06, 2.5, 'zxXt')) }
  for (const [x, y, w] of [[-4.5, 0.9, 1.7], [-4.2, 1.7, 1.75], [0.1, 1.25, 1.7], [4.3, 0.75, 1.7], [4.5, 1.35, 1.8], [4.4, 2, 1.65]] as const) blocks.push(box('plank', '#9c8a6c', x - w, x + w, z1 - 0.3, z1 - 0.25, y - 0.11, y + 0.11))
  // Tickets on one side, and things with the name of the place on them on the other
  blocks.push(box('pooltile', '#9fb0a6', 8, 8.7, 51, 57.4, 0, 1.04, 'xXzZ'), box('wood', '#a98f6c', 7.86, 8.84, 50.9, 57.5, 1.04, 1.1), box('pooltile', '#9fb0a6', 8.7, x1, 51, 51.6, 0, 1.04, 'zZ'), box('wood', '#a98f6c', 8.84, x1, 50.9, 51.7, 1.04, 1.1))
  for (const x of [-13, -10.2]) blocks.push(box('wood', '#94805f', x - 0.9, x + 0.9, 52.3, 53.1, 0, 0.86, 'xXzZ'), box('wood', '#a98f6c', x - 0.98, x + 0.98, 52.2, 53.2, 0.86, 0.91))
  stairs('x', x0 - 0.4, -1, stair, z1, top, steps, run, [stair]); stairs('x', x1 + 0.4, 1, stair, z1, top, steps, run, [stair])
  RAILS.push({ a: [x0 - 0.3, z0 - 0.3], b: [x1 + 0.3, z0 - 0.3], y: top }, { a: [x0 - 0.3, z0 - 0.3], b: [x0 - 0.3, stair], y: top }, { a: [x1 + 0.3, z0 - 0.3], b: [x1 + 0.3, stair], y: top })
}
/** Turnstiles, which still turn if anybody leans on one */
export const TURNSTILES = [-5.6, -4, -2.4, -0.8, 0.8, 2.4, 4, 5.6] as const
for (const x of TURNSTILES) blocks.push(box('metal', '#8d9a96', x - 0.14, x + 0.14, 50.2, 51.3, 0, 0.98, 'xXzZt'))
// Under the bucket
export const TOADSTOOLS = [{ x: 44.6, z: 25, high: 2.7, r: 1.5 }, { x: 54.2, z: 33.8, high: 3.1, r: 1.7 }, { x: 45.4, z: 33.6, high: 2.2, r: 1.15 }] as const
{
  const { x, z, deck, half: h, axle } = SPLASH, reach = 3.9
  blocks.push(box('grate', '#c9bfae', x - h, x + h, z - h, z + h, deck - 0.05, deck, 't')); for (const s of [-1, 1]) blocks.push(box('tread', '#b7aea2', x - h, x + h, z + s * h - 0.07, z + s * h + 0.07, deck - 0.3, deck - 0.052, 'zZb'), box('tread', '#b7aea2', x + s * h - 0.07, x + s * h + 0.07, z - h, z + h, deck - 0.3, deck - 0.054, 'xXb'))
  for (const a of [-1, 1]) for (const b of [-1, 1]) blocks.push({ ...drum('rust', '#c9d2c8', x + a * h, z + b * h, 0.12, 0, deck + 1.1), faces: 'ot' }, drum('bunker', '#bdb8ab', x + a * h, z + b * h, 0.26, 0, 0.14))
  for (const s of [-1, 1]) blocks.push({ ...drum('rust', '#c9d2c8', x + s * 1.75, z, 0.13, deck, axle + 0.16), faces: 'ot' })
  const n = 10; for (let i = 0; i < n - 1; i++) blocks.push(box('tread', i % 3 ? '#d6cec2' : '#beb6aa', x - h - (i + 1) * reach / n, x - h - i * reach / n + 0.02, z - 0.8, z + 0.8, deck * (1 - (i + 1) / n) - 0.05, deck * (1 - (i + 1) / n), 'txXzZ'))
  for (const s of [-1, 1]) { BANISTERS.push({ from: [x - h - reach, 0, z + s * 0.82], to: [x - h, deck, z + s * 0.82] }); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; unseen({ x: x - h - reach * (1 - t), z: z + s * 0.82, hx: reach / 12, hz: 0.035, bottom: deck * t + 0.6, top: deck * t + 1.06 }) } }
  RAILS.push({ a: [x + h, z - h], b: [x + h, z + h], y: deck }, { a: [x - h, z - h], b: [x + h, z - h], y: deck }, { a: [x - h, z + h], b: [x + h, z + h], y: deck }, { a: [x - h, z - h], b: [x - h, z - 0.82], y: deck }, { a: [x - h, z + 0.82], b: [x - h, z + h], y: deck })
  unseen({ x, z, hx: 1.1, hz: 1.1, round: true, bottom: axle - 1, top: axle + 1 })
  for (const t of TOADSTOOLS) { blocks.push({ ...drum('painted', '#c9c2ac', t.x, t.z, 0.17, 0, t.high), faces: 'o' }, { ...drum('bunker', '#a9b4ae', t.x, t.z, 0.34, 0, 0.1) }); unseen({ x: t.x, z: t.z, hx: t.r * 0.94, hz: t.r * 0.94, round: true, bottom: t.high - 0.12, top: t.high + 0.28 }); unseen({ x: t.x, z: t.z, hx: t.r * 0.6, hz: t.r * 0.6, round: true, bottom: t.high, top: t.high + 0.6 }) }
}
for (const { a, b, y } of RAILS) for (const h of [0.52, 1.02]) unseen({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, hx: 0.035, hz: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), bottom: y + h - 0.04, top: y + h + 0.03 })

const DUCK = { x: 55.4, z: 23.6, deg: 220, size: 6.6 } as const
// ---- Things left behind ------------------------------------------------------------------------
const OVER = [Math.PI / 2, 0] as const, BACK = [-Math.PI / 2, 0] as const, SIDE = [0, Math.PI / 2] as const
const put = (sheet: Sheet, k: PropKind, x: number, y: number, z: number, deg = 0, tip?: readonly [number, number], size?: number) => { props.push({ sheet, k, x, y, z, yaw: deg * D, ...(tip && { tip }), ...(size && { size }) }) }
{
  const r = dice(20877), spin = () => r() * 360
  // Three rows of lockers and what was in them
  const row = (x: number, z: number, deg: number, n: number, dx: number, dz: number, skip: readonly number[] = []) => { for (let i = 0; i < n; i++) if (!skip.includes(i)) put('silo', (['locker', 'lockerB', 'lockerOpen', 'lockerB', 'locker', 'locker', 'lockerOpen'] as const)[Math.floor(r() * 7)], x + dx * i, 0, z + dz * i, deg + (r() - 0.5) * 2) }
  row(-5.2, 32, 90, 12, 0, 0.44, [4, 5]); row(5.2, 33.2, -90, 11, 0, 0.44, [7]); row(-4.4, 42.65, 180, 19, 0.46, 0, [6, 7, 13]); row(6.4, 34.24, 180, 15, 0.46, 0, [3]); row(6.2, 27.4, 0, 6, 0.46, 0); row(-16.6, 32, 90, 3, 0, 0.44); row(6, 35, 0, 12, 0.46, 0, [8])
  put('silo', 'locker', -1.7, 0, 35.4, 24, OVER); put('silo', 'lockerB', 9.6, 0, 37.8, 70, OVER)
  for (const [x, z, k] of [[3.1, 30.2, 'suitcase'], [-2.8, 40.2, 'trashbag'], [12.4, 31.6, 'trashbag'], [15.8, 33.4, 'bin'], [-15.9, 28.2, 'bin'], [2.4, 41.6, 'wetfloor'], [-7.2, 40, 'wetfloor'], [-13.4, 32.2, 'carton'], [7, 40.6, 'stool']] as const) put('mall', k, x, 0, z, spin(), k === 'wetfloor' && x < 0 || k === 'stool' ? SIDE : undefined)
  for (const [x, z] of [[-9, 36], [-13, 38.4], [-6.8, 34.6], [1.2, 28.6], [-3.2, 36.4], [8.6, 32.6], [14.6, 40.2], [11.4, 39.4], [-11.2, 40.4]]) put('mall', r() < 0.4 ? 'ceilingTileBroken' : 'rubbleSmall', x, 0, z, spin(), undefined, 0.5 + r() * 0.35)
  put('mall', 'cables', -9.6, 3.1, 37, 40); put('mall', 'cables', 3.4, 3.1, 36.4, 100); put('mall', 'cagelight', 0, 3.1, 34.8, 90); put('mall', 'cagelight', -11.2, 3.1, 37.2, 0); put('mall', 'cagelight', 11.2, 3.1, 37.4, 0); put('mall', 'cagelight', 11, 3.1, 30.8, 0); put('mall', 'cagelight', -11.2, 3.1, 30.4, 0)
  put('mall', 'vineShort', -16.2, 3.05, 30.1, 0); put('mall', 'vineShort', 7, 2.7, 26.9, 90, undefined, 0.8)
  // The shack: whatever the last shift did not clear up
  put('mall', 'register', -30.7, 1.05, 11.2, 100); put('beach', 'tiki', -29.2, 0, 9.6, 70); put('beach', 'tiki', -29.1, 0, 16.3, 110); put('beach', 'cooler', -34.6, 0, 15.8, 4); put('beach', 'barstool', -29.3, 0, 11.6, 0); put('beach', 'barstool', -29.1, 0, 13, 40, SIDE); put('beach', 'barstool', -28.6, 0, 14.3, 0); put('mall', 'shelving', -36.5, 0, 12, 90); put('beach', 'can', -30.6, 1.05, 12.8); put('beach', 'can', -30.8, 1.05, 14.6, 0, SIDE); put('beach', 'bowl', -30.6, 1.05, 14, 0); put('beach', 'crate', -35.9, 0, 9.7, 12); put('beach', 'crate', -35.9, 0.25, 9.7, 24); put('beach', 'crate', -32.5, 0, 9.6, 80); put('mall', 'chalkboard', -28.2, 0, 8.4, 60); put('mall', 'trashbag', -33.4, 0, 16, 0); put('beach', 'pendant', -33.4, 2.7, 12.6)
  // The pump house
  put('silo', 'compressor', 36.6, 0, -14, 10); put('silo', 'drum', 31.6, 0, -13.2, 0); put('silo', 'drumRed', 32.4, 0, -13.1, 30); put('silo', 'cabinetWide', 37.6, 0, -16.8, -90); put('silo', 'fusebox', 37.94, 1.5, -15.6, -90); put('silo', 'toolbox', 33.2, 0, -15.4, 40); put('silo', 'jerrycan', 31.5, 0, -14.1, 10); put('silo', 'pipeA', 33, 3, -17, 0); put('silo', 'pipeA', 35.2, 3, -17, 0); put('silo', 'cables', 34.2, 3, -15.4, 20)
  // Planting that got out of hand
  const bed = (b: typeof BEDS[number], n: number, tall: readonly PropKind[]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r() * 0.8, q = (b.r - 0.5) * Math.sqrt(0.15 + r() * 0.85), k = tall[Math.floor(r() * tall.length)]; put(['palm', 'aroid', 'calathea', 'anthurium'].includes(k) ? 'beach' : 'mall', k, b.x + Math.sin(a) * q, b.high - 0.12, b.z + Math.cos(a) * q, spin(), undefined, 0.85 + r() * 0.7) } }
  for (const [i, b] of BEDS.entries()) { bed(b, Math.round(b.r * (i < 4 ? 5 : 4.4)), i < 4 ? ['aroid', 'fern', 'calathea', 'nettle', 'shrub', 'palm', 'fern'] : ['nettle', 'shrub', 'fern', 'nettle', 'shrubSmall', 'weed', 'palm']); if (i < 4 || i > 6) put('beach', 'palm', b.x, b.high - 0.1, b.z, spin(), undefined, 1.35 + r() * 0.5) }
  for (let i = 0; i < 4; i++) { const b = BEDS[i]; for (let k = 0; k < 3; k++) { const a = spin() * D; put('mall', 'floorVine', b.x + Math.sin(a) * (b.r + 0.5), 0.01, b.z + Math.cos(a) * (b.r + 0.5), spin(), undefined, 0.8 + r() * 0.5) } }
  // Down through the hole in the roof, and in at the windows
  for (let i = 0; i < 17; i++) { const a = i * 21.4 + r() * 9; put('mall', i % 3 ? 'vineLong' : 'vineShort', Math.sin(a * D) * (HALL.dome.r - 0.15), HALL.dome.foot - 0.3 - r() * 0.7, HALL.dome.z + Math.cos(a * D) * (HALL.dome.r - 0.15), a + 90, undefined, 0.9 + r() * 0.6) }
  for (const [x, z, deg] of [[-20.89, -49, 90], [-20.89, -36.4, 90], [20.89, -42.6, -90], [20.89, -33, -90]] as const) put('mall', 'wallVine', x, 2.5 + r(), z, deg, undefined, 0.9); put('mall', 'wallVine', -6, 3.6, -26.1, 180, undefined, 0.9); put('mall', 'wallVine', -8, 4, -58.9, 0); put('mall', 'wallVine', 9, 3.4, -58.91, 0, undefined, 0.85)
  for (const [x, z, deg] of [[-39.88, -14, 90], [-39.88, 10, 90], [-39.88, 22, 90], [-39.88, 46, 90]] as const) put('mall', 'wallVine', x, 1.4 + r() * 0.8, z, deg, undefined, 1 + r() * 0.3); for (const [x, z, deg] of [[-33.4, 59.88, 180], [26.4, 59.88, 180], [38, 59.88, 180], [-31, -29.88, 0], [31, -29.88, 0], [51, -29.88, 0], [-9, 26.45, 180]] as const) put('mall', 'wallVine', x, 1.5 + r() * 0.5, z, deg, undefined, 0.95)
  // Up on the gallery, and down through the lights in the roof
  for (const [y, z] of [[6.4, -4], [6.2, 16], [6.5, 34]] as const) put('mall', 'wallVine', 61.88, y, z, -90)
  LIGHTS.at.forEach((x, k) => { for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, bay = Math.floor(r() * 40); if (paneGone(k, bay, s) || i < 4) put('mall', i % 3 ? 'vineLong' : 'vineShort', x + s * (LIGHTS.half - 0.03), PARK.roof - 0.1 + r() * 0.3, LIGHTS.from + 1 + bay * LIGHTS.bay, spin(), undefined, 1 + r() * 0.7) } })
  // Up through the paving wherever there is a crack, thickest along the walls. Never on a way through, and not on the new tiles, which somebody laid properly.
  const clear = (x: number, z: number) => !wetAt(x, z) && Math.hypot(x, z) > 7 && x < 40 && !(x > -23 && x < 23 && z > 47) && !(x > -17.8 && x < 17.8 && z > 26 && z < 44) && !(x > HALL.x0 - 0.6 && x < HALL.x1 + 0.6 && z < -25.2) && !(x > -38 && x < -29 && z > 8 && z < 17.4) && !(x > 30.4 && x < 38.6 && z > -20 && z < -12) && !BEDS.some(b => Math.hypot(x - b.x, z - b.z) < b.r + 0.25)
  for (let i = 0; i < 430; i++) { const edge = r() < 0.6, s = r(), x = edge && s < 0.5 ? -39.4 + r() ** 2 * 5 : -39 + r() * 78, z = edge && s >= 0.5 ? (s < 0.72 ? -29.4 + r() ** 2 * 4 : 59.2 - r() ** 2 * 3) : -29 + r() * 87; if (!clear(x, z)) continue; const k = (['weed', 'weed', 'weedSmall', 'nettle', 'nettleSmall', 'fernSmall', 'weed', 'shrubSmall', 'twig', 'fern'] as const)[Math.floor(r() * 10)]; put('mall', k, x, 0, z, spin(), undefined, 0.85 + r() * (edge ? 1 : 0.7)) }
  for (const [x, z, s] of [[-37.4, -26, 1.5], [-22.8, -28, 1.2], [36.8, -28.4, 1.6], [24, -28.4, 1.2], [-38, 38, 1.7], [-37, -3, 1.3], [-39, -12, 1.4], [-38.4, 27, 1.5], [-38.6, 47.6, 1.4], [-20.4, 58.8, 1.3], [33, 58.8, 1.5], [-10, 44.4, 1.2], [8, 44.4, 1.1]]) { put('mall', 'shrub', x, 0, z, spin(), undefined, s); put('mall', 'fern', x + 0.7, 0, z + 0.5, spin(), undefined, s); put('mall', 'nettle', x - 0.6, 0, z + 0.4, spin(), undefined, s) }
  // Bins, bags, one shoe
  for (const [sheet, k, x, z, deg, tip] of [['mall', 'bin', 22.4, 24.4, 10], ['mall', 'bin', -20.6, 24, 60, SIDE], ['mall', 'bin', -26.4, -8.6, 0], ['mall', 'trashbag', -21.6, 24.6, 30], ['mall', 'wetfloor', 6.4, 9.2, 20], ['mall', 'wetfloor', -5.2, -28.4, 200, SIDE], ['beach', 'cooler', 26.6, 13.4, 30], ['beach', 'boardA', 31.6, 19.2, 80, BACK], ['beach', 'boardC', -12.8, 9.6, 200, OVER], ['mall', 'suitcase', 31.4, 24.2, 70, OVER], ['mall', 'cart', 24.4, 27.4, 120], ['mall', 'mallBench', 20.6, 25.6, 180], ['mall', 'mallBench', -22.6, 26.6, 170], ['mall', 'mallBench', -27.6, 2.6, 80], ['mall', 'mallBench', 28.6, -4.8, -80, BACK], ['mall', 'cart', -7.6, -22.6, 40, SIDE], ['mall', 'duck', -3.8, 9.4, 40], ['silo', 'boots', 13.6, 25.4, 20]] as const) put(sheet, k, x, 0, z, deg, tip)
  for (const [x, z] of [[-10.4, -29], [6.6, -28.6], [19.4, -40.4], [-19.4, -43.2], [3, -29.6], [-16.8, -30], [12.8, -30.4]]) put('mall', 'rubbleSmall', x, 0, z, spin(), undefined, 0.6 + r() * 0.4)
  put('mall', 'rubbleBig', -8.6, 0, -29.4, 40, undefined, 0.8); put('mall', 'rubbleBig', 18.9, 0, -45.4, 100, undefined, 0.75); put('beach', 'lifebuoy', -20.93, 1.6, -42.8, 90); put('beach', 'lifebuoy', 20.93, 1.6, -36.2, -90); put('mall', 'bin', -20, 0, -27.2, 40); put('mall', 'cables', -17.6, 7.05, -40, 0, undefined, 1.2); put('mall', 'cables', 17.6, 7.05, -50, 60, undefined, 1.3)
  // Under the gallery: lockers, tea, and somewhere to sit with it
  for (let i = 0; i < 16; i++) if (i !== 5 && i !== 6) put('silo', (['locker', 'lockerB', 'locker', 'lockerOpen'] as const)[i % 4], 61.68, 0, -6.4 + i * 0.44, -90 + (r() - 0.5) * 2)
  for (const [z, deg] of [[-4.6, 90], [-1.4, 90]]) put('mall', 'mallBench', 60, 0, z, deg); put('silo', 'bin', 61.4, 0, 1.6, -90)
  for (const [i, z] of [18.6, 20.4, 22.2, 24.4, 26.6].entries()) put('beach', 'barstool', 58.1 - r() * 0.2, 0, z, spin(), i === 3 ? SIDE : undefined)
  put('mall', 'register', 59.2, 1.08, 19.2, 95); put('mall', 'can', 59.15, 1.08, 22.6); put('beach', 'bowl', 59.2, 1.08, 24.6); put('mall', 'can', 59.3, 1.08, 26.9); put('mall', 'telly', 61.66, 0.92, 19.4, -90); put('mall', 'can', 61.7, 1.59, 21.2); put('mall', 'can', 61.72, 1.59, 21.5); put('mall', 'can', 61.7, 1.99, 24.4); put('mall', 'carton', 61.7, 0.92, 26.6, 80); put('beach', 'cooler', 61.3, 0, 30.8, -90); put('beach', 'pendant', 59.2, GALLERY.y - 0.36, 20.6); put('beach', 'pendant', 59.2, GALLERY.y - 0.36, 25.4); put('mall', 'chalkboard', 57.6, 0, 30, -70)
  for (const [x, z] of [[59.6, 34.6], [59.7, 38.4]]) { put('mall', 'table', x, 0, z, spin()); for (const [a, k] of [[20, 0], [150, 0], [265, 1]]) put('mall', 'chair', x + Math.sin(a * D) * 1.05, 0, z + Math.cos(a * D) * 1.05, a + 180 + (r() - 0.5) * 30, k && z > 36 ? SIDE : undefined) }
  for (const [k, z, deg] of [['boardA', -11.6, -90], ['boardB', -12.3, -90], ['boardC', -13, -90]] as const) put('beach', k, 61.7, 0, z, deg, [-0.1, 0]); put('beach', 'lifebuoy', 61.92, 1.5, -15, -90); put('beach', 'lifebuoy', 61.92, 1.5, -16.4, -90)
  // Up on it
  for (const [z, deg] of [[-14, -90], [-3.4, -90], [6, -90], [13, -90], [24.6, -90], [32, -90]] as const) put('mall', 'mallBench', 60.6, GALLERY.y, z, deg); for (const [x, z] of [[58, -18.6], [61.2, 9.6], [58, 40.6], [61.2, 28.6]]) { put('mall', 'trough', x, GALLERY.y, z, x < 59 ? 0 : 90); put('beach', 'aroid', x, GALLERY.y + 0.36, z, spin(), undefined, 0.9 + r() * 0.3) }
  put('mall', 'trashbag', 61.3, GALLERY.y, -7.4, 40); put('beach', 'cooler', 58.2, GALLERY.y, 20.2, 20); put('mall', 'can', 60.3, GALLERY.y, 12.2, 0, SIDE); put('mall', 'suitcase', 59.6, GALLERY.y, 36.8, 60, OVER)
  // Tables outside the hatch, in what were rows
  for (const [x, z, over] of [[29, 45.6, 0], [35, 46.4, 0], [46.4, 45, 0], [52.6, 46.6, 1], [30.4, 52.4, 1], [36, 53.6, 0], [46, 52, 0], [52.8, 54, 0]] as const) { put('mall', 'table', x, 0, z, spin(), over ? SIDE : undefined); for (let i = 0; i < 4; i++) { const a = i * 90 + 30 + r() * 24, far = over ? 1.5 : 1.08; if (r() < 0.2) continue; put('mall', 'chair', x + Math.sin(a * D) * far, 0, z + Math.cos(a * D) * far, a + 180 + (r() - 0.5) * 40, over && i < 2 ? SIDE : undefined) } if (!over && r() < 0.7) put('mall', 'can', x + 0.2, 1, z - 0.1) }
  // The way in: something to queue for, and something to take home
  put('mall', 'register', 8.35, 1.1, 52.6, -90); put('mall', 'register', 8.35, 1.1, 55.6, -86); put('silo', 'swivel', 9.8, 0, 52.8, 100); put('silo', 'swivel', 10.2, 0, 55.4, 60, SIDE); put('mall', 'chalkboard', 6.9, 0, 50.4, 200); put('mall', 'shelf', 14.8, 0, 54.4, -90); put('mall', 'wetfloor', -2.4, 0, 53, 30); put('mall', 'bin', -7, 0, 59.4, 180); put('mall', 'mallBench', 5.6, 0, 47, 180); put('mall', 'mallBench', -5.8, 0, 47, 180)
  for (const [x, k, s] of [[-13.6, 'duck', 1], [-13.1, 'duck', 1], [-12.6, 'duck', 1.1], [-10.8, 'duck', 1], [-10.2, 'duck', 1.2], [-9.7, 'duck', 1]] as const) put('mall', k, x, 0.91, 52.6 + r() * 0.2, 160 + r() * 40, undefined, s); put('mall', 'rack', -14.4, 0, 50.2, 90); put('mall', 'cubbies', -14.76, 0, 56, 90); put('beach', 'basket', -11.8, 0, 54.4, 20); put('mall', 'duck', -8.4, 0, 53.6, 70, SIDE); for (const x of [-7.5, 0, 7.5]) put('mall', 'cagelight', x, FOYER.high, 54, 0)
  // On top of it
  for (const [x, z] of [[-12.6, 49.6], [0, 49.4], [12.6, 49.6]]) { put('mall', 'trough', x, FOYER.top, z, 0); put('beach', 'aroid', x - 0.2, FOYER.top + 0.36, z, spin(), undefined, 1); put('mall', 'fern', x + 0.3, FOYER.top + 0.4, z, spin()) } put('mall', 'mallBench', -5.4, FOYER.top, 58.8, 180); put('mall', 'mallBench', 5.4, FOYER.top, 58.8, 180); put('mall', 'suitcase', 9.8, FOYER.top, 57.6, 30)
  // The duck. It was in all the photographs.
  put('mall', 'duck', DUCK.x, 0, DUCK.z, DUCK.deg, undefined, DUCK.size)
  // Round the tubs
  put('mall', 'mallBench', -29.6, 0, 58.9, 180); put('beach', 'palm', -37, 0.5, 56.6, 40, undefined, 1.6); put('beach', 'cooler', -23.4, 0, 53.2, 70); put('mall', 'wetfloor', -29.2, 0, 52.4, 120)
  // On the tower
  for (const [x, y, z, k] of [[-3.7, 3.8, 3.6, 'bin'], [3.6, 7.6, -3.7, 'trashbag'], [-1.2, 11.4, 3.4, 'can'], [-3.6, 15.2, -3.4, 'suitcase'], [3.2, 11.4, -2.6, 'can']] as const) put('mall', k, x, y, z, spin()); put('mall', 'vineLong', 4.2, 7.5, -4.2, 0, undefined, 1.1); put('mall', 'vineLong', -4.2, 11.3, 4.2, 90, undefined, 1.2); put('mall', 'vineShort', -4.4, 3.7, -1.4, 40); put('mall', 'vineLong', 0.2, 15.1, 4.4, 0, undefined, 0.9)
}

/** Six feet tall, and looking at the lagoon */
unseen({ x: DUCK.x, z: DUCK.z, hx: 0.62, hz: 0.85, yaw: DUCK.deg * D, bottom: 0, top: 1.2 }); unseen({ x: DUCK.x + Math.sin(DUCK.deg * D) * 0.35, z: DUCK.z + Math.cos(DUCK.deg * D) * 0.35, hx: 0.42, hz: 0.42, round: true, bottom: 1.2, top: 1.85 })

// ---- What still works --------------------------------------------------------------------------
/** Not much. One transformer never got switched off. */
const lamp = (x: number, y: number, z: number, power: number, flicker = 0, colour = '#ffb876', kind: Lamp['kind'] = 'cage'): Lamp => ({ x, y, z, colour, power, kind, flicker })
/** The big lamps on the trusses, those of them that light */
export const HIGH_BAYS: readonly P[] = [[-29, -8], [-27, 40], [9, 16], [31, -20], [50.5, 4], [47, 40]]
/** The lamps that need something to be on, and where that is */
export const BRACKETS: readonly (readonly [x: number, y: number, z: number, onX: number, onZ: number])[] = [[4.6, 6.6, 4.7, 4.3, 4.3], [-4.6, 14.1, -4.7, -4.3, -4.3], [4.2, 17.7, -4.2, 4.3, -4.3], [-4.6, 10.2, 4.7, -4.3, 4.3], [-13.4, 3.4, -25.3, -13.4, -25.5], [15.3, 3.4, -25.3, 15.3, -25.5], [-20.7, 4.6, -49.2, -21, -49.2], [20.7, 4.6, -39.4, 21, -39.4], [0, 5, -58.7, 0, -59], [0, 2.75, 26, 0, 26.55], [34.4, 2.6, -15.6, 34.4, -15.6], [41.1, 4.4, -8, 40.8, -8], [39.9, 4.4, 4, 40.2, 4], [41.1, 4.4, 28, 40.8, 28], [39.9, 4.4, 40, 40.2, 40], [41.1, 4.4, 52, 40.8, 52], [59.6, 3.8, -12, 59.6, -12], [59.6, 3.8, 2.4, 59.6, 2.4], [59.6, 3.8, 36.4, 59.6, 36.4], [-39.4, 4.2, 40, -39.55, 40], [-39.4, 4.2, 52, -39.55, 52], [-39.4, 4.2, 4, -39.55, 4], [61.4, 7, 28, 61.55, 28], [61.4, 7, -8, 61.55, -8]]
const lampList: Lamp[] = [
  lamp(0, 2.55, 34.8, 6.5), lamp(-11.2, 2.55, 37.2, 5.5, 0.6, '#d3e0c4'), lamp(11.2, 2.55, 37.4, 4.4), lamp(11, 2.55, 30.8, 3.4, 0.7), lamp(-11.2, 2.55, 30.4, 3.6),
  lamp(0, 2.75, 26, 7), lamp(-33.4, 1.4, 12.6, 3.4, 0, '#ffa45c'), lamp(34.4, 2.6, -15.6, 4.2, 0.5, '#cfe0c8'), lamp(4.6, 6.6, 4.7, 6), lamp(-4.6, 14.1, -4.7, 6.5), lamp(4.2, 17.7, -4.2, 5, 0.6), lamp(-4.6, 10.2, 4.7, 5),
  lamp(-13.4, 3.4, -25.3, 6.5), lamp(15.3, 3.4, -25.3, 4.4, 0.5), lamp(-20.7, 4.6, -49.2, 7), lamp(20.7, 4.6, -39.4, 6.5), lamp(0, 5, -58.7, 6, 0.4, '#cfe0d4'), lamp(24.6, 3.6, 22.8, 7.5), lamp(-26.6, 3.6, -16.6, 7.5, 0.35), lamp(-22.4, 3.6, 30, 6),
  // On the columns, along under the gallery, and in at the doors
  lamp(41.1, 4.4, -8, 8), lamp(39.9, 4.4, 4, 7), lamp(41.1, 4.4, 28, 8), lamp(39.9, 4.4, 40, 6, 0.5), lamp(41.1, 4.4, 52, 7), lamp(59.6, 3.8, -12, 6, 0, '#d3e0c4'), lamp(59.6, 3.8, 2.4, 5, 0.6, '#d3e0c4'), lamp(59.2, 2.95, 20.6, 4.5, 0, '#ffa45c', 'bare'), lamp(59.2, 2.95, 25.4, 4.5, 0, '#ffa45c', 'bare'), lamp(59.6, 3.8, 36.4, 5),
  lamp(-7.5, 3.3, 54, 6), lamp(0, 3.3, 54, 6, 0.7), lamp(7.5, 3.3, 54, 6), lamp(-39.4, 4.2, 40, 7), lamp(-39.4, 4.2, 52, 6, 0.4, '#d3e0c4'), lamp(-39.4, 4.2, 4, 6), lamp(61.4, 7, 28, 6), lamp(61.4, 7, -8, 5, 0.5),
  // Up under the roof: six of the forty
  ...HIGH_BAYS.map(([x, z]) => lamp(x, RIG.low - 0.93, z, 34, 0, '#cfdfd8', 'bare')),
]
/** Lamps on posts of their own, out in the yard */
export const POSTS: readonly P[] = [[24.6, 22.8], [-26.6, -16.6], [-22.4, 30]]
for (const [x, z] of POSTS) blocks.push({ ...drum('rust', '#c6bcb0', x + 0.34, z, 0.07, 0, 3.9), faces: 'o' })
/** Loungers, some the right way up, and the ones that ended up in the water. `lean` is how far over it is. */
export const LOUNGERS: readonly { x: number; y: number; z: number; deg: number; lean?: readonly [number, number]; tint: 0 | 1 | 2; afloat?: boolean }[] = [
  { x: -19.2, y: 0, z: -46.6, deg: 84, tint: 0 }, { x: -19.1, y: 0, z: -40, deg: 96, tint: 1 }, { x: 19.2, y: 0, z: -48.4, deg: -88, tint: 0 }, { x: 18.6, y: 0, z: -30.4, deg: 40, lean: [0, Math.PI], tint: 2 }, { x: -6.6, y: WATER - 0.02, z: -39.6, deg: 130, lean: [0.1, Math.PI - 0.12], tint: 0, afloat: true }, { x: 8.4, y: WATER - 0.05, z: -50.2, deg: 20, lean: [0.35, 0.2], tint: 1, afloat: true }, { x: -11.2, y: WATER - 0.04, z: -51.6, deg: 74, lean: [-0.14, Math.PI + 0.16], tint: 2, afloat: true },
  { x: 25.8, y: 0, z: 10.6, deg: 200, tint: 0 }, { x: 27.6, y: 0, z: 10.8, deg: 188, tint: 1 }, { x: 29.6, y: 0, z: 11.6, deg: 160, lean: [0, Math.PI / 2], tint: 0 }, { x: 31.8, y: 0, z: 14.6, deg: 250, tint: 2 }, { x: -7.6, y: 0, z: 9.4, deg: 30, tint: 1 }, { x: 5.4, y: 0, z: -10.8, deg: 160, tint: 0 }, { x: 7.4, y: 0, z: -11.2, deg: 190, lean: [0, Math.PI], tint: 1 }, { x: -29, y: 0, z: -4.6, deg: 100, tint: 0 }, { x: -29.4, y: 0, z: -1.6, deg: 70, tint: 2 },
  { x: 43.2, y: 0, z: -11.6, deg: 20, tint: 1 }, { x: 45.2, y: 0, z: -12.8, deg: 14, tint: 1 }, { x: 47.2, y: 0, z: -13.2, deg: 6, tint: 2 }, { x: 55.6, y: 0, z: 15.4, deg: 200, tint: 0 }, { x: 45.4, y: 0, z: 16.4, deg: 164, tint: 2 }, { x: 43.2, y: 0, z: 15.4, deg: 150, lean: [0, Math.PI], tint: 0 }, { x: 52.2, y: WATER - 0.03, z: -3.4, deg: 60, lean: [0.12, 0.16], tint: 0, afloat: true },
  { x: -9, y: FOYER.top, z: 53.4, deg: 190, tint: 0 }, { x: -6.8, y: FOYER.top, z: 53.2, deg: 176, tint: 1 }, { x: 4.4, y: FOYER.top, z: 53.6, deg: 185, tint: 2 }, { x: -29.6, y: 0, z: 48.4, deg: 160, tint: 1 }, { x: -36.4, y: 0, z: 48, deg: 200, tint: 0 },
]
for (const l of LOUNGERS) if (!l.afloat && !l.lean) unseen({ x: l.x, z: l.z, hx: 0.3, hz: 0.85, yaw: l.deg * D, bottom: l.y, top: l.y + 0.34 })
/** Where the lifeguard sat. One of its legs is through the tiles, and all of it is on its way over. */
export const GUARD = { x: 8.6, z: -44.6, deg: 200, lean: 0.36, tall: 3.4 } as const
unseen({ x: GUARD.x, z: GUARD.z, hx: 0.75, hz: 0.75, yaw: GUARD.deg * D, bottom: -3.8, top: -0.6 }); { const s = Math.sin(GUARD.deg * D), c = Math.cos(GUARD.deg * D); for (let i = 0; i < 4; i++) unseen({ x: GUARD.x + s * (0.5 + i * 0.27), z: GUARD.z + c * (0.5 + i * 0.27), hx: 0.55 - i * 0.05, hz: 0.5 - i * 0.05, yaw: GUARD.deg * D, bottom: -0.6 + i * 0.6, top: i * 0.6 }) }

// ---- Where a match starts ----------------------------------------------------------------------
const facing = (x: number, y: number, z: number, tx: number, tz: number): Spot => ({ x, y, z, yaw: Math.atan2(x - tx, z - tz) })
/** The Monster has the showers. Everybody else is at the top of the tower, or as far down the other end of the wave pool as there is. */
const deep = [facing(-13.6, 0, 40, -8, 38), facing(-9.2, 0, 40, -8, 34), facing(14.8, 0, 40, 8, 39)]
const high = [
  facing(-3, FLOORS[3], 2.6, 0, 0), facing(2.8, FLOORS[3], -2.8, 0, 0), facing(-2.8, FLOORS[3], -1.2, 0, 0), facing(1.8, FLOORS[3], 2.6, 0, 0),
  ...[-19, 19].flatMap(x => [-56, -53.6, -47.4, -42.6, -38.4].filter(z => !BEDS.some(b => Math.hypot(b.x - x, b.z - z) < b.r + 0.7) && !LOUNGERS.some(l => Math.hypot(l.x - x, l.z - z) < 1.3)).map(z => facing(x, 0, z, 0, -40))), ...[-12, -6, 0, 6, 12].map(x => facing(x, 2.3, -57.4, x, -40)),
  facing(-19.4, 0, -28.6, -10, -30), facing(8.6, 0, -29.2, 0, -34), facing(-3.6, FLOORS[2], 2.6, 0, 0), facing(1.2, FLOORS[2], 2.9, 0, 0), facing(-37.6, 0, -27.4, 0, 0), facing(37.4, 0, -9.6, 0, 0),
  ...[-16, -11, 3.6, 10, 18.6].map(z => facing(58.6, GALLERY.y, z, 40, z)), facing(43.6, 0, -24, 40, 0), facing(53, 0, -22, 40, 0),
]
/** Out in the rest of it, a few to a room */
const wide = ([
  [-46, -48, -60, -48], [-56, -66, -46, -76], [-98, -50, -90, -50], [-46, -30, -60, -20], [-101, 10, -90, 0], [-46, 22, -60, 14], [-44, 50, -60, 60], [-101, 90, -80, 80], [-62, 91, -70, 80], [-31, -86, -31, -70], [-37.6, -72, -36, -78],
  [-31, -44, -31, -34], [-26, -52.4, -30, -40], [11.6, -73, 0, -78], [-19, -61.8, 0, -70], [9, -63.4, 0, -70], [39, -44.6, 33, -45], [26, -33.4, 33, -45], [58.8, -57, 59, -45], [70, -46, 60, -46], [47, -39, 60, -39], [26, -90, 40, -80], [71, -72, 50, -80], [55, -65, 50, -80],
  [101.4, -47, 90, -47], [77, -57, 90, -58], [96, -93, 80, -93], [102, 14, 84, 0], [65, -26, 84, -8], [100, -24, 84, -8], [98, 24, 84, 50], [69, 61, 84, 56], [97.4, 92, 84, 60], [-19, 65.4, -10, 80], [7, 65, -10, 80], [16, 92, 18, 80], [27, 63, 42, 78], [48, 84.6, 42, 78], [59.6, 88.6, 42, 78],
] as const).map(([x, z, tx, tz]) => facing(x, 0, z, tx, tz))
/** How many of the places at the front of the list are the Monster's */
export const PARK_DEEP = deep.length

// ---- All of it, where it really is -------------------------------------------------------------
const move = <T extends { x: number; z: number }>(list: readonly T[]) => list.map(o => ({ ...o, x: o.x + PARK.x, z: o.z + PARK.z })), shift = (line: readonly P[]) => line.map(([x, z]): P => [x + PARK.x, z + PARK.z])
/** Everything from the wings goes after everything of the old building's, so that none of that moves about */
export const parkBlocks: Block[] = move([...blocks, ...WINGS.blocks]), parkPlanes: Plane[] = [...planes, ...WINGS.planes].map(p => ({ ...p, x0: p.x0 + PARK.x, x1: p.x1 + PARK.x, z0: p.z0 + PARK.z, z1: p.z1 + PARK.z, ...(p.outline && { outline: shift(p.outline) }), ...(p.cuts && { cuts: p.cuts.map(shift) }) })), parkProps: Prop[] = move([...props, ...WINGS.props])
/** How many of each of those are the old building's */
export const PARK_OLD = { blocks: blocks.length, planes: planes.length, props: props.length } as const
export const PARK_LAMPS: Lamp[] = move([...lampList, ...WINGS.lamps]), PARK_SPAWNS: Spot[] = move([...deep, ...high, ...wide])
/** Which way moonlight is going */
export const PARK_BEAM = new Vector3(-0.5, -0.78, -0.4).normalize()
/** Whether the dome still has anything in it, so far round (0 to 1, from south towards east) and so far up (0 to 1). The side the weather comes from fell in. */
export function domeGone(round: number, up: number) { const at = (round % 1 + 1) % 1, rib = Math.floor(at * HALL.dome.ribs), ragged = ((rib * 7919 + 13) % 17) / 17; return at > 0.02 && at < 0.44 ? up > 0.12 + ragged * 0.3 - 0.12 * Math.sin(at / 0.44 * Math.PI) : at < 0.52 || at > 0.95 ? up > 0.55 + ragged * 0.35 : false }
/** A place on the dome */
export const onDome = (round: number, up: number) => { const { r, tall, foot, z } = HALL.dome, a = round * Math.PI * 2, e = up * Math.PI / 2; return { x: Math.sin(a) * Math.cos(e) * r, y: foot + Math.sin(e) * tall, z: z + Math.cos(a) * Math.cos(e) * r } }
/** What the slides look like to a shadow */
export const PARK_SHADE: Solid[] = move([...[-1, 1].map((s): Solid => ({ x: -33.6, z: 12.7 + s * 2.3, hx: 4.6, hz: 2.4, bottom: 2.75, top: 3.6 })), ...RIDES.flatMap(s => s.at.flatMap((p, i): Solid[] => i % 3 === 1 ? [{ x: p.x, z: p.z, hx: s.r, hz: 0.4, yaw: Math.atan2(s.way[i].x, s.way[i].z), bottom: p.y - s.r, top: s.tube ? p.y + s.r : p.y - s.r + 0.5 }] : [])),
  // The trusses, and what stands about under the bucket
  ...TRUSSES.flatMap(z => [RIG.low, RIG.high].map((y): Solid => ({ x: 11, z, hx: 51, hz: 0.1, bottom: y - 0.1, top: y + 0.1 }))), ...TOADSTOOLS.map((t): Solid => ({ x: t.x, z: t.z, hx: t.r * 0.94, hz: t.r * 0.94, round: true, bottom: t.high - 0.1, top: t.high + 0.5 })), { x: SPLASH.x, z: SPLASH.z, hx: 1.1, hz: 1.1, round: true, bottom: SPLASH.axle - 1, top: SPLASH.axle + 1 }])
/** Places the light is measured as well, for whatever moves about where nothing is lying to go by */
export const PARK_PROBES: { x: number; y: number; z: number }[] = move([
  ...Array.from({ length: 14 }, (_, i) => -36 + i * 5.5).flatMap(x => Array.from({ length: 13 }, (_, j) => ({ x, y: 1.2, z: -27 + j * 5.7 }))).filter(p => p.z < 26 || Math.abs(p.x) > 18), ...[-37, -31, -25, -19, -13, -6, 0, 6, 13, 19, 25, 31, 37].flatMap(x => [45.8, 51, 56.6].map(z => ({ x, y: 1.2, z }))), ...[44, 49.4, 54.8, 59.6].flatMap(x => Array.from({ length: 14 }, (_, j) => ({ x, y: 1.2, z: -27 + j * 6.4 }))),
  ...[-17, -9, -1, 7, 15, 23, 31, 39].map(z => ({ x: 59, y: GALLERY.y + 1.2, z })), ...[-11, -4, 4, 11].map(x => ({ x, y: FOYER.top + 1.2, z: 54 })), { x: SPLASH.x, y: SPLASH.deck + 1.2, z: SPLASH.z + 1.6 },
  // And up in the air, for whoever has been thrown there
  ...[-32, -16, 0, 16, 32, 50].flatMap(x => [-20, -4, 12, 28, 44].flatMap(z => [8, 15].map(y => ({ x, y, z })))),...FLOORS.flatMap(y => [[-2.6, 2.4], [2.6, -2.4], [2.4, 2.4], [-2.6, -5.4]].map(([x, z]) => ({ x, y: y + 1.2, z }))),
  ...SLIDES.flatMap(s => s.at.filter((_, i) => i % 11 === 6).map(p => ({ x: p.x, y: p.y, z: p.z }))), ...[-16, -8, 0, 8, 16].flatMap(x => [-29, -35, -41, -47, -53, -57].flatMap(z => [1.2, 4.6].map(y => ({ x, y, z })))), ...[-14, -9, -3, 3, 8, 14].flatMap(x => [28.6, 31.6, 36.4, 40.4].map(z => ({ x, y: 1.3, z }))), { x: -34, y: 1.3, z: 12.4 }, { x: 34.4, y: 1.3, z: -14.6 },
  ...WINGS.probes, ...WINGS.slides.flatMap(s => s.at.filter((_, i) => i % 11 === 6).map(p => ({ x: p.x, y: p.y, z: p.z }))),
])

// ---- Bumping into it ---------------------------------------------------------------------------
export const parkSolids: Solid[] = [...parkBlocks.filter((b, i) => i >= PARK_OLD.blocks || b.skin !== 'painted' && !(b.bottom < -0.4 && b.skin === 'grate')).map(({ skin: _s, tint: _t, faces: _f, unseen: _u, ...s }) => s), ...move([...solids, ...WINGS.solids]), ...solidProps(parkProps)]
const near = solidGrid(parkSolids, PARK.x, PARK.z)
/** Which part of it somewhere is in. The yard is what they called the big hall before it had a lid on it. */
export function parkZone(x: number, y: number, z: number): 'hall' | 'changing' | 'shack' | 'pumps' | 'tube' | 'yard' | Exclude<RoomId, 'old'> {
  const px = x - PARK.x, pz = z - PARK.z, on = nearestSlide(px, y, pz, 1.3)
  if (on?.slide.tube && on.out < on.slide.r) return 'tube'
  const room = roomAt(px, pz)
  if (room !== 'old' && room !== 'hall') return room
  if (px > HALL.x0 - 0.3 && px < HALL.x1 + 0.3 && pz < HALL.z1 + 0.2 && y < HALL.high + (Math.hypot(px, pz - HALL.dome.z) < HALL.dome.r ? 6 : 0)) return 'hall'
  if (Math.abs(px) < 17.2 && pz > 26.8 && pz < 43.2 && y < CHANGING.roof) return 'changing'
  if (px > SHACK.x0 && px < SHACK.x1 && pz > SHACK.z0 && pz < SHACK.z1 && y < 3) return 'shack'
  if (px > PUMPS.x0 && px < PUMPS.x1 && pz > PUMPS.z0 && pz < PUMPS.z1 && y < 3.2) return 'pumps'
  return 'yard'
}
/** The ground, or the bottom of whatever is dug out of it. Between the river's sides and the ground there is nothing to fall down. */
const bottomAt = groundAt
export function parkContact(point: Vector3): Vector3 | null {
  if (point.y < bottomAt(point.x, point.z) + 0.12) return new Vector3(0, 1, 0)
  return solidContact(point, near(point)) ?? slideContact(point.x - PARK.x, point.y, point.z - PARK.z)
}
const ground = (at: Vector3, feet: number) => Math.max(bottomAt(at.x, at.z), slideFloor(at.x - PARK.x, feet, at.z - PARK.z)?.y ?? -Infinity)
export const parkFloor = (position: Vector3) => Math.max(ground(position, position.y), solidFloor(position, position.y, near(position)))
export function collidePark(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  // Each room has its own ceiling, and nobody gets through one
  const room = roomAt(position.x - PARK.x, position.z - PARK.z), lid = (room === 'old' || room === 'hall' ? PARK.top : ROOMS[room].high - 0.1) - height
  if (position.y > lid) { position.y = lid; velocity.y = Math.min(0, velocity.y) }
  const { floor } = collideSolids(position, previous, velocity, near(previous), height, radius)
  slideWalls(position, previous, velocity, height, radius)
  // Nobody gets out of the last wall of all
  const px = position.x - PARK.x, pz = position.z - PARK.z, cx = MathUtils.clamp(px, RESORT.west + LEAF + radius, RESORT.east - LEAF - radius), cz = MathUtils.clamp(pz, RESORT.north + LEAF + radius, RESORT.south - LEAF - radius)
  if (cx !== px) { position.x = cx + PARK.x; if (Math.sign(velocity.x) === Math.sign(px - cx)) velocity.x = 0 } if (cz !== pz) { position.z = cz + PARK.z; if (Math.sign(velocity.z) === Math.sign(pz - cz)) velocity.z = 0 }
  return Math.max(ground(position, previous.y), floor)
}
const drop = new Vector3()
/** What something falling here lands on */
export function parkDeck(x: number, y: number, z: number) { drop.set(x, y, z); return Math.max(bottomAt(x, z), solidFloor(drop, y - 0.27, near(drop), 0.01), slideFloor(x - PARK.x, y, z - PARK.z)?.y ?? -Infinity) }
