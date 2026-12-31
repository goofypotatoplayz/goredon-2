import { BoxGeometry, ConeGeometry, Euler, IcosahedronGeometry, Matrix4, Quaternion, SphereGeometry, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { noticeAt } from './arcadeSheets'
import { dice } from './cargoTextures'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'
import { Pix } from './pixels'

/**
 * JACKPOT. The claw machine that was in the middle of the arcade, until it was not. It wears its own cage: four rusted posts,
 * the rails, the claw, and three toys nobody ever won. On top is the skull of whatever used to wave people over. There are
 * no legs. There is only what it tore out of the floor when it left.
 *
 * Made of as few flat sides as will do, and painted a dot at a time, like everything else from in there. Faces +Z, in real
 * metres, and hung together the same way as Mr. Peanut.
 */
type V = readonly [number, number, number]
export const STEEL: V = [0.92, 0.86, 0.8], DARK: V = [0.36, 0.32, 0.31], BLACK: V = [0.05, 0.045, 0.05], PAINT: V = [0.86, 0.2, 0.15], TRIM: V = [0.92, 0.7, 0.22], SKULL: V = [1.16, 1.1, 0.98], TOOTH: V = [1.2, 1.12, 0.86]
/** Bare, and gone dull */
export const COPPER: V = [0.62, 0.27, 0.11]
export const LAGGING: readonly V[] = [COPPER, [0.09, 0.08, 0.085], COPPER, [0.42, 0.06, 0.045], COPPER, [0.1, 0.16, 0.34], [0.5, 0.38, 0.07]]
const TOYS: readonly V[] = [[1.1, 0.5, 0.72], [0.45, 0.85, 1.05], [0.62, 1.0, 0.42], [1.15, 0.8, 0.25]]

/** Steel that was painted once, a dot at a time: grey, then brown, then orange where it is coming off in flakes */
export function scrapSheet() {
  const p = new Pix(64, 64, '#a39a94'), r = dice(404)
  for (let i = 0; i < 900; i++) p.dot(r() * 64, r() * 64, r() < 0.5 ? '#8d837d' : '#b4aba3')
  const patch = (x: number, y: number, size: number) => { for (let i = 0; i < size * size * 3.2; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * size, k = d / size; p.dot((x + Math.cos(a) * d + 64) % 64, (y + Math.sin(a) * d * 0.8 + 64) % 64, k < 0.45 ? r() < 0.5 ? '#6a3a22' : '#7e4526' : k < 0.8 ? r() < 0.6 ? '#94552c' : '#a8693c' : '#8a6a56') } }
  for (let i = 0; i < 15; i++) patch(r() * 64, r() * 64, 3 + r() * 7)
  // Where it has run
  for (let i = 0; i < 18; i++) { const x = r() * 64, y = r() * 64, long = 4 + r() * 14; for (let k = 0; k < long; k++) p.dot(x, (y + k) % 64, '#7e4a2c', 0.75 - k / long * 0.6) }
  for (let i = 0; i < 8; i++) { const x = r() * 60, y = r() * 60; p.line(x, y, x + 3 + r() * 5, y + r() * 4 - 2, '#cfc8c0') }
  return p
}
export const ico = (r: number, detail: 0 | 1 = 1, sx = 1, sy = 1, sz = 1) => { const s = new IcosahedronGeometry(r, detail); s.scale(sx, sy, sz); return s }

/** Where the bulbs in its eyes are, and how many of them still work */
export const LEDS: readonly { at: V; /** Seconds out of step with the rest */ late: number; dead?: boolean }[] = [-1, 1].flatMap(side => [[0, 0], [1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]].map(([x, y], i) => ({ at: [side * 0.066 + x * 0.0165, 0.012 + y * 0.0165, 0.139 - Math.abs(x) * 0.002] as V, late: i * 0.37 + (side > 0 ? 1.9 : 0), dead: side > 0 ? i === 2 || i === 3 : i === 5 })))
/** The sign, on the front of the cage: the middle of it, and how far over it is hanging */
export const PLACARD = { at: [0.015, 0.0, 0.345] as V, wide: 0.58, tall: 0.2175, roll: -0.075, lean: 0.05 } as const

function buildHead() {
  const shell = new Joiner(401), works = new Joiner(407), jaw = new Joiner(409)
  // A brain-pan with corners on it, a brow, and cheeks
  const pan = new SphereGeometry(0.142, 8, 6); pan.scale(1, 0.98, 1.16); shell.shape('scrap', pan, [0, 0.075, -0.022], undefined, SKULL)
  shell.box('scrap', [0.236, 0.042, 0.05], [0, 0.062, 0.118], [-0.2, 0, 0], SKULL).box('scrap', [0.03, 0.07, 0.05], [0, 0.012, 0.128], [0.1, 0, 0], SKULL)
  for (const s of [-1, 1]) {
    shell.box('scrap', [0.03, 0.085, 0.07], [s * 0.118, 0.01, 0.1], [0, s * 0.3, s * 0.08], SKULL).box('scrap', [0.082, 0.03, 0.055], [s * 0.07, -0.046, 0.118], [0, s * 0.3, s * -0.16], SKULL).box('scrap', [0.032, 0.06, 0.09], [s * 0.112, -0.05, 0.045], [0.12, 0, s * -0.12], SKULL)
    // The hole each eye is at the bottom of
    works.box('plain', [0.076, 0.076, 0.02], [s * 0.066, 0.012, 0.122], undefined, BLACK).ring('scrap', 0.041, 0.008, [s * 0.066, 0.012, 0.136], undefined, 8, DARK)
    // Bolts through both temples, and the hinge
    works.rod('scrap', [0.026, 0.026, 0.05], [s * 0.142, 0.05, -0.01], [0, 0, Math.PI / 2], 6, DARK).rod('scrap', [0.02, 0.02, 0.03], [s * 0.128, -0.082, 0.0], [0, 0, Math.PI / 2], 6, DARK)
    works.cord('plain', [[s * 0.13, 0.05, -0.05], [s * 0.17, -0.03, -0.07], [s * 0.12, -0.14, -0.05], [s * 0.05, -0.24, -0.04]], 0.007, s > 0 ? COPPER : LAGGING[3], 4)
  }
  // No nose. A gap where one goes.
  works.box('plain', [0.03, 0.038, 0.01], [0, -0.03, 0.152], [0, 0, 0.785], BLACK)
  shell.box('scrap', [0.152, 0.03, 0.05], [0, -0.074, 0.112], undefined, SKULL)
  for (let i = 0; i < 7; i++) if (i !== 4) { const x = (i - 3) * 0.0205; shell.box('plain', [0.016, 0.034 - Math.abs(i - 3) * 0.002, 0.014], [x, -0.102, 0.132 - Math.abs(x) * 0.22], [0, x * -3, (i % 3 - 1) * 0.06], TOOTH) }
  // A plate riveted over whatever happened to it, a seam, and an aerial
  shell.box('scrap', [0.1, 0.075, 0.012], [-0.06, 0.158, 0.085], [-0.62, -0.32, 0.12], DARK); for (const [x, y] of [[-0.1, 0.13], [-0.03, 0.142], [-0.092, 0.19], [-0.026, 0.198]]) works.box('scrap', [0.013, 0.013, 0.012], [x, y, 0.112 - (y - 0.13) * 0.62], [-0.62, -0.32, 0.12], TRIM)
  works.between('scrap', [0.075, 0.19, -0.05], [0.1, 0.36, -0.08], 0.005, 4, 0.003, DARK).ball('plain', 0.013, [0.1, 0.365, -0.08], 5, [0.5, 0.05, 0.04])
  // Its neck: a pole, and everything that has to go down it
  works.rod('scrap', [0.036, 0.044, 0.24], [0, -0.18, -0.035], undefined, 6, DARK); for (const y of [-0.13, -0.18, -0.23]) works.rod('scrap', [0.056, 0.056, 0.02], [0, y, -0.035], undefined, 6, STEEL)
  works.box('scrap', [0.17, 0.05, 0.13], [0, -0.055, 0.02], undefined, DARK).box('plain', [0.13, 0.03, 0.07], [0, -0.092, 0.075], undefined, BLACK)
  // The jaw goes from its hinge to its chin, and has the bottom row in it
  for (const s of [-1, 1]) jaw.box('scrap', [0.022, 0.034, 0.13], [s * 0.106, -0.028, 0.062], [0.3, s * -0.2, 0], SKULL)
  jaw.box('scrap', [0.16, 0.046, 0.034], [0, -0.052, 0.128], [-0.12, 0, 0], SKULL).box('scrap', [0.07, 0.03, 0.03], [0, -0.078, 0.128], undefined, SKULL)
  for (let i = 0; i < 6; i++) if (i !== 1) { const x = (i - 2.5) * 0.0225; jaw.box('plain', [0.017, 0.03, 0.013], [x, -0.016, 0.134 - Math.abs(x) * 0.2], [0, x * -3, 0], TOOTH) }
  return { shell: shell.build(), works: works.build(), jaw: jaw.build() }
}

/** The cage. `y` 0 is the middle of it. */
const HALF = { x: 0.345, z: 0.285, low: -0.38, high: 0.4 }
/** One wire that used to go somewhere, coming apart at the end of it */
export function frayed(kit: Joiner, r: () => number, from: V, long: number, thick: number, tint: V, out: number, turn: number) {
  const bend = (k: number, wild: number): V => [from[0] + Math.sin(turn) * out * k * k + Math.sin(k * 5 + turn) * wild, from[1] - long * k, from[2] + Math.cos(turn) * out * k * k + Math.cos(k * 4 + turn * 2) * wild], end = bend(1, 0.02), was = bend(0.86, 0.02)
  kit.cord('plain', [bend(0, 0), bend(0.3, 0.02), bend(0.62, 0.03), was, end], thick, tint, 4)
  // Every strand in it going its own way
  for (let i = 0; i < 4; i++) { const a = r() * 6.3, w = 0.02 + r() * 0.04; kit.between('plain', end, [end[0] + Math.cos(a) * w, end[1] - 0.03 - r() * 0.06, end[2] + Math.sin(a) * w], 0.0026, 3, 0.0012, COPPER) }
}
function buildTrunk() {
  const trunk = new Joiner(419), tail = new Joiner(421), r = dice(433), { x, z, low, high } = HALF
  // Four posts, bent by whatever it got out through, and two frames for them to hold apart
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lean = sx * sz > 0 ? 0.012 : -0.018; trunk.box('scrap', [0.048, high - low, 0.048], [sx * x, (high + low) / 2, sz * z], [lean, 0, lean * 0.8], STEEL).box('scrap', [0.075, 0.06, 0.075], [sx * x, high, sz * z], undefined, DARK).box('scrap', [0.075, 0.06, 0.075], [sx * x, low, sz * z], undefined, DARK) }
  for (const y of [low, high]) { for (const s of [-1, 1]) trunk.box('scrap', [x * 2, 0.045, 0.045], [0, y, s * z], undefined, STEEL).box('scrap', [0.045, 0.045, z * 2], [s * x, y, 0], undefined, STEEL) }
  for (const s of [-1, 1]) { trunk.between('scrap', [s * x, low, -z], [s * x, high, z], 0.012, 4, 0.012, DARK); trunk.box('scrap', [0.022, 0.022, z * 2], [s * x, 0.16, 0], undefined, STEEL) }
  trunk.between('scrap', [-x, low, -z], [x, high, -z], 0.012, 4, 0.012, DARK).between('scrap', [x, low, -z], [-x, high, -z], 0.012, 4, 0.012, DARK)
  // The painted bit underneath, where the prizes came out, with most of the paint still on
  trunk.box('scrap', [x * 2 + 0.05, 0.17, z * 2 + 0.05], [0, low - 0.085, 0], undefined, PAINT).box('scrap', [x * 2 + 0.07, 0.026, z * 2 + 0.07], [0, low - 0.01, 0], undefined, TRIM).box('scrap', [x * 2 + 0.07, 0.022, z * 2 + 0.07], [0, low - 0.165, 0], undefined, TRIM)
  trunk.box('plain', [0.22, 0.1, 0.02], [-0.14, low - 0.085, z + 0.02], undefined, BLACK).box('scrap', [0.09, 0.09, 0.02], [0.2, low - 0.085, z + 0.024], undefined, DARK).box('plain', [0.012, 0.045, 0.01], [0.2, low - 0.075, z + 0.037], undefined, BLACK)
  // And the top, with a hole in the lid where its neck comes out
  trunk.box('scrap', [x * 2 + 0.05, 0.1, z * 2 + 0.05], [0, high + 0.07, 0], undefined, PAINT).box('scrap', [x * 2 + 0.07, 0.024, z * 2 + 0.07], [0, high + 0.125, 0], undefined, TRIM).rod('scrap', [0.07, 0.1, 0.06], [0, high + 0.16, -0.0], undefined, 6, DARK)
  // Rails, the trolley, and the claw, still hanging where it stopped
  for (const s of [-1, 1]) trunk.box('scrap', [x * 2, 0.02, 0.026], [0, high - 0.05, s * 0.09], undefined, STEEL)
  trunk.box('scrap', [0.13, 0.055, 0.24], [0.06, high - 0.075, 0], undefined, DARK).cord('plain', [[0.06, high - 0.1, 0], [0.065, high - 0.2, 0.01], [0.06, 0.13, 0]], 0.006, BLACK, 4).rod('scrap', [0.03, 0.036, 0.06], [0.06, 0.11, 0], undefined, 6, STEEL)
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, s = Math.sin(a), c = Math.cos(a); trunk.between('scrap', [0.06 + s * 0.02, 0.1, c * 0.02], [0.06 + s * 0.085, 0.03, c * 0.085], 0.008, 4, 0.008, STEEL).between('scrap', [0.06 + s * 0.085, 0.03, c * 0.085], [0.06 + s * 0.035, -0.055, c * 0.035], 0.008, 4, 0.003, STEEL) }
  // Nobody ever won these
  for (const [i, [tx, tz, size]] of ([[-0.17, 0.06, 0.085], [0.14, -0.1, 0.095], [0.18, 0.13, 0.07], [-0.05, -0.13, 0.08], [0.0, 0.12, 0.06]] as const).entries()) { const c = TOYS[i % 4], y = low + 0.05 + size * 0.6; trunk.shape('plain', ico(size, 1), [tx, y, tz], [r() * 2, r() * 3, 0], c).shape('plain', ico(size * 0.68, 1), [tx + 0.01, y + size * 1.1, tz + size * 0.3], undefined, c); for (const s of [-1, 1]) trunk.shape('plain', ico(size * 0.27, 0), [tx + s * size * 0.5, y + size * 1.62, tz + size * 0.25], undefined, c).box('plain', [0.014, 0.014, 0.01], [tx + s * size * 0.24, y + size * 1.2, tz + size * 0.95], undefined, BLACK) }
  // Straps for the sign, and a bolt at each corner of it
  for (const s of [-1, 1]) trunk.box('scrap', [0.03, 0.34, 0.02], [s * 0.2, 0, z + 0.03], [0, 0, s * 0.03], DARK).box('scrap', [0.03, 0.34, 0.012], [s * 0.2, 0, z + 0.044], [0, 0, 0.02], STEEL)
  // What its arms are bolted to
  for (const s of [-1, 1]) trunk.box('scrap', [0.13, 0.15, 0.17], [s * (x + 0.075), 0.2, -0.02], undefined, DARK).rod('scrap', [0.075, 0.075, 0.09], [s * (x + 0.16), 0.2, -0.02], [0, 0, Math.PI / 2], 8, STEEL).rod('scrap', [0.03, 0.03, 0.13], [s * (x + 0.16), 0.2, -0.02], [0, 0, Math.PI / 2], 6, TRIM).cord('plain', [[s * x * 0.7, high + 0.1, -0.1], [s * (x + 0.12), high + 0.08, -0.12], [s * (x + 0.17), 0.26, -0.08]], 0.011, LAGGING[s > 0 ? 3 : 1], 5)
  // Everything it was plugged into
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * 0.3, inner = i % 3 === 0 ? 0.35 : 0.82; frayed(tail, r, [Math.sin(a) * x * inner, 0.06, 0.12 + Math.cos(a) * z * inner], 0.34 + r() * 0.56, 0.0055 + r() * 0.006, LAGGING[i % LAGGING.length], 0.05 + r() * 0.12, a) }
  tail.rod('scrap', [0.05, 0.03, 0.2], [0.05, -0.02, 0.1], [0.1, 0, 0.12], 6, DARK).cord('plain', [[-0.1, 0.05, 0.1], [-0.13, -0.3, 0.02], [-0.02, -0.52, 0.12], [0.08, -0.36, 0.2], [0.02, -0.12, 0.2]], 0.012, LAGGING[1], 5)
  return { trunk: trunk.build(), tail: tail.build() }
}

