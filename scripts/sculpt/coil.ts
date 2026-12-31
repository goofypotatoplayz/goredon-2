import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import { Joiner } from '../../src/lib/mallLook'
import { dice } from '../../src/lib/cargoTextures'
import { ball, both, Clay, clamp, drum, egg, noise, ring, rod, rope, rough, slab, smooth, split, turned, type Lump, type V } from './clay'
import type { Model } from '../sculpt-monsters'

/**
 * COIL. Something off the front of a ride, hung up in a workshop with its arms taken off for repair, and never repaired. The
 * top half of a porcelain face, a jaw on one bit of wire, a rib cage with nothing in it but a spring, and miles of red cable
 * holding all of it shut. His arms are not in here: src/components/SpringLimb.tsx winds them.
 */
const IRON: V = [0.5, 0.48, 0.47], DARK: V = [0.3, 0.285, 0.275], STEEL: V = [0.74, 0.7, 0.66], RUSTED: V = [0.66, 0.46, 0.34], BLOOD: V = [0.62, 0.075, 0.07], WIRE: V = [0.04, 0.036, 0.034], IVORY: V = [0.72, 0.66, 0.52]
const cast = (x: number, y: number, z: number) => rough(x * 26, y * 26, z * 26, 3) * 0.0026 + rough(x * 90, y * 90, z * 90, 2) * 0.0007
/** Handled bright on the corners, brown in the hollows, and streaked from the top down */
const rusted = (x: number, y: number, z: number, n: V): V => { const s = 0.55 + 0.42 * rough(x * 13, y * 13, z * 13), run = smooth(0.12, 0.6, rough(x * 34, y * 5, z * 34)), brown = clamp(0.25 + 0.6 * rough(x * 7 + 3, y * 7, z * 7) + run * 0.5 - n[1] * 0.12); return [s * (1.02 + brown * 0.35), s * (0.98 - brown * 0.18), s * (0.95 - brown * 0.42)] }

