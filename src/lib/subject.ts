import { ConeGeometry, IcosahedronGeometry, SphereGeometry } from 'three'
import { dice } from './cargoTextures'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'
import { Pix } from './pixels'

/**
 * SUBJECT-09. The ninth one the laboratory made, and the only one that got up. They kept the head, one arm and most of the
 * middle. Everything they did not keep was replaced with whatever came off the hydraulic presses downstairs, by somebody in a
 * hurry: nothing matches, nothing has been painted twice, and it leaks. Faces +Z, in real metres.
 */
type V = readonly [number, number, number]
const PALE: V = [1, 1, 1], GREY: V = [0.78, 0.8, 0.82], SORE: V = [0.86, 0.6, 0.56], BRUISE: V = [0.42, 0.3, 0.33], RAW: V = [0.66, 0.2, 0.17], STEEL: V = [0.56, 0.57, 0.58], WORN: V = [0.8, 0.8, 0.78], OILY: V = [0.2, 0.19, 0.18], BLACK: V = [0.014, 0.011, 0.012], RUST: V = [0.62, 0.36, 0.22], CHROME: V = [1.05, 1.06, 1.04], TOOTH: V = [0.92, 0.84, 0.62], YELLOW: V = [0.85, 0.62, 0.16], THREAD: V = [0.07, 0.05, 0.05]
/** What the wires in it were, before they were in it */
const WIRES: readonly V[] = [[0.2, 0.035, 0.028], [0.05, 0.055, 0.06], [0.26, 0.18, 0.05], [0.06, 0.11, 0.15], [0.04, 0.04, 0.04], [0.2, 0.19, 0.17]]
/** Skin that has not been outside since it was somebody's. A dot at a time: veins, where it was held down, and where it was put back. */
export function pallorSheet() {
  const p = new Pix(64, 64, '#b39c90'), r = dice(909)
  for (let i = 0; i < 1100; i++) p.dot(r() * 64, r() * 64, ['#aa9387', '#bba699', '#b09688', '#b7a08f'][i % 4])
  for (let i = 0; i < 9; i++) { const x = r() * 64, y = r() * 64, big = 3 + r() * 7, tint = ['#97857f', '#8d7a80', '#978a70'][i % 3]; for (let k = 0; k < big * big * 1.6; k++) { const a = r() * 6.3, d = Math.sqrt(r()) * big; p.dot((x + Math.cos(a) * d + 64) % 64, (y + Math.sin(a) * d + 64) % 64, tint) } }
  for (let i = 0; i < 7; i++) { let x = r() * 64, y = r() * 64; const long = 10 + r() * 22; for (let k = 0; k < long; k++) { p.dot((x + 64) % 64, (y + 64) % 64, '#84747f'); y += 1; if (r() < 0.4) x += r() < 0.5 ? 1 : -1 } }
  for (let i = 0; i < 5; i++) { const x = r() * 64, y = r() * 64; for (let k = 0; k < 7; k++) p.dot((x + r() * 3) % 64, (y + r() * 3) % 64, k % 2 ? '#7a4038' : '#94625a') }
  return p
}
const lump = (r: number, sx = 1, sy = 1, sz = 1, detail = 1) => { const s = new IcosahedronGeometry(r, detail); s.scale(sx, sy, sz); return s }
/** A ram: a fat end, a thin bright one, and a collar where one goes into the other */
function ram(kit: Joiner, a: V, b: V, r: number, share = 0.55) {
  const mid: V = [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share]
  kit.between('scrap', a, mid, r, 7, r, STEEL).between('plain', mid, b, r * 0.5, 6, r * 0.5, CHROME).shape('scrap', lump(r * 1.3, 1, 1, 1, 0), mid, undefined, OILY).shape('scrap', lump(r * 1.25, 1, 1, 1, 0), a, undefined, RUST).shape('scrap', lump(r * 0.95, 1, 1, 1, 0), b, undefined, RUST)
}
/** A cut that somebody closed with whatever was on the bench. Along `points`, facing out of `out`. */
function stitched(kit: Joiner, points: readonly V[], out: V, every = 0.03) {
  kit.cord('flesh', points, 0.0065, RAW, 4)
  for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(long / every)), way: V = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, (b[2] - a[2]) / long], side: V = [way[1] * out[2] - way[2] * out[1], way[2] * out[0] - way[0] * out[2], way[0] * out[1] - way[1] * out[0]]
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, w = 0.014 + (k % 3) * 0.004, x = a[0] + (b[0] - a[0]) * t + out[0] * 0.006, y = a[1] + (b[1] - a[1]) * t + out[1] * 0.006, z = a[2] + (b[2] - a[2]) * t + out[2] * 0.006; kit.between('plain', [x - side[0] * w, y - side[1] * w + 0.004 * (k % 2), z - side[2] * w], [x + side[0] * w, y + side[1] * w, z + side[2] * w], 0.0028, 3, 0.0028, THREAD) } }
}

