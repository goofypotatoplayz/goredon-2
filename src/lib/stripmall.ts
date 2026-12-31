import type { Color, Vector3 } from 'three'
import { dice as thrown } from './cargoTextures'
import { closeOff } from './outskirts'
import { DOWN_CARS, DOWN_GATES, DOWN_NEONS, DOWN_SPAWNS, DOWNTOWN, downtown } from './downtown'
import type { Solid } from './solids'
import { lightIn, Yard, type Mood, type Pen, type YardSkin } from './yard'

/**
 * THE STRIP MALL, and all of downtown round it (./downtown), at some point after midnight. Five shops in a row with a car park in
 * front of them, a road, and a block of flats across it with its fire escapes down. Two of the shops have a gate that anybody
 * in a hurry can pull down behind them. The cars are all alarmed, and so would you be.
 */
export const STREET = { x: 0, z: -1500, /** Half of it each way */ ...DOWNTOWN, /** What everybody stands on indoors, what is over their heads, and the roof */ kerb: 0.15, ceiling: 3.75, roof: 4.4, flats: 9.6 } as const
export const inStreet = (z: number) => z < -1400 && z > -1700
/** Sodium, fog, and not much of either */
export const MIDNIGHT: Mood = { sky: [0.42, 0.49, 0.68], ground: [0.3, 0.3, 0.36], sun: [0, 1, 0], bright: [0, 0, 0] }
type Triple = readonly [number, number, number]
type Pair = readonly [number, number]
const { kerb: K, ceiling: C, roof: R, flats: H } = STREET, yard = new Yard(STREET.x, STREET.z), dice = (seed: number) => thrown(Math.abs(Math.round(seed)) + 1)
const BACK = -14, FRONT = -2, DEEP = 0.12

