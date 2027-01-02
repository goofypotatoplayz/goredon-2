import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import type { Beast } from './beasts'
import type { BeastPart, Pieces } from './beastShapes'
import { dice } from './cargoTextures'
import { bloodColour } from './fleshTone'
import type { Surface } from './mallLook'

/**
 * WHAT HAS HAPPENED TO THEM SINCE. They were all made some time ago, and none of them have been looked after. Everything in here grows out of, or has been
 * stuck into, or is hanging off one of them, wherever on it there turned out to be room; and whatever was clean is not. It is worked out once, when one of
 * them turns up, and goes into the lumps it is already drawn in, so nobody's headset has anything more to do. Metres, before anybody is made bigger.
 */
export type Roll = () => number
/** Corners, which way each faces, what colour it is, and how they join up. Grown upwards from nought, along y. */
export interface Bit { at: number[]; n: number[]; c: number[]; i: number[] }
const A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3(), ink = new Color(), ink2 = new Color()
const tri = (b: Bit, p: readonly number[], q: readonly number[], r: readonly number[], a: Color, c: Color = a, d: Color = c) => { A.fromArray(p as number[]); B.fromArray(q as number[]); C.fromArray(r as number[]); N.copy(B).sub(A).cross(C.clone().sub(A)).normalize(); const k = b.at.length / 3; b.at.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) b.n.push(N.x, N.y, N.z); for (const t of [a, c, d]) b.c.push(t.r, t.g, t.b); b.i.push(k, k + 1, k + 2) }
const quad = (b: Bit, p: readonly number[], q: readonly number[], r: readonly number[], s: readonly number[], a: Color, c: Color = a) => { tri(b, p, q, r, a, a, c); tri(b, p, r, s, a, c, c) }
export const fresh = (): Bit => ({ at: [], n: [], c: [], i: [] })
type Path = readonly (readonly [x: number, y: number, z: number, r: number, k: number])[]
/** A tube that follows something, `k` of the way from one colour to another at each bend. A last one with no width to it makes a point. */
function tube(b: Bit, path: Path, sides: number, from: Color, to: Color, flat = 1) {
  const ring = (i: number) => { const [x, y, z, r] = path[i], a = path[Math.max(0, i - 1)], c = path[Math.min(path.length - 1, i + 1)], way = new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), side = new Vector3(Math.abs(way.x) > 0.9 ? 0 : 1, 0, Math.abs(way.x) > 0.9 ? 1 : 0).cross(way).normalize(), over = side.clone().cross(way); return Array.from({ length: sides }, (_, k) => { const t = k / sides * 6.2832, s = Math.sin(t) * r, d = Math.cos(t) * r * flat; return [x + side.x * s + over.x * d, y + side.y * s + over.y * d, z + side.z * s + over.z * d] }) }
  for (let i = 0; i + 1 < path.length; i++) { const p = ring(i), q = ring(i + 1), a = from.clone().lerp(to, path[i][4]), c = from.clone().lerp(to, path[i + 1][4]); for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; if (path[i + 1][3] < 1e-4) tri(b, p[k], q[k], p[l], a, c, a); else { tri(b, p[k], q[k], q[l], a, c, c); tri(b, p[k], q[l], p[l], a, c, a) } } }
  return b
}
/** Something that grew, and leaned as it did */
export const spike = (r: Roll, long: number, wide: number, from: string, to: string, bend = 0.3, sides = 5, flat = 1): Bit => { const a = r() * 6.28, by = long * bend * (0.4 + r()), bx = Math.cos(a) * by, bz = Math.sin(a) * by; return tube(fresh(), [[0, -long * 0.12, 0, wide * 1.25, 0], [bx * 0.12, long * 0.28, bz * 0.12, wide * 0.8, 0.15], [bx * 0.5, long * 0.66, bz * 0.5, wide * 0.42, 0.6], [bx, long, bz, 0, 1]], sides, ink.set(from).clone(), ink2.set(to).clone(), flat) }
/** Knocked in, and not straight */
export const nail = (r: Roll, long: number, wide: number, iron: string, head = true): Bit => { const b = fresh(), t = ink.set(iron).clone().multiplyScalar(0.75 + r() * 0.5), lean = (r() - 0.5) * long * 0.35, top = ink2.set('#8a6a50').clone(); tube(b, [[0, -long * 0.3, 0, wide, 0], [lean * 0.2, long * 0.4, 0, wide, 0.2], [lean, long, 0, wide, 0.5]], 5, t, top); if (head) tube(b, [[lean, long * 0.97, 0, wide * 2.3, 0.3], [lean * 1.03, long * 1.03, 0, wide * 2.1, 0.6], [lean * 1.03, long * 1.035, 0, 0, 0.7]], 6, t, top); return b }
/** A strip of something, both sides of it, hanging from where it was torn. `down` is which way down is from there. */
export function rag(r: Roll, long: number, wide: number, from: string, to: string, down: Vector3, out: Vector3): Bit {
  const b = fresh(), n = 4, side = out.clone().cross(down).normalize(), twist = (r() - 0.5) * 1.1, a = ink.set(from).clone(), c = ink2.set(to).clone(), rows: number[][][] = []
  for (let i = 0; i <= n; i++) { const t = i / n, w = wide * (1 - t * 0.35) * (i === n ? 0.3 + r() * 0.5 : 0.85 + r() * 0.3) / 2, sway = Math.sin(t * 3 + twist * 3) * long * 0.06, at = down.clone().multiplyScalar(long * t).addScaledVector(out, 0.012 + Math.sin(t * 2.4) * long * 0.1).addScaledVector(side, sway), s = side.clone().applyAxisAngle(down, twist * t); rows.push([at.clone().addScaledVector(s, -w).toArray(), at.clone().addScaledVector(s, w).toArray()]) }
  for (let i = 0; i < n; i++) { const k = a.clone().lerp(c, i / n), l = a.clone().lerp(c, (i + 1) / n), [p, q] = rows[i], [s, t] = rows[i + 1]; quad(b, p, q, t, s, k, l); quad(b, q, p, s, t, k, l) } return b
}
/** The end of a sword, or a girder, or a bone, and it does not matter which once it is in */
export const blade = (r: Roll, long: number, wide: number, from: string, to: string): Bit => { const b = fresh(), a = ink.set(from).clone(), c = ink2.set(to).clone(), w = wide / 2, d = wide * 0.13, y0 = -long * 0.15, y1 = long * (0.68 + r() * 0.1), skew = (r() - 0.5) * wide; for (const s of [-1, 1]) { const e = (x: number) => s < 0 ? -x : x; quad(b, [e(-w), y0, 0], [0, y0, s * d], [0, y1, s * d], [e(-w * 0.86), y1, 0], a, c); quad(b, [0, y0, s * d], [e(w), y0, 0], [e(w * 0.86), y1, 0], [0, y1, s * d], a, c); tri(b, [e(-w * 0.86), y1, 0], [0, y1, s * d], [skew, long, 0], c); tri(b, [0, y1, s * d], [e(w * 0.86), y1, 0], [skew, long, 0], c) } return b }
/** Somebody left it in */
export const sword = (r: Roll, long: number): Bit => { const b = tube(fresh(), [[0, -long * 0.2, 0, 0.014, 0], [0, long * 0.7, 0, 0.012, 0.3]], 4, ink.set('#6c6a66').clone(), ink2.set('#8e8a82').clone(), 0.35), g = ink.set('#6b5330').clone(), h = ink2.set('#2e2118').clone(); tube(b, [[-0.06, long * 0.7, 0, 0.008, 0], [0.06, long * 0.7 + (r() - 0.5) * 0.02, 0, 0.008, 0.2]], 5, g, h); return tube(b, [[0, long * 0.7, 0, 0.009, 0.8], [0, long * 0.93, 0, 0.01, 1], [0, long * 0.95, 0, 0.017, 0.1], [0, long, 0, 0, 0]], 5, g, h) }
/** Shells: whatever lives in them is still in there */
export function barnacles(r: Roll, many: number, big: number): Bit { const b = fresh(), pale = ink.set('#b9b39c').clone(), dark = ink2.set('#3a3c33').clone(); for (let i = 0; i < many; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * big * 2.4, x = Math.cos(a) * d, z = Math.sin(a) * d, s = big * (0.45 + r() * 0.75), h = s * (0.8 + r() * 0.5); tube(b, [[x, -s * 0.3, z, s, 0.25], [x, h * 0.6, z, s * 0.72, 0.05], [x, h, z, s * 0.42, 0], [x, h * 0.55, z, 0, 1]], 6, pale.clone().multiplyScalar(0.75 + r() * 0.35), dark) } return b }
/** Hair, or wire, or the inside of a cushion */
export const tuft = (r: Roll, many: number, long: number, thin: number, from: string, to: string, spread = 0.7): Bit => { const b = fresh(), a = ink.set(from).clone(), c = ink2.set(to).clone(); for (let i = 0; i < many; i++) { const w = r() * 6.28, s = spread * r(), l = long * (0.55 + r() * 0.6), x = Math.cos(w) * s * l, z = Math.sin(w) * s * l; tube(b, [[x * 0.1, -l * 0.08, z * 0.1, thin, 0], [x * 0.35, l * 0.5, z * 0.35, thin * 0.8, 0.5], [x * 1.1, l * (1 - s * 0.4), z * 1.1, 0, 1]], 3, a, c) } return b }
/** From one place on it to another, hanging down between the two */
export function cable(r: Roll, to: Vector3, out: Vector3, thick: number, from: string, tip: string, sag: number, sides = 5, n = 7): Bit { return tube(fresh(), Array.from({ length: n }, (_, i) => { const t = i / (n - 1), up = Math.sin(t * Math.PI); return [to.x * t + out.x * up * sag * 0.5, to.y * t + out.y * up * sag * 0.5 - up * sag, to.z * t + out.z * up * sag * 0.5, thick * (0.9 + r() * 0.2), i % 2 * 0.25] as const }), sides, ink.set(from).clone(), ink2.set(tip).clone()) }
/** A scrap of plate, curling away from whatever was under it */
export const flake = (r: Roll, size: number, from: string, to: string): Bit => { const b = fresh(), a = ink.set(from).clone().multiplyScalar(0.8 + r() * 0.4), c = ink2.set(to).clone(), n = 5, lift = 0.3 + r() * 0.6, edge = Array.from({ length: n }, (_, i) => { const t = i / n * 6.28 + r() * 0.5, d = size * (0.6 + r() * 0.5), x = Math.cos(t) * d; return [x, 0.006 + Math.max(0, x / size + 0.4) ** 1.6 * size * lift, Math.sin(t) * d] }), mid = [0, 0.008, 0]; for (let i = 0; i < n; i++) { const p = edge[i], q = edge[(i + 1) % n]; tri(b, mid, q, p, a, c, c); tri(b, [0, -0.01, 0], p, q, c, c, c) } return b }

