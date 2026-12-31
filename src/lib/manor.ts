import type { Color } from 'three'
import { dice } from './cargoTextures'
import { grounds } from './manorGrounds'
import type { Solid } from './solids'
import { lightIn, Yard, type Mood, type Pen, type YardSkin } from './yard'

/**
 * ABADDON'S EVIL MANOR CASTLE. Somebody left Heaven under a cloud, bought a house, and kept the staff. A great hall with a
 * gallery round it, a chapel with a way up into the roof, a throne nobody has been invited to sit on, and a good deal between
 * the walls that is not on the plan. Round all of that there is as much again and more: see src/lib/manorGrounds.ts. What moves in it is in src/lib/manorWorks.ts. It is on the same map as the rest of BTM,
 * out past Small Mercy.
 */
export const MANOR = { x: 0, z: -2200, /** Half of it each way, walls and yard and all, and half of the house in the middle of it */ east: 92, south: 84, house: { east: 44, south: 38 }, /** Downstairs, and where upstairs starts */ low: 4.1, up: 4.4, /** The rafters in the chapel */ rafters: 8.6, roof: 22 } as const
export const inManor = (z: number) => z < -2100
/** Candles, mostly, and what gets in through the coloured glass */
export const GLOOM: Mood = { sky: [0.37, 0.36, 0.43], ground: [0.26, 0.23, 0.24], sun: [0, 1, 0], bright: [0, 0, 0] }
type Triple = readonly [number, number, number]
type Pair = readonly [number, number]
/** Half a wall */
const T = 0.15, { low: LOW, up: UP, rafters: RAFTERS } = MANOR, yard = new Yard(MANOR.x, MANOR.z), E = Math.PI / 2

// ---- Rooms ---------------------------------------------------------------------------------------
/** Panelling up to somebody's chest, and something else the rest of the way */
interface Paint { base: YardSkin; dark: string; rest: YardSkin; pale: string; trim: string }
const paint = (base: YardSkin, dark: string, rest: YardSkin, pale: string, trim = '#5c4526'): Paint => ({ base, dark, rest, pale, trim })
const STATE = paint('planks', '#5e3f2c', 'paper', '#8a3f44', '#a5823c'), HOLY = paint('ashlar', '#7f7a72', 'ashlar', '#a29c90', '#8d7238'), LETTERS = paint('planks', '#5a4029', 'paper', '#56694f', '#86683a'), FEAST = paint('planks', '#63452e', 'paper', '#7d5a36', '#a5823c'), BARE = paint('ashlar', '#6a665f', 'ashlar', '#8a857b', '#4a463f'), SCULLERY = paint('tile', '#9aa39a', 'ashlar', '#a39c8c', '#5c5a50'), BETWEEN = paint('brick', '#5d4f49', 'brick', '#6a5b54', '#3a302b'), NIGHT = paint('planks', '#4f3a34', 'paper', '#4c4a6c', '#8d7238'), GRAVE = paint('ashlar', '#55524c', 'ashlar', '#6c675e', '#3a372f'), BALL = paint('planks', '#5a3a30', 'paper', '#5c2c4c', '#b08c3e'), ARMS = paint('ashlar', '#6a665f', 'paper', '#5a3230', '#8d7238'), OUTSIDE = paint('ashlar', '#77736b', 'ashlar', '#8f8a80', '#5c584f')
export interface ManorRoom { id: string; x: Pair; z: Pair; /** Where its floor is, and its ceiling */ y: number; top: number; paint: Paint; floor: YardSkin; tint: string; over: string; /** No ceiling. What there is instead is in components/Manor.tsx */ sky?: boolean }
const room = (id: string, x: Pair, z: Pair, p: Paint, floor: YardSkin, tint: string, top: number = LOW, y = 0, over = '#40332a'): ManorRoom => ({ id, x, z, y, top, paint: p, floor, tint, over })
/** How far up the walls go, where there is nothing on top of them */
export const BATTLED = 15
export const MANOR_ROOMS: readonly ManorRoom[] = [
  room('hall', [-12, 12], [-14, 14], STATE, 'tile', '#6f6468', 13), room('throne', [-12, 12], [-38, -14.3], HOLY, 'tile', '#5d4a50', 11), room('entry', [-12, 12], [14.3, 30], STATE, 'tile', '#7b7074', 8),
  room('chapel', [-44, -20], [-38, 8], HOLY, 'ashlar', '#6d6962', 15), room('library', [-44, -20], [8.3, 30], LETTERS, 'planks', '#a67d56', 7),
  room('vestry', [-19.7, -12.3], [-38, -14.3], HOLY, 'planks', '#ae885e'), room('westway', [-19.7, -12.3], [-14, 14], STATE, 'planks', '#a88058'), room('priesthole', [-19.7, -12.3], [14.3, 30], BETWEEN, 'planks', '#866a50'),
  room('pantry', [12.3, 19.7], [-38, -14.3], BARE, 'ashlar', '#66625a'), room('eastway', [12.3, 19.7], [-14, 14], STATE, 'planks', '#a88058'), room('tower', [12.3, 19.7], [14.3, 22], BARE, 'ashlar', '#625e57', MANOR.roof), room('strongroom', [12.3, 19.7], [22.3, 30], BETWEEN, 'planks', '#866a50'),
  room('kitchen', [20, 44], [-38, -14.3], SCULLERY, 'tile', '#7c7f78', 5), room('dining', [20, 44], [-14, 14], FEAST, 'planks', '#b08258', 9), room('study', [20, 44], [14.3, 30], LETTERS, 'planks', '#a67d56', 6),
  room('cloister', [-44, 44], [30.3, 38], BARE, 'ashlar', '#6a665e', 5.5),
  // Round the edges
  room('crypt', [-92, -32.3], [-84, -38.3], GRAVE, 'ashlar', '#5d5952', 5), room('ballroom', [-32, 32], [-84, -38.3], BALL, 'planks', '#a8784e', 14), room('dungeon', [32.3, 92], [-84, -38.3], GRAVE, 'ashlar', '#57544d', 4.6),
  room('armoury', [44.3, 92], [-38, -0.15], ARMS, 'ashlar', '#6d6962', 8), room('stables', [44.3, 92], [0.15, 38], BARE, 'mud', '#8a7660', 7),
  { ...room('garden', [-92, -44.3], [-38, 38], OUTSIDE, 'turf', '#6d7f56', BATTLED), sky: true }, { ...room('courtyard', [-92, 92], [38.3, 84], OUTSIDE, 'turf', '#66745a', BATTLED), sky: true },
  // Upstairs, which is only over the two passages
  room('portraits', [-19.7, -12.3], [-14, 14], NIGHT, 'planks', '#9c7552', 8.4, UP), room('nursery', [12.3, 19.7], [-14, 14], NIGHT, 'planks', '#9c7552', 8.4, UP),
]
const named = (id: string) => MANOR_ROOMS.find(r => r.id === id)!
export const manorRoomAt = (x: number, y: number, z: number) => MANOR_ROOMS.filter(r => x > r.x[0] - T && x < r.x[1] + T && z > r.z[0] - T && z < r.z[1] + T && y > r.y - 0.3).sort((a, b) => b.y - a.y)[0] ?? null
/** The rooms nobody is told about, and the only way into each of them is through the books */
export const HIDDEN = ['priesthole'] as const

// ---- Walls ---------------------------------------------------------------------------------------
/** Somewhere to get through: how far along, half how wide, and from how high up to how high up */
export interface Gap { on: 'x' | 'z'; line: number; at: number; half: number; y: number; high: number; kind: 'door' | 'case' | 'gate' | 'crack' }
export const GAPS: Gap[] = []
type Hole = readonly [at: number, kind?: Gap['kind'], y?: number, half?: number, tall?: number]
const SIZES: Record<Gap['kind'], Pair> = { door: [1.05, 2.7], case: [0.9, 2.5], gate: [2.1, 3.5], crack: [0.75, 2.4] }
/** What is left of a rectangle once some others have been cut out of it: along from, to, then up from, to */
export function cutOut([from, to]: Pair, [bottom, top]: Pair, holes: readonly (readonly [number, number, number, number])[]) {
  const edges = [...new Set([from, to, ...holes.flatMap(h => [h[0], h[1]]).filter(e => e > from && e < to)])].sort((a, b) => a - b), out: [number, number, number, number][] = []
  for (let i = 0; i + 1 < edges.length; i++) {
    const [a, b] = [edges[i], edges[i + 1]], mid = (a + b) / 2, left: Pair[] = []; let y = bottom
    for (const h of holes.filter(h => h[0] < mid && h[1] > mid).sort((p, q) => p[2] - q[2])) { if (h[2] > y) left.push([y, Math.min(top, h[2])]); y = Math.max(y, h[3]) } if (y < top) left.push([y, top])
    for (const [y0, y1] of left) { const beside = out.find(o => o[1] === a && o[2] === y0 && o[3] === y1); if (beside) beside[1] = b; else out.push([a, b, y0, y1]) }
  }
  return out
}
function wall(on: 'x' | 'z', line: number, [from, to]: Pair, top: number, holes: readonly Hole[] = [], bottom = 0) {
  const gaps = holes.map(([at, kind = 'door', y = 0, half = SIZES[kind][0], tall = SIZES[kind][1]]): Gap => ({ on, line, at, half, y, high: y + tall, kind })); GAPS.push(...gaps)
  for (const [a, b, y0, y1] of cutOut([from, to], [bottom, top], gaps.map(g => [g.at - g.half, g.at + g.half, g.y, g.high] as const))) yard.solid(on === 'x' ? { x: (a + b) / 2, z: line, hx: (b - a) / 2, hz: T, bottom: y0, top: y1 } : { x: line, z: (a + b) / 2, hx: T, hz: (b - a) / 2, bottom: y0, top: y1 })
}
// The outside of it, which has no doors in. He did not think anybody would want to leave.
for (const s of [-1, 1]) { wall('z', s * 92.15, [-84.3, 84.3], MANOR.roof); wall('x', s * 84.15, [-92.3, 92.3], MANOR.roof) }
// And what used to be the outside of it, which has
wall('z', -44.15, [-38, 38], MANOR.roof, [[-35], [34.6, 'door', 0, 1.6, 3]]); wall('z', 44.15, [-38, 38], MANOR.roof, [[-19], [12.3], [34.6]])
wall('x', -38.15, [-92, 92], MANOR.roof, [[-70], [-42], [-15], [-7.6, 'door', 0, 1.05, 2.4], [7.6, 'door', 0, 1.05, 2.4], [17, 'door', 0, 0.9], [40], [70]]); wall('x', 38.15, [-92, 92], MANOR.roof, [[-68], [-28], [0, 'door', 0, 2.1, 3.5], [33.85], [68]])
for (const s of [-1, 1]) wall('z', s * 32.15, [-84, -38.3], MANOR.roof, [[-60, 'door', 0, 1.6, 3]]); wall('x', 0, [44.3, 92], MANOR.roof, [[68]])
// The long ones, north to south
wall('z', -19.85, [-38, 30.15], 15, [[-26], [-4], [4, 'door', UP], [11], [20, 'case']])
wall('z', -12.15, [-38, 30.15], 13, [[-30, 'case'], [-8], [8], [0, 'door', UP], [24, 'case']])
wall('z', 12.15, [-38, 30.15], MANOR.roof, [[-20], [-8], [8], [0, 'door', UP], [26, 'case']])
wall('z', 19.85, [-38, 30.15], MANOR.roof, [[-22], [-6], [5.3, 'door', UP], [26, 'case']])
// And across
wall('x', -14.15, [-19.7, -12.3], 13, [[-16]]); wall('x', -14.15, [-12, 12], 13, [[0, 'gate']]); wall('x', -14.15, [12.3, 19.7], 13, [[16]]); wall('x', -14.15, [20, 44], 13, [[36]])
wall('x', 8.15, [-44, -20], 15, [[-40]])
wall('x', 14.15, [-19.7, -12.3], 13); wall('x', 14.15, [-12, 12], 13, [[0, 'gate']]); wall('x', 14.15, [12.3, 19.7], MANOR.roof, [[16]]); wall('x', 14.15, [20, 44], 13, [[40, 'gate']])
wall('x', 22.15, [12.3, 19.7], MANOR.roof, [[17.6]])
wall('x', 30.15, [-44.3, -12], 13, [[-32]]); wall('x', 30.15, [-12, 12], 13, [[0, 'gate']]); wall('x', 30.15, [12, 44.3], 13, [[32]])