// ---- The shops -----------------------------------------------------------------------------------
export interface Shop { id: 'laundry' | 'pawn' | 'store' | 'pizza' | 'empty'; name: string; x: Pair; brick: string; walls: YardSkin; tint: string; floor: YardSkin; under: string; /** What the sign over it is, and the tube in the window */ sign: string; ink: string; neon: string | null; light: Triple; flicker: number }
export const SHOPS: readonly Shop[] = [
  { id: 'laundry', name: 'SUDS-N-DUDS', x: [-25, -15], brick: '#8c8478', walls: 'tile', tint: '#a9bcb4', floor: 'vinyl', under: '#9aa39a', sign: '#d8e4e6', ink: '#1f5f86', neon: '#42c8ff', light: [0.85, 1.05, 1.05], flicker: 0.3 },
  { id: 'pawn', name: 'CASH 4 STUFF', x: [-15, -5], brick: '#7d7268', walls: 'planks', tint: '#8a6e4c', floor: 'vinyl', under: '#7c6a52', sign: '#e6cf5a', ink: '#7a1712', neon: '#ffb52e', light: [1.15, 0.85, 0.5], flicker: 0 },
  { id: 'store', name: 'NITE OWL MART', x: [-5, 5], brick: '#8c8478', walls: 'concrete', tint: '#c3c4b2', floor: 'tile', under: '#b4b7a8', sign: '#e8ead8', ink: '#1d6b3a', neon: '#ff3d5c', light: [1.12, 1.18, 1.05], flicker: 0 },
  { id: 'pizza', name: "SLICE O' HADES", x: [5, 15], brick: '#8a5a4a', walls: 'paper', tint: '#b0705a', floor: 'tile', under: '#a8674f', sign: '#c9321f', ink: '#fbe9c0', neon: '#ff5a2a', light: [1.25, 0.8, 0.5], flicker: 0 },
  { id: 'empty', name: 'FOR LEASE', x: [15, 25], brick: '#7a766e', walls: 'concrete', tint: '#8d897c', floor: 'concrete', under: '#77746b', sign: '#8f8d80', ink: '#4a4840', neon: null, light: [0.5, 0.52, 0.5], flicker: 0.9 },
]
/** A length of wall with brick on the outside of it and whatever the shop chose on the inside */
function front(a: number, b: number, y0: number, y1: number, z: number, out: 1 | -1, shop: Shop) {
  if (b - a < 0.01 || y1 - y0 < 0.01) return
  yard.solid({ x: (a + b) / 2, z, hx: (b - a) / 2, hz: DEEP, bottom: y0, top: y1 })
  yard.draw(pen => { const w = b - a, h = y1 - y0, m = (a + b) / 2, y = (y0 + y1) / 2; pen.stand(0, 0, 0).box('brick', [w, h, DEEP], [m, y, z + out * DEEP / 2], shop.brick, [0, 0, 0], out > 0 ? 'Z' : 'z', 1.1).box(shop.walls, [w, h, DEEP], [m, y, z - out * DEEP / 2], shop.tint, [0, 0, 0], out > 0 ? 'z' : 'Z', 1.1) })
}
/** Glass, for the drawing of it. The first and last are how far along, then its bottom and top. */
export const PANES: { x: Pair; y: Pair; z: number }[] = []
/** Where people come in, front and back */
export const DOORS = SHOPS.map(s => ({ front: (s.x[0] + s.x[1]) / 2, back: s.x[0] + (s.id === 'store' ? 7.6 : 2.4), half: 1.2, high: 2.75 }))
// The floor of all of it, and the pavement round the outside
yard.slab('concrete', '#8b8b86', [-29, 29], [0, K], [-19.5, 1.2], { every: 1.5 })
yard.draw(pen => { pen.stand(0, 0, 0).box('concrete', [58, 0.17, 0.2], [0, 0.085, 1.22], '#9a9a94', [0, 0, 0], 'b', 2); for (const s of SHOPS) pen.sheet(s.floor, [s.x[0] + 0.1, K + 0.006, FRONT], [9.8, 0, 0], [0, 0, BACK - FRONT], s.under, undefined, 0.9).sheet('padded', [s.x[0], C - 0.004, BACK], [10, 0, 0], [0, 0, FRONT - BACK], s.id === 'empty' ? '#5c5a52' : '#8b897c', undefined, 1.4) })
yard.slab('concrete', '#5a5a58', [-25.15, 25.15], [C, R], [BACK - 0.15, FRONT + 0.15], { every: 2 })
for (const [i, s] of SHOPS.entries()) {
  const [a, b] = s.x, d = DOORS[i], L = d.front - d.half, r = d.front + d.half
  for (const [p, q] of [[a, a + 0.5], [L - 0.4, L], [r, r + 0.4], [b - 0.5, b]]) front(p, q, 0, C, FRONT, 1, s)
  for (const [p, q] of [[a + 0.5, L - 0.4], [r + 0.4, b - 0.5]]) { front(p, q, 0, 0.75, FRONT, 1, s); front(p, q, 3, C, FRONT, 1, s); if (s.id === 'empty' && p > d.front) continue; if (s.id === 'empty') { yard.draw(pen => { for (let k = 0; k < 6; k++) pen.stand((p + q) / 2, 0.95 + k * 0.37, FRONT + 0.16).box('planks', [q - p + 0.3, 0.3, 0.04], [0, 0, 0], ['#7a6a4c', '#6a5c44'][k % 2], [0, 0, (k % 3 - 1) * 0.04]) }); yard.solid({ x: (p + q) / 2, z: FRONT, hx: (q - p) / 2, hz: 0.1, bottom: 0.75, top: 3 }) } else { PANES.push({ x: [p, q], y: [0.75, 3], z: FRONT }); yard.solid({ x: (p + q) / 2, z: FRONT, hx: (q - p) / 2, hz: 0.04, bottom: 0.75, top: 3 }) } ; yard.draw(pen => { pen.stand(0, 0, FRONT); for (const x of [p + 0.03, (p + q) / 2, q - 0.03]) pen.box('rust', [0.06, 2.25, 0.1], [x, 1.875, 0], '#8b8f8c'); for (const y of [0.78, 2.97]) pen.box('rust', [q - p, 0.06, 0.1], [(p + q) / 2, y, 0], '#8b8f8c') }) }
  front(L, r, d.high, C, FRONT, 1, s); yard.draw(pen => { pen.stand(0, 0, FRONT); for (const x of [L + 0.03, r - 0.03]) pen.box('rust', [0.07, d.high - K, 0.3], [x, (d.high + K) / 2, 0], '#7f8380'); pen.box('rust', [r - L, 0.07, 0.3], [d.front, d.high - 0.03, 0], '#7f8380') })
  // The back of it, with a way out to the bins
  front(a, d.back - 0.75, 0, C, BACK, -1, s); front(d.back + 0.75, b, 0, C, BACK, -1, s); front(d.back - 0.75, d.back + 0.75, 2.55, C, BACK, -1, s); yard.draw(pen => { pen.stand(d.back, 0, BACK); for (const x of [-0.73, 0.73]) pen.box('rust', [0.08, 2.4, 0.3], [x, 1.35, 0], '#5d6660'); pen.box('rust', [1.5, 0.08, 0.3], [0, 2.55, 0], '#5d6660').stand(d.back - 0.75, K, BACK - 0.12, 2.5).box('rust', [1.4, 2.35, 0.05], [0.7, 1.2, 0], '#4f5f5c') })
}
for (const [i, x] of [-25, -15, -5, 5, 15, 25].entries()) {
  const left = SHOPS[i - 1], right = SHOPS[i], side = (z0: number, z1: number, y0: number, y1: number) => { yard.solid({ x, z: (z0 + z1) / 2, hx: 0.12, hz: (z1 - z0) / 2, bottom: y0, top: y1 }); yard.draw(pen => { pen.stand(0, 0, 0).sheet(left ? left.walls : 'brick', [x - 0.12, y0, z0], [0, 0, z1 - z0], [0, y1 - y0, 0], left ? left.tint : '#8c8478', undefined, 1.1, [z0, y0]).sheet(right ? right.walls : 'brick', [x + 0.12, y0, z1], [0, 0, z0 - z1], [0, y1 - y0, 0], right ? right.tint : '#7a766e', undefined, 1.1, [-z1, y0]) }) }
  // Somebody has been through the wall between the pizza and the one that shut, and nobody has been round about it
  if (i === 4) { side(BACK, -10.2, 0, C); side(-8.4, FRONT, 0, C); side(-10.2, -8.4, 2.1, C); yard.draw(pen => { const k = dice(71); for (let n = 0; n < 16; n++) pen.stand(x + (k() - 0.3) * 1.6, K + 0.06, -9.3 + (k() - 0.5) * 2.2, k() * 6).box('brick', [0.24, 0.12, 0.12], [0, 0, 0], '#8a6a5c', [k(), 0, k()]); for (let n = 0; n < 9; n++) for (const z of [-10.2, -8.4]) pen.stand(x, K + 0.1 + n * 0.22, z).box('brick', [0.26, 0.11, 0.12 + (n % 3) * 0.08], [0, 0, 0], '#8a6a5c') }) } else side(BACK, FRONT, 0, C)
}
/** Along the front of all of them, to keep the rain off people looking at washing machines */
yard.slab('rust', '#5f6a6c', [-25.3, 25.3], [3.2, 3.36], [FRONT + 0.1, 0.9], { every: 1.6 }); yard.slab('rust', '#4d5557', [-25.3, 25.3], [3.12, 3.5], [0.88, 1], { every: 2 })
for (const x of [-24.6, -15, -5, 5, 15, 24.6]) yard.post('rust', '#6d7678', [x, K, 0.75], 0.08, 3.05, 8)
// Something to duck behind on the roof
yard.slab('brick', '#847a6e', [-25.15, 25.15], [R, R + 1.35], [FRONT - 0.15, FRONT + 0.15], { every: 2 }); for (const x of [25]) yard.slab('brick', '#847a6e', [x - 0.15, x + 0.15], [R, R + 0.6], [BACK, FRONT], { every: 2 }); yard.slab('brick', '#847a6e', [-25.15, 25.15], [R, R + 0.45], [BACK - 0.15, BACK + 0.15], { every: 2 })
/** What is keeping the milk cold. Middle of the top of each. */
export const ROOF_UNITS: readonly Triple[] = [[-20, R + 1.2, -9], [-10.6, R + 1.2, -6], [-7, R + 1.2, -11], [1.4, R + 1.2, -8.4], [10, R + 1.2, -10.6], [11.6, R + 1.2, -5.4], [20.4, R + 1.2, -8]]
for (const [i, [x, y, z]] of ROOF_UNITS.entries()) { yard.crate('rust', '#8b918c', [x, R, z], [1.9, 1.2, 1.7], { every: 0.9 }); yard.draw(pen => { pen.stand(x, y, z).rod('flat', [0, 0.004, 0], [0, 0.02, 0], 0.62, '#17191a', 14).rod('rust', [0, 0.02, 0], [0, 0.14, 0], 0.66, '#6b716c', 14, 0.66, false); for (let k = 0; k < 4; k++) pen.box('rust', [1.2, 0.02, 0.05], [0, 0.13, 0], '#7d837d', [0, k * Math.PI / 4, 0]); for (let k = 0; k < 7; k++) pen.box('flat', [1.6, 0.05, 0.02], [0, -1 + k * 0.13, 0.86], '#3a3f3d'); pen.rod('rust', [0.95, -0.9, 0.3], [1.5, -0.9, 0.3], 0.07, '#7a6a52', 6).rod('rust', [1.5, -0.9, 0.3], [1.5, -1.25, 0.3], 0.07, '#7a6a52', 6) }); if (i % 3 === 0) yard.crate('rust', '#7d837d', [x + 2.6, R, z + 0.6], [0.7, 0.9, 0.7]) }
/** The washing line of a sign that stands up on the roof, held up with scaffolding */
yard.solid({ x: 0, z: -3.4, hx: 6, hz: 0.12, bottom: R + 1.6, top: R + 3.8 }); yard.draw(pen => { pen.stand(0, 0, -3.4).box('rust', [12.2, 2.3, 0.2], [0, R + 2.7, 0], '#3c4042', [0, 0, 0], '', 2); for (const x of [-5.4, -1.8, 1.8, 5.4]) pen.rod('rust', [x, R, 0], [x, R + 1.6, 0], 0.06, '#55594f', 5).rod('rust', [x, R, -1.6], [x, R + 2.9, -0.1], 0.05, '#55594f', 5) })

