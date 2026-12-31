import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from 'three'
import { dice } from './cargoTextures'
import { COPPER, DARK, frayed, LAGGING, SKULL, STEEL } from './jackpot'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'

/**
 * THE ENFORCER. He wrote tickets on the corner until somebody towed him. What came back is the top half of a skeleton in a
 * traffic vest, a parking meter where most of his head was, and a tow-hook on the end of each arm. Under the vest there is only
 * what he was dragged by. Faces +Z, and is hung together the same way as all the others.
 */
type V = readonly [number, number, number]
const RUST: V = [0.96, 0.56, 0.36], RAW: V = [0.84, 0.8, 0.76], BLACK: V = [0.045, 0.042, 0.045], BONE: V = [1.12, 1.04, 0.88], GRIME: V = [0.62, 0.52, 0.38], PAINT: V = [0.42, 0.47, 0.5], IRON: V = [0.44, 0.36, 0.32], VEST: V = [0.92, 1.36, 0.07], OIL: V = [0.2, 0.22, 0.05], SHINE: V = [1.25, 1.28, 1.2], RED: V = [0.78, 0.06, 0.045]
/** Where the sign hangs in his face, and how big it is */
export const WALK_SIGN = { at: [0, 0.052, 0.098] as V, wide: 0.2, tall: 0.17 } as const
/** Where the sparks come from: the ends of the jumper cables, from the middle of his chest */
export const CLAMPS: readonly V[] = [[-0.2, -1.22, 0.02], [0.14, -1.34, -0.1]]

