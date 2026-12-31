import { CatmullRomCurve3, Vector3, type BufferGeometry } from 'three'
import { box, drum, type Block, type Lamp, type Plane, type Prop, type PropKind, type Sheet, type Skin } from './blocks'
import type { Joiner, Surface } from './mallLook'
import type { Solid } from './solids'

/**
 * What the waterpark is built with: outlines, walls with holes in them, stairs, rails, pools, slides. src/lib/park.ts has the old
 * building; everything added on to it since (src/lib/parkPlan.ts and the files it lists) is put up by a `Site`.
 * Everything is measured from the foot of the old slide tower, +x east and +z south.
 */
export type P = readonly [x: number, z: number]
export type V = readonly [x: number, y: number, z: number]
export const DEG = Math.PI / 180
/** Repeatable, so everybody runs round the same park */
export const parkDice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Whether a place is inside an outline */
export function within(line: readonly P[], x: number, z: number) {
  let inside = false
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [ax, az] = line[i], [bx, bz] = line[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside }
  return inside
}
export const circle = (x: number, z: number, r: number, sides = 40): P[] => Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r] })
export const oblong = (x0: number, x1: number, z0: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
export const spanOf = (line: readonly P[]) => ({ x0: Math.min(...line.map(p => p[0])), x1: Math.max(...line.map(p => p[0])), z0: Math.min(...line.map(p => p[1])), z1: Math.max(...line.map(p => p[1])) })

// ---- Slides ------------------------------------------------------------------------------------
export interface Slide { id: string; /** Shut in, and dark */ tube: boolean; r: number; tint: V; /** Down the middle of it, one every quarter of a metre */ at: Vector3[]; way: Vector3[]; /** How far along each of those is */ far: number[]; /** Snapped off, some way short of where it was going */ broken?: boolean; /** Not a slide at all: a pipe, or a length of one on the floor. Walked through, and never slid down. */ lying?: boolean }
/** Metres between one bit of a slide and the next */
export const BIT = 0.25
/** `line` is where it goes, from above. How high it is comes from how far along it has got: steep out of the top, and level by the bottom. */
export function slide(id: string, tube: boolean, r: number, tint: V, top: number, end: number, line: readonly P[], flat = 0.09, broken = false): Slide {
  const curve = new CatmullRomCurve3(line.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal'), long = curve.getLength(), n = Math.round(long / BIT), at: Vector3[] = [], way: Vector3[] = [], far: number[] = []
  curve.arcLengthDivisions = 600; curve.updateArcLengths()
  // A share of the drop at each share of the way: a straight run with both ends rounded off
  const fall = (t: number) => { const a = 0.05, b = flat, k = 1 / (1 - (a + b) / 2); return t < a ? k * t * t / a / 2 : t < 1 - b ? k * (t - a / 2) : 1 - k * (1 - t) ** 2 / b / 2 }
  for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); p.y = top + r - 0.04 + (end - top) * fall(i / n); at.push(p); far.push(i * long / n) }
  for (let i = 0; i <= n; i++) way.push(at[Math.min(n, i + 1)].clone().sub(at[Math.max(0, i - 1)]).normalize())
  return { id, tube, r, tint, at, way, far, ...(broken && { broken }) }
}
/** Something round to crawl along, with its bottom at `y` */
export const pipe = (id: string, r: number, tint: V, y: number, line: readonly P[]): Slide => ({ ...slide(id, true, r, tint, y + 0.04, y + 0.04, line), lying: true })
/** Round (x, z) from one bearing to another, 0 south and 90 east */
export const windRound = (x: number, z: number, r: number, from: number, to: number, each = 22, r2 = r): P[] => { const n = Math.max(1, Math.round(Math.abs(to - from) / each)); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * DEG, q = r + (r2 - r) * i / n; return [x + Math.sin(a) * q, z + Math.cos(a) * q] }) }

