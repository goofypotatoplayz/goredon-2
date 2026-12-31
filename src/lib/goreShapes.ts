import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Matrix4, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { toothShape } from './noodle'
import { either, gore } from './fleshTone'

/**
 * Everything that comes out of somebody and stays out, cut coarse enough to have a hundred of them on the floor.
 * All of it is painted at its corners, so all of it is the one material, and one draw for each kind there is.
 */
export const LITTER = ['heart', 'liver', 'kidney', 'lung', 'eye', 'rib', 'brain', 'tooth', 'gut', 'meat', 'fat', 'skull', 'spine', 'splinter'] as const
export type Litter = typeof LITTER[number]
/** What gibs are made of, commonest first, and how many of a hundred each one is */
export const MIX: readonly (readonly [Litter, number])[] = [['meat', 58], ['fat', 12], ['splinter', 12], ['skull', 8], ['spine', 5], ['tooth', 5]]
export function litterOf(roll: number): Litter { let at = roll * 100; for (const [kind, share] of MIX) if ((at -= share) < 0) return kind; return 'meat' }
/** How each of them behaves when it hits something. `sticks` is how likely it is to stay on a wall, and `bounce` is how much of its speed it keeps. */
export const MANNERS: Record<Litter, { bounce: number; sticks: number; slides: number; wet: number }> = {
  heart: { bounce: 0.2, sticks: 0.25, slides: 0.5, wet: 1 }, liver: { bounce: 0.08, sticks: 0.8, slides: 0.8, wet: 1 }, kidney: { bounce: 0.2, sticks: 0.4, slides: 0.7, wet: 1 }, lung: { bounce: 0.14, sticks: 0.6, slides: 0.5, wet: 1 }, brain: { bounce: 0.1, sticks: 0.6, slides: 0.7, wet: 1 }, gut: { bounce: 0.06, sticks: 0.75, slides: 0.6, wet: 1 },
  eye: { bounce: 0.55, sticks: 0.12, slides: 1, wet: 0.3 }, rib: { bounce: 0.42, sticks: 0.05, slides: 0.3, wet: 0.2 }, tooth: { bounce: 0.6, sticks: 0, slides: 0, wet: 0 }, splinter: { bounce: 0.46, sticks: 0.12, slides: 0.2, wet: 0.2 }, skull: { bounce: 0.38, sticks: 0.14, slides: 0.5, wet: 0.4 }, spine: { bounce: 0.3, sticks: 0.1, slides: 0.4, wet: 0.5 },
  meat: { bounce: 0.16, sticks: 0.6, slides: 0.9, wet: 1 }, fat: { bounce: 0.1, sticks: 0.7, slides: 0.5, wet: 0.7 },
}

const p = new Vector3(), c = new Color(), d = new Color()
type Paint = (at: Vector3, i: number, out: Color) => void
const flat = (colour: string, rough = 0.22): Paint => (at, _, out) => { out.set(colour).multiplyScalar(1 - rough + rough * 2 * Math.abs(Math.sin(at.x * 131 + at.y * 77 + at.z * 191))) }
/** Bone where it is bone, and what it was wrapped in where it broke */
const marrow = (bone: string, meat: string, wet: (at: Vector3) => number): Paint => (at, _, out) => { const k = Math.min(1, Math.max(0, wet(at) + 0.18 * Math.sin(at.x * 171 + at.z * 97 + at.y * 61))); out.set(bone).lerp(d.set(meat), k) }
function finish(shape: BufferGeometry, paint: Paint, push?: (at: Vector3) => void) {
  const geometry = shape, at = geometry.getAttribute('position'), colours = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); if (push) { push(p); at.setXYZ(i, p.x, p.y, p.z) } paint(p, i, c); c.toArray(colours, i * 3) }
  geometry.setAttribute('color', new BufferAttribute(colours, 3)); if (push) geometry.computeVertexNormals(); geometry.deleteAttribute('uv')
  return geometry
}
const all = (list: BufferGeometry[]) => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g))!
const BONE = either('#dccfb2', '#cfd2c4'), RAW = gore('#16349c'), PINK = gore('#5f8bd6'), FAT = either('#d9ab62', '#a9b9c9')
const curve = (list: number[][]) => new CatmullRomCurve3(list.map(([x, y, z]) => new Vector3(x, y, z)))