// ---- Where it goes --------------------------------------------------------------------------------------------------------
export interface Spot { at: Vector3; n: Vector3; /** The nearest corner of whatever it is on */ i: number }
/** Somewhere on the outside of a part, as likely in one place as another for however much of it there is */
export function places(pieces: Pieces, skins: readonly Surface[] | null, r: Roll, many: number, room: number, may: (s: Spot) => boolean): Spot[] {
  const tris: { g: BufferGeometry; i: number; sum: number }[] = []; let sum = 0
  for (const { skin, shape } of pieces) { if (skins && !skins.includes(skin)) continue; const at = shape.getAttribute('position'), ix = shape.index; if (!ix) continue; for (let i = 0; i < ix.count; i += 3) { A.fromBufferAttribute(at, ix.getX(i)); B.fromBufferAttribute(at, ix.getX(i + 1)); C.fromBufferAttribute(at, ix.getX(i + 2)); sum += B.sub(A).cross(C.sub(A)).length(); tris.push({ g: shape, i, sum }) } }
  const out: Spot[] = []; if (!sum) return out
  for (let tries = 0; tries < many * 26 && out.length < many; tries++) {
    const want = r() * sum; let low = 0, high = tris.length - 1; while (low < high) { const mid = low + high >> 1; if (tris[mid].sum < want) low = mid + 1; else high = mid }
    const { g, i } = tris[low], at = g.getAttribute('position'), nor = g.getAttribute('normal'), ix = g.index!; let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w } const k = [1 - u - w, u, w], s: Spot = { at: new Vector3(), n: new Vector3(), i: ix.getX(i + k.indexOf(Math.max(...k))) }
    for (let c = 0; c < 3; c++) { s.at.addScaledVector(A.fromBufferAttribute(at, ix.getX(i + c)), k[c]); s.n.addScaledVector(A.fromBufferAttribute(nor, ix.getX(i + c)), k[c]) }
    if (s.n.lengthSq() < 0.01) continue; s.n.normalize(); if (may(s) && out.every(o => o.at.distanceTo(s.at) > room)) out.push(s)
  }
  return out
}
const turnedBy = new Vector3(), other = new Vector3(), third = new Vector3()
/** Stands it up where it goes, pointing the way that place faces */
export function plant(to: Bit, bit: Bit, at: Vector3, way: Vector3 | null, spin: number) {
  const first = to.at.length / 3; if (way) { turnedBy.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize().applyAxisAngle(way, spin); other.copy(turnedBy).cross(way) }
  const put = (src: number[], dst: number[], from: Vector3 | null) => { for (let i = 0; i < src.length; i += 3) { if (way) third.set(0, 0, 0).addScaledVector(turnedBy, src[i]).addScaledVector(way, src[i + 1]).addScaledVector(other, src[i + 2]); else third.fromArray(src, i); if (from) third.add(from); dst.push(third.x, third.y, third.z) } }
  // Facing the right way out, whichever hand that frame turned out to be
  put(bit.at, to.at, at); put(bit.n, to.n, null); to.c.push(...bit.c); const mirrored = way ? turnedBy.clone().cross(way).dot(other) < 0 : false; for (let i = 0; i < bit.i.length; i += 3) to.i.push(first + bit.i[i], first + bit.i[i + (mirrored ? 2 : 1)], first + bit.i[i + (mirrored ? 1 : 2)])
}
/** Goes into whatever it is drawn with already, near and far */
function join(pieces: Pieces, skin: Surface, bit: Bit, size: number) {
  if (!bit.i.length) return; const own = pieces.find(p => p.skin === skin), uv: number[] = []; for (let i = 0; i < bit.at.length; i += 3) uv.push((bit.at[i] + bit.at[i + 2]) * size, bit.at[i + 1] * size)
  const more = { position: bit.at, normal: bit.n, color: bit.c, uv } as Record<string, number[]>, base = own?.shape, had = base?.getAttribute('position').count ?? 0, shape = new BufferGeometry()
  for (const [name, each] of [['position', 3], ['uv', 2], ['normal', 3], ['color', 3]] as const) { const was = base?.getAttribute(name), all = new Float32Array(had * each + more[name].length); if (was) for (let i = 0; i < had; i++) for (let k = 0; k < each; k++) all[i * each + k] = was.getComponent(i, k); all.set(more[name], had * each); shape.setAttribute(name, new BufferAttribute(all, each)) }
  const index = (from: ArrayLike<number> | undefined, every = 1) => { const extra = every === 1 ? bit.i : bit.i.filter((_, i) => Math.floor(i / 3) % every === 0), all = [...Array.from(from ?? []), ...extra.map(i => i + had)]; return new BufferAttribute(had + bit.at.length / 3 > 65535 ? Uint32Array.from(all) : Uint16Array.from(all), 1) }
  shape.setIndex(index(base?.index?.array)); const thin = (g: BufferGeometry | undefined, every: number) => { const f = new BufferGeometry(); for (const [name, a] of Object.entries(shape.attributes)) f.setAttribute(name, a); f.setIndex(index(g?.index?.array, every)); return f }
  const far = own ? own.far?.map(g => thin(g, 1)) : [thin(undefined, 1), thin(undefined, 1)]
  if (own) { own.shape = shape; if (far) own.far = far } else pieces.push({ skin, shape, far })
}

