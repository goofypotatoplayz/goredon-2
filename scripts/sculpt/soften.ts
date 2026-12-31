import { BufferGeometry, Euler, Matrix4, Quaternion, Vector3, type CatmullRomCurve3 } from 'three'
import { Joiner, type Surface } from '../../src/lib/mallLook'
import { Clay, clamp, drum, egg, rod, rope, rough, slab, smooth, type Lump, type V } from './clay'
import type { Cast, Model } from '../sculpt-monsters'

/**
 * Takes a monster that was put together out of boxes, rods and lumps and makes it again out of clay: every corner worn round,
 * every joint run into the next, muscle where there was a lump and rust where there was a picture of some. It listens to the
 * Joiner while the monster is being built (src/lib/<which>.ts), so a monster only has to be described once.
 */
type Note = { skin: Surface; tint: V; shape: BufferGeometry; lump: Lump | null; /** How thick it is at its thinnest */ thin: number }
type Noted = { skin: Surface; shape: BufferGeometry }[] & { notes?: Note[] }
const WHITE: V = [1, 1, 1], tone = (t: number | V | undefined): V => t === undefined ? WHITE : typeof t === 'number' ? [t, t, t] : t

/** The same lump, somewhere else and turned round. Nothing in here is ever stretched. */
function placed(lump: Lump, to: Matrix4): Lump {
  const b = to.clone().invert().elements, at = new Vector3(...lump.at).applyMatrix4(to).toArray() as unknown as V
  return { at, r: lump.r, d: (x, y, z) => lump.d(b[0] * x + b[4] * y + b[8] * z + b[12], b[1] * x + b[5] * y + b[9] * z + b[13], b[2] * x + b[6] * y + b[10] * z + b[14]) }
}
/** What a shape somebody made themselves is nearest to, if it is near anything */
function guess(shape: BufferGeometry): { lump: Lump; thin: number } | null {
  shape.computeBoundingBox(); const { min, max } = shape.boundingBox!, mid = min.clone().add(max).multiplyScalar(0.5), half = max.clone().sub(min).multiplyScalar(0.5), at = mid.toArray() as unknown as V, p = (shape as { parameters?: Record<string, number> }).parameters ?? {}
  const near = (a: number, b: number) => Math.abs(a - b) < Math.max(0.0015, b * 0.05)
  if (shape.type === 'IcosahedronGeometry' || shape.type === 'SphereGeometry' && (p.phiLength ?? 7) > 6.2 && (p.thetaLength ?? 4) > 3.1) return { lump: egg(at, [half.x, half.y, half.z]), thin: Math.min(half.x, half.y, half.z) }
  if (shape.type === 'CylinderGeometry' || shape.type === 'ConeGeometry') { const top = p.radiusTop ?? 0.0005, low = p.radiusBottom ?? p.radius ?? 0, tall = p.height; if (!near(half.y * 2, tall) || Math.max(half.x, half.z) > Math.max(top, low) * 1.08 || !near(mid.y, 0)) return null; return { lump: tube(top, low, tall), thin: Math.max(top, low) } }
  return null
}
/** A rod with ends, a bit rounded, whatever it tapers to */
function tube(top: number, bottom: number, tall: number): Lump {
  if (Math.abs(top - bottom) < 0.002) return drum([0, 0, 0], bottom, tall / 2, Math.min(bottom, tall / 2) * 0.45)
  const thick = (y: number) => bottom + (top - bottom) * clamp(y / tall + 0.5), slope = Math.cos(Math.atan2(Math.abs(bottom - top), tall)), e = Math.min(top, bottom, 0.006) * 0.5
  return { at: [0, 0, 0], r: Math.hypot(Math.max(top, bottom), tall / 2), d: (x, y, z) => { const a = (Math.hypot(x, z) - thick(y)) * slope + e, b = Math.abs(y) - tall / 2 + e; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - e } }
}
const strip = (points: readonly V[], wide: number, thick: number, up: V): Lump => {
  const bits = points.slice(1).map((b, i) => { const a = new Vector3(...points[i]), to = new Vector3(...b), way = to.clone().sub(a), long = way.length(), x = way.normalize(), n = new Vector3().crossVectors(x, new Vector3(...up)).normalize(), y = new Vector3().crossVectors(n, x).normalize(); return placed(slab([0, 0, 0], [long / 2 + thick * 0.4, wide / 2, thick / 2], thick * 0.45), new Matrix4().makeBasis(x, y, n).setPosition(a.add(to).multiplyScalar(0.5))) })
  const all = rope(points, () => wide / 2); return { at: all.at, r: all.r, d: (x, y, z) => { let d = 9; for (const b of bits) d = Math.min(d, b.d(x, y, z)); return d } }
}

