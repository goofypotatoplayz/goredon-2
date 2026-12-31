import { ConeGeometry } from 'three'
import { bearHead } from './bear'
import { dice } from './cargoTextures'
import { COPPER, DARK, frayed, LAGGING, STEEL } from './jackpot'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'

/**
 * THE GANTRY. It moved the machines about in the arcade: an open cage as tall as a door with a rail across the top and a hook
 * still on it, two crane booms, and the head of the biggest teddy bear in the building looking out over the lot (src/lib/bear.ts).
 * Nothing in it is painted any more. Faces +Z, and is hung together the same way as all the others.
 */
type V = readonly [number, number, number]
const RUST: V = [0.98, 0.62, 0.42], RAW: V = [0.86, 0.8, 0.76], BLACK: V = [0.04, 0.036, 0.04], WARN: V = [0.95, 0.66, 0.12]
/** Where the neon hangs: the middle of it, and how crooked */
export const NEON = { at: [0.02, 0.03, 0.375] as V, wide: 0.6, tall: 0.25, roll: 0.09, lean: 0.07 } as const

const HALF = { x: 0.36, z: 0.25, low: -0.52, high: 0.44 }
function trunk() {
  const kit = new Joiner(619), tail = new Joiner(631), r = dice(641), { x, z, low, high } = HALF, mid = (low + high) / 2
  // Angle iron, all of it bent, and riveted back on wherever it would reach
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lean = sx * sz * 0.022; kit.box('scrap', [0.05, high - low, 0.014], [sx * x, mid, sz * z], [lean, 0, lean], RUST).box('scrap', [0.014, high - low, 0.05], [sx * (x + 0.018), mid, sz * (z - 0.018)], [lean, 0, lean], RUST) }
  for (const [i, y] of [low, low + 0.33, high - 0.3, high].entries()) { for (const s of [-1, 1]) if (i !== 2 || s < 0) kit.box('scrap', [x * 2 + 0.05, 0.036, 0.02], [0, y, s * z], [0, 0, i === 1 ? s * 0.03 : 0], RAW); for (const s of [-1, 1]) kit.box('scrap', [0.02, 0.036, z * 2], [s * x, y, 0], [i === 1 ? 0.05 : 0, 0, 0], RAW) }
  for (const s of [-1, 1]) { kit.between('scrap', [s * x, low, -z], [s * x, low + 0.33, z], 0.011, 4, 0.011, DARK).between('scrap', [s * x, low + 0.33, z], [s * x, high, -z], 0.011, 4, 0.011, DARK) }
  kit.between('scrap', [-x, low, -z], [x, high - 0.3, -z], 0.011, 4, 0.011, DARK).between('scrap', [x, low, -z], [-x, high - 0.3, -z], 0.011, 4, 0.011, DARK)
  // The beam it is named after: wider than he is, with a stop on each end
  kit.box('scrap', [1.16, 0.022, 0.13], [0, high + 0.1, 0], undefined, WARN).box('scrap', [1.16, 0.022, 0.13], [0, high + 0.01, 0], undefined, WARN).box('scrap', [1.12, 0.08, 0.02], [0, high + 0.055, 0], undefined, RUST)
  for (const s of [-1, 1]) kit.box('scrap', [0.03, 0.15, 0.17], [s * 0.58, high + 0.055, 0], undefined, DARK).box('scrap', [0.1, 0.16, 0.024], [s * 0.4, high + 0.05, 0.072], [0, 0, s * 0.5], DARK)
  // The trolley, two sheaves, and a hook nobody ever took down
  kit.box('scrap', [0.2, 0.05, 0.2], [-0.1, high - 0.045, 0], [0, 0, 0.04], DARK); for (const s of [-1, 1]) kit.rod('scrap', [0.045, 0.045, 0.024], [-0.1 + s * 0.055, high - 0.045, 0.11], [Math.PI / 2, 0, 0], 9, RAW)
  for (const s of [-1, 1]) kit.cord('plain', [[-0.1 + s * 0.03, high - 0.06, 0], [-0.1 + s * 0.026, high - 0.24, 0.01], [-0.095 + s * 0.012, high - 0.38, 0.01]], 0.0055, BLACK, 4)
  kit.box('scrap', [0.065, 0.09, 0.05], [-0.095, high - 0.42, 0.01], undefined, WARN).cord('scrap', [[-0.095, high - 0.46, 0.01], [-0.095, high - 0.52, 0.01], [-0.055, high - 0.57, 0.01], [-0.02, high - 0.53, 0.01], [-0.03, high - 0.49, 0.01]], 0.015, RAW, 6)
  // A motor, its drum, and the one belt that is left
  kit.rod('scrap', [0.11, 0.11, 0.26], [0.08, low + 0.14, -0.03], [0, 0, Math.PI / 2], 10, DARK); for (let i = 0; i < 5; i++) kit.ring('scrap', 0.114, 0.006, [-0.02 + i * 0.05, low + 0.14, -0.03], [0, Math.PI / 2, 0], 10, RAW)
  kit.rod('scrap', [0.07, 0.07, 0.05], [-0.17, low + 0.16, 0.0], [0, 0, Math.PI / 2], 9, RUST).cord('plain', [[-0.17, low + 0.23, 0.0], [-0.17, 0.0, 0.05], [-0.14, high - 0.1, 0.05]], 0.012, BLACK, 4)
  kit.box('scrap', [0.22, 0.16, 0.13], [-0.18, low + 0.43, -0.12], [0, 0, -0.05], RUST).box('plain', [0.18, 0.12, 0.01], [-0.18, low + 0.43, -0.053], [0, 0, -0.05], BLACK); for (let i = 0; i < 6; i++) kit.cord('plain', [[-0.25 + i * 0.027, low + 0.4, -0.05], [-0.2 + i * 0.03, low + 0.28, 0.06 + r() * 0.05], [-0.1 + r() * 0.2, low + 0.05, 0.05 + r() * 0.1]], 0.0058, LAGGING[i % LAGGING.length], 4)
  // Straps for the neon
  for (const s of [-1, 1]) kit.box('scrap', [0.022, 0.42, 0.014], [s * 0.21, 0.06, z + 0.05], [0.06, 0, s * 0.05], RAW).between('scrap', [s * 0.21, 0.2, z], [s * 0.21, 0.2, z + 0.06], 0.01, 5, 0.01, DARK)
  // Slewing rings, where the booms go on
  for (const s of [-1, 1]) kit.rod('scrap', [0.11, 0.11, 0.05], [s * (x + 0.06), 0.2, -0.02], [0, 0, Math.PI / 2], 10, RUST).rod('scrap', [0.085, 0.085, 0.07], [s * (x + 0.12), 0.2, -0.02], [0, 0, Math.PI / 2], 10, RAW).rod('scrap', [0.035, 0.035, 0.16], [s * (x + 0.12), 0.2, -0.02], [0, 0, Math.PI / 2], 6, WARN).between('scrap', [s * 0.42, high, 0.02], [s * (x + 0.1), 0.26, -0.02], 0.014, 5, 0.014, DARK)
  // What it left the floor with instead of legs
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + r() * 0.35, inner = i % 3 === 0 ? 0.3 : 0.86; frayed(tail, r, [Math.sin(a) * x * inner, -0.0, 0.12 + Math.cos(a) * z * inner], 0.42 + r() * 0.75, 0.006 + r() * 0.0075, LAGGING[i % LAGGING.length], 0.06 + r() * 0.16, a) }
  tail.rod('scrap', [0.032, 0.026, 0.34], [-0.12, -0.12, 0.08], [0.16, 0, -0.12], 6, RAW).cord('scrap', [[0.15, 0, 0.1], [0.19, -0.3, 0.16], [0.07, -0.55, 0.1], [0.1, -0.78, 0.06]], 0.02, DARK, 6)
  return { trunk: kit.build(), tail: tail.build() }
}