// ---- Dirt ----------------------------------------------------------------------------------------------------------------
const wave = (x: number, y: number, z: number) => Math.sin(x * 1.7 + Math.sin(y * 1.3 + z) * 1.6) * Math.sin(y * 1.9 + Math.sin(z * 1.1 - x) * 1.5) * 0.6 + Math.sin(z * 2.7 + Math.sin(x * 2.1) * 1.3) * Math.sin(x * 2.3 + y * 1.7) * 0.4
/** Changes what colour something is, corner by corner. `tell` is given where it is, which way it faces, and what colour it was. */
export function weather(pieces: Pieces | undefined, skins: readonly Surface[], tell: (at: Vector3, n: Vector3, c: Color) => void) {
  const at = new Vector3(), n = new Vector3(), c = new Color()
  for (const { skin, shape } of pieces ?? []) { if (!skins.includes(skin)) continue; const p = shape.getAttribute('position'), q = shape.getAttribute('normal'), t = shape.getAttribute('color') as BufferAttribute; for (let i = 0; i < p.count; i++) { at.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i); c.fromBufferAttribute(t, i); tell(at, n, c); t.setXYZ(i, c.r, c.g, c.b) } t.needsUpdate = true }
}
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** What everybody has in them, once it has been on something for a month */
export const DRIED = bloodColour === 'red' ? '#2c0806' : '#0a1236', WET = bloodColour === 'red' ? '#5e0d0a' : '#10268c'