/** Has the Joiner write down everything it is asked for */
function listen() {
  const p = Joiner.prototype as unknown as Record<string, (...args: never[]) => unknown> & { base: Matrix4 }, was = { ...Object.fromEntries(['shape', 'box', 'rod', 'ball', 'ring', 'cord', 'strap', 'build'].map(k => [k, p[k]])) } as Record<string, (...args: unknown[]) => unknown>
  const notes = new WeakMap<object, Note[]>(); let next: { lump: Lump; thin: number } | null = null
  const TRS = (at: V, turn: V = [0, 0, 0]) => new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1))
  const as = (name: string, make: (...args: never[]) => { lump: Lump; thin: number } | null) => { (p as Record<string, unknown>)[name] = function (this: object, ...args: never[]) { next = make(...args); const out = was[name].apply(this, args); next = null; return out } }
  ;(p as Record<string, unknown>).shape = function (this: { base: Matrix4 }, skin: Surface, shape: BufferGeometry, at: V, turn?: V, tint?: number | V) {
    const known = next, own = known ? null : guess(shape), to = TRS(at, turn).premultiply(this.base), list = notes.get(this) ?? []; was.shape.call(this, skin, shape, at, turn, tint)
    // What a box, a rod or a cord has said about itself is about where it was before it was put anywhere
    list.push({ skin, tint: tone(tint), shape, lump: known ? placed(known.lump, to) : own ? placed(own.lump, to) : null, thin: known?.thin ?? own?.thin ?? 0 }); notes.set(this, list); next = null; return this
  }
  as('box', (s: Surface, [w, h, d]: V) => { const thin = Math.min(w, h, d) / 2; return { lump: slab([0, 0, 0], [w / 2, h / 2, d / 2], MEAT.has(s) ? Math.min(thin * 0.98, 0.045) : Math.min(thin * 0.62, 0.02)), thin } })
  as('rod', (_s: Surface, [top, bottom, tall]: V) => ({ lump: tube(top, bottom, tall), thin: Math.min(Math.max(top, bottom), tall / 2) }))
  as('ball', (_s: Surface, r: number) => ({ lump: egg([0, 0, 0], [r, r, r]), thin: r }))
  as('ring', (_s: Surface, r: number, thick: number) => ({ lump: { at: [0, 0, 0], r: r + thick, d: (x, y, z) => Math.hypot(Math.hypot(x, y) - r, z) - thick }, thin: thick }))
  as('cord', (_s: Surface, points: readonly V[], r: number) => ({ lump: rope(new CatmullRom(points).getPoints(points.length * 4), () => r), thin: r }))
  as('strap', (_s: Surface, points: readonly V[], wide: number, thick: number, up: V = [0, 1, 0]) => ({ lump: strip(new CatmullRom(points).getPoints(14), wide, thick, up), thin: thick / 2 }))
  ;(p as Record<string, unknown>).build = function (this: object) {
    // Now, and not before: some of it is painted after it has been hung up
    for (const n of notes.get(this) ?? []) n.shape = n.shape.clone()
    const out = was.build.call(this) as Noted; out.notes = notes.get(this) ?? []; return out }
}
import { CatmullRomCurve3 as Curve } from 'three'
class CatmullRom { private c: CatmullRomCurve3; constructor(points: readonly V[]) { this.c = new Curve(points.map(p => new Vector3(...p))) } getPoints(n: number): V[] { return this.c.getPoints(n).map(p => p.toArray() as unknown as V) } }

