import { useEffect, useMemo } from 'react'
import { Color } from 'three'
import { SHARED, STAND_Z, STANDS } from '@/lib/mall'
import { Joiner, lightAt } from '@/lib/mallLook'
import { CARS, ESCAPES, ROOF_UNITS, SHOPS, STREET } from '@/lib/stripmall'
import { Built } from './MallParts'
import { BLOCKS } from '@/lib/downtown'

type V = [number, number, number]
const K = 0.0038, UP = 0.0085, TOP = 0.03, position: V = [STANDS[SHARED].x - 0.05, 1.5, STAND_Z - 0.14], at = (x: number, y: number, z: number): V => [0.04 + x * K, TOP + y * UP, z * K * 0.7]
/** The strip mall, out of matchboxes and bottle tops. Goes on the stand when it is its turn. */
export function LittleStreet() {
  const parts = useMemo(() => {
    const kit = new Joiner(211); kit.light(lightAt(position[0], position[1], STAND_Z + 0.5, new Color(), 3.4).multiplyScalar(1.5)); const lump = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], tint: V, skin: 'plain' | 'plank' = 'plain') => kit.box(skin, [(x[1] - x[0]) * K, (y[1] - y[0]) * UP, (z[1] - z[0]) * K * 0.7], at((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), [0, 0, 0], tint)
    kit.box('plank', [0.68, 0.02, 0.4], [0.05, 0.012, 0], [0, 0.02, 0], 0.72); lump([-STREET.east, STREET.east], [0, 0.3], [-STREET.south, STREET.south], [0.09, 0.095, 0.11]); lump([-29, 29], [0.3, 0.6], [-19.5, 1.2], [0.36, 0.35, 0.32])
    for (const [i, s] of SHOPS.entries()) { lump([s.x[0] + 0.15, s.x[1] - 0.15], [0.6, STREET.roof], [-14, -2], [[0.42, 0.38, 0.32], [0.34, 0.3, 0.26]][i % 2] as V); const c = new Color(s.sign); lump([s.x[0] + 1, s.x[1] - 1], [4, 5.4], [-2, -1.4], [c.r, c.g, c.b]); lump([s.x[0] + 0.6, s.x[1] - 0.6], [0.8, 3], [-2, -1.8], s.neon ? [1.1, 0.85, 0.45] : [0.04, 0.04, 0.05]) }
    for (const [x, , z] of ROOF_UNITS) lump([x - 1, x + 1], [STREET.roof, STREET.roof + 1.3], [z - 1, z + 1], [0.4, 0.42, 0.4]); lump([-42, 29], [0.3, STREET.flats], [25, 38], [0.32, 0.18, 0.14]); lump([-42, 29], [0.3, 9], [-38, -19.5], [0.24, 0.22, 0.19]); for (const { x, z, h, tint } of BLOCKS) lump(x, [0.3, h], z, tint as V); lump([-42, -31], [0.3, 6.4], [-19.5, 12.4], [0.28, 0.22, 0.18])
    for (const x of ESCAPES) for (let n = 0; n < 3; n++) kit.between('cane', at(n % 2 ? x - 5 : x, n * 3.2, 23), at(n % 2 ? x : x - 5, n * 3.2 + 3.2, 23), 0.0014, 4)
    for (const c of CARS) { const t = new Color(c.tint).multiplyScalar(1.7), wide = Math.abs(Math.sin(c.yaw)) > 0.7 ? 2.3 : 1, long = wide > 2 ? 1 : 2.3; lump([c.x - wide, c.x + wide], [0.3, 1.4], [c.z - long, c.z + long], [t.r, t.g, t.b]); lump([c.x - wide * 0.6, c.x + wide * 0.6], [1.4, 2.2], [c.z - long * 0.6, c.z + long * 0.6], [t.r * 0.7, t.g * 0.7, t.b * 0.7]) }
    return kit.build()
  }, [])
  useEffect(() => () => parts.forEach(p => p.shape.dispose()), [parts])
  const from = useMemo(() => () => parts, [parts])
  return <group position={position} name="little-street"><Built from={from} place="beach" /></group>
}