function head() {
  const shell = new Joiner(1103), works = new Joiner(1109), jaw = new Joiner(1117), r = dice(1123)
  // The meter: a box with a round top, a bit out of true where a van backed into it
  shell.box('scrap', [0.292, 0.17, 0.15], [0, 0.035, -0.02], [0, 0.03, 0.025], PAINT).shape('scrap', new CylinderGeometry(0.146, 0.146, 0.15, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI), [0.003, 0.12, -0.02], [0, 0.03, 0.025], PAINT)
  shell.box('scrap', [0.31, 0.022, 0.166], [0, -0.05, -0.02], [0, 0.03, 0.02], RUST).box('scrap', [0.305, 0.014, 0.16], [0, 0.122, -0.02], [0, 0.03, 0.03], DARK)
  // Somebody took the glass out of the top, and the needle with it
  shell.ring('scrap', 0.088, 0.011, [0.002, 0.168, 0.058], undefined, 18, RAW).shape('plain', new CylinderGeometry(0.084, 0.084, 0.01, 18).rotateX(Math.PI / 2), [0.002, 0.168, 0.052], undefined, [0.62, 0.6, 0.48]).box('plain', [0.005, 0.066, 0.004], [0.018, 0.176, 0.06], [0, 0, -0.62], RED).box('plain', [0.07, 0.016, 0.004], [0.002, 0.13, 0.06], undefined, RED); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; shell.box('plain', [0.004, 0.013, 0.004], [0.002 + Math.sin(a) * 0.07, 0.168 + Math.cos(a) * 0.07, 0.059], [0, 0, -a], BLACK) }
  // A crosswalk signal, set into the front of it, with a hood over it that has been hit
  for (const [w, h, x, y, turn] of [[0.226, 0.012, 0, 0.143, 0.03], [0.226, 0.012, 0, -0.04, 0]] as const) shell.box('scrap', [w, h, 0.085], [x, y, 0.09], [y > 0 ? 0.12 : 0, 0, turn], DARK); for (const s of [-1, 1]) shell.box('scrap', [0.012, 0.19, 0.085], [s * 0.112, 0.051, 0.09], [0, s * 0.05, 0], DARK)
  shell.box('plain', [0.214, 0.18, 0.01], [0, 0.051, 0.07], undefined, BLACK)
  // Half a set of lights down one side of him, and a coin slot on the other
  shell.box('scrap', [0.075, 0.235, 0.1], [-0.196, 0.05, -0.01], [0, 0, 0.05], IRON); for (const [i, tint] of ([[0.5, 0.05, 0.04], [0.5, 0.28, 0.03], [0.05, 0.3, 0.1]] as V[]).entries()) { const y = 0.128 - i * 0.076; shell.rod('plain', [0.027, 0.027, 0.012], [-0.196 - y * 0.04, y, 0.044], [Math.PI / 2, 0, 0], 12, tint).shape('scrap', new CylinderGeometry(0.034, 0.034, 0.05, 12, 1, true, -Math.PI * 0.55, Math.PI * 1.1).rotateX(Math.PI / 2).rotateZ(Math.PI), [-0.196 - y * 0.04, y, 0.066], undefined, DARK) }
  shell.box('scrap', [0.05, 0.11, 0.1], [0.166, 0.025, -0.01], [0, 0, -0.04], RAW).box('plain', [0.004, 0.034, 0.006], [0.192, 0.045, 0.01], undefined, BLACK).rod('scrap', [0.022, 0.022, 0.03], [0.2, 0.0, 0.0], [0, 0, Math.PI / 2], 8, RUST).box('scrap', [0.016, 0.052, 0.014], [0.216, 0, 0], [0.7, 0, 0], RAW)
  // Rivets, a dent, and what it was bolted to
  for (let i = 0; i < 10; i++) shell.shape('scrap', new IcosahedronGeometry(0.0075, 0), [-0.13 + (i % 5) * 0.065, i < 5 ? 0.108 : -0.036, 0.058], undefined, RUST); shell.shape('scrap', new IcosahedronGeometry(0.05, 0), [0.098, 0.2, 0.01], [0.4, 0.2, 0.3], IRON)
  // Under all that he is still wearing his own face, from the cheekbones down
  shell.shape('scrap', new IcosahedronGeometry(0.112, 1).scale(1, 0.62, 1.02), [0, -0.085, -0.022], undefined, SKULL); for (const s of [-1, 1]) shell.box('scrap', [0.075, 0.024, 0.05], [s * 0.066, -0.078, 0.07], [0, s * 0.55, s * -0.22], BONE).box('scrap', [0.018, 0.075, 0.03], [s * 0.104, -0.12, 0.0], [0.2, 0, s * 0.12], SKULL).rod('scrap', [0.018, 0.018, 0.02], [s * 0.114, -0.14, -0.01], [0, 0, Math.PI / 2], 8, STEEL)
  shell.shape('plain', new ConeGeometry(0.018, 0.034, 3, 1), [0, -0.082, 0.092], [0.2, 0, 0], BLACK).box('scrap', [0.096, 0.02, 0.034], [0, -0.122, 0.074], undefined, BONE); for (let i = 0; i < 8; i++) if (i !== 2) shell.box('scrap', [0.0105, 0.021 + (i % 3) * 0.004, 0.01], [(i - 3.5) * 0.0126, -0.14, 0.089 - Math.abs(i - 3.5) * 0.0036], [0, 0, (r() - 0.5) * 0.22], BONE)
  // A neck with nothing round it but wire
  for (let i = 0; i < 5; i++) works.rod('scrap', [0.036, 0.042, 0.026], [0, -0.15 - i * 0.042, -0.05 - i * 0.019], [0.42, 0, 0], 8, i % 2 ? STEEL : BONE).box('scrap', [0.018, 0.018, 0.05], [0, -0.152 - i * 0.042, -0.09 - i * 0.019], [0.42, 0, 0], DARK); for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; works.cord('plain', [[s * 0.03, -0.09, -0.05], [s * (0.06 + i * 0.006), -0.18, -0.03 - i * 0.012], [s * 0.05, -0.3, -0.1], [s * 0.07, -0.38, -0.14]], 0.0072, LAGGING[i % LAGGING.length], 5) }
  // The jaw, on two pins, with a coin in it
  jaw.box('scrap', [0.082, 0.026, 0.03], [0, -0.064, 0.07], undefined, BONE); for (const s of [-1, 1]) jaw.box('scrap', [0.02, 0.03, 0.096], [s * 0.056, -0.055, 0.03], [0.1, s * -0.28, 0], SKULL).box('scrap', [0.018, 0.074, 0.028], [s * 0.074, -0.022, -0.012], [-0.16, 0, s * 0.1], STEEL); for (let i = 0; i < 7; i++) if (i !== 4) jaw.box('scrap', [0.0105, 0.021 + (i % 2) * 0.005, 0.01], [(i - 3) * 0.0126, -0.042, 0.081 - Math.abs(i - 3) * 0.0036], [0, 0, (r() - 0.5) * 0.24], BONE); jaw.rod('scrap', [0.013, 0.013, 0.003], [0.02, -0.044, 0.05], [0.5, 0, 0.2], 10, [0.95, 0.75, 0.3])
  return { shell: shell.build(), works: works.build(), jaw: jaw.build() }
}

