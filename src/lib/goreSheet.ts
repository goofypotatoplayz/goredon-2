import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three'
import { TILE } from './gore'

/**
 * Sixteen ways for it to land, on one sheet, worked out a dot at a time. Red is how deep it is there, green is a stain that
 * was in it anyway, and the last part is whether there is any. What colour that makes it depends on how long ago it was.
 */
const SIDE = 4, DOTS = 80
/** Two round ends and everything between them */
interface Blob { ax: number; ay: number; bx: number; by: number; ra: number; rb: number }
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const grain = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
/** Lumpy, and the same every time */
function cloud(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = grain(ix, iy), b = grain(ix + 1, iy), c = grain(ix, iy + 1), d = grain(ix + 1, iy + 1)
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy
}
const lumps = (x: number, y: number) => cloud(x, y) * 0.6 + cloud(x * 2.3 + 7, y * 2.3 + 3) * 0.28 + cloud(x * 5.1, y * 5.1) * 0.12

/** Near blobs run together, the way two drops do. 1 is the edge of it. */
function pooled(blobs: readonly Blob[], x: number, y: number) {
  let sum = 0
  for (const { ax, ay, bx, by, ra, rb } of blobs) {
    const far = Math.max(ra, rb) * 1.7
    if (x < Math.min(ax, bx) - far || x > Math.max(ax, bx) + far || y < Math.min(ay, by) - far || y > Math.max(ay, by) + far) continue
    const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy, t = long > 1e-9 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / long)) : 0, r = ra + (rb - ra) * t, d = Math.hypot(x - ax - dx * t, y - ay - dy * t)
    if (d < r * 1.7) sum += (1 - d / (r * 1.7)) ** 2 * 5.9
  }
  return sum
}
const dot = (x: number, y: number, r: number): Blob => ({ ax: x, ay: y, bx: x, by: y, ra: r, rb: r })
const line = (ax: number, ay: number, bx: number, by: number, ra: number, rb = ra): Blob => ({ ax, ay, bx, by, ra, rb })

