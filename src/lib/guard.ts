import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry } from 'three'
import { dice } from './cargoTextures'
import { wingShape } from './knightWings'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'

/**
 * THE ROYAL KNIGHT. He stood at a gate for a very long time, and nobody ever told him he could stop. A white helm with gold on it
 * and one thin blue light behind the slit, white plate, robes with nobody's legs under them, and two wings a good deal bigger than
 * he is (src/lib/knightWings.ts). Everything about him is clean. It is only what he keeps under the floor. Faces +Z.
 */
type V = readonly [number, number, number]
const WHITE: V = [0.9, 0.91, 0.94], SHADE: V = [0.5, 0.56, 0.7], HOLE: V = [0.006, 0.008, 0.016], GOLD: V = [0.92, 0.55, 0.12], DEEP: V = [0.5, 0.26, 0.05], LINEN: V = [0.86, 0.86, 0.88], ROYAL: V = [0.045, 0.1, 0.34], NAVY: V = [0.014, 0.026, 0.1], GILT: V = [1.0, 0.62, 0.15]
export const GUARD_FINGERS = [{ x: -0.07, z: -0.058, turn: 0.2, size: 1.16 }, { x: -0.024, z: -0.076, turn: 0.06, size: 1.34 }, { x: 0.024, z: -0.076, turn: -0.06, size: 1.3 }, { x: 0.068, z: -0.056, turn: -0.2, size: 1.12 }] as const
const bump = (x: number, y: number, wide: number) => Math.exp(-(x * x + y * y) / (wide * wide)), clamp = (v: number) => Math.min(1, Math.max(0, v))
const mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const painted = (kit: Joiner, shape: BufferGeometry, colours: readonly number[], at: V = [0, 0, 0], turn: V = [0, 0, 0], skin: 'plain' | 'scrap' = 'plain') => { kit.shape(skin, shape, at, turn); shape.setAttribute('color', new BufferAttribute(Float32Array.from(colours), 3)) }
/** What he sees out of, from one side to the other: lowest in the middle. src/components/EyeSlit.tsx lights it. */
export const SLIT: readonly V[] = Array.from({ length: 13 }, (_, i): V => { const x = (i / 12 - 0.5) * 0.17, k = Math.abs(x) / 0.085; return [x, slitAt(x), 0.128 - k ** 2.2 * 0.043 + Math.exp(-((x / 0.03) ** 2)) * 0.017 + 0.0045] })
function slitAt(x: number) { return 0.004 + Math.abs(x) * 0.17 }