// ---- What is in them -----------------------------------------------------------------------------
const machine = (x: number, z: number, yaw: number, tint: string, tall = 0.95) => { yard.crate('flat', tint, [x, K, z], [0.8, tall, 0.8], { yaw, every: 0.8 }); yard.draw(pen => { pen.stand(x, K, z, yaw); for (const y of tall > 1.2 ? [0.5, 1.45] : [0.46]) pen.rod('flat', [0, y, 0.4], [0, y, 0.44], 0.27, '#9ba3a4', 14).rod('flat', [0, y, 0.441], [0, y, 0.446], 0.21, '#10151a', 14); pen.box('flat', [0.7, 0.1, 0.02], [0, tall - 0.08, 0.405], '#4e5a62').box('flat', [0.1, 0.05, 0.03], [0.22, tall - 0.08, 0.41], '#d8b04a') }) }
for (let i = 0; i < 8; i++) machine(-24.45, -12.8 + i * 1.16, Math.PI / 2, i === 3 ? '#8f8a76' : '#c3c8c4'); for (let i = 0; i < 8; i++) machine(-15.6, -12.9 + i * 1.16, -Math.PI / 2, '#b3b9b4', 1.95)
for (let i = 0; i < 6; i++) for (const s of [-1, 1]) machine(-20 + s * 0.42, -10.6 + i * 0.86, s * Math.PI / 2, (i + s) % 4 ? '#c3c8c4' : '#a3aaa2'); yard.crate('planks', '#8a7a5a', [-20, K, -4.4], [2.6, 0.45, 0.5]).crate('rust', '#5a7a86', [-22.6, K, -4], [0.8, 0.9, 0.6], { yaw: 0.3 }).crate('flat', '#a3362c', [-15.7, K, -2.9], [0.8, 1.9, 0.8])
/** Glass on top, and in it whatever somebody needed forty dollars more than */
const counter = (x: number, z: number, w: number, d: number, tint: string) => { yard.crate('planks', tint, [x, K, z], [w, 0.95, d], { every: 0.9 }); yard.draw(pen => { const k = dice(x * 31 + z * 17 + 900); pen.stand(x, K + 0.95, z).box('flat', [w + 0.06, 0.04, d + 0.06], [0, 0.01, 0], '#54666a'); for (let i = 0; i < w * d * 5; i++) pen.box('flat', [0.06 + k() * 0.14, 0.05 + k() * 0.1, 0.08 + k() * 0.1], [(k() - 0.5) * w * 0.9, 0.06, (k() - 0.5) * d * 0.8], ['#c9a63c', '#9aa0a2', '#6e2a22', '#2b3340', '#c8bfa4'][Math.floor(k() * 5)], [0, k() * 6, 0]) }) }
/** Rows of something, two sides to a shelf */
const aisle = (x: number, z: number, w: number, d: number, h: number, seed: number, tints: readonly string[]) => { yard.solid({ x, z, hx: w / 2, hz: d / 2, bottom: K, top: K + h }); yard.draw(pen => { const k = dice(seed), long = d > w, L = long ? d : w, D = long ? w : d; pen.stand(x, K, z, long ? Math.PI / 2 : 0).box('rust', [L, h, 0.04], [0, h / 2, 0], '#8b8f86'); for (let y = 0.12; y < h - 0.1; y += 0.42) { pen.box('rust', [L, 0.03, D], [0, y, 0], '#a0a49a'); for (const s of [-1, 1]) for (let a = -L / 2 + 0.12; a < L / 2 - 0.1; a += 0.2) if (k() > 0.24) { const tall = 0.14 + k() * 0.16; pen.box('flat', [0.16, tall, D * 0.32], [a, y + 0.015 + tall / 2, s * D * 0.28], tints[Math.floor(k() * tints.length)]) } } }) }
counter(-10, -10.4, 5.4, 0.8, '#6e5538'); counter(-13.9, -7, 0.9, 4, '#6e5538'); aisle(-5.6, -7.6, 0.6, 4.4, 2.2, 21, ['#5a4632', '#2f3438', '#7a6a4c', '#6e2a22', '#8d8b78']); aisle(-9.6, -13.5, 3.6, 0.5, 2.4, 22, ['#5a4632', '#2f3438', '#c9a63c', '#46606a']); yard.crate('rust', '#4b5552', [-6, K, -13], [1.1, 1.6, 1.1])
yard.draw(pen => { for (let i = 0; i < 5; i++) { const x = -13.2 + i * 0.75; pen.stand(x, 1.5, -13.8).ball('planks', [0.2, 0.24, 0.05], [0, 0, 0], ['#8a4a22', '#23262a', '#a03a28', '#c8a040', '#3a5a6a'][i], 1).ball('planks', [0.15, 0.17, 0.05], [0, 0.27, 0], ['#8a4a22', '#23262a', '#a03a28', '#c8a040', '#3a5a6a'][i], 1).box('planks', [0.05, 0.62, 0.03], [0, 0.66, 0.02], '#4a3520').box('flat', [0.09, 0.14, 0.03], [0, 1.02, 0.02], '#2a2018') } })
for (const [i, x] of [-2.9, -0.5, 1.9].entries()) aisle(x, -7.4, 0.9, 4.6, 1.55, 31 + i, ['#c8402c', '#e0b43a', '#3a6ea8', '#4c8a48', '#d8d4c0', '#b85a90']); counter(3.6, -3.6, 1, 2.6, '#7c8078'); aisle(-4.55, -5, 0.5, 4, 1.9, 35, ['#c8402c', '#e0b43a', '#3a6ea8', '#d8d4c0'])
for (let i = 0; i < 5; i++) { const x = -4.1 + i * 1.12; if (i === 5) continue; yard.crate('flat', '#a7adaa', [x, K, -13.4], [1.08, 2.3, 0.85], { every: 1 }); yard.draw(pen => { const k = dice(500 + i); pen.stand(x, K, -12.97).box('flat', [0.94, 1.9, 0.02], [0, 1.2, 0], '#9fc4c8'); for (let y = 0; y < 5; y++) for (let a = 0; a < 7; a++) if (k() > 0.18) pen.box('flat', [0.09, 0.24, 0.02], [-0.39 + a * 0.13, 0.42 + y * 0.37, 0.014], ['#a8281e', '#2f7a46', '#d8a030', '#35568a', '#6a4a30'][Math.floor(k() * 5)]); pen.box('flat', [0.96, 0.03, 0.05], [0, 1.2, 0.02], '#5c6462') }) }
counter(9, -9.4, 6, 0.8, '#7a3a2a'); yard.crate('brick', '#8d5a48', [7.4, K, -13], [3, 2.1, 1.8], { every: 0.9 }).crate('rust', '#8b918c', [11.6, K, -13.4], [2.6, 0.95, 0.9], { every: 0.9 }); yard.draw(pen => { pen.stand(7.4, K, -12.08).box('flat', [1.6, 0.5, 0.05], [0, 1.15, 0], '#120a06').box('flat', [1.4, 0.16, 0.03], [0, 1, 0.03], '#ff7a24').rod('rust', [0, 2.1, -0.9], [0, C - K, -0.9], 0.3, '#5c564c', 9); for (let i = 0; i < 4; i++) pen.stand(6.8 + i * 1.3, K + 1, -9.4).rod('flat', [0, 0, 0], [0, 0.02, 0], 0.27, '#b98a4a', 12).rod('flat', [0, 0.02, 0], [0, 0.03, 0], 0.23, i % 2 ? '#c8442a' : '#d8a040', 12) })
for (const [x, z] of [[7, -6.4], [7, -3.8], [12.9, -6.4], [12.9, -3.8]] as const) { yard.solid({ x, z, hx: 0.5, hz: 0.4, bottom: K + 0.68, top: K + 0.74 }); yard.solid({ x, z, hx: 0.1, hz: 0.1, bottom: K, top: K + 0.7 }); yard.draw(pen => pen.stand(x, K, z).rod('rust', [0, 0, 0], [0, 0.7, 0], 0.05, '#4c5052', 6).box('flat', [1.05, 0.05, 0.8], [0, 0.71, 0], '#c8bfa4').box('flat', [0.7, 0.01, 0.5], [0, 0.745, 0], '#a8281e', [0, 0.2, 0])); for (const s of [-1, 1]) yard.crate('padded', '#7e2a22', [x + s * 1.05, K, z], [0.55, 0.45, 1], { every: 0.9 }).crate('padded', '#7e2a22', [x + s * 1.35, K + 0.45, z], [0.14, 0.65, 1]) }
yard.crate('planks', '#7a6a4c', [18, K, -12.6], [1.2, 1.1, 1.2], { yaw: 0.2 }).crate('planks', '#857350', [18.1, K + 1.1, -12.5], [0.9, 0.8, 0.9], { yaw: -0.3 }).crate('planks', '#857350', [23.6, K, -4], [1.3, 1, 1.3], { yaw: 0.1 }).crate('padded', '#7a7258', [22.6, K, -12.8], [2, 0.22, 1], { yaw: 0.12 }).crate('rust', '#6b716c', [24.2, K, -8.6], [0.9, 2, 2.4]); yard.draw(pen => { const k = dice(83); for (let i = 0; i < 10; i++) pen.stand(17 + k() * 7, K + 0.01, -12 + k() * 8, k() * 6).sheet('flat', [-0.15, 0, 0.2], [0.3, 0, 0], [0, 0, -0.4], '#bdb7a0'); for (const s of [-0.24, 0.24]) pen.stand(20, K, -6.8, 0.4).tip([-0.24, 0, 0]).box('planks', [0.05, 2.7, 0.06], [s, 1.35, 0], '#b89a4c'); for (let i = 0; i < 8; i++) pen.box('planks', [0.5, 0.04, 0.06], [0, 0.3 + i * 0.32, 0], '#b89a4c') })

