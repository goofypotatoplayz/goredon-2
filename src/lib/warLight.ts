import type { Color } from 'three'
import type { Solid } from './solids'
import { shaded, type Mood, type Yard } from './yard'
import type { Triple } from './warGround'

/**
 * The light in a yard with four thousand solid things in it. Asking all of them about every corner takes most of a minute, so
 * they are filed first: anything that could be between a place and the sun is in the same strip of ground as both of them.
 */
const NONE: Solid[] = []
class Strips {
  private readonly strips = new Map<number, { s: Solid; end: number }[]>()
  private readonly ax: number
  private readonly az: number
  private readonly flat: number
  constructor(solids: readonly Solid[], private readonly way: Triple, private readonly far: number, private readonly wide = 1.5) {
    this.flat = Math.hypot(way[0], way[2]); this.ax = this.flat > 0.01 ? way[0] / this.flat : 1; this.az = this.flat > 0.01 ? way[2] / this.flat : 0
    for (const s of solids) {
      if (s.hole) continue
      const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), reach = (ux: number, uz: number) => s.round ? s.hx : Math.abs(ux * c - uz * n) * s.hx + Math.abs(ux * n + uz * c) * s.hz, over = s.x * -this.az + s.z * this.ax, along = s.x * this.ax + s.z * this.az, w = reach(-this.az, this.ax), l = reach(this.ax, this.az)
      for (let i = Math.floor((over - w) / wide); i <= Math.floor((over + w) / wide); i++) { const has = this.strips.get(i), item = { s, end: along + l }; if (has) has.push(item); else this.strips.set(i, [item]) }
    }
    for (const list of this.strips.values()) list.sort((a, b) => b.end - a.end)
  }
  private readonly some: Solid[] = []
  /** Whether there is anything in the way */
  hit(x: number, y: number, z: number) {
    const list = this.strips.get(Math.floor((x * -this.az + z * this.ax) / this.wide)); if (!list) return false
    const from = x * this.ax + z * this.az, until = from + this.far * this.flat + 12, { some } = this; some.length = 0
    // Furthest first, so everything after the first one that is behind is behind as well
    for (const { s, end } of list) { if (end < from) break; if (s.top > y && end < until + s.hx * 2 + s.hz * 2) some.push(s) }
    return some.length ? shaded(some, x, y, z, this.way, this.far) : false
  }
}
/** Straight up is not in any direction along the ground, so it is filed by the square */
class Over {
  private readonly squares = new Map<number, Solid[]>()
  constructor(solids: readonly Solid[]) { for (const s of solids) { if (s.hole) continue; const r = s.round ? s.hx : s.yaw ? Math.hypot(s.hx, s.hz) : 0, w = r || s.hx, d = r || s.hz; for (let i = Math.floor((s.x - w) / 3); i <= Math.floor((s.x + w) / 3); i++) for (let j = Math.floor((s.z - d) / 3); j <= Math.floor((s.z + d) / 3); j++) { const k = i * 1000 + j, has = this.squares.get(k); if (has) has.push(s); else this.squares.set(k, [s]) } } }
  hit(x: number, y: number, z: number) { return shaded(this.squares.get(Math.floor(x / 3) * 1000 + Math.floor(z / 3)) ?? NONE, x, y, z, [0, 1, 0], 60) }
}
export class WarLight {
  private readonly sun: Strips
  private readonly over: Over
  private readonly round: Strips[]
  private readonly pockets = new Map<string, number>()
  constructor(private readonly yard: Yard, private readonly mood: Mood) {
    const { solids } = yard; this.sun = new Strips(solids, mood.sun, 95); this.over = new Over(solids)
    this.round = [[0.8, 0.5, 0.33], [-0.33, 0.5, 0.8], [-0.8, 0.5, -0.33], [0.33, 0.5, -0.8]].map(d => new Strips(solids, d as unknown as Triple, 14))
  }
  /** How much of the sky there is to be seen from about here, from none of it to 1. The same for everything within reach. */
  open(x: number, y: number, z: number) {
    const G = 1.1, i = Math.floor(x / G), j = Math.floor(y / G), k = Math.floor(z / G), key = `${i},${j},${k}`, had = this.pockets.get(key); if (had !== undefined) return had
    const see = (this.over.hit(x, y, z) ? 0 : 0.36) + this.round.reduce((n, r) => n + (r.hit(x, y, z) ? 0 : 0.16), 0); this.pockets.set(key, see); return see
  }
  /** What falls on a place that faces `normal`, or on somebody stood there */
  at(x: number, y: number, z: number, normal: Triple | null, out: Color): Color {
    const { sky, ground, sun, bright } = this.mood, n = normal ?? [0, 0, 0], px = x + n[0] * 0.07, py = y + n[1] * 0.07, pz = z + n[2] * 0.07, see = normal ? this.open(x + n[0] * 0.45, Math.max(y + n[1] * 0.45, y < -0.1 ? y + 0.1 : 0.12), z + n[2] * 0.45) : this.open(x, y, z)
    const up = normal ? n[1] * 0.5 + 0.5 : 0.62, facing = normal ? Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]) : 0.45, lit = facing > 0 && !this.sun.hit(px, py, pz) ? facing : 0, air = 0.58 + 0.56 * see, dirt = 0.85 + 0.25 * see
    let r = sky[0] * up * air + ground[0] * (1 - up) * dirt + bright[0] * lit, g = sky[1] * up * air + ground[1] * (1 - up) * dirt + bright[1] * lit, b = sky[2] * up * air + ground[2] * (1 - up) * dirt + bright[2] * lit
    for (const { at, colour, reach, within: w } of this.yard.lamps) {
      const dx = at[0] - x, dz = at[2] - z, dy = at[1] - y, dd = dx * dx + dy * dy + dz * dz; if (dd >= reach * reach || w && (x < w[0] || x > w[1] || z < w[2] || z > w[3])) continue
      const d = Math.sqrt(dd), k = (1 - d / reach) ** 2 * (normal ? Math.max(0.12, (dx * n[0] + dy * n[1] + dz * n[2]) / (d || 1)) : 0.6); r += colour[0] * k; g += colour[1] * k; b += colour[2] * k
    }
    return out.setRGB(r, g, b)
  }
}

const hash = (x: number, y: number, z: number) => { const n = Math.sin(x * 127.1 + y * 269.5 + z * 311.7) * 43758.5453; return n - Math.floor(n) }
/** Where the damp got to, and where it did not: nothing out here is one colour from one end to the other */
export function grime(x: number, y: number, z: number) {
  const lump = (s: number) => { const a = x / s, b = y / s, c = z / s, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c), u = a - i, v = b - j, w = c - k, mix = (p: number, q: number, t: number) => p + (q - p) * t; return mix(mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) }
  return 0.74 + lump(9) * 0.28 + lump(2.7) * 0.24
}
