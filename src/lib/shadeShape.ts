import { BufferAttribute, BufferGeometry, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from './cargoTextures'

/**
 * What one of the things under The Royal Knight's floor looks like, and how it gets about. It was somebody. There is none of them
 * left below the ribs, so it goes on its hands, one over the other, as fast as anybody can run. Faces +Z, floor at 0, about a metre
 * from its head to the last of its shirt. src/components/Shadows.tsx draws all of them at once, and bends them in the shader; the
 * sums it does that with are these ones.
 */
type V = readonly [number, number, number]
export const CRAWL = {
  /** Where an arm starts, and how long the two halves of one are. Longer than they were. */
  shoulder: { x: 0.125, y: 0.265, z: 0.17 }, upper: 0.335, fore: 0.335,
  /** Where a hand comes down in front of it, where it lets go again, and how far out to the side */
  front: 0.72, back: 0.06, out: 0.2,
  /** How much of the time a hand is on the floor. The two of them overlap, or it would be on its face. */
  grip: 0.6, lift: 0.2,
} as const
/** How far it goes, in its own metres, from one hand coming down to the same hand coming down again */
export const PULL = (CRAWL.front - CRAWL.back) / CRAWL.grip
/** Where a hand is, `gone` metres along. Down, it stays on one bit of floor and the rest of it is dragged past; up, it is thrown out in front again. */
export function handAt(gone: number, side: -1 | 1): V {
  const p = (((gone / PULL + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1, { front, back, grip, out, lift } = CRAWL
  if (p < grip) return [side * out, 0, front - p * PULL]
  const k = (p - grip) / (1 - grip), e = k * k * (3 - 2 * k); return [side * (out + Math.sin(k * Math.PI) * 0.09), Math.sin(k * Math.PI) * lift, back + (front - back) * e]
}
/** The same, for the graphics card: `gone` is metres, `side` is which hand */
export const HAND = /* glsl */`
  vec3 handAt( float gone, float side ) {
    float p = fract( gone / ${PULL.toFixed(4)} + step( 0.0, side ) * 0.5 ), k = clamp( ( p - ${CRAWL.grip.toFixed(3)} ) / ${(1 - CRAWL.grip).toFixed(3)}, 0.0, 1.0 ), up = sin( k * PI );
    return p < ${CRAWL.grip.toFixed(3)} ? vec3( side * ${CRAWL.out.toFixed(3)}, 0.0, ${CRAWL.front.toFixed(3)} - p * ${PULL.toFixed(4)} ) : vec3( side * ( ${CRAWL.out.toFixed(3)} + up * 0.09 ), up * ${CRAWL.lift.toFixed(3)}, mix( ${CRAWL.back.toFixed(3)}, ${CRAWL.front.toFixed(3)}, k * k * ( 3.0 - 2.0 * k ) ) );
  }`

/** Which bit of it something belongs to. An arm's are as if it started at 0 and went up; a hand's as if its wrist was at 0. The right ones, over on +x, are the same and more than none; the left ones less. */
export const PART = { body: 0, upper: 1, fore: 2, hand: 3, head: 5, cloth: 6, eye: 9 } as const
const SKIN: V = [0.5, 0.47, 0.5], BRUISE: V = [0.19, 0.14, 0.24], PIT: V = [0.004, 0.003, 0.006], RAG: V = [0.085, 0.075, 0.08], GORE: V = [0.13, 0.012, 0.018], NAIL: V = [0.1, 0.07, 0.07]
const mix = (a: V, b: V, k: number): V => { const c = Math.min(1, Math.max(0, k)); return [a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c, a[2] + (b[2] - a[2]) * c] }
const bump = (x: number, y: number, wide: number) => Math.exp(-(x * x + y * y) / (wide * wide))

export function shadeShape(): BufferGeometry {
  const bits: BufferGeometry[] = [], r = dice(1601)
  const add = (g: BufferGeometry, part: number, colour: (x: number, y: number, z: number, i: number) => V) => {
    g.computeVertexNormals(); const at = g.getAttribute('position'), n = at.count, tag = new Float32Array(n).fill(part), ink = new Float32Array(n * 3); for (let i = 0; i < n; i++) ink.set(colour(at.getX(i), at.getY(i), at.getZ(i), i), i * 3)
    g.deleteAttribute('uv'); g.setAttribute('aPart', new BufferAttribute(tag, 1)); g.setAttribute('color', new BufferAttribute(ink, 3)); bits.push(g)
  }
  /** Something with a length to it: a ring at every step along, joined up */
  const loft = (steps: number, sides: number, ring: (t: number, a: number) => V, flip = false) => {
    const pos: number[] = [], index: number[] = []; for (let j = 0; j <= steps; j++) for (let i = 0; i < sides; i++) pos.push(...ring(j / steps, i / sides * Math.PI * 2))
    for (let j = 0; j < steps; j++) for (let i = 0; i < sides; i++) { const a = j * sides + i, b = j * sides + (i + 1) % sides, c = a + sides, d = b + sides; index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])) }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setIndex(index); return g
  }
  // Ribs, wrung round like a cloth, so its chest is not over its hips, from the waist it has not got to the neck it has
  const spine = (t: number): V => [Math.sin(t * 4.4 + 0.4) * 0.028, 0.16 + Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.62) * 0.125, -0.34 + t * 0.58]
  const chest = (t: number, a: number): V => {
    const [x, y, z] = spine(t), wrung = (t - 0.5) * 1.25 - 0.12, neck = Math.max(0, (t - 0.82) / 0.18), wide = (0.062 + 0.078 * Math.sin(Math.min(1, t * 1.16) * Math.PI) ** 0.8 + 0.028 * Math.exp(-(((t - 0.76) / 0.09) ** 2))) * (1 - neck * 0.62) * (t === 0 || t === 1 ? 0.04 : 1), deep = wide * 0.72 * (1 + neck * 0.3)
    // Every rib shows, and there is a row of knuckles down its back
    const up = Math.cos(a), rib = t > 0.2 && t < 0.8 ? (Math.sin(t * 62 + Math.abs(up) * 1.4) * 0.5 + 0.5) * 0.019 * (0.35 + 0.65 * Math.abs(Math.sin(a))) : 0, bone = up > 0 ? Math.exp(-((Math.sin(a) / 0.24) ** 2)) * (0.013 + 0.011 * Math.sin(t * 50)) : 0, r2 = 1 - 0.09 * (rib ? 1 : 0), sx = Math.sin(a) * (wide * r2 + rib), sy = up * (deep * r2 + rib) + bone
    return [x + sx * Math.cos(wrung) - sy * Math.sin(wrung), y + sx * Math.sin(wrung) + sy * Math.cos(wrung), z]
  }
  add(loft(52, 20, chest), PART.body, (_x, y, z) => { const t = (z + 0.34) / 0.58, rib = Math.sin(t * 62) * 0.5 + 0.5; return mix(mix(SKIN, BRUISE, 0.8 * (1 - rib) ** 1.5 + (0.24 - y) * 1.9 + 0.16 * Math.sin(z * 31 + y * 23)), GORE, (0.24 - t) * 6) })
  // Where it stops
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, from = chest(0.03, a), long = 0.07 + r() * 0.13, side = (r() - 0.5) * 0.07; add(loft(5, 5, (t, b) => { const w = 0.017 * (1 - t) ** 0.7 + 0.0015; return [from[0] * (1 - t * 0.5) + side * t + Math.sin(b) * w, Math.max(0.012, from[1] - t * 0.14 - t * t * 0.06) + Math.cos(b) * w, from[2] - t * long] }, true), PART.cloth, () => i % 3 ? GORE : BRUISE) }
  // A shirt, by the shoulders, and then what is left of it dragging behind
  const holes = Array.from({ length: 21 }, () => r())
  const shirt = (t: number, u: number): V => { const a = (u - 0.5) * 4.5, down = 0.88 - t * (0.16 + holes[Math.round(u * 20)] ** 1.5 * 0.5), [x, y, z] = chest(Math.max(0.05, down), a), [cx, cy] = spine(Math.max(0.05, down)); return [cx + (x - cx) * 1.13 + Math.sin(a * 7) * 0.004, cy + (y - cy) * 1.15 + 0.004, z] }
  const cloth = (wide: number, long: number, at: (t: number, u: number) => V, dark: number) => { const pos: number[] = [], index: number[] = []; for (let j = 0; j <= long; j++) for (let i = 0; i <= wide; i++) pos.push(...at(j / long, i / wide)); for (let j = 0; j < long; j++) for (let i = 0; i < wide; i++) { const a = j * (wide + 1) + i, c = a + wide + 1; index.push(a, c, a + 1, a + 1, c, c + 1) } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setIndex(index); add(g, PART.cloth, (x, _y, z) => { const k = dark * (0.75 + 0.35 * Math.sin(z * 60 + x * 41)); return [RAG[0] * k, RAG[1] * k, RAG[2] * k] }) }
  cloth(20, 8, shirt, 1.25)
  for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.65, from = chest(0.12 + (i % 3) * 0.05, a), long = 0.2 + r() * 0.26, w = 0.034 + r() * 0.022, off = (r() - 0.5) * 0.16; cloth(2, 7, (t, u) => { const k = (u - 0.5) * 2, thin = 1 - 0.72 * t ** 1.6 - (u === 0.5 ? 0 : 0.1 * Math.sin(t * 19 + i)); return [from[0] * (1.06 + t * 0.2) + off * t + k * w * thin * Math.cos(a), Math.max(0.008 + i * 0.0012, from[1] * (1 - t * 1.25) + Math.sin(a) * -k * w * thin * (1 - t) + Math.sin(t * 9 + i) * 0.01), from[2] - t * long - Math.abs(k) * -0.02 * t] }, i % 2 ? 0.8 : 1.15) }
  // A head, on a neck that is bent back as far as one goes. No eyes: two holes, and something a long way down in both.
  const skull = new SphereGeometry(1, 30, 24), p = skull.getAttribute('position'), dark: number[] = [], tilt = 0.2
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.074, y = p.getY(i) * 0.096, z = p.getZ(i) * (p.getZ(i) > 0 ? 0.088 : 0.1); const front = Math.min(1, Math.max(0, z / 0.05)), low = Math.min(1, Math.max(0, (-0.015 - y) / 0.075)), s = Math.sign(x) || 1
    x *= 1 - low * 0.34; y -= low * front * 0.03; z -= low * (1 - front) * -0.03
    const eye = bump(x - s * 0.03, y - 0.008 + s * x * 0.1, 0.0205) * front, nose = bump(x * 1.5, y + 0.022, 0.011) * front, mouth = bump(x * 1.25, (y + 0.069) * 0.62, 0.0215) * front; z -= Math.min(1, eye * 1.5) * 0.038 + Math.min(1, nose * 1.4) * 0.014 + Math.min(1, mouth * 1.6) * 0.045; x -= s * 0.012 * bump(y + 0.03, z - 0.03, 0.026)
    dark.push(Math.min(1, Math.max(0, eye * 2.7 - 0.3) + Math.max(0, nose * 2.2 - 0.5) + Math.max(0, mouth * 2.8 - 0.4)))
    // And on one side, since that is how it was found
    const c = Math.cos(tilt), n = Math.sin(tilt); p.setXYZ(i, x * c - y * n, x * n + y * c, z)
  }
  add(skull, PART.head, (x, y, z, i) => mix(mix(SKIN, BRUISE, 0.2 + 0.25 * Math.sin(x * 70 + 1) * Math.sin(y * 50 + z * 44) + (y < -0.03 ? 0.2 : 0)), PIT, dark[i]))
  for (const s of [-1, 1]) { const c = Math.cos(tilt), n = Math.sin(tilt), x = s * 0.03, y = 0.006; add(new SphereGeometry(0.0026, 6, 5).translate(x * c - y * n, x * n + y * c, 0.052), PART.eye * s, () => [1, 1, 1]) }
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.0085, c = Math.cos(tilt), n = Math.sin(tilt), y = -0.052 - (i % 2) * 0.003; add(loft(1, 4, (t, a) => [x * c - (y - t * 0.013) * n + Math.sin(a) * 0.0035, x * n + (y - t * 0.013) * c, 0.072 - Math.abs(x) * 0.4 + Math.cos(a) * 0.003], true), PART.head, () => [0.36, 0.32, 0.25]) }
  for (const s of [-1, 1]) {
    // Skin, two bones, and an elbow you could open a tin with
    const limb = (part: number, long: number, thick: readonly number[], knob: number) => add(loft(9, 8, (t, a) => { const k = t * (thick.length - 1), i = Math.min(thick.length - 2, Math.floor(k)), w = thick[i] + (thick[i + 1] - thick[i]) * (k - i) + knob * Math.exp(-(((t - 1) / 0.09) ** 2)); const y = part === PART.upper ? (t * 1.13 - 0.13) * long : t * long; return [Math.sin(a) * w, y, Math.cos(a) * w * (0.82 + 0.2 * Math.sin(a * 2 + t * 3))] }), part * s, (_x, y, z) => mix(SKIN, BRUISE, 0.22 + 0.3 * Math.sin(y * 40 + z * 90 + s) + (part === PART.fore ? y / long * 0.6 : 0)))
    limb(PART.upper, CRAWL.upper, [0.024, 0.041, 0.033, 0.022, 0.017, 0.017], 0.014); limb(PART.fore, CRAWL.fore, [0.021, 0.028, 0.026, 0.018, 0.0125, 0.0115], 0.006)
    add(new SphereGeometry(0.0285, 9, 7), PART.fore * s, () => mix(SKIN, BRUISE, 0.3))
    // A sleeve, on one of them
    if (s > 0) add(loft(5, 9, (t, a) => { const w = 0.043 + t * 0.008 + Math.sin(a * 3) * 0.004; return [Math.sin(a) * w, -0.02 + t * (0.17 + 0.05 * Math.sin(a * 2 + 1) * t), Math.cos(a) * w] }), PART.upper * s, () => RAG)
    add(new SphereGeometry(1, 8, 6).scale(0.029, 0.0165, 0.05).rotateX(0.2).translate(0, 0.019, 0.016), PART.hand * s, () => mix(SKIN, BRUISE, 0.55))
    for (let i = 0; i < 5; i++) { const thumb = i === 4, a = thumb ? -s * 1.0 : (i - 1.5) * 0.24, long = thumb ? 0.062 : 0.105 - Math.abs(i - 1.4) * 0.009, x = thumb ? -s * 0.02 : (i - 1.5) * 0.0155, z = thumb ? 0.02 : 0.05; add(loft(5, 5, (t, b) => { const w = 0.0082 * (1 - t * 0.42) * (t > 0.95 ? 0.2 : 1), along = t * long; return [x + Math.sin(a) * along + Math.sin(b) * w * Math.cos(a), 0.012 + Math.sin(Math.min(1, t * 1.1) * Math.PI) * 0.024 - t * 0.008 + Math.cos(b) * w, z + Math.cos(a) * along - Math.sin(b) * w * Math.sin(a)] }, true), PART.hand * s, (_x, _y, at) => mix(mix(SKIN, BRUISE, 0.7), NAIL, (at - z) / long > 0.8 ? 1 : 0)) }
  }
  const all = mergeGeometries(bits.map(g => g.index ? g.toNonIndexed() : g))!; bits.forEach(g => g.dispose()); all.computeBoundingBox(); return all
}
/** Where its head goes on */
export const HEAD_AT = new Vector3(0.012, 0.335, 0.31)