// ---- Getting up there ----------------------------------------------------------------------------
const railed = (points: readonly Triple[], solid = true) => { for (let i = 1; i < points.length; i++) { const [a, y, c] = points[i - 1], [b, y2, d] = points[i]; if (solid && y === y2) yard.solid({ x: (a + b) / 2, z: (c + d) / 2, hx: Math.max(0.03, Math.abs(b - a) / 2), hz: Math.max(0.03, Math.abs(d - c) / 2), bottom: y, top: y + 1 }); yard.draw(pen => { pen.stand(0, 0, 0); for (const up of [0.5, 1]) pen.rod('rust', [a, y + up, c], [b, y2 + up, d], 0.026, '#4c4f4d', 5, 0.026, false); const n = Math.max(1, Math.round(Math.hypot(b - a, y2 - y, d - c) / 1.2)); for (let j = 0; j <= n; j++) { const t = j / n, x = a + (b - a) * t, h = y + (y2 - y) * t, z = c + (d - c) * t; pen.rod('rust', [x, h, z], [x, h + 1, z], 0.022, '#4c4f4d', 4, 0.022, false) } }) } }
// Up the west end of the shops
yard.steps('plate', '#6f7678', [-26.4, K, -3], Math.PI, 1.8, R - K, 0.45); yard.slab('plate', '#6f7678', [-27.4, -25], [R - 0.16, R], [-11.9, -9.6]); railed([[-27.4, R, -9.6], [-27.4, R, -11.9], [-25.2, R, -11.9]]); for (const z of [-9.8, -11.7]) yard.post('rust', '#4c4f4d', [-27.2, K, z], 0.07, R - 0.16 - K, 6)
/** Where each of the fire escapes starts, at the east end of it. They are all the same: up, along, and back again, three times. */
export const ESCAPES = [-10, 14] as const
for (const x of ESCAPES) {
  const rise = H / 3, run = Math.ceil(rise / 0.3) * 0.42, west = x - run, inner = 24.2, outer = 22.55, wide = 1.6
  for (const [n, z] of [outer, inner, outer].entries()) { const at = n * rise; yard.steps('plate', '#5c6264', n % 2 ? [west, at, z] : [x, at, z], n % 2 ? Math.PI / 2 : -Math.PI / 2, wide, rise, 0.42) }
  for (const [y, a, b] of [[rise, west - 1.9, west], [rise * 2, x, x + 1.9], [rise * 3, west - 1.9, west]] as const) { yard.slab('plate', '#5c6264', [a, b], [y - 0.14, y], [outer - wide / 2, 25.02], { every: 1.2 }); const far = a < west ? a : b, near = a < west ? b : a; if (y < H - 0.1) railed([[near, y, outer - wide / 2], [far, y, outer - wide / 2], [far, y, 24.96]]); else railed([[near, y, outer - wide / 2], [far, y, outer - wide / 2], [far, y, 24.96]]) }
  railed([[x, 0.3, outer - wide / 2], [west, rise, outer - wide / 2]], false); railed([[x, rise * 2, outer - wide / 2], [west, H, outer - wide / 2]], false)
  for (const px of [west - 1.8, x + 1.8]) yard.post('rust', '#4c4f4d', [px, 0, outer - wide / 2 + 0.08], 0.06, px > x ? rise * 2 : H, 6)
}