/** Every side of every room, as far up as its ceiling, with the holes left in */
for (const r of MANOR_ROOMS) yard.draw(pen => {
  pen.stand(0, 0, 0); const big = r.top - r.y > 6.5, p = r.paint
  for (const [on, line, face, [from, to], s] of [['z', r.x[0] - T, r.x[0], r.z, 1], ['z', r.x[1] + T, r.x[1], r.z, -1], ['x', r.z[0] - T, r.z[0], r.x, 1], ['x', r.z[1] + T, r.z[1], r.x, -1]] as const) {
    const gaps = GAPS.filter(g => g.on === on && Math.abs(g.line - line) < 0.01 && g.at > from && g.at < to && g.y < r.top && g.high > r.y)
    const band = (skin: YardSkin, tint: string, y0: number, y1: number, out = 0) => { for (const [a, b, c, d] of cutOut([from, to], [r.y + y0, Math.min(r.top, r.y + y1)], gaps.map(g => [g.at - g.half, g.at + g.half, g.y, g.high] as const))) { const o = face + s * out, fine = d - c < 0.3 ? 9 : big ? to - from > 60 ? 2.4 : 1.7 : to - from > 40 ? 1.8 : 1.1; if (on === 'x') pen.sheet(skin, s > 0 ? [a, c, o] : [b, c, o], [s > 0 ? b - a : a - b, 0, 0], [0, d - c, 0], tint, undefined, fine, [s > 0 ? a : -b, c]); else pen.sheet(skin, s > 0 ? [o, c, b] : [o, c, a], [0, 0, s > 0 ? a - b : b - a], [0, d - c, 0], tint, undefined, fine, [s > 0 ? -b : a, c]) } }
    band('flat', '#1b1512', 0, 0.16, 0.014); band(p.base, p.dark, 0, 1.25); band('flat', p.trim, 1.25, 1.33, 0.02); band(p.rest, p.pale, 1.33, r.top - r.y); band('flat', p.trim, r.top - r.y - 0.2, r.top - r.y - 0.08, 0.03)
    if (big) band('flat', p.trim, 4.05, 4.15, 0.025)
  }
})
// Stone round every way through, with a point on the top of the ones people are meant to use
for (const g of GAPS) yard.draw(pen => {
  if (g.kind === 'crack') return
  const case_ = g.kind === 'case', tall = g.high - g.y, tint = case_ ? '#4a3324' : '#8c857a', skin: YardSkin = case_ ? 'planks' : 'ashlar', w = case_ ? 0.1 : g.kind === 'gate' ? 0.34 : 0.2, deep = T * 2 + 0.16
  pen.stand(g.on === 'x' ? g.at : g.line, g.y, g.on === 'x' ? g.line : g.at, g.on === 'x' ? 0 : E)
  for (const s of [-1, 1]) pen.box(skin, [w, tall + (case_ ? 0.1 : 0), deep], [s * (g.half + w / 2 - 0.04), tall / 2, 0], tint, [0, 0, 0], 'b', 1.2)
  if (case_) { pen.box(skin, [g.half * 2 + 0.24, 0.14, deep], [0, tall + 0.05, 0], tint); return }
  const rise = g.half * 0.55; for (const s of [-1, 1]) pen.box(skin, [Math.hypot(g.half + 0.2, rise) + 0.1, w, deep], [s * (g.half + 0.14) / 2, tall + rise / 2 + 0.05, 0], tint, [0, 0, -s * Math.atan2(rise, g.half + 0.2)], '', 1.2); pen.box('ashlar', [0.3, 0.5, deep + 0.04], [0, tall + rise + 0.05, 0], '#a0988a'); pen.box('ashlar', [g.half * 2, 0.12, deep - 0.06], [0, tall + 0.04, 0], '#6d675e')
})

// ---- Floors, and what holds up the roof ----------------------------------------------------------
for (const r of MANOR_ROOMS) {
  const [x0, x1] = r.x, [z0, z1] = r.z, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, big = r.top - r.y > 6.5
  // Two of the ceilings are also floors
  const over = r.id === 'westway' || r.id === 'eastway'; if (r.y === 0) yard.solid({ x: cx, z: cz, hx: w / 2 + T, hz: d / 2 + T, bottom: r.sky ? MANOR.roof : r.top, top: over ? UP : (r.sky ? MANOR.roof : r.top) + 0.3 }); else yard.solid({ x: cx, z: cz, hx: w / 2 + T, hz: d / 2 + T, bottom: r.top, top: r.top + 0.3 })
  yard.draw(pen => {
    pen.stand(0, 0, 0).sheet(r.floor, [x0 - T, r.y, z1 + T], [w + T * 2, 0, 0], [0, 0, -d - T * 2], r.tint, undefined, w * d > 1500 ? 1.9 : big ? 1.5 : 1.1, [x0, -z1]); if (r.sky) return; pen.sheet('planks', [x0, r.top, z0], [w, 0, 0], [0, 0, d], r.over, undefined, 3, [x0, z0])
    // Beams across the short way, and one down the middle
    const wide = w < d, n = Math.max(1, Math.round((wide ? d : w) / (big ? 5.5 : 2.6))), thick = big ? 0.42 : 0.2; for (let i = 0; i < n; i++) { const at = (i + 0.5) / n; pen.box('planks', wide ? [w, thick, thick * 0.8] : [thick * 0.8, thick, d], wide ? [cx, r.top - thick / 2, z0 + d * at] : [x0 + w * at, r.top - thick / 2, cz], '#3a2a1e', [0, 0, 0], 't', 2.5) }
    // The big ones have ribs as well, coming to a point
    if (big && r.id !== 'tower') for (let i = 0; i < n; i++) { const at = (i + 0.5) / n, span = (wide ? w : d) / 2, foot = Math.max(r.y + 3.6, r.top - span * 0.75), rise = r.top - 0.3 - foot; for (const s of [-1, 1]) { const pts: Triple[] = Array.from({ length: 6 }, (_, k): Triple => { const t = k / 5, o = s * (span - 0.1) * Math.cos(t * E), y = foot + rise * Math.sin(t * E) ** 0.9; return wide ? [cx + o, y, z0 + d * at] : [x0 + w * at, y, cz + o] }); for (let k = 0; k < 5; k++) pen.rod('ashlar', pts[k], pts[k + 1], 0.17, '#7c766b', 6, 0.17, false); pen.rod('ashlar', [pts[0][0], foot - 0.5, pts[0][2]], pts[0], 0.06, '#8c857a', 6, 0.24) } }
  })
}
yard.draw(pen => { pen.stand(0, 0, 0) // Carpet, up the middle, for anybody who thinks it is their day
  for (const [x, z0, z1, wide] of [[0, 14.6, 29.7, 3.2], [0, -13.7, 13.7, 3.2], [0, -33.4, -14.6, 3.2], [-32, -29.5, 7.6, 2.4], [-16, -13.6, 13.6, 2], [16, -13.6, 13.6, 2]] as const) pen.sheet('paper', [x - wide / 2, 0.012, z1], [wide, 0, 0], [0, 0, z0 - z1], '#6e2028', undefined, 1.6).sheet('flat', [x - wide / 2, 0.015, z1], [0.14, 0, 0], [0, 0, z0 - z1], '#8f6d2c', undefined, 2).sheet('flat', [x + wide / 2 - 0.14, 0.015, z1], [0.14, 0, 0], [0, 0, z0 - z1], '#8f6d2c', undefined, 2)
  for (const x of [-16, 16]) pen.sheet('paper', [x - 1, UP + 0.012, 13.6], [2, 0, 0], [0, 0, -27.2], '#3b3560', undefined, 1.6)
})