const lum = (t: V) => t[0] * 0.3 + t[1] * 0.55 + t[2] * 0.15
/** What it is really made of. A picture of rust becomes rust; anything that was painted is paint, and the paint is coming off. */
function real(skin: Surface, t: V): { skin: Surface; tint: V } {
  if (skin !== 'scrap') return { skin, tint: t }
  const top = Math.max(...t), low = Math.min(...t), vivid = (top - low) / Math.max(top, 1e-3)
  if (vivid > 0.72 && lum(t) > 0.12 && t[1] > 0.3) return { skin: 'enamel', tint: [t[0] * 0.8, t[1] * 0.8, t[2] * 0.8] }
  if (vivid > 0.3) return { skin: 'rust', tint: [0.55 + t[0] * 0.6, 0.55 + t[1] * 0.7, 0.55 + t[2] * 0.8] }
  if (lum(t) > 0.7) return { skin: 'rust2', tint: [0.9, 0.9, 0.9] }
  return { skin: 'iron', tint: [0.22 + t[0] * 0.5, 0.22 + t[1] * 0.5, 0.22 + t[2] * 0.5] }
}
/** How far one lump runs into the next, and what the outside of it is like: by what it is made of */
const MEAT = new Set<Surface>(['flesh', 'pallor', 'fur'])
const feel: Partial<Record<Surface, (x: number, y: number, z: number) => number>> = {
  flesh: (x, y, z) => rough(x * 46, y * 9, z * 46, 2) * 0.0046 + rough(x * 19, y * 19, z * 19, 2) * 0.003 + rough(x * 120, y * 40, z * 120, 1) * 0.0007,
  pallor: (x, y, z) => rough(x * 15, y * 15, z * 15, 2) * 0.0032 + (1 - Math.abs(rough(x * 34, y * 58, z * 34, 2))) ** 6 * -0.0022 + rough(x * 95, y * 95, z * 95, 2) * 0.0006,
  fur: (x, y, z) => rough(x * 60, y * 26, z * 60, 3) * 0.006 + rough(x * 14, y * 14, z * 14, 2) * 0.005,
}
const forged = (x: number, y: number, z: number) => rough(x * 24, y * 24, z * 24, 3) * 0.0019 + rough(x * 100, y * 100, z * 100, 2) * 0.0006
const rusted = (x: number, y: number, z: number, n: V): V => { const s = 0.68 + 0.36 * rough(x * 13, y * 13, z * 13), run = smooth(0.12, 0.6, rough(x * 34, y * 5, z * 34)), brown = clamp(0.2 + 0.55 * rough(x * 7 + 3, y * 7, z * 7) + run * 0.45 - n[1] * 0.1); return [s * (1.04 + brown * 0.25), s * (1 - brown * 0.18), s * (0.98 - brown * 0.38)] }
const stains: Partial<Record<Surface, Cast['stain']>> = {
  flesh: (x, y, z) => { const deep = smooth(-0.1, 0.5, rough(x * 17, y * 17, z * 17)), pale = smooth(0.25, 0.6, rough(x * 28 + 9, y * 10, z * 28)); return [1.02 - deep * 0.34 + pale * 0.2, 0.92 - deep * 0.42 + pale * 0.42, 0.9 - deep * 0.42 + pale * 0.34] },
  pallor: (x, y, z) => { const sore = smooth(0.15, 0.62, rough(x * 11 + 4, y * 11, z * 11)), grey = smooth(0.1, 0.6, rough(x * 7, y * 7 + 8, z * 7)); return [1 - grey * 0.2, 0.98 - sore * 0.3 - grey * 0.2, 0.96 - sore * 0.3 - grey * 0.12] },
  fur: (x, y, z) => { const k = 0.72 + 0.5 * rough(x * 40, y * 16, z * 40), dirt = smooth(0, 0.5, rough(x * 9, y * 9, z * 9)); return [k * (1 - dirt * 0.4), k * (1 - dirt * 0.46), k * (1 - dirt * 0.5)] },
}

