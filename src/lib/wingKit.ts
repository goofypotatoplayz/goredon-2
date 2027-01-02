import { AdditiveBlending, type BufferGeometry, ConeGeometry, DoubleSide, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { Cutter } from './arcadeKit'
import { dice } from './cargoTextures'

/**
 * A wing, in the two pieces an arm comes in: shoulder to elbow, and elbow to a good way past the hand. Shut, all of it is folded flat against the back of a plain grey
 * robot arm and nobody would know. Open, it is steel plates on struts with a jet slung under it. +z is out along it, y is up, and `side` says which way the back edge
 * hangs: 1 is towards +x.
 */
const STEEL = ['#8c9195', '#7d8388', '#989da0', '#737a80'], DARK = '#3a3f44', RAM = '#c3c8ca', TRIM = '#b4572c'
type V = readonly [number, number, number]
/** One plate: a long flat feather with a folded edge, and a dark lip where the next one slides under it */
function plate(pen: Cutter<'flat'>, x: (n: number) => number, z: number, front: number, long: number, wide: number, lift: number, tip: number, tint: string) {
  const top = (a: readonly (readonly [number, number, number])[], flip: boolean, colour: string) => { const p: V[] = a.map(([bx, by, bz]) => [x(bx), by, bz]); pen.plate('flat', flip ? p.reverse() : p, colour, q => [q[0], q[2]]) }
  const edge: [number, number, number][] = [[front, lift, z - wide / 2], [front, lift, z + wide / 2], [front + long * 0.82, lift - 0.02, z + wide / 2 + tip], [front + long, lift - 0.03, z + wide * 0.12 + tip], [front + long * 0.9, lift - 0.024, z - wide * 0.42 + tip]], under = edge.map(([a, b, c]): [number, number, number] => [a, b - 0.014, c])
  const right = x(1) > 0; top(edge, !right, tint); top(under, right, DARK); for (let i = 0; i < edge.length; i++) { const j = (i + 1) % edge.length; top([edge[i], under[i], under[j], edge[j]], !right, i === 2 || i === 3 ? TRIM : DARK) }
}
function build(part: 'inner' | 'outer', side: number) {
  const pen = new Cutter<'flat'>(), x = (n: number) => n * side, r = dice(part === 'inner' ? 17 : 29)
  if (part === 'inner') {
    for (let i = 0; i < 3; i++) plate(pen, x, 0.06 + i * 0.1, 0.07, 0.42 + i * 0.07, 0.125, 0.03 - i * 0.004, 0.01, STEEL[i])
    pen.rod('flat', [x(0.03), 0.045, 0.02], [x(0.3), 0.035, 0.28], 0.012, RAM, 7).rod('flat', [x(0.02), 0.045, 0.02], [x(0.14), 0.04, 0.135], 0.021, DARK, 8)
  } else {
    // The long strut out past the hand, and a plate for every hand's width of it, each slid out from under the one before
    pen.rod('flat', [x(0.06), 0.03, 0.02], [x(0.06), 0.05, 0.62], 0.026, DARK, 8, 0.022).rod('flat', [x(0.06), 0.05, 0.6], [x(0.16), 0.085, 1.16], 0.02, RAM, 8, 0.016).rod('flat', [x(0.16), 0.085, 1.14], [x(0.36), 0.12, 1.56], 0.014, RAM, 7, 0.006); for (const z of [0.1, 0.6, 1.15]) pen.rod('flat', [x(z > 1 ? 0.16 : 0.06), 0.02 + z * 0.04, z - 0.03], [x(z > 1 ? 0.16 : 0.06), 0.02 + z * 0.04, z + 0.03], 0.036 - z * 0.008, TRIM, 9)
    for (let i = 0; i < 10; i++) { const k = i / 9, z = 0.06 + k * 1.4; plate(pen, x, z, 0.06 + Math.max(0, k - 0.55) ** 1.2 * 0.5, 0.68 + Math.sin(k * 2.4) * 0.1 - k * 0.34, 0.185 - k * 0.03, 0.028 + k * 0.075 - (i % 2) * 0.008, 0.02 + k * 0.17, STEEL[Math.floor(r() * 4)]) }
    pen.rod('flat', [x(0.07), 0.055, 0.14], [x(0.44), 0.05, 0.5], 0.011, RAM, 6).rod('flat', [x(0.07), 0.065, 0.62], [x(0.4), 0.07, 0.92], 0.009, RAM, 6)
    // The jet, slung underneath, with its mouth at the front and the business end at the back
    const z = 0.16, y = -0.135; pen.rod('flat', [x(-0.16), y, z], [x(-0.1), y, z], 0.062, TRIM, 14, 0.078).rod('flat', [x(-0.1), y, z], [x(0.14), y, z], 0.08, '#6c7277', 14, 0.082).rod('flat', [x(0.14), y, z], [x(0.3), y, z], 0.082, DARK, 14, 0.056).rod('flat', [x(-0.165), y, z], [x(-0.158), y, z], 0.05, '#15181a', 12).rod('flat', [x(0.3), y, z], [x(0.304), y, z], 0.045, '#15181a', 12)
    for (const dz of [-0.05, 0.05]) pen.rod('flat', [x(0), y + 0.06, z + dz], [x(0.02), 0.02, z + dz], 0.014, DARK, 6); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; pen.rod('flat', [x(-0.155), y, z], [x(-0.152), y + Math.sin(a) * 0.056, z + Math.cos(a) * 0.056], 0.006, RAM, 4) }
  }
  return pen.build()[0].shape
}
/** Out of the back of the jet, from the middle of the elbow end */
export const NOZZLE = { x: 0.3, y: -0.135, z: 0.16 } as const
const made = new Map<string, BufferGeometry>()
export const wingShape = (part: 'inner' | 'outer', side: number) => { const key = part + side; let has = made.get(key); if (!has) made.set(key, has = build(part, side)); return has }
export const wingSteel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, side: DoubleSide, flatShading: true })
wingSteel.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.14;') }
/** Plain grey, which is the whole point of it */
export const wingGrey = '#a3adb4'
const cone = (r: number, long: number) => new ConeGeometry(r, long, 12, 1, true).rotateZ(-Math.PI / 2).translate(long / 2, 0, 0)
export const flameShape = { wide: cone(0.058, 0.62), thin: cone(0.032, 0.4) } as const
const flame = (color: string, opacity: number) => new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })
export const flameStuff = { wide: flame('#ff7a22', 0.55), thin: flame('#a9dcff', 0.9) } as const
/** A loose one has its side in its name, because one has to hang on each side of the rack. Anything else is a left. */
export const sideOfWing = (id: string) => id.endsWith('.r') ? 1 : -1
