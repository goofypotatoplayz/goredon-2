import { BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three'

/**
 * Clay: shapes pressed into and cut out of one another, roughed up, then skinned. For making things that were never flat.
 * Everything is in metres, and `d` is always how far outside the surface somewhere is.
 */
export type V = readonly [number, number, number]
export interface Lump { d: (x: number, y: number, z: number) => number; /** A ball that all of it fits in */ at: V; r: number }
const { hypot, min, max, abs, sqrt, floor, sin } = Math
export const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

// ---- Lumps
export const ball = (at: V, r: number): Lump => ({ at, r, d: (x, y, z) => hypot(x - at[0], y - at[1], z - at[2]) - r })
export function egg(at: V, [a, b, c]: V): Lump { return { at, r: max(a, b, c), d: (x, y, z) => { x -= at[0]; y -= at[1]; z -= at[2]; const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g < 1e-6 ? -min(a, b, c) : k * (k - 1) / g } } }
/** A length of something, thicker at one end than the other */
export function rod(a: V, b: V, ra: number, rb = ra): Lump {
  const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], q = u * u + v * v + w * w || 1e-9
  return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: sqrt(q) / 2 + max(ra, rb), d: (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = clamp((x * u + y * v + z * w) / q); return hypot(x - u * t, y - v * t, z - w * t) - ra - (rb - ra) * t } }
}
/** Several lengths, one after another. `r` is how thick it is, from 0 at one end to 1 at the other. */
export function rope(points: readonly V[], r: (t: number) => number): Lump {
  const n = points.length - 1, bits = Array.from({ length: n }, (_, i) => rod(points[i], points[i + 1], r(i / n), r((i + 1) / n))), at = [0, 1, 2].map(k => (min(...points.map(p => p[k])) + max(...points.map(p => p[k]))) / 2) as unknown as V
  return { at, r: max(...bits.map(b => hypot(b.at[0] - at[0], b.at[1] - at[1], b.at[2] - at[2]) + b.r)), d: (x, y, z) => { let d = 9; for (const b of bits) d = min(d, b.d(x, y, z)); return d } }
}
export const slab = (at: V, [a, b, c]: V, round = 0.01): Lump => ({ at, r: hypot(a, b, c), d: (x, y, z) => { x = abs(x - at[0]) - a + round; y = abs(y - at[1]) - b + round; z = abs(z - at[2]) - c + round; return hypot(max(x, 0), max(y, 0), max(z, 0)) + min(max(x, y, z), 0) - round } })
/** Lies flat, its hole facing up and down */
export const ring = (at: V, wide: number, thick: number): Lump => ({ at, r: wide + thick, d: (x, y, z) => hypot(hypot(x - at[0], z - at[2]) - wide, y - at[1]) - thick })
/** A drum, on its end */
export const drum = (at: V, r: number, half: number, round = 0.004): Lump => ({ at, r: hypot(r, half), d: (x, y, z) => { const a = hypot(x - at[0], z - at[2]) - r + round, b = abs(y - at[1]) - half + round; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - round } })
/** Only the skin of it */
export const husk = (lump: Lump, thick: number): Lump => ({ at: lump.at, r: lump.r + thick, d: (x, y, z) => abs(lump.d(x, y, z)) - thick })
export const both = (a: Lump, b: Lump): Lump => ({ at: a.at, r: a.r, d: (x, y, z) => max(a.d(x, y, z), b.d(x, y, z)) })
/** Turned about a place, then moved */
export function turned(lump: Lump, about: V, turn: V, by: V = [0, 0, 0]): Lump {
  const back = new Matrix4().compose(new Vector3(about[0] + by[0], about[1] + by[1], about[2] + by[2]), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)).invert().elements
  const at = new Vector3(...lump.at).sub(new Vector3(...about)).applyEuler(new Euler(...turn)).add(new Vector3(...about)).add(new Vector3(...by)).toArray() as unknown as V, [p, q, s] = about
  return { at, r: lump.r, d: (x, y, z) => lump.d(back[0] * x + back[4] * y + back[8] * z + back[12] + p, back[1] * x + back[5] * y + back[9] * z + back[13] + q, back[2] * x + back[6] * y + back[10] * z + back[14] + s) }
}