function arm() {
  const upper = new Joiner(643), fore = new Joiner(647), elbow = new Joiner(653)
  /** Three chords and not four, so it is a triangle from the end */
  const boom = (kit: Joiner, w: number) => {
    const at = [[0, w], [-w, -w * 0.6], [w, -w * 0.6]]
    for (const [px, pz] of at) kit.rod('scrap', [0.012, 0.012, 0.94], [px, 0, pz], undefined, 5, RUST)
    for (let i = 0; i < 6; i++) for (const [n, [ax, az]] of at.entries()) { const [bx, bz] = at[(n + 1) % 3], y = -0.43 + i * 0.143; kit.between('scrap', [ax, i % 2 ? y : y + 0.143, az], [bx, i % 2 ? y + 0.143 : y, bz], 0.0065, 3, 0.0065, RAW) }
    for (const y of [-0.45, 0.45]) kit.rod('scrap', [w * 1.5, w * 1.5, 0.06], [0, y, 0], undefined, 6, DARK)
  }
  boom(upper, 0.062); boom(fore, 0.05)
  // Rams, one outside each boom, and hoses that have split
  upper.rod('scrap', [0.03, 0.03, 0.46], [0, -0.16, 0.105], undefined, 7, WARN).rod('plain', [0.014, 0.014, 0.46], [0, 0.24, 0.105], undefined, 6, [0.5, 0.48, 0.46]).cord('plain', [[0.05, -0.46, -0.04], [0.11, -0.12, -0.06], [0.08, 0.2, -0.06], [0.04, 0.48, -0.02]], 0.013, LAGGING[1], 5)
  fore.rod('scrap', [0.024, 0.024, 0.4], [0, 0.18, -0.08], undefined, 7, WARN).rod('plain', [0.011, 0.011, 0.44], [0, -0.2, -0.08], undefined, 6, [0.5, 0.48, 0.46]); for (const s of [-1, 1]) fore.cord('plain', [[s * 0.02, -0.48, 0.05], [s * 0.075, -0.12, 0.07], [s * 0.06, 0.2, 0.06], [s * 0.02, 0.48, 0.02]], 0.008, s > 0 ? COPPER : LAGGING[3], 4)
  elbow.rod('scrap', [0.1, 0.1, 0.05], [0, 0, 0], [0, 0, Math.PI / 2], 8, RUST).rod('scrap', [0.06, 0.06, 0.15], [0, 0, 0], [0, 0, Math.PI / 2], 6, DARK).rod('scrap', [0.024, 0.024, 0.2], [0, 0, 0], [0, 0, Math.PI / 2], 5, WARN)
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build() }
}