// ---- Fire ----------------------------------------------------------------------------------------
/** Everything with a flame on it: where, how big, and what it does to the room */
export interface Flame { at: Triple; size: number }
export const FLAMES: Flame[] = []
const CANDLE: Triple = [1.2, 0.72, 0.36], HEARTH: Triple = [2, 0.95, 0.32]
const within = (x: number, y: number, z: number) => { const r = manorRoomAt(x, y, z); return r ? [r.x[0], r.x[1], r.z[0], r.z[1]] as const : undefined }
/** A bracket on a wall with two candles in it, facing `yaw` */
function sconce(x: number, y: number, z: number, yaw: number) {
  const s = Math.sin(yaw), c = Math.cos(yaw), at = (a: number, up: number, out: number): Triple => [x + a * c + out * s, y + up, z - a * s + out * c]
  yard.draw(pen => { pen.stand(x, y, z, yaw).box('iron', [0.14, 0.4, 0.04], [0, 0, 0.02], '#5a4a2c').wire([[0, -0.1, 0.03], [0, -0.16, 0.2], [0, -0.02, 0.24]], 0.016, '#7a6030', 4); for (const a of [-0.13, 0.13]) pen.wire([[0, -0.12, 0.2], [a, -0.08, 0.24], [a, 0.02, 0.24]], 0.014, '#7a6030', 4).rod('flat', [a, 0.02, 0.24], [a, 0.2, 0.24], 0.025, '#d8ccae', 6).rod('iron', [a, 0, 0.24], [a, 0.025, 0.24], 0.055, '#7a6030', 7) })
  for (const a of [-0.13, 0.13]) FLAMES.push({ at: at(a, 0.26, 0.24), size: 1 }); yard.lamp(at(0, 0.3, 0.45), CANDLE, 8.5, within(x + s * 0.4, y, z + c * 0.4))
}
/** One on the floor, as high as somebody's head, with five on it */
function candelabrum(x: number, z: number, y = 0) {
  yard.solid({ x, z, hx: 0.17, hz: 0.17, bottom: y, top: y + 1.5, round: true, handsPass: true })
  yard.draw(pen => { pen.stand(x, y, z).rod('iron', [0, 0, 0], [0, 0.06, 0], 0.2, '#6a5228', 8).rod('iron', [0, 0.06, 0], [0, 1.3, 0], 0.028, '#7a6030', 6).ball('iron', [0.06, 0.06, 0.06], [0, 0.7, 0], '#8a6e36', 1); for (let i = 0; i < 5; i++) { const a = i * 1.257, r = i ? 0.26 : 0, up = i ? 1.38 : 1.5, X = Math.sin(a) * r, Z = Math.cos(a) * r; if (i) pen.wire([[0, 1.1, 0], [X * 0.7, 1.12, Z * 0.7], [X, 1.24, Z], [X, up, Z]], 0.013, '#7a6030', 4); else pen.rod('iron', [0, 1.3, 0], [0, up, 0], 0.02, '#7a6030', 5); pen.rod('flat', [X, up, Z], [X, up + 0.14, Z], 0.022, '#d8ccae', 6) } })
  for (let i = 0; i < 5; i++) { const a = i * 1.257, r = i ? 0.26 : 0; FLAMES.push({ at: [x + Math.sin(a) * r, y + (i ? 1.58 : 1.7), z + Math.cos(a) * r], size: 0.85 }) } yard.lamp([x, y + 1.8, z], CANDLE, 8, within(x, y + 0.5, z))
}
/** A wheel off a cart, on a chain, with wax all over it */
function chandelier(x: number, y: number, z: number, r: number, reach: number) {
  const top = manorRoomAt(x, 0.5, z)!.top, n = Math.round(r * 7)
  yard.draw(pen => { pen.stand(x, y, z); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, b = (i + 1) / 14 * Math.PI * 2; pen.rod('iron', [Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(b) * r, 0, Math.cos(b) * r], 0.05, '#4c3d24', 5, 0.05, false) } for (let i = 0; i < 4; i++) { const a = i * E + 0.4; pen.rod('iron', [Math.sin(a) * r, 0, Math.cos(a) * r], [0, r * 0.9, 0], 0.018, '#3a3226', 4).rod('iron', [Math.sin(a) * r, 0, Math.cos(a) * r], [-Math.sin(a) * r, 0, -Math.cos(a) * r], 0.03, '#4c3d24', 4) } pen.rod('iron', [0, r * 0.9, 0], [0, top - y, 0], 0.028, '#2c2822', 5, 0.028, false); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pen.rod('flat', [Math.sin(a) * r, 0.03, Math.cos(a) * r], [Math.sin(a) * r, 0.24, Math.cos(a) * r], 0.032, '#d8ccae', 6) } })
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; FLAMES.push({ at: [x + Math.sin(a) * r, y + 0.32, z + Math.cos(a) * r], size: 1.15 }) } yard.lamp([x, y + 0.1, z], [CANDLE[0] * 1.2, CANDLE[1] * 1.2, CANDLE[2] * 1.2], reach, within(x, 0.5, z))
}
/** A fireplace, big enough to stand in, against a wall and facing `yaw` */
function hearth(x: number, z: number, yaw: number, wide = 3) {
  const s = Math.sin(yaw), c = Math.cos(yaw), put = (a: number, out: number, w: number, d: number, bottom: number, top: number) => yard.crate('ashlar', '#857d70', [x + a * c + out * s, bottom, z - a * s + out * c], [w, top - bottom, d], { yaw, every: 1 })
  put(-wide / 2 + 0.25, 0.45, 0.5, 0.9, 0, 1.7); put(wide / 2 - 0.25, 0.45, 0.5, 0.9, 0, 1.7); put(0, 0.5, wide + 0.3, 1, 1.7, 2.15); put(0, 0.35, wide - 0.6, 0.7, 2.15, 3.9)
  yard.draw(pen => { pen.stand(x, 0, z, yaw).box('char', [wide - 1, 1.7, 0.04], [0, 0.85, 0.03], '#241d1a').box('ashlar', [wide - 1, 0.1, 1.3], [0, 0.05, 0.6], '#6a645a'); for (let i = 0; i < 5; i++) pen.rod('log', [-0.6 + (i % 2) * 0.1, 0.2 + (i > 2 ? 0.16 : 0), 0.25 + (i % 3) * 0.16], [0.6, 0.2 + (i > 2 ? 0.2 : 0), 0.3 + (i % 3) * 0.14], 0.08, '#5a4030', 6); for (const a of [-1, 1]) pen.ball('ashlar', [0.17, 0.2, 0.17], [a * (wide / 2 - 0.2), 2.3, 0.8], '#a19888', 1) })
  for (const [a, out, k] of [[-0.35, 0.4, 3.4], [0.1, 0.45, 4.4], [0.42, 0.38, 3]]) FLAMES.push({ at: [x + a * c + out * s, 0.55 + k * 0.05, z - a * s + out * c], size: k }); yard.lamp([x + 1.1 * s, 0.9, z + 1.1 * c], HEARTH, 11, within(x + s, 0.5, z + c))
}

// ---- The way up ----------------------------------------------------------------------------------
/** A rail as high as somebody's waist, with a turned post every so often */
function rail(on: 'x' | 'z', line: number, [a, b]: Pair, y: number = UP) {
  yard.solid(on === 'x' ? { x: (a + b) / 2, z: line, hx: (b - a) / 2, hz: 0.05, bottom: y, top: y + 1 } : { x: line, z: (a + b) / 2, hx: 0.05, hz: (b - a) / 2, bottom: y, top: y + 1 })
  yard.draw(pen => { const long = b - a, at = (s: number): Triple => on === 'x' ? [s, y, line] : [line, y, s], n = Math.max(2, Math.round(long / 0.42)); for (const [up, k] of [[0.96, 0.09], [0.08, 0.07]]) pen.stand(...at((a + b) / 2), on === 'x' ? 0 : E).box('planks', [long, k, 0.12], [0, up, 0], '#80583f', [0, 0, 0], '', 1.6); for (let i = 0; i <= n; i++) { const post = i % 6 === 0; pen.stand(...at(a + long * i / n)); if (post) pen.box('planks', [0.13, 1.08, 0.13], [0, 0.54, 0], '#724e38'); else pen.rod('planks', [0, 0.1, 0], [0, 0.5, 0], 0.02, '#8a6248', 5, 0.045, false).rod('planks', [0, 0.5, 0], [0, 0.94, 0], 0.045, '#8a6248', 5, 0.02, false) } })
}
const deck = (x: Pair, z: Pair, top: number = UP, thick = 0.3, tint = '#9c7552') => yard.slab('planks', tint, x, [top - thick, top], z, { every: 1.4 })
const column = (x: number, z: number, h: number, y = 0, r = 0.3) => { yard.solid({ x, z, hx: r, hz: r, bottom: y, top: y + h, round: true }); yard.draw(pen => { pen.stand(x, y, z).rod('ashlar', [0, 0, 0], [0, 0.3, 0], r * 1.45, '#77716a', 8, r * 1.1).rod('ashlar', [0, 0.3, 0], [0, h - 0.4, 0], r * 0.82, '#948d81', 8, r * 0.82, false).rod('ashlar', [0, h - 0.4, 0], [0, h, 0], r * 0.82, '#857e73', 8, r * 1.4) }) }
// A gallery three sides of the hall, and a flight up to each end of it
deck([-12, -9], [-14, 14]); deck([9, 12], [-14, 14]); deck([-9, 9], [11, 14]); for (const s of [-1, 1]) { deck(s < 0 ? [-9, -6.7] : [6.7, 9], [-6.6, -4.3]); yard.steps('ashlar', '#7a736a', [s * 7.85, 0, 2], Math.PI, 2.2, UP, 0.42); rail('z', s * 9, [-13.9, -6.6]); rail('z', s * 9, [-4.3, 11]); rail('x', -6.6, s < 0 ? [-9, -6.7] : [6.7, 9]); rail('z', s * 6.72, [-6.6, -4.3]); for (const z of [-12.6, 4.2, 10.6]) column(s * 9.2, z, UP - 0.3); column(s * 6.9, -6.4, UP - 0.3) }
rail('x', 11, [-9, 9])
// A balcony over the dining room, for the band
deck([20, 23], [-14, 14]); deck([23, 25.3], [4.2, 6.5]); yard.steps('planks', '#9c7552', [24.1, 0, -2.1], 0, 2.2, UP, 0.42); rail('z', 23, [-13.9, 4.2]); rail('z', 23, [6.5, 13.9]); rail('x', 6.5, [23, 25.3]); rail('z', 25.28, [4.2, 6.5]); for (const z of [-12, -4, 10.4]) column(22.8, z, UP - 0.3); column(25.05, 6.3, UP - 0.3)
// The choir, and the stair from there into the roof
deck([-44, -20], [0, 8]); yard.steps('ashlar', '#7a736a', [-42.7, 0, -6.3], 0, 2.2, UP, 0.42); rail('x', 0.05, [-41.6, -20]); for (const x of [-38, -26]) column(x, 0.5, UP - 0.3)
yard.steps('planks', '#4f3a2b', [-28.2, UP, 7.2], E, 1.5, RAFTERS - UP, 0.42); deck([-22.4, -20], [5, 8], RAFTERS, 0.25, '#4a3527')
/** Along the top of the wall, one at a time, and a beam across every so often for anybody braver than that */
deck([-21.4, -20], [-34.4, 5], RAFTERS, 0.25, '#4a3527'); rail('x', 5.02, [-22.4, -21.45], RAFTERS); rail('z', -21.42, [-5.4, 5], RAFTERS); rail('z', -21.42, [-17.4, -6.6], RAFTERS); rail('z', -21.42, [-29.4, -18.6], RAFTERS)
for (const z of [-6, -18, -30]) yard.slab('planks', '#4a3527', [-44, -21.4], [RAFTERS - 0.42, RAFTERS], [z - 0.4, z + 0.4], { every: 1.6 }); yard.slab('planks', '#4a3527', [-44, -42.9], [RAFTERS - 0.42, RAFTERS], [-34, 0], { every: 1.6 })