// ---- Roughness
const grain = (i: number, j: number, k: number) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
/** Soft lumps, -1 to 1 */
export function noise(x: number, y: number, z: number) {
  const i = floor(x), j = floor(y), k = floor(z); x -= i; y -= j; z -= k
  const a = x * x * (3 - 2 * x), b = y * y * (3 - 2 * y), c = z * z * (3 - 2 * z), g = (l: number) => { const e = grain(i, j, k + l), f = grain(i + 1, j, k + l), h = grain(i, j + 1, k + l), m = grain(i + 1, j + 1, k + l); return (e + (f - e) * a) * (1 - b) + (h + (m - h) * a) * b }
  return (g(0) * (1 - c) + g(1) * c) * 2 - 1
}
export const rough = (x: number, y: number, z: number, octaves = 3) => { let v = 0, k = 1, w = 0; for (let o = 0; o < octaves; o++) { v += noise(x, y, z) * k; w += k; k *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; z = z * 2.03 + 9.7 } return v / w }
/** How far somewhere is from a crack, 0 being in one, in a skin split into pieces about one across */
export function split(x: number, y: number, z: number) {
  x += noise(x * 1.7, y * 1.7, z * 1.7) * 0.35; y += noise(x * 1.7 + 31, y * 1.7, z * 1.7) * 0.35; z += noise(x * 1.7, y * 1.7 + 47, z * 1.7) * 0.35
  const i = floor(x), j = floor(y), k = floor(z); let a = 9, b = 9
  for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) { const p = i + u, q = j + v, r = k + w, d = hypot(p + grain(p, q, r) - x, q + grain(p + 57, q, r) - y, r + grain(p, q + 91, r) - z); if (d < a) { b = a; a = d } else if (d < b) b = d }
  return b - a
}