// ---- A river -----------------------------------------------------------------------------------
export interface Reach { x: number; z: number; /** The way the water goes */ ax: number; az: number }
/** A channel that comes back round to where it started: down the middle of it, and both its sides */
export function loop(turn: (t: number) => P, half: (t: number) => number, reaches: number, [mx, mz]: P): { course: Reach[]; outer: P[]; inner: P[] } {
  const course: Reach[] = [], outer: P[] = [], inner: P[] = []
  for (let i = 0; i < reaches; i++) {
    const t = i / reaches * Math.PI * 2, [x, z] = turn(t), [bx, bz] = turn(t + 0.004), long = Math.hypot(bx - x, bz - z), ax = (bx - x) / long, az = (bz - z) / long, s = Math.sign((x - mx) * az - (z - mz) * ax) || 1, h = half(t)
    course.push({ x, z, ax, az }); outer.push([x + az * h * s, z - ax * h * s]); inner.push([x - az * h * s, z + ax * h * s])
  }
  return { course, outer, inner }
}

// ---- Things that are dug out of the ground -----------------------------------------------------
export interface Dug {
  id: 'river' | 'basin' | 'waves'; x0: number; x1: number; z0: number; z1: number
  holds: (x: number, z: number) => boolean; floor: (x: number, z: number) => number
  /** How high the water stands in it. Left out, it is as high as everywhere else; null, and somebody did pull the plug out. */
  level?: number | null
  course?: readonly Reach[]
}
export interface Gap { from: number; to: number; low: number; high: number }
/** The edge of some water, bent, for src/lib/parkKit.ts to draw */
export interface Bank { line: readonly P[]; inward: 1 | -1; low: number; wide: number; mid: P; skin?: Skin; tint?: V }
export interface Water { line: readonly P[]; inner?: readonly P[]; level: number; course?: readonly Reach[]; /** How much it slops about, 0 to 1 */ still: number }
type Drawing = (kit: Joiner, own: (skin: Surface, shape: BufferGeometry) => void) => void
type Mount = /** From the ceiling, `y` metres up */ number | /** On an arm, from here */ P | null