/** Dropped straight on to something: a middle, arms, and whatever the arms threw */
function splat(seed: number): Blob[] {
  const r = dice(seed), out: Blob[] = [dot(0, 0, 0.27)]
  for (let i = 0; i < 5; i++) { const a = r() * 6.3, far = 0.1 + r() * 0.14; out.push(dot(Math.cos(a) * far, Math.sin(a) * far, 0.12 + r() * 0.1)) }
  for (let i = 0, many = 9 + Math.floor(r() * 6); i < many; i++) {
    const a = (i + (r() - 0.5) * 0.9) / many * 6.283, far = 0.36 + r() ** 1.6 * 0.42, c = Math.cos(a), s = Math.sin(a), thick = 0.018 + r() * 0.035
    out.push(line(c * 0.22, s * 0.22, c * far, s * far, thick * 1.5, thick * 0.5), dot(c * far, s * far, thick * (0.9 + r() * 0.7)))
    if (r() < 0.6) { const on = far + 0.06 + r() * 0.12; out.push(line(c * on, s * on, c * (on + 0.03), s * (on + 0.03), thick * 0.7, thick * 0.4)) }
  }
  for (let i = 0; i < 12; i++) { const a = r() * 6.3, far = 0.4 + r() * 0.5; out.push(dot(Math.cos(a) * far, Math.sin(a) * far, 0.008 + r() ** 2 * 0.03)) }
  return out
}
/** Going up the sheet when it hit. The back of it is where it landed, and everything else kept going. */
function streak(seed: number): Blob[] {
  const r = dice(seed), out: Blob[] = [line(0, -0.62, 0, -0.2, 0.1, 0.23), dot((r() - 0.5) * 0.1, -0.12, 0.2)]
  for (let i = 0; i < 9; i++) {
    const x = (i / 8 - 0.5) * 0.52 + (r() - 0.5) * 0.06, to = 0.1 + r() * 0.72 * (1 - Math.abs(x) * 1.1), thick = 0.02 + r() * 0.045
    out.push(line(x * 0.6, -0.15, x * 1.15, to, thick * 1.7, thick * 0.55), dot(x * 1.15, to, thick * 0.95))
    if (r() < 0.7) { const on = to + 0.06 + r() * 0.1; out.push(line(x * 1.2, on, x * 1.24, Math.min(0.94, on + 0.05 + r() * 0.06), thick * 0.65, thick * 0.3)) }
  }
  for (let i = 0; i < 9; i++) out.push(dot((r() - 0.5) * 1.1, -0.3 + r() * 1.1, 0.008 + r() ** 2 * 0.024))
  return out
}
/** Not one big hit. A great many very small ones. */
function spray(seed: number): Blob[] { const r = dice(seed); return Array.from({ length: 95 }, () => { const a = r() * 6.3, far = r() ** 0.75 * 0.92; return dot(Math.cos(a) * far, Math.sin(a) * far, 0.007 + r() ** 3 * 0.042) }) }
/** Fell off the ceiling: round, with a crown on it */
function scab(seed: number): Blob[] { const r = dice(seed), out = [dot(0, 0, 0.36), dot(0.09, 0.05, 0.3)]; for (let i = 0; i < 19; i++) { const a = r() * 6.283, far = 0.44 + r() ** 2 * 0.42, thick = 0.02 + r() * 0.035; if (i % 4) out.push(line(Math.cos(a) * 0.36, Math.sin(a) * 0.36, Math.cos(a) * far, Math.sin(a) * far, thick * 1.6, thick * 0.6)); else out.push(dot(Math.cos(a) * (far + 0.1), Math.sin(a) * (far + 0.1), thick)) } return out }
/** Three fingers and a thumb. The right hand, seen from the back, fingers up. */
const HAND: Blob[] = [dot(0, -0.3, 0.3), dot(0.05, -0.12, 0.27), line(-0.24, 0.12, -0.34, 0.56, 0.105, 0.1), line(0.01, 0.18, 0, 0.72, 0.11, 0.105), line(0.25, 0.12, 0.33, 0.58, 0.105, 0.095), line(-0.28, -0.3, -0.62, -0.02, 0.1, 0.095)]
/** The same idea, with more in it */
const CLAW: Blob[] = [dot(0, -0.42, 0.25), dot(-0.16, -0.24, 0.16), dot(0.17, -0.24, 0.16), ...[-0.42, -0.15, 0.13, 0.4].map((x, i) => line(x * 0.7, -0.1 + (i % 3 ? 0.06 : -0.04), x, 0.38 + (i % 3 ? 0.12 : -0.05), 0.085, 0.06)), ...[-0.42, -0.15, 0.13, 0.4].map((x, i) => line(x * 1.02, 0.5 + (i % 3 ? 0.12 : -0.05), x * 1.12, 0.78 + (i % 3 ? 0.14 : -0.05), 0.03, 0.008)), line(-0.3, -0.42, -0.72, -0.2, 0.08, 0.02)]
/** Three toes and a spur, and most of the weight on the front of it */
const FOOT: Blob[] = [dot(0, -0.1, 0.17), line(0, -0.1, 0, 0.82, 0.14, 0.03), line(-0.06, -0.06, -0.52, 0.56, 0.12, 0.03), line(0.06, -0.06, 0.52, 0.56, 0.12, 0.03), line(0, -0.2, 0.02, -0.74, 0.09, 0.025)]