export const GRABS = [{ x: -0.092, z: -0.07, turn: 0.34, size: 1.15 }, { x: -0.05, z: -0.1, turn: 0.13, size: 1.3 }, { x: 0.05, z: -0.1, turn: -0.13, size: 1.3 }, { x: 0.092, z: -0.07, turn: -0.34, size: 1.15 }] as const
function hand() {
  const palm = new Joiner(659), half = new Joiner(661), finger = new Joiner(673), claw = new Joiner(677), joint = 0.15
  // What stays put when it opens: the wrist, the coil, and the ends of all that copper
  palm.rod('scrap', [0.05, 0.056, 0.08], [0, 0, 0.085], [Math.PI / 2, 0, 0], 7, DARK).rod('scrap', [0.03, 0.03, 0.19], [0, 0, 0.045], [0, 0, Math.PI / 2], 6, WARN)
  for (let i = 0; i < 5; i++) palm.ring('plain', 0.024, 0.007, [0, 0, 0.03 - i * 0.017], undefined, 8, COPPER)
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, s = Math.sin(a), c = Math.cos(a); palm.cord('plain', [[s * 0.012, c * 0.012, 0.0], [s * 0.02, c * 0.02, -0.06], [s * 0.034, c * 0.03, -0.125 - (i % 3) * 0.012]], 0.0038, i % 2 ? COPPER : [0.8, 0.4, 0.18], 3) }
  // One side of it. The other is the same, looking in a mirror. It turns about its back edge.
  half.box('scrap', [0.06, 0.03, 0.155], [0.05, 0.012, -0.045], [0, 0.08, 0.2], RUST).box('scrap', [0.042, 0.012, 0.11], [0.056, 0.036, -0.045], [0, 0.08, 0.2], WARN).box('scrap', [0.014, 0.05, 0.14], [0.082, -0.006, -0.045], [0, 0.08, 0], RAW).box('plain', [0.01, 0.026, 0.13], [0.021, 0.002, -0.045], undefined, BLACK)
  for (const { x, z } of GRABS.slice(2)) half.rod('scrap', [0.023, 0.023, 0.042], [x, 0.004, z], [0, 0, Math.PI / 2], 6, DARK)
  for (const s of [-1, 1]) finger.between('scrap', [s * 0.016, 0, 0], [s * 0.01, 0, -joint], 0.0095, 5, 0.0075, RUST)
  finger.rod('scrap', [0.021, 0.021, 0.046], [0, 0, -joint], [0, 0, Math.PI / 2], 6, WARN).rod('plain', [0.006, 0.006, 0.1], [0, 0.022, -0.06], [Math.PI / 2, 0, 0], 5, RAW)
  const tip = new ConeGeometry(0.021, 0.2, 4, 3), at = tip.getAttribute('position'); tip.rotateY(Math.PI / 4); tip.scale(0.7, 1, 1.2); tip.rotateX(-Math.PI / 2); for (let i = 0; i < at.count; i++) { const d = 0.1 - at.getZ(i); at.setZ(i, -d); at.setY(i, at.getY(i) - d * d * 2.4) } tip.computeVertexNormals(); claw.shape('scrap', tip, [0, 0, 0], undefined, STEEL).box('scrap', [0.032, 0.026, 0.04], [0, 0, -0.014], undefined, DARK)
  return { palm: palm.build(), half: half.build(), finger: finger.build(), claw: claw.build() }
}
let built: Record<MonsterPart | 'half', Parts> | null = null
export const gantryParts = () => built ??= { ...bearHead(), ...trunk(), ...arm(), ...hand() }