/** Somewhere being built. Everything goes on one list or another, and src/lib/park.ts moves it all into place. */
export class Site<Id extends string> {
  blocks: Block[] = []; planes: Plane[] = []; props: Prop[] = []; solids: Solid[] = []; lamps: Lamp[] = []; dug: Dug[] = []; slides: Slide[] = []
  /** Where the light is measured, besides wherever a thing is standing */
  probes: { x: number; y: number; z: number }[] = []
  drawings: { room: Id; draw: Drawing }[] = []; banks: (Bank & { room: Id })[] = []; waters: (Water & { room: Id })[] = []
  constructor(private room: Id) {}
  get where() { return this.room }
  /** Everything after this belongs to somewhere else */
  in(room: Id) { this.room = room; return this }
  draw(draw: Drawing) { this.drawings.push({ room: this.room, draw }); return this }
  unseen(...solids: Solid[]) { this.solids.push(...solids); return this }
  /** Something in the way that something nicer is drawn over */
  block(x0: number, x1: number, z0: number, z1: number, bottom: number, top: number) { return this.unseen({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, bottom, top }) }
  box(skin: Skin, tint: string, x0: number, x1: number, z0: number, z1: number, bottom: number, top: number, faces?: string) { this.blocks.push(box(skin, tint, x0, x1, z0, z1, bottom, top, faces)); return this }
  drum(skin: Skin, tint: string, x: number, z: number, r: number, bottom: number, top: number, faces?: string, hole?: number) { this.blocks.push({ ...drum(skin, tint, x, z, r, bottom, top), ...(faces !== undefined && { faces }), ...(hole && { hole }) }); return this }
  flat(skin: Skin, tint: string, x0: number, x1: number, z0: number, z1: number, y: number, more: Partial<Plane> = {}) { this.planes.push({ skin, tint, x0, x1, z0, z1, y, ...more }); return this }
  /** A wall along x at `z`, or along z at `x`, with holes in it. `thick` is all of it, and `at` its middle. */
  wall(skin: Skin, tint: string, way: 'x' | 'z', at: number, from: number, to: number, bottom: number, top: number, thick: number, gaps: readonly Gap[] = [], faces?: string) {
    const put = (a: number, b: number, low: number, high: number) => { if (b - a < 0.01 || high - low < 0.01) return; if (way === 'x') this.box(skin, tint, a, b, at - thick / 2, at + thick / 2, low, high, faces); else this.box(skin, tint, at - thick / 2, at + thick / 2, a, b, low, high, faces) }
    let start = from
    for (const g of gaps.filter(g => g.to > from && g.from < to && g.high > bottom && g.low < top).sort((a, b) => a.from - b.from)) { const a = Math.max(from, g.from), b = Math.min(to, g.to); put(start, a, bottom, top); put(a, b, bottom, Math.max(bottom, g.low)); put(a, b, Math.min(top, g.high), top); start = b }
    put(start, to, bottom, top); return this
  }
  /** A straight wall from one place to another */
  along(skin: Skin, tint: string, a: P, b: P, thick: number, bottom: number, top: number, faces?: string) { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); this.blocks.push({ skin, tint, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, hx: thick / 2, hz: long / 2, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), bottom, top, ...(faces !== undefined && { faces }) }); return this }
  put(sheet: Sheet, k: PropKind, x: number, y: number, z: number, deg = 0, tip?: readonly [number, number], size?: number) { this.props.push({ sheet, k, x, y, z, yaw: deg * DEG, ...(tip && { tip }), ...(size && { size }) }); return this }
  /** The same thing over and over, in a line */
  row(sheet: Sheet, kinds: readonly PropKind[], x: number, z: number, deg: number, n: number, dx: number, dz: number, random: () => number, skip: readonly number[] = [], y = 0) { for (let i = 0; i < n; i++) { const k = kinds[Math.floor(random() * kinds.length)], askew = (random() - 0.5) * 3; if (!skip.includes(i)) this.put(sheet, k, x + dx * i, y, z + dz * i, deg + askew) } return this }

  /** Poured, from the top down. `way` is the way down, `open` the sides with something to hold. */
  stairs(way: 'x' | 'z', head: number, down: 1 | -1, a: number, b: number, top: number, steps: number, run: number, { base = 0, skin = 'formwork' as Skin, tints = ['#b9b8ab', '#adac9f'], open = [] as readonly number[], thin = 0 } = {}) {
    const rise = (top - base) / steps
    for (let i = 0; i < steps - 1; i++) {
      const p = head + down * i * run, q = head + down * (i + 1) * run, y = top - rise * (i + 1), low = thin ? y - thin : base, near = Math.min(p, q), far = Math.max(p, q), under = thin ? 'b' : ''
      if (way === 'z') this.box(skin, tints[i % 3 ? 0 : 1], a, b, near, far, low, y, `tzZxX${under}`); else this.box(skin, tints[i % 3 ? 0 : 1], near, far, a, b, low, y, `txXzZ${under}`)
    }
    const foot = head + down * (steps - 1) * run
    for (const at of open) this.banister(way === 'z' ? [at, base, foot] : [foot, base, at], way === 'z' ? [at, top, head] : [head, top, at])
    return this
  }
  /** Something to hold on to, up beside stairs */
  banister(from: V, to: V) {
    for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, y = from[1] + (to[1] - from[1]) * t; this.unseen({ x: from[0] + (to[0] - from[0]) * t, z: from[2] + (to[2] - from[2]) * t, hx: Math.max(0.035, Math.abs(to[0] - from[0]) / 16), hz: Math.max(0.035, Math.abs(to[2] - from[2]) / 16), bottom: y + 0.6, top: y + 1.06 }) }
    return this.draw(kit => {
      const at = (t: number, h: number): V => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + h, from[2] + (to[2] - from[2]) * t], n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 1.4))
      for (const h of [0.52, 1.02]) kit.between('rust', at(0, h), at(1, h), h > 0.8 ? 0.026 : 0.019, 5, undefined, RUSTED); for (let i = 0; i <= n; i++) kit.between('rust', at(i / n, i ? -0.12 : 0), at(i / n, 1.03), 0.023, 5, undefined, WORN)
    })
  }
  /** Rails between places on one floor. What has a `null` between it and the next has a way through. */
  rail(y: number, ...points: (P | null)[]) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]; if (!a || !b) continue
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 1.5)), bent = Math.sin(a[0] * 3.1 + b[1] * 1.7) * 0.05
      for (const h of [0.52, 1.02]) this.unseen({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, hx: 0.035, hz: long / 2, yaw, bottom: y + h - 0.04, top: y + h + 0.03 })
      this.draw(kit => {
        for (const h of [0.52, 1.02]) kit.cord('rust', [[a[0], y + h, a[1]], [(a[0] + b[0]) / 2 + bent, y + h - Math.abs(bent), (a[1] + b[1]) / 2 - bent], [b[0], y + h, b[1]]], h > 0.8 ? 0.026 : 0.019, RUSTED, 5)
        for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; kit.between('rust', [x, y - 0.06, z], [x, y + 1.03, z], 0.023, 5, undefined, WORN) }
      })
    }
    return this
  }
  /** A lamp in a cage, and what it is on. Anything with a flicker is on its way out, and lights nothing in the walls. */
  lamp(x: number, y: number, z: number, power: number, { flicker = 0, colour = '#ffb876', kind = 'cage' as Lamp['kind'], on = null as Mount } = {}) {
    this.lamps.push({ x, y, z, colour, power, kind, flicker })
    return this.draw(kit => {
      kit.rod('rust', [0.04, 0.15, 0.13], [x, y + 0.14, z], undefined, 8, WORN)
      if (kind === 'cage') for (let i = 0; i < 4; i++) { const a = i * 90 * DEG; kit.cord('rust', [[x + Math.sin(a) * 0.12, y + 0.08, z + Math.cos(a) * 0.12], [x + Math.sin(a) * 0.13, y - 0.06, z + Math.cos(a) * 0.13], [x, y - 0.15, z]], 0.006, WORN, 3) }
      if (typeof on === 'number') { if (on > y + 0.25) kit.between('rust', [x, y + 0.2, z], [x, on, z], 0.018, 5, undefined, WORN) }
      else if (on) { const l = Math.hypot(on[0] - x, on[1] - z) || 1, dx = (on[0] - x) / l, dz = (on[1] - z) / l; kit.cord('rust', [[on[0], y + 0.02, on[1]], [on[0] - dx * l * 0.3, y + 0.24, on[1] - dz * l * 0.3], [x, y + 0.24, z], [x, y + 0.17, z]], 0.022, WORN, 5).box('rust', [0.12, 0.2, 0.12], [on[0], y + 0.04, on[1]], undefined, WORN) }
    })
  }

  // ---- Water
  /** Dug out with straight sides, and tiled. Whatever is under `deep` metres of ground; the floor over it has to be cut by hand. */
  tank(line: readonly P[], deep: number, { level = undefined as number | null | undefined, still = 0.3, skin = 'pooltile' as Skin, side = '#bccdc5', bed = '#a9beb6', top = 0.05, kerb = 0.34, fine = 3 as number | undefined, open = [] as readonly number[] } = {}) {
    const s = spanOf(line), mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2
    this.dug.push({ id: 'basin', ...s, holds: (x, z) => within(line, x, z), floor: () => -deep, ...(level !== undefined && { level }) })
    this.flat(skin, bed, s.x0, s.x1, s.z0, s.z1, -deep, { outline: line, fine })
    line.forEach((a, i) => { if (open.includes(i)) return; const b = line[(i + 1) % line.length], nx = b[1] - a[1], nz = a[0] - b[0], n = Math.hypot(nx, nz), k = (((a[0] + b[0]) / 2 - mx) * nx + ((a[1] + b[1]) / 2 - mz) * nz > 0 ? 1 : -1) * kerb / 2 / n; this.along(skin, side, [a[0] + nx * k, a[1] + nz * k], [b[0] + nx * k, b[1] + nz * k], kerb, -deep, top, 'xXt') })
    if (level !== null) this.waters.push({ room: this.room, line, level: level ?? WATER, still })
    return this
  }
  /** Dug out with bent sides. `bed` is the colour of the bottom. */
  pond(line: readonly P[], deep: number, { still = 0.35, skin = 'pooltile' as Skin, bed = '#a3c0b8', edge = undefined as Skin | undefined, wide = 0.42 } = {}) {
    const s = spanOf(line), mid: P = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2]
    this.dug.push({ id: 'basin', ...s, holds: (x, z) => within(line, x, z), floor: () => -deep })
    this.flat(skin, bed, s.x0, s.x1, s.z0, s.z1, -deep, { outline: line, fine: 3 }); this.waters.push({ room: this.room, line, level: WATER, still }); return this.bank({ line, inward: 1, low: -deep, wide, mid, ...(edge && { skin: edge }) })
  }
  /** A river, all the way round */
  stream(made: ReturnType<typeof loop>, deep: number, mid: P, { skin = 'painted' as Skin, bed = '#8fa79c', edge = undefined as Skin | undefined, wide = 0.4 } = {}) {
    const { outer, inner, course } = made, s = spanOf(outer)
    this.dug.push({ id: 'river', ...s, holds: (x, z) => within(outer, x, z) && !within(inner, x, z), floor: () => -deep, course })
    this.flat(skin, bed, s.x0, s.x1, s.z0, s.z1, -deep, { outline: outer, cuts: [inner], fine: 1.6 }); this.waters.push({ room: this.room, line: outer, inner, course, level: WATER, still: 0 })
    return this.bank({ line: outer, inward: 1, low: -deep, wide, mid, ...(edge && { skin: edge }) }).bank({ line: inner, inward: -1, low: -deep, wide, mid, ...(edge && { skin: edge }) })
  }
  /** What the side of a pond is bumped into, and what is drawn of it */
  bank(b: Bank) {
    const { line, inward, low, mid: [mx, mz] } = b; this.banks.push({ ...b, room: this.room })
    line.forEach((p, i) => { const q = line[(i + 1) % line.length], long = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, nx = (q[1] - p[1]) / long, nz = (p[0] - q[0]) / long, s = (Math.sign((x - mx) * nx + (z - mz) * nz) || 1) * inward * 0.11; this.unseen({ x: x + nx * s, z: z + nz * s, hx: 0.12, hz: long / 2 + 0.06, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), bottom: low, top: 0.05 }) })
    return this
  }
  /** Steps down into water, from the edge at `head`: every pool has some, for whoever has only got arms */
  wade(way: 'x' | 'z', head: number, down: 1 | -1, a: number, b: number, deep: number, { run = 0.45, tint = '#c9d6ce', skin = 'pooltile' as Skin, to = Math.min(deep, 1.9), top = 0 } = {}) {
    const n = Math.max(1, Math.ceil((to - 0.02) / 0.29)), mid = (a + b) / 2, at = (u: number, v: number): P => way === 'x' ? [u, v] : [v, u]
    // Wherever the edge really is between those two: the first step fills in any bend in it
    const pool = this.dug.find(d => d.holds(...at(head + down * 1.3, mid))), edges = pool ? Array.from({ length: 9 }, (_, i) => { const v = a + 0.05 + (b - a - 0.1) * i / 8; let u = -2.5; while (u < 2.5 && !pool.holds(...at(head + down * u, v))) u += 0.02; return u }) : [0], near = Math.min(...edges), from = head + down * Math.max(...edges)
    for (let i = 1; i <= n; i++) {
      const y = top - i * 0.29, p = i > 1 ? from + down * (i - 1) * run : head + down * near, q = from + down * i * run; if (y <= -deep + 0.03) break
      if (way === 'x') this.box(skin, tint, Math.min(p, q), Math.max(p, q), a, b, -deep, y, 'txXzZ'); else this.box(skin, tint, a, b, Math.min(p, q), Math.max(p, q), -deep, y, 'txXzZ')
    }
    return this
  }
  /** Places the light is measured, every so often over a stretch of floor */
  measure(x0: number, x1: number, z0: number, z1: number, y: number, each = 5.6) { const nx = Math.max(1, Math.round((x1 - x0) / each)), nz = Math.max(1, Math.round((z1 - z0) / each)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.probes.push({ x: x0 + (i + 0.5) * (x1 - x0) / nx, y, z: z0 + (j + 0.5) * (z1 - z0) / nz }); return this }
}
/** How far down the water is, everywhere it is where it ought to be */
export const WATER = -0.32
export const RUSTED: V = [1, 0.95, 0.88], WORN: V = [0.7, 0.66, 0.6], RUBBER: V = [0.03, 0.03, 0.028], OLD: V = [0.62, 0.57, 0.48]
export type Spun = { skin: Surface; shape: BufferGeometry }