/** How deep it is at one place on one of them: 1 is the edge, and there is nothing under that. `x` and `y` go from -1 to 1. */
function tiles(): ((x: number, y: number) => number)[] {
  const of = (blobs: Blob[], rough = 0.03) => (x: number, y: number) => pooled(blobs, x + (lumps(x * 7 + 3, y * 7) - 0.5) * rough * 2, y + (lumps(x * 7, y * 7 + 9) - 0.5) * rough * 2)
  /** Something with a hand in it: worn through in the places that did not quite touch */
  const pressed = (blobs: Blob[]) => { const f = of(blobs, 0.022); return (x: number, y: number) => f(x, y) - 9 * Math.max(0, lumps(x * 5 + 40, y * 5) - 0.52) - grain(Math.floor(x * 40), Math.floor(y * 40)) * 0.35 }
  const pool = (seed: number) => {
    const r = dice(seed), wave = Array.from({ length: 6 }, (_, i) => [i + 2, r() * 6.3, 0.085 / (i * 0.55 + 1)] as const), off = Array.from({ length: 7 }, () => { const a = r() * 6.3, far = 0.86 + r() * 0.08; return dot(Math.cos(a) * far, Math.sin(a) * far, 0.012 + r() * 0.03) })
    return (x: number, y: number) => { const a = Math.atan2(y, x), edge = 0.7 + wave.reduce((sum, [n, at, much]) => sum + Math.sin(a * n + at) * much, 0) + (lumps(x * 4 + seed, y * 4) - 0.5) * 0.2 + (cloud(x * 17, y * 17 + seed) - 0.5) * 0.05, d = Math.hypot(x, y); return Math.max(d < edge ? 1 + Math.min(3, (edge - d) * 9) : 0, pooled(off, x, y)) }
  }
  const BEAD = [dot(0, -0.68, 0.25), line(0, -0.6, 0, -0.3, 0.2, 0.12)]
  /** Bristles, all going the same way, running out at both ends */
  const smear = (seed: number) => (x: number, y: number) => {
    const lane = lumps(x * 11 + seed, y * 0.7 + seed) * 0.7 + cloud(x * 26 + seed, y * 1.3) * 0.5, side = 1 - Math.max(0, Math.abs(x) - 0.5) * 2.6, end = Math.min(1, Math.max(0, 0.98 - Math.abs(y) - 0.42 * cloud(x * 9 + seed, y > 0 ? 3 : 8)) * 4.5)
    return Math.max(0, lane * side * end * 3.1)
  }
  /** Thin where it started, and a bead where it has got to. The bottom quarter is the bead. */
  const run = (x: number, y: number) => { const bend = Math.sin(y * 3.4) * 0.05, wide = 0.15 + 0.12 * lumps(y * 3 + 5, 2) + Math.max(0, y - 0.7) * 0.5; return Math.max(y > -0.72 ? Math.max(0, 1 + (wide - Math.abs(x + bend)) * 5) : 0, pooled(BEAD, x + bend, y)) }
  const list: ((x: number, y: number) => number)[] = []
  for (let i = 0; i < 4; i++) list[TILE.splat + i] = of(splat(31 + i * 17))
  for (let i = 0; i < 2; i++) { list[TILE.streak + i] = of(streak(71 + i * 29), 0.02); list[TILE.smear + i] = smear(5 + i * 13); list[TILE.pool + i] = pool(19 + i * 23) }
  list[TILE.spray] = of(spray(97), 0.01); list[TILE.hand] = pressed(HAND); list[TILE.claw] = pressed(CLAW); list[TILE.foot] = pressed(FOOT); list[TILE.scab] = of(scab(43)); list[TILE.run] = run
  return list
}

/** The dots themselves, without anything to put them on */
export function goreDots(dots = DOTS): Uint8Array {
  const wide = dots * SIDE, data = new Uint8Array(wide * wide * 4), list = tiles()
  list.forEach((deep, n) => {
    const left = n % SIDE * dots, low = Math.floor(n / SIDE) * dots
    for (let j = 0; j < dots; j++) for (let i = 0; i < dots; i++) {
      const x = (i + 0.5) / dots * 2 - 1, y = (j + 0.5) / dots * 2 - 1, d = deep(x, y), at = ((low + j) * wide + left + i) * 4
      // Nothing right at the edge of a square, or its neighbour would show
      const edge = i < 1 || j < 1 || i > dots - 2 || j > dots - 2 ? 0 : 1
      data[at] = Math.min(255, Math.max(0, (d - 0.75) / 2.2) * 255); data[at + 1] = lumps(x * 9 + n * 3, y * 9) * 255; data[at + 2] = grain(i + n * 97, j) * 255
      data[at + 3] = edge * Math.min(1, Math.max(0, (d - 0.72) / 0.56)) * 255
    }
  })
  return data
}
let sheet: DataTexture | null = null
export function goreSheet(): DataTexture {
  if (sheet) return sheet
  sheet = new DataTexture(goreDots(), DOTS * SIDE, DOTS * SIDE, RGBAFormat, UnsignedByteType)
  sheet.magFilter = LinearFilter; sheet.minFilter = LinearMipmapLinearFilter; sheet.generateMipmaps = true; sheet.anisotropy = 4; sheet.needsUpdate = true
  return sheet
}
