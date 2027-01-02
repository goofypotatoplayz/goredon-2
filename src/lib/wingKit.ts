import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshStandardMaterial } from 'three'
import { Cutter } from './arcadeKit'
import { dice } from './cargoTextures'
import { SHORT } from './limbs'

/**
 * A wing, in the two pieces an arm comes in: shoulder to elbow, and elbow to a good way past the hand. Tent canvas over tent poles,
 * patched by whoever had it last. +z is out along it, y is up, and `side` says which way the back edge hangs: 1 is towards +x.
 */
export const SPAN = { inner: SHORT.upper, outer: 1.62 } as const
type Spot = readonly [out: number, back: number, sag: number]
const CLOTH = new Color('#b3a588'), WORN = new Color('#8b8069'), DAMP = new Color('#6b6455'), PATCH = [new Color('#7d6a4c'), new Color('#98907c'), new Color('#6c7568')], tint = new Color()

/** A sail between ribs: `ribs` are how far back each goes and how far out it is. It sags between them, and its back edge is not straight. */
function sail(ribs: readonly { z: number; front: number; back: number; lift: number }[], seed: number, side: number, pos: number[], col: number[], index: number[]) {
  const r = dice(seed), across = 6, between = 3, rows: Spot[][] = []
  for (let i = 0; i < ribs.length - (ribs.length > 1 ? 1 : 0); i++) for (let k = i ? 1 : 0; k <= between; k++) {
    const t = k / between, a = ribs[i], b = ribs[i + 1], slack = Math.sin(t * Math.PI), z = a.z + (b.z - a.z) * t, front = a.front + (b.front - a.front) * t, back = a.back + (b.back - a.back) * t - slack * 0.085 * (0.7 + r() * 0.6), lift = a.lift + (b.lift - a.lift) * t
    rows.push(Array.from({ length: across + 1 }, (_, j): Spot => { const s = j / across; return [z + (r() - 0.5) * 0.008, front + (back - front) * s, lift + Math.sin(s * Math.PI * 0.85) * 0.05 - slack * 0.035 * Math.sin(s * Math.PI) - s * s * 0.05] }))
  }
  const first = pos.length / 3, patches = Array.from({ length: 3 }, () => ({ i: Math.floor(r() * (rows.length - 2)), j: Math.floor(1 + r() * (across - 3)), c: PATCH[Math.floor(r() * 3)] }))
  rows.forEach((row, i) => row.forEach(([z, x, y], j) => {
    pos.push(x * side, y, z); const s = j / across, rib = i % between ? 0 : 1
    // Dirty along the poles, damp along the back edge, and somebody's old curtains wherever it has been through something
    tint.copy(CLOTH).lerp(WORN, Math.min(1, rib * 0.45 + r() * 0.28)).lerp(DAMP, s * s * 0.55); const patch = patches.find(p => (i === p.i || i === p.i + 1) && (j === p.j || j === p.j + 1)); if (patch) tint.lerp(patch.c, 0.75)
    col.push(tint.r, tint.g, tint.b)
  }))
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < across; j++) { const a = first + i * (across + 1) + j, b = a + across + 1; side > 0 ? index.push(a, b, a + 1, a + 1, b, b + 1) : index.push(a, a + 1, b, a + 1, b + 1, b) }
}
function build(part: 'inner' | 'outer', side: number) {
  const pen = new Cutter<'flat'>(), pole = '#6d5b42', dark = '#3b352c', strap = '#54402c', wire = '#77736a', x = (n: number) => n * side
  const pos: number[] = [], col: number[] = [], index: number[] = []
  if (part === 'inner') {
    const end = SPAN.inner; pen.rod('flat', [0, 0, -0.01], [0, 0, 0.06], 0.062, strap, 9, 0.05).rod('flat', [0, 0, 0.05], [0, 0.012, end + 0.02], 0.024, pole, 7, 0.022).rod('flat', [0, 0.005, 0.085], [0, 0.005, 0.11], 0.034, dark, 7)
    pen.rod('flat', [0, 0.01, 0.09], [x(0.5), 0.0, 0.05], 0.011, pole, 5, 0.007).wire([[0, 0.03, 0.08], [x(0.24), 0.05, 0.16], [x(0.44), 0.0, end]], 0.003, wire)
    sail([{ z: 0.055, front: 0.0, back: 0.5, lift: 0.006 }, { z: end, front: 0.0, back: 0.64, lift: 0.012 }], side > 0 ? 17 : 71, side, pos, col, index)
  } else {
    const o = SPAN.outer, ribs = [{ z: 0, front: 0, back: 0.64, lift: 0.01 }, { z: 0.34, front: -0.01, back: 0.74, lift: 0.022 }, { z: 0.72, front: 0.02, back: 0.7, lift: 0.05 }, { z: 1.12, front: 0.1, back: 0.6, lift: 0.085 }, { z: o, front: 0.27, back: 0.4, lift: 0.13 }]
    for (let i = 1; i < ribs.length; i++) { const a = ribs[i - 1], b = ribs[i]; pen.rod('flat', [x(a.front), a.lift, a.z], [x(b.front), b.lift, b.z], 0.023 - i * 0.003, pole, 6, 0.02 - i * 0.003) }
    // Each pole going back, and the string it is lashed on with. One of them has been mended with a bit of pipe.
    ribs.slice(0, 4).forEach((r, i) => { pen.rod('flat', [x(r.front), r.lift, r.z], [x(r.back * 0.97), r.lift - 0.045, r.z + (i % 2 ? 0.014 : -0.01)], 0.011, i === 2 ? '#7f837e' : pole, 5, 0.006).rod('flat', [x(r.front - 0.004), r.lift, r.z - 0.018], [x(r.front - 0.004), r.lift, r.z + 0.02], 0.028 - i * 0.002, i % 2 ? dark : strap, 6) })
    // What a hand goes round, with rag on it
    pen.rod('flat', [x(-0.005), -0.035, 0.2], [x(-0.005), -0.035, 0.36], 0.017, '#7b6a52', 7).rod('flat', [x(-0.005), 0, 0.2], [x(-0.005), -0.04, 0.2], 0.009, dark, 5).rod('flat', [x(-0.005), 0.01, 0.36], [x(-0.005), -0.04, 0.36], 0.009, dark, 5)
    pen.wire([[0, 0.06, 0.02], [x(0.1), 0.13, 0.4], [x(0.06), 0.06, 1.12]], 0.003, wire).rod('flat', [x(0.02), 0.01, 0.38], [x(0.1), 0.135, 0.4], 0.008, '#7f837e', 5)
    sail(ribs, side > 0 ? 29 : 53, side, pos, col, index)
  }
  const poles = pen.build()[0].shape, sailing = new BufferGeometry(); sailing.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); sailing.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); sailing.setIndex(index); sailing.computeVertexNormals()
  return { poles, sail: sailing }
}
const made = new Map<string, ReturnType<typeof build>>()
export const wingShape = (part: 'inner' | 'outer', side: number) => { const key = part + side; let has = made.get(key); if (!has) made.set(key, has = build(part, side)); return has }
/** Flat and dry. Light comes through the cloth a bit, so the underneath of it is never black. */
export const wingCloth = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: DoubleSide, flatShading: true }), wingWood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 })
wingCloth.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.16;') }
/** A loose one has its side in its name, because one has to hang on each side of the rack. Anything else is a left. */
export const sideOfWing = (id: string) => id.endsWith('.r') ? 1 : -1