/** One helm, beaten out of a ball: a keel down the front of it, cheeks, a flare at the back of the neck, and a slit */
function helm(kit: Joiner) {
  const shape = new SphereGeometry(1, 80, 56), p = shape.getAttribute('position'), colours: number[] = []
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.113, y = p.getY(i) * 0.15 + 0.022, z = p.getZ(i) * (p.getZ(i) > 0 ? 0.126 : 0.15); const front = clamp(z / 0.05), low = clamp((-0.01 - y) / 0.1), back = clamp(-z / 0.09)
    // Drawn up to a line over the top, and out to an edge down the middle of his face
    y += Math.exp(-((x / 0.018) ** 2)) * 0.011 * clamp((y - 0.05) / 0.06); z += front * Math.exp(-((x / 0.03) ** 2)) * 0.019 * clamp((0.12 - y) / 0.05)
    x *= 1 + low * (0.1 + back * 0.1); z -= back * low ** 1.5 * 0.034; z -= front * low * 0.004; if (y < -0.1) y = -0.1 + (y + 0.1) * 0.15
    const up = (y - slitAt(x)) / 0.0105, slit = front * clamp(1.6 - Math.abs(up)) * clamp((0.09 - Math.abs(x)) / 0.006), cross = front * clamp((0.0062 - Math.abs(x)) / 0.002) * clamp((y + 0.075) / 0.008) * clamp((slitAt(0) - y) / 0.006), dark = clamp(Math.max(slit, cross) * 1.7 - 0.3)
    z -= dark * 0.017
    // A second plate, over the brow of the first
    const brow = clamp((y - 0.034 - Math.abs(x) * 0.12) / 0.004) * clamp(z / 0.02); z += brow * 0.005; x += Math.sign(x) * brow * 0.003
    colours.push(...mix(mix(WHITE, SHADE, clamp(low * 0.45 + back * 0.12)), HOLE, dark)); p.setXYZ(i, x, y, z)
  }
  // Not an egg, whatever it started as: scripts/sculpt/soften.ts would only round it off again
  Object.assign(shape, { type: 'BufferGeometry' }); shape.computeVertexNormals(); painted(kit, shape, colours)
}
/** A small hard feather, pointing up, with a rib. Gold where it goes in. */
function quill(kit: Joiner, long: number, wide: number, at: V, turn: V) {
  const pos: number[] = [], colours: number[] = [], index: number[] = [], n = 8
  for (const side of [1, -1]) { const base = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, w = wide * Math.min(1, 0.45 + t * 1.6) * Math.sqrt(Math.max(0, 1 - t ** 3.2)) + 0.0004; for (const k of [-1, 0, 1]) { pos.push(k * w, t * long - Math.abs(k) * w * 0.35, side * (k ? 0.0012 : 0.0052)); colours.push(...mix(mix(GOLD, WHITE, clamp((t - 0.1) / 0.1)), SHADE, Math.abs(k) * 0.3)) } if (i < n) for (const k of [0, 1]) { const a = base + i * 3 + k; index.push(...(side > 0 ? [a, a + 1, a + 3, a + 1, a + 4, a + 3] : [a, a + 3, a + 1, a + 1, a + 3, a + 4])) } } }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); shape.setIndex(index); shape.computeVertexNormals(); painted(kit, shape, colours, at, turn)
}
interface Plated { from: number; to: number; top: number; low: number; /** How wide and how deep it is, from its top at 0 to its bottom at 1 */ wide: (t: number, a: number) => number; deep: (t: number, a: number) => number; /** How far its bottom edge comes down in the middle */ point?: number; rim?: readonly [boolean, boolean]; ends?: boolean; at?: V; turn?: V; thick?: number; rows?: number; tint?: V }
/** White plate, bent round him, with an edge of gold on it */
function plated(kit: Joiner, { from, to, top, low, wide, deep, point = 0, rim = [true, true], ends = true, at = [0, 0, 0], turn, thick = 0.009, rows = 10, tint = WHITE }: Plated) {
  const n = Math.max(8, Math.round((to - from) * 6.4)), round = to - from > 6.2, pos: number[] = [], colours: number[] = [], index: number[] = [], lip = Math.min(0.16, 0.013 / Math.abs(top - low)), side = Math.min(0.2, 0.05 / (to - from)), us = [0, ...(ends && !round ? [side] : []), ...Array.from({ length: n - 1 }, (_, i) => (i + 1) / n).filter(u => round || !ends || u > side * 1.2 && u < 1 - side * 1.2), ...(ends && !round ? [1 - side] : []), 1], ts = [0, lip, ...Array.from({ length: rows - 1 }, (_, i) => (i + 1) / rows).filter(t => t > lip * 1.2 && t < 1 - lip * 1.2), 1 - lip, 1], m = us.length
  for (const out of [1, 0]) for (const t of ts) for (const u of us) { const a = from + (to - from) * u, edge = t <= lip && rim[0] || t >= 1 - lip && rim[1] || ends && !round && (u <= side || u >= 1 - side), lift = out ? edge ? 0.0035 : 0 : -thick, y = top + (low - top) * t - point * Math.cos((u - 0.5) * Math.PI) ** 2 * t; pos.push(Math.sin(a) * Math.max(0, wide(t, a) + lift), y - (out ? 0 : thick * 0.7 * +(wide(t, a) < 0.03)), Math.cos(a) * Math.max(0, deep(t, a) + lift)); const c = edge ? mix(GOLD, DEEP, 0.35 * (0.5 - 0.5 * Math.cos(a * 3))) : mix(tint, SHADE, clamp(t * 0.22)); colours.push(...(out ? c : [c[0] * 0.3, c[1] * 0.3, c[2] * 0.34])) }
  const one = m * ts.length; for (let j = 0; j < ts.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i, c = a + m; index.push(a, c, a + 1, a + 1, c, c + 1, a + one, a + 1 + one, c + one, a + 1 + one, c + 1 + one, c + one) }
  const close = (a: number, b: number) => index.push(a, b, a + one, b, b + one, a + one); for (let i = 0; i < m - 1; i++) { close(i, i + 1); close((ts.length - 1) * m + i + 1, (ts.length - 1) * m + i) } if (!round) for (let j = 0; j < ts.length - 1; j++) { close((j + 1) * m, j * m); close(j * m + m - 1, (j + 1) * m + m - 1) }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); shape.setIndex(index); shape.computeVertexNormals(); painted(kit, shape, colours, at, turn)
}
const gem = (kit: Joiner, r: number, at: V) => kit.shape('plain', new IcosahedronGeometry(r, 0).scale(0.8, 1.25, 0.6), at, undefined, [0.12, 0.42, 1.2]).ring('plain', r * 1.05, r * 0.22, [at[0], at[1], at[2] - r * 0.2], undefined, 14, GILT)

