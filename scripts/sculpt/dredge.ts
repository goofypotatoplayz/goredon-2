import { BufferAttribute, BufferGeometry, TorusGeometry } from 'three'
import { Joiner } from '../../src/lib/mallLook'
import { dice } from '../../src/lib/cargoTextures'
import { ball, both, Clay, clamp, drum, egg, husk, noise, ring, rod, rope, rough, slab, smooth, split, turned, type Lump, type V } from './clay'
import type { Model } from '../sculpt-monsters'

/**
 * DREDGE. He went down on the end of a chain in 1912 and it was never wound back in, so he did it himself. The suit is full of
 * water. What is in the helmet has been in there the whole time. The winch is where his heart was.
 */
const IRON: V = [0.72, 0.7, 0.68], DARK: V = [0.4, 0.36, 0.33], OLD: V = [0.85, 0.8, 0.7], TOOTH: V = [0.86, 0.76, 0.52]
const quarter = Math.PI / 2
/** Something round that faces the front instead of up */
const facing = (lump: Lump, at: V): Lump => turned(lump, at, [quarter, 0, 0])
/** A thing that lives on things. A little volcano. */
const barnacle = (at: V, out: V, size: number): { grow: Lump; mouth: Lump } => { const l = Math.hypot(...out) || 1, n = out.map(v => v / l) as unknown as V, tip: V = [at[0] + n[0] * size * 0.42, at[1] + n[1] * size * 0.42, at[2] + n[2] * size * 0.42]; return { grow: rod([at[0] - n[0] * size * 0.2, at[1] - n[1] * size * 0.2, at[2] - n[2] * size * 0.2], tip, size * 0.6, size * 0.36), mouth: ball([tip[0] + n[0] * size * 0.32, tip[1] + n[1] * size * 0.32, tip[2] + n[2] * size * 0.32], size * 0.3) } }