// ---- Behind the glass ----------------------------------------------------------------------------
/** The wall over the altar with the picture in it, and what is on the other side */
export const MURAL = { x: -32, y: 11.1, z: -34.2, wide: 7, tall: 4.6 } as const
wall('x', MURAL.z, [-44, -20], 15, [[-20.72, 'crack', RAFTERS, 0.68, 2.6]], RAFTERS - 0.55); deck([-44, -20], [-38, MURAL.z + T], RAFTERS, 0.3, '#3d2c22')
yard.draw(pen => { pen.stand(0, 0, 0); for (const s of [-1, 1]) for (const [a, b, y0, y1] of cutOut([-44, -20], [RAFTERS - 0.55, 15], [[-21.4, -20.04, RAFTERS, RAFTERS + 2.6]])) pen.sheet('ashlar', s > 0 ? [a, y0, MURAL.z + T] : [b, y0, MURAL.z - T], [s > 0 ? b - a : a - b, 0, 0], [0, y1 - y0, 0], '#a29c90', undefined, 1.5, [a, y0]); pen.box('ashlar', [24, 0.5, 0.7], [-32, RAFTERS - 0.6, MURAL.z], '#8c857a', [0, 0, 0], '', 1.5) })
/** Somebody who came up here to be alone, and was joined */
export const MANOR_BREAK = { at: [MANOR.x - 29.4, RAFTERS, MANOR.z - 37.2] as const, yaw: 0.5 }

// ---- Furniture -----------------------------------------------------------------------------------
const WOOD = '#8a6040', DARK = '#5e4433', GILT = '#8d6f34'
function pew(x: number, z: number, long = 6.4) { yard.solid({ x, z: z + 0.08, hx: long / 2, hz: 0.24, bottom: 0, top: 0.48 }); yard.solid({ x, z: z + 0.32, hx: long / 2, hz: 0.06, bottom: 0, top: 1.05 }); yard.draw(pen => { pen.stand(x, 0, z).box('planks', [long, 0.07, 0.46], [0, 0.45, 0.06], WOOD).box('planks', [long, 0.6, 0.06], [0, 0.76, 0.32], WOOD, [-0.08, 0, 0]); for (const s of [-1, 1]) pen.box('planks', [0.08, 1.12, 0.56], [s * (long / 2 - 0.04), 0.56, 0.1], DARK) }) }
function table(x: number, z: number, w: number, d: number, tint = WOOD, h = 0.86) { yard.solid({ x, z, hx: w / 2, hz: d / 2, bottom: h - 0.12, top: h }); for (const a of [-1, 1]) for (const b of [-1, 1]) yard.crate('planks', DARK, [x + a * (w / 2 - 0.16), 0, z + b * (d / 2 - 0.16)], [0.14, h - 0.12, 0.14]); yard.draw(pen => { pen.stand(x, h - 0.06, z).box('planks', [w, 0.12, d], [0, 0, 0], tint, [0, 0, 0], '', 1.2) }) }
/** `over` has gone over backwards, some time ago */
function chair(x: number, z: number, yaw: number, over = false) { yard.draw(pen => { pen.stand(x, over ? 0.25 : 0, z, yaw); if (over) pen.tip([-E, 0, 0.1]); pen.box('planks', [0.5, 0.06, 0.5], [0, 0.48, 0], WOOD).box('paper', [0.42, 0.04, 0.42], [0, 0.52, 0], '#6e2028').box('planks', [0.5, 0.86, 0.06], [0, 0.94, -0.22], WOOD); for (const a of [-1, 1]) { pen.box('planks', [0.06, 0.48, 0.06], [a * 0.21, 0.24, 0.21], DARK).box('planks', [0.06, 0.48, 0.06], [a * 0.21, 0.24, -0.21], DARK).ball('flat', [0.045, 0.06, 0.045], [a * 0.22, 1.42, -0.22], GILT) } }) }
/** Books, floor to as high as it goes, facing `yaw`. Not one of them has been taken down to be read. */
export function books(pen: Pen, wide: number, high: number, seed: number, deep = 0.42) {
  const r = dice(seed), floors = Math.max(2, Math.round(high / 0.46)), SPINES = ['#5a2a22', '#2f3f34', '#4a3a24', '#2a2f48', '#6b5a3a', '#3b2430', '#574a44', '#7a3d28']; for (const s of [-1, 1]) pen.box('planks', [0.07, high, deep], [s * (wide / 2 - 0.035), high / 2, 0], WOOD); pen.box('planks', [wide, high, 0.03], [0, high / 2, -deep / 2 + 0.02], DARK).box('planks', [wide + 0.08, 0.1, deep + 0.06], [0, high, 0], WOOD).box('planks', [wide, 0.12, deep], [0, 0.06, 0], WOOD)
  for (let f = 0; f < floors; f++) { const y = 0.12 + f * (high - 0.14) / floors, room_ = (high - 0.14) / floors; pen.box('planks', [wide - 0.12, 0.035, deep - 0.04], [0, y, 0], WOOD); let x = -wide / 2 + 0.09; while (x < wide / 2 - 0.12) { const w = 0.05 + r() * 0.09, h = room_ * (0.55 + r() * 0.32); if (r() < 0.9) pen.box('flat', [w * 0.94, h, deep * 0.62], [x + w / 2, y + 0.018 + h / 2, 0.02 + r() * 0.05], SPINES[Math.floor(r() * SPINES.length)], [0, 0, r() < 0.1 ? 0.16 : 0], 'Zb'); x += w } }
}
function shelf(x: number, z: number, yaw: number, wide: number, high: number, seed: number) { yard.solid({ x, z, hx: wide / 2, hz: 0.22, bottom: 0, top: high, ...(yaw && { yaw }) }); yard.draw(pen => { pen.stand(x, 0, z, yaw); books(pen, wide, high, seed) }) }
/** Nobody in it. Probably. */
function armour(x: number, z: number, yaw: number) {
  yard.crate('ashlar', '#5d5850', [x, 0, z], [0.8, 0.22, 0.8], { yaw }); yard.solid({ x, z, hx: 0.3, hz: 0.3, bottom: 0.22, top: 2.1, round: true })
  yard.draw(pen => { const S = '#8b8d90', D = '#5c5e62'; pen.stand(x, 0.22, z, yaw); for (const s of [-1, 1]) pen.rod('iron', [s * 0.12, 0, 0], [s * 0.12, 0.5, 0.01], 0.065, S, 7, 0.08).ball('iron', [0.09, 0.09, 0.1], [s * 0.12, 0.52, 0.03], D, 1).rod('iron', [s * 0.12, 0.52, 0], [s * 0.1, 0.96, 0], 0.085, S, 7, 0.1).box('iron', [0.12, 0.08, 0.26], [s * 0.12, 0.04, 0.06], D).ball('iron', [0.13, 0.12, 0.14], [s * 0.27, 1.46, 0], S, 1).rod('iron', [s * 0.29, 1.42, 0], [s * 0.31, 1.12, 0.08], 0.055, S, 7).rod('iron', [s * 0.31, 1.12, 0.08], [s * 0.12, 1.02, 0.3], 0.05, D, 7).ball('iron', [0.07, 0.07, 0.07], [s * 0.08, 1.02, 0.32], S, 1)
    pen.rod('iron', [0, 0.92, 0], [0, 1.12, 0], 0.2, D, 9, 0.17).rod('iron', [0, 1.12, 0], [0, 1.5, 0], 0.17, S, 9, 0.23).rod('iron', [0, 1.5, 0], [0, 1.58, 0], 0.22, D, 9, 0.09).ball('iron', [0.13, 0.17, 0.15], [0, 1.73, 0], S, 1).box('flat', [0.17, 0.025, 0.05], [0, 1.75, 0.13], '#070606').wire([[0, 1.9, 0.02], [0, 2.02, -0.06], [0, 1.94, -0.22], [0, 1.7, -0.26]], 0.03, '#6e2028', 5).rod('iron', [0, 0.02, 0.36], [0, 1.1, 0.34], 0.022, '#a3a6aa', 4, 0.045).box('iron', [0.3, 0.035, 0.04], [0, 1.1, 0.34], GILT).rod('planks', [0, 1.1, 0.34], [0, 1.32, 0.33], 0.02, DARK, 5) })
}
/** Him, before. Most of them have had something knocked off. */
function angel(x: number, z: number, yaw: number, y = 0, lost = 0) {
  yard.crate('ashlar', '#6f6960', [x, y, z], [0.9, 0.7, 0.9], { yaw, every: 0.6 }); yard.solid({ x, z, hx: 0.34, hz: 0.34, bottom: y + 0.7, top: y + 2.6, round: true })
  yard.draw(pen => { const S = '#a8a195', D = '#8b8478'; pen.stand(x, y + 0.7, z, yaw).rod('ashlar', [0, 0, 0], [0, 1.05, 0], 0.34, S, 9, 0.19).rod('ashlar', [0, 1.05, 0], [0, 1.45, 0], 0.19, S, 8, 0.23); if (lost !== 1) pen.ball('ashlar', [0.13, 0.16, 0.14], [0, 1.68, 0.05], S, 1, [0.3, 0, 0]); for (const s of [-1, 1]) { pen.rod('ashlar', [s * 0.21, 1.4, 0], [s * 0.24, 1.08, 0.12], 0.07, S, 6, 0.06); if (lost !== 2) pen.rod('ashlar', [s * 0.24, 1.08, 0.12], [s * 0.03, 1.24, 0.3], 0.06, S, 6, 0.045); if (s * lost !== 3) for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.22, long = 1.15 - i * 0.12; pen.box('ashlar', [0.16, long, 0.05], [s * (0.2 + Math.sin(a) * long * 0.42), 1.35 + Math.cos(a) * long * 0.42 - i * 0.07, -0.2 - i * 0.012], i % 2 ? S : D, [0, 0, -s * a]) } } if (lost !== 1) for (let i = 0; i < 7; i++) { const a = i / 9 * Math.PI * 2, b = (i + 1) / 9 * Math.PI * 2; pen.rod('iron', [Math.sin(a) * 0.2, 1.95 + i * 0.008, Math.cos(a) * 0.2], [Math.sin(b) * 0.2, 1.95 + i * 0.008, Math.cos(b) * 0.2], 0.016, GILT, 4) } })
}
function barrel(x: number, z: number, y = 0, tint = '#5c422c') { yard.solid({ x, z, hx: 0.36, hz: 0.36, bottom: y, top: y + 0.95, round: true }); yard.draw(pen => { pen.stand(x, y, z).rod('planks', [0, 0, 0], [0, 0.47, 0], 0.3, tint, 10, 0.37).rod('planks', [0, 0.47, 0], [0, 0.95, 0], 0.37, tint, 10, 0.3); for (const h of [0.12, 0.36, 0.6, 0.84]) pen.rod('iron', [0, h - 0.03, 0], [0, h + 0.03, 0], 0.38 - Math.abs(h - 0.48) * 0.16, '#3a352e', 10, 0.38 - Math.abs(h - 0.48) * 0.16, false) }) }
function coffin(x: number, z: number, yaw: number, ajar = false) { yard.crate('ashlar', '#6d675e', [x, 0, z], [1.1, 0.75, 2.4], { yaw, every: 0.8 }); yard.draw(pen => { pen.stand(x, 0.75, z, yaw).box('ashlar', [1.2, 0.14, 2.5], ajar ? [0.35, 0.07, 0.1] : [0, 0.07, 0], '#8b8478', [0, ajar ? 0.22 : 0, 0], '', 0.8); if (!ajar) pen.box('ashlar', [0.12, 0.05, 1.5], [0, 0.16, 0], '#a19888').box('ashlar', [0.6, 0.05, 0.12], [0, 0.16, -0.3], '#a19888'); else pen.sheet('flat', [-0.5, -0.006, 1.1], [1, 0, 0], [0, 0, -2.2], '#050404') }) }
/** Cloth on a wall, facing `yaw`, with a tear in the bottom of it */
function banner(x: number, y: number, z: number, yaw: number, wide = 1.2, long = 3, tint = '#5e1d26') { yard.draw(pen => { const n = 6; pen.stand(x, y, z, yaw).rod('iron', [-wide / 2 - 0.12, 0.02, 0.08], [wide / 2 + 0.12, 0.02, 0.08], 0.025, GILT, 5); for (let i = 0; i < n; i++) { const w = wide / n, a = -wide / 2 + i * w, d = long * (1 - (i % 2 ? 0.06 : 0.16) - Math.abs(i - 2.5) * 0.03), out = 0.05 + (i % 2) * 0.03; pen.sheet('canvas', [a, -d, out], [w, 0, i % 2 ? -0.03 : 0.03], [0, d, 0], tint, undefined, 1) } pen.box('flat', [wide * 0.5, 0.05, 0.01], [0, -long * 0.42, 0.1], GILT).box('flat', [0.05, wide * 0.8, 0.01], [0, -long * 0.42, 0.1], GILT) }) }

