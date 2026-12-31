import { Color, Vector3 } from 'three'
import type { Cutter } from './arcadeKit'
import type { Spot } from './blocks'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, solidGrid, type Solid } from './solids'

/**
 * What the battlefield and the sandbox are both put up with. A yard is a list of solid things and a list of drawings, made
 * together so they cannot disagree, all of it measured from the middle of the yard and moved to where it really is at the end.
 */
export const YARD_REPEATS = { flat: 0.6, mud: 3.2, bags: 1.5, concrete: 2.6, planks: 1.4, rust: 1.8, brick: 1.6, plate: 1.6, grid: 2, turf: 3, hazard: 1.2, padded: 1.4, /** Glazed, and most of it still on the wall */ tile: 1.6, /** The sort of floor that squeaks */ vinyl: 2.4, /** A road, and what frost and tanks do to one */ asphalt: 4, /** Wallpaper, coming away */ paper: 2.2, canvas: 2, /** Whatever it was before the fire */ char: 1.8, /** Brick that was yellow once */ stock: 1.6,
  /** Boards that overlap, and used to be painted */ clap: 1.7, /** Rock, laid down a bit at a time by something with no plans */ strata: 5, /** Mud, on purpose */ adobe: 2.6, shingle: 1.5, /** Sand, and what has been driven over it */ sand: 3.4, ruts: 3.6, /** Trees, stood in a row with their tops cut off */ log: 1.6, /** Plate, with a rivet every hand's width */ iron: 1.5, straw: 1.6, /** What is under a railway */ ballast: 1.8, /** Glass, before anybody has been through it */ pane: 1.5, /** Good stone, or good enough for a bank */ ashlar: 2.4 } as const
export type YardSkin = keyof typeof YARD_REPEATS
export type Pen = Cutter<YardSkin>
type Triple = readonly [number, number, number]
type Pair = readonly [number, number]
export interface YardLamp { at: Triple; colour: Triple; reach: number; /** The room it is in, which is as far as it gets: x from and to, then z */ within?: readonly [number, number, number, number] }
export interface Mood { /** From straight up, and from straight down */ sky: Triple; ground: Triple; /** Which way it is, and how bright */ sun: Triple; bright: Triple }
export interface Extra { yaw?: number; /** Sides nobody will ever see: letters as `Cutter.box` has them */ leave?: string; /** How far apart its corners are, for shadows to land on */ every?: number; /** Drawn, and nothing else */ ghost?: boolean; handsPass?: boolean; tilt?: Triple }