/** His badge: four long points and four short ones */
function star(kit: Joiner, r: number, at: V, lean: number) { for (let i = 0; i < 8; i++) { const long = i % 2 ? r * 0.52 : i % 4 ? r * 0.72 : r, point = new ConeGeometry(r * 0.17, long, 4, 1); point.translate(0, long / 2, 0); point.rotateY(Math.PI / 4); point.scale(1, 1, 0.42); point.rotateZ(i * Math.PI / 4); kit.shape('plain', point, at, [lean, 0, 0], GILT) } }

function head() {
  const shell = new Joiner(1303), works = new Joiner(1307), jaw = new Joiner(1319)
  helm(shell)
  // Gold: over the top of him from front to back, along his brow, and round the slit
  shell.strap('plain', [[0, 0.07, 0.143], [0, 0.128, 0.112], [0, 0.178, 0.036], [0, 0.184, -0.03], [0, 0.148, -0.108], [0, 0.07, -0.15], [0, -0.03, -0.152]], 0.011, 0.028, [1, 0, 0], GILT, 34)
  const along = (rise: number, out: number, wide = 0.093): V[] => Array.from({ length: 11 }, (_, i): V => { const x = (i / 10 - 0.5) * 2 * wide, k = Math.abs(x) / 0.085; return [x, slitAt(x) + rise, 0.128 - k ** 2.2 * 0.043 + Math.exp(-((x / 0.03) ** 2)) * 0.017 + out] })
  shell.cord('plain', along(0.0165, 0.002), 0.0042, GILT, 6).cord('plain', along(-0.0165, 0.0), 0.0036, GILT, 6); star(shell, 0.03, [0, 0.07, 0.1475], -0.26)
  for (const s of [-1, 1]) {
    // A rose on each side for his bevor to turn on, and a wing on that
    shell.shape('plain', new CylinderGeometry(0.023, 0.027, 0.012, 20), [s * 0.12, -0.004, 0.0], [0, 0, s * -Math.PI / 2], GILT).shape('plain', new CylinderGeometry(0.0125, 0.0125, 0.012, 8), [s * 0.126, -0.004, 0.0], [0, 0, Math.PI / 2], WHITE)
    for (let i = 0; i < 6; i++) quill(shell, 0.155 - i * 0.017, 0.0165 - i * 0.0007, [s * (0.121 + i * 0.0022), 0.008 - i * 0.004, -0.012 - i * 0.003], [-0.28 - i * 0.235, s * (Math.PI / 2 - 0.62), s * -0.12]); for (let i = 0; i < 5; i++) quill(shell, 0.082 - i * 0.008, 0.0145, [s * (0.1275 + i * 0.0015), 0.006 - i * 0.003, -0.007 - i * 0.003], [-0.36 - i * 0.26, s * (Math.PI / 2 - 0.62), s * -0.14])
  }
  // Nobody has seen in. There is a neck, or there is something for a neck to be made of.
  works.shape('plain', new IcosahedronGeometry(0.084, 2).scale(1, 0.95, 1), [0, -0.055, -0.002], undefined, HOLE)
  for (let i = 0; i < 5; i++) plated(works, { from: -Math.PI, to: Math.PI, top: 0.028, low: -0.022, wide: t => 0.07 + i * 0.005 + t * 0.012, deep: t => 0.07 + i * 0.005 + t * 0.012, rim: [false, true], rows: 3, at: [0, -0.115 - i * 0.034, -0.03 - i * 0.012], turn: [0.24, 0, 0] })
  // The bottom half of his face, which comes down when he has something to say
  const chin = (t: number, a: number) => 0.139 - t * 0.022 + Math.exp(-((Math.sin(a) / 0.24) ** 2)) * 0.016
  plated(jaw, { from: -1.72, to: 1.72, top: 0.034, low: -0.064, wide: t => 0.119 - t * 0.012, deep: chin, point: 0.02, ends: false, rows: 8 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = s * (0.2 + i * 0.17), z = chin(0.4, a) + 0.0005; jaw.box('plain', [0.0055, 0.034 - i * 0.004, 0.005], [Math.sin(a) * 0.1155, -0.006 - i * 0.001, Math.cos(a) * z], [0.12, a, s * 0.1], HOLE) }
  return { shell: shell.build(), works: works.build(), jaw: jaw.build() }
}

interface Hung { from: number; to: number; top: number; low: number; /** Across, and front to back, at the top and at the bottom */ rx: V; rz: V; seed: number; /** How much of its width it has at the very top, for going over a shoulder */ yoke?: number; /** How far up it has picked up the dusk, 0 to 1 */ dusk?: number; torn?: number; trim?: boolean; under?: boolean; at?: V }
/** A length of robe, both sides of it, hung from one angle to another. Gold down its edges, and a hem that has been a long way without once touching the ground. */
function robe(kit: Joiner, { from, to, top, low, rx, rz, seed, dusk = 0.3, torn = 0.13, trim = true, under = false, yoke = 1, at = [0, 0, 0] }: Hung) {
  const r = dice(seed), n = Math.max(7, Math.round((to - from) * 11)), m = 12, pos: number[] = [], uv: number[] = [], colours: number[] = [], index: number[] = [], ragged = Array.from({ length: n + 1 }, (_, i) => low - torn * (0.35 * Math.sin(i * 1.9 + seed) + (i % 3 === seed % 3 ? 1 : 0) * r() + 0.4 * r()))
  for (const side of [1, -1]) { const first = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const along = i / n, a = from + (to - from) * along, t = j / m, y = top + (ragged[i] - top) * t, fold = 1 + (0.045 * Math.sin(a * 11 + seed) + 0.03 * Math.sin(a * 5 + t * 3 + seed)) * (0.35 + t) - (side < 0 ? 0.014 : 0), w = t ** 0.8, over = yoke + (1 - yoke) * Math.min(1, t / 0.14) ** 0.55, wide = (rx[0] + (rx[1] - rx[0]) * w) * fold * over, deep = (rz[0] + (rz[1] - rz[0]) * w) * fold * over
    pos.push(Math.sin(a) * wide, y, Math.cos(a) * deep + rx[2] * t * t); uv.push(a * 0.5, y)
    const edge = Math.min(along, 1 - along) * (to - from), gilt = trim && (edge < 0.055 || Math.abs(t - 0.8) < 0.022 || Math.abs(t - 0.86) < 0.009), blue = clamp((t - 1 + dusk) / dusk) ** 1.6, crease = 0.08 * r() + 0.3 * clamp(-Math.cos(a * 11 + seed)) + 0.2 * clamp(Math.sin(a * 3.1 + t * 9 + seed))
    const c: V = gilt ? mix(GOLD, DEEP, crease) : under ? mix(ROYAL, NAVY, crease + t * 0.3) : mix(mix(LINEN, SHADE, crease * 0.8), SHADE, blue * 0.75), k = side < 0 ? 0.3 : 1; colours.push(c[0] * k, c[1] * k, c[2] * k)
    if (i < n && j < m) { const p = first + j * (n + 1) + i, q = p + n + 1; index.push(...(side > 0 ? [p, q, p + 1, p + 1, q, q + 1] : [p, p + 1, q, p + 1, q + 1, q])) }
  } }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals(); painted(kit, shape, colours, at)
}
/** Links, one after another, hanging from somewhere and swinging a bit */
const chain = (kit: Joiner, from: V, links: number, way: number) => { for (let i = 0; i < links; i++) { const t = i / Math.max(1, links - 1); kit.ring('plain', 0.017, 0.0045, [from[0] + Math.sin(t * 2.6 + way) * 0.04 * t, from[1] - i * 0.027, from[2] + Math.cos(t * 2 + way) * 0.04 * t], [0, i % 2 ? Math.PI / 2 + 0.2 : 0.2, 0], 9, GILT) } }