// The hall: himself in armour, eight times, and four flags
chandelier(0, 7.6, -5, 2, 20); chandelier(0, 7.6, 6, 2, 20); for (const s of [-1, 1]) { for (const z of [-11, 5.6]) armour(s * 11.3, z, -s * E); for (const z of [-6, 6.5]) sconce(s * 12, 6.6, z, -s * E); for (const z of [-3, 11.4]) sconce(s * 12, 2.4, z, -s * E); banner(s * 4.4, 10.5, -13.98, 0, 1.6, 4.6); banner(s * 4.4, 10.5, 13.98, Math.PI, 1.6, 4.6); angel(s * 4.6, -11.6, 0, 0, s < 0 ? 2 : 0); candelabrum(s * 3, -12.4); candelabrum(s * 3, 12.6) }
// Where he sits
yard.crate('ashlar', '#6a5a5e', [0, 0, -35], [11, 0.3, 5.6], { every: 1 }); yard.crate('ashlar', '#75646a', [0, 0.3, -35.6], [8, 0.3, 4.4], { every: 1 })
yard.solid({ x: 0, z: -36.6, hx: 1.1, hz: 0.7, bottom: 0.6, top: 1.35 }); yard.solid({ x: 0, z: -37.3, hx: 1.2, hz: 0.25, bottom: 0.6, top: 4.6 }); for (const s of [-1, 1]) yard.solid({ x: s * 1.05, z: -36.7, hx: 0.18, hz: 0.7, bottom: 1.35, top: 1.95 })
yard.draw(pen => { pen.stand(0, 0.6, -36.9).box('ashlar', [2.2, 0.75, 1.4], [0, 0.37, 0.3], '#2f2529', [0, 0, 0], '', 0.7).box('paper', [1.7, 0.12, 1.1], [0, 0.8, 0.35], '#7a1f2a').box('iron', [2.1, 3.2, 0.24], [0, 2.3, -0.38], '#3a2d30', [0, 0, 0], '', 0.8).box('paper', [1.5, 2, 0.05], [0, 1.9, -0.24], '#7a1f2a'); for (const s of [-1, 1]) { pen.box('iron', [0.32, 0.6, 1.4], [s * 1.05, 1.05, 0.3], '#3a2d30').ball('flat', [0.16, 0.18, 0.18], [s * 1.05, 1.45, 0.95], '#cfc4a0', 1); for (let i = 0; i < 5; i++) pen.rod('iron', [s * (0.3 + i * 0.18), 3.7, -0.38], [s * (0.5 + i * 0.36), 5.4 - i * 0.42, -0.42], 0.09, '#4c3a34', 5, 0.012) } pen.rod('iron', [0, 3.8, -0.38], [0, 5.8, -0.4], 0.1, GILT, 5, 0.012) })
for (const s of [-1, 1]) { for (const z of [-32, -26, -20]) column(s * 7.4, z, 11, 0, 0.42); for (const z of [-29, -17.6]) sconce(s * 12, 2.6, z, -s * E); candelabrum(s * 2.6, -34); candelabrum(s * 4.6, -33.2); banner(s * 3.6, 8.6, -37.96, 0, 1.6, 5, '#3a1a22'); angel(s * 10.4, -36, s * -0.6, 0, s < 0 ? 1 : 3); coffin(s * 10, -23, 0, s > 0) } chandelier(0, 6.6, -24, 1.6, 18)
// Where people are let in, and where their coats still are
for (const s of [-1, 1]) { armour(s * 4.2, 28.4, Math.PI); armour(s * 4.2, 16, 0); sconce(s * 12, 2.6, 18.6, -s * E); candelabrum(s * 10.8, 28.8); banner(s * 8, 7, 14.34, 0, 1.4, 3.6); table(s * 9.2, 15.2, 2.4, 0.9) } chandelier(0, 5.6, 22, 1.6, 16); yard.draw(pen => { for (let i = 0; i < 6; i++) { pen.stand(5.8 + i * 0.9, 1.9, 29.9).rod('iron', [0, 0, 0], [0, 0.03, -0.14], 0.02, GILT, 5); if (i % 3 !== 1) pen.box('canvas', [0.5, 1.3, 0.12], [0, -0.66, -0.13], ['#2e2a26', '#3b2a2a', '#2a3238'][i % 3], [0.04, 0, 0.03 * (i % 2)]) } })
// The chapel
for (let i = 0; i < 6; i++) for (const x of [-37.2, -26.8]) { if (i === 3 && x < -30) continue; pew(x, -24.5 + i * 3.1) }
yard.crate('ashlar', '#75706a', [-32, 0, -33.4], [14, 0.3, 7.6], { every: 1 }); yard.crate('ashlar', '#8b8478', [-32, 0.3, -34.4], [4.4, 1.05, 1.5], { every: 0.7 }); yard.draw(pen => { pen.stand(-32, 1.35, -34.4).box('ashlar', [4.7, 0.12, 1.7], [0, 0.06, 0], '#a19888').box('canvas', [1.5, 0.02, 1.76], [0, 0.13, 0], '#6e2028').sheet('canvas', [-0.75, -0.7, 0.87], [1.5, 0, 0], [0, 0.8, 0], '#6e2028').rod('iron', [0, 0.12, -0.5], [0, 2.3, -0.5], 0.05, GILT, 6).rod('iron', [-0.6, 0.75, -0.5], [0.6, 0.75, -0.5], 0.05, GILT, 6) }) // Yes, it is the other way up
for (const s of [-1, 1]) { candelabrum(-32 + s * 3.4, -34.6, 0.3); angel(-32 + s * 6, -35.6, -s * 0.4, 0.3, s < 0 ? 3 : 1); candelabrum(-32 + s * 1.9, -28.4); sconce(-32 + s * 12, 2.6, -14, -s * E); sconce(-32 + s * 12, 2.6, -31, -s * E) } sconce(-20, 6.8, 1.4, -E); chandelier(-32, 7.2, -14, 1.5, 17); chandelier(-32, 7.2, -25, 1.5, 17); sconce(-32, 2.4, 8, Math.PI); sconce(-26, 6.7, 8, Math.PI); for (const [x, z] of [[-42.6, -22], [-42.6, -17]]) coffin(x, z, 0, z === -17)
sconce(-28, 10.6, -38, 0); sconce(-21, 10.6, -12, E - Math.PI); sconce(-20, 10.6, -26, -E)
// An organ, with the pipes in the wrong order, up in the choir
yard.crate('planks', WOOD, [-32, UP, 7.1], [4.6, 1.2, 1.5], { every: 0.9 }); yard.draw(pen => { pen.stand(-32, UP + 1.2, 7.3); const r = dice(901); for (let i = 0; i < 17; i++) { const long = 1.6 + r() * 2.6; pen.rod('iron', [-2.1 + i * 0.262, 0, 0.1 + (i % 2) * 0.2], [-2.1 + i * 0.262, long, 0.1 + (i % 2) * 0.2], 0.1, i % 3 ? '#a39a86' : GILT, 7).box('flat', [0.1, 0.05, 0.02], [-2.1 + i * 0.262, 0.32, (i % 2) * 0.2 - 0.005], '#0c0a09') } pen.box('flat', [2.6, 0.04, 0.3], [0, -0.32, -0.9], '#ddd2b4').box('planks', [2.8, 0.1, 0.4], [0, -0.4, -0.88], DARK) }); for (const x of [-36, -25]) candelabrum(x, 2, UP)
// The library. He has read all of them, and corrected most.
for (const [x, z, yaw, w, seed] of [[-43.7, 13, E, 6, 1], [-43.7, 20, E, 6, 2], [-43.7, 26.6, E, 5, 3], [-36, 8.55, 0, 5, 4], [-29.6, 8.55, 0, 6, 5], [-23.4, 8.55, 0, 5, 6], [-39.5, 29.72, Math.PI, 7, 7], [-25, 29.72, Math.PI, 8, 8], [-20.3, 15.6, -E, 5.8, 9], [-20.3, 26.4, -E, 5.6, 10]] as const) shelf(x, z, yaw, w, 3.6, 410 + seed * 37)
for (const x of [-38, -32.6, -27.2]) { shelf(x, 13.8, E, 4.2, 2.6, 900 + Math.round(-x)); shelf(x + 0.46, 13.8, -E, 4.2, 2.6, 990 + Math.round(-x)) } table(-33, 21.5, 5.4, 1.8); table(-25.6, 21.6, 1.8, 3); for (const [x, z, yaw, over] of [[-34.6, 20.2, Math.PI, 0], [-31.4, 20.2, Math.PI + 0.3, 0], [-33, 23, 0, 1], [-27, 21, E, 0]] as const) chair(x, z, yaw + Math.PI, !!over); chandelier(-33, 4.6, 21.5, 1.4, 21); sconce(-20, 3.6, 22.4, -E); sconce(-44, 4.9, 16.5, E); sconce(-32.5, 4.9, 30, Math.PI); candelabrum(-41.5, 24)
yard.draw(pen => { const r = dice(77); for (const [x, z] of [[-33, 21.5], [-25.6, 21.6]]) for (let i = 0; i < 9; i++) pen.stand(x + (r() - 0.5) * 3.6 * (x < -30 ? 1 : 0.35), 0.89 + (i % 3) * 0.05, z + (r() - 0.5) * (x < -30 ? 1.1 : 2.2), r() * 6).box('flat', [0.22, 0.05, 0.3], [0, 0, 0], ['#5a2a22', '#2f3f34', '#d6c9a4', '#2a2f48'][i % 4]); for (let i = 0; i < 26; i++) pen.stand(-43 + r() * 22, 0.02, 9.6 + r() * 19, r() * 6).box('flat', [0.2, 0.02, 0.28], [0, 0, 0], i % 3 ? '#cbbd96' : '#5a2a22') })
// Between the walls: whoever was hiding in here had made themselves comfortable
yard.crate('planks', DARK, [-18.8, 0, 28], [1.2, 0.5, 2.6]); yard.draw(pen => { pen.stand(-18.8, 0.5, 28).box('canvas', [1.1, 0.16, 2.4], [0, 0.08, 0], '#5a5548').box('canvas', [0.8, 0.14, 0.5], [0, 0.2, -0.9], '#8b8268'); const r = dice(12); for (let i = 0; i < 40; i++) pen.stand(-19.69, 1.4 + Math.floor(i / 10) * 0.24, 16 + (i % 10) * 0.16 + (i % 5 === 4 ? -0.35 : 0), E).box('flat', [0.022, 0.16, 0.006], [0, 0, 0], '#c9bea0', [0, 0, i % 5 === 4 ? 1.2 : (r() - 0.5) * 0.2]) }); table(-18.9, 24.6, 1, 1.4); candelabrum(-13.4, 29); candelabrum(-13.2, 15.2); barrel(-19.2, 17.2); barrel(-19.2, 18); sconce(-19.7, 2.3, 22.6, E)
for (const [x, z, y] of [[13, 23, 0], [13.8, 22.9, 0], [13.4, 23, 0.95], [18.9, 29.2, 0]] as const) barrel(x, z, y); yard.crate('iron', '#5d4a26', [14.2, 0, 29], [1.6, 0.8, 1]); yard.crate('iron', '#5d4a26', [16.2, 0, 29.2], [1.3, 0.7, 0.9], { yaw: 0.2 }); yard.draw(pen => { const r = dice(33); for (let i = 0; i < 46; i++) pen.stand(14.4 + (r() - 0.3) * 2.6, 0.012 + r() * 0.02, 27.8 + (r() - 0.5) * 1.4, r() * 6).rod('flat', [0, 0, 0], [0, 0.012, 0], 0.035, '#c39a3a', 6) }); sconce(19.7, 2.4, 23.6, -E); candelabrum(13, 27.6)
// Vestry, pantry, kitchen
for (const [z, tint] of [[-36.6, WOOD], [-33.2, DARK]] as const) yard.crate('planks', tint, [-19.2, 0, z], [0.9, 2.3, 2.4], { every: 0.9 }); coffin(-16, -34.4, 0, true); table(-13, -24, 1, 3); for (let i = 0; i < 6; i++) yard.draw(pen => { pen.stand(-12.34, 2, -18.6 + i * 0.6, -E).box('canvas', [0.46, 1.5, 0.1], [0, -0.75, 0.12], i % 3 ? '#b9ad94' : '#6e2028', [0.03, 0, 0]).rod('iron', [0, 0, 0], [0, 0, 0.14], 0.018, GILT, 4) }); candelabrum(-13, -36.8); sconce(-19.7, 2.4, -20, E); sconce(-12.3, 2.4, -27, -E)
for (const [x, z, y] of [[13, -37.2, 0], [13.9, -37.3, 0], [14.8, -37.2, 0], [13.4, -37.2, 0.95], [14.3, -37.2, 0.95], [19, -37, 0], [19, -36, 0], [13, -32, 0], [13, -26.6, 0], [13.1, -27.6, 0]] as const) barrel(x, z, y); shelf(19.4, -31, -E, 6, 2.7, 5005); sconce(12.3, 2.4, -30, E); sconce(19.7, 2.4, -18, -E); yard.draw(pen => { for (let i = 0; i < 7; i++) { pen.stand(16, 3.9, -35 + i * 2.2).rod('iron', [0, 0.2, 0], [0, -0.3, 0], 0.012, '#3a352e', 4).ball('flat', [0.13, 0.26, 0.13], [0, -0.56, 0], i % 2 ? '#7a4634' : '#9a6a4a', 1).rod('flat', [0, -0.3, 0], [0, -0.42, 0], 0.03, '#d8ccae', 5) } })
hearth(44, -28, -E, 4.4); table(32, -27, 6.4, 1.8, '#6b523a', 0.94); table(25, -36.9, 7, 1.5, '#6b523a', 0.94); yard.crate('iron', '#2c2926', [36.5, 0, -37], [3.4, 1, 1.5], { every: 0.8 }); yard.crate('ashlar', '#7c776c', [22, 0, -16], [2.6, 0.95, 1.7]); barrel(43, -36.8); barrel(42.2, -37.1); barrel(43.2, -16); chandelier(32, 3.5, -27, 1.2, 14); sconce(20, 2.4, -30, E); sconce(28, 2.4, -14.3, Math.PI); candelabrum(42.6, -21)
yard.draw(pen => { const r = dice(808); for (let i = 0; i < 12; i++) { const x = 27.4 + i * 0.8, long = 0.3 + r() * 0.3; pen.stand(x, 3.05, -27).rod('iron', [0, 1.9, 0], [0, long * 0.4, 0], 0.01, '#2c2822', 4).rod('iron', [0, long * 0.4, 0], [0, 0.02, 0], 0.13 + r() * 0.08, i % 3 ? '#8a5a3a' : '#5c5e62', 8, 0.16) } for (let i = 0; i < 9; i++) pen.stand(29.4 + r() * 5, 0.94, -27.6 + r() * 1.2, r() * 6).box('flat', [0.04, 0.012, 0.3], [0, 0.006, 0], '#a3a6aa').box('planks', [0.045, 0.03, 0.14], [0, 0.015, -0.2], DARK); pen.stand(32.6, 0.95, -27).ball('flat', [0.5, 0.16, 0.3], [0, 0.12, 0], '#7a3a3a', 1).ball('flat', [0.13, 0.12, 0.12], [0.5, 0.12, 0.05], '#8f5046', 1); pen.stand(35.8, 1, -37).rod('iron', [0, 0, 0], [0, 0.6, 0], 0.42, '#1f1d1b', 12, 0.48).rod('flat', [0, 0.52, 0], [0, 0.53, 0], 0.43, '#3d5a2c', 12) })
// Dinner, which was some time ago
table(34, 1, 3, 18, '#8e6242'); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) chair(34 + s * 2.2, -6.4 + i * 2.4, -s * E, (i * 3 + (s > 0 ? 1 : 0)) % 7 === 2); chair(34, -9, 0); chair(34, 11, Math.PI); chandelier(34, 5.4, -4, 1.7, 21); chandelier(34, 5.4, 6, 1.7, 21); hearth(44, 0, -E, 4); sconce(44, 2.8, -10, -E); sconce(44, 2.8, 10, -E); sconce(20, 2.5, 1.5, E); sconce(20, 6.7, -8, E); sconce(20, 6.7, 11, E); for (const x of [27, 31]) angel(x, -13.2, 0, 0, x === 27 ? 3 : 2); armour(43.2, -5.4, -E); armour(43.2, 5.4, -E); banner(28.5, 8.2, 13.98, Math.PI, 1.8, 4.4); banner(33, 8.2, 13.98, Math.PI, 1.8, 4.4)
yard.draw(pen => { const r = dice(515); for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, z = -6.4 + Math.floor(i / 2) * 2.1; pen.stand(34 + s * 1.05, 0.87, z).rod('flat', [0, 0, 0], [0, 0.018, 0], 0.17, '#b8ad95', 10, 0.2).rod('iron', [s * -0.32, 0, 0.2], [s * -0.32, 0.2, 0.2], 0.03, GILT, 6, 0.055); if (r() < 0.6) pen.ball('flat', [0.09, 0.05, 0.08], [0, 0.05, 0], ['#6a4030', '#4c5a30', '#3a2a2e'][i % 3], 1) } for (const z of [-4.4, 1, 6.4]) { pen.stand(34, 0.86, z).rod('iron', [0, 0, 0], [0, 0.03, 0], 0.4, '#8b8d90', 12); pen.ball('flat', [0.3, 0.2, 0.2], [0, 0.18, 0], '#6a4030', 1); for (let i = 0; i < 5; i++) pen.wire([[-0.24 + i * 0.12, 0.2, 0.14], [-0.24 + i * 0.12, 0.38, 0], [-0.24 + i * 0.12, 0.2, -0.14]], 0.012, '#d8ccae', 3) } }); for (const z of [-1.7, 3.7]) { for (const a of [-0.3, 0, 0.3]) FLAMES.push({ at: [34, 1.23, z + a], size: 0.8 }); yard.draw(pen => { pen.stand(34, 0.86, z); for (const a of [-0.3, 0, 0.3]) pen.rod('flat', [0, 0, a], [0, 0.27, a], 0.025, '#d8ccae', 6) }) }
// The study, with whatever he has shot
shelf(26, 14.6, 0, 7, 3.4, 6001); shelf(33.4, 14.6, 0, 5.6, 3.4, 6002); shelf(38.4, 29.72, Math.PI, 6, 3.4, 6003); shelf(25, 29.72, Math.PI, 7, 3.4, 6004); shelf(43.7, 26.2, -E, 5, 3.4, 6005); table(33, 22, 3.4, 1.8, '#4a2f22'); chair(33, 23.6, 0); chair(31.6, 20.2, Math.PI + 0.4); chandelier(33, 4.3, 22, 1.3, 14); hearth(20, 20, E, 3.4); sconce(44, 2.6, 21.6, -E); sconce(28.9, 2.6, 30, Math.PI); candelabrum(42.8, 17.8); armour(22, 28.6, 2.4)
// The passages, and upstairs
for (const s of [-1, 1]) { for (const z of [-10.8, -2.6, 5]) sconce(s * 19.7, 2.4, z, -s * E); sconce(s * 12.3, 2.4, 12.4, s * E); table(s * 13, 2.6, 1, 2.4); for (const z of [-11, 10.6]) sconce(s * 19.7, UP + 2.2, z, -s * E); sconce(s * 12.3, UP + 2.2, -4, s * E); candelabrum(s * 13.2, 12.8, UP); candelabrum(s * 18.8, -12.8, UP) }
yard.crate('planks', '#5e4432', [18.7, UP, -7], [1.7, 0.55, 2.4]); yard.crate('planks', '#5e4432', [18.7, UP, -2], [1.7, 0.55, 2.4]); yard.draw(pen => { for (const z of [-7, -2]) { pen.stand(18.7, UP + 0.55, z).box('canvas', [1.6, 0.2, 2.2], [0, 0.1, 0], '#8b8268').box('canvas', [1.62, 0.06, 1.4], [0, 0.22, 0.4], '#4c3f66').box('planks', [0.08, 0.9, 2.4], [0.84, 0.1, 0], WOOD); for (const a of [-1, 1]) for (const b of [-1, 1]) pen.rod('planks', [a * 0.8, -0.5, b * 1.14], [a * 0.8, 1.8, b * 1.14], 0.04, WOOD, 6) } pen.stand(14, UP, 9).box('planks', [0.12, 0.08, 1], [-0.16, 0.05, 0], '#8a5a34', [0.14, 0, 0]).box('planks', [0.12, 0.08, 1], [0.16, 0.05, 0], '#8a5a34', [0.14, 0, 0]).box('planks', [0.2, 0.3, 0.66], [0, 0.5, 0], '#9a8468').box('planks', [0.14, 0.42, 0.2], [0, 0.76, 0.34], '#9a8468', [0.4, 0, 0]).box('planks', [0.13, 0.15, 0.3], [0, 0.95, 0.5], '#9a8468', [0.3, 0, 0]) }); yard.solid({ x: 14, z: 9, hx: 0.25, hz: 0.45, bottom: UP, top: UP + 0.9 })
// Round the outside
for (let x = -40; x <= 40; x += 8) { if (Math.abs(x) < 4) continue; column(x, 37.2, 5.5, 0, 0.34); if (Math.abs(x) !== 32) (x / 8) % 2 ? angel(x + 3.6, 37.2, Math.PI, 0, Math.abs(x / 8) % 4) : sconce(x + 1.6, 2.6, 30.3, 0) } sconce(-3.4, 2.7, 30.3, 0); sconce(3.4, 2.7, 30.3, 0); candelabrum(-3.4, 37); candelabrum(3.4, 37); candelabrum(-42.8, 31.6); candelabrum(42.8, 31.6); coffin(-24, 32.2, E); coffin(20, 32.2, E, true)