function gut() {
  const folds = 5, wide = 0.085, line = new CatmullRomCurve3(Array.from({ length: folds * 5 + 1 }, (_, i) => { const t = i / 5; return new Vector3(Math.sin(t * Math.PI) * wide * (0.65 + 0.2 * Math.sin(t * 2.7)), 0.012 * Math.sin(t * 4.1), (0.5 - i / (folds * 5)) * wide * 2.1 + Math.cos(t * Math.PI * 2) * wide * 0.13) })), rings = 74, around = 6
  const tube = new TubeGeometry(line, rings, 0.017, around)
  const at = tube.getAttribute('position'), n = tube.getAttribute('normal')
  for (let i = 0; i < at.count; i++) { const ring = Math.floor(i / (around + 1)), end = Math.min(ring, rings - ring), more = 0.017 * ((0.82 + 0.36 * Math.abs(Math.sin(ring * 0.9))) * Math.sqrt(Math.min(1, (end + 0.1) / 2.5)) - 1); at.setXYZ(i, at.getX(i) + n.getX(i) * more, at.getY(i) + n.getY(i) * more, at.getZ(i) + n.getZ(i) * more) }
  tube.computeVertexNormals()
  return finish(tube, (q, i, out) => { out.set(Math.floor(i / 7) % 5 === 0 ? RAW : PINK).multiplyScalar(0.7 + 0.3 * Math.abs(Math.sin(q.x * 90 + q.z * 40))) })
}
/** A bit of the lid, with an edge on it that nobody would put in a drawing */
function skull() {
  const lid = (r: number, tone: Paint, inward: boolean) => { const s = new SphereGeometry(r, 7, 5, 0.2, 1.35, 0.55, 1.05), wide = 8; const at = s.getAttribute('position'); for (let i = 0; i < at.count; i++) { const u = i % wide / 7, v = Math.floor(i / wide) / 5, edge = Math.max(0, 1 - Math.min(u, 1 - u, v, 1 - v) * 4), k = Math.sin(i * 12.9) * 0.5 + 0.5; at.setXYZ(i, at.getX(i) * (1 - edge * 0.05), at.getY(i) + edge * (k - 0.5) * 0.42, at.getZ(i) + edge * (k - 0.5) * 0.36) } s.translate(0.52, -0.5, -0.62); if (inward && s.index) { const t = s.index; for (let i = 0; i < t.count; i += 3) { const a = t.getX(i); t.setX(i, t.getX(i + 2)); t.setX(i + 2, a) } } s.computeVertexNormals(); return finish(s, tone) }
  // Bone outside, and the side nobody was ever meant to see
  return all([lid(1, marrow(BONE, RAW, q => 0.1 - q.y * 0.5), false), lid(0.86, flat(RAW, 0.35), true)]).scale(1.9, 1.9, 1.9)
}
/** Three of them, still on the string */
function spine() {
  const bits: BufferGeometry[] = [], tone = marrow(BONE, RAW, q => 0.18 + (Math.abs(q.y % 0.8) < 0.1 ? 0.5 : 0) - q.z * 0.12)
  for (let i = 0; i < 3; i++) {
    const y = (i - 1) * 0.95, turn = (i - 1) * 0.22, drum = new CylinderGeometry(0.52, 0.56, 0.56, 9).rotateY(i).translate(0, y, i === 1 ? 0.07 : 0)
    bits.push(drum); for (const [a, long, r] of [[0, 1.15, 0.13], [2.15, 0.85, 0.12], [-2.15, 0.85, 0.12]]) bits.push(new CylinderGeometry(r * 0.45, r * 1.25, long, 5).rotateX(-Math.PI / 2 - 0.35).translate(0, y - 0.1, -0.3 - long / 2).applyMatrix4(TURN(a + turn)))
  }
  bits.forEach(b => finish(b, tone))
  bits.push(finish(new TubeGeometry(curve([[0, -2.3, 0.2], [0.12, -1.5, 0], [0, 0, 0], [-0.06, 1.4, 0], [0.25, 2, 0.2], [0.1, 2.5, 0.5]]), 12, 0.15, 5), flat(PINK)))
  return all(bits)
}
const TURN = (a: number) => new Matrix4().makeRotationY(a)

