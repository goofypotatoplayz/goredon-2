import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color } from 'three'
import { SHARED, STAND_Z, STANDS } from '@/lib/mall'
import { Joiner, lightAt } from '@/lib/mallLook'
import { Built } from './MallParts'

type V = [number, number, number]
/** The hull, drawn out from one end to the other. Metres, and she is under one long. */
function hull(from: number, to: number, grow = 0) {
  const N = 26, M = 7, pos: number[] = [], uv: number[] = [], index: number[] = []
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) for (const s of [-1, 1]) {
    const t = i / N, v = from + (to - from) * j / M, fine = Math.min(1, (t / 0.24)) ** 0.55 * Math.min(1, (1 - t) / 0.17) ** 0.6, bilge = Math.min(1, (v + 0.04) / 0.45) ** 0.45, rake = (v - 0.5) * (t < 0.5 ? -0.03 : 0.035)
    pos.push((t - 0.5) * 0.9 + rake * Math.abs(t - 0.5) * 2, v * 0.115 + 0.018 * (2 * t - 1) ** 2 * v, s * (0.062 * fine * bilge + grow)); uv.push(t * 1.1, v * 0.2 + (s > 0 ? 0 : 0.4))
  }
  const at = (i: number, j: number, s: number) => (i * (M + 1) + j) * 2 + s
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { index.push(at(i, j, 1), at(i + 1, j, 1), at(i, j + 1, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1)); index.push(at(i, j, 0), at(i, j + 1, 0), at(i + 1, j, 0), at(i + 1, j, 0), at(i, j + 1, 0), at(i + 1, j + 1, 0)) }
  // Her deck
  if (to >= 1) for (let i = 0; i < N; i++) index.push(at(i, M, 1), at(i + 1, M, 1), at(i, M, 0), at(i + 1, M, 1), at(i + 1, M, 0), at(i, M, 0))
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape
}
/** Somebody whittled her out of a crate, and got as far as the rigging before they heard what happened. Sits in a cradle on top of her stand. */
const position: V = [STANDS[SHARED].x, 1.505, STAND_Z - 0.14]
export function LittleLiner() {
  const parts = useMemo(() => {
    const kit = new Joiner(77), light = lightAt(position[0], position[1], STAND_Z + 0.5, new Color(), 3.4).multiplyScalar(1.5), WHITE: V = [1.5, 1.44, 1.28], tilt = 0.075
    kit.light(light)
    const lean = (x: number, y: number, z: number): V => [x * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - x * Math.sin(tilt) + 0.055, z], turn = (a = 0, b = 0, c = 0): V => [a, b, c - tilt]
    const put = (skin: 'shipwhite' | 'plank' | 'rust', [w, h, d]: V, x: number, y: number, z: number, tint: V) => kit.box(skin, [w, h, d], lean(x, y, z), turn(), tint)
    for (const [from, to, tint] of [[0, 0.3, [0.85, 0.3, 0.2]], [0.3, 0.86, [0.16, 0.16, 0.17]], [0.86, 1, WHITE]] as const) kit.shape('plank', hull(from, to), [0, 0.055, 0], turn(), tint as V)
    // Decks, one on another, each a bit shorter than the one it stands on
    put('shipwhite', [0.58, 0.024, 0.098], -0.01, 0.127, 0, WHITE); put('shipwhite', [0.52, 0.02, 0.088], -0.012, 0.149, 0, WHITE); put('shipwhite', [0.43, 0.017, 0.076], -0.015, 0.1675, 0, WHITE); put('shipwhite', [0.07, 0.02, 0.09], -0.236, 0.169, 0, WHITE)
    for (const [y, long, x, z] of [[0.129, 0.56, -0.01, 0.0495], [0.15, 0.5, -0.012, 0.0445]] as const) for (let i = 0; i < 34; i++) for (const s of [-1, 1]) kit.box('plain', [0.0065, 0.0095, 0.0015], lean(x - long / 2 + (i + 0.5) / 34 * long, y, s * z), turn(), [0.05, 0.045, 0.04])
    // Four funnels. The last one has gone over.
    for (const [i, x] of [-0.155, -0.062, 0.031, 0.124].entries()) { const over = i === 3, c = lean(x + (over ? 0.03 : 0), over ? 0.196 : 0.222, over ? 0.018 : 0), a: V = over ? [0.35, 0, -1.25 - tilt] : [0, 0, -tilt - 0.1]; kit.rod('plank', [0.0185, 0.0195, 0.098], c, a, 14, [1.5, 0.86, 0.32]); const up = over ? [0.041, 0.014, 0.012] : [0.0095, 0.042, 0]; kit.rod('plank', [0.0192, 0.0192, 0.026], [c[0] + up[0], c[1] + up[1], c[2] + up[2]], a, 14, [0.13, 0.12, 0.12]) }
    // Boats, masts, and cotton for the wires
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (!(i === 4 && s > 0)) kit.box('plank', [0.036, 0.009, 0.011], lean(-0.17 + i * 0.054, 0.182, s * 0.041), turn(0, 0, i === 2 && s > 0 ? 0.35 : 0), [1.4, 1.3, 1.05])
    const fore = lean(-0.335, 0.285, 0), aft = lean(0.31, 0.262, 0); kit.between('cane', lean(-0.33, 0.1, 0), fore, 0.0042, 6, 0.0026).between('cane', lean(0.305, 0.1, 0), aft, 0.0042, 6, 0.0026)
    const wire = (a: V, b: V) => kit.cord('plain', [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.006, (a[2] + b[2]) / 2], b], 0.0007, [0.09, 0.08, 0.065], 4)
    wire(fore, aft); wire(fore, lean(-0.445, 0.132, 0)); wire(aft, lean(0.44, 0.128, 0)); for (const s of [-1, 1]) for (const k of [0.03, 0.055]) { wire(fore, lean(-0.33 + k, 0.115, s * 0.05)); wire(aft, lean(0.305 - k, 0.115, s * 0.05)) }
    // What holds her up
    for (const x of [-0.24, 0.24]) kit.box('plank', [0.02, 0.042, 0.13], [x, 0.022, 0], [0, 0, 0], 0.8); kit.box('plank', [0.62, 0.012, 0.03], [0, 0.008, 0], undefined, 0.75)
    return kit.build()
  }, [])
  useEffect(() => () => parts.forEach(p => p.shape.dispose()), [parts])
  const from = useMemo(() => () => parts, [parts])
  return <group position={position} name="little-liner"><Built from={from} place="beach" /></group>
}