/** Off a crane, near enough: four long bars, with zigzags in between, and a cable down the back */
function buildArm() {
  const upper = new Joiner(439), fore = new Joiner(443), elbow = new Joiner(449), boom = (kit: Joiner, w: number, tint: V) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box('scrap', [0.017, 0.94, 0.017], [x * w, 0, z * w], undefined, tint)
    for (let i = 0; i < 5; i++) { const y = -0.42 + i * 0.168, s = i % 2 ? 1 : -1; for (const z of [-1, 1]) kit.between('scrap', [-s * w, y, z * w], [s * w, y + 0.168, z * w], 0.006, 3, 0.006, STEEL); for (const x of [-1, 1]) kit.between('scrap', [x * w, y, s * w], [x * w, y + 0.168, -s * w], 0.006, 3, 0.006, STEEL) }
    for (const y of [-0.45, 0.45]) kit.box('scrap', [w * 2.7, 0.07, w * 2.7], [0, y, 0], undefined, DARK)
  }
  boom(upper, 0.05, TRIM); boom(fore, 0.04, TRIM)
  upper.rod('scrap', [0.022, 0.022, 0.5], [0, -0.14, 0.0], undefined, 6, DARK).rod('plain', [0.01, 0.01, 0.4], [0, 0.26, 0], undefined, 5, [0.3, 0.29, 0.28]).cord('plain', [[0.06, -0.48, -0.05], [0.09, -0.2, -0.08], [0.075, 0.12, -0.075], [0.05, 0.48, -0.03]], 0.012, LAGGING[1], 4)
  fore.cord('plain', [[0.03, -0.48, 0.04], [0.07, -0.15, 0.065], [0.055, 0.2, 0.06], [0.02, 0.48, 0.02]], 0.009, LAGGING[3], 4).cord('plain', [[-0.02, -0.48, -0.03], [-0.06, -0.1, -0.055], [-0.05, 0.22, -0.05], [-0.02, 0.48, -0.02]], 0.008, COPPER, 4)
  elbow.rod('scrap', [0.09, 0.09, 0.045], [0, 0, 0], [0, 0, Math.PI / 2], 9, STEEL).rod('scrap', [0.055, 0.055, 0.14], [0, 0, 0], [0, 0, Math.PI / 2], 6, DARK).rod('scrap', [0.022, 0.022, 0.18], [0, 0, 0], [0, 0, Math.PI / 2], 5, TRIM)
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build() }
}