// ---- Each of them --------------------------------------------------------------------------------------------------------
type Parts = Partial<Record<BeastPart, Pieces>>
interface Rule { part: BeastPart; skin: Surface; /** Out of which of its surfaces. All of them, otherwise. */ from?: readonly Surface[]; many: number; room: number; may: (s: Spot) => boolean; make: (r: Roll, s: Spot, all: Spot[], i: number) => Bit; /** It hangs, or runs to somewhere, rather than standing up */ hangs?: boolean }
const DOWN = new Vector3(0, -1, 0), behind = (s: Spot) => s.n.z < 0.1 && s.at.z < 0.06, over = (s: Spot) => s.n.y > 0.25, round = () => true
export const between = (r: Roll, s: Spot, all: Spot[], i: number, thick: number, a: string, b: string, sag: number) => { const o = all[(i + 1) % all.length]; return cable(r, o.at.clone().sub(s.at).clampLength(0, 0.55), s.n, thick, a, b, sag * (0.6 + r() * 0.8)) }
const tatters = (part: BeastPart, skin: Surface, many: number, long: number, wide: number, a: string, b: string, may: (s: Spot) => boolean, room = 0.05): Rule => ({ part, skin, many, room, may, hangs: true, make: (r, s) => rag(r, long * (0.5 + r() * 0.9), wide * (0.6 + r() * 0.8), a, b, DOWN, s.n.clone().setY(0).normalize()) })
const BONE = '#b5a98a', BONE_TIP = '#e2d9bd', IRON = '#4a4541', RUSTY = '#6b4430', BLACK = '#1a1715'
const RULES: Record<Beast, readonly Rule[]> = {
  // Hammered back together by somebody who only had the one sort of nail
  peanut: [
    { part: 'shell', skin: 'plain', many: 26, room: 0.045, may: s => s.n.z < 0.35 && s.at.y > -0.08, make: r => nail(r, 0.07 + r() * 0.1, 0.0052, IRON) },
    { part: 'trunk', skin: 'plain', many: 22, room: 0.07, may: s => behind(s) && s.at.y > -0.3, make: r => blade(r, 0.16 + r() * 0.2, 0.05 + r() * 0.04, '#5b3b22', '#b78a58') }, tatters('trunk', 'plain', 20, 0.34, 0.06, '#54361f', '#1e140d', s => s.at.y < 0 && s.n.y < 0.5),
    { part: 'trunk', skin: 'rust', many: 16, room: 0.09, may: round, make: r => nail(r, 0.09 + r() * 0.08, 0.006, '#9a7a68') }, { part: 'upper', skin: 'plain', many: 7, room: 0.08, may: round, make: r => blade(r, 0.1 + r() * 0.1, 0.035, '#54361f', '#a87d50') }, tatters('fore', 'plain', 6, 0.16, 0.035, '#54361f', '#1e140d', round),
  ],
  // It sets as it runs, and the newest of it is still lit at the root
  molten: [
    { part: 'trunk', skin: 'slag', many: 34, room: 0.06, may: s => over(s) || behind(s) && s.at.y > -0.35, make: r => spike(r, 0.13 + r() ** 2 * 0.34, 0.03 + r() * 0.022, '#ff66d9', '#595900', 0.22, 5, 0.75) }, { part: 'shell', skin: 'slag', many: 20, room: 0.035, may: s => s.n.y > 0.1 && s.n.z < 0.45, make: r => spike(r, 0.09 + r() * 0.17, 0.02, '#ff66e0', '#4d4d00', 0.25, 5, 0.7) },
    { part: 'upper', skin: 'slag', many: 9, room: 0.08, may: round, make: r => spike(r, 0.08 + r() * 0.12, 0.022, '#e066b0', '#595900', 0.3, 5) }, { part: 'fore', skin: 'slag', many: 7, room: 0.09, may: round, make: r => spike(r, 0.05 + r() * 0.07, 0.018, '#e06690', '#595900', 0.3, 5) },
    { part: 'trunk', skin: 'plain', many: 9, room: 0.1, may: s => s.at.y > -0.3, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.013, '#191412', '#4d2c1c', 0.16) },
  ],
  // Anything that stays down there long enough gets lived on
  dredge: [
    { part: 'trunk', skin: 'bone', many: 30, room: 0.06, may: s => s.n.y > -0.4, make: r => barnacles(r, 5 + Math.floor(r() * 5), 0.017 + r() * 0.016) }, { part: 'shell', skin: 'bone', many: 11, room: 0.05, may: s => s.n.z < 0.3 && s.at.y > -0.05, make: r => r() < 0.5 ? barnacles(r, 6, 0.014) : spike(r, 0.12 + r() * 0.16, 0.016, '#6d4a44', '#c7a08d', 0.5, 5) },
    { part: 'trunk', skin: 'bone', many: 15, room: 0.08, may: s => over(s) && s.at.y > 0.05 || behind(s), make: r => spike(r, 0.14 + r() * 0.24, 0.02, '#5f3f3c', '#cfa791', 0.6, 5) }, tatters('trunk', 'weed', 26, 0.5, 0.045, '#4f5a36', '#20281c', s => s.n.y < 0.6, 0.06), tatters('upper', 'weed', 8, 0.3, 0.035, '#4f5a36', '#20281c', round), tatters('fore', 'weed', 6, 0.22, 0.03, '#4f5a36', '#20281c', round),
  ],
  // There was a lot more wire on the inside of it than there was room for
  coil: [
    { part: 'trunk', skin: 'iron', many: 38, room: 0.045, may: s => behind(s) || over(s), make: r => tuft(r, 4, 0.16 + r() * 0.22, 0.0042, '#4a4038', '#8c7c6c', 0.55) }, { part: 'shell', skin: 'iron', many: 20, room: 0.035, may: s => s.n.y > -0.1 && s.n.z < 0.35, make: r => tuft(r, 3, 0.11 + r() * 0.15, 0.0036, '#4a4038', '#8c7c6c', 0.6) },
    { part: 'trunk', skin: 'braid', many: 14, room: 0.08, may: s => s.at.y > -0.35, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.011, '#7d1712', '#2c0a08', 0.14) }, { part: 'trunk', skin: 'rust2', many: 14, room: 0.08, may: s => s.n.z < 0.5, make: r => blade(r, 0.1 + r() * 0.15, 0.045, '#5c4030', '#a27250') },
  ],
  // Part of a building, and it took some of that with it
  gantry: [
    { part: 'trunk', skin: 'iron', many: 20, room: 0.08, may: s => over(s) || behind(s), make: r => nail(r, 0.2 + r() * 0.34, 0.0085, '#55453c', false) }, { part: 'trunk', skin: 'plain', many: 18, room: 0.07, may: s => s.at.y > -0.4, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.01, ['#8d2f22', '#20201f', '#a07a26', '#31485c'][i % 4], '#17130f', 0.22) },
    { part: 'trunk', skin: 'rust2', many: 16, room: 0.09, may: round, make: r => flake(r, 0.06 + r() * 0.05, '#8c6045', '#3d2419') }, { part: 'upper', skin: 'rust', many: 8, room: 0.08, may: round, make: r => flake(r, 0.045, '#a5734f', '#3d2419') }, tatters('trunk', 'plain', 8, 0.4, 0.09, '#82702f', '#2a2416', s => s.at.y > 0.1),
  ],
  // He has been shot at, blown up, sewn up, and sent back
  gunner: [
    { part: 'trunk', skin: 'flesh', many: 26, room: 0.06, may: s => s.n.y > -0.5, make: r => tuft(r, 7, 0.05 + r() * 0.06, 0.008, '#a89878', '#dccfae', 0.9) }, { part: 'trunk', skin: 'iron', many: 15, room: 0.09, may: s => behind(s) || over(s), make: r => blade(r, 0.13 + r() * 0.2, 0.05 + r() * 0.03, '#4a4440', '#8d8780') }, { part: 'trunk', skin: 'iron', many: 4, room: 0.16, may: s => behind(s) && s.at.y > -0.1, make: r => sword(r, 0.5 + r() * 0.16) },
    { part: 'shell', skin: 'flesh', many: 12, room: 0.04, may: s => s.n.z < 0.3, make: r => tuft(r, 6, 0.035 + r() * 0.04, 0.006, '#a89878', '#dccfae', 0.9) }, tatters('trunk', 'flesh', 20, 0.26, 0.06, '#6a1512', '#22090a', s => s.at.y < 0.1 && s.n.y < 0.4), { part: 'upper', skin: 'flesh', many: 8, room: 0.07, may: round, make: r => tuft(r, 6, 0.045, 0.007, '#a89878', '#dccfae', 0.9) }, { part: 'trunk', skin: 'rust', many: 10, room: 0.1, may: s => s.at.y > -0.3, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.006, '#6b4e3c', '#2b1e18', 0.07) },
  ],
  // They never finished with it. Everything they put in is still in.
  subject09: [
    { part: 'trunk', skin: 'pallor', many: 26, room: 0.032, may: s => s.n.z < -0.55 && Math.abs(s.at.x) < 0.13, make: r => spike(r, 0.1 + r() * 0.15, 0.0125, '#a89a90', '#e9e1cf', 0.35, 5) }, { part: 'trunk', skin: 'iron', many: 22, room: 0.045, may: round, make: r => nail(r, 0.07 + r() * 0.12, 0.003, '#8d9496', r() < 0.5) }, { part: 'shell', skin: 'plain', many: 15, room: 0.03, may: s => s.n.y > 0.05 && s.n.z < 0.3, make: r => nail(r, 0.05 + r() * 0.1, 0.0032, '#8d9496') },
    { part: 'trunk', skin: 'plain', many: 12, room: 0.06, may: s => s.n.z < 0.2, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.0065, ['#7a8a72', '#6e2420', '#1f2326'][i % 3], '#20201e', 0.2) }, { part: 'upper', skin: 'pallor', many: 8, room: 0.05, may: s => s.n.z < 0, make: r => spike(r, 0.05 + r() * 0.07, 0.008, '#a89a90', '#e9e1cf', 0.4, 4) },
  ],
  enforcer: [
    { part: 'trunk', skin: 'iron', many: 24, room: 0.075, may: s => over(s) || behind(s) && s.at.y > -0.2, make: r => spike(r, 0.1 + r() * 0.2, 0.024, '#3d3936', '#9a928a', 0.06, 4) }, { part: 'shell', skin: 'iron', many: 12, room: 0.045, may: s => s.n.y > 0.15 && s.n.z < 0.4, make: r => spike(r, 0.07 + r() * 0.13, 0.016, '#3d3936', '#9a928a', 0.05, 4) }, { part: 'trunk', skin: 'rust', many: 20, room: 0.08, may: round, make: r => flake(r, 0.06 + r() * 0.05, '#8f6950', '#3b2218') },
    { part: 'trunk', skin: 'plain', many: 12, room: 0.1, may: round, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.011, '#1c1a18', '#4a2018', 0.2) }, { part: 'upper', skin: 'iron', many: 8, room: 0.08, may: round, make: r => spike(r, 0.07 + r() * 0.07, 0.02, '#3d3936', '#9a928a', 0.05, 4) },
  ],
  // Railway spikes, a coat there is nothing left of, and the ropes from all the other times
  outlaw: [
    { part: 'trunk', skin: 'iron', many: 20, room: 0.08, may: s => behind(s) || over(s), make: r => nail(r, 0.11 + r() * 0.13, 0.009, '#574a42') }, tatters('trunk', 'plain', 34, 0.44, 0.08, '#4b3a2b', '#15100c', s => s.at.y < 0.25 && s.n.y < 0.6, 0.04), tatters('upper', 'plain', 9, 0.24, 0.06, '#4b3a2b', '#15100c', round), tatters('hat', 'plain', 9, 0.1, 0.03, '#3a2d22', '#15100c', s => s.n.y < 0.2),
    { part: 'trunk', skin: 'plain', many: 8, room: 0.1, may: s => s.at.y > -0.2, hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.0125, '#8d7a54', '#4b3d28', 0.2) },
  ],
  // He was very clean, once. That was before all of the people who tried.
  guard: [
    { part: 'trunk', skin: 'plain', many: 9, room: 0.13, may: s => s.n.z < 0.75 && s.at.y > -0.25, make: r => sword(r, 0.46 + r() * 0.22) }, { part: 'trunk', skin: 'plain', many: 16, room: 0.08, may: s => s.at.y > -0.35, make: r => nail(r, 0.16 + r() * 0.2, 0.0045, '#5f4b35', false) }, { part: 'shell', skin: 'plain', many: 16, room: 0.03, may: s => s.n.y > 0.1 && s.at.y > 0.05, make: r => spike(r, 0.09 + r() * 0.15, 0.0105, '#6e5120', '#d1a64a', 0.12, 4) },
    tatters('trunk', 'plain', 40, 0.4, 0.085, '#98907d', DRIED, s => s.at.y < 0.15 && s.n.y < 0.5, 0.04), tatters('upper', 'plain', 10, 0.26, 0.06, '#98907d', DRIED, round), tatters('fore', 'plain', 6, 0.18, 0.045, '#98907d', DRIED, round),
  ],
}
/** Where each of them has been lying, and in what */
const MUCK: Record<Beast, { dirt: string; much: number; /** What has been up to its elbows, and down its front */ gore: number }> = {
  peanut: { dirt: '#2a1c10', much: 0.5, gore: 0.45 }, molten: { dirt: '#1c1613', much: 0, gore: 0 }, dredge: { dirt: '#222c22', much: 0.5, gore: 0.2 }, coil: { dirt: '#1d1712', much: 0.35, gore: 0.3 }, gantry: { dirt: '#1f1710', much: 0.45, gore: 0.35 }, gunner: { dirt: '#1d1411', much: 0.95, gore: 0.6 }, subject09: { dirt: '#2a2620', much: 0.55, gore: 0.9 }, enforcer: { dirt: '#1a1512', much: 0.4, gore: 0.3 }, outlaw: { dirt: '#2c2118', much: 0.45, gore: 0.25 }, guard: { dirt: '#3a3024', much: 0.95, gore: 1.25 },
}
const SPARED: readonly BeastPart[] = ['gun', 'pump', 'drum', 'hammer', 'yoke', 'brass', 'link', 'ironPalm', 'ironFinger', 'ironClaw', 'thruster'], STAINS: readonly Surface[] = ['plain', 'flesh', 'pallor', 'fur', 'porcelain', 'canvas', 'bone', 'enamel', 'shell', 'rust', 'rust2', 'iron'], HANDS: readonly BeastPart[] = ['palm', 'finger', 'claw', 'half', 'fore']
/** Does all of it to one of them. Once. */
export function grow(id: Beast, parts: Parts): Parts {
  const { dirt, much, gore } = MUCK[id], mud = new Color(dirt), dry = new Color(DRIED), wet = new Color(WET)
  if (much || gore) for (const [name, pieces] of Object.entries(parts) as [BeastPart, Pieces][]) {
    if (SPARED.includes(name)) continue; const hand = HANDS.includes(name), head = name === 'shell' || name === 'jaw', trunk = name === 'trunk'
    weather(pieces, STAINS, (p, n, c) => {
      // Blotches as big as a hand, and a good deal more of it low down and underneath
      const blot = smooth(wave(p.x * 7.3 + 2, p.y * 5.9, p.z * 7.9) + wave(p.x * 19, p.y * 15 + 4, p.z * 21) * 0.45, -0.25, 0.75), low = trunk ? smooth(-p.y, -0.15, 0.6) : name === 'wing' ? smooth(Math.hypot(p.x, p.y), 0.25, 0.95) * 1.5 : 0.3, under = 0.5 - n.y * 0.5, k = much * Math.min(1, blot * 0.62 + low * 0.5 + under * 0.25); c.lerp(mud, Math.min(0.88, k))
      // Runs, down the front of them, from wherever it was that they put the last one
      const run = smooth(wave(p.x * 27, p.y * 3.2 + 1, p.z * 27) + wave(p.x * 9, p.y * 2.1, p.z * 9 + 6) * 0.7, 0.05, 0.62), where = hand ? 0.95 : head ? smooth(p.z, 0.0, 0.14) * smooth(-p.y, -0.12, 0.1) : trunk ? smooth(p.z, -0.12, 0.14) * smooth(p.y, -0.75, 0.25) : 0.4, g = gore * run * where; c.lerp(run > 0.75 ? wet : dry, Math.min(0.92, g))
    })
  }
  const seed = dice(4001 + id.length * 97 + id.charCodeAt(0) * 13 + id.charCodeAt(id.length - 1)), lots = new Map<string, { pieces: Pieces; skin: Surface; bit: Bit }>()
  for (const rule of RULES[id]) { const pieces = parts[rule.part]; if (!pieces) continue; const spots = places(pieces, rule.from ?? null, seed, rule.many, rule.room, rule.may), key = `${rule.part}|${rule.skin}`; let lot = lots.get(key); if (!lot) lots.set(key, lot = { pieces, skin: rule.skin, bit: fresh() })
    const big = rule.part === 'trunk' ? rule.hangs ? 1.25 : 1.7 : rule.part === 'shell' ? 1.45 : 1
    spots.forEach((s, i) => { const bit = rule.make(seed, s, spots, i); for (let k = 0; k < bit.at.length; k++) bit.at[k] *= big; if (rule.hangs) plant(lot.bit, bit, s.at, null, 0); else plant(lot.bit, bit, s.at, s.n.clone().addScaledVector(third.set(seed() - 0.5, seed() - 0.3, seed() - 0.5), 0.55).normalize().clone(), seed() * 6.28) }) }
  for (const { pieces, skin, bit } of lots.values()) join(pieces, skin, bit, 1.6)
  return parts
}