// ---- The neon ------------------------------------------------------------------------------------
/** Letters bent out of tube, on a grid four across and six up. Each is a run of corners. */
const TUBES: Record<string, readonly (readonly (readonly [number, number])[])[]> = {
  O: [[[0, 0], [0, 6], [4, 6], [4, 0], [0, 0]]], U: [[[0, 6], [0, 0], [4, 0], [4, 6]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  F: [[[4, 6], [0, 6], [0, 0]], [[0, 3], [3, 3]]], R: [[[0, 0], [0, 6], [4, 6], [4, 3], [0, 3]], [[2, 3], [4, 0]]],
  D: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 1], [3, 0], [0, 0]]], E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
}
/** Every length of it: where it runs, and which of the two circuits it is on. The second one has a crack in it. */
export function neonTubes(): { at: V[]; cracked: boolean }[] {
  const out: { at: V[]; cracked: boolean }[] = [], line = (words: string, y: number, cracked: (letter: number) => boolean) => {
    const step = 5.4, k = 0.0145, wide = [...words].reduce((n, c) => n + (c === ' ' ? 2.6 : step), -1.4) * k; let x = -wide / 2, n = 0
    for (const c of words) { if (c === ' ') { x += 2.6 * k; continue } for (const run of TUBES[c]) out.push({ at: run.map(([a, b]): V => [x + a * k, y + b * k * 1.05, 0]), cracked: cracked(n) }); x += step * k; n++ }
  }
  line('OUT OF', 0.008, n => n === 1); line('ORDER', -0.1, n => n === 3 || n === 4)
  const w = NEON.wide / 2 - 0.02, h = NEON.tall / 2 - 0.018
  out.push({ at: [[-w, h, 0], [w * 0.36, h, 0]], cracked: false }, { at: [[w * 0.46, h, 0], [w, h, 0], [w, -h, 0]], cracked: true }, { at: [[-w, h, 0], [-w, -h, 0], [w * 0.8, -h, 0]], cracked: false })
  return out
}