function head() {
  const shell = new Joiner(901), works = new Joiner(907), jaw = new Joiner(911), r = dice(919)
  // Long at the back, thin at the front, and a good deal too much forehead
  const pan = new SphereGeometry(0.128, 12, 9); pan.scale(0.9, 1.1, 1.14); shell.shape('pallor', pan, [0, 0.07, -0.02], undefined, PALE)
  shell.shape('pallor', lump(0.09, 0.88, 1.15, 0.84, 2), [0, -0.035, 0.045], undefined, PALE)
  for (const s of [-1, 1]) {
    // Cheekbones, and nothing at all between them and the brow
    shell.shape('pallor', lump(0.042, 1.0, 0.6, 0.8), [s * 0.058, -0.036, 0.086], [0, s * 0.5, s * -0.25], PALE).shape('pallor', lump(0.05, 0.96, 0.46, 0.62), [s * 0.046, 0.069, 0.093], [0.2, s * 0.4, s * -0.16], PALE)
    works.shape('pallor', lump(0.05, 1, 1.1, 0.42, 1), [s * 0.049, 0.02, 0.098], [0, s * 0.35, 0], BRUISE).shape('plain', lump(0.0385, 1, 1.15, 0.5, 2), [s * 0.047, 0.023, 0.107], [0, s * 0.35, 0], BLACK).ring('pallor', 0.037, 0.0055, [s * 0.047, 0.023, 0.111], [0, s * 0.35, 0], 11, BRUISE).ring('plain', 0.0335, 0.0035, [s * 0.047, 0.023, 0.113], [0, s * 0.35, 0], 10, [0.1, 0.05, 0.055])
    // It has been crying something. It has nothing to do it with.
    works.cord('plain', [[s * 0.045, -0.012, 0.126], [s * 0.05, -0.045, 0.125], [s * 0.043, -0.082, 0.112], [s * 0.047, -0.12, 0.088]], 0.0042, [0.09, 0.025, 0.025], 4)
    shell.shape('pallor', lump(0.03, 0.4, 1.1, 0.8, 0), [s * 0.117, 0.01, -0.01], [0, s * 0.3, 0], SORE)
  }
  // Cheeks, gone in, and what is holding its mouth on
  for (const s of [-1, 1]) shell.shape('pallor', lump(0.04, 0.62, 1.15, 0.9), [s * 0.066, -0.075, 0.05], [0.1, s * 0.4, s * 0.16], GREY).shape('pallor', lump(0.022, 0.8, 1, 0.7, 0), [s * 0.05, -0.066, 0.092], undefined, PALE)
  // Half a nose
  shell.box('pallor', [0.02, 0.05, 0.022], [0, 0.0, 0.127], [-0.25, 0, 0.05], PALE).shape('plain', lump(0.012, 1, 0.9, 0.5, 0), [-0.006, -0.026, 0.134], undefined, BLACK)
  // What is left of its top lip, and everything that was behind it
  shell.shape('pallor', lump(0.05, 1.02, 0.32, 0.55), [0, -0.062, 0.09], undefined, SORE); for (let i = 0; i < 8; i++) { if (i === 5) continue; const x = (i - 3.5) * 0.0118; shell.box('plain', [0.0098, 0.021 + r() * 0.007, 0.008], [x, -0.083, 0.106 - Math.abs(x) * 0.42], [0.06, x * -4, (r() - 0.5) * 0.18], TOOTH) }
  works.shape('plain', lump(0.045, 1, 0.8, 0.8), [0, -0.1, 0.055], undefined, [0.06, 0.018, 0.018])
  // A plate over whatever they went in through, with one screw missing
  shell.box('scrap', [0.012, 0.084, 0.11], [0.103, 0.11, 0.005], [0.12, 0.05, 0.42], STEEL); for (const [y, z] of [[0.145, 0.044], [0.145, -0.036], [0.075, 0.044]]) works.rod('plain', [0.0075, 0.0075, 0.01], [0.112 - (y - 0.11) * 0.4, y, z], [0, 0, 1.2], 6, OILY)
  stitched(shell, [[0.03, 0.198, 0.05], [-0.03, 0.202, 0.03], [-0.075, 0.172, 0.01], [-0.104, 0.11, 0.0]], [-0.3, 0.9, 0.2]); stitched(shell, [[-0.05, 0.12, 0.1], [-0.028, 0.105, 0.117], [0.02, 0.11, 0.121]], [0, 0.2, 1], 0.022)
  // Down the back of its neck, and into the rest of it
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.026; works.cord('plain', [[x, 0.05 - Math.abs(x), -0.15], [x * 1.5, -0.05, -0.18 - (i % 2) * 0.03], [x * 1.2, -0.17, -0.13], [x, -0.27, -0.08]], 0.0085 + (i % 3) * 0.002, WIRES[i], 5) }
  works.shape('pallor', lump(0.062, 1, 2.1, 1), [0, -0.19, -0.02], [0.12, 0, 0], PALE); for (const s of [-1, 1]) works.between('pallor', [s * 0.055, -0.08, 0.0], [s * 0.022, -0.3, 0.045], 0.016, 5, 0.012, GREY); works.ring('scrap', 0.07, 0.013, [0, -0.25, -0.02], [Math.PI / 2 - 0.1, 0, 0], 12, STEEL)
  // Its jaw goes further down than they do
  for (const s of [-1, 1]) jaw.box('pallor', [0.016, 0.06, 0.03], [s * 0.077, -0.012, 0.0], [0.3, 0, 0], GREY).box('pallor', [0.016, 0.026, 0.1], [s * 0.06, -0.04, 0.05], [0.12, s * -0.38, 0], PALE).cord('plain', [[s * 0.084, 0.024, 0.01], [s * 0.088, -0.01, 0.03], [s * 0.07, -0.04, 0.045]], 0.005, WIRES[1], 4)
  jaw.shape('pallor', lump(0.044, 1.2, 0.78, 0.72), [0, -0.052, 0.086], undefined, PALE).shape('pallor', lump(0.05, 0.98, 0.2, 0.5), [0, -0.03, 0.09], undefined, SORE).shape('pallor', lump(0.05, 0.85, 0.3, 1), [0, -0.055, 0.05], undefined, GREY); for (let i = 0; i < 7; i++) if (i !== 1) { const x = (i - 3) * 0.0122; jaw.box('plain', [0.0096, 0.02 + r() * 0.006, 0.008], [x, -0.024, 0.105 - Math.abs(x) * 0.4], [-0.05, x * -5, (r() - 0.5) * 0.24], TOOTH) }
  return { shell: shell.build(), works: works.build(), jaw: jaw.build() }
}