export function coil(): Model {
  const r = dice(6093), pick = (a: number, b: number) => a + (b - a) * r()
  /** Red cable, with its plait the size it really is however long it runs */
  const cable = (kit: Joiner, points: readonly V[], thick: number, tint: V = BLOOD, sides = 9) => {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p))), long = curve.getLength(), shape = new TubeGeometry(curve, points.length * 5, thick, sides), uv = shape.getAttribute('uv'), from = r()
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * long / 0.16 + from, uv.getY(i) * Math.max(1, Math.round(thick * 6.28 / 0.08)) + from)
    return kit.shape('braid', shape, [0, 0, 0], undefined, tint)
  }

  // ---- What is behind the face: a skull somebody cast in four pieces, with most of the back left off to save weight
  const skull = new Clay(IRON).add(egg([0, 0.055, -0.055], [0.128, 0.16, 0.14])).add(rod([-0.115, -0.015, 0.0], [-0.075, -0.105, 0.07], 0.02, 0.017), 0.02).add(rod([0.115, -0.015, 0.0], [0.075, -0.105, 0.07], 0.02, 0.017), 0.02)
    .add(rope([[-0.078, -0.108, 0.04], [-0.05, -0.118, 0.098], [0, -0.12, 0.118], [0.05, -0.118, 0.098], [0.078, -0.108, 0.04]], () => 0.019), 0.012).add(rod([0, -0.03, 0.09], [0, -0.115, 0.112], 0.022, 0.018), 0.02)
    // Sockets, all the way through, and slots down the sides of its head
    .cut(egg([-0.057, 0.038, 0.1], [0.042, 0.04, 0.09]), 0.01).cut(egg([0.057, 0.038, 0.1], [0.042, 0.04, 0.09]), 0.01)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) skull.cut(turned(slab([s * 0.125, 0.09 - i * 0.045, -0.07], [0.03, 0.012, 0.05], 0.008), [s * 0.125, 0.09 - i * 0.045, -0.07], [0, 0, s * 0.2]), 0.006)
  skull.cut(egg([0, 0.09, -0.21], [0.085, 0.1, 0.08]), 0.012)
  // Its neck, which is only a column of cotton reels
  for (let i = 0; i < 7; i++) skull.add(turned(drum([0.004 * (i % 2 ? 1 : -1), -0.12 - i * 0.052, -0.06 + i * 0.006], 0.037 - (i % 2) * 0.007, 0.019, 0.007), [0, -0.12 - i * 0.052, -0.06], [0.1, 0, i % 2 ? 0.05 : -0.04]), 0.006)
  skull.work(0.008, cast)
  const works = new Joiner(41)
  // Gums and teeth, up here at least: pegs, most of them still in
  for (let i = 0; i < 11; i++) { if (i === 3 || i === 8) continue; const a = (i - 5) * 0.23; works.rod('porcelain', [0.0085, 0.0055, 0.034], [Math.sin(a) * 0.083, -0.142, 0.026 + Math.cos(a) * 0.083], [pick(-0.1, 0.1), a, pick(-0.12, 0.12)], 7, [IVORY[0] * pick(0.6, 1), IVORY[1] * pick(0.6, 0.95), IVORY[2] * pick(0.5, 0.9)]) }
  // Two tubes, a long way back in the dark, that whatever he sees with is on the end of
  for (const s of [-1, 1]) works.rod('rust', [0.02, 0.024, 0.05], [s * 0.057, 0.036, 0.022], [Math.PI / 2, 0, 0], 12, DARK).ring('rust', 0.021, 0.0035, [s * 0.057, 0.036, 0.048], undefined, 16, [0.2, 0.18, 0.17]).rod('plain', [0.017, 0.017, 0.004], [s * 0.057, 0.036, 0.045], [Math.PI / 2, 0, 0], 12, [0.008, 0.008, 0.008])
  for (const s of [-1, 1]) { cable(works, [[s * 0.03, 0.02, -0.17], [s * 0.09, -0.06, -0.16], [s * 0.075, -0.24, -0.11], [s * 0.05, -0.42, -0.06], [s * 0.09, -0.56, -0.02]], 0.0165); cable(works, [[s * 0.07, 0.07, -0.16], [s * 0.125, -0.05, -0.1], [s * 0.05, -0.2, -0.13], [s * 0.1, -0.4, -0.02], [s * 0.05, -0.58, 0.03]], 0.011) }
  for (const [x, z] of [[-0.05, -0.02], [0.045, -0.02], [0.0, -0.11]]) works.cord('plain', [[x, -0.1, z], [x * 1.7, -0.24, z - 0.02], [x * 0.8, -0.4, z], [x * 1.4, -0.58, z]], 0.0058, WIRE, 5)
  // The good hinge, on one side only, with half of its pin gone. The other side is a bracket with nothing in it.
  works.box('rust', [0.012, 0.05, 0.034], [-0.094, -0.1, 0.022], [0.1, 0, 0.1], DARK).ring('rust', 0.0105, 0.0035, [-0.094, -0.13, 0.022], [0, Math.PI / 2, 0], 14, STEEL).box('rust', [0.01, 0.042, 0.03], [0.095, -0.1, 0.022], [0.1, 0, -0.1], DARK).ring('rust', 0.008, 0.003, [0.095, -0.127, 0.022], [0, Math.PI / 2, 0], 12, STEEL)

  // ---- The face. Glazed once. It covers him down to where his mouth would start and stops there in a broken edge.
  const eyes: readonly V[] = [[-0.058, 0.04, 0.13], [0.058, 0.043, 0.13]], shape: Lump = { at: [0, 0.06, 0.03], r: 0.27, d: (x, y, z) => {
    // Long, narrow, and a little fuller at the brow
    const k = egg([0, 0.05, -0.05], [0.152 + 0.006 * smooth(-0.05, 0.15, y), 0.228, 0.205]).d(x, y, z), brow = -0.012 * smooth(0.055, 0.0, Math.abs(y - 0.088)) * smooth(0.12, 0.04, Math.abs(x)), nose = -0.034 * smooth(0.026, 0.0, Math.abs(x) - 0.006 - 0.012 * smooth(0.03, -0.055, y)) * smooth(0.06, -0.045, y) * smooth(-0.088, -0.062, y), cheek = -0.013 * smooth(0.075, 0.0, Math.hypot(Math.abs(x) - 0.082, y + 0.028)), socket = 0.021 * smooth(0.055, 0.012, Math.hypot(Math.abs(x) - 0.058, (y - 0.042) * 1.15))
    return k + brow + nose + cheek + socket
  } }
  // Snapped off along the bottom, with one big piece out of his left cheek and another out of the top
  const edge = (x: number) => -0.096 + 0.012 * Math.sin(x * 61 + 1) + 0.017 * rough(x * 29, 4.2, 0, 3) + 0.05 * smooth(0.055, 0.125, x) - 0.012 * smooth(-0.04, -0.12, x)
  const face = new Clay([0.76, 0.73, 0.66]).add({ at: shape.at, r: shape.r, d: (x, y, z) => Math.max(Math.abs(shape.d(x, y, z) + 0.003) - 0.0068, edge(x) - y, -0.012 - z - 0.07 * smooth(0.1, 0.26, y)) })
  for (const [x, y, z] of eyes) face.cut(turned(egg([x, y, z], [0.0325, 0.0375, 0.09]), [x, y, z], [0, 0, x > 0 ? -0.18 : 0.12]), 0.005, [0.05, 0.045, 0.04])
  face.cut(turned(slab([0.135, 0.2, 0.05], [0.055, 0.05, 0.1], 0.004), [0.135, 0.2, 0.05], [0.2, 0.4, 0.7]), 0.003).cut(turned(slab([-0.155, -0.02, 0.06], [0.03, 0.028, 0.08], 0.004), [-0.155, -0.02, 0.06], [0.1, -0.3, 0.6]), 0.003)
  /** One crack all the way down through an eye, and the crazing old glaze gets everywhere else */
  const line = (x: number, y: number) => Math.abs(x - 0.05 - 0.018 * Math.sin(y * 34) - 0.012 * noise(y * 60, 2, 1) + 0.05 * smooth(0.1, 0.26, y) - 0.03 * smooth(0.0, -0.1, y)), branch = (x: number, y: number) => Math.abs(y - 0.135 - (x - 0.03) * 0.5 - 0.01 * noise(x * 70, 5, 1)) + 9 * Number(x > 0.03 || x < -0.105), craze = (x: number, y: number, z: number) => split(x / 0.034, y / 0.04, z / 0.05)
  const broken = (x: number, y: number, z: number) => Math.max(1 - smooth(0.0008, 0.0042, line(x, y)), 1 - smooth(0.0006, 0.0034, branch(x, y)), 0.45 * (1 - smooth(0.008, 0.05, craze(x, y, z))) * smooth(-0.1, 0.5, noise(x * 9 + 2, y * 8, z * 8)))
  face.work(0.006, (x, y, z) => rough(x * 17, y * 17, z * 17, 2) * 0.0012 - 0.0036 * broken(x, y, z) - 0.0034 * smooth(0.36, 0.5, rough(x * 21 + 8, y * 21, z * 21, 3)))
  const aged = (x: number, y: number, z: number, n: V): V => {
    const crack = broken(x, y, z), bare = smooth(0.36, 0.44, rough(x * 21 + 8, y * 21, z * 21, 3)), eye = Math.max(0, 1 - Math.hypot(Math.abs(x) - 0.058, (y - 0.03) * 0.8) / 0.062), tears = smooth(0.016, 0.003, Math.abs(Math.abs(x) - 0.06 - 0.006 * Math.sin(y * 50))) * smooth(0.02, -0.02, y) * (0.5 + 0.5 * noise(x * 80, y * 9, 3)), grime = clamp(0.34 * smooth(-0.1, 0.55, rough(x * 8, y * 8, z * 8, 3)) + 0.62 * eye + 0.75 * Math.max(0, tears) + 0.4 * smooth(0.02, 0.0, y - edge(x)) + 0.35 * smooth(0.55, 0.05, n[2])), k = (1 - grime * 0.78) * (1 - crack * 0.9)
    return bare > 0.5 ? [k * 0.74, k * 0.6, k * 0.45] : [k, k * (1 - grime * 0.1), k * (1 - grime * 0.24)]
  }
  // Held on by four straps through the back of it
  for (const [x, y] of [[-0.142, 0.13], [0.14, 0.09], [-0.138, 0.02], [0.142, 0.0]]) works.box('rust', [0.006, 0.018, 0.12], [x, y, -0.04], [0, Math.sign(x) * -0.16, 0], DARK).rod('rust', [0.006, 0.006, 0.014], [x * 1.045, y, 0.004], [0, 0, Math.PI / 2], 6, STEEL)

  // ---- His jaw. It hangs from one wire, at HINGE, so all of this is measured from there and nothing about it is straight.
  const jx = -0.052, jaw = new Clay(IRON).add(rope([[jx - 0.092, -0.028, -0.02], [jx - 0.088, -0.075, 0.018], [jx - 0.062, -0.092, 0.066], [jx, -0.1, 0.092], [jx + 0.062, -0.092, 0.066], [jx + 0.088, -0.075, 0.018], [jx + 0.092, -0.028, -0.02]], () => 0.0155)).add(egg([jx, -0.108, 0.086], [0.032, 0.021, 0.02]), 0.014).add(rod([jx - 0.092, -0.028, -0.02], [jx - 0.09, 0.0, -0.022], 0.017, 0.013), 0.008).add(rod([jx + 0.092, -0.028, -0.02], [jx + 0.09, 0.0, -0.022], 0.017, 0.013), 0.008)
    .add(rope([[jx - 0.07, -0.092, 0.02], [jx, -0.104, 0.03], [jx + 0.07, -0.092, 0.02]], () => 0.009), 0.006).cut(turned(drum([jx + 0.09, 0.0, -0.022], 0.0075, 0.05), [jx + 0.09, 0.0, -0.022], [0, 0, Math.PI / 2]), 0.002).cut(turned(drum([jx - 0.09, 0.0, -0.022], 0.0075, 0.05), [jx - 0.09, 0.0, -0.022], [0, 0, Math.PI / 2]), 0.002).work(0.006, cast)
  const loose = new Joiner(43)
  for (let i = 0; i < 10; i++) { if (i === 2 || i === 6) continue; const a = (i - 4.5) * 0.25; loose.rod('porcelain', [0.0052, 0.008, 0.033], [jx + Math.sin(a) * 0.079, -0.068, -0.0 + Math.cos(a) * 0.082], [pick(-0.16, 0.16), a, pick(-0.2, 0.2)], 7, [IVORY[0] * pick(0.5, 0.95), IVORY[1] * pick(0.5, 0.9), IVORY[2] * pick(0.4, 0.8)]) }
  // The wire: from the bracket down through the hole in the end of it, twisted back on itself twice
  loose.cord('rust', [[0.043, 0.045, -0.002], [0.04, 0.024, -0.008], [0.046, 0.008, -0.02], [0.038, -0.006, -0.024], [0.03, 0.004, -0.02], [0.037, 0.02, -0.01], [0.045, 0.03, -0.002]], 0.0024, STEEL, 5).cord('rust', [[0.044, 0.02, -0.01], [0.052, 0.015, -0.004], [0.044, 0.01, 0.0], [0.037, 0.014, -0.006], [0.046, 0.019, -0.012], [0.06, 0.03, -0.014]], 0.0022, STEEL, 5)
  // And what the other end used to be held by, dangling
  cable(loose, [[jx - 0.088, -0.005, -0.02], [jx - 0.1, 0.03, -0.03], [jx - 0.12, 0.02, -0.01], [jx - 0.125, -0.05, 0.01]], 0.0058, [0.5, 0.06, 0.055], 6); loose.cord('plain', [[jx - 0.03, -0.1, 0.05], [jx - 0.036, -0.15, 0.05], [jx - 0.02, -0.21, 0.04]], 0.0032, WIRE, 5).cord('plain', [[jx + 0.04, -0.1, 0.06], [jx + 0.05, -0.14, 0.055], [jx + 0.036, -0.18, 0.06]], 0.0028, WIRE, 5)

  // ---- The cage. Seven pairs of ribs, a breastbone sawn through, and a hollow anybody could put both arms in.
  const cage = new Clay(IRON).add(rope([[0, 0.25, -0.15], [0.01, 0.06, -0.205], [-0.008, -0.16, -0.2], [0.006, -0.38, -0.14], [0, -0.56, -0.08]], t => 0.034 - t * 0.006))
  for (let i = 0; i < 13; i++) { const y = 0.24 - i * 0.063, z = -0.158 - 0.05 * Math.sin((0.24 - y) / 0.8 * Math.PI); cage.add(slab([0, y, z - 0.012], [0.05 - i * 0.0012, 0.017, 0.03], 0.012), 0.012).add(rod([0, y, z - 0.02], [0, y - 0.03, z - 0.07], 0.012, 0.006), 0.01) }
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const y = 0.2 - i * 0.075, w = [0.2, 0.262, 0.29, 0.292, 0.272, 0.236, 0.19][i], deep = [0.13, 0.165, 0.185, 0.185, 0.165, 0.12, 0.05][i], gone = i === 3 && s > 0 ? 0.62 : i === 5 && s < 0 ? 0.55 : 1, line: V[] = []
    for (let k = 0; k <= 9; k++) { const t = k / 9 * gone, a = Math.PI * (0.04 + t * (i > 4 ? 0.66 : 0.86)); line.push([s * (Math.sin(a) * w + 0.012), y - t * (0.075 + i * 0.011) + 0.01 * noise(i * 7 + k, s, 3), -0.05 - Math.cos(a) * (deep + 0.09) + (gone < 1 && k > 7 ? 0.02 : 0)]) }
    cage.add(rope(line, t => 0.0165 - t * 0.0035 + (gone < 1 && t > 0.9 ? -0.004 : 0)), 0.011)
  }
  // Breastbone, in two halves that no longer meet; collar bones, out to where the arms are bolted on
  cage.add(rope([[-0.012, 0.15, 0.11], [-0.008, 0.06, 0.145], [0.004, 0.0, 0.158]], () => 0.026), 0.012).add(rope([[0.012, -0.075, 0.168], [0.006, -0.14, 0.158], [0, -0.2, 0.13]], t => 0.024 - t * 0.006), 0.012)
  for (const s of [-1, 1]) cage.add(rope([[s * 0.02, 0.17, 0.1], [s * 0.16, 0.235, 0.06], [s * 0.31, 0.235, -0.01], [s * 0.42, 0.2, -0.02]], t => 0.024 + t * 0.012), 0.018).add(rope([[s * 0.03, 0.2, -0.17], [s * 0.2, 0.235, -0.16], [s * 0.38, 0.2, -0.06]], () => 0.026), 0.018).add(turned(drum([s * 0.44, 0.2, -0.02], 0.112, 0.036, 0.01), [s * 0.44, 0.2, -0.02], [0, 0, Math.PI / 2 + s * 0.35]), 0.014).add(turned(ring([s * 0.462, 0.191, -0.02], 0.1, 0.0125), [s * 0.462, 0.191, -0.02], [0, 0, Math.PI / 2 + s * 0.35]), 0.004)
  // Gaunt all the way down to a ring he was once stood on
  cage.add(turned(ring([0, -0.5, -0.07], 0.115, 0.022), [0, -0.5, -0.07], [0.12, 0, 0.06]), 0.014).add(turned(ring([0, -0.4, -0.08], 0.13, 0.014), [0, -0.4, -0.08], [0.1, 0, -0.05]), 0.01); for (const a of [0.7, 2.1, 3.6, 5.3]) cage.add(rod([Math.sin(a) * 0.13, -0.4, Math.cos(a) * 0.13 - 0.08], [Math.sin(a) * 0.115, -0.5, Math.cos(a) * 0.115 - 0.07], 0.012), 0.01)
  cage.work(0.008, cast)
  const wound = new Joiner(47)
  // The heart of him: a valve spring off something the size of a house, rusted through in two places
  const helix = (turns: number, wide: number, low: number, high: number, cx: number, cz: number, lean = 0): V[] => Array.from({ length: turns * 12 + 1 }, (_, i) => { const t = i / (turns * 12), a = t * turns * Math.PI * 2, end = Math.min(1, t * turns, (1 - t) * turns), y = low + (high - low) * (t + 0.018 * Math.sin(t * 9)); return [cx + Math.sin(a) * wide * (0.9 + 0.1 * end) + lean * (y - low), y, cz + Math.cos(a) * wide * (0.9 + 0.1 * end)] })
  { const curve = new CatmullRomCurve3(helix(8, 0.078, -0.36, 0.15, 0.0, -0.035, 0.05).map(p => new Vector3(...p))), tube = new TubeGeometry(curve, 8 * 26, 0.0185, 9), uv = tube.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * curve.getLength() / 0.8); wound.shape('rust2', tube, [0, 0, 0], undefined, RUSTED) }
  wound.rod('rust', [0.1, 0.1, 0.022], [0.026, 0.17, -0.035], [0, 0, 0.05], 20, DARK).rod('rust', [0.1, 0.1, 0.024], [0, -0.375, -0.04], undefined, 20, DARK).rod('rust', [0.017, 0.017, 0.54], [0.012, -0.1, -0.036], [0, 0, -0.05], 8, STEEL)
  // Red, all the way round, in no order anybody has ever worked out. Over the ribs, under them, and tied off at the bottom.
  const lap = (from: number, turns: number, low: number, high: number, thick: number, out: number, shade = 1, slack = 0) => { const n = Math.round(turns * 11), points: V[] = []; for (let i = 0; i <= n; i++) { const t = i / n, a = from + t * turns * Math.PI * 2, y = high + (low - high) * t + 0.03 * Math.sin(a * 1.5 + from), k = clamp((0.24 - y) / 0.72), w = 0.2 + 0.105 * Math.sin(clamp(k * 1.25) * Math.PI) - k * 0.055, front = Math.cos(a) > 0 ? 1 : 0.86, weave = out + 0.017 * Math.sin(a * 3.5 + from * 2); points.push([Math.sin(a) * (w + weave), y - slack * Math.max(0, Math.cos(a)) ** 3, Math.cos(a) * (w * 0.72 + weave) * front - 0.035]) } return cable(wound, points, thick, [BLOOD[0] * shade, BLOOD[1] * shade, BLOOD[2] * shade]) }
  lap(0.4, 1.6, -0.08, 0.12, 0.027, 0.018); lap(2.6, 1.9, -0.3, 0.04, 0.023, 0.02, 0.85); lap(4.4, 1.4, -0.42, -0.16, 0.03, 0.014, 1.05); lap(1.5, 1.2, 0.0, 0.2, 0.017, 0.026, 0.7); lap(5.5, 2.1, -0.46, -0.22, 0.017, 0.028, 0.8); lap(3.3, 0.8, -0.2, 0.1, 0.02, 0.034, 0.9, 0.05); lap(0.1, 0.9, -0.36, -0.06, 0.014, 0.036, 1, 0.07)
  for (const s of [-1, 1]) { cable(wound, [[s * 0.1, -0.1, -0.23], [s * 0.2, 0.08, -0.24], [s * 0.3, 0.26, -0.13], [s * 0.4, 0.3, -0.03], [s * 0.46, 0.24, 0.05]], 0.0225); cable(wound, [[s * 0.06, 0.08, 0.17], [s * 0.18, 0.2, 0.14], [s * 0.32, 0.29, 0.06], [s * 0.45, 0.29, -0.05], [s * 0.49, 0.17, -0.11]], 0.018, [0.5, 0.06, 0.056]); cable(wound, [[s * 0.05, 0.26, -0.18], [s * 0.15, 0.31, -0.13], [s * 0.3, 0.3, -0.1], [s * 0.43, 0.13, -0.1]], 0.015) }
  // Cable ties, clips, and bolts in anything that would take one
  for (let i = 0; i < 9; i++) { const a = pick(-1.2, 1.2), y = pick(-0.36, 0.12); wound.ring('rust', 0.03, 0.0038, [Math.sin(a) * 0.29 * (1 - (0.1 - y) * 0.3), y, Math.cos(a) * 0.2 - 0.03], [pick(-0.4, 0.4), a + Math.PI / 2, pick(-0.4, 0.4)], 14, STEEL) }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; wound.rod('rust', [0.0125, 0.0125, 0.018], [s * (0.482 + 0.0 * i) - s * Math.cos(a) * 0.026, 0.19 + Math.cos(a) * 0.076, -0.02 + Math.sin(a) * 0.08], [0, 0, Math.PI / 2 + s * 0.35], 6, STEEL) }

  // ---- What comes out of the bottom of him
  const tail = new Joiner(53)
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28, w = pick(0.05, 0.1), long = pick(0.35, 0.92), thick = pick(0.011, 0.026), out = pick(0.01, 0.07); cable(tail, [[Math.sin(a) * w, 0.12, Math.cos(a) * w + 0.05], [Math.sin(a) * (w + out), -long * 0.3, Math.cos(a) * (w + out) + 0.02], [Math.sin(a + 0.5) * w * 0.9, -long * 0.66, Math.cos(a + 0.5) * w - 0.05], [Math.sin(a + 0.9) * (w + out * 1.3), -long, Math.cos(a + 0.9) * w - pick(0.08, 0.2)]], thick, [BLOOD[0] * pick(0.55, 1), BLOOD[1] * pick(0.6, 1), BLOOD[2] * pick(0.6, 1)], 8) }
  { const curve = new CatmullRomCurve3(helix(5, 0.046, -0.42, 0.05, 0.02, -0.0, 0.12).map(p => new Vector3(...p))), tube = new TubeGeometry(curve, 5 * 22, 0.0095, 7), uv = tube.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * curve.getLength() / 0.8); tail.shape('rust2', tube, [0, 0, 0], undefined, RUSTED) }
  for (let i = 0; i < 6; i++) { const x = pick(-0.09, 0.09), z = pick(-0.05, 0.08), l = pick(0.5, 1); tail.cord('plain', [[x, 0.1, z], [x * 1.4, -l * 0.4, z], [x + pick(-0.08, 0.08), -l * 0.75, z - 0.08], [x + pick(-0.12, 0.12), -l, z - pick(0.08, 0.2)]], pick(0.004, 0.007), WIRE, 5) }

  // ---- Claws. Off a grab in a scrapyard, and still the size they were made for that.
  const palm = new Clay(DARK).add(turned(drum([0, 0, 0.03], 0.082, 0.052, 0.012), [0, 0, 0.03], [Math.PI / 2, 0, 0])).add(turned(drum([0, 0, 0.1], 0.062, 0.035, 0.008), [0, 0, 0.1], [Math.PI / 2, 0, 0]), 0.01).add(turned(ring([0, 0, 0.128], 0.07, 0.014), [0, 0, 0.128], [Math.PI / 2, 0, 0]), 0.006).add(slab([0, 0.006, -0.045], [0.115, 0.034, 0.048], 0.014), 0.02).add(turned(ring([0, 0, -0.012], 0.083, 0.0085), [0, 0, -0.012], [Math.PI / 2, 0, 0]), 0.005)
  for (const [x, z, a] of [[-0.1, -0.09, 0.26], [0, -0.12, 0], [0.1, -0.09, -0.26]] as const) palm.add(turned(slab([x - 0.034, 0.005, z + 0.012], [0.0075, 0.034, 0.042], 0.006), [x, 0.005, z], [0, a, 0]), 0.008).add(turned(slab([x + 0.034, 0.005, z + 0.012], [0.0075, 0.034, 0.042], 0.006), [x, 0.005, z], [0, a, 0]), 0.008)
  palm.add(slab([-0.012, -0.034, 0.088], [0.0075, 0.026, 0.036], 0.006), 0.008).add(slab([0.052, -0.034, 0.088], [0.0075, 0.026, 0.036], 0.006), 0.008).cut(egg([0, -0.058, -0.03], [0.07, 0.03, 0.05]), 0.014).work(0.007, cast)
  const palmBits = new Joiner(59); for (const [x, z, a] of [[-0.1, -0.09, 0.26], [0, -0.12, 0], [0.1, -0.09, -0.26]] as const) palmBits.rod('rust', [0.0125, 0.0125, 0.094], [x, 0.005, z], [0, a, Math.PI / 2], 8, STEEL)
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; palmBits.rod('rust', [0.0095, 0.0095, 0.016], [Math.sin(a) * 0.064, Math.cos(a) * 0.064, -0.024], [Math.PI / 2, 0, 0], 6, STEEL) }
  cable(palmBits, [[0.03, 0.07, 0.1], [0.05, 0.09, 0.04], [0.045, 0.06, -0.03], [0.07, 0.035, -0.07]], 0.0105, BLOOD, 7); cable(palmBits, [[-0.04, 0.06, 0.11], [-0.062, 0.085, 0.05], [-0.06, 0.058, -0.02], [-0.03, 0.036, -0.08]], 0.0085, [0.45, 0.055, 0.05], 7)
  // A link, then a hook. Straight along -Z: the fingers curl by bending where they meet.
  const eyeOf = (z: number, w: number, half: number) => turned(drum([0, 0, z], w, half, 0.005), [0, 0, z], [0, 0, Math.PI / 2])
  const finger = new Clay(DARK).add(eyeOf(0, 0.026, 0.02)).add(slab([0, 0.004, -0.075], [0.0165, 0.0225, 0.062], 0.007), 0.007).add(rope([[0, 0.022, -0.02], [0, 0.033, -0.075], [0, 0.022, -0.13]], () => 0.0085), 0.008).add(eyeOf(-0.15, 0.024, 0.0225), 0.006).cut(turned(drum([0, 0.003, -0.075], 0.011, 0.03), [0, 0.003, -0.075], [0, 0, Math.PI / 2]), 0.004).work(0.005, cast)
  const claw = new Clay(DARK).add(eyeOf(0, 0.0215, 0.015)).add(rope([[0, 0.002, 0], [0, 0.012, -0.05], [0, 0.006, -0.11], [0, -0.022, -0.158], [0, -0.062, -0.186]], t => 0.022 - t * 0.0165), 0.008).add(both(slab([0, -0.004, -0.09], [0.006, 0.03, 0.075], 0.003), egg([0, 0.01, -0.095], [0.05, 0.045, 0.095])), 0.007).work(0.004, cast)
  const ground = (x: number, y: number, z: number, n: V): V => { const base = rusted(x, y, z, n), bright = smooth(-0.13, -0.18, z) * 1.5 + 0.5 * smooth(0.75, 1, Math.abs(n[1])); return [base[0] + bright * 0.9, base[1] + bright * 0.88, base[2] + bright * 0.86] }

  const metal = (clay: Clay, fine: number, keep: number, stain = rusted) => ({ skin: 'iron' as const, clay, fine, keep, stain })
  return {
    shell: { cast: [metal(skull, 0.0052, 8000), { skin: 'porcelain', clay: face, fine: 0.0036, keep: 15000, stain: aged }] }, works: { cast: [], hard: works.build() }, jaw: { cast: [metal(jaw, 0.0042, 3600)], hard: loose.build() },
    trunk: { cast: [metal(cage, 0.0078, 21000)], hard: wound.build() }, tail: { cast: [], hard: tail.build() }, upper: { cast: [] }, fore: { cast: [] }, elbow: { cast: [] },
    palm: { cast: [metal(palm, 0.0054, 5200)], hard: palmBits.build() }, finger: { cast: [metal(finger, 0.0042, 900)] }, claw: { cast: [metal(claw, 0.004, 900, ground)] },
  }
}