/** A piece of cloth hung round his ribs from one angle to another: both sides of it, with a hem that has been dragged */
function cloth(from: number, to: number, top: number, hem: (a: number) => number, rx: number, rz: number, r: () => number, n = 26, m = 16) {
  const pos: number[] = [], uv: number[] = [], colours: number[] = [], index: number[] = [], stains = Array.from({ length: 11 }, () => [from + (to - from) * r(), r(), 0.07 + r() * r() * 0.3] as const)
  for (const side of [1, -1]) { const first = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const a = from + (to - from) * i / n, t = j / m, low = hem(a), y = top + (low - top) * t, puff = 1 + 0.05 * Math.sin(a * 7 + t * 4) * t + 0.1 * t * t - (side < 0 ? 0.012 : 0)
    pos.push(Math.sin(a) * rx * puff, y, Math.cos(a) * rz * puff + t * 0.03); uv.push(a * 0.4, y)
    // Two bands that shine and one down each side of the front, and oil on all of it
    const band = Math.abs(t - 0.52) < 0.09 || Math.abs(t - 0.78) < 0.075, dark = Math.min(1, stains.reduce((d, [sa, st, sr]) => Math.max(d, 1 - Math.hypot((a - sa) * 0.5, (t - st) * 0.8) / sr), 0) * 2.1 + t * t * 0.45 + 0.12 * r()), base = band ? SHINE : VEST, mix = (k: 0 | 1 | 2) => (base[k] * (1 - dark) + OIL[k] * dark) * (side < 0 ? 0.45 : 1); colours.push(mix(0), mix(1), mix(2))
    if (i < n && j < m) { const p = first + j * (n + 1) + i, q = p + n + 1; index.push(...(side > 0 ? [p, q, p + 1, p + 1, q, q + 1] : [p, p + 1, q, p + 1, q + 1, q])) }
  } }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals(); return { shape, colours: Float32Array.from(colours) }
}
function trunk() {
  const kit = new Joiner(1129), tail = new Joiner(1151), r = dice(1153)
  // Bent over from the hips up, from years of looking at number plates
  const SPINE: readonly V[] = [[0, -0.5, -0.09], [0, -0.34, -0.13], [0, -0.14, -0.17], [0, 0.08, -0.16], [0, 0.26, -0.09], [0, 0.36, 0.02]]
  for (let i = 0; i < 11; i++) { const t = i / 10 * (SPINE.length - 1), k = Math.min(SPINE.length - 2, Math.floor(t)), f = t - k, [a, b] = [SPINE[k], SPINE[k + 1]], at: V = [0, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], lean = Math.atan2(b[2] - a[2], b[1] - a[1]); kit.rod('scrap', [0.038, 0.044, 0.056], at, [lean, 0, 0], 8, i % 3 ? BONE : STEEL).box('scrap', [0.02, 0.024, 0.07], [at[0], at[1], at[2] - 0.055], [lean, 0, 0], GRIME).box('scrap', [0.12, 0.016, 0.02], [at[0], at[1], at[2] - 0.01], [lean, 0, 0], GRIME) }
  // Six pairs of ribs, one short, with daylight between them
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { if (i === 4 && s > 0) continue; const y = 0.2 - i * 0.088, z = -0.15 + Math.max(0, 0.14 - i * 0.05) * 0.6, w = 0.2 + Math.sin((i + 1) / 7 * Math.PI) * 0.055, short = i > 4 ? 0.45 : 1; kit.cord('scrap', [[s * 0.03, y, z], [s * w * 0.75, y + 0.015, z + 0.02], [s * w, y - 0.04, z + 0.14], [s * w * 0.82 * short + s * w * (1 - short), y - 0.085, z + 0.27 * short], ...(short === 1 ? [[s * 0.03, y - 0.1, z + 0.325] as V] : [])], 0.0145, i % 2 ? BONE : GRIME, 6) }
  kit.box('scrap', [0.05, 0.36, 0.02], [0, 0.0, 0.17], [-0.06, 0, 0], BONE)
  // Collar bones, shoulder blades, and what the arms are bolted to
  for (const s of [-1, 1]) { kit.cord('scrap', [[s * 0.02, 0.21, 0.16], [s * 0.18, 0.27, 0.12], [s * 0.38, 0.23, 0.0]], 0.018, BONE, 7).box('scrap', [0.14, 0.2, 0.018], [s * 0.19, 0.1, -0.19], [0.2, s * 0.3, s * 0.18], GRIME).rod('scrap', [0.062, 0.062, 0.09], [s * 0.4, 0.21, 0.0], [0, 0, Math.PI / 2], 10, IRON).rod('scrap', [0.036, 0.036, 0.13], [s * 0.41, 0.21, 0.0], [0, 0, Math.PI / 2], 7, RUST) }
  // Pelvis, or the axle that was nearest
  kit.rod('scrap', [0.05, 0.05, 0.3], [0, -0.52, -0.08], [0, 0, Math.PI / 2], 9, IRON).box('scrap', [0.2, 0.09, 0.12], [0, -0.5, -0.08], [0.2, 0, 0], GRIME); for (const s of [-1, 1]) kit.ring('scrap', 0.048, 0.014, [s * 0.16, -0.53, -0.08], [0, Math.PI / 2, 0], 12, RUST)
  // The vest, in three pieces: a back, and two fronts that do not meet
  const hung = (from: number, to: number, seed: number, low: number) => { const q = dice(seed), piece = cloth(from, to, 0.27, a => low - 0.09 * Math.abs(Math.sin(a * 9 + seed)) - (Math.sin(a * 23 + seed) > 0.55 ? 0.09 : 0), 0.315, 0.262, q); kit.shape('plain', piece.shape, [0, 0, -0.012]); piece.shape.setAttribute('color', new BufferAttribute(piece.colours, 3)) }
  hung(0.24, 1.42, 1163, -0.36); hung(-1.42, -0.2, 1171, -0.3); hung(1.86, 4.42, 1181, -0.4)
  for (const s of [-1, 1]) kit.strap('plain', [[s * 0.15, 0.25, 0.225], [s * 0.2, 0.315, 0.1], [s * 0.19, 0.3, -0.12], [s * 0.15, 0.24, -0.255]], 0.13, 0.008, [1, 0, 0], VEST).strap('plain', [[s * 0.15, 0.257, 0.23], [s * 0.2, 0.322, 0.1], [s * 0.19, 0.307, -0.12], [s * 0.15, 0.248, -0.262]], 0.042, 0.009, [1, 0, 0], SHINE)
  // Coin boxes, bolted on through his ribs, and full
  for (const [x, y, z, yaw, k] of [[-0.17, -0.02, 0.235, -0.45, 1], [0.185, -0.15, 0.215, 0.5, 0.9], [0.06, 0.09, -0.29, Math.PI, 1.1]] as const) { const dx = Math.sin(yaw), dz = Math.cos(yaw), out = (d: number, up = 0, across = 0): V => [x + dx * d + dz * across, y + up, z + dz * d - dx * across]; kit.box('scrap', [0.125 * k, 0.16 * k, 0.08], [x, y, z], [0, yaw, 0.05], PAINT).box('scrap', [0.135 * k, 0.018, 0.09], out(0, 0.08 * k), [0, yaw, 0.05], RUST).box('plain', [0.004, 0.034, 0.004], out(0.0415, 0.034), [0, yaw, 0], BLACK).rod('scrap', [0.019, 0.019, 0.016], out(0.044, -0.03), [Math.PI / 2, 0, -yaw], 9, RAW).box('scrap', [0.03, 0.03, 0.006], out(0.042, 0.033, 0.035), [0, yaw, 0], RAW); for (const s of [-1, 1]) for (const t of [-1, 1]) kit.shape('scrap', new IcosahedronGeometry(0.009, 0), out(0.04, t * 0.065 * k, s * 0.05 * k), undefined, RUST) }
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; kit.cord('plain', [[s * 0.05, 0.1 - i * 0.05, -0.06], [s * 0.13, -0.12 - i * 0.04, 0.03], [s * 0.06, -0.34, 0.0], [s * 0.1, -0.5, -0.06]], 0.0085, LAGGING[i % LAGGING.length], 5) }
  // What he came off the back of the truck with instead of legs. Hung from the axle, and every one of them snapped.
  const chain = (x: number, z: number, links: number, way: number, tint: V) => { for (let i = 0; i < links; i++) { const t = i / links, link = new TorusGeometry(0.03, 0.0095, 5, 9).scale(0.74, 1.24, 1); if (i === links - 1) link.scale(1, 1, 1); tail.shape('scrap', link, [x + Math.sin(t * 2.6 + way) * 0.045 * t, 0.06 - i * 0.056, z + Math.cos(t * 2 + way) * 0.05 * t], [0, i % 2 ? Math.PI / 2 + 0.2 : 0.2, Math.sin(i * 1.7) * 0.12], tint) } }
  chain(-0.15, 0.05, 13, 0.4, IRON); chain(0.13, 0.03, 16, 2.2, IRON); chain(0.0, 0.08, 10, 4, RUST); chain(-0.05, -0.02, 7, 5.1, RUST)
  tail.cord('scrap', [[0.17, -0.8, 0.0], [0.17, -0.87, 0.0], [0.2, -0.93, 0.01], [0.25, -0.9, 0.01], [0.25, -0.85, 0.01]], 0.014, DARK, 6)
  for (const [i, tint] of [RED, BLACK].entries()) { const s = i ? 1 : -1, end: V = i ? [0.14, -0.7, 0.02] : [-0.2, -0.58, 0.14]; tail.cord('plain', [[s * 0.06, 0.08, 0.06], [s * 0.1, -0.16, 0.14], [s * 0.2, -0.36, 0.05], [end[0], end[1], end[2]]], 0.0135, tint, 7); for (const t of [-1, 1]) tail.box('plain', [0.018, 0.1, 0.022], [end[0] + t * 0.017, end[1] - 0.035, end[2]], [0, 0, t * 0.22], tint).box('plain', [0.012, 0.05, 0.02], [end[0] + t * 0.013, end[1] - 0.1, end[2]], [0, 0, t * -0.2], COPPER) }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; frayed(tail, r, [Math.sin(a) * 0.12, 0.03, 0.05 + Math.cos(a) * 0.06], 0.22 + r() * 0.36, 0.0055 + r() * 0.004, LAGGING[i % LAGGING.length], 0.05 + r() * 0.1, a) }
  return { trunk: kit.build(), tail: tail.build() }
}