export const REACHERS = [{ x: -0.104, z: -0.085, turn: 0.42, size: 1.05 }, { x: -0.062, z: -0.108, turn: 0.2, size: 1.22 }, { x: 0.062, z: -0.108, turn: -0.2, size: 1.22 }, { x: 0.104, z: -0.085, turn: -0.42, size: 1.05 }] as const
/** Where the wires come out: the split between the two halves of its hand, in the hand's own metres */
export const SPLIT: V = [0, 0.0, -0.1]
function buildHand() {
  const palm = new Joiner(457), finger = new Joiner(461), claw = new Joiner(463), joint = 0.15
  palm.rod('scrap', [0.044, 0.05, 0.07], [0, 0, 0.09], [Math.PI / 2, 0, 0], 6, DARK).box('scrap', [0.12, 0.045, 0.04], [0, 0, 0.055], undefined, STEEL)
  // Two halves of a hand, levered apart, and what was in it
  for (const s of [-1, 1]) {
    palm.box('scrap', [0.062, 0.034, 0.15], [s * 0.068, 0.004, -0.02], [0, s * -0.2, s * 0.24], STEEL).box('scrap', [0.05, 0.012, 0.1], [s * 0.07, 0.028, -0.02], [0, s * -0.2, s * 0.24], TRIM)
    palm.box('plain', [0.012, 0.022, 0.13], [s * 0.03, 0, -0.02], [0, s * -0.2, 0], BLACK)
    for (let i = 0; i < 4; i++) palm.cord('plain', [[s * 0.012, -0.008 + i * 0.006, 0.05], [s * (0.03 - i * 0.008), 0.014 - i * 0.008, -0.01], [s * (0.008 + i * 0.006), (i - 1.5) * 0.012, -0.075], [s * (0.012 + i * 0.012), (i - 1.5) * 0.02, -0.115 - i * 0.008]], 0.0042, i % 2 ? COPPER : [0.75, 0.36, 0.16], 3)
  }
  palm.ring('plain', 0.026, 0.009, [0, 0, 0.012], undefined, 8, COPPER).ring('plain', 0.026, 0.009, [0, 0, -0.012], undefined, 8, COPPER)
  for (const { x, z } of REACHERS) palm.rod('scrap', [0.022, 0.022, 0.04], [x, 0.004, z], [0, 0, Math.PI / 2], 6, DARK)
  palm.rod('scrap', [0.024, 0.024, 0.045], [0.1, -0.014, 0.03], [0, 0, Math.PI / 2], 6, DARK)
  for (const s of [-1, 1]) finger.box('scrap', [0.009, 0.026, joint - 0.012], [s * 0.014, 0, -joint / 2], undefined, STEEL)
  finger.rod('scrap', [0.02, 0.02, 0.044], [0, 0, -joint], [0, 0, Math.PI / 2], 6, TRIM).cord('plain', [[0, 0.018, 0], [0, 0.026, -joint / 2], [0, 0.018, -joint]], 0.004, COPPER, 3)
  // A prong off the claw that never picked anything up
  const tip = new ConeGeometry(0.02, 0.17, 4, 3), at = tip.getAttribute('position'); tip.rotateY(Math.PI / 4); tip.scale(0.8, 1, 1.15); tip.rotateX(-Math.PI / 2); for (let i = 0; i < at.count; i++) { const d = 0.085 - at.getZ(i); at.setZ(i, -d); at.setY(i, at.getY(i) - d * d * 1.9) } tip.computeVertexNormals(); claw.shape('scrap', tip, [0, 0, 0], undefined, STEEL).box('scrap', [0.03, 0.028, 0.036], [0, 0, -0.012], undefined, DARK)
  return { palm: palm.build(), finger: finger.build(), claw: claw.build() }
}
let built: Record<MonsterPart, Parts> | null = null
/** Built once, the first time anybody might have to look at one */
export const jackpotParts = (): Record<MonsterPart, Parts> => built ??= { ...buildHead(), ...buildTrunk(), ...buildArm(), ...buildHand() }