// ---- What is round the outside -------------------------------------------------------------------
/** A block of something with nobody in it: brick, and rows of windows, some of them still lit. `faces` is which sides anybody can see. */
function block([x0, x1]: Pair, [z0, z1]: Pair, h: number, tint: string, skin: YardSkin, faces: string, seed: number, gap: readonly Pair[] = []) {
  yard.slab(skin, tint, [x0, x1], [0, h], [z0, z1], { every: 2.6, leave: 'b' }); yard.draw(pen => {
    const k = dice(seed); for (const f of faces) { const long = f === 'x' || f === 'X' ? z1 - z0 : x1 - x0, n = Math.floor(long / 3), at = f === 'x' ? [x1, (z0 + z1) / 2, Math.PI / 2] : f === 'X' ? [x0, (z0 + z1) / 2, -Math.PI / 2] : f === 'z' ? [(x0 + x1) / 2, z1, 0] : [(x0 + x1) / 2, z0, Math.PI]
      pen.stand(at[0], 0, at[1], at[2]).box('concrete', [long + 0.1, 0.4, 0.24], [0, h - 0.18, 0.06], '#77756e', [0, 0, 0], 'Z', 3).box('concrete', [long, 0.7, 0.08], [0, 0.35, 0.02], '#5f5d58', [0, 0, 0], 'Z', 3)
      for (let j = 0; j < n; j++) for (let y = 1.5; y < h - 2; y += 3.2) { const a = -long / 2 + (j + 0.5) * long / n, wx = f === 'z' ? at[0] + a : f === 'Z' ? at[0] - a : 1e9; if (gap.some(g => wx > g[0] && wx < g[1])) continue; const lit = k() < 0.13, shut = k() < 0.2; pen.box('flat', [1.15, 1.6, 0.05], [a, y + 0.8, 0.02], '#3a3833').box('flat', [1, 1.45, 0.02], [a, y + 0.8, 0.05], lit ? ['#ffd27a', '#ffb860', '#b8d8e0'][Math.floor(k() * 3)] : shut ? '#5a4c3c' : '#0d1118').box('concrete', [1.35, 0.1, 0.2], [a, y - 0.05, 0.08], '#85827a').box('flat', [0.04, 1.45, 0.03], [a, y + 0.8, 0.06], '#3a3833').box('flat', [1, 0.04, 0.03], [a, y + 0.8, 0.06], '#3a3833') } } })
}
block([-42, 29], [25, 38], H, '#80625a', 'brick', 'ZxXz', 201, [...ESCAPES.map((x): Pair => [x - 8, x + 3])]); block([-42, 29], [-38, -19.5], 9, '#6e665c', 'stock', 'zxXZ', 202); block([-42, -31], [-19.5, 12.4], 6.4, '#75665a', 'brick', 'xzX', 203)
// Its own roof, with its own rubbish on it
for (const [a, b] of [[-42, -17.5], [-14.4, 6.6], [9.8, 29]]) yard.slab('concrete', '#77756e', [a, b], [H, H + 0.7], [25, 25.3], { every: 3 }); for (const [x, z, h] of [[-24, 31, 1.3], [-2, 30, 1.3], [20, 32, 1.3]] as const) yard.crate('rust', '#7d837d', [x, H, z], [2.2, h, 1.9], { every: 1 }); yard.crate('stock', '#77685a', [-10, H, 32], [4, 2.6, 3.4], { every: 1.4 })
yard.solid({ x: 6, z: 33.4, hx: 1.7, hz: 1.7, bottom: H + 1.8, top: H + 5, round: true }); yard.draw(pen => { pen.stand(6, H, 33.4).rod('planks', [0, 1.8, 0], [0, 4.4, 0], 1.7, '#6a5842', 14).rod('rust', [0, 4.4, 0], [0, 5.4, 0], 1.85, '#4c4640', 14, 0.05); for (const a of [-1.1, 1.1]) for (const b of [-1.1, 1.1]) pen.rod('rust', [a, 0, b], [a, 1.8, b], 0.08, '#4c4640', 6); for (const y of [2.2, 3.1, 4]) pen.rod('rust', [0, y, 0], [0, y + 0.07, 0], 1.73, '#3a342e', 14, 1.73, false) })
// The road, the lines on it, and the car park
yard.draw(pen => {
  pen.stand(0, 0, 0).sheet('asphalt', [-42, 0, 25], [84, 0, 0], [0, 0, -63], '#5d6066', undefined, 1.6); const line = (x: number, z: number, w: number, d: number, tint = '#b9b6a4') => pen.sheet('flat', [x - w / 2, 0.012, z + d / 2], [w, 0, 0], [0, 0, -d], tint, undefined, 2)
  for (let i = 0; i <= 14; i++) line(-23.8 + i * 3.4, 4.4, 0.1, 4.6); for (let x = -40; x < 30; x += 3.4) line(x, 16.6, 1.7, 0.13, '#b89a3c'); for (let z = -36; z < 12; z += 3.4) line(33.7, z, 0.13, 1.7, '#b89a3c'); for (let i = 0; i < 9; i++) { line(30 + i * 0.95, 11.4, 0.5, 2.2); line(28.2, 13.2 + i * 0.85, 2.2, 0.45) }
  const k = dice(91); for (let i = 0; i < 22; i++) { const x = -28 + k() * 66, z = 2 + k() * 18, s = 0.3 + k() * 0.9; pen.stand(x, 0.008, z, k() * 6).plate('flat', [[-s, 0, 0], [-s * 0.4, 0, s * 0.7], [s * 0.7, 0, s * 0.5], [s, 0, -s * 0.2], [0, 0, -s * 0.7]], '#2c2e34', () => [0, 0]) } for (const [x, z] of [[-8, 14.4], [21, 18.8], [34, 3]]) pen.stand(x, 0.01, z).rod('rust', [0, 0, 0], [0, 0.012, 0], 0.42, '#4c4a46', 14)
})
yard.slab('concrete', '#86868a', [-42, 29], [0, K], [21, 25], { every: 2 }); yard.slab('concrete', '#86868a', [-31, -29], [0, K], [-19.5, 12.4], { every: 2 }); yard.slab('concrete', '#86868a', [37.5, 38], [0, K], [-38, 11.4], { every: 2 }).slab('concrete', '#86868a', [37.5, 38], [0, K], [21.6, 45.4], { every: 2 })
// None of these were ever moved. They were only driven round.
yard.crate('rust', '#7d8a8c', [-38.4, 0.4, 14], [8.2, 2.9, 2.6], { every: 1.4 }).crate('rust', '#4a5a66', [30.9, 0.5, -31], [2.6, 3.2, 9.2], { every: 1.6 }); yard.draw(pen => { pen.stand(-38.4, 0.4, 15.3); for (let i = 0; i < 6; i++) pen.box('flat', [1.1, 1, 0.03], [-3.3 + i * 1.32, 1.95, 0.01], '#141a20'); for (const a of [-2.8, 2.8]) pen.rod('flat', [a, 0, -0.1], [a, 0, 0.05], 0.48, '#17181a', 12); pen.stand(32.2, 0.5, -31, Math.PI / 2); for (const a of [-3.4, -2.3, 3.2]) pen.rod('flat', [a, -0.05, -0.1], [a, -0.05, 0.05], 0.5, '#17181a', 12) })
for (const x of [29.7, 36.8]) { yard.crate('concrete', '#9a978c', [x, 0, 36.6], [2.1, 0.95, 0.5], { every: 1 }); yard.draw(pen => pen.stand(x, 0.7, 36.33, Math.PI).box('hazard', [1.9, 0.3, 0.02], [0, 0, 0], '#c8b070')) }