grounds({ yard, sconce, candelabrum, chandelier, hearth, column, deck, rail, armour, angel, barrel, coffin, banner, table, chair, lamp: (at, colour, reach) => { yard.lamp(at, colour, reach, within(at[0], 0.5, at[2])) } })

// ---- The tower -----------------------------------------------------------------------------------
/** Four flights round the inside of it, and a floor under the bell with a hole for the rope */
export const TOWER = { x: 16, z: 18.15, /** Where the rope can be got hold of, and where the bell is */ rope: 1.5, bell: 16.4, belfry: 13.2 } as const
const flight = TOWER.belfry / 4, run = 4.9, stone = '#6f6a61'
{ const [x0, x1] = named('tower').x, [z0, z1] = named('tower').z, W = 1.4; yard.steps('ashlar', stone, [x0 + W / 2, 0, z1 - W], Math.PI, W, flight, run / 11); yard.crate('ashlar', stone, [x0 + W / 2, 0, z0 + W / 2], [W, flight, W], { every: 1 }); yard.steps('ashlar', stone, [x0 + W, flight, z0 + W / 2], E, W, flight, (x1 - x0 - W * 2) / 11); yard.crate('ashlar', stone, [x1 - W / 2, flight, z0 + W / 2], [W, flight, W], { every: 1 }); yard.steps('ashlar', stone, [x1 - W / 2, flight * 2, z0 + W], 0, W, flight, run / 11); yard.crate('ashlar', stone, [x1 - W / 2, flight * 2, z1 - W / 2], [W, flight, W], { every: 1 }); yard.steps('ashlar', stone, [x1 - W, flight * 3, z1 - W / 2], -E, W, flight, (x1 - x0 - W * 2) / 11)
  deck([x0, x0 + W], [z0, z1], TOWER.belfry, 0.3, '#4f3a2b'); deck([x0 + W, x1], [z0, z0 + W], TOWER.belfry, 0.3, '#4f3a2b'); rail('z', x0 + W, [z0 + W, z1 - W], TOWER.belfry); rail('x', z0 + W, [x0 + W, x1], TOWER.belfry)
  sconce(x1, 2.4, 20.8, -E); sconce(x0, 6.4, 18, E); sconce(x1, 9.6, 17, -E); sconce(x0, TOWER.belfry + 2, 18, E); sconce(18, TOWER.belfry + 2, z0, 0)
  yard.draw(pen => { for (const s of [-1, 1]) pen.stand(TOWER.x + s * 1.1, TOWER.bell + 2, TOWER.z).box('planks', [0.3, 0.34, z1 - z0], [0, 0, 0], '#3a2a1e', [0, 0, 0], '', 1.5); pen.stand(TOWER.x, TOWER.bell + 1.8, TOWER.z).box('planks', [2.6, 0.24, 0.3], [0, 0, 0], '#4a3527') }) }