// ---- The one they sell ----------------------------------------------------------------------------
/** How tall it is, off its little stand */
export const TOY_TALL = 0.21
let toy: { parts: Parts; eyes: V[]; sign: { at: V; wide: number; tall: number } } | null = null
/** All of him, in tin, the size of a mug. Stands on nothing in particular, and faces +Z. */
export function toyParts() {
  if (toy) return toy
  const all = jackpotParts(), sorted = new Map<Parts[0]['skin'], BufferGeometry[]>(), k = 0.115, lay = (pieces: Parts, at: V, turn: V = [0, 0, 0], size: V = [1, 1, 1]) => {
    const place = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn, 'YXZ')), new Vector3(...size))
    for (const { skin, shape } of pieces) { const mine = shape.clone().applyMatrix4(place).scale(k, k, k); sorted.set(skin, [...(sorted.get(skin) ?? []), mine.index ? mine.toNonIndexed() : mine]) }
  }, put = (of: MonsterPart, at: V, turn?: V, size?: V) => lay(all[of], at, turn, size), HEAD = 0.86, wires = new Joiner(467), r = dice(479)
  put('trunk', [0, 0.02, 0]); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, at: V = [Math.sin(a) * 0.27, -0.48, Math.cos(a) * 0.22], mid: V = [at[0] * 1.15, -0.68, at[2] * 1.15], tint = i % 3 ? LAGGING[i % LAGGING.length] : COPPER; wires.between('plain', at, mid, 0.013, 3, 0.013, tint).between('plain', mid, [mid[0] + (r() - 0.5) * 0.12, -0.78 - r() * 0.16, mid[2] + (r() - 0.5) * 0.12], 0.013, 3, 0.004, COPPER) }
  // Nobody at the factory was going to do every strand
  lay(wires.build(), [0, 0, 0])
  // Its head is far too big for it, like they always are
  put('shell', [0, HEAD, 0.05], [0.1, 0, 0], [1.75, 1.75, 1.75]); put('works', [0, HEAD, 0.05], [0.1, 0, 0], [1.75, 1.75, 1.75]); put('jaw', [0, HEAD - 0.145, 0.05], [0.35, 0, 0], [1.75, 1.75, 1.75])
  for (const s of [-1, 1]) {
    const a = new Vector3(s * 0.52, 0.2, -0.02), b = new Vector3(s * 0.78, -0.02, 0.12), c = new Vector3(s * 0.66, s > 0 ? 0.42 : 0.08, 0.5), up = new Vector3(0, 1, 0)
    for (const [of, from, to] of [['upper', a, b], ['fore', b, c]] as const) { const way = to.clone().sub(from), e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(up, way.clone().normalize()), 'YXZ'); put(of, from.clone().lerp(to, 0.5).toArray() as unknown as V, [e.x, e.y, e.z], [1.35, way.length(), 1.35]) }
    put('elbow', b.toArray() as unknown as V, [0, 0, 0], [1.2, 1.2, 1.2])
    const turn: V = [s > 0 ? 0.5 : 0, Math.PI, 0], hand = new Matrix4().makeRotationFromEuler(new Euler(...turn, 'YXZ')); lay(all.palm.filter(p => p.skin !== 'plain'), c.toArray() as unknown as V, turn, [1.6, 1.6, 1.6])
    for (const f of REACHERS) { const at = new Vector3(f.x, 0.004, f.z).multiplyScalar(1.6).applyMatrix4(hand).add(c); put('finger', at.toArray() as unknown as V, [turn[0], turn[1] + f.turn, 0], [1.6, 1.6, 1.6]); at.add(new Vector3(0, 0, -0.15 * 1.6).applyEuler(new Euler(turn[0], turn[1] + f.turn, 0, 'YXZ'))); put('claw', at.toArray() as unknown as V, [turn[0] - 0.5, turn[1] + f.turn, 0], [1.6, 1.6, 1.6]) }
  }
  const eyes = [-1, 1].map((s): V => [s * 0.066 * 1.75 * k, (HEAD + 0.02) * k, (0.05 + 0.142 * 1.75) * k])
  return toy = { parts: [...sorted].map(([skin, shapes]) => ({ skin, shape: mergeGeometries(shapes) })), eyes, sign: { at: [0, 0.02 * k, (PLACARD.at[2] + 0.004) * k], wide: PLACARD.wide * k * 1.05, tall: PLACARD.tall * k * 1.05 } }
}
/** A flat piece with one of the notices on it, for anything that has to be lit */
export function placard(id: 'broken' | 'brokenOff', wide: number, tall: number) {
  const shape = new BoxGeometry(wide, tall, 0.012), uv = shape.getAttribute('uv'), [u0, u1, v0, v1] = noticeAt(id)
  // Only the front of it says anything
  for (let i = 0; i < uv.count; i++) { const front = i >= 16 && i < 20; uv.setXY(i, front ? u0 + (u1 - u0) * uv.getX(i) : u0 + (u1 - u0) * 0.008, front ? v0 + (v1 - v0) * uv.getY(i) : v0 + (v1 - v0) * 0.5) }
  return shape
}
/** Whether the sign is lit. It has a loose connection, and it knows when people are looking. */
export const lit = (t: number, charge = 0) => { const n = Math.sin(t * 2.3) + Math.sin(t * 5.9 + 1.3) + Math.sin(t * 0.7) * 0.8; return n > 1.35 - charge ? Math.sin(t * 57) > -0.1 : n > -1.6 }
/** How bright one bulb of an eye is: 0 to 1, and hardly ever 1 */
export const bulbAt = (t: number, late: number, charge = 0) => { const brown = 0.5 + 0.14 * Math.sin(t * 1.7 + late) + 0.06 * Math.sin(t * 13 + late * 5); return (Math.sin(t * 3.1 + late * 2.7) + Math.sin(t * 7.7 + late) > 1.5 ? (Math.sin(t * 63 + late) > 0.2 ? brown : 0.08) : brown) + charge * 0.6 }