/** An arm bone and what drives it, a metre long each, to be stretched to fit */
function arm() {
  const upper = new Joiner(1187), fore = new Joiner(1193), elbow = new Joiner(1201)
  upper.rod('scrap', [0.027, 0.033, 0.94], [0, 0, 0], undefined, 8, BONE).rod('scrap', [0.052, 0.044, 0.09], [0, 0.44, 0], undefined, 8, GRIME).rod('scrap', [0.046, 0.054, 0.09], [0, -0.44, 0], undefined, 8, GRIME).rod('scrap', [0.026, 0.026, 0.42], [0, 0.16, -0.062], undefined, 7, IRON).rod('plain', [0.012, 0.012, 0.5], [0, -0.2, -0.062], undefined, 6, [0.6, 0.58, 0.55]).box('scrap', [0.09, 0.05, 0.09], [0, 0.3, -0.02], undefined, RUST)
  // What is left of a sleeve
  for (let i = 0; i < 5; i++) { const a = i * 1.257; upper.box('plain', [0.052, 0.2 + (i % 3) * 0.06, 0.006], [Math.sin(a) * 0.054, 0.36 - (i % 3) * 0.03, Math.cos(a) * 0.054], [0, a, 0], i === 2 ? SHINE : VEST) }
  upper.cord('plain', [[0.03, 0.45, 0.02], [0.075, 0.1, 0.04], [0.05, -0.25, 0.05], [0.02, -0.46, 0.02]], 0.009, LAGGING[2], 5)
  for (const s of [-1, 1]) fore.rod('scrap', [0.019, 0.023, 0.92], [s * 0.026, 0, 0], [0, 0, s * 0.012], 7, s > 0 ? BONE : GRIME); fore.rod('scrap', [0.022, 0.022, 0.4], [0, 0.2, 0.052], undefined, 7, IRON).rod('plain', [0.01, 0.01, 0.46], [0, -0.18, 0.052], undefined, 6, [0.6, 0.58, 0.55]).box('scrap', [0.1, 0.05, 0.075], [0, -0.4, 0.005], undefined, IRON).box('scrap', [0.085, 0.04, 0.06], [0, 0.36, 0], undefined, RUST)
  // Tow chain, taken twice round him and shackled
  for (let i = 0; i < 9; i++) { const a = i * 0.9; fore.shape('scrap', new TorusGeometry(0.02, 0.0065, 4, 8).scale(0.8, 1.3, 1), [Math.sin(a) * 0.056, -0.12 - i * 0.026, Math.cos(a) * 0.05], [i % 2 ? 1.2 : 0.3, a, 1.1], IRON) }
  elbow.rod('scrap', [0.066, 0.066, 0.11], [0, 0, 0], [0, 0, Math.PI / 2], 9, IRON).rod('scrap', [0.03, 0.03, 0.16], [0, 0, 0], [0, 0, Math.PI / 2], 7, RUST).shape('scrap', new IcosahedronGeometry(0.05, 0), [0, -0.01, 0.05], undefined, BONE)
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build() }
}