/** Triangles for each piece, by how much of it anybody ever looks at */
const SHARE: Record<string, number> = { shell: 11000, works: 6000, jaw: 3000, trunk: 15000, tail: 3200, upper: 2200, fore: 2600, elbow: 700, palm: 3000, finger: 620, claw: 420, half: 1900, gun: 5000, pump: 1000, stub: 2600, brace: 2600, knuckle: 800, thigh: 3000, shin: 3000, knee: 800, foot: 2200, wrist: 1100, /** The Outlaw's, and most of a coat is not clay */ hat: 900, thruster: 3000, drum: 1200, hammer: 500, yoke: 2600, sinew: 1500, brass: 300 }
const FINE: Record<string, number> = { shell: 0.0034, jaw: 0.003, works: 0.0036, palm: 0.0032, finger: 0.0021, claw: 0.0018, half: 0.003, trunk: 0.0052, elbow: 0.0032, gun: 0.0032, foot: 0.0036, hammer: 0.0022, yoke: 0.003, sinew: 0.0026, thruster: 0.003 }
export function soften(build: () => Record<string, unknown>, extra: Partial<Record<string, (clay: (skin: Surface) => Clay) => void>> = {}, /** Triangles for a part of this one, where the usual is more than it needs */ share: Record<string, number> = {}, /** How far gone it is, where the usual is 1 */ rust = 1): Model {
  const model: Model = {}
  for (const [name, raw] of Object.entries(build())) {
    const pieces = raw as Noted; if (!pieces?.length) { model[name] = { cast: [] }; continue }
    const notes = pieces.notes; if (!notes) { model[name] = { cast: [], hard: pieces.map(p => ({ skin: p.skin, shape: p.shape.index ? p.shape : p.shape })) }; continue }
    const clays = new Map<Surface, { clay: Clay; size: number; many: number }>(), hard: { skin: Surface; shape: BufferGeometry }[] = [], fine = FINE[name] ?? 0.004
    const clayOf = (skin: Surface) => { let c = clays.get(skin); if (!c) clays.set(skin, c = { clay: new Clay(), size: 0, many: 0 }); return c }
    for (const n of notes) {
      const { skin, tint } = real(n.skin, n.tint), k = MEAT.has(skin) ? clamp(n.thin * 0.95, 0.005, 0.042) : clamp(n.thin * 0.18, 0.002, 0.006)
      if (!n.lump || n.thin < fine * 1.35) { const c = n.shape.getAttribute('color'); if (skin !== n.skin) for (let i = 0; i < c.count; i++) c.setXYZ(i, ...tint); hard.push({ skin, shape: n.shape }); continue }
      const c = clayOf(skin); c.clay.add(n.lump, k, tint); c.size += n.lump.r ** 1.5; c.many++
    }
    extra[name]?.(skin => clayOf(skin).clay)
    const whole = [...clays.values()].reduce((s, c) => s + c.size, 0) || 1
    model[name] = { cast: [...clays].map(([skin, { clay, size }]) => ({ skin, clay: clay.work(MEAT.has(skin) ? 0.007 : 0.0026, feel[skin] ?? forged), fine, keep: Math.max(300, Math.round((share[name] ?? SHARE[name] ?? 3000) * size / whole)), stain: stains[skin] ?? (skin === 'plain' ? undefined : rust === 1 ? rusted : (x, y, z, n) => rusted(x, y, z, n).map(v => 1 + (v - 1) * rust) as unknown as V) })), hard }
  }
  return model
}
listen()