// ---- Street furniture ----------------------------------------------------------------------------
/** He used to work these. They have not been emptied since. */
for (let i = 0; i < 9; i++) { const x = -25 + i * 6.1; yard.solid({ x, z: 21.5, hx: 0.08, hz: 0.08, bottom: K, top: K + 1.45, round: true }); yard.draw(pen => pen.stand(x, K, 21.5, Math.PI + (i % 4 - 1.5) * 0.12).rod('rust', [0, 0, 0], [0, 1.1, 0], 0.035, '#5c6264', 6).box('rust', [0.17, 0.26, 0.13], [0, 1.22, 0], '#6d7678').rod('rust', [0, 1.35, -0.065], [0, 1.35, 0.065], 0.085, '#6d7678', 10).box('flat', [0.1, 0.07, 0.01], [0, 1.33, 0.068], i % 3 ? '#a8281e' : '#c8bfa4')) }
const lampPost = (x: number, z: number, yaw: number, y = 0) => { yard.solid({ x, z, hx: 0.11, hz: 0.11, bottom: 0, top: y + 6.4, round: true }); yard.draw(pen => pen.stand(x, y, z, yaw).rod('rust', [0, 0, 0], [0, 0.5, 0], 0.16, '#3f4446', 8, 0.11).rod('rust', [0, 0.5, 0], [0, 6.3, 0], 0.09, '#3f4446', 7, 0.06).rod('rust', [0, 6.2, 0], [0, 6.5, 1.5], 0.05, '#3f4446', 6).box('rust', [0.3, 0.14, 0.7], [0, 6.48, 1.75], '#3f4446')) }
yard.crate('rust', '#3b6a4c', [9.6, K, -17.4], [2.9, 1.45, 1.6], { every: 0.9 }).crate('rust', '#4a4c48', [-16.6, K, -17.6], [2.6, 1.4, 1.5], { every: 0.9 }); yard.draw(pen => { pen.stand(9.6, K + 1.45, -17.4).box('rust', [1.4, 0.06, 1.65], [-0.74, 0.03, 0], '#2f563d').box('rust', [1.4, 0.06, 1.65], [0.74, 0.2, 0.1], '#2f563d', [0.3, 0, 0]); for (const s of [-1.1, 1.1]) pen.box('rust', [0.1, 1.2, 0.08], [s, -0.75, 0.82], '#2f563d'); pen.stand(-16.6, K + 1.4, -17.6).box('rust', [2.7, 0.06, 1.55], [0, 0.03, 0], '#3b3d3a', [0.05, 0, 0]) })
/** Bags of it */
const rubbish = (x: number, z: number, seed: number, many: number) => yard.draw(pen => { const k = dice(seed); for (let i = 0; i < many; i++) pen.stand(x + (k() - 0.5) * 1.7, K + 0.24, z + (k() - 0.5) * 1.1, k() * 6).ball('flat', [0.34, 0.27, 0.32], [0, 0, 0], ['#1b1d20', '#24272b', '#17191c'][i % 3], 1).box('flat', [0.07, 0.14, 0.07], [0, 0.29, 0], '#24272b', [0.3, 0, 0.2]) }); rubbish(-13.8, -18.2, 401, 6); rubbish(-22, -18.6, 402, 4); rubbish(21.6, -18.4, 403, 5); rubbish(30.5, 23, 404, 3)
yard.crate('padded', '#5a4c3c', [2.8, K, -18.6], [1.9, 0.7, 0.8], { yaw: 0.06 }).crate('planks', '#857350', [19, K, -15.4], [1, 0.14, 1.2]).crate('planks', '#7a6a4c', [19, K + 0.14, -15.4], [1, 0.14, 1.2], { yaw: 0.1 }); for (const x of [-26.8, 26.6]) yard.crate('rust', '#6d7678', [x, K, -17.8], [0.9, 1.7, 0.5])
yard.solid({ x: 27.6, z: 0.2, hx: 0.17, hz: 0.17, bottom: K, top: K + 0.8, round: true }); yard.draw(pen => pen.stand(27.6, K, 0.2).rod('rust', [0, 0, 0], [0, 0.6, 0], 0.13, '#a8382a', 9).rod('rust', [0, 0.6, 0], [0, 0.8, 0], 0.14, '#a8382a', 9, 0.05).rod('rust', [-0.22, 0.42, 0], [0.22, 0.42, 0], 0.06, '#b8b0a0', 7))
for (const [x, tint] of [[-11.9, '#a8281e'], [-11.2, '#35568a'], [15, '#c8a040']] as const) { yard.crate('rust', tint, [x, K, 0.2], [0.5, 1.05, 0.45]); yard.draw(pen => pen.stand(x, K + 0.75, 0.43).box('flat', [0.4, 0.36, 0.02], [0, 0, 0], '#c9c4b0').box('flat', [0.34, 0.08, 0.025], [0, 0.1, 0], '#2a2a28')) }
// Where a bus used to stop
yard.slab('rust', '#4c5254', [-36.6, -32.6], [2.5, 2.62], [21.4, 23.2]); for (const [x, z] of [[-36.4, 23], [-32.8, 23], [-36.4, 21.6], [-32.8, 21.6]] as const) yard.post('rust', '#4c5254', [x, K, z], 0.05, 2.35, 6); yard.crate('planks', '#8a7a5a', [-34.6, K + 0.4, 22.8], [2.6, 0.07, 0.4]); PANES.push({ x: [-36.4, -32.8], y: [0.5, 2.4], z: 23.1 }); yard.solid({ x: -34.6, z: 23.1, hx: 1.8, hz: 0.04, bottom: 0.4, top: 2.5 })
/** One corner of a crossing: a pole, an arm, and a set of lights going round for nobody */
export const SIGNALS: readonly { at: Triple; yaw: number }[] = [{ at: [28.4, 4.9, 12.6], yaw: Math.PI / 2 }, { at: [30.6, 4.9, 21.6], yaw: Math.PI }]
for (const { at: [x, y, z], yaw } of SIGNALS) { const px = yaw > 2 ? 28.4 : x, pz = yaw > 2 ? z : z - 0; yard.solid({ x: px, z: pz, hx: 0.1, hz: 0.1, bottom: 0, top: 5.6, round: true }); yard.draw(pen => { pen.stand(px, 0, pz).rod('rust', [0, 0, 0], [0, 5.6, 0], 0.08, '#3f4446', 7); if (px !== x) pen.rod('rust', [0, 5.5, 0], [x - px + 0.4, 5.6, 0], 0.05, '#3f4446', 6); pen.stand(x, y, z, yaw).box('flat', [0.34, 0.95, 0.24], [0, 0, 0.14], '#1b1d1c').box('flat', [0.5, 1.1, 0.03], [0, 0, 0.03], '#23262a') }) }
// The wires
yard.draw(pen => { pen.stand(0, 0, 0); for (const [a, b] of [[[-30.9, 6.3, -4], [-25, 5.6, -4]], [[-20, 9.4, 25], [-22, 6, 0.6]], [[8, 9.4, 25], [12, 5.7, -1.9]], [[41, 7.8, 8], [29, 8.6, 27]]] as const) { const pts: Triple[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.8, a[2] + (b[2] - a[2]) * t]) } pen.wire(pts, 0.016, '#0f1012', 3) } })

// ---- The cars ------------------------------------------------------------------------------------
/** Which way each faces is towards wherever its lights go. Nobody is coming back for any of them. */
export interface Car { x: number; z: number; yaw: number; tint: string; van?: boolean }
export const CARS: readonly Car[] = [
  { x: -22.1, z: 4.4, yaw: Math.PI, tint: '#7a2a22' }, { x: -15.3, z: 4.3, yaw: Math.PI, tint: '#46606a' }, { x: -11.9, z: 4.5, yaw: 0, tint: '#8a8470' }, { x: -5.1, z: 4.3, yaw: Math.PI, tint: '#3d4a3a', van: true }, { x: 1.7, z: 4.5, yaw: Math.PI, tint: '#a08a48' }, { x: 8.5, z: 4.4, yaw: 0, tint: '#5a3a4a' }, { x: 11.9, z: 4.4, yaw: Math.PI, tint: '#6d7678' }, { x: 18.7, z: 4.3, yaw: Math.PI + 0.12, tint: '#7a5a34', van: true }, { x: 22.1, z: 4.5, yaw: Math.PI, tint: '#2f3c50' },
  { x: -20, z: 19.8, yaw: Math.PI / 2, tint: '#5c5f56' }, { x: -4, z: 19.7, yaw: Math.PI / 2, tint: '#80302a' }, { x: 18.4, z: 19.8, yaw: Math.PI / 2, tint: '#4a5a50', van: true }, { x: 30.6, z: -14, yaw: 0, tint: '#8a8470' }, { x: 36.4, z: 2, yaw: Math.PI, tint: '#46546a' }, ...DOWN_CARS,
]
/** Half a car: how wide and how long, then how high its bonnet and its roof are */
export const CAR = { wide: 0.92, long: 2.25, bonnet: 0.92, cabin: 1.2, roof: 1.46, van: 1.95 } as const
for (const c of CARS) {
  const s = Math.sin(c.yaw), n = Math.cos(c.yaw), back = c.van ? -0.35 : -0.25, half = c.van ? 1.75 : CAR.cabin, top = c.van ? CAR.van : CAR.roof
  yard.solid({ x: c.x, z: c.z, hx: CAR.wide, hz: CAR.long, bottom: 0.22, top: CAR.bonnet, yaw: c.yaw }); yard.solid({ x: c.x + s * back, z: c.z + n * back, hx: CAR.wide - 0.12, hz: half, bottom: CAR.bonnet, top, yaw: c.yaw })
}
/** Which car something is touching, or is stood on, if it is one. `near` is how close counts. */
export function carAt(x: number, y: number, z: number, near = 0.2): number {
  for (const [i, c] of CARS.entries()) { const dx = x - STREET.x - c.x, dz = z - STREET.z - c.z, s = Math.sin(c.yaw), n = Math.cos(c.yaw); if (Math.abs(dx * n - dz * s) < CAR.wide + near && Math.abs(dx * s + dz * n) < CAR.long + near && y < (c.van ? CAR.van : CAR.roof) + near && y > -0.1) return i }
  return -1
}
/** Seconds one of them goes on for, and how hard something has to land on it, or hit it, in metres a second */
export const ALARM = { lasts: 6, land: 3.2, smack: 2.6 } as const
const set = CARS.map(() => -1e9)
export const alarmed = (which: number, now: number) => { const t = (now - set[which]) / 1000; return t >= 0 && t < ALARM.lasts }
/** Whether its lights are on at this exact moment. They take turns with themselves, twice a second or so. */
export const flashing = (which: number, now: number) => alarmed(which, now) && ((now - set[which]) / 1000) % 0.62 < 0.36
/** Sets one off, unless it is already going. Says whether it did. */
export function startle(which: number, now: number) { if (!CARS[which] || alarmed(which, now)) return false; set[which] = now; return true }
/** What a suspension does for somebody who has come down on it: how fast they go back up. Nothing at all, for a small step. */
export const bounceOff = (fall: number) => fall < 1.4 ? 0 : Math.min(9.5, 1.6 + fall * 0.82)