/** The hook. Points down -Z and comes back round underneath, like a finger beckoning. */
function hand() {
  const palm = new Joiner(1213), none = new Joiner(1217)
  palm.rod('scrap', [0.05, 0.056, 0.07], [0, 0, 0.085], [Math.PI / 2, 0, 0], 8, IRON).ring('scrap', 0.044, 0.016, [0, 0, 0.032], [0, Math.PI / 2, 0], 12, RUST).rod('scrap', [0.017, 0.017, 0.13], [0, 0, 0.06], [0, 0, Math.PI / 2], 7, RAW)
  const bend: readonly V[] = [[0, 0.0, 0.02], [0, 0.006, -0.06], [0, 0.0, -0.15], [0, -0.028, -0.22], [0, -0.08, -0.265], [0, -0.142, -0.268], [0, -0.194, -0.23], [0, -0.212, -0.17], [0, -0.196, -0.112]], thick = [0.026, 0.029, 0.034, 0.038, 0.039, 0.036, 0.03, 0.022, 0.014]
  for (let i = 1; i < bend.length; i++) { palm.between('scrap', bend[i - 1], bend[i], thick[i - 1], 9, thick[i], i % 3 === 2 ? RUST : IRON); palm.shape('scrap', new IcosahedronGeometry(thick[i] * 1.02, 1), bend[i], undefined, i === 5 ? RAW : IRON) }
  palm.shape('scrap', new ConeGeometry(0.0145, 0.075, 7, 1), [0, -0.178, -0.082], [0.96, 0, 0], RAW)
  // The catch that is meant to stop things coming off it, and somebody's number plate
  palm.box('scrap', [0.02, 0.15, 0.008], [0, -0.09, -0.1], [-0.18, 0, 0], RAW).rod('scrap', [0.01, 0.01, 0.05], [0, -0.016, -0.09], [0, 0, Math.PI / 2], 6, RUST).box('scrap', [0.006, 0.055, 0.12], [0.056, -0.02, 0.05], [0, 0, 0.1], [1.1, 1.06, 0.9])
  for (let i = 0; i < 4; i++) palm.shape('scrap', new TorusGeometry(0.022, 0.007, 4, 8).scale(0.8, 1.3, 1), [-0.05 - i * 0.004, -0.02 - i * 0.046, 0.05 + i * 0.004], [i % 2 ? 0 : 0.2, i % 2 ? 1.5 : 0, 0], IRON)
  return { palm: palm.build(), finger: none.build(), claw: none.build() }
}
let built: Record<MonsterPart, Parts> | null = null
export const enforcerParts = () => built ??= { ...head(), ...trunk(), ...arm(), ...hand() }