function trunk() {
  const kit = new Joiner(1327), tail = new Joiner(1361), wing = new Joiner(1367), pec = (a: number) => Math.exp(-(((Math.abs(a) - 0.52) / 0.42) ** 2)) * 0.022
  // A cuirass, front and back, drawn in to a waist, and three hoops under it
  plated(kit, { from: -Math.PI, to: Math.PI, top: 0.31, low: -0.3, wide: t => 0.225 + Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62) * 0.062 - t ** 1.6 * 0.088, deep: (t, a) => 0.15 + Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.66) * 0.052 + (Math.cos(a) > 0 ? pec(a) * Math.exp(-(((t - 0.3) / 0.2) ** 2)) + Math.exp(-((a / 0.1) ** 2)) * 0.012 : 0) - t * 0.012, rows: 16 })
  for (let i = 0; i < 4; i++) plated(kit, { from: -Math.PI, to: Math.PI, top: -0.272 - i * 0.05, low: -0.334 - i * 0.05, wide: t => 0.196 + i * 0.024 + t * 0.02, deep: t => 0.178 + i * 0.016 + t * 0.015, rim: [false, true], rows: 3, point: 0.012 }); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) kit.cord('plain', [[s * 0.02, 0.05 - i * 0.05, 0.222], [s * 0.09, 0.03 - i * 0.055, 0.22], [s * 0.17, 0.055 - i * 0.055, 0.176], [s * 0.225, 0.1 - i * 0.055, 0.105]], 0.0042, GILT, 6)
  // What he belongs to, on the front of him
  star(kit, 0.088, [0, 0.115, 0.2255], -0.04); gem(kit, 0.02, [0, 0.115, 0.238]); plated(kit, { from: -Math.PI, to: Math.PI, top: 0.352, low: 0.3, wide: t => 0.1 + t * 0.118, deep: t => 0.094 + t * 0.05, rim: [true, false], rows: 4, at: [0, 0, -0.012] })
  for (const s of [-1, 1]) {
    // Three plates on each shoulder, and feathers under those
    for (let j = 2; j >= 0; j--) plated(kit, { from: -Math.PI, to: Math.PI, top: 0.1 - j * 0.004, low: 0.0, wide: t => 0.0005 + Math.sqrt(1 - (1 - t) ** 2) * (0.144 - j * 0.003), deep: t => 0.0005 + Math.sqrt(1 - (1 - t) ** 2) * (0.164 - j * 0.004), rim: [false, true], rows: 7, at: [s * (0.355 + j * 0.036), 0.212 - j * 0.046, 0.0], turn: [0, 0, s * (-0.34 - j * 0.26)] })
    for (let j = 0; j < 9; j++) { const a = -1.5 + j * 0.375; quill(kit, 0.155 - Math.abs(a) * 0.02, 0.026, [s * (0.408 + Math.cos(a) * 0.05), 0.135, Math.sin(a) * 0.115], [Math.PI + Math.sin(a) * 0.3, s * (Math.PI / 2 - a * 0.9), 0]) } gem(kit, 0.018, [s * 0.232, 0.262, 0.125])
  }
  // Robes: a back, and one down each side, and a mantle over the top of all of that
  robe(kit, { from: 1.75, to: 4.53, top: 0.345, low: -0.62, yoke: 0.42, rx: [0.3, 0.33, -0.03], rz: [0.2, 0.27, 0], seed: 1367 }); robe(kit, { from: 1.02, to: 1.7, top: 0.1, low: -0.6, rx: [0.29, 0.33, 0], rz: [0.215, 0.275, 0], seed: 1373 }); robe(kit, { from: -1.7, to: -1.02, top: 0.1, low: -0.56, rx: [0.29, 0.33, 0], rz: [0.215, 0.275, 0], seed: 1381 })
  robe(kit, { from: 1.45, to: 4.83, top: 0.37, low: 0.12, rx: [0.13, 0.35, -0.02], rz: [0.12, 0.262, 0], seed: 1399, torn: 0.04 })
  // A tabard, white over blue, from the bottom of the plate
  kit.strap('plain', [[0, -0.3, 0.205], [0, -0.4, 0.262], [0, -0.6, 0.292], [0, -0.84, 0.3]], 0.17, 0.007, [1, 0, 0], GOLD, 18).strap('plain', [[0, -0.3, 0.211], [0, -0.4, 0.268], [0, -0.6, 0.298], [0, -0.826, 0.306]], 0.146, 0.006, [1, 0, 0], ROYAL, 18); star(kit, 0.056, [0, -0.6, 0.303], -0.06)
  // Everything below that is cloth, and there is nothing in it. It stops short of the floor.
  const skirt = [[-0.35, 0.62, -0.72, 1409], [0.5, 1.7, -0.86, 1423], [1.55, 2.7, -0.8, 1427], [2.55, 3.8, -0.98, 1429], [3.65, 4.75, -0.78, 1433], [4.62, 6.0, -0.9, 1439]] as const
  for (const [from, to, low, seed] of skirt) robe(tail, { from, to, top: 0.12, low, rx: [0.27, 0.3, -0.1], rz: [0.255, 0.26, 0], seed, torn: 0.16, at: [0, 0, 0.1] })
  for (let i = 0; i < 6; i++) robe(tail, { from: i * 1.047 + 0.3, to: i * 1.047 + 1.35, top: 0.08, low: -0.8 - (i * 7 % 5) * 0.08, rx: [0.2, 0.17, -0.14], rz: [0.18, 0.15, 0], seed: 1447 + i * 6, torn: 0.26, trim: false, under: true, at: [0, 0, 0.1] })
  chain(tail, [-0.2, 0.09, 0.34], 17, 0.4); chain(tail, [0.2, 0.09, 0.34], 21, 2.2); for (const [x, y] of [[-0.2, -0.38], [0.21, -0.5]] as const) gem(tail, 0.02, [x, y, 0.33])
  const feathers = wingShape(), glow = feathers.getAttribute('color'); wing.shape('plain', feathers, [0, 0, 0]); feathers.setAttribute('color', glow)
  return { trunk: kit.build(), tail: tail.build(), wing: wing.build() }
}