// ---- The gates -----------------------------------------------------------------------------------
/** On two of the shops, the diner, the off-licence and the picture house: down for four seconds, and then the spring wins */
export const GATE = { drop: 0.3, holds: 4, lift: 0.9, again: 12, thick: 0.14 } as const
export const GATES: readonly { x: number; z: number; wide: number; high: number }[] = [...[1, 3].map(shop => ({ x: DOORS[shop].front, z: FRONT + 0.2, wide: DOORS[shop].half * 2 + 0.2, high: DOORS[shop].high })), ...DOWN_GATES]
// The box each comes down out of, and what it runs in
yard.draw(pen => { for (const g of GATES) { pen.stand(g.x, 0, g.z).box('rust', [g.wide + 0.3, 0.42, 0.4], [0, g.high + 0.22, 0.02], '#7d837d', [0, 0, 0], '', 1); for (const s of [-1, 1]) pen.box('rust', [0.09, g.high - K, 0.2], [s * (g.wide / 2 + 0.03), (g.high + K) / 2, 0], '#6b716c', [0, 0, 0], '', 1); pen.box('hazard', [g.wide, 0.012, 0.2], [0, K + 0.004, 0], '#a3966c') } })
const first = yard.solids.length; for (const g of GATES) yard.solid({ x: g.x, z: g.z, hx: g.wide / 2, hz: GATE.thick / 2, bottom: K, top: g.high, gone: true })
// ---- Lights --------------------------------------------------------------------------------------
export interface StreetLamp { x: number; y: number; z: number; kind: 'sodium' | 'tube' | 'caged'; colour: Triple; flicker: number }
export const STREET_LAMPS: StreetLamp[] = []
const lamp = (x: number, y: number, z: number, kind: StreetLamp['kind'], colour: Triple, reach: number, flicker = 0, within?: readonly [number, number, number, number]) => { STREET_LAMPS.push({ x, y, z, kind, colour, flicker }); yard.lamp([x, y - 0.1, z], colour, reach, within) }
const SODIUM: Triple = [2.5, 1.5, 0.62], OUT = [-84, 84, FRONT - 0.1, 38] as const, ALLEY = [-42, 42, -38, BACK + 0.1] as const
for (const [x, z, yaw, flicker] of [[-13.4, 9.6, Math.PI, 0], [4.9, 9.6, Math.PI, 0.6], [23.6, 9.6, Math.PI, 0], [-27, 21.7, Math.PI, 0], [1.6, 21.7, Math.PI, 0], [26.6, 21.7, Math.PI, 0.4]] as const) { lampPost(x, z, yaw, z > 20 ? K : 0); lamp(x, 6.38, z - 1.75, 'sodium', SODIUM, 16, flicker, OUT) }
lampPost(37.9, -8, -Math.PI / 2, K); lamp(36.15, 6.5, -8, 'sodium', SODIUM, 14); lampPost(37.9, 26, -Math.PI / 2, K); lamp(36.15, 6.5, 26, 'sodium', SODIUM, 13)
for (const [x, flicker] of [[-19, 0], [6, 0.7], [16, 0]] as const) lamp(x, 3.1, BACK - 0.5, 'caged', [2, 1.4, 0.75], 8.5, flicker, ALLEY); lamp(-29.8, 4.2, -6, 'caged', [1.2, 0.9, 0.5], 8)
for (const s of SHOPS) for (const z of s.id === 'empty' ? [-8] : [-4.8, -11]) for (const dx of [-2.4, 2.4]) lamp((s.x[0] + s.x[1]) / 2 + dx, C - 0.1, z, 'tube', s.light, 5.6, dx > 0 ? s.flicker : 0, [s.x[0], s.x[1], BACK - 0.13, FRONT + 0.13])
yard.draw(pen => { for (const l of STREET_LAMPS) if (l.kind === 'tube') pen.stand(l.x, l.y, l.z).box('flat', [1.5, 0.06, 0.22], [0, 0.06, 0], '#8b8d86'); else if (l.kind === 'caged') pen.stand(l.x, l.y, l.z).box('rust', [0.26, 0.1, 0.26], [0, 0.14, 0], '#4c5254').box('rust', [0.06, 0.06, 0.6], [0, 0.16, 0.24], '#4c5254') })
for (const s of SHOPS) if (s.neon) { const n = parseInt(s.neon.slice(1), 16), c: Triple = [(n >> 16) / 255 * 1.5, (n >> 8 & 255) / 255 * 1.5, (n & 255) / 255 * 1.5]; yard.lamp([s.x[0] + 2.1, 2, FRONT + 0.7], c, 5.2, OUT); yard.lamp([(s.x[0] + s.x[1]) / 2, 4.6, FRONT + 1.6], [0.8, 0.78, 0.7], 5, [-42, 42, FRONT, 38]) }
yard.lamp([6.3, 1.1, -11.7], [1.6, 0.6, 0.15], 3.6, [5, 15, BACK, FRONT]); yard.lamp([-2, 1.4, -12.3], [0.5, 0.85, 0.95], 3.4, [-5, 5, BACK, FRONT])

/** Written on it. The words are drawn in src/components/StripMall.tsx. */
export interface Neon { text: string; at: Triple; yaw: number; tall: number; colour: string; /** 0 steady, up to 1 for one that has nearly had it */ flicker: number }
export const NEONS: readonly Neon[] = [...SHOPS.flatMap((s, i): Neon[] => s.neon ? [{ text: 'OPEN', at: [s.x[0] + 2.1, 2.2, FRONT + 0.1], yaw: 0, tall: 0.62, colour: s.neon, flicker: [0.35, 0, 0.75, 0.2, 0][i] }] : []),
  { text: '24 HRS', at: [3.1, 2.2, FRONT + 0.1], yaw: 0, tall: 0.4, colour: '#42c8ff', flicker: 0 }, { text: 'WE BUY GOLD', at: [-7.05, 2.3, FRONT + 0.1], yaw: 0, tall: 0.32, colour: '#ff3d5c', flicker: 0.5 }, { text: 'PIZZA', at: [12.95, 2.2, FRONT + 0.1], yaw: 0, tall: 0.55, colour: '#ffb52e', flicker: 0 }, { text: 'MIDNIGHT PLAZA', at: [0, R + 2.72, -3.27], yaw: 0, tall: 1.05, colour: '#ff4a86', flicker: 0.25 }, { text: 'HOTEL', at: [40.8, 7.6, 2.2], yaw: -Math.PI / 2, tall: 1.5, colour: '#ff3a2a', flicker: 0.6 }, { text: 'BAR', at: [-30.9, 3.6, 7.4], yaw: Math.PI / 2, tall: 0.9, colour: '#5affc0', flicker: 0.45 }, ...DOWN_NEONS]