// ---- Putting it together
interface Step { lump: Lump; k: number; cut: boolean; tint?: V }
export class Clay {
  private steps: Step[] = []
  private feel?: (x: number, y: number, z: number, d: number) => number
  private most = 0
  constructor(public tint: V = [1, 1, 1]) {}
  add(lump: Lump, k = 0.02, tint?: V) { this.steps.push({ lump, k, cut: false, tint }); return this }
  cut(lump: Lump, k = 0.01, tint?: V) { this.steps.push({ lump, k, cut: true, tint }); return this }
  /** Pushes the finished surface in and out, never by more than `most` */
  work(most: number, feel: (x: number, y: number, z: number, d: number) => number) { this.most = most; this.feel = feel; return this }
  private run(steps: readonly Step[], x: number, y: number, z: number, colour?: number[]) {
    let d = 9
    for (const { lump, k, cut, tint } of steps) {
      const e = cut ? -lump.d(x, y, z) : lump.d(x, y, z), h = clamp(0.5 + 0.5 * (cut ? e - d : d - e) / k), s = k * h * (1 - h)
      d = cut ? d + (e - d) * h + s : d + (e - d) * h - s
      if (colour && h > 0) { const t = tint ?? (cut ? null : this.tint); if (t) for (let i = 0; i < 3; i++) colour[i] += (t[i] - colour[i]) * h }
    }
    return this.feel && abs(d) < this.most * 3 + 0.03 ? d - this.feel(x, y, z, d) : d
  }
  d = (x: number, y: number, z: number) => this.run(this.steps, x, y, z)
  colour(x: number, y: number, z: number): V { const c = [...this.tint]; this.run(this.steps, x, y, z, c); return c as unknown as V }
  private bounds() { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const { lump, cut, k } of this.steps) if (!cut) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], lump.at[i] - lump.r - k); hi[i] = max(hi[i], lump.at[i] + lump.r + k) } const e = this.most + 0.02; return { lo: lo.map(v => v - e), hi: hi.map(v => v + e) } }
  /** Only what matters round here */
  private near(x: number, y: number, z: number, reach: number) {
    let closest = 9
    for (const { lump, cut } of this.steps) if (!cut) closest = min(closest, lump.d(x, y, z))
    return this.steps.filter(({ lump, k, cut }) => { if (hypot(x - lump.at[0], y - lump.at[1], z - lump.at[2]) - lump.r > reach + k + (cut ? 0 : max(closest, 0) + reach)) return false; const d = lump.d(x, y, z); return cut ? d < reach * 1.4 + k : d < max(closest, 0) + reach * 2.4 + k * 2 })
  }
  /** Skins it, `fine` metres to a square */
  skin(fine: number) {
    const { lo, hi } = this.bounds(), n = lo.map((v, i) => Math.ceil((hi[i] - v) / fine) + 1), B = 8, value = new Float32Array(n[0] * n[1] * n[2]).fill(9), id = (i: number, j: number, k: number) => (k * n[1] + j) * n[0] + i, half = B * fine / 2 * sqrt(3)
    for (let c = 0; c < n[2]; c += B) for (let b = 0; b < n[1]; b += B) for (let a = 0; a < n[0]; a += B) {
      const x = lo[0] + (a + B / 2) * fine, y = lo[1] + (b + B / 2) * fine, z = lo[2] + (c + B / 2) * fine, far = this.d(x, y, z), solid = far < 0 ? -9 : 9
      const some = abs(far) > half * 1.7 + this.most * 2 + 0.05 ? null : this.near(x, y, z, half)
      for (let k = c; k < min(c + B, n[2]); k++) for (let j = b; j < min(b + B, n[1]); j++) for (let i = a; i < min(a + B, n[0]); i++) value[id(i, j, k)] = some ? this.run(some, lo[0] + i * fine, lo[1] + j * fine, lo[2] + k * fine) : solid
    }
    const point = new Map<number, number>(), at: number[] = [], index: number[] = []
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      let x = 0, y = 0, z = 0, crossed = 0
      const v = (a: number, b: number, c: number) => value[id(i + a, j + b, k + c)]
      for (let e = 0; e < 12; e++) { const axis = e >> 2, p = e & 1, q = e >> 1 & 1, a = axis === 0 ? [0, p, q] : axis === 1 ? [p, 0, q] : [p, q, 0], b = axis === 0 ? [1, p, q] : axis === 1 ? [p, 1, q] : [p, q, 1], d0 = v(a[0], a[1], a[2]), d1 = v(b[0], b[1], b[2]); if (d0 < 0 === d1 < 0) continue; const t = d0 / (d0 - d1); crossed++; x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t }
      if (!crossed) continue
      point.set(id(i, j, k), at.length / 3); at.push(lo[0] + (i + x / crossed) * fine, lo[1] + (j + y / crossed) * fine, lo[2] + (k + z / crossed) * fine)
    }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { const p = point.get(a), q = point.get(b), r = point.get(c), s = point.get(d); if (p === undefined || q === undefined || r === undefined || s === undefined) return; if (flip) index.push(p, r, q, p, s, r); else index.push(p, q, r, p, r, s) }
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
      const here = value[id(i, j, k)] < 0
      if (here !== value[id(i + 1, j, k)] < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !here)
      if (here !== value[id(i, j + 1, k)] < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !here)
      if (here !== value[id(i, j, k + 1)] < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !here)
    }
    return { at: Float32Array.from(at), index: Uint32Array.from(index) }
  }
  /** Which way out is */
  out(x: number, y: number, z: number, e = 0.003): [number, number, number] { const a = this.d(x + e, y, z) - this.d(x - e, y, z), b = this.d(x, y + e, z) - this.d(x, y - e, z), c = this.d(x, y, z + e) - this.d(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l] }
}
/** How much of the sky somewhere can see, with all of this about */
export function open(solid: readonly ((x: number, y: number, z: number) => number)[], x: number, y: number, z: number, n: V, reach = 0.16) {
  let seen = 0, all = 0
  for (const w of WAYS) {
    const c = w[0] * n[0] + w[1] * n[1] + w[2] * n[2]; if (c < 0.12) continue
    all += c; let clear = 1
    for (const t of [0.1, 0.3, 0.6, 1]) { const s = t * reach; let d = 9; for (const f of solid) d = min(d, f(x + n[0] * 0.004 + w[0] * s, y + n[1] * 0.004 + w[1] * s, z + n[2] * 0.004 + w[2] * s)); clear = min(clear, clamp(0.5 + d / s * 1.4)); if (!clear) break }
    seen += c * clear
  }
  return seen / all
}
const WAYS: V[] = Array.from({ length: 26 }, (_, i) => { const y = 1 - (i + 0.5) / 13, r = sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, sin(a) * r] })
export type Solid = BufferGeometry