/** From the middle of its chest to each hip, and how long the two halves of a leg are. Between them they are exactly as long as it takes to stand up straight. */
export const HIP = { x: 0.135, y: -0.43, z: -0.02 }, THIGH = 0.56, SHIN = 0.58
function trunk() {
  const kit = new Joiner(929), r = dice(937)
  // Ribs, a hollow, and a very small middle
  kit.shape('pallor', lump(0.22, 1.14, 1.06, 0.76, 2), [0, 0.07, -0.01], undefined, PALE).shape('pallor', lump(0.145, 1.02, 1.3, 0.76, 2), [0.004, -0.19, -0.008], undefined, GREY)
  for (const s of [-1, 1]) { kit.shape('pallor', lump(0.1, 1.2, 0.62, 0.55), [s * 0.1, 0.155, 0.115], [0.1, s * 0.3, s * 0.12], PALE).between('pallor', [s * 0.03, 0.245, 0.09], [s * 0.27, 0.262, 0.0], 0.016, 5, 0.02, PALE); for (let i = 0; i < 5; i++) { if (s < 0 && i < 2) continue; const y = 0.075 - i * 0.05, w = 0.225 - i * 0.012; kit.cord('pallor', [[s * 0.045, y - 0.01, 0.158 - i * 0.008], [s * w * 0.66, y - 0.024, 0.142 - i * 0.006], [s * w * 0.99, y - 0.012, 0.04], [s * w * 0.86, y + 0.02, -0.09]], 0.0115, i % 2 ? GREY : PALE, 4) } }
  kit.shape('pallor', lump(0.085, 1.05, 0.95, 1), [0.275, 0.2, -0.02], undefined, PALE)
  // Opened from both shoulders down to the middle, more than once
  stitched(kit, [[-0.17, 0.215, 0.13], [-0.09, 0.14, 0.172], [0, 0.06, 0.176]], [0, 0.1, 1]); stitched(kit, [[0.16, 0.215, 0.13], [0.085, 0.14, 0.172], [0, 0.06, 0.176]], [0, 0.1, 1]); stitched(kit, [[0, 0.06, 0.176], [0.006, -0.06, 0.158], [0, -0.17, 0.112], [-0.012, -0.3, 0.1]], [0, 0, 1])
  for (const [x, y, z, long, turn] of [[-0.08, -0.13, 0.112, 0.09, 0.6], [0.09, -0.21, 0.108, 0.07, -0.4], [-0.1, 0.02, 0.16, 0.06, -0.9], [0.12, 0.07, 0.155, 0.08, 0.3]] as const) kit.box('pallor', [long, 0.009, 0.006], [x, y, z], [0, x * 1.6, turn], SORE)
  // One side of it never got closed. This is what is in there.
  kit.shape('plain', lump(0.078, 0.9, 1.25, 0.34, 2), [-0.115, 0.03, 0.142], [0, -0.5, 0.1], BLACK); kit.ring('flesh', 0.078, 0.011, [-0.118, 0.03, 0.152], [0, -0.5, 0.2], 13, RAW)
  kit.box('scrap', [0.05, 0.07, 0.02], [-0.108, 0.036, 0.152], [0, -0.5, 0.1], OILY).rod('scrap', [0.016, 0.016, 0.03], [-0.13, -0.03, 0.146], [1.4, 0, 0.3], 7, RUST)
  for (let i = 0; i < 13; i++) { const x = -0.165 + r() * 0.1, y = 0.1 - r() * 0.1, drop = 0.06 + r() * 0.2, out = 0.17 + r() * 0.05; kit.cord('plain', [[x, y, 0.135], [x + (r() - 0.5) * 0.03, y - 0.01, out], [x + (r() - 0.5) * 0.09, y - drop * 0.6, out - 0.01], i % 3 ? [-0.05 - r() * 0.14, y - drop, 0.125] : [x + (r() - 0.5) * 0.06, y - drop - 0.05, out - 0.02]], 0.0045 + r() * 0.0035, WIRES[i % 6], 4) }
  kit.cord('plain', [[-0.1, 0.08, 0.15], [-0.15, 0.13, 0.2], [-0.21, 0.19, 0.17], [-0.27, 0.25, 0.08], [-0.3, 0.25, 0.0]], 0.0095, WIRES[1], 5).cord('plain', [[-0.14, -0.03, 0.15], [-0.08, -0.12, 0.16], [0.03, -0.2, 0.15], [0.1, -0.33, 0.11], [0.12, -0.42, 0.06]], 0.0095, WIRES[2], 5).cord('plain', [[-0.12, -0.05, 0.14], [-0.13, -0.16, 0.14], [-0.11, -0.3, 0.12], [-0.13, -0.42, 0.06]], 0.0085, WIRES[0], 5)
  // The other shoulder is a bearing
  kit.box('scrap', [0.16, 0.16, 0.17], [-0.235, 0.19, -0.015], [0, -0.1, 0.2], STEEL).rod('scrap', [0.074, 0.074, 0.12], [-0.31, 0.2, -0.02], [0, 0, Math.PI / 2], 9, WORN).rod('scrap', [0.036, 0.036, 0.16], [-0.315, 0.2, -0.02], [0, 0, Math.PI / 2], 7, OILY); for (let i = 0; i < 4; i++) kit.rod('plain', [0.009, 0.009, 0.012], [-0.19 - (i % 2) * 0.09, 0.14 + (i >> 1) * 0.1, 0.082 - (i % 2) * 0.012], [Math.PI / 2, 0, 0], 6, OILY); kit.cord('flesh', [[-0.15, 0.27, 0.05], [-0.16, 0.2, 0.09], [-0.155, 0.11, 0.08], [-0.15, 0.09, 0.0]], 0.014, RAW, 5)
  // Down the back: something to keep it straight, and something to keep it going
  for (let i = 0; i < 8; i++) kit.box('scrap', [0.062 - i * 0.002, 0.04, 0.046], [0.0, 0.25 - i * 0.084, -0.178 + Math.sin(i * 0.45) * 0.022], [0.1, 0, (i % 3 - 1) * 0.07], i % 3 ? STEEL : RUST).rod('plain', [0.008, 0.008, 0.02], [0, 0.25 - i * 0.084, -0.208 + Math.sin(i * 0.45) * 0.022], [Math.PI / 2, 0, 0], 5, OILY)
  kit.rod('scrap', [0.052, 0.052, 0.21], [-0.1, 0.09, -0.19], [0.05, 0, 0.12], 8, YELLOW).rod('scrap', [0.024, 0.03, 0.04], [-0.086, 0.215, -0.196], [0.05, 0, 0.12], 7, OILY).rod('scrap', [0.043, 0.043, 0.16], [0.095, 0.05, -0.185], [0.05, 0, -0.1], 8, RUST); for (const s of [-1, 1]) kit.cord('plain', [[s * 0.09, 0.2, -0.2], [s * 0.15, 0.26, -0.18], [s * 0.2, 0.2, -0.13], [s * 0.15, 0.1, -0.12]], 0.0085, WIRES[s > 0 ? 0 : 4], 5).cord('plain', [[s * 0.09, -0.03, -0.18], [s * 0.11, -0.16, -0.19], [s * 0.09, -0.3, -0.16], [s * 0.12, -0.42, -0.08]], 0.01, WIRES[s > 0 ? 1 : 3], 5)
  // Where they gave up on the original. A band round it, and hips off a digger.
  kit.shape('flesh', lump(0.13, 1.05, 0.34, 0.8), [0, -0.315, 0], undefined, RAW).rod('scrap', [0.115, 0.125, 0.055], [0, -0.345, -0.005], undefined, 10, STEEL).box('scrap', [0.24, 0.1, 0.13], [0, HIP.y + 0.01, HIP.z], undefined, WORN).box('scrap', [0.1, 0.13, 0.07], [0.01, HIP.y - 0.01, 0.055], [0.12, 0, 0.03], RUST); for (const s of [-1, 1]) kit.rod('scrap', [0.062, 0.062, 0.08], [s * HIP.x, HIP.y, HIP.z], [0, 0, Math.PI / 2], 9, STEEL).rod('scrap', [0.027, 0.027, 0.11], [s * HIP.x, HIP.y, HIP.z], [0, 0, Math.PI / 2], 6, OILY)
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r() * 0.3; kit.cord('pallor', [[Math.sin(a) * 0.12, -0.31, Math.cos(a) * 0.095], [Math.sin(a) * 0.135, -0.36, Math.cos(a) * 0.115], [Math.sin(a) * 0.125, -0.39 - r() * 0.07, Math.cos(a) * 0.11]], 0.008 + r() * 0.006, i % 3 ? RAW : SORE, 4) }
  return { trunk: kit.build(), tail: [] as Parts }
}