export const POSTERS = ['heaven', 'beach', 'batchild', 'needyou'] as const
export type StreetPoster = typeof POSTERS[number]
/** How wide each is for how tall it is */
const SHAPE: Record<StreetPoster, number> = { heaven: 0.884, beach: 0.876, batchild: 0.858, needyou: 0.625 }
const pasted = (id: StreetPoster, x: number, y: number, z: number, yaw: number, tall = 1.15, roll = 0) => ({ id, at: [x, y, z] as Triple, yaw, tall, wide: tall * SHAPE[id], roll }), F = FRONT + 0.135
/** What has been stuck up in and on the shops. Every one of them has been photocopied from a photocopy. */
export const PASTED = [
  pasted('needyou', -16.3, 1.9, F, 0, 0.78, 0.03), pasted('heaven', -14.75, 1.85, F, 0, 0.6, -0.03), pasted('batchild', -5.25, 1.8, F, 0, 0.6, 0.04), pasted('beach', 5.25, 1.9, F, 0, 0.62, -0.02), pasted('needyou', 14.75, 1.8, F, 0, 0.6, 0.02),
  pasted('beach', -24.86, 2.55, -7.4, Math.PI / 2, 1.4, 0.01), pasted('heaven', -5.13, 2.75, -11.6, -Math.PI / 2, 1.15, -0.02), pasted('batchild', 4.86, 2.1, -8, -Math.PI / 2, 1.4, 0.02), pasted('heaven', 4.86, 2.1, -10, -Math.PI / 2, 1.4, -0.02), pasted('beach', 5.14, 2.1, -5.1, Math.PI / 2, 1.3), pasted('batchild', 14.86, 2.1, -5, -Math.PI / 2, 1.3, 0.03), pasted('needyou', 15.14, 2, -5.6, Math.PI / 2, 1.5, -0.05), pasted('needyou', 24.86, 2.9, -5.9, -Math.PI / 2, 1.2, 0.04), pasted('batchild', -3.4, 1.75, BACK - 0.135, Math.PI, 1.1, 0.04), pasted('heaven', 24.4, 1.75, BACK - 0.135, Math.PI, 1.1, -0.04),
] as const

/** Round the back, behind the big green dumpster, on a milk crate. He is on his break. */
export const STREET_BREAK = { at: [STREET.x + 9.4, K + 0.345, STREET.z - 18.95] as const, yaw: Math.PI / 2 - 0.25 }
yard.draw(pen => { const milk = (x: number, z: number, yaw: number, tint: string) => { pen.stand(x, K, z, yaw); for (const y of [0.02, 0.17, 0.32]) for (const [w, d, a, b] of [[0.38, 0.03, 0, 0.175], [0.38, 0.03, 0, -0.175], [0.03, 0.38, 0.175, 0], [0.03, 0.38, -0.175, 0]]) pen.box('flat', [w, 0.05, d], [a, y, b], tint); for (const a of [-0.17, -0.06, 0.06, 0.17]) for (const b of [-0.175, 0.175]) pen.box('flat', [0.035, 0.32, 0.03], [a, 0.17, b], tint).box('flat', [0.03, 0.32, 0.035], [b, 0.17, a], tint); pen.box('flat', [0.36, 0.02, 0.36], [0, 0.325, 0], tint) }; const { yaw } = STREET_BREAK, x = 9.4, z = -18.95, s = Math.sin(yaw), n = Math.cos(yaw); milk(x, z, yaw, '#2f6aa0'); milk(x + s * 0.55, z + n * 0.55, yaw + 0.12, '#a8281e'); for (let i = 0; i < 9; i++) pen.stand(x + 0.2 + (i * 7 % 5) * 0.09, K + 0.012, z + 0.42 + (i * 3 % 4) * 0.06, i).box('flat', [0.055, 0.012, 0.014], [0, 0, 0], i % 3 ? '#c9bfa0' : '#b87a3c') })

// Everything round the corner
downtown({ yard, aisle, counter, railed, rubbish, lampPost, lamp, pane: (x, y, z) => { PANES.push({ x, y, z }) } })
closeOff({ yard, lamp })

const ground = yard.ground({ east: STREET.east, south: STREET.south, low: 0, roof: 26 })
export const streetYard = yard, stripmallContact = ground.contact, stripmallFloor = ground.floor, collideStripmall = ground.collide, stripmallDeck = ground.deck, stripmallSolids = ground.solids
export const gateSolids: readonly Solid[] = ground.solids.slice(first, first + GATES.length)
const pulled = GATES.map(() => -1e9)
export const gateReady = (which: number, now: number) => now - pulled[which] >= GATE.again * 1000
/** How far down it is, 0 to 1 */
export function gateDown(which: number, now: number) { const t = (now - pulled[which]) / 1000; return t < 0 || t >= GATE.holds + GATE.lift ? 0 : t < GATE.drop ? (t / GATE.drop) ** 1.6 : t < GATE.holds ? 1 : 1 - (t - GATE.holds) / GATE.lift }
export function pullGate(which: number, now: number) { if (!GATES[which] || !gateReady(which, now)) return false; pulled[which] = now; return true }
export function setGates(now: number) { gateSolids.forEach((s, i) => { const k = gateDown(i, now); s.gone = k < 0.03; s.bottom = K + (1 - k) * (GATES[i].high - K) }) }
/** Everything back up, and everything quiet */
export const resetStreet = () => { pulled.fill(-1e9); set.fill(-1e9); setGates(0) }
export const stripmallLight = (x: number, y: number, z: number, out: Color) => lightIn(yard, MIDNIGHT, x - STREET.x, y, z - STREET.z, null, out, true)
/** What it sounds like to walk on */
export const streetUnderfoot = (at: Pick<Vector3, 'x' | 'y' | 'z'>) => carAt(at.x, at.y, at.z, 0.1) >= 0 || at.y > 1 && at.z - STREET.z > 20 ? 'plate' as const : 'deck' as const

// ---- Where everybody starts ----------------------------------------------------------------------
const his = yard.spots([[33.8, 0, 28, 0], [27, K, -15.6, Math.PI / 2], [-38, H, 33, -Math.PI / 2], ...DOWN_SPAWNS.his])
const theirs = yard.spots([[-22, K, -8, Math.PI], [-18, K, -7, Math.PI], [-12, K, -11.8, Math.PI], [-9, K, -6, Math.PI], [-7.4, K, -3.4, Math.PI], [-1.7, K, -11.2, Math.PI], [0.7, K, -4, Math.PI], [3.4, K, -11.6, Math.PI], [9.6, K, -7.4, Math.PI], [10, K, -4.4, Math.PI], [10.2, K, -11.4, Math.PI], [17, K, -7, Math.PI], [21.6, K, -10, Math.PI], [21.6, K, -4.6, Math.PI], [-18.6, 0, 4.4, 0], [-8.5, 0, 4.4, 0], [5.1, 0, 4.4, 0], [15.3, 0, 4.4, 0], [-14, R, -8, 0], [5.4, R, -7, 0], [16.6, R, -11, 0], [-24, K, -16.6, -Math.PI / 2], [-3, K, -16.6, Math.PI / 2], [-13, 0, 14, 0], [10, 0, 14.4, 0], [-28, K, 23.4, 0], [4, K, 23.2, 0], [-8, H, 28, 0], ...DOWN_SPAWNS.theirs])
export const STRIPMALL_DEEP = his.length, STRIPMALL_SPAWNS = [...his, ...theirs]
export type { Pen }
