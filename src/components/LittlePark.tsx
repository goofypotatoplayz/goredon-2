import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, TubeGeometry, Vector3 } from 'three'
import { dice } from '@/lib/cargoTextures'
import { SHARED, STAND_Z, STANDS } from '@/lib/mall'
import { Joiner, lightAt } from '@/lib/mallLook'
import { BANKS, BASINS, FLOORS, LEGS, PARK, SLIDES, TOWER } from '@/lib/park'
import { Built } from './MallParts'

type V = [number, number, number]
/** How big a metre of the real one is, across and up. Whoever made it was proudest of the tower. */
const K = 0.0092, UP = 0.0128, TOP = 0.03
const position: V = [STANDS[SHARED].x - 0.05, 1.5, STAND_Z - 0.14]
const at = (x: number, y: number, z: number): V => [x * K, TOP + y * UP, z * K * 0.8]
/** A flat piece of something between two outlines, or inside one */
function sheetOf(outer: readonly (readonly [number, number])[], inner: readonly (readonly [number, number])[] | null, y: number) {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], n = outer.length
  outer.forEach(([x, z], i) => { const [ix, iz] = inner ? inner[i] : [outer.reduce((s, p) => s + p[0], 0) / n, outer.reduce((s, p) => s + p[1], 0) / n]; for (const [a, b] of [[x, z], [ix, iz]]) { const p = at(a, 0, b); pos.push(p[0], TOP + y, p[2]); uv.push(p[0] * 3, p[2] * 3) } const j = (i + 1) % n; index.push(i * 2, i * 2 + 1, j * 2, j * 2, i * 2 + 1, j * 2 + 1, i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1) })
  const shape = new BufferGeometry(), up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1
  shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setAttribute('normal', new BufferAttribute(up, 3)); shape.setIndex(index); return shape
}
const ring = (x: number, z: number, r: number) => Array.from({ length: 22 }, (_, i) => [x + Math.sin(i / 22 * Math.PI * 2) * r, z + Math.cos(i / 22 * Math.PI * 2) * r] as const)
/** The waterpark, by somebody with a lot of drinking straws and a coat hanger. Goes on the stand when the liner comes off it. */
export function LittlePark() {
  const parts = useMemo(() => {
    const kit = new Joiner(163), r = dice(551), light = lightAt(position[0], position[1], STAND_Z + 0.5, new Color(), 3.4).multiplyScalar(1.5), POND: V = [0.02, 0.062, 0.042], WEED: V = [0.05, 0.085, 0.022], RUST: V = [0.62, 0.4, 0.28]
    kit.light(light)
    // The lid of a crate, and what he had left of a tin of sand-coloured paint
    kit.box('plank', [0.66, 0.02, 0.4], [0.05, 0.012, 0], [0, 0.02, 0], 0.72).box('plank', [0.64, 0.007, 0.38], [0.05, 0.025, 0], [0, 0.02, 0], [1.05, 0.96, 0.78])
    kit.shape('plain', sheetOf(BANKS.outer, BANKS.inner, 0.0012), [0, 0, 0], undefined, POND); for (const b of BASINS) kit.shape('plain', sheetOf(ring(b.x, b.z, b.r), null, 0.0018), [0, 0, 0], undefined, POND)
    // Kerbs out of string
    const loop = (points: readonly (readonly [number, number])[], tint: V) => kit.shape('plain', new TubeGeometry(new CatmullRomCurve3(points.filter((_, i) => i % 2 === 0).map(([x, z]) => new Vector3(...at(x, 0, z))), true), 90, 0.0022, 5, true), [0, 0.0015, 0], undefined, tint)
    loop(BANKS.outer, [0.2, 0.185, 0.15]); loop(BANKS.inner, [0.2, 0.185, 0.15]); for (const b of BASINS) loop(ring(b.x, b.z, b.r), [0.035, 0.1, 0.13])
    // The tower: matchsticks, and one of them has gone
    const top = FLOORS[3] + 3
    LEGS.forEach(([x, z], i) => { const a = at(x, 0, z), b = at(x, i === 5 ? top * 0.72 : top, z); kit.between('cane', a, b, 0.0032, 6, 0.0028) })
    for (const y of FLOORS) kit.box('plank', [TOWER.hx * 2.15 * K, 0.0045, TOWER.hz * 2.15 * K * 0.8], at(0, y, 0), [(r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.05], [0.9, 0.8, 0.62])
    FLOORS.forEach((y, i) => { const low = i ? FLOORS[i - 1] : 0, s = i % 2 ? 1 : -1; kit.between('cane', at(-4.4 * s, low, 4.4), at(4.4 * s, y, 4.4), 0.0018, 5).between('cane', at(4.4 * s, low, -4.4), at(-4.4 * s, y, -4.4), 0.0018, 5) })
    kit.box('rust', [0.112, 0.0025, 0.05], at(-0.6, top + 0.5, -2.2), [-0.16, 0.05, 0.06], RUST).box('rust', [0.112, 0.0025, 0.036], at(0.6, top - 0.1, 3), [0.22, -0.03, -0.1], RUST)
    // Straws, softened over a candle. They are where they really are, which is more than can be said for the ship's portholes.
    for (const s of SLIDES) {
      const line = s.at.filter((p, i) => i % 9 === 0 || i === s.at.length - 1).filter(p => p.z > -25 && p.x < 36).map(p => new Vector3(...at(p.x, Math.max(0.2, p.y), p.z)))
      if (line.length < 3) continue
      kit.shape('shipwhite', new TubeGeometry(new CatmullRomCurve3(line), line.length * 5, s.r * K * (s.tube ? 1.15 : 0.95), 8), [0, 0, 0], undefined, s.tint.map(v => 0.35 + v * 1.25) as V)
      line.forEach((p, i) => { if (i % 5 === 3 && p.y > TOP + 0.035) kit.between('cane', [p.x, TOP, p.z], [p.x, p.y - 0.006, p.z], 0.0017, 5) })
    }
    // What is left of the dome: a coat hanger, and two bits of a bottle
    const cx = 0.315, cz = -0.055, R = 0.062, bend = (points: V[], thick: number) => kit.shape('rust', new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), 16, thick, 5), [0, 0, 0], undefined, RUST)
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, tall = i === 2 ? 0.55 : i === 6 ? 0.7 : 1; bend(Array.from({ length: 6 }, (_, j): V => { const e = j / 5 * Math.PI / 2 * tall; return [cx + Math.sin(a) * Math.cos(e) * R, TOP + 0.018 + Math.sin(e) * R * 0.8, cz + Math.cos(a) * Math.cos(e) * R] }), 0.0013) }
    for (const e of [0.02, 0.62]) bend(Array.from({ length: 17 }, (_, i): V => { const a = i / 16 * Math.PI * 2; return [cx + Math.sin(a) * Math.cos(e) * R, TOP + 0.018 + Math.sin(e) * R * 0.8, cz + Math.cos(a) * Math.cos(e) * R] }), 0.0014)
    kit.box('concrete', [0.118, 0.018, 0.118], [cx, TOP + 0.009, cz], undefined, 1.1); kit.shape('plain', sheetOf(ring(cx / K, cz / K / 0.8, 4.6), null, 0.0186), [0, 0, 0], undefined, POND)
    // The roof over all of it: cocktail sticks, and he ran out before he got to the tin
    { const lid = PARK.roof, a = -27, b = 35, w = (b - a) / 8, d = 19; for (const [x, z] of [[a, -d], [b, -d], [a, d], [b, d], [a + w * 4, -d], [a + w * 4, d]]) kit.between('cane', at(x, 0, z), at(x, lid, z), 0.0017, 5); for (const z of [-d, 0, d]) kit.between('cane', at(a - 1, lid, z), at(b + 1, lid, z), 0.0017, 5).between('cane', at(a, lid + 3, z), at(b, lid + 3, z), 0.0013, 5); for (let i = 0; i <= 8; i++) kit.between('cane', at(a + i * w, lid + (i % 2 ? 0 : 0.4), -d - 1), at(a + i * w, lid + (i % 2 ? 0 : 0.4), d + 1), 0.0013, 5); for (const z of [-d, 0, d]) for (let i = 0; i < 8; i++) kit.between('cane', at(a + i * w, lid + (i % 2 ? 3 : 0), z), at(a + i * w + w, lid + (i % 2 ? 0 : 3), z), 0.001, 4) }
    // Weeds: the ends of a brush
    for (let i = 0; i < 34; i++) { const a = r() * 6.28, far = 8 + r() * 21, x = Math.sin(a) * far, z = Math.cos(a) * Math.min(19, far * 0.8), p = at(x, 0, z); for (let j = 0; j < 4; j++) kit.between('plain', [p[0] + (r() - 0.5) * 0.006, TOP, p[2] + (r() - 0.5) * 0.006], [p[0] + (r() - 0.5) * 0.014, TOP + 0.007 + r() * 0.012, p[2] + (r() - 0.5) * 0.014], 0.0009, 4, undefined, WEED); if (i % 5 === 0) kit.box('plain', [0.012, 0.0014, 0.009], [p[0], TOP + 0.001, p[2]], [0, a, 0], WEED) }
    return kit.build()
  }, [])
  useEffect(() => () => parts.forEach(p => p.shape.dispose()), [parts])
  const from = useMemo(() => () => parts, [parts])
  return <group position={position} name="little-park"><Built from={from} place="beach" /></group>
}