export function dredge(): Model {
  const r = dice(1912), pick = (a: number, b: number) => a + (b - a) * r()
  /** A ribbon of kelp, hanging */
  const kelp = (kit: Joiner, from: V, long: number, wide: number, out: V = [0, 0, 1]) => {
    const steps = 9, pos: number[] = [], uv: number[] = [], index: number[] = [], w0 = pick(0, 6), bow = pick(-0.06, 0.06), a = Math.atan2(out[0], out[2]) + pick(-0.5, 0.5)
    for (let i = 0; i <= steps; i++) { const t = i / steps, w = wide * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.5 + 0.15) * Math.PI * 0.62)) * (1 - t ** 5), turn = a + Math.sin(t * 5 + w0) * 0.7, sway = Math.sin(t * 6 + w0) * 0.022, x = from[0] + bow * t * t + sway + out[0] * 0.02 * Math.sin(t * 3), y = from[1] - long * t, z = from[2] + Math.cos(t * 5 + w0) * 0.018 + out[2] * 0.02; for (const s of [-1, 0, 1]) { const curl = s === 0 ? 0.012 : 0, frill = s * w * (0.5 + 0.1 * Math.sin(t * 31 + w0 + s)); pos.push(x + Math.cos(turn) * frill + Math.sin(turn) * curl, y, z - Math.sin(turn) * frill + Math.cos(turn) * curl); uv.push((s + 1) / 2 * wide / 0.35 + w0, t * long / 0.35) } if (i < steps) for (const k of [0, 1]) { const q = i * 3 + k; index.push(q, q + 3, q + 1, q + 1, q + 3, q + 4) } }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals()
    kit.shape('weed', shape, [0, 0, 0], undefined, pick(0.6, 1))
  }
  /** Chain, laid along a line. Every other link is on its side. */
  const chain = (kit: Joiner, points: readonly V[], size = 1, tint: V = IRON, press?: (p: V) => V) => {
    const pitch = 0.064 * size, line: V[] = [], at = (t: number): V => { const k = Math.min(points.length - 2, Math.floor(t)), f = t - k, p = [Math.max(0, k - 1), k, k + 1, Math.min(points.length - 1, k + 2)].map(i => points[i]); return [0, 1, 2].map(c => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * f + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * f * f + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * f ** 3)) as unknown as V }
    let was: V | null = null
    for (let t = 0; t <= points.length - 1; t += 0.004) { let p = at(Math.min(t, points.length - 1.0001)); if (press) p = press(p); if (!was || Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]) >= pitch) { line.push(p); was = p } }
    for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], yaw = Math.atan2(d[0], d[2]), pitchBy = -Math.atan2(d[1], Math.hypot(d[0], d[2])), link = new TorusGeometry(0.027 * size, 0.0092 * size, 5, 9), uv = link.getAttribute('uv'); link.scale(1.55, 1, 1); for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.25 + i * 0.13, uv.getY(k) * 0.08); link.rotateX(i % 2 ? 0.25 : quarter + 0.2); link.rotateY(-quarter); link.rotateX(pitchBy); link.rotateY(yaw); const s = pick(0.8, 1.1); kit.shape('rust', link, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], undefined, [tint[0] * s, tint[1] * s, tint[2] * s]) }
  }
  const bolt = (kit: Joiner, skin: 'brass' | 'rust', at: V, turn: V, size = 0.013) => kit.rod(skin, [size * 0.85, size, size * 1.2], at, turn, 6, skin === 'brass' ? 0.9 : IRON)

  // ---- The helmet: a copper ball beaten on a stake by hand, with windows bolted into it
  const MID: V = [0, 0.03, -0.005], R = 0.225, PORT: V = [0, 0.012, 0.215]
  const shellOf = husk(egg(MID, [R, R * 1.04, R]), 0.0085), helmet = new Clay().add(shellOf)
  helmet.add(drum([0, -0.2, -0.01], 0.2, 0.017, 0.007), 0.02).add(ring([0, -0.172, -0.01], 0.172, 0.014), 0.014).cut(drum([0, -0.2, -0.01], 0.155, 0.06), 0.006)
    // Front window, with nothing left in it
    .add(facing(drum(PORT, 0.123, 0.021, 0.006), PORT), 0.012).add(facing(ring([0, PORT[1], PORT[2] + 0.021], 0.107, 0.0135), [0, PORT[1], PORT[2] + 0.021]), 0.006).cut(facing(drum([0, PORT[1], 0.17], 0.093, 0.13), [0, PORT[1], 0.17]), 0.004)
  for (const s of [-1, 1]) { const at: V = [s * 0.212, 0.03, 0.045], turn: V = [0, 0, s * quarter + s * 0.0], sit = (l: Lump) => turned(turned(l, at, turn), at, [0, -s * 0.28, 0]); helmet.add(sit(drum(at, 0.078, 0.02, 0.006)), 0.012).add(sit(ring([at[0], at[1], at[2]], 0.066, 0.018)), 0.006).cut(sit(drum([at[0], at[1] + 0.02, at[2]], 0.05, 0.024)), 0.003) }
  // The window over his forehead, and two elbows at the back where his air came in
  const TOP: V = [0, 0.215, 0.105]; helmet.add(turned(drum(TOP, 0.07, 0.02, 0.006), TOP, [0.62, 0, 0]), 0.014).add(turned(ring(TOP, 0.058, 0.017), TOP, [0.62, 0, 0]), 0.006).cut(turned(drum([TOP[0], TOP[1] + 0.022, TOP[2]], 0.043, 0.024), TOP, [0.62, 0, 0]), 0.003)
  for (const s of [-1, 1]) helmet.add(rope([[s * 0.085, 0.1, -0.2], [s * 0.095, 0.1, -0.26], [s * 0.1, 0.05, -0.285], [s * 0.1, 0.02, -0.285]], () => 0.027), 0.014).add(drum([s * 0.1, 0.035, -0.285], 0.034, 0.012), 0.004)
  helmet.add(ring([0, 0.262, -0.03], 0.034, 0.0095), 0.008)
  const dents: [V, number][] = [[[0.15, 0.2, 0.13], 0.09], [[-0.2, 0.16, 0.06], 0.075], [[-0.13, -0.1, 0.18], 0.07], [[0.19, 0.0, -0.15], 0.1], [[-0.05, 0.25, -0.1], 0.08], [[0.07, 0.24, 0.0], 0.05]]
  const grown: ReturnType<typeof barnacle>[] = []
  // They like the side that was in the mud
  for (let i = 0; i < 120; i++) { const a = -2.2 + r() * 1.9 + (r() < 0.25 ? 2.6 : 0), h = pick(-0.95, 0.45) - (i % 3 ? 0.25 : 0), k = Math.sqrt(Math.max(0.05, 1 - clamp(h, -0.9, 0.9) ** 2)), n: V = [Math.sin(a) * k, h, Math.cos(a) * k], at: V = [MID[0] + n[0] * R * 1.035, Math.max(-0.19, MID[1] + n[1] * R * 1.06), MID[2] + n[2] * R * 1.035]; if (at[2] > 0.16 && Math.hypot(at[0], at[1] - PORT[1]) < 0.105) continue; grown.push(barnacle(at, n, pick(0.007, 0.022))) }
  for (let i = 0; i < 16; i++) { const a = -2.6 + i * 0.13 + pick(-0.05, 0.05), n: V = [Math.sin(a), Math.cos(a), 0.7]; grown.push(barnacle([Math.sin(a) * 0.12, PORT[1] + Math.cos(a) * 0.12, PORT[2] + 0.02], n, pick(0.008, 0.017))) }
  helmet.work(0.03, (x, y, z) => { let v = rough(x * 9, y * 9, z * 9, 2) * 0.005 + rough(x * 60, y * 60, z * 60, 2) * 0.0011; for (const [at, w] of dents) { const d = Math.hypot(x - at[0], y - at[1], z - at[2]); if (d < w) v -= 0.02 * (1 - (d / w) ** 2) ** 2 } return v })
  const crusted = new Clay([0.42, 0.42, 0.37]); for (const { grow } of grown) crusted.add(grow, 0.004); for (const { mouth } of grown) crusted.cut(mouth, 0.0025, [0.05, 0.045, 0.035]); crusted.work(0.004, (x, y, z) => rough(x * 90, y * 90, z * 90, 2) * 0.0018)
  const fittings = new Joiner(31)
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.13; if (i === 4) continue; bolt(fittings, 'brass', [Math.sin(a) * 0.187, -0.178, -0.01 + Math.cos(a) * 0.187], [0, 0, 0], 0.014) }
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + 0.31; if (i === 7) continue; bolt(fittings, 'brass', [Math.sin(a) * 0.107, PORT[1] + Math.cos(a) * 0.107, PORT[2] + 0.034], [quarter, 0, 0], 0.0105) }
  // Bars over the side windows, one of them kicked in
  for (const s of [-1, 1]) for (const k of [-0.024, 0, 0.024]) { if (s > 0 && k === 0) { fittings.cord('brass', [[0.234, 0.076, 0.052], [0.25, 0.05, 0.05], [0.226, 0.034, 0.05]], 0.0048, 0.8, 6); continue } fittings.between('brass', [s * 0.232, 0.03 - 0.055, 0.05 + k], [s * 0.232, 0.03 + 0.055, 0.05 + k], 0.0048, 6, 0.0048, 0.8) }
  for (const k of [-0.02, 0.02]) fittings.between('brass', [k, 0.262, 0.088], [k, 0.198, 0.143], 0.0045, 6, 0.0045, 0.8)
  // What is left of the glass, still in the putty
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + pick(-0.12, 0.12), long = i % 4 === 1 ? pick(0.045, 0.062) : pick(0.012, 0.032), w = pick(0.09, 0.2), P = (d: number, b: number, z: number): V => [Math.sin(b) * d, PORT[1] + Math.cos(b) * d, z], z = PORT[2] - 0.002, p = [P(0.094, a - w, z), P(0.094, a + w, z), P(0.094 - long, a + pick(-0.1, 0.1), z + pick(-0.004, 0.004))], shard = new BufferGeometry(); shard.setAttribute('position', new BufferAttribute(Float32Array.from([...p[0], ...p[2], ...p[1], ...p[0], ...p[1], ...p[2]]), 3)); shard.setAttribute('uv', new BufferAttribute(new Float32Array(12).fill(0.3), 2)); shard.computeVertexNormals(); fittings.shape('plain', shard, [0, 0, 0], undefined, [0.17, 0.21, 0.19]) }
  for (const s of [-1, 1]) fittings.cord('plain', [[s * 0.1, 0.03, -0.285], [s * 0.11, -0.1, -0.3], [s * 0.16, -0.28, -0.3], [s * 0.17, -0.45, -0.22]], 0.02, [0.05, 0.047, 0.04], 9)
  for (const [x, y, z, l, w] of [[0.12, 0.23, 0.02, 0.36, 0.05], [0.17, 0.17, -0.03, 0.42, 0.055], [-0.09, 0.24, -0.1, 0.5, 0.06], [-0.2, 0.08, -0.07, 0.34, 0.045], [0.02, 0.27, -0.05, 0.3, 0.05]] as const) kelp(fittings, [x * 1.08, y, z], l, w, [x, 0, z])

  // ---- Him. There is only the bone.
  const S = 1.12, skull = new Clay().add(egg([0, 0.055 * S, -0.02], [0.079 * S, 0.083 * S, 0.1 * S])).add(egg([0, 0.02, 0.035], [0.062 * S, 0.06 * S, 0.055 * S]), 0.025)
    .add(rod([-0.05, 0.043, 0.075], [0.05, 0.043, 0.075], 0.0125, 0.0125), 0.014).add(rod([0, -0.002, 0.082], [0, 0.03, 0.082], 0.008, 0.008), 0.01)
  for (const s of [-1, 1]) skull.add(rope([[s * 0.03, -0.022, 0.082], [s * 0.056, -0.012, 0.062], [s * 0.075, -0.002, 0.03], [s * 0.081, 0.004, -0.01]], t => 0.0135 - t * 0.006), 0.012).add(rod([s * 0.058, 0.044, 0.065], [s * 0.06, -0.008, 0.06], 0.0085, 0.009), 0.008)
  skull.add(egg([0, -0.045, 0.063], [0.037, 0.026, 0.034]), 0.02).add(egg([0, -0.02, 0.0], [0.05, 0.04, 0.05]), 0.02)
  for (const s of [-1, 1]) skull.cut(egg([s * 0.033, 0.017, 0.092], [0.023, 0.0205, 0.045]), 0.006, [0.16, 0.13, 0.09]).cut(egg([s * 0.078, 0.02, 0.028], [0.017, 0.035, 0.04]), 0.012)
  skull.cut(egg([-0.0065, -0.017, 0.1], [0.0085, 0.0165, 0.03]), 0.004, [0.12, 0.09, 0.06]).cut(egg([0.0065, -0.017, 0.1], [0.0085, 0.0165, 0.03]), 0.004, [0.12, 0.09, 0.06])
    .work(0.006, (x, y, z) => rough(x * 32, y * 32, z * 32) * 0.0022 - 0.0028 * (1 - smooth(0.015, 0.05, split(x / 0.065, y / 0.065, z / 0.065))) * smooth(0.05, 0.4, noise(x * 11 + 4, y * 11, z * 11)))
  const teeth = new Joiner(32), lower = new Joiner(33)
  for (let i = 0; i < 12; i++) { if (i === 3 || i === 9) continue; const a = (i - 5.5) * 0.235; teeth.shape('bone', toothed(0.0066, pick(0.015, 0.021), -1), [Math.sin(a) * 0.0345, -0.0655, 0.0625 + Math.cos(a) * 0.0285], [pick(-0.1, 0.1), a, pick(-0.12, 0.12)], TOOTH) }
  const jaw = new Clay().add(rope([[-0.062, 0.028, -0.006], [-0.057, -0.03, 0.012], [-0.036, -0.041, 0.066], [0, -0.044, 0.09], [0.036, -0.041, 0.066], [0.057, -0.03, 0.012], [0.062, 0.028, -0.006]], () => 0.0118)).add(egg([0, -0.045, 0.092], [0.021, 0.0145, 0.014]), 0.012).work(0.004, (x, y, z) => rough(x * 34, y * 34, z * 34) * 0.002)
  for (let i = 0; i < 12; i++) { if (i === 5 || i === 10) continue; const a = (i - 5.5) * 0.225; lower.shape('bone', toothed(0.006, pick(0.013, 0.019), 1), [Math.sin(a) * 0.034, -0.0265, 0.0595 + Math.cos(a) * 0.028], [pick(-0.1, 0.1), a, pick(-0.12, 0.12)], TOOTH) }
  // Neck bones, and the dark behind him
  const spine = new Joiner(34); for (let i = 0; i < 5; i++) spine.rod('bone', [0.021, 0.024, 0.02], [0, -0.055 - i * 0.027, -0.03 - i * 0.003], [0.08, i * 0.3, 0.03 * (i % 2 ? 1 : -1)], 9, 0.75)
  kelp(spine, [0.035, 0.115, 0.045], 0.15, 0.022); kelp(spine, [-0.055, 0.1, 0.05], 0.2, 0.026)

  // ---- The suit: canvas and rubber over a cage, with the front of it gone
  const OPEN: V = [0, -0.05, 0.22], folds = (x: number, y: number, z: number) => { const w = rough(x * 4, y * 4, z * 4, 2), sag = Math.sin(y * 30 + w * 9 + Math.cos(Math.atan2(x, z) * 2) * 2.4), edge = Math.hypot((x - OPEN[0]) / 0.19, (y - OPEN[1]) / 0.215); return 0.0125 * (1 - Math.abs(sag)) * (0.4 + 0.6 * smooth(-0.2, 0.4, w)) + rough(x * 13, y * 13, z * 13) * 0.007 + 0.01 * smooth(1.32, 1.05, edge) * smooth(0, 0.15, z) }
  const suit = new Clay().add(egg([0, 0.04, -0.03], [0.35, 0.29, 0.245])).add(egg([-0.4, 0.17, -0.03], [0.2, 0.165, 0.17]), 0.07).add(egg([0.4, 0.17, -0.03], [0.2, 0.165, 0.17]), 0.07).add(egg([0, 0.1, -0.18], [0.27, 0.22, 0.14]), 0.07)
    .add(egg([0, -0.24, -0.03], [0.3, 0.22, 0.215]), 0.08).add(egg([0, -0.42, -0.05], [0.255, 0.16, 0.19]), 0.07).add(egg([-0.12, -0.56, -0.05], [0.13, 0.13, 0.125]), 0.05).add(egg([0.12, -0.56, -0.05], [0.13, 0.13, 0.125]), 0.05)
    .cut(egg(OPEN, [0.172, 0.2, 0.235]), 0.022, [0.42, 0.38, 0.33]).cut(egg([0.24, -0.33, 0.17], [0.05, 0.075, 0.05]), 0.012, [0.3, 0.26, 0.22]).work(0.045, folds)
  /** Pushes something in the air back until it is lying on him */
  const onto = (p: V): V => { let [x, y, z] = p; for (let i = 0; i < 7; i++) { const d = suit.d(x, y, z) - 0.012, n = suit.out(x, y, z, 0.012); x -= n[0] * d * 0.9; y -= n[1] * d * 0.9; z -= n[2] * d * 0.9 } return [x, y, z] }
  // The brass he was bolted into, across his shoulders
  const yoke = new Clay().add(both(husk(egg([0, 0.1, -0.03], [0.315, 0.275, 0.27]), 0.0095), slab([0, 0.32, -0.02], [0.5, 0.14, 0.5], 0.03))).add(drum([0, 0.37, -0.02], 0.186, 0.02, 0.006), 0.018).cut(drum([0, 0.4, -0.02], 0.15, 0.2), 0.004).cut(egg([0.2, 0.2, 0.28], [0.1, 0.09, 0.12]), 0.004)
    .work(0.02, (x, y, z) => rough(x * 8, y * 8, z * 8, 2) * 0.007 - 0.016 * smooth(0.09, 0.0, Math.hypot(x + 0.17, y - 0.27, z - 0.16)))
  const cage = new Joiner(35)
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + 0.1, x = Math.sin(a) * 0.268, z = -0.03 + Math.cos(a) * 0.235; if (i === 1) continue; bolt(cage, 'brass', [x, 0.245, z], [Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8], 0.0145) }
  // Ribs. Somebody riveted them on from the outside. They hold the winch in.
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 0.125 - i * 0.067, w = 0.205 + Math.sin((i + 1) / 7 * Math.PI) * 0.03, sag = pick(-0.012, 0.012), broken = i > 0 && i < 5; cage.strap('rust', [[s * w * 1.06, y + 0.04, 0.06], [s * w * 0.95, y + 0.012, 0.165], [s * w * 0.62, y - 0.016 + sag, 0.238], broken ? [s * (0.115 + 0.012 * ((i * 7) % 3)), y - 0.022, 0.262 + 0.02 * ((i * 5) % 3)] : [s * 0.022, y - 0.026 + sag, 0.25]], 0.03, 0.0085, [0, 1, 0], IRON, 12); bolt(cage, 'rust', [s * w * 0.99, y + 0.022, 0.148], [0, 0, s * 1.2], 0.011) }
  cage.strap('rust2', [[0.0, 0.18, 0.215], [0.002, 0.12, 0.248], [0.008, 0.075, 0.285]], 0.045, 0.009, [1, 0, 0], IRON, 8).strap('rust2', [[0.0, -0.3, 0.19], [-0.004, -0.24, 0.232], [-0.012, -0.205, 0.262]], 0.045, 0.009, [1, 0, 0], IRON, 8); bolt(cage, 'rust', [0, 0.115, 0.258], [quarter, 0, 0], 0.0105); bolt(cage, 'rust', [0, -0.25, 0.238], [quarter, 0, 0], 0.0105)
  // What the winch turns in
  for (const s of [-1, 1]) cage.box('rust2', [0.016, 0.2, 0.09], [s * 0.128, -0.035, 0.14], [0, 0, s * 0.04], DARK).rod('rust', [0.026, 0.026, 0.03], [s * 0.14, -0.035, 0.175], [0, 0, quarter], 12, IRON)
  for (let i = 0; i < 9; i++) { const a = i * 0.7; cage.cord('plain', [[Math.sin(a) * 0.14, 0.12, 0.02], [Math.sin(a) * 0.08 + 0.02, -0.05, 0.01], [Math.sin(a) * 0.12, -0.23, 0.04]], pick(0.007, 0.013), i % 3 ? [0.05, 0.042, 0.035] : [0.14, 0.05, 0.035], 6) }
  // Anchor chain, twice round him and over one shoulder
  chain(cage, [[-0.42, 0.33, 0.12], [-0.29, 0.2, 0.24], [-0.24, 0.02, 0.27], [-0.22, -0.18, 0.26], [-0.08, -0.31, 0.27], [0.12, -0.36, 0.25], [0.3, -0.33, 0.1], [0.33, -0.25, -0.14], [0.14, -0.12, -0.32], [-0.14, 0.04, -0.36], [-0.34, 0.24, -0.26], [-0.45, 0.35, -0.06], [-0.42, 0.33, 0.12]], 1.3, IRON, onto)
  chain(cage, [[0.3, -0.42, 0.14], [0.05, -0.47, 0.22], [-0.2, -0.44, 0.17], [-0.32, -0.36, -0.02], [-0.2, -0.34, -0.24], [0.08, -0.38, -0.27], [0.3, -0.42, -0.1], [0.3, -0.42, 0.14]], 1.15, DARK, onto)
  chain(cage, [[0.38, 0.32, -0.12], [0.45, 0.33, 0.04], [0.36, 0.22, 0.2], [0.3, 0.03, 0.22], [0.28, -0.18, 0.22]], 1.15, IRON, onto)
  // A lead weight, on what is left of its strap
  cage.box('rust2', [0.13, 0.15, 0.05], [-0.13, -0.37, 0.2], [0.18, -0.35, 0.09], DARK).box('canvas', [0.028, 0.34, 0.012], [-0.16, -0.24, 0.21], [0.05, -0.45, 0.2], 0.6)
  for (let i = 0; i < 24; i++) { const a = r() * 6.283, y = pick(0.05, 0.32), p = onto([Math.sin(a) * 0.45, y, Math.cos(a) * 0.35]); if (p[2] > 0.08 && Math.abs(p[0]) < 0.24) continue; kelp(cage, p, pick(0.25, 0.62), pick(0.03, 0.06), [Math.sin(a), 0, Math.cos(a)]) }
  const lives = new Clay([0.42, 0.42, 0.37]), mouths: Lump[] = []; for (let i = 0; i < 70; i++) { const c = [[-0.42, 0.3, 0.0], [0.33, -0.2, 0.1], [-0.1, 0.1, -0.33], [0.42, 0.28, -0.05]][i % 4], p = onto([c[0] + pick(-0.13, 0.13), c[1] + pick(-0.13, 0.13), c[2] + pick(-0.13, 0.13)]), n = suit.out(...(p as unknown as [number, number, number]), 0.01), b = barnacle([p[0] - n[0] * 0.012, p[1] - n[1] * 0.012, p[2] - n[2] * 0.012], n, pick(0.011, 0.028)); lives.add(b.grow, 0.004); mouths.push(b.mouth) } for (const m of mouths) lives.cut(m, 0.0025, [0.05, 0.045, 0.035])

  // ---- The winch. Turns about X, and lives at WINCH.
  const winch = new Joiner(36)
  winch.rod('rust', [0.05, 0.05, 0.2], [0, 0, 0], [0, 0, quarter], 14, IRON).rod('rust', [0.017, 0.017, 0.3], [0, 0, 0], [0, 0, quarter], 10, IRON)
  for (const s of [-1, 1]) { winch.ring('rust2', 0.093, 0.011, [s * 0.098, 0, 0], [0, quarter, 0], 26, IRON); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; winch.between('rust', [s * 0.098, 0, 0], [s * 0.098, Math.sin(a) * 0.092, Math.cos(a) * 0.092], 0.0095, 6, 0.0075, IRON) } for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; winch.box('rust2', [0.014, 0.014, 0.015], [s * 0.098, Math.sin(a) * 0.106, Math.cos(a) * 0.106], [-a, 0, 0], DARK) } }
  chain(winch, Array.from({ length: 34 }, (_, i): V => { const a = i * 0.72; return [-0.075 + i / 33 * 0.15, Math.sin(a) * 0.066, Math.cos(a) * 0.066] }), 0.72, [1.3, 1.22, 1.12])

  // ---- Two legs with nobody in them, and one boot
  const legs = new Clay().add(rope([[-0.12, 0.09, 0.05], [-0.13, -0.14, 0.03], [-0.11, -0.36, -0.03], [-0.12, -0.52, -0.08]], t => 0.115 - t * 0.035)).add(rope([[0.12, 0.09, 0.05], [0.14, -0.12, 0.02], [0.13, -0.27, -0.03], [0.15, -0.38, -0.05]], t => 0.115 - t * 0.02), 0.03).cut(rope([[0.13, -0.25, -0.03], [0.15, -0.45, -0.06]], () => 0.077), 0.008, [0.25, 0.22, 0.18]).work(0.03, (x, y, z) => { const w = rough(x * 5, y * 5, z * 5, 2); return 0.012 * (1 - Math.abs(Math.sin(y * 38 + w * 8))) + rough(x * 15, y * 15, z * 15) * 0.006 - (x > 0 && y < -0.3 ? 0.03 * smooth(0, 0.6, noise(x * 30, 1, z * 30)) : 0) })
  const boot = new Joiner(37); boot.box('rust2', [0.13, 0.035, 0.29], [-0.12, -0.665, -0.03], [0.5, 0.1, 0.06], DARK).box('rust', [0.12, 0.09, 0.11], [-0.12, -0.63, 0.05], [0.5, 0.1, 0.06], IRON)
  const upperBoot = new Clay().add(rope([[-0.12, -0.5, -0.08], [-0.12, -0.6, -0.085], [-0.12, -0.63, 0.0], [-0.12, -0.66, 0.06]], t => 0.075 - t * 0.02), 0.02).work(0.01, (x, y, z) => rough(x * 14, y * 14, z * 14) * 0.006)
  for (let i = 0; i < 11; i++) kelp(boot, [pick(-0.2, 0.22), pick(-0.3, 0.0), pick(-0.12, 0.13)], pick(0.3, 0.65), pick(0.03, 0.055), [pick(-1, 1), 0, pick(-1, 1)]); chain(boot, [[0.02, 0.05, 0.12], [0.03, -0.3, 0.12], [-0.03, -0.62, 0.04], [0.04, -0.95, -0.05]], 1.15, IRON)

  // ---- Arms
  const sleeve = (seed: number, thick: (t: number) => number) => new Clay().add(rope([[0, 0.5, 0], [0.012, 0.18, 0], [-0.01, -0.16, 0], [0, -0.5, 0]], thick)).work(0.028, (x, y, z) => { const w = rough(x * 6 + seed, y * 5, z * 6, 2); return 0.0135 * (1 - Math.abs(Math.sin(y * 33 + w * 7 + Math.atan2(x, z)))) + rough(x * 14 + seed, y * 12, z * 14) * 0.007 })
  const upper = sleeve(3, t => 0.115 - t * 0.022), fore = sleeve(9, t => 0.09 + t * 0.012), upperKit = new Joiner(38), foreKit = new Joiner(39)
  chain(upperKit, Array.from({ length: 13 }, (_, i): V => [Math.sin(i * 1.05) * 0.125, 0.36 - i * 0.06, Math.cos(i * 1.05) * 0.125]), 1.0, IRON); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.5; kelp(upperKit, [Math.sin(a) * 0.11, 0.35 - i * 0.12, Math.cos(a) * 0.11], pick(0.3, 0.45), 0.045, [Math.sin(a), 0, Math.cos(a)]) }
  foreKit.ring('brass', 0.108, 0.013, [0, -0.36, 0], [quarter, 0, 0], 22).ring('brass', 0.108, 0.013, [0, -0.29, 0], [quarter, 0, 0], 22).cord('plain', [[0.08, 0.46, 0.05], [0.115, 0.1, 0.04], [0.1, -0.3, 0.05]], 0.013, [0.05, 0.047, 0.04], 7).cord('rust', [[-0.07, 0.45, 0.06], [-0.11, 0.05, 0.05], [-0.105, -0.36, 0.03]], 0.009, IRON, 6); for (let i = 0; i < 3; i++) { const a = i * 2.2; kelp(foreKit, [Math.sin(a) * 0.1, 0.2 - i * 0.14, Math.cos(a) * 0.1], pick(0.25, 0.4), 0.04, [Math.sin(a), 0, Math.cos(a)]) }
  const elbow = new Clay().add(egg([0, 0, 0], [0.108, 0.1, 0.108])).work(0.02, (x, y, z) => rough(x * 12, y * 12, z * 12) * 0.01), elbowKit = new Joiner(40).ring('rust', 0.106, 0.012, [0, 0, 0], [quarter, 0, 0], 20, IRON).rod('rust2', [0.05, 0.055, 0.03], [0, 0, -0.105], [quarter, 0, 0], 12, IRON).rod('rust', [0.019, 0.019, 0.05], [0, 0, -0.115], [quarter, 0, 0], 6, IRON)

  // ---- His left hand. The glove was built for closing valves.
  const plate = (at: V, half: V, turn: V = [0, 0, 0], round = 0.012) => turned(slab(at, half, round), at, turn), worn = (x: number, y: number, z: number) => rough(x * 18, y * 18, z * 18) * 0.0042 + rough(x * 70, y * 70, z * 70, 2) * 0.0011
  const glove = new Clay().add(slab([0, 0.0, 0.0], [0.118, 0.044, 0.112], 0.026)).add(rod([0, 0, 0.09], [0, 0, 0.2], 0.082, 0.1), 0.03).add(egg([0.1, -0.012, 0.045], [0.05, 0.042, 0.06]), 0.02).cut(egg([0, -0.075, -0.01], [0.075, 0.043, 0.075]), 0.02).work(0.012, worn)
  const armour = new Clay([0.95, 0.9, 0.84]).add(plate([0, 0.046, 0.052], [0.092, 0.011, 0.055], [0.05, 0, 0])).add(plate([-0.05, 0.05, -0.05], [0.042, 0.011, 0.05], [-0.1, 0.1, 0.07]), 0.004).add(plate([0.05, 0.05, -0.05], [0.042, 0.011, 0.05], [-0.1, -0.1, -0.07]), 0.004).work(0.01, (x, y, z) => worn(x, y, z) - 0.004 * smooth(0.035, 0, Math.hypot(x - 0.03, z - 0.05)))
  const gloveKit = new Joiner(41); for (const f of [[-0.098, -0.1], [-0.034, -0.125], [0.034, -0.125], [0.098, -0.1]]) { gloveKit.rod('rust', [0.027, 0.027, 0.054], [f[0], 0.005, f[1]], [0, 0, quarter], 12, IRON).between('brass', [f[0] * 0.7, 0.066, 0.075], [f[0] * 0.86, 0.064, -0.01], 0.0125, 9, 0.0125, 0.9).between('rust', [f[0] * 0.86, 0.064, -0.01], [f[0], 0.034, f[1]], 0.0068, 7, 0.0068, OLD) }
  gloveKit.ring('brass', 0.1, 0.017, [0, 0, 0.165], undefined, 22).ring('brass', 0.103, 0.012, [0, 0, 0.21], undefined, 22); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; bolt(gloveKit, 'brass', [Math.sin(a) * 0.115, Math.cos(a) * 0.115, 0.165], [Math.cos(a) * 0, 0, -a], 0.009) } for (const [x, z] of [[-0.07, 0.09], [0.07, 0.09], [-0.07, 0.015], [0.07, 0.015]]) bolt(gloveKit, 'rust', [x, 0.06, z], [0, 0, 0], 0.009); kelp(gloveKit, [-0.08, -0.03, 0.12], 0.24, 0.04, [-1, 0, 0]); kelp(gloveKit, [0.05, -0.04, 0.15], 0.3, 0.045, [1, 0, 0])
  const scabs = new Clay([0.42, 0.42, 0.37]), holes: Lump[] = []; for (let i = 0; i < 20; i++) { const b = barnacle([pick(-0.11, -0.02), 0.052, pick(-0.02, 0.12)], [pick(-0.5, 0.1), 1, 0], pick(0.007, 0.016)); scabs.add(b.grow, 0.003); holes.push(b.mouth) } for (const m of holes) scabs.cut(m, 0.002, [0.05, 0.045, 0.035])
  const finger = new Joiner(42); for (const s of [-1, 1]) finger.box('rust', [0.01, 0.042, 0.13], [s * 0.021, 0, -0.075], undefined, IRON); finger.box('rust2', [0.05, 0.01, 0.1], [0, 0.026, -0.072], [0.03, 0, 0], IRON).rod('rust', [0.013, 0.013, 0.13], [0, -0.004, -0.075], [quarter, 0, 0], 8, OLD).rod('rust', [0.026, 0.026, 0.06], [0, 0, -0.15], [0, 0, quarter], 12, IRON).rod('brass', [0.013, 0.013, 0.066], [0, 0, -0.15], [0, 0, quarter], 8)
  // The last bit has been to the grindstone
  const claw = new Clay([0.8, 0.77, 0.73]).add(rope([[0, 0.002, 0], [0, 0.01, -0.06], [0, -0.002, -0.13], [0, -0.034, -0.195], [0, -0.062, -0.235]], t => 0.0235 * (1 - t) + 0.0016)).add(slab([0, 0.014, -0.05], [0.019, 0.013, 0.05], 0.008), 0.012).work(0.005, (x, y, z) => rough(x * 40, y * 40, z * 40) * 0.0022)

  // ---- His right. They could not get the anchor off him, so it stayed.
  const stump = new Clay().add(rope([[0, 0, 0.26], [0, 0, 0.12], [0, 0, 0.03]], t => 0.1 - t * 0.012)).work(0.024, (x, y, z) => { const w = rough(x * 7, y * 7, z * 7, 2); return 0.011 * (1 - Math.abs(Math.sin(z * 44 + w * 6))) + rough(x * 15, y * 15, z * 15) * 0.006 })
  const wrist = new Joiner(43); for (const z of [0.02, 0.105, 0.19]) wrist.ring('rust', 0.106, 0.0145, [0, 0, z], undefined, 24, IRON).box('rust2', [0.05, 0.04, 0.034], [0.0, 0.115, z], undefined, IRON).rod('rust', [0.011, 0.011, 0.075], [0, 0.12, z], [0, 0, quarter], 6, IRON)
  wrist.rod('rust', [0.088, 0.094, 0.03], [0, 0, 0.0], [quarter, 0, 0], 20, DARK); chain(wrist, Array.from({ length: 23 }, (_, i): V => [Math.sin(i * 0.8) * 0.122, Math.cos(i * 0.8) * 0.122, 0.04 + i * 0.0072]), 1.0, IRON);
  // Shank down -Z, arms across, and the stock the other way. Older than the ship was.
  const CROWN = -0.62, arc = (s: number): V[] => [[0, 0, CROWN], [s * 0.12, 0, CROWN + 0.02], [s * 0.22, 0, CROWN + 0.085], [s * 0.285, 0, CROWN + 0.185], [s * 0.315, 0, CROWN + 0.27]]
  const eaten = (x: number, y: number, z: number) => { const p = rough(x * 11, y * 11, z * 11, 2); return rough(x * 26, y * 26, z * 26) * 0.006 - 0.008 * smooth(0.25, 0.6, p) + 0.004 * smooth(0.2, 0.5, rough(x * 40 + 5, y * 40, z * 40, 2)) }
  const anchor = new Clay([0.85, 0.8, 0.76]).add(rope([[0, 0, 0.22], [0, 0, -0.2], [0, 0, CROWN]], t => 0.036 + t * 0.018)).add(egg([0, 0, CROWN - 0.005], [0.085, 0.052, 0.062]), 0.03)
  for (const s of [-1, 1]) { anchor.add(rope(arc(s), t => 0.043 - t * 0.013), 0.02); const at: V = [s * 0.292, 0, CROWN + 0.2], palm = turned(slab(at, [0.017, 0.088, 0.1], 0.012), at, [0, s * -0.42, 0]); anchor.add(palm, 0.016).add(rod([s * 0.315, 0, CROWN + 0.27], [s * 0.322, 0, CROWN + 0.36], 0.03, 0.007), 0.012) }
  anchor.add(rod([0, 0, CROWN - 0.02], [0, 0, CROWN - 0.1], 0.05, 0.014), 0.025).add(rod([0, -0.27, 0.14], [0, 0.27, 0.14], 0.021, 0.021), 0.012).add(ball([0, -0.285, 0.14], 0.036), 0.008).add(ball([0, 0.285, 0.14], 0.036), 0.008).add(slab([0, 0, 0.14], [0.05, 0.05, 0.046], 0.014), 0.012).work(0.02, eaten)
  const life = new Clay([0.42, 0.42, 0.37]), mouth: Lump[] = []; for (let i = 0; i < 80; i++) { const s = r() < 0.5 ? -1 : 1, t = r(), z = pick(-0.62, -0.05), arm = r() < 0.6, a = r() * 6.283, c: V = arm ? [s * (0.06 + t * 0.24), 0, CROWN + t * t * 0.24] : [0, 0, z], w = arm ? 0.04 : 0.047, n: V = arm ? [0, Math.sin(a) > 0 ? 1 : -1, pick(-0.8, 0.8)] : [Math.sin(a), Math.cos(a), 0], l = Math.hypot(...n), b = barnacle([c[0] + n[0] / l * w, c[1] + n[1] / l * w, c[2] + n[2] / l * w], n, pick(0.009, 0.023)); life.add(b.grow, 0.004); mouth.push(b.mouth) } for (const m of mouth) life.cut(m, 0.0025, [0.05, 0.045, 0.035])
  const shackle = new Joiner(44); shackle.ring('rust', 0.058, 0.0125, [0, 0, 0.265], [0, quarter, 0], 20, IRON); chain(shackle, [[0.05, 0.03, -0.02], [0.02, 0.06, -0.14], [-0.055, 0.02, -0.24], [-0.02, -0.055, -0.34], [0.055, -0.01, -0.43]], 0.95, DARK);
  // One link, end up. The game hangs hundreds of them.
  const one = new TorusGeometry(0.029, 0.0105, 5, 10); one.scale(1, 1.6, 1); const link = new Joiner(45).shape('rust', one, [0, 0, 0], undefined, IRON)

  return {
    shell: { cast: [{ skin: 'brass', clay: helmet, fine: 0.0058, keep: 15000 }, { skin: 'bone', clay: crusted, fine: 0.0036, keep: 5200 }], hard: fittings.build() }, works: { cast: [{ skin: 'bone', clay: skull, fine: 0.003, keep: 5200 }], hard: [...teeth.build(), ...spine.build()] }, jaw: { cast: [{ skin: 'bone', clay: jaw, fine: 0.003, keep: 1400 }], hard: lower.build() },
    trunk: { cast: [{ skin: 'canvas', clay: suit, fine: 0.0105, keep: 11000 }, { skin: 'brass', clay: yoke, fine: 0.0085, keep: 4500 }, { skin: 'bone', clay: lives, fine: 0.0048, keep: 3600 }], hard: cage.build() }, winch: { cast: [], hard: winch.build() }, tail: { cast: [{ skin: 'canvas', clay: legs, fine: 0.0095, keep: 3200 }, { skin: 'canvas', clay: upperBoot, fine: 0.009, keep: 500 }], hard: boot.build() },
    upper: { cast: [{ skin: 'canvas', clay: upper, fine: 0.0105, keep: 2000 }], hard: upperKit.build() }, fore: { cast: [{ skin: 'canvas', clay: fore, fine: 0.0105, keep: 2000 }], hard: foreKit.build() }, elbow: { cast: [{ skin: 'canvas', clay: elbow, fine: 0.01, keep: 500 }], hard: elbowKit.build() },
    palm: { cast: [{ skin: 'canvas', clay: glove, fine: 0.0075, keep: 1700 }, { skin: 'rust2', clay: armour, fine: 0.0048, keep: 1500 }, { skin: 'bone', clay: scabs, fine: 0.0035, keep: 1000 }], hard: gloveKit.build() }, finger: { cast: [], hard: finger.build() }, claw: { cast: [{ skin: 'rust', clay: claw, fine: 0.004, keep: 420 }] },
    wrist: { cast: [{ skin: 'canvas', clay: stump, fine: 0.009, keep: 1100 }], hard: wrist.build() }, anchor: { cast: [{ skin: 'rust', clay: anchor, fine: 0.0072, keep: 5200 }, { skin: 'bone', clay: life, fine: 0.004, keep: 2600 }], hard: shackle.build() }, link: { cast: [], hard: link.build() },
  }
}
/** A tooth: a peg with the end worn off */
function toothed(wide: number, long: number, up: 1 | -1) { const kit = new Joiner(1).rod('bone', up > 0 ? [wide * 0.72, wide, long] : [wide, wide * 0.72, long], [0, up * long * 0.12, 0], undefined, 7), shape = kit.build()[0].shape; shape.scale(1, 1, 0.75); return shape }