/** Plate, a metre long each, to be pulled to fit. The far end of each is up. */
function arm() {
  const upper = new Joiner(1451), fore = new Joiner(1453), elbow = new Joiner(1459), tube = (kit: Joiner, top: number, low: number, a: number, b: number, rows = 8) => plated(kit, { from: -Math.PI, to: Math.PI, top, low, wide: t => a + (b - a) * t + Math.sin(t * Math.PI) * 0.006, deep: t => a + (b - a) * t + Math.sin(t * Math.PI) * 0.006, rows })
  upper.rod('plain', [0.05, 0.056, 0.98], [0, 0, 0], undefined, 12, NAVY); tube(upper, 0.36, -0.06, 0.066, 0.078); tube(upper, -0.02, -0.3, 0.079, 0.09, 6); for (let i = 0; i < 3; i++) robe(upper, { from: i * 2.094, to: i * 2.094 + 2.3, top: -0.5, low: [0.0, -0.1, 0.06][i], rx: [0.1, 0.14, 0], rz: [0.1, 0.14, 0], seed: 1481 + i * 4, torn: -0.16 })
  fore.rod('plain', [0.04, 0.052, 0.98], [0, 0, 0], undefined, 12, NAVY); tube(fore, 0.4, -0.36, 0.056, 0.088, 10); fore.strap('plain', [[0, 0.36, 0.062], [0, 0, 0.082], [0, -0.32, 0.092]], 0.02, 0.008, [1, 0, 0], GILT, 12); for (const y of [0.2, -0.12]) fore.ring('plain', 0.074 - y * 0.034, 0.005, [0, y, 0], [Math.PI / 2, 0, 0], 22, GILT)
  elbow.shape('plain', new IcosahedronGeometry(0.074, 2), [0, 0, 0], undefined, WHITE); for (const s of [-1, 1]) elbow.shape('plain', new CylinderGeometry(0.034, 0.04, 0.012, 20), [s * 0.07, 0, 0], [0, 0, s * -Math.PI / 2], GILT).shape('plain', new CylinderGeometry(0.019, 0.019, 0.012, 8), [s * 0.077, 0, 0], [0, 0, Math.PI / 2], WHITE)
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build() }
}