export class Yard {
  readonly solids: Solid[] = []
  readonly drawings: ((pen: Pen) => void)[] = []
  readonly lamps: YardLamp[] = []
  constructor(readonly x: number, readonly z: number) {}
  draw(drawing: (pen: Pen) => void) { this.drawings.push(drawing); return this }
  solid(s: Solid) { this.solids.push(s); return s }
  /** From its corners */
  slab(skin: YardSkin, tint: string, [x0, x1]: Pair, [bottom, top]: Pair, [z0, z1]: Pair, more: Extra = {}) { return this.crate(skin, tint, [(x0 + x1) / 2, bottom, (z0 + z1) / 2], [x1 - x0, top - bottom, z1 - z0], more) }
  /** From the middle of its underneath */
  crate(skin: YardSkin, tint: string, [x, y, z]: Triple, [w, h, d]: Triple, { yaw = 0, leave = '', every = 9, ghost, handsPass, tilt }: Extra = {}) {
    if (!ghost) this.solid({ x, z, hx: w / 2, hz: d / 2, bottom: y, top: y + h, ...(yaw && { yaw }), ...(handsPass && { handsPass }) })
    this.draw(pen => pen.stand(x, y, z, yaw).box(skin, [w, h, d], [0, h / 2, 0], tint, tilt ?? [0, 0, 0], leave, every)); return this
  }
  /** Something round, standing up */
  post(skin: YardSkin, tint: string, [x, y, z]: Triple, r: number, h: number, sides = 9, ghost = false) {
    if (!ghost) this.solid({ x, z, hx: r, hz: r, bottom: y, top: y + h, round: true })
    this.draw(pen => pen.stand(x, y, z).rod(skin, [0, 0, 0], [0, h, 0], r, tint, sides)); return this
  }
  /** Up in steps low enough to walk, or to pull yourself up: from `at` towards wherever `yaw` faces (0 is +z) */
  steps(skin: YardSkin, tint: string, [x, y, z]: Triple, yaw: number, wide: number, up: number, deep = 0.42) {
    const n = Math.ceil(up / 0.3), rise = up / n
    for (let i = 0; i < n; i++) { const far = (i + 0.5) * deep; this.crate(skin, tint, [x + Math.sin(yaw) * far, y, z + Math.cos(yaw) * far], [wide, rise * (i + 1), deep], { yaw, leave: 'b' }) }
    return this
  }
  /** One on top of another, each row half a bag along */
  bags([x, y, z]: Triple, long: number, rows: number, yaw = 0, tint = '#a8946a') {
    const h = rows * 0.24; this.solid({ x, z, hx: long / 2, hz: 0.25, bottom: y, top: y + h, ...(yaw && { yaw }) })
    this.draw(pen => { pen.stand(x, y, z, yaw); for (let j = 0; j < rows; j++) { const shy = j % 2 ? 0.3 : 0, n = Math.max(1, Math.round((long - shy) / 0.62)), w = (long - shy) / n; for (let i = 0; i < n; i++) { const k = ((i * 7 + j * 13 + Math.round(x * 3)) % 5) / 5; pen.box('bags', [w * 0.97, 0.235, 0.46 - j * 0.02], [-long / 2 + shy / 2 + w * (i + 0.5), 0.12 + j * 0.24, (k - 0.5) * 0.05], tint, [(k - 0.5) * 0.1, (k - 0.4) * 0.12, (0.5 - k) * 0.05]) } } }); return this
  }
  lamp(at: Triple, colour: Triple, reach: number, within?: YardLamp['within']) { this.lamps.push({ at, colour, reach, ...(within && { within }) }); return this }
  spots(list: readonly (readonly [x: number, y: number, z: number, yaw: number])[]): Spot[] { return list.map(([x, y, z, yaw]) => ({ x: x + this.x, y, z: z + this.z, yaw })) }
  /** Everything a body, a hand or a drop of blood needs to ask about the place. `low` is as far down as it goes, and `roof` as high. */
  ground({ east, south, low = 0, roof = 40, also }: { east: number; south: number; low?: number; roof?: number; /** Anything that was not there when it was put up */ also?: (p: Vector3) => readonly Solid[] }) {
    const { x: cx, z: cz } = this, solids = this.solids.map(s => ({ ...s, x: s.x + cx, z: s.z + cz })), still = solidGrid(solids, cx, cz), drop = new Vector3(), near = also ? (p: Vector3) => { const more = also(p); return more.length ? [...still(p), ...more] : still(p) } : still
    return {
      solids,
      contact(point: Vector3): Vector3 | null {
        if (point.y < low + 0.12) return new Vector3(0, 1, 0)
        const x = point.x - cx, z = point.z - cz
        if (Math.abs(x) > east - 0.12) return new Vector3(-Math.sign(x), 0, 0)
        if (Math.abs(z) > south - 0.12) return new Vector3(0, 0, -Math.sign(z))
        return solidContact(point, near(point))
      },
      floor: (position: Vector3) => Math.max(low, solidFloor(position, position.y, near(position))),
      collide(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
        position.x = Math.min(cx + east - radius, Math.max(cx - east + radius, position.x)); position.z = Math.min(cz + south - radius, Math.max(cz - south + radius, position.z))
        if (position.y > roof - height) { position.y = roof - height; velocity.y = Math.min(0, velocity.y) }
        return Math.max(low, collideSolids(position, previous, velocity, near(previous), height, radius).floor)
      },
      deck(x: number, y: number, z: number) { drop.set(x, y, z); return Math.max(low, solidFloor(drop, y - 0.27, near(drop), 0.01)) },
    }
  }
}