function lump(seed: number, long: number, tone: Paint, thin = 1) {
  const s = new SphereGeometry(1, 9, 7)
  return finish(s, tone, q => { const k = 1 + 0.32 * Math.sin(q.x * 3.1 + seed) * Math.sin(q.z * 4.3 + seed * 2) + 0.22 * Math.sin(q.y * 6 + q.x * 5 + seed); q.multiplyScalar(k); q.x *= long; q.y *= 0.62 * thin; q.z += Math.sin(q.x * 1.4 + seed) * 0.4 })
}
/** One of each. Organs are life size, and bits are a unit across and made whatever size they turn out to be. */
export function litterShape(kind: Litter): BufferGeometry {
  switch (kind) {
    case 'heart': return all([finish(new SphereGeometry(0.052, 12, 9), flat(gore('#12329e'), 0.3), q => { const taper = 1 + q.y * 7; q.x *= taper; q.z *= taper * 0.85; q.y *= 1.25; q.x += q.y * 0.25 }), ...[[-0.012, 0.012], [0.02, 0.009], [0.004, 0.008]].map(([x, r], i) => finish(new TubeGeometry(curve([[x, 0.04, 0], [x * 1.4, 0.075, i * 0.012 - 0.01], [x * 2.6, 0.092, i * 0.02 - 0.02]]), 4, r, 6), flat(i ? PINK : gore('#0c2478'))))])
    case 'liver': return finish(new SphereGeometry(0.085, 13, 8), flat(gore('#0b1c62'), 0.3), q => { q.y *= 0.42 * (1 - q.x * 3.4); q.z *= 0.72; q.y += Math.sin(q.x * 40) * 0.004 })
    case 'kidney': return finish(new SphereGeometry(0.04, 11, 8), flat(gore('#17327f'), 0.25), q => { q.y *= 1.35; q.x += q.y * q.y * 9; q.z *= 0.8 })
    case 'lung': return finish(new SphereGeometry(0.075, 12, 10), flat(gore('#4d79c4'), 0.3), q => { q.y *= 1.35; q.x *= 0.62 * (1 - q.y * 3); q.z *= 0.8 })
    case 'brain': return finish(new SphereGeometry(0.09, 26, 18), (q, _, out) => { const n = q.length() / 0.09; out.set(gore('#7ea6dc')).multiplyScalar(Math.max(0.35, Math.min(1.05, (n - 0.72) * 2.6))) }, q => { const n = q.clone().normalize(), fold = Math.sin(n.x * 13 + Math.sin(n.y * 9) * 2) * Math.sin(n.z * 12 + Math.sin(n.x * 8) * 2.2); q.multiplyScalar(1 + 0.1 * (Math.abs(fold) ** 0.5 - 0.5) - 0.2 * Math.exp(-((n.x * 14) ** 2))); q.z *= 1.18; q.y *= 0.82 })
    case 'eye': return all([finish(new SphereGeometry(0.036, 12, 9), (q, _, out) => { out.set(q.z > 0.0335 ? '#07080c' : q.z > 0.028 ? '#3b6fd6' : q.z < -0.02 ? gore('#6d95dd') : '#e6ecf5') }, q => q.applyAxisAngle(X, Math.PI / 2)), finish(new TubeGeometry(curve([[0, 0, -0.032], [0.006, 0.01, -0.062], [-0.007, 0.003, -0.09], [0.004, 0.012, -0.116]]), 7, 0.0058, 5), flat(gore('#2a5fc4')))])
    case 'rib': return all([finish(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI * 0.62; return new Vector3(Math.cos(a) * 0.115, 0, Math.sin(a) * 0.115) })), 11, 0.0095, 5), marrow(BONE, RAW, q => q.x < 0.0 ? 0.8 : q.z < 0.03 ? 0.5 : 0.02)), finish(new SphereGeometry(0.0125, 6, 5).translate(0.115, 0, 0), flat(RAW))])
    case 'tooth': return finish(toothShape(0.62, 0.5, 4, 7).translate(0, -0.5, 0).scale(0.022, 0.03, 0.022), (q, _, out) => { out.set(q.y < -0.005 ? either('#7a2a20', '#5876b8') : '#c9b676') })
    case 'gut': return gut()
    case 'meat': return lump(2, 1.55, (q, i, out) => { out.set(i % 7 < 2 ? PINK : RAW).lerp(d.set(gore('#081a5a')), 0.5 + 0.5 * Math.sin(q.x * 9 + q.y * 14)) })
    case 'fat': return lump(5, 1.9, (q, _, out) => { out.set(FAT).lerp(d.set(RAW), Math.max(0, Math.sin(q.x * 6 + q.z * 5)) * 0.8) }, 0.42)
    case 'skull': return skull()
    case 'spine': return spine()
    case 'splinter': return finish(new CylinderGeometry(0.1, 0.42, 4.4, 5, 5), marrow(BONE, RAW, q => -q.y * 0.45 - 0.2), q => { const t = q.y / 2.2; q.x += 0.3 * t * t + 0.05 * Math.sin(q.y * 9); q.z *= 0.7 + 0.2 * Math.sin(q.y * 5); if (t > 0.9) q.y += q.x * 1.6 })
  }
}
const X = new Vector3(1, 0, 0)
/** A knot of something round the end of a bone, for a stump that broke instead of coming apart */
export function brokenBone(r: number): BufferGeometry {
  const shaft = new CylinderGeometry(1, 1, 1, 11, 7, true).translate(0, 0.5, 0), core = new CylinderGeometry(0.62, 0.62, 0.05, 9).translate(0, 0.46, 0), ring = new TorusGeometry(0.95, 0.22, 5, 11).rotateX(Math.PI / 2).translate(0, 0.06, 0)
  // Longer up one side, in points
  finish(shaft, marrow(BONE, RAW, q => 0.55 - q.y * 1.2), q => { const a = Math.atan2(q.z, q.x), top = 0.68 + 0.24 * Math.sin(a + 0.6) + 0.13 * Math.sin(a * 4 + 1) + 0.09 * Math.sin(a * 7); q.y *= top; q.x *= r * (1 - 0.1 * q.y); q.z *= r * (0.86 - 0.08 * q.y) })
  finish(core, flat(gore('#0c1e6a')), q => { q.x *= r; q.z *= r * 0.86 }); finish(ring, flat(RAW, 0.4), q => { q.x *= r; q.z *= r * 0.86 })
  return all([shaft, core, ring])
}
export const trisOf = (shape: BufferGeometry) => (shape.index?.count ?? shape.getAttribute('position').count) / 3