function arms() {
  // Its own. Too long, and nothing on it but the arm.
  const upper = new Joiner(941), fore = new Joiner(947), elbow = new Joiner(953), stub = new Joiner(967), brace = new Joiner(971), knuckle = new Joiner(977)
  upper.between('pallor', [0, -0.49, 0], [0, 0.49, 0], 0.052, 8, 0.043, PALE).shape('pallor', lump(0.062, 1, 3.4, 1), [0.006, -0.14, 0.012], undefined, PALE).shape('pallor', lump(0.056, 0.9, 3.2, 1), [-0.008, 0.08, -0.012], undefined, PALE); stitched(upper, [[0.03, 0.34, 0.048], [0.024, 0.2, 0.054], [-0.012, 0.06, 0.054]], [0, 0, 1], 0.035); upper.ring('pallor', 0.056, 0.006, [0, 0.02, 0], [Math.PI / 2, 0, 0], 9, SORE)
  fore.between('pallor', [0, -0.49, 0], [0, 0.5, 0], 0.045, 8, 0.03, PALE).shape('pallor', lump(0.054, 1, 3.6, 0.95), [0.004, -0.2, 0.006], undefined, PALE); for (let i = 0; i < 4; i++) fore.between('plain', [-0.022 + i * 0.014, -0.3 + i * 0.05, 0.044 - i * 0.002], [0.016 - i * 0.009, 0.12 + i * 0.09, 0.039 - i * 0.002], 0.0036, 3, 0.0036, [0.36, 0.3, 0.42]); for (let i = 0; i < 4; i++) fore.rod('plain', [0.007, 0.007, 0.012], [0.028, -0.14 + i * 0.09, 0.03], [1.2, 0, -0.8], 6, STEEL); fore.box('scrap', [0.085, 0.032, 0.085], [0, 0.4, 0], [0, 0.4, 0], WORN)
  elbow.shape('pallor', lump(0.051, 1, 1.05, 1, 2), [0, 0, 0], undefined, PALE).shape('pallor', lump(0.032, 1, 1, 1, 0), [0, -0.004, -0.04], undefined, PALE)
  // Theirs. Two rails and a ram, and a hose somebody meant to clip down.
  for (const s of [-1, 1]) stub.box('scrap', [0.022, 0.96, 0.07], [s * 0.052, 0, 0], undefined, s > 0 ? STEEL : WORN); ram(stub, [0, -0.4, 0.05], [0, 0.4, 0.045], 0.032); stub.box('scrap', [0.13, 0.05, 0.09], [0, 0.18, 0], undefined, RUST).box('scrap', [0.13, 0.05, 0.09], [0, -0.24, 0], undefined, STEEL).cord('plain', [[0.07, -0.42, -0.02], [0.13, -0.18, -0.05], [0.11, 0.12, -0.06], [0.07, 0.42, -0.02]], 0.013, WIRES[1], 5).cord('plain', [[-0.06, -0.4, -0.03], [-0.1, -0.1, -0.06], [-0.07, 0.4, -0.03]], 0.009, WIRES[0], 5); for (const y of [-0.24, 0.18]) for (const s of [-1, 1]) stub.rod('plain', [0.012, 0.012, 0.014], [s * 0.07, y, 0.02], [0, 0, Math.PI / 2], 6, OILY)
  // The lower half is a box with a saw in it
  brace.box('scrap', [0.12, 0.7, 0.13], [0, 0.1, 0], undefined, STEEL).box('scrap', [0.126, 0.08, 0.136], [0, 0.4, 0], undefined, RUST).box('scrap', [0.1, 0.3, 0.1], [0, -0.36, 0], undefined, OILY).box('plain', [0.018, 0.62, 0.004], [0, 0.12, 0.067], undefined, BLACK).box('scrap', [0.14, 0.17, 0.08], [0, -0.1, -0.08], undefined, YELLOW)
  for (const s of [-1, 1]) { ram(brace, [s * 0.08, -0.32, 0.01], [s * 0.084, 0.4, 0.02], 0.02, 0.5); for (let i = 0; i < 5; i++) brace.box('plain', [0.004, 0.012, 0.055], [s * 0.0615, -0.03 + i * 0.03, 0.02], undefined, BLACK) } brace.rod('scrap', [0.022, 0.026, 0.14], [0.045, -0.02, -0.13], [-0.9, 0, 0.2], 7, RUST).cord('plain', [[-0.05, -0.18, -0.1], [-0.12, 0.05, -0.09], [-0.08, 0.36, -0.05]], 0.011, WIRES[2], 5)
  knuckle.rod('scrap', [0.078, 0.078, 0.1], [0, 0, 0], [0, 0, Math.PI / 2], 9, WORN).rod('scrap', [0.034, 0.034, 0.16], [0, 0, 0], [0, 0, Math.PI / 2], 6, OILY).box('scrap', [0.06, 0.12, 0.05], [0, 0, -0.06], [0.2, 0, 0], RUST)
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build(), stub: stub.build(), brace: brace.build(), knuckle: knuckle.build() }
}