// ---- What falls on it ----------------------------------------------------------------------------
/** Whether anything solid is in the way, from a place towards the sun. Both measured from the middle of the yard. */
export function shaded(solids: readonly Solid[], x: number, y: number, z: number, [dx, dy, dz]: Triple, far = 26): boolean {
  for (const s of solids) {
    if (s.top <= y || s.hx < 0.07 && s.hz < 0.07) continue
    let ox = x - s.x, oz = z - s.z, ax = dx, az = dz
    // Missed it by a mile, along the ground
    const along = Math.max(0, Math.min(far, -(ox * dx + oz * dz) / (dx * dx + dz * dz || 1))), px = ox + dx * along, pz = oz + dz * along, wide = s.round ? s.hx : Math.hypot(s.hx, s.hz); if (px * px + pz * pz > wide * wide) continue
    if (s.yaw) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); [ox, oz] = [ox * c - oz * n, ox * n + oz * c]; [ax, az] = [dx * c - dz * n, dx * n + dz * c] }
    let near = 0.02, end = far
    for (const [o, d, h] of [[ox, ax, s.hx], [oz, az, s.hz]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) end = -1; continue } const a = (-h - o) / d, b = (h - o) / d; near = Math.max(near, Math.min(a, b)); end = Math.min(end, Math.max(a, b)) }
    if (dy > 1e-6) { near = Math.max(near, (s.bottom - y) / dy); end = Math.min(end, (s.top - y) / dy) }
    if (near < end) return true
  }
  return false
}
/** Every lamp that gets as far as each patch of floor, so that a big place costs no more a corner than a small one does */
const PATCH = 6, shining = new WeakMap<Yard, { many: number; at: Map<number, YardLamp[]> }>(), NO_LAMPS: readonly YardLamp[] = [], patch = (x: number, z: number) => Math.floor(x / PATCH) * 4096 + Math.floor(z / PATCH)
function lampsAt(yard: Yard, x: number, z: number): readonly YardLamp[] {
  let had = shining.get(yard); if (!had || had.many !== yard.lamps.length) {
    shining.set(yard, had = { many: yard.lamps.length, at: new Map() })
    for (const l of yard.lamps) { const w = l.within, x0 = Math.max(l.at[0] - l.reach, w?.[0] ?? -Infinity), x1 = Math.min(l.at[0] + l.reach, w?.[1] ?? Infinity), z0 = Math.max(l.at[2] - l.reach, w?.[2] ?? -Infinity), z1 = Math.min(l.at[2] + l.reach, w?.[3] ?? Infinity); for (let i = Math.floor(x0 / PATCH); i <= Math.floor(x1 / PATCH); i++) for (let k = Math.floor(z0 / PATCH); k <= Math.floor(z1 / PATCH); k++) { const key = i * 4096 + k, list = had.at.get(key); if (list) list.push(l); else had.at.set(key, [l]) } }
  }
  return had.at.get(patch(x, z)) ?? NO_LAMPS
}
/** How much light there is at a place, on something facing `normal`, or on something with no particular side to it. Nothing in here needs a browser. */
export function lightIn(yard: Yard, { sky, ground, sun, bright }: Mood, x: number, y: number, z: number, normal: Triple | null, out: Color, dark: boolean): Color {
  const up = normal ? normal[1] * 0.5 + 0.5 : 0.62, facing = normal ? Math.max(0, normal[0] * sun[0] + normal[1] * sun[1] + normal[2] * sun[2]) : 0.45, lit = facing > 0 && !dark ? facing : 0, c = [0, 1, 2].map(i => sky[i] * up + ground[i] * (1 - up) + bright[i] * lit)
  for (const { at, colour, reach, within: w } of lampsAt(yard, x, z)) { if (w && (x < w[0] || x > w[1] || z < w[2] || z > w[3])) continue; const dx = at[0] - x, dy = at[1] - y, dz = at[2] - z, d = Math.hypot(dx, dy, dz); if (d >= reach) continue; const k = (1 - d / reach) ** 2 * (normal ? Math.max(0.12, (dx * normal[0] + dy * normal[1] + dz * normal[2]) / (d || 1)) : 0.6); for (let i = 0; i < 3; i++) c[i] += colour[i] * k }
  return out.setRGB(c[0], c[1], c[2])
}