/** A gauntlet, points down -Z with its back up. What it has on the end of every finger was not standard issue. */
function hand() {
  const palm = new Joiner(1483), finger = new Joiner(1487), claw = new Joiner(1489)
  palm.box('plain', [0.15, 0.026, 0.1], [0, 0.006, -0.006], undefined, WHITE).box('plain', [0.128, 0.03, 0.07], [0, -0.006, 0.012], undefined, NAVY).box('plain', [0.112, 0.03, 0.05], [0, 0.007, 0.056], undefined, WHITE).box('plain', [0.12, 0.008, 0.012], [0, 0.0215, 0.032], undefined, GILT).box('plain', [0.044, 0.028, 0.062], [0.066, -0.012, 0.032], [0, -0.5, 0], WHITE); plated(palm, { from: -Math.PI, to: Math.PI, top: 0.055, low: -0.05, wide: t => 0.075 - t * 0.019, deep: t => 0.075 - t * 0.019, rows: 4, at: [0, 0, 0.106], turn: [Math.PI / 2, 0, 0] })
  for (const { x, z } of GUARD_FINGERS) palm.shape('plain', new IcosahedronGeometry(0.022, 1), [x, 0.004, z], undefined, WHITE).shape('plain', new IcosahedronGeometry(0.0105, 1), [x, 0.022, z], undefined, GILT); gem(palm, 0.013, [0, 0.03, -0.004])
  finger.between('plain', [0, 0, 0], [0, 0.003, -0.15], 0.0125, 8, 0.011, NAVY); for (let i = 0; i < 3; i++) finger.box('plain', [0.033 - i * 0.002, 0.024, 0.05], [0, 0.005, -0.03 - i * 0.044], [0.1, 0, 0], WHITE); finger.shape('plain', new IcosahedronGeometry(0.0172, 1), [0, 0.003, -0.15], undefined, WHITE)
  claw.between('plain', [0, 0, 0], [0, 0, -0.07], 0.0125, 8, 0.0105, WHITE).ring('plain', 0.0125, 0.0032, [0, 0, -0.062], undefined, 12, GILT); const nail = new ConeGeometry(0.0118, 0.13, 6, 5), at = nail.getAttribute('position'), tints: number[] = []; nail.rotateX(-Math.PI / 2); for (let i = 0; i < at.count; i++) { const d = 0.065 - at.getZ(i); at.setY(i, at.getY(i) - d * d * 2.6); tints.push(...mix(GOLD, DEEP, clamp(d / 0.13))) } nail.computeVertexNormals(); painted(claw, nail, tints, [0, 0.002, -0.125])
  return { palm: palm.build(), finger: finger.build(), claw: claw.build() }
}
let built: Record<MonsterPart | 'wing', Parts> | null = null
export const guardParts = () => built ??= { ...head(), ...trunk(), ...arm(), ...hand() }