/** Long, and it has been biting them */
export const LONG_FINGERS = [{ x: -0.052, z: -0.052, turn: 0.22, size: 1.05 }, { x: -0.018, z: -0.068, turn: 0.07, size: 1.24 }, { x: 0.018, z: -0.068, turn: -0.06, size: 1.27 }, { x: 0.051, z: -0.052, turn: -0.2, size: 1.12 }] as const
function hands() {
  const palm = new Joiner(983), finger = new Joiner(991), claw = new Joiner(997), half = new Joiner(1009), bar = new Joiner(1013), wrist = new Joiner(1019)
  palm.shape('pallor', lump(0.064, 1.0, 0.36, 1.12), [0, 0, -0.005], undefined, PALE).shape('pallor', lump(0.036, 1.1, 0.8, 1.7), [0, 0, 0.066], undefined, PALE).shape('pallor', lump(0.028, 1, 0.7, 1.3, 0), [0.046, -0.008, 0.02], undefined, SORE); for (const { x, z } of LONG_FINGERS) palm.shape('pallor', lump(0.0145, 1, 0.9, 1.1, 0), [x, 0.012, z + 0.006], undefined, SORE).between('pallor', [x, 0.02, z + 0.004], [x * 0.4, 0.019, 0.05], 0.004, 3, 0.004, GREY); palm.box('scrap', [0.09, 0.055, 0.034], [0, 0, 0.12], undefined, WORN)
  finger.between('pallor', [0, 0, 0.008], [0, 0, -0.152], 0.0145, 6, 0.0125, PALE).shape('pallor', lump(0.0148, 1, 1, 1.2, 0), [0, 0.001, -0.15], undefined, SORE)
  claw.between('pallor', [0, 0, 0.004], [0, 0, -0.1], 0.0125, 6, 0.0088, PALE); const nail = new ConeGeometry(0.0085, 0.052, 4, 1); nail.rotateX(-Math.PI / 2); nail.scale(1, 0.55, 1); claw.shape('plain', nail, [0, 0.005, -0.112], [-0.14, 0, 0], [0.22, 0.16, 0.13])
  // Half of the other hand, on +x: a jaw plate, two prongs, and a ram to throw it open. It is hinged where it meets the arm.
  half.box('scrap', [0.042, 0.11, 0.24], [0.036, 0, -0.03], undefined, STEEL).box('scrap', [0.05, 0.116, 0.05], [0.036, 0, 0.09], undefined, RUST).box('scrap', [0.012, 0.074, 0.16], [0.062, 0, -0.03], undefined, WORN); for (const y of [-0.032, 0.032]) { half.box('scrap', [0.03, 0.034, 0.15], [0.038, y, -0.21], [0, 0.1, 0], y > 0 ? WORN : STEEL).shape('scrap', new ConeGeometry(0.02, 0.12, 4, 1).rotateX(-Math.PI / 2), [0.026, y, -0.33], [0, 0.2, 0], OILY).rod('plain', [0.009, 0.009, 0.05], [0.038, y, -0.145], undefined, 6, OILY) } half.box('plain', [0.006, 0.09, 0.2], [0.0145, 0, -0.03], undefined, BLACK)
  ram(half, [0.075, 0.0, 0.12], [0.072, 0, -0.07], 0.015)
  // The bar the chain goes round, pointing down -Z from where it lives. The chain is drawn on its own, since it moves.
  bar.box('scrap', [0.013, 0.078, 0.94], [0, 0, -0.47], undefined, WORN).rod('scrap', [0.039, 0.039, 0.013], [0, 0, -0.94], [0, 0, Math.PI / 2], 12, WORN).rod('scrap', [0.05, 0.05, 0.05], [0, 0, 0], [0, 0, Math.PI / 2], 10, OILY).rod('plain', [0.012, 0.012, 0.02], [0, 0, -0.94], [0, 0, Math.PI / 2], 6, OILY); for (let i = 0; i < 5; i++) bar.box('plain', [0.0145, 0.022, 0.07], [0, 0, -0.2 - i * 0.14], undefined, OILY); for (const [z, y, w] of [[-0.35, 0.01, 0.12], [-0.66, -0.012, 0.18], [-0.82, 0.014, 0.08]] as const) bar.box('flesh', [0.0148, 0.036, w], [0, y, z], undefined, [0.3, 0.06, 0.05])
  wrist.rod('scrap', [0.062, 0.062, 0.05], [0, 0, 0.13], [Math.PI / 2, 0, 0], 9, STEEL).box('scrap', [0.06, 0.1, 0.09], [0, 0, 0.09], undefined, OILY); for (const s of [-1, 1]) wrist.rod('scrap', [0.018, 0.018, 0.13], [s * 0.05, 0, 0.1], undefined, 6, RUST)
  return { palm: palm.build(), finger: finger.build(), claw: claw.build(), half: half.build(), gun: bar.build(), wrist: wrist.build() }
}

