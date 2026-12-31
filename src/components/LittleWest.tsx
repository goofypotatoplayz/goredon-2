import { useEffect, useMemo } from 'react'
import { Color } from 'three'
import { CONTESTED, STAND_Z, STANDS } from '@/lib/mall'
import { Joiner, lightAt } from '@/lib/mallLook'
import { FORTS, PLOTS, TRAIN } from '@/lib/westPlan'
import { RIM } from '@/lib/westCanyon'
import { Built } from './MallParts'

type V = [number, number, number]
const K = 0.00265, UP = 0.0066, DEEP = 0.00165, TOP = 0.03, position: V = [STANDS[CONTESTED].x, 1.5, STAND_Z - 0.14], at = (x: number, y: number, z: number): V => [x * K, TOP + y * UP, z * DEEP]
/** Small Mercy, out of cigar boxes, matches and a broken flowerpot. Somebody got as far as the cattle and then ran out of cattle. */
export function LittleWest() {
  const parts = useMemo(() => {
    const kit = new Joiner(1881), c = new Color(), of = (tint: string, k = 1): V => { c.set(tint).multiplyScalar(k); return [c.r, c.g, c.b] }; kit.light(lightAt(position[0], position[1], STAND_Z + 0.5, new Color(), 3.4).multiplyScalar(1.5))
    const lump = (x: readonly [number, number] | readonly number[], y: readonly [number, number], z: readonly [number, number] | readonly number[], tint: V, skin: 'plain' | 'plank' = 'plain', turn = 0) => kit.box(skin, [(x[1] - x[0]) * K, (y[1] - y[0]) * UP, (z[1] - z[0]) * DEEP], at((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), [0, turn, 0], tint)
    kit.box('plank', [0.7, 0.02, 0.4], [0, 0.012, 0], [0, 0.02, 0], 0.72)
    // Four bits of ground with a gap between them, and something darker down the gap
    lump([-126, 126], [0, 0.3], [-110, 110], of('#6a3f26')); lump([-126, 66], [0.3, 1.6], [-52, 110], of('#c98f5e')); lump([-126, -36], [0.3, 1.6], [-110, -52], of('#c98f5e')); lump([32, 66], [0.3, 1.6], [-110, -52], of('#c58a58')); lump([-31, 27], [0.3, 1.6], [-110, -58], of('#c0885a')); lump([82, 126], [0.3, 1.6], [-110, 110], of('#c98f5e')); lump([-82, 66], [1.6, 1.8], [-7.5, 7.5], of('#dcb07e'))
    // The flowerpot. The front of the canyon has been left off so that anybody can see in.
    for (const [i, [x, z, h]] of RIM.entries()) { if (z > 70) continue; const [nx, nz] = RIM[(i + 1) % RIM.length], yaw = Math.atan2(-(nz - z) * DEEP, (nx - x) * K); for (const [k, tint] of (['#b4714a', '#cf9364', '#9c573a', '#d9a472'] as const).entries()) { const foot = 1.6 + h * k * 0.22, out = k * 0.004, long = Math.hypot((nx - x) * K, (nz - z) * DEEP) * 1.06, mx = (x + nx) / 2, mz = (z + nz) / 2, far = Math.hypot(mx, mz) || 1, [px, py, pz] = at(mx, foot + h * 0.11, mz); kit.box('plain', [long - k * 0.003, h * 0.22 * UP, 0.022], [px + mx / far * (out + 0.006), py, pz + mz / far * (out + 0.006)], [0, yaw, 0], of(tint)) } }
    for (const [x, z, h, r] of [[50, -84, 6.2, 10], [-15, 86, 12, 5], [101, 86, 13, 6]] as const) { lump([x - r, x + r], [1.6, 1.6 + h * 0.5], [z - r, z + r], of('#b4714a'), 'plain', 0.3); lump([x - r * 0.86, x + r * 0.86], [1.6 + h * 0.5, 1.6 + h], [z - r * 0.86, z + r * 0.86], of('#d9a472'), 'plain', 0.36) }
    // The town. Whatever has a front on it that is taller than the rest of it gets one here as well.
    for (const p of PLOTS) {
      const south = p.z[0] > 0, body = of(p.tint, 1.1), roof = of('#6b4c38'), low = p.roof === 'front' ? p.high * 0.86 : p.high * 0.68; lump(p.x, [1.6, 1.6 + low], p.z, body)
      if (p.roof === 'front') { const f = south ? p.z[0] : p.z[1]; lump([p.x[0] + 0.4, p.x[1] - 0.4], [1.6 + low, 1.6 + low + 0.3], p.z, roof, 'plank'); lump(p.x, [1.6, 1.6 + p.high * 1.12], [f - 0.7, f + 0.7], body); lump(p.x, [4.6, 4.95], south ? [f - 3, f] : [f, f + 3], roof, 'plank'); const step = Math.max(3, (p.x[1] - p.x[0]) / 5); for (let x = p.x[0] + step / 2; x < p.x[1]; x += step) lump([x - 0.9, x + 0.9], [5.6, 7.4], south ? [f - 0.9, f - 0.5] : [f + 0.5, f + 0.9], p.high > 7 ? [1.2, 0.8, 0.32] : [0.05, 0.04, 0.04]) }
      else { const wide = p.roof === 'x' ? p.z[1] - p.z[0] : p.x[1] - p.x[0], mid = p.roof === 'x' ? (p.z[0] + p.z[1]) / 2 : (p.x[0] + p.x[1]) / 2; for (let i = 0; i < 4; i++) { const half = wide * (0.54 - i * 0.13), y: [number, number] = [1.6 + low + i * p.high * 0.09, 1.6 + low + (i + 1) * p.high * 0.09]; if (p.roof === 'x') lump([p.x[0] - 0.6, p.x[1] + 0.6], y, [mid - half, mid + half], roof, 'plank'); else lump([mid - half, mid + half], y, [p.z[0] - 0.6, p.z[1] + 0.6], roof, 'plank') } }
    }
    lump([-86.5, -82.5], [1.6, 15], [-2, 2], of('#dcd6c8', 1.1)); kit.rod('plain', [0.0003, 0.0075, 0.045], [-84.5 * K, TOP + 15 * UP + 0.02, 0], undefined, 4, of('#6e665e'))
    // The forts: one out of matches with the heads left on, the other out of clay
    for (const x of Array.from({ length: 29 }, (_, i) => -30 + i * 2)) for (const z of [-97, -58]) if (!(z > -60 && Math.abs(x + 2) < 3)) kit.rod('cane', [0.0017, 0.002, 7 * UP], at(x, 5, z), undefined, 4, of('#a5794c')); for (const z of Array.from({ length: 13 }, (_, i) => -96 + i * 3)) for (const x of [-30, 26]) kit.rod('cane', [0.0017, 0.002, 7 * UP], at(x, 5, z), undefined, 4, of('#a5794c'))
    for (const x of [-30, 26]) for (const z of [-97, -58]) { lump([x - 3, x + 3], [1.6, 9], [z - 4, z + 4], of('#8a6a48'), 'plank'); lump([x - 4, x + 4], [10.4, 11], [z - 5, z + 5], of('#5c4030'), 'plank') } lump([-6, 2], [6, 12], [-61, -56], of('#8a6a48'), 'plank')
    const clay = of(FORTS[1].tint); lump([83, 119], [1.6, 7], [-32, -30], clay); lump([83, 119], [1.6, 7], [18, 20], clay); lump([117, 119], [1.6, 7], [-32, 20], clay); lump([83, 85], [1.6, 7], [-32, -9], clay); lump([83, 85], [1.6, 7], [-3, 20], clay); for (const x of [84, 118]) for (const z of [-31, 19]) kit.rod('plain', [0.011, 0.013, 0.055], at(x, 5.4, z), undefined, 9, clay)
    // One bridge down, one bridge up, on cotton
    lump([-4, 0], [1.5, 1.8], [-58, -51], of('#7a5a3c'), 'plank'); kit.box('plank', [0.0035, 0.05, 0.012], [82 * K, TOP + 5.4 * UP, -6 * DEEP], [0, 0, 0.16], of('#7a5a3c')); for (const z of [-8, -4]) kit.between('cane', at(80, 8.6, z), at(84, 7.4, z), 0.0006, 3)
    // The railway is two hairpins. The engine is most of a pencil.
    for (const z of [60, 66]) lump([-122, 122], [1.6, 1.8], [z - 0.4, z + 0.4], of('#4a4038')); for (let x = -120; x < 121; x += 5) lump([x, x + 1.4], [1.55, 1.7], [58, 68], of('#5c4030'), 'plank')
    for (const [a, b, tint] of TRAIN) lump([a, b], [2.1, tint === '#2f3030' ? 4.4 : 5.4], [58.4, 61.6], of(tint, 1.5)); kit.rod('plain', [0.0042, 0.0025, 0.017], at(20.6, 6, 60), undefined, 8, of('#3a3a3a')); lump([13.6, 16], [4, 6.6], [58, 62], of('#8a3a2a', 1.3))
    for (const [x, z] of [[33.5, 55.2], [63, -19]] as const) { for (const [a, b] of [[-2, -3], [2, -3], [-2, 3], [2, 3]] as const) kit.between('cane', at(x + a, 1.6, z + b), at(x + a * 0.7, 9, z + b * 0.7), 0.0012, 4); kit.rod('plank', [0.0085, 0.0085, 0.032], at(x, 11.2, z), undefined, 12, of('#a5794c')); kit.rod('plain', [0.0004, 0.0098, 0.012], at(x, 14.4, z), undefined, 12, of('#5c4030')) }
    // A windmill, three posts of a cattle pen, and cloves, for cactus
    kit.between('cane', at(-50, 1.6, -45), at(-50, 11, -45), 0.0014, 4); for (let i = 0; i < 6; i++) kit.box('plank', [0.0022, 0.03, 0.001], at(-50, 11, -43), [0, 0, i * 0.5236], of('#b8a888')); for (const x of [-60, -48, -36, -24]) for (const z of [74, 82, 90]) kit.rod('cane', [0.0011, 0.0011, 0.011], at(x, 2.6, z), undefined, 4, of('#8a6a48'))
    for (const [x, z] of [[-88, -24], [-46, 40], [48, 40], [94, 40], [104, 56], [40, -44], [-60, -70], [60, 80], [6, 82], [-86, 44]] as const) { kit.rod('plain', [0.002, 0.0026, 0.026], at(x, 3.6, z), undefined, 6, of('#5f7a45')); kit.rod('plain', [0.0014, 0.0016, 0.012], [x * K + 0.0052, TOP + 4.4 * UP, z * DEEP], undefined, 5, of('#5f7a45')) }
    return kit.build()
  }, [])
  useEffect(() => () => parts.forEach(p => p.shape.dispose()), [parts])
  const from = useMemo(() => () => parts, [parts])
  return <group position={position} name="little-west"><Built from={from} place="beach" /></group>
}
