import { Joiner } from '../../src/lib/mallLook'
import { dice } from '../../src/lib/cargoTextures'
import { ball, Clay, clamp, drum, egg, noise, ring, rod, rope, rough, slab, smooth, split, turned, type Lump, type V } from './clay'
import type { Model } from '../sculpt-monsters'

/**
 * MOLTEN. A ladle got tipped over a heap of scrap with a foundryman still in it, and it stood up before it had finished
 * setting. Black crust over whatever it swallowed: reinforcing bar, pipe, wire, plate, and a face. Only warm deep down,
 * where it has split. He still has his welding mask on, and one hand of cast iron, which gets hot when he wants it to.
 */
const STEEL: V = [0.8, 0.78, 0.76], BURNT: V = [0.34, 0.27, 0.24], WIRE: V = [0.035, 0.032, 0.03], TOOTH: V = [0.5, 0.42, 0.34]
/** Crust: folds that ran and stopped, blisters, and cracks where it has moved since. `hot` is how split it is. */
const crust = (fold: number, crack: number, hot: (x: number, y: number, z: number) => number) => (x: number, y: number, z: number) => {
  const w = rough(x * 5, y * 5, z * 5, 2), run = Math.sin((y * 46 + w * 7) + Math.sin(x * 9 + z * 7) * 1.6), c = split(x / 0.085, y / 0.105, z / 0.085), h = hot(x, y, z)
  return fold * (0.55 * run * (0.4 + 0.6 * Math.abs(w)) + rough(x * 21, y * 15, z * 21, 3) * 1.1) - crack * h * (1 - smooth(0.03, 0.03 + 0.22 * h, c))
}
/** Hot where a crack goes deep and it is thick enough to have stayed that way */
const glow = (hot: (x: number, y: number, z: number) => number) => (x: number, y: number, z: number) => { const h = hot(x, y, z), c = split(x / 0.085, y / 0.105, z / 0.085); return clamp(h * (0.16 + 1.0 * (1 - smooth(0.02, 0.05 + 0.24 * h, c)))) }
/** Something that dripped, and set before it let go */
const drip = (at: V, long: number, r: number, lean = 0) => rope([at, [at[0] + lean * 0.4, at[1] - long * 0.45, at[2]], [at[0] + lean, at[1] - long * 0.86, at[2] + lean * 0.3], [at[0] + lean * 1.1, at[1] - long, at[2] + lean * 0.3]], t => t > 0.8 ? r * 0.62 : r * (1 - t * 0.72))
const near = (at: V, r: number) => (x: number, y: number, z: number) => 1 - smooth(r * 0.35, r, Math.hypot(x - at[0], y - at[1], z - at[2]))
const most = (...f: ((x: number, y: number, z: number) => number)[]) => (x: number, y: number, z: number) => Math.max(...f.map(g => g(x, y, z)))