// ---- Coloured glass ------------------------------------------------------------------------------
export const MANOR_PICTURES = ['fall', 'saint', 'sinner', 'eye', 'him', 'before', 'mother', 'cook', 'dog', 'nobody', 'motto', 'rope', 'gate', 'hush', 'lies', 'scratch'] as const
export type ManorPicture = typeof MANOR_PICTURES[number]
/** Glass has the moon behind it, and everything else is only hung up */
export interface ManorSign { id: ManorPicture; at: Triple; yaw: number; wide: number; tall: number; glass?: boolean; frame?: boolean; roll?: number }
const pane = (id: ManorPicture, x: number, y: number, z: number, yaw: number, wide = 2.2, tall = 5): ManorSign => ({ id, at: [x, y, z], yaw, wide, tall, glass: true }), hung = (id: ManorPicture, x: number, y: number, z: number, yaw: number, wide = 1.3, roll = 0): ManorSign => ({ id, at: [x, y, z], yaw, wide, tall: wide * 1.3, frame: true, ...(roll && { roll }) }), words = (id: ManorPicture, x: number, y: number, z: number, yaw: number, wide = 1.2, roll = 0): ManorSign => ({ id, at: [x, y, z], yaw, wide, tall: wide / 2, ...(roll && { roll }) })
export const MANOR_SIGNS: readonly ManorSign[] = [
  { id: 'fall', at: [MURAL.x, MURAL.y + 0.4, MURAL.z + T], yaw: 0, wide: MURAL.wide, tall: MURAL.tall, glass: true },
  ...[-26, -14, -2].map((z, i) => pane((['saint', 'sinner', 'eye'] as const)[i], -44, 5.2, z, E)), ...[-26, -14].map((z, i) => pane((['sinner', 'saint'] as const)[i], -20, 11.6, z, -E, 2, 4)), pane('eye', -7.6, 6.2, -38, 0, 2.4, 5.6), pane('eye', 7.6, 6.2, -38, 0, 2.4, 5.6), ...[-36, -20, -12, 12, 20, 36].map((x, i) => pane((['saint', 'sinner', 'eye'] as const)[i % 3], x, 3.2, 38, Math.PI, 1.7, 3.6)), pane('sinner', 44, 5.8, -5.6, -E, 1.8, 3.8), pane('saint', 44, 5.8, 5.6, -E, 1.8, 3.8), pane('eye', 44, 4.3, 17.6, -E, 1.3, 2.4), pane('eye', 44, 3.4, -33, -E, 1.3, 2.4),
  hung('him', 0, 9.2, -13.98, 0, 2.4), hung('him', 0, 9.4, 13.98, Math.PI, 2.4), ...([['before', -12], ['mother', -8.5], ['nobody', -5], ['dog', -1.5], ['cook', 8], ['him', 11.8]] as const).map(([id, z], i) => hung(id, -19.7, UP + 1.9, z, E, 1.2, (i % 3 - 1) * 0.035)), hung('dog', 12.3, UP + 1.8, 4.6, E, 1.1, 0.05), hung('mother', 12.3, UP + 1.8, -8, E, 1.1), hung('cook', 24, 2.6, -14.3, Math.PI, 1), hung('nobody', 41.8, 2.5, -14, 0, 1.1, -0.06), hung('before', 0, 4.9, 14.3, 0, 1.6), hung('him', 38.6, 2.6, 14.3, 0, 1.2, 0.03),
  // What the yard can see of it, with somebody in and all the lights on
  ...[-80, -58, -36, -14, 14, 27, 49, 80].map((x, i) => pane((['saint', 'sinner', 'eye'] as const)[i % 3], x, 8.4, 38.3, 0, 2.6, 5.6)), ...[-26, -13, 13, 26].map((z, i) => pane((['eye', 'saint', 'sinner'] as const)[i % 3], -44.3, 8.4, z, -E, 2.6, 5.6)), pane('eye', -26.8, 9.6, -38.3, Math.PI, 2.2, 5), pane('eye', 26.8, 9.6, -38.3, Math.PI, 2.2, 5),
  // The big ones, for people who have been asked to dance
  hung('him', 0, 8.4, -83.98, 0, 5), ...([['dog', -26], ['mother', -20], ['before', -11], ['nobody', 11.5], ['cook', 26]] as const).map(([id, x], i) => hung(id, x, 5.4, -38.32, Math.PI, 2.7, (i % 3 - 1) * 0.02)), hung('before', -90, 2.6, -38.32, Math.PI, 1.4), hung('nobody', -32.32, 2.5, -80, -E, 1.4, 0.05), hung('him', 91.96, 6, -20, -E, 2.4), hung('him', 44.32, 4.6, -24, E, 2), hung('dog', 44.32, 3.6, 20, E, 1.8, -0.04), hung('cook', 91.96, 2.6, -46, -E, 1.3, 0.04),
  words('motto', 0, 4.9, 29.98, Math.PI, 3.4), words('motto', 0, 4.4, 30.32, 0, 2.6), words('rope', 14, 2.1, 21.98, Math.PI, 1.1, 0.03), words('gate', -3.5, 2.45, 13.98, Math.PI, 1.1), words('gate', 3.5, 2.45, -13.98, 0, 1.1), words('hush', -22, 2.4, 7.98, Math.PI, 1.1), words('lies', -12.34, 2.1, 19, -E, 1.6, 0.05), words('lies', 19.68, 2.3, 28.4, -E, 1.2, -0.05), words('scratch', -12.02, 1.4, -27.6, E, 1.4), words('scratch', -20.02, 1.5, 17.9, -E, 1.4), words('scratch', 12.02, 1.4, 23.8, -E, 1.4),
]
// Colour, let in by it
for (const s of MANOR_SIGNS) if (s.glass) { const c: Triple = s.id === 'saint' ? [0.3, 0.5, 1.1] : s.id === 'sinner' ? [1.1, 0.24, 0.2] : s.id === 'eye' ? [0.75, 0.42, 1] : [0.95, 0.55, 0.42], out = s.id === 'fall' ? 1.6 : 1; yard.lamp([s.at[0] + Math.sin(s.yaw) * out, s.at[1], s.at[2] + Math.cos(s.yaw) * out], c, s.id === 'fall' ? 11 : 6.5, within(s.at[0] + Math.sin(s.yaw), s.at[1], s.at[2] + Math.cos(s.yaw))) }