// ---- The sign in his face -------------------------------------------------------------------------
/** A flat hand held up, and what it means underneath, in bent red tube. The second lot is on the wrong side of a crack. */
export function walkTubes(): { at: V[]; cracked: boolean }[] {
  const k = 0.0066, y0 = -0.018, hand: readonly (readonly [number, number])[] = [[-3.4, -2.6], [-4.4, 1.4], [-3.5, 2], [-2.6, 0.4], [-2.8, 6.4], [-1.9, 7], [-1.1, 6.2], [-1, 2.8], [-0.7, 7.6], [0.2, 8.2], [1, 7.4], [0.9, 2.8], [1.6, 6.6], [2.4, 7], [3.1, 6.2], [2.7, 2], [3.5, 4.4], [4.3, 4.4], [4.7, 3.6], [3.6, -0.6], [2.4, -2.6], [-3.4, -2.6]]
  const out: { at: V[]; cracked: boolean }[] = [{ at: hand.slice(0, 13).map(([x, y]): V => [x * k, y * k + 0.004, 0]), cracked: false }, { at: hand.slice(12, 18).map(([x, y]): V => [x * k, y * k + 0.004, 0]), cracked: true }, { at: hand.slice(17).map(([x, y]): V => [x * k, y * k + 0.004, 0]), cracked: false }]
  const LETTERS: Record<string, readonly (readonly (readonly [number, number])[])[]> = { D: [[[0, 0], [0, 6], [2.6, 5.4], [3.6, 3], [2.6, 0.6], [0, 0]]], O: [[[0, 0], [0, 6], [3.6, 6], [3.6, 0], [0, 0]]], N: [[[0, 0], [0, 6], [3.6, 0], [3.6, 6]]], T: [[[0, 6], [3.6, 6]], [[1.8, 6], [1.8, 0]]], W: [[[0, 6], [0.8, 0], [1.8, 3.6], [2.8, 0], [3.6, 6]]], A: [[[0, 0], [1.8, 6], [3.6, 0]], [[0.8, 2.2], [2.8, 2.2]]], L: [[[0, 6], [0, 0], [3.6, 0]]], K: [[[0, 6], [0, 0]], [[3.4, 6], [0, 2.6], [3.6, 0]]] }
  let x = -21.6; const s = 0.0043; for (const [n, c] of [...'DONT WALK'].entries()) { if (c === ' ') { x += 2.6; continue } for (const run of LETTERS[c]) out.push({ at: run.map(([a, b]): V => [(x + a) * s, y0 - 0.052 + b * s, 0]), cracked: n === 2 || n === 7 }); x += 4.9 }
  return out
}
/** Across the glass: how far along, how far up, how long, and which way each crack goes */
export const WALK_CRACKS = [[0.035, 0.03, 0.12, 0.75], [0.055, 0.008, 0.07, -0.35], [0.02, 0.046, 0.06, 1.9], [0.066, 0.045, 0.045, 0.1]] as const