export function molten(): Model {
  const r = dice(4711), pick = (a: number, b: number) => a + (b - a) * r()
  // ---- Its head. Too heavy on one side, where most of it ran.
  const headHot = most(near([0.075, 0.0, 0.12], 0.1), near([0, -0.25, 0.08], 0.17), near([-0.1, 0.02, 0.13], 0.075), near([0.1, 0.24, -0.05], 0.15), (x, y, z) => 0.42 * smooth(0.15, 0.5, noise(x * 6 + 3, y * 6, z * 6)))
  const head = new Clay().add(egg([0.01, 0.04, -0.035], [0.185, 0.215, 0.2])).add(egg([-0.09, 0.14, -0.05], [0.14, 0.13, 0.15]), 0.05).add(egg([0.07, 0.22, -0.08], [0.1, 0.075, 0.1]), 0.04)
    // Brow, sagging down over what used to be an eye
    .add(rod([-0.16, 0.035, 0.12], [-0.01, 0.075, 0.165], 0.05, 0.04), 0.03).add(rod([-0.01, 0.075, 0.165], [0.155, 0.082, 0.115], 0.036, 0.045), 0.025)
    // Cheeks, and an upper lip that never closed
    .add(rod([0.15, -0.055, 0.09], [0.085, -0.13, 0.135], 0.045, 0.04), 0.04).add(rod([-0.16, -0.05, 0.09], [-0.09, -0.15, 0.14], 0.055, 0.045), 0.04).add(egg([0, -0.09, 0.12], [0.075, 0.07, 0.075]), 0.04)
    .add(rope([[-0.13, -0.155, 0.06], [-0.075, -0.165, 0.15], [0, -0.15, 0.185], [0.075, -0.165, 0.15], [0.13, -0.155, 0.06]], () => 0.03), 0.03)
    // Down the back, into the neck
    .add(rope([[0, -0.05, -0.12], [0.01, -0.26, -0.13], [-0.02, -0.46, -0.09], [0, -0.58, -0.05]], t => 0.115 - t * 0.02), 0.06).add(rod([0.09, -0.2, -0.1], [0.05, -0.5, -0.03], 0.045, 0.06), 0.05)
    .cut(egg([0.08, 0.005, 0.185], [0.05, 0.043, 0.085]), 0.018).cut(turned(egg([-0.092, -0.01, 0.185], [0.042, 0.017, 0.07]), [-0.092, -0.01, 0.185], [0, 0, 0.42]), 0.012)
    .cut(egg([0.012, -0.075, 0.2], [0.022, 0.03, 0.04]), 0.015).cut(egg([-0.022, -0.082, 0.2], [0.016, 0.024, 0.035]), 0.012).cut(egg([0, -0.27, 0.1], [0.115, 0.105, 0.15]), 0.02)
  // What ran down its face
  for (const [x, y, z, long, w, lean] of [[-0.125, 0.03, 0.155, 0.17, 0.026, -0.01], [-0.085, 0.045, 0.18, 0.1, 0.017, 0.004], [-0.06, 0.03, 0.185, 0.2, 0.014, 0.01], [0.13, 0.06, 0.14, 0.12, 0.02, 0.01], [0.055, -0.16, 0.165, 0.085, 0.013, 0], [0.02, -0.16, 0.185, 0.13, 0.012, 0.004], [-0.035, -0.16, 0.175, 0.06, 0.014, 0], [-0.1, -0.16, 0.11, 0.12, 0.018, 0.005], [0.105, -0.16, 0.1, 0.09, 0.016, 0], [-0.17, 0.0, 0.02, 0.2, 0.03, -0.012], [0.17, 0.0, -0.01, 0.15, 0.026, 0.01], [-0.15, -0.05, -0.09, 0.24, 0.028, 0], [0.13, -0.1, -0.11, 0.22, 0.024, 0]] as const) head.add(drip([x, y, z], long, w, lean), 0.02)
  // Strings of it between its lips. They stretched.
  for (const [x, w] of [[-0.07, 0.007], [-0.03, 0.005], [0.045, 0.006]]) head.add(rope([[x, -0.17, 0.165], [x * 1.05, -0.24, 0.16], [x * 1.1, -0.31, 0.155]], t => w + 0.012 * (t * 2 - 1) ** 4), 0.012)
  head.work(0.03, crust(0.0085, 0.02, headHot))
  head.add(egg([-0.03, 0.1, 0.075], [0.135, 0.085, 0.1]), 0.05).add(rod([0.13, 0.09, 0.09], [0.12, 0.2, 0.0], 0.05, 0.05), 0.05).cut(egg([0.08, 0.002, 0.2], [0.046, 0.04, 0.09]), 0.018)
  const headScrap = new Joiner(21)
  // Bar coming out of the top and back of it, bent where it was cut
  for (const [a, b, c] of [[[0.06, 0.24, -0.09], [0.09, 0.37, -0.12], [0.14, 0.44, -0.11]], [[-0.1, 0.23, -0.06], [-0.13, 0.33, -0.07], [-0.12, 0.38, -0.1]], [[-0.03, 0.2, -0.17], [-0.05, 0.27, -0.3], [-0.02, 0.29, -0.37]], [[0.15, 0.1, -0.11], [0.24, 0.13, -0.19], [0.3, 0.1, -0.22]]] as unknown as V[][]) { headScrap.cord('rust', [a, b, c], 0.0105, STEEL, 7) }
  // Lens ring, still in the socket. The lens is long gone.
  headScrap.ring('rust2', 0.044, 0.0065, [0.08, 0.004, 0.158], [0.04, 0.28, 0], 24, BURNT).ring('rust', 0.034, 0.004, [0.079, 0.004, 0.142], [0.04, 0.28, 0], 20, BURNT)
  for (const [x, z] of [[-0.05, -0.13], [0.05, -0.12], [0.075, -0.06], [-0.075, -0.06], [0, -0.03]]) headScrap.cord('plain', [[x, -0.24, z], [x * 1.5, -0.38, z * 1.1], [x * 0.9 + 0.01, -0.5, z], [x * 1.2, -0.62, z]], pick(0.008, 0.014), WIRE, 6)
  // Upper teeth: whatever was sharp
  const spike = (kit: Joiner, x: number, y: number, z: number, long: number, wide: number, up: number) => { const lean = pick(-0.22, 0.22); kit.rod(r() < 0.7 ? 'rust' : 'rust2', up > 0 ? [0.001, wide, long] : [wide, 0.001, long], [x - lean * long / 2 * up, y + up * long / 2, z], [pick(-0.15, 0.2) * -up, r() * 3, lean], 5, TOOTH) }
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.27 + pick(-0.06, 0.06); spike(headScrap, Math.sin(a) * 0.105, -0.168, 0.045 + Math.cos(a) * 0.125, pick(0.03, 0.065), pick(0.007, 0.012), -1) }

  // ---- The mask. It is what kept the front of his head. Flat across the window, bent back round his ears, and eaten away along
  // the bottom on one side, where the ladle caught it.
  const bend = (y: number) => 0.212 - 0.085 * smooth(-0.02, -0.26, y) - 0.05 * smooth(0.14, 0.26, y), plate: Lump = { at: [0, 0, 0.06], r: 0.32, d: (x, y, z) => {
    const wide = bend(y), k = Math.hypot(x / 0.96, (z + 0.02) / 1.08), front = Math.min(1, Math.abs(x) / 0.1), shell = Math.abs(Math.max(k - wide, (z + 0.02 - wide * 1.01) * (1 - front * 0.35))) - 0.0062
    const top = y - 0.255 + 0.55 * Math.max(0, 0.13 - z), low = -0.215 + 0.45 * Math.max(0, 0.05 - z) + 0.1 * smooth(0.02, 0.13, x) + rough(x * 22, 3, z * 22, 2) * 0.02 * smooth(-0.02, 0.1, x) - y, back = -0.02 - z - 0.12 * smooth(-0.06, 0.05, y) * smooth(0.13, 0.03, y)
    return Math.max(shell, top, low, back)
  } }
  const mask = new Clay([0.62, 0.6, 0.58]).add(plate)
    // The box the glass sits in, a bead of weld round it, and a rib over the top
    .add(slab([0, 0.062, 0.2], [0.098, 0.058, 0.026], 0.009), 0.007).cut(slab([0, 0.062, 0.226], [0.079, 0.037, 0.03], 0.004), 0.003).cut(slab([0, 0.062, 0.19], [0.079, 0.037, 0.03], 0.004), 0.003)
    .add(rope([[-0.1, 0.13, 0.198], [0, 0.138, 0.212], [0.1, 0.13, 0.198]], () => 0.0085), 0.012).add(rope([[0, 0.14, 0.205], [0, 0.2, 0.165], [0, 0.243, 0.125]], () => 0.009), 0.014)
    // Folded over at the edges, and a bar riveted on where it split once before
    .add(rope([[-0.187, 0.1, 0.03], [-0.2, 0, 0.03], [-0.165, -0.13, 0.05], [-0.09, -0.208, 0.1], [-0.02, -0.214, 0.13]], () => 0.0075), 0.008).add(turned(slab([-0.105, -0.06, 0.158], [0.016, 0.075, 0.006], 0.003), [-0.105, -0.06, 0.158], [-0.16, -0.55, 0.14]), 0.004)
  for (const [x, y, z] of [[-0.088, 0.108, 0.226], [0.088, 0.108, 0.226], [-0.088, 0.016, 0.226], [0.088, 0.016, 0.226], [-0.098, -0.012, 0.172], [-0.112, -0.112, 0.146]]) mask.add(ball([x, y, z], 0.0085), 0.003)
  // Hammered flat more than once, with a dent in the brow, and spatter all over it that set where it landed
  const spatter = Array.from({ length: 46 }, (): [number, number, number, number] => { const a = pick(-1.15, 1.15), y = pick(-0.19, 0.2), w = bend(y) * 0.985; return [Math.sin(a) * w, y, Math.cos(a) * w * 1.03 - 0.02, pick(0.004, 0.011)] })
  for (const [x, y, z, w] of spatter) if (Math.abs(x) > 0.1 || Math.abs(y - 0.062) > 0.06) mask.add(egg([x, y, z], [w, w * 1.3, w * 0.8]), 0.006)
  mask.cut(egg([0.11, 0.17, 0.215], [0.06, 0.05, 0.028]), 0.03).work(0.008, (x, y, z) => rough(x * 13, y * 13, z * 13, 3) * 0.0032 + rough(x * 60, y * 60, z * 60, 2) * 0.0009 - 0.0025 * (1 - smooth(0.01, 0.05, split(x / 0.16, y / 0.2, z / 0.16))) * smooth(-0.02, 0.12, x))
  // Bare and bright where it is handled, blue and then black where the heat got to it
  const scorch = (x: number, y: number, z: number): V => { const near = smooth(-0.02, 0.14, x) * smooth(0.12, -0.16, y), soot = clamp(near * 1.15 + 0.35 * smooth(0, 0.6, rough(x * 7, y * 7, z * 7))), blue = smooth(0.2, 0.42, near) * (1 - smooth(0.45, 0.75, near)); return [1.12 - soot * 0.82 - blue * 0.2, 1.1 - soot * 0.84 - blue * 0.08, 1.08 - soot * 0.86 + blue * 0.14] }
  /** What he looks through. There is still something burning on the other side of it. */
  const glass = new Clay().add(slab([0, 0.062, 0.203], [0.082, 0.04, 0.004], 0.002)).work(0.003, (x, y, z) => rough(x * 30, y * 30, z * 30) * 0.0006), eyes = (x: number, y: number) => 0.28 + 0.66 * Math.max(near([0.038, 0.058, 0], 0.044)(x, y, 0), near([-0.04, 0.05, 0], 0.036)(x, y, 0))
  const straps = new Joiner(31)
  for (const s of [-1, 1]) straps.rod('iron', [0.026, 0.026, 0.024], [s * 0.208, 0.072, -0.01], [0, 0, Math.PI / 2], 14, [0.5, 0.49, 0.48]).rod('rust', [0.013, 0.013, 0.036], [s * 0.211, 0.072, -0.01], [0, 0, Math.PI / 2], 6, STEEL).box('rust', [0.008, 0.03, 0.12], [s * 0.2, 0.075, -0.07], [0, s * 0.18, 0], STEEL)
  straps.cord('rust', [[0.196, 0.08, -0.12], [0.13, 0.11, -0.24], [0, 0.12, -0.285], [-0.13, 0.11, -0.24], [-0.196, 0.08, -0.12]], 0.011, BURNT, 6)

  // ---- Its jaw, hung from HINGE
  const jawHot = near([0, 0.0, 0.1], 0.13), jaw = new Clay().add(rope([[-0.135, 0.0, 0.0], [-0.12, -0.05, 0.08], [-0.065, -0.075, 0.15], [0, -0.085, 0.175], [0.065, -0.075, 0.15], [0.12, -0.05, 0.08], [0.135, 0.0, 0.0]], t => 0.03 + 0.016 * Math.sin(t * Math.PI))).add(egg([0, -0.09, 0.1], [0.085, 0.035, 0.09]), 0.03).add(egg([0.02, -0.12, 0.15], [0.05, 0.04, 0.045]), 0.035)
  for (const [x, z, long, w] of [[-0.07, 0.14, 0.13, 0.016], [-0.02, 0.17, 0.2, 0.02], [0.05, 0.16, 0.1, 0.017], [0.09, 0.1, 0.16, 0.015], [-0.11, 0.07, 0.09, 0.016], [0.0, 0.1, 0.11, 0.02]]) jaw.add(drip([x, -0.09, z], long, w, pick(-0.01, 0.01)), 0.02)
  jaw.work(0.028, crust(0.0075, 0.014, jawHot))
  const jawScrap = new Joiner(22); for (let i = 0; i < 10; i++) { const a = (i - 4.5) * 0.27 + pick(-0.06, 0.06); spike(jawScrap, Math.sin(a) * 0.1, -0.055, 0.04 + Math.cos(a) * 0.115, pick(0.03, 0.075), pick(0.007, 0.012), 1) }

  // ---- The rest of it. A hump, a hole where its chest was, and the bars that are holding that open.
  const HOLE: V = [0.05, -0.03, 0.2], bodyHot = most((x, y, z) => 1.25 * near([0.05, -0.04, 0.08], 0.26)(x, y, z), near([-0.2, 0.26, -0.12], 0.16), near([0.42, 0.18, 0.02], 0.13), near([-0.05, -0.42, 0.08], 0.14), (x, y, z) => 0.36 * smooth(0.1, 0.5, noise(x * 4.3, y * 4.3 + 7, z * 4.3)))
  const body = new Clay().add(egg([0, 0.06, -0.02], [0.33, 0.27, 0.215])).add(egg([-0.12, 0.25, -0.13], [0.25, 0.17, 0.19]), 0.09).add(egg([0.17, 0.2, -0.1], [0.19, 0.13, 0.15]), 0.07)
    .add(egg([-0.44, 0.2, -0.02], [0.17, 0.15, 0.15]), 0.07).add(egg([0.44, 0.2, -0.02], [0.145, 0.135, 0.135]), 0.07).add(egg([-0.5, 0.29, -0.05], [0.09, 0.08, 0.1]), 0.05)
    .add(egg([0.02, -0.28, -0.03], [0.2, 0.22, 0.155]), 0.08).add(egg([-0.05, -0.5, -0.06], [0.15, 0.14, 0.13]), 0.07).add(egg([-0.17, -0.2, 0.1], [0.12, 0.15, 0.1]), 0.06)
    .cut(egg(HOLE, [0.135, 0.17, 0.2]), 0.035).add(egg([0.05, -0.05, 0.06], [0.075, 0.09, 0.07]), 0.03)
  // It ran down its own ribs
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 0.17 - i * 0.07, w = 0.3 - i * 0.017; body.add(rope([[s * w * 0.98, y + 0.02, -0.05], [s * w * 0.86, y - 0.025, 0.1], [s * (w * 0.55 + 0.02) + 0.03, y - 0.05, 0.175 + (i < 4 ? 0.02 : 0)]], t => 0.023 - t * 0.008), 0.022) }
  for (let i = 0; i < 34; i++) { const a = r() * Math.PI * 2, k = r(), y = -0.02 - k * 0.5, w = 0.27 - k * 0.1; body.add(drip([Math.sin(a) * w - k * 0.03, y, Math.cos(a) * w * 0.62 - 0.03], pick(0.1, 0.3), pick(0.012, 0.028), pick(-0.02, 0.02)), 0.028) }
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; body.add(drip([s * pick(0.36, 0.55), 0.13, pick(-0.12, 0.09)], pick(0.08, 0.26), pick(0.012, 0.024), s * 0.01), 0.025) }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; body.add(drip([-0.05 + Math.sin(a) * 0.1, -0.55, -0.06 + Math.cos(a) * 0.09], pick(0.12, 0.34), pick(0.014, 0.03), pick(-0.02, 0.02)), 0.03) }
  // Room for the face
  const FACE: V = [-0.19, -0.13, 0.2]
  body.add(egg(FACE, [0.1, 0.12, 0.05]), 0.03).work(0.034, crust(0.011, 0.026, bodyHot))
  /** Somebody's. It is still looking up. */
  const tip: V = [-0.35, -0.3, 0.2], face = new Clay([0.62, 0.55, 0.44]).add(turned(egg(FACE, [0.078, 0.1, 0.06]), FACE, tip)).cut(turned(egg([FACE[0] - 0.031, FACE[1] + 0.022, FACE[2] + 0.06], [0.0175, 0.022, 0.03]), FACE, tip), 0.004, [0.05, 0.04, 0.035]).cut(turned(egg([FACE[0] + 0.031, FACE[1] + 0.022, FACE[2] + 0.06], [0.0175, 0.022, 0.03]), FACE, tip), 0.004, [0.05, 0.04, 0.035]).cut(turned(egg([FACE[0], FACE[1] - 0.042, FACE[2] + 0.05], [0.026, 0.024, 0.035]), FACE, tip), 0.005, [0.06, 0.03, 0.025])
    .work(0.006, (x, y, z) => rough(x * 14, y * 14, z * 14) * 0.004 - 0.004 * (1 - smooth(0.02, 0.07, split(x / 0.07, y / 0.07, z / 0.07))))
  const scrap = new Joiner(23)
  // Bars across the hole, not doing much of a job
  for (const [x, lean, bend] of [[-0.055, 0.03, 0.03], [0.012, -0.02, 0.045], [0.075, 0.015, 0.02], [0.145, -0.035, 0.05]]) scrap.cord('rust', [[x - lean, 0.2, 0.12], [x - lean * 0.5, 0.11, 0.2 + bend * 0.6], [x, -0.03, 0.205 + bend], [x + lean, -0.17, 0.19 + bend * 0.4], [x + lean, -0.26, 0.1]], 0.0095, STEEL, 7)
  scrap.cord('rust', [[-0.13, 0.05, 0.15], [0.0, 0.035, 0.232], [0.12, 0.05, 0.225], [0.22, 0.02, 0.13]], 0.009, STEEL, 7)
  // Pipe and bar standing out of its back
  scrap.cord('rust2', [[-0.12, 0.2, -0.2], [-0.15, 0.42, -0.31], [-0.19, 0.58, -0.3], [-0.29, 0.64, -0.25]], 0.034, STEEL, 12).ring('rust2', 0.036, 0.009, [-0.15, 0.42, -0.312], [1.2, 0, 0.15], 16, STEEL)
  for (const [x, y, z, dx, dy, dz] of [[0.12, 0.25, -0.18, 0.09, 0.26, -0.16], [0.22, 0.2, -0.16, 0.16, 0.18, -0.2], [-0.3, 0.3, -0.18, -0.13, 0.22, -0.08], [0.03, 0.05, -0.2, 0.04, 0.08, -0.26], [-0.2, -0.05, -0.17, -0.1, 0.03, -0.2], [0.17, -0.12, -0.14, 0.12, -0.02, -0.2]]) { scrap.cord('rust', [[x, y, z], [x + dx * 0.5, y + dy * 0.55, z + dz * 0.5], [x + dx + pick(-0.05, 0.05), y + dy, z + dz * 0.8]], 0.0105, STEEL, 7) }
  // A length of channel right through one shoulder
  scrap.box('rust2', [0.42, 0.075, 0.008], [0.42, 0.31, -0.03], [0.5, 0.25, 0.4], STEEL).box('rust2', [0.42, 0.008, 0.04], [0.405, 0.345, -0.03], [0.5, 0.25, 0.4], STEEL)
  for (let i = 0; i < 15; i++) { const s = i % 2 ? 1 : -1, a = pick(0.1, 0.42), z = pick(-0.17, 0.12); scrap.cord('plain', [[s * a * 0.5, pick(0.1, 0.25), z], [s * (a + 0.1), pick(-0.05, 0.1), z + pick(-0.12, 0.12)], [s * (a + pick(-0.05, 0.1)), pick(-0.4, -0.2), z + pick(-0.1, 0.1)], [s * a * 0.4, pick(-0.55, -0.4), z * 0.5]], pick(0.005, 0.0105), r() < 0.3 ? [0.16, 0.045, 0.03] : WIRE, 5) }

  // ---- Plate. Whatever was on the floor when it got up: half a boiler end over one shoulder, and three pieces of ship's side
  // across his front, bolted to nothing.
  const armour = new Clay([0.56, 0.55, 0.54]), curved = (at: V, size: V, turn: V, thick = 0.009): Lump => { const skin = egg(at, size), cut = slab([at[0], at[1] + size[1] * 0.62, at[2]], [size[0] * 1.2, size[1] * 0.62, size[2] * 1.2]); return turned({ at, r: Math.max(...size) + thick, d: (x, y, z) => Math.max(Math.abs(skin.d(x, y, z)) - thick, cut.d(x, y, z)) }, at, turn) }
  armour.add(curved([-0.45, 0.19, -0.02], [0.215, 0.2, 0.205], [0.1, 0, 0.42])).add(curved([-0.475, 0.09, -0.01], [0.195, 0.17, 0.19], [0.08, 0, 0.62]), 0.004).add(curved([0.455, 0.17, -0.02], [0.185, 0.185, 0.185], [0.05, 0.3, -0.5]), 0.004)
  const sheet = (at: V, size: V, turn: V) => { armour.add(turned(slab(at, size, 0.006), at, turn), 0.003); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) armour.add(turned(ball([at[0] + i * (size[0] - 0.02), at[1] + j * (size[1] - 0.02), at[2] + size[2] + 0.004], 0.0115), at, turn), 0.003) }
  sheet([-0.2, 0.13, 0.2], [0.1, 0.075, 0.0085], [-0.32, -0.55, 0.1]); sheet([-0.13, -0.33, 0.165], [0.115, 0.07, 0.0085], [0.22, -0.4, -0.12]); sheet([0.16, -0.29, 0.15], [0.09, 0.085, 0.0085], [0.24, 0.52, 0.16]); sheet([0.235, 0.12, 0.165], [0.07, 0.06, 0.0085], [-0.3, 0.7, -0.14]); sheet([0.0, 0.16, -0.245], [0.16, 0.12, 0.009], [0.25, Math.PI, 0.05]); sheet([0.02, -0.16, -0.225], [0.12, 0.11, 0.009], [-0.12, Math.PI, -0.09])
  armour.work(0.012, (x, y, z) => rough(x * 9, y * 9, z * 9, 3) * 0.006 + rough(x * 48, y * 48, z * 48, 2) * 0.0012 - 0.004 * (1 - smooth(0.01, 0.06, split(x / 0.24, y / 0.2, z / 0.24))))
  const heated = (x: number, y: number, z: number): V => { const s = 0.5 + 0.5 * rough(x * 5, y * 5, z * 5), drop = smooth(0.1, 0.6, rough(x * 19, y * 4, z * 19)); return [0.55 + 0.6 * s - drop * 0.2, 0.55 + 0.56 * s - drop * 0.26, 0.56 + 0.54 * s - drop * 0.32] }

  // ---- What it drags behind
  const tailClay = new Clay().add(rope([[0, 0.05, 0.02], [0.02, -0.14, 0], [-0.03, -0.32, -0.04], [0.01, -0.5, -0.1]], t => 0.085 - t * 0.06)).add(rope([[-0.07, 0, 0.04], [-0.1, -0.18, 0.03], [-0.08, -0.36, 0.0]], t => 0.05 - t * 0.038), 0.04).add(rope([[0.09, 0, 0.0], [0.1, -0.16, -0.05], [0.07, -0.42, -0.07]], t => 0.055 - t * 0.042), 0.04)
  for (let i = 0; i < 12; i++) tailClay.add(drip([pick(-0.1, 0.1), pick(-0.25, 0), pick(-0.07, 0.05)], pick(0.1, 0.3), pick(0.009, 0.02), pick(-0.02, 0.02)), 0.025)
  const tailHot = near([0, -0.05, 0.03], 0.15); tailClay.work(0.026, crust(0.008, 0.012, tailHot))
  const tailScrap = new Joiner(24)
  for (let i = 0; i < 13; i++) { const x = pick(-0.1, 0.1), z = pick(-0.07, 0.06), l = pick(0.45, 0.95); tailScrap.cord(i % 4 ? 'plain' : 'rust', [[x * 0.6, 0.06, z], [x * 1.5, -l * 0.35, z + pick(-0.05, 0.05)], [x * 1.2 + pick(-0.09, 0.09), -l * 0.7, z - 0.08], [x + pick(-0.12, 0.12), -l, z - pick(0.06, 0.24)]], pick(0.005, 0.012), i % 4 ? r() < 0.3 ? [0.16, 0.045, 0.03] : WIRE : STEEL, 5) }

  // ---- Arms. Drawn out to whatever length they need to be, so nothing in them can be round.
  const cold = (x: number, y: number, z: number) => 0.55 * smooth(0.1, 0.5, noise(x * 6 + 11, y * 5, z * 6))
  const upper = new Clay().add(rope([[0, 0.5, 0], [0.015, 0.2, 0.01], [-0.012, -0.15, -0.01], [0, -0.5, 0]], t => 0.088 - t * 0.022)).add(egg([0.03, 0.22, 0.02], [0.075, 0.16, 0.08]), 0.05).add(egg([-0.03, -0.18, -0.02], [0.062, 0.13, 0.066]), 0.05), armHot = most(cold, near([0, 0.42, 0], 0.13))
  for (let i = 0; i < 8; i++) { const a = r() * 6.28; upper.add(rod([Math.sin(a) * 0.075, 0.35 - i * 0.1, Math.cos(a) * 0.075], [Math.sin(a) * 0.09, 0.22 - i * 0.1, Math.cos(a) * 0.09], 0.02, 0.009), 0.02) }
  upper.work(0.028, crust(0.009, 0.015, armHot))
  const upperScrap = new Joiner(25).cord('rust', [[0.07, 0.42, 0.04], [0.105, 0.12, 0.05], [0.075, -0.4, 0.02]], 0.01, STEEL, 6).cord('plain', [[-0.06, 0.45, 0.05], [-0.115, 0.1, 0.03], [-0.07, -0.45, 0.04]], 0.009, WIRE, 5).cord('plain', [[0.0, 0.45, -0.08], [0.04, 0, -0.115], [0, -0.45, -0.06]], 0.011, WIRE, 5).cord('plain', [[-0.05, 0.4, -0.06], [-0.09, -0.1, -0.06], [-0.03, -0.46, -0.05]], 0.006, [0.16, 0.045, 0.03], 5)
  // Forearms that everything ran down to the end of
  const foreHot = most(cold, near([0, -0.42, 0.02], 0.2)), fore = new Clay().add(rope([[0, 0.5, 0], [-0.01, 0.15, 0.01], [0.01, -0.2, 0], [0, -0.5, 0]], t => 0.062 + t * 0.036)).add(egg([0.02, -0.22, 0.015], [0.1, 0.22, 0.098]), 0.05).add(egg([-0.035, 0.08, -0.02], [0.062, 0.13, 0.066]), 0.05)
  for (let i = 0; i < 9; i++) { const a = r() * 6.28; fore.add(rod([Math.sin(a) * 0.085, 0.1 - i * 0.05, Math.cos(a) * 0.085], [Math.sin(a) * 0.11, -0.06 - i * 0.05, Math.cos(a) * 0.11], 0.022, 0.01), 0.022) }
  fore.work(0.03, crust(0.01, 0.02, foreHot))
  const foreScrap = new Joiner(26).cord('rust', [[0.05, 0.46, 0.03], [0.11, 0.1, 0.05], [0.09, -0.34, 0.09], [0.13, -0.42, 0.13]], 0.01, STEEL, 6).cord('rust', [[-0.05, 0.4, -0.04], [-0.12, -0.05, -0.05], [-0.12, -0.3, -0.12]], 0.0095, STEEL, 6).cord('plain', [[0, 0.46, 0.06], [-0.06, 0.1, 0.115], [0.02, -0.3, 0.12], [0, -0.48, 0.06]], 0.01, WIRE, 5).cord('plain', [[0.04, 0.46, -0.05], [0.09, 0, -0.1], [0.0, -0.45, -0.08]], 0.007, [0.16, 0.045, 0.03], 5)
  const elbowHot = near([0, 0, 0], 0.16), elbow = new Clay().add(egg([0, 0, 0], [0.095, 0.09, 0.095])).add(egg([0.04, 0.03, -0.05], [0.06, 0.055, 0.06]), 0.03); for (let i = 0; i < 5; i++) elbow.add(drip([pick(-0.07, 0.07), -0.02, pick(-0.07, 0.07)], pick(0.12, 0.2), pick(0.013, 0.02)), 0.02)
  elbow.work(0.026, crust(0.009, 0.022, elbowHot))

  // ---- Hands: a ladleful each, with something sharp left sticking out of every finger
  const palmHot = most(near([0, -0.045, -0.01], 0.11), near([0, 0, 0.12], 0.08), (x, y, z) => 0.85 * near([0, 0.045, 0.02], 0.13)(x, y, z)), palm = new Clay().add(slab([0, 0.0, 0.01], [0.115, 0.043, 0.1], 0.04)).add(egg([0, 0.02, 0.08], [0.085, 0.06, 0.09]), 0.04)
  for (const [x, z] of [[-0.1, -0.075], [-0.036, -0.105], [0.036, -0.105], [0.1, -0.075]]) palm.add(egg([x, 0.008, z + 0.008], [0.036, 0.038, 0.04]), 0.025)
  palm.add(egg([0.095, -0.012, 0.03], [0.045, 0.04, 0.05]), 0.03).cut(egg([0, -0.075, -0.01], [0.075, 0.045, 0.07]), 0.03); for (let i = 0; i < 10; i++) palm.add(drip([pick(-0.11, 0.11), -0.015, pick(-0.05, 0.12)], pick(0.05, 0.14), pick(0.008, 0.016)), 0.018)
  palm.work(0.022, crust(0.007, 0.015, palmHot))
  const palmScrap = new Joiner(27).cord('rust', [[-0.09, 0.03, 0.11], [-0.07, 0.066, 0.03], [-0.1, 0.05, -0.05]], 0.008, STEEL, 6).cord('rust', [[0.03, 0.05, 0.14], [0.045, 0.075, 0.03], [0.037, 0.05, -0.08]], 0.008, STEEL, 6).cord('plain', [[-0.02, 0.05, 0.14], [-0.03, 0.08, 0.04], [-0.036, 0.045, -0.09]], 0.007, WIRE, 5)
  const finger = new Clay().add(rope([[0, 0, 0.01], [0.002, 0.004, -0.07], [0, 0, -0.15]], t => 0.031 - Math.sin(t * Math.PI) * 0.007)).add(egg([0, 0.004, -0.15], [0.029, 0.029, 0.03]), 0.015).add(drip([0.004, -0.015, -0.05], 0.055, 0.009), 0.012).add(drip([-0.008, -0.012, -0.11], 0.04, 0.008), 0.012).work(0.015, crust(0.0055, 0.009, near([0, 0, -0.15], 0.075)))
  const claw = new Clay().add(rope([[0, 0, 0.005], [0, 0.004, -0.06], [0, -0.006, -0.12], [0, -0.028, -0.17]], t => 0.027 - t * 0.017)).add(drip([0.003, -0.012, -0.05], 0.05, 0.0085), 0.012).work(0.013, crust(0.005, 0.006, () => 0.2))
  const point = new Joiner(28).cord('rust', [[0, 0, -0.1], [0, -0.012, -0.16], [0, -0.04, -0.205]], 0.0085, STEEL, 6).rod('rust', [0.0085, 0.0006, 0.055], [0, -0.0575, -0.224], [0.83, 0, 0], 6, STEEL)

  // ---- The iron one. Cast in one go for something else, bored out, and shut on his wrist while he was still soft.
  const IRON: V = [0.6, 0.59, 0.58], cast = (x: number, y: number, z: number) => rough(x * 34, y * 34, z * 34, 3) * 0.0022 + rough(x * 110, y * 110, z * 110, 2) * 0.0006
  const ironPalm = new Clay(IRON).add(slab([0, 0.004, 0.012], [0.118, 0.04, 0.1], 0.018)).add(turned(drum([0, 0.0, 0.135], 0.077, 0.045, 0.006), [0, 0, 0.135], [Math.PI / 2, 0, 0]), 0.012).add(slab([0, 0.046, 0.0], [0.09, 0.011, 0.072], 0.005), 0.005)
    .add(turned(ring([0, 0, 0.102], 0.078, 0.0085), [0, 0, 0.102], [Math.PI / 2, 0, 0]), 0.004).add(turned(ring([0, 0, 0.17], 0.078, 0.0105), [0, 0, 0.17], [Math.PI / 2, 0, 0]), 0.004).cut(egg([0, -0.066, -0.01], [0.074, 0.032, 0.07]), 0.016).cut(slab([0, 0.056, 0.0], [0.062, 0.008, 0.007], 0.002), 0.002).cut(slab([0, 0.056, 0.03], [0.062, 0.008, 0.007], 0.002), 0.002).cut(slab([0, 0.056, -0.03], [0.062, 0.008, 0.007], 0.002), 0.002)
  for (const [x, z] of [[-0.1, -0.075], [-0.036, -0.105], [0.036, -0.105], [0.1, -0.075]]) ironPalm.add(turned(drum([x, 0.004, z + 0.004], 0.031, 0.027, 0.004), [x, 0.004, z + 0.004], [0, 0, Math.PI / 2]), 0.008)
  for (const [x, z] of [[-0.075, 0.056], [0.075, 0.056], [-0.075, -0.056], [0.075, -0.056]]) ironPalm.add(ball([x, 0.058, z], 0.0105), 0.002)
  ironPalm.add(egg([0.1, -0.01, 0.03], [0.042, 0.036, 0.045]), 0.02).work(0.006, cast)
  const knuckle = (z: number, r: number) => turned(drum([0, 0, z], r, 0.03, 0.004), [0, 0, z], [0, 0, Math.PI / 2])
  const ironFinger = new Clay(IRON).add(knuckle(0, 0.03)).add(slab([0, 0.003, -0.072], [0.0255, 0.024, 0.052], 0.008), 0.006).add(slab([0, 0.024, -0.072], [0.017, 0.008, 0.036], 0.004), 0.004).add(knuckle(-0.15, 0.027), 0.005).cut(slab([0, -0.03, -0.075], [0.012, 0.012, 0.03], 0.004), 0.004).work(0.005, cast)
  const ironClaw = new Clay(IRON).add(slab([0, 0.002, -0.045], [0.0235, 0.0215, 0.045], 0.008)).add(rope([[0, 0.002, -0.07], [0, -0.006, -0.125], [0, -0.028, -0.172]], t => 0.023 - t * 0.0115), 0.012).add(slab([0, 0.021, -0.04], [0.015, 0.007, 0.028], 0.003), 0.003).work(0.005, cast)
  const ironWear = (x: number, y: number, z: number, n: V): V => { const s = 0.62 + 0.5 * rough(x * 16, y * 16, z * 16) + 0.3 * smooth(0.2, 0.9, Math.abs(n[1])); return [s * 1.02, s * 0.98, s * 0.95] }
  const tendons = new Joiner(32); for (const [x, z] of [[-0.05, 0], [0.05, 0]]) tendons.rod('rust', [0.008, 0.008, 0.07], [x, 0.062, 0.115 + z], [Math.PI / 2 - 0.12, 0, 0], 8, STEEL)

  const slag = (clay: Clay, fine: number, keep: number, hot: (x: number, y: number, z: number) => number) => ({ skin: 'slag' as const, clay, fine, keep, heat: glow(hot) })
  return {
    shell: { cast: [slag(head, 0.0062, 11000, headHot), { skin: 'iron', clay: mask, fine: 0.0042, keep: 9000, stain: scorch }, { skin: 'slag', clay: glass, fine: 0.005, keep: 300, heat: eyes }], hard: [...headScrap.build(), ...straps.build()] }, works: { cast: [] }, jaw: { cast: [slag(jaw, 0.0058, 4200, jawHot)], hard: jawScrap.build() },
    trunk: { cast: [slag(body, 0.0098, 21000, bodyHot), { skin: 'enamel', clay: face, fine: 0.005, keep: 1500 }, { skin: 'iron', clay: armour, fine: 0.0085, keep: 9000, stain: heated }], hard: scrap.build() }, tail: { cast: [slag(tailClay, 0.0095, 3600, tailHot)], hard: tailScrap.build() },
    upper: { cast: [slag(upper, 0.011, 2600, armHot)], hard: upperScrap.build() }, fore: { cast: [slag(fore, 0.011, 3000, foreHot)], hard: foreScrap.build() }, elbow: { cast: [slag(elbow, 0.0095, 1200, elbowHot)] },
    palm: { cast: [slag(palm, 0.0072, 3400, palmHot)], hard: palmScrap.build() }, finger: { cast: [slag(finger, 0.0055, 700, near([0, 0, -0.15], 0.075))] }, claw: { cast: [slag(claw, 0.005, 500, () => 0.08)], hard: point.build() },
    ironPalm: { cast: [{ skin: 'iron', clay: ironPalm, fine: 0.0052, keep: 4200, stain: ironWear }], hard: tendons.build() }, ironFinger: { cast: [{ skin: 'iron', clay: ironFinger, fine: 0.0044, keep: 900, stain: ironWear }] }, ironClaw: { cast: [{ skin: 'iron', clay: ironClaw, fine: 0.0044, keep: 700, stain: ironWear }] },
  }
}