// ---- What moves ----------------------------------------------------------------------------------
/** Something for the ones in the ways through, which the works put there and take away */
const inGap = (g: Gap, thick: number): Solid => yard.solid({ x: g.on === 'x' ? g.at : g.line, z: g.on === 'x' ? g.line : g.at, hx: g.on === 'x' ? g.half : thick, hz: g.on === 'x' ? thick : g.half, bottom: g.y, top: g.high, handsPass: true })
export const CASES = GAPS.filter(g => g.kind === 'case'), GATES = GAPS.filter(g => g.kind === 'gate')
const cases = CASES.map(g => yard.solids.indexOf(inGap(g, 0.24))), gates = GATES.map(g => { const s = inGap(g, 0.1); s.gone = true; s.handsPass = false; return yard.solids.indexOf(s) })
/** Gold, on a bracket, as high as somebody's face: where it is, and which way it looks */
export const BRAZIERS: readonly { at: Triple; yaw: number }[] = [
  { at: [-12, 1.35, -1], yaw: E }, { at: [12, 1.35, 1], yaw: -E }, { at: [-12, 1.35, -21], yaw: E }, { at: [12, 1.35, 21], yaw: -E }, { at: [-20, 1.35, -19], yaw: -E }, { at: [-44, 1.35, -10], yaw: E }, { at: [-20, 1.35, 22.4], yaw: -E }, { at: [-19.7, 1.35, -7], yaw: E }, { at: [19.7, 1.35, 9], yaw: -E },
  { at: [20, 1.35, -26], yaw: E }, { at: [44, 1.35, 7.6], yaw: -E }, { at: [34.4, 1.35, 30], yaw: Math.PI }, { at: [-14, 1.35, 30.3], yaw: 0 }, { at: [15, 1.35, 30.3], yaw: 0 }, { at: [-12.3, UP + 1.35, 4], yaw: -E }, { at: [12.3, UP + 1.35, -11], yaw: E }, { at: [-36, UP + 1.35, 8], yaw: Math.PI }, { at: [19.7, 1.35, 18.2], yaw: -E },
  { at: [-32.3, 1.35, -74], yaw: -E }, { at: [-74, 1.35, -38.3], yaw: Math.PI }, { at: [-4, 1.35, -38.3], yaw: Math.PI }, { at: [22, 1.35, -38.3], yaw: Math.PI }, { at: [64, 1.35, -38.3], yaw: Math.PI }, { at: [92, 1.35, -58], yaw: -E }, { at: [44.3, 1.35, -14], yaw: E }, { at: [92, 1.35, 14], yaw: -E }, { at: [-44.3, 1.35, -12], yaw: -E }, { at: [-76, 1.35, 38], yaw: Math.PI }, { at: [-40, 1.35, 38.3], yaw: 0 }, { at: [44, 1.35, 38.3], yaw: 0 }, { at: [92, 1.35, 62], yaw: -E },
]
const ground = yard.ground({ east: MANOR.east, south: MANOR.south, low: 0, roof: MANOR.roof })
export const manorYard = yard, manorSolids = ground.solids, manorContact = ground.contact, manorFloor = ground.floor, collideManor = ground.collide, manorDeck = ground.deck
export const caseSolids: readonly Solid[] = cases.map(i => ground.solids[i]), gateSolids: readonly Solid[] = gates.map(i => ground.solids[i])
export const manorLight = (x: number, y: number, z: number, out: Color) => lightIn(yard, GLOOM, x - MANOR.x, y, z - MANOR.z, null, out, true)
/** What somebody's feet are on */
export const manorUnderfoot = (x: number, y: number, z: number) => { const r = manorRoomAt(x - MANOR.x, y + 0.2, z - MANOR.z); return r?.floor === 'planks' || y > 1 ? 'plate' as const : 'deck' as const }

// ---- Where everybody starts ----------------------------------------------------------------------
/** The Monster is on its feet in front of the throne, at the altar, or at the head of the table */
const his = yard.spots([[0, 0.6, -34.6, Math.PI], [-32, 0.3, -31.2, Math.PI], [38.6, 0, 1, E]])
const guests = yard.spots([[-10.4, 0, 27, -E], [9, 0, 25, E], [-6, 0, 19.4, 0], [6.6, 0, 18, Math.PI], [-41.4, 0, 28.2, 0], [-29.8, 0, 26.4, Math.PI], [-22, 0, 19.4, E], [-41.6, 0, 11, 0], [-14.6, 0, 26.4, 0], [-16, 0, 16.4, Math.PI], [15.4, 0, 25.4, 0], [27, 0, 26.4, 0], [40, 0, 24, E], [36.8, 0, 17.4, 0], [24.6, 0, 17.6, Math.PI], [-36, 0, 34, E], [-8, 0, 34.4, E], [10, 0, 34.4, -E], [38, 0, 34, -E], [28, 0, 33.6, E], [-16.6, 0, 11.4, 0], [16.4, 0, 12, 0], [-16.4, UP, 11, 0], [16.4, UP, 11.4, 0], [0, UP, 12.6, 0], [-34, UP, 3.2, 0], [21.4, UP, 12.4, 0], [26.6, 0, 11.6, 0],
  [-88.6, 0, -76, E], [-41, 0, -42, Math.PI], [-52, 0, -56, 0], [-20, 0, -56, 0], [13, 0, -76, Math.PI], [2, 0, -50, 0], [29.6, UP, -70, 0], [88, 0, -68, -E], [44, 0, -72, 0], [84, 0, -48, E], [47.4, 0, -23.4, E], [86, 0, -30, 0], [88, 0, 22, -E], [66, 0, 26, 0], [-46.6, 0, 20, 0], [-90.8, 0, -10, 0], [-60, 0, 35.4, E], [-86, 0, 60, E], [-36, 0, 64, 0], [14, 0, 46, 0], [52, 0, 60.6, -E], [80, 0, 81.6, -E]])
export const MANOR_DEEP = his.length, MANOR_SPAWNS = [...his, ...guests]