/** Both halves of a leg, a metre long each like an arm, so they can be stretched to fit, and a foot, flat on the floor with its toes out along +Z */
function legs() {
  const thigh = new Joiner(1021), shin = new Joiner(1031), knee = new Joiner(1033), foot = new Joiner(1039)
  for (const s of [-1, 1]) thigh.box('scrap', [0.026, 0.94, 0.11], [s * 0.05, 0, 0], undefined, s > 0 ? STEEL : WORN); ram(thigh, [0, 0.44, -0.075], [0, -0.42, -0.075], 0.036, 0.5); ram(thigh, [0, 0.4, 0.07], [0, -0.44, 0.06], 0.026, 0.6); thigh.box('scrap', [0.13, 0.17, 0.12], [0, 0.22, 0], undefined, RUST).box('scrap', [0.1, 0.4, 0.07], [0, -0.1, 0.01], undefined, OILY).box('scrap', [0.012, 0.3, 0.13], [0.07, 0.02, 0], undefined, YELLOW).cord('plain', [[0.05, 0.45, 0.05], [0.12, 0.2, 0.1], [0.11, -0.2, 0.09], [0.04, -0.46, 0.05]], 0.014, WIRES[1], 5).cord('plain', [[-0.05, 0.45, 0.03], [-0.12, 0.1, 0.08], [-0.05, -0.45, 0.05]], 0.011, WIRES[0], 5)
  shin.box('scrap', [0.075, 0.96, 0.075], [0, 0, 0.012], undefined, STEEL).box('scrap', [0.1, 0.3, 0.1], [0, 0.3, 0.01], undefined, WORN); ram(shin, [0, 0.42, -0.085], [0, -0.42, -0.05], 0.034, 0.46); for (const s of [-1, 1]) ram(shin, [s * 0.058, 0.16, 0.03], [s * 0.05, -0.44, 0.02], 0.018, 0.55); shin.box('scrap', [0.09, 0.06, 0.09], [0, -0.3, 0.01], undefined, RUST).cord('plain', [[0.04, 0.45, -0.06], [0.1, 0.2, -0.1], [0.06, -0.2, -0.1], [0.03, -0.44, -0.04]], 0.012, WIRES[2], 5)
  knee.rod('scrap', [0.066, 0.066, 0.13], [0, 0, 0], [0, 0, Math.PI / 2], 9, WORN).rod('scrap', [0.028, 0.028, 0.17], [0, 0, 0], [0, 0, Math.PI / 2], 6, OILY).box('scrap', [0.08, 0.11, 0.03], [0, 0.0, 0.066], [0.1, 0, 0], RUST)
  // A heel, two toes and a spike. None of it was meant to be stood on.
  foot.rod('scrap', [0.045, 0.045, 0.1], [0, 0.075, 0], [0, 0, Math.PI / 2], 8, STEEL).box('scrap', [0.09, 0.05, 0.16], [0, 0.034, 0.015], undefined, WORN).box('scrap', [0.07, 0.022, 0.07], [0, 0.011, -0.095], [0.1, 0, 0], RUST); for (const s of [-1, 1]) foot.box('scrap', [0.044, 0.036, 0.15], [s * 0.034, 0.022, 0.145], [0.06, s * 0.16, 0], STEEL).shape('scrap', new ConeGeometry(0.021, 0.08, 4, 1).rotateX(Math.PI / 2), [s * 0.049, 0.016, 0.25], [0.12, s * 0.16, 0], OILY).box('scrap', [0.05, 0.012, 0.09], [s * 0.034, 0.046, 0.12], [0.1, s * 0.16, 0], RUST); ram(foot, [0, 0.12, -0.05], [0, 0.03, 0.1], 0.015, 0.5)
  return { thigh: thigh.build(), shin: shin.build(), knee: knee.build(), foot: foot.build() }
}
export type SubjectPart = MonsterPart | 'stub' | 'brace' | 'knuckle' | 'half' | 'gun' | 'wrist' | 'thigh' | 'shin' | 'knee' | 'foot'
let built: Record<SubjectPart, Parts> | null = null
export const subjectParts = () => built ??= { ...head(), ...trunk(), ...arms(), ...hands(), ...legs() }

/** Where one tooth is, `far` of the way round the chain, in the bar's own metres: how high, how far along, and which way it points */
export const CHAIN = { long: 0.94, r: 0.041, teeth: 34 }
export function toothAt(far: number, out: { y: number; z: number; turn: number }) {
  const { long, r } = CHAIN, round = Math.PI * r, whole = long * 2 + round * 2; let d = (far - Math.floor(far)) * whole
  if (d < long) { out.y = r; out.z = -d; out.turn = 0 } else if ((d -= long) < round) { const a = d / r; out.y = Math.cos(a) * r; out.z = -long - Math.sin(a) * r; out.turn = -a } else if ((d -= round) < long) { out.y = -r; out.z = -long + d; out.turn = -Math.PI } else { const a = (d - long) / r; out.y = -Math.cos(a) * r; out.z = Math.sin(a) * r; out.turn = -Math.PI - a }
  return out
}
