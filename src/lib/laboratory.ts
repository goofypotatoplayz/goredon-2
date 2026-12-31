import { dice } from './cargoTextures'
import { lightIn, Yard, type Mood, type Pen, type YardSkin } from './yard'
import { buildWings, VATS, WING_SIGNS, WING_STARTS, WINGS } from './labWings'
import type { Solid } from './solids'
import type { Color } from 'three'
import { either } from './fleshTone'

/**
 * THE LABORATORY. Four floors under a car park, and nobody up there has asked about it since. Two corridors run the whole length
 * of the old part with a specimen hall between them (what is all round that is in src/lib/labWings.ts), and there are steel and glass doors in the ceilings of both that come down when
 * somebody hits a keypad. It is on the same map as the rest of BTM, out past the war.
 */
export const LAB = { x: 0, z: -1150, /** Half of it each way */ east: WINGS.east, south: WINGS.south, /** and of the old part, in the middle */ inner: 24, end: 30, /** Corridors and rooms, and the hall */ low: 3.8, high: 11, gallery: 3.6 } as const
export const inLaboratory = (z: number) => z <= -1100 && z >= -1200
/** Underground: nothing gets in from anywhere */
export const BASEMENT: Mood = { sky: [0.31, 0.32, 0.285], ground: [0.22, 0.215, 0.19], sun: [0, 1, 0], bright: [0, 0, 0] }
type Triple = readonly [number, number, number]
type Pair = readonly [number, number]
const yard = new Yard(LAB.x, LAB.z), T = 0.15, { low, high, gallery: UP } = LAB

// ---- What each room is painted -------------------------------------------------------------------
/** Up to somebody's elbow in one thing, and the rest of the way in another */
interface Paint { base: YardSkin; dark: string; rest: YardSkin; pale: string; /** The line along the wall that is meant to tell you where you are */ line: string }
const paint = (base: YardSkin, dark: string, rest: YardSkin, pale: string, line = '#3b3a33'): Paint => ({ base, dark, rest, pale, line })
const RED = paint('concrete', '#6f7767', 'concrete', '#b2ae99', '#8b3527'), BLUE = paint('concrete', '#6f7767', 'concrete', '#b2ae99', '#35606b'), OCHRE = paint('concrete', '#6f7767', 'concrete', '#aba892', '#9a7a2c'), TILED = paint('tile', '#a9b8a6', 'tile', '#c9c9b8'), BARE = paint('concrete', '#8b887c', 'concrete', '#99968a'), GREEN = paint('concrete', '#5f7263', 'concrete', '#a9aa94', '#40503f'), CREAM = paint('planks', '#7a6a50', 'concrete', '#b7ab8a', '#5a4a34'), BRICK = paint('brick', '#8d8377', 'brick', '#a59a8c'), STEEL = paint('tile', '#7f9290', 'concrete', '#9ba5a1', '#9a7a2c')
export interface LabRoom { id: string; x: Pair; z: Pair; h: number; paint: Paint; floor: YardSkin; tint: string }
const room = (id: string, x: Pair, z: Pair, p: Paint, floor: YardSkin = 'vinyl', tint = '#8f9184', h: number = low): LabRoom => ({ id, x, z, h, paint: p, floor, tint })
export const LAB_ROOMS: readonly LabRoom[] = [
  room('west', [-16, -12.8], [-30, 30], RED), room('east', [12.8, 16], [-30, 30], BLUE), room('north', [-12.8, 12.8], [-30, -26.8], OCHRE), room('south', [-12.8, 12.8], [26.8, 30], OCHRE), room('across', [-12.8, 12.8], [-16.7, -13.7], OCHRE), room('along', [-12.8, 12.8], [13.7, 16.7], OCHRE),
  room('hall', [-12.5, 12.5], [-13.4, 13.4], GREEN, 'concrete', '#777a70', high),
  room('control', [-12.5, 0], [-26.5, -17], CREAM, 'vinyl', '#7f7a68'), room('mess', [0.3, 12.5], [-26.5, -17], TILED, 'vinyl', '#a0937a'), room('morgue', [-12.5, 0], [17, 26.5], TILED, 'tile', '#87918a'), room('generator', [0.3, 12.5], [17, 26.5], BRICK, 'plate', '#7e7a70'),
  room('chemistry', [-24, -16.3], [-30, -14.2], TILED, 'vinyl', '#8a9080'), room('cells', [-24, -16.3], [-13.9, 1.5], BARE, 'concrete', '#77736a'), room('cold', [-24, -16.3], [1.8, 15.5], STEEL, 'plate', '#7c8686'), room('plant', [-24, -16.3], [15.8, 30], BRICK, 'concrete', '#6f6a60'),
  room('surgery', [16.3, 24], [-30, -16], TILED, 'tile', '#8f988c'), room('records', [16.3, 24], [-15.7, -2], CREAM, 'vinyl', '#8b7f66'), room('machines', [16.3, 24], [-1.7, 13], STEEL, 'plate', '#737a7a'), room('lockers', [16.3, 24], [13.3, 30], TILED, 'tile', '#93938a'),
  // And all the way round the outside of that
  room('farwest', [-WINGS.ring[1], -WINGS.ring[0]], [-30, 30], RED), room('fareast', [...WINGS.ring], [-30, 30], BLUE),
  room('vats', [-WINGS.east, -WINGS.far], [-30, 30], GREEN, 'concrete', '#74776c', WINGS.vats), room('block', [WINGS.far, WINGS.east], [-30, 30], BARE, 'concrete', '#7c7a70', WINGS.block), room('freight', [-WINGS.east, WINGS.east], [-WINGS.south, -30.3], OCHRE, 'concrete', '#6f6d64', WINGS.freight), room('stores', [-WINGS.east, WINGS.east], [30.3, WINGS.south], STEEL, 'concrete', '#76766a', WINGS.stores),
]
/** The ones with nothing hung under the roof, and corners further apart, because there is so much of them */
const BIG = new Set(['hall', 'vats', 'block', 'freight', 'stores'])
const named = (id: string) => LAB_ROOMS.find(r => r.id === id)!
export const labRoomAt = (x: number, z: number) => LAB_ROOMS.find(r => x > r.x[0] - T && x < r.x[1] + T && z > r.z[0] - T && z < r.z[1] + T)

// ---- Walls ---------------------------------------------------------------------------------------
/** Somewhere to get through: how far along, half how wide, and how high. The low ones are vents, and nothing that has to stand up gets in them. */
export interface Gap { on: 'x' | 'z'; line: number; at: number; half: number; high: number }
export const GAPS: Gap[] = []
export const VENT = { half: 0.62, high: 1.15 } as const
type Hole = readonly [at: number, half?: number, high?: number]
/** A length of wall along `on`, with a different room on each side of it. `sides` are the one nearer nothing, then the one further out. */
function wall(on: 'x' | 'z', line: number, [from, to]: Pair, sides: readonly [string | null, string | null], holes: readonly Hole[] = []) {
  const rooms = sides.map(id => id ? named(id) : null), top = Math.max(...rooms.map(r => r?.h ?? 0)), gaps = holes.map(([at, half = 0.9, tall = 2.4]): Gap => ({ on, line, at, half, high: tall })).sort((a, b) => a.at - b.at); GAPS.push(...gaps)
  const solid = (a: number, b: number, bottom: number, up: number) => yard.solid(on === 'x' ? { x: (a + b) / 2, z: line, hx: (b - a) / 2, hz: T, bottom, top: up } : { x: line, z: (a + b) / 2, hx: T, hz: (b - a) / 2, bottom, top: up })
  const pieces: [number, number, number][] = []; let at = from; for (const g of gaps) { pieces.push([at, g.at - g.half, 0], [g.at - g.half, g.at + g.half, g.high]); at = g.at + g.half } pieces.push([at, to, 0])
  for (const [a, b, bottom] of pieces) if (b - a > 0.01) solid(a, b, bottom, top)
  yard.draw(pen => {
    pen.stand(0, 0, 0)
    rooms.forEach((r, n) => {
      if (!r) return
      const s = n ? 1 : -1, strip = (skin: YardSkin, tint: string, a: number, b: number, y0: number, y1: number, out = 0) => { if (y1 - y0 < 0.01 || b - a < 0.01) return; const o = line + s * (T + out), fine = y1 - y0 < 0.2 ? 9 : BIG.has(r.id) && r.id !== 'hall' ? 2.2 : 1.1; if (on === 'x') pen.sheet(skin, s > 0 ? [a, y0, o] : [b, y0, o], [s > 0 ? b - a : a - b, 0, 0], [0, y1 - y0, 0], tint, undefined, fine, [s > 0 ? a : -b, y0]); else pen.sheet(skin, s > 0 ? [o, y0, b] : [o, y0, a], [0, 0, s > 0 ? a - b : b - a], [0, y1 - y0, 0], tint, undefined, fine, [s > 0 ? -b : a, y0]) }
      const p = r.paint; for (const [a, b, bottom] of pieces) { const band = (skin: YardSkin, tint: string, y0: number, y1: number, out = 0) => strip(skin, tint, a, b, Math.max(bottom, y0), Math.min(r.h, y1), out); band('flat', '#24231f', 0, 0.11, 0.012); band(p.base, p.dark, 0, 1.12); band('flat', p.line, 1.12, 1.2, 0.004); band(p.rest, p.pale, 1.2, r.h) }
    })
    // Steel round every one of them, and most of the paint still on it
    for (const g of gaps) { const vent = g.high < 2, skin: YardSkin = 'rust', tint = vent ? '#8d9187' : '#87917f', w = vent ? 0.05 : 0.09, long = T * 2 + 0.07, put = (a: number, y: number, wide: number, tall: number) => on === 'x' ? pen.box(skin, [wide, tall, long], [a, y, line], tint, [0, 0, 0], 'b') : pen.box(skin, [long, tall, wide], [line, y, a], tint, [0, 0, 0], 'b'); put(g.at - g.half + w / 2 - 0.02, g.high / 2, w, g.high); put(g.at + g.half - w / 2 + 0.02, g.high / 2, w, g.high); put(g.at, g.high + 0.01, g.half * 2 + 0.04, 0.09) }
  })
}
const VENTED: Pair = [VENT.half, VENT.high], WIDE: Pair = [1.3, 2.75]
// The outside of it
for (const r of LAB_ROOMS) { if (r.x[0] === -LAB.east) wall('z', -LAB.east - T, r.z, [null, r.id]); if (r.x[1] === LAB.east) wall('z', LAB.east + T, r.z, [r.id, null]); if (r.z[0] === -LAB.south) wall('x', -LAB.south - T, r.x, [null, r.id]); if (r.z[1] === LAB.south) wall('x', LAB.south + T, r.x, [r.id, null]) }
// The outside of the old part, and the ways through it. One of them was not put there by a builder.
const TALL: Pair = [2, 3.4], ways: Record<string, readonly Hole[]> = { plant: [[26.6]], cells: [[-6.4]], surgery: [[-28.2]], records: [[-13]], machines: [[4.9]], lockers: [[25.5]], west: [[-14.4, ...WIDE]], east: [[14.4, ...WIDE]], north: [[0, ...WIDE]], south: [[0, ...WIDE]] }
for (const r of LAB_ROOMS) { if (r.x[0] === -LAB.inner) wall('z', -LAB.inner - T, r.z, ['farwest', r.id], ways[r.id]); if (r.x[1] === LAB.inner) wall('z', LAB.inner + T, r.z, [r.id, 'fareast'], ways[r.id]); if (Math.abs(r.x[0]) <= LAB.inner && Math.abs(r.x[1]) <= LAB.inner) { const by = ways[r.id]?.filter(() => ['west', 'east', 'north', 'south'].includes(r.id)); if (r.z[0] === -LAB.end) wall('x', -LAB.end - T, r.x, ['freight', r.id], by); if (r.z[1] === LAB.end) wall('x', LAB.end + T, r.x, [r.id, 'stores'], by) } }
wall('x', -LAB.end - T, [-LAB.east, -LAB.inner], ['freight', 'vats'], [[-60, ...TALL], [-34, ...TALL], [-26.15, ...WIDE]]); wall('x', -LAB.end - T, [LAB.inner, LAB.east], ['freight', 'block'], [[26.15, ...WIDE]]); wall('x', LAB.end + T, [-LAB.east, -LAB.inner], ['vats', 'stores'], [[-64, ...TALL], [-40, ...TALL], [-26.15, ...WIDE]]); wall('x', LAB.end + T, [LAB.inner, LAB.east], ['block', 'stores'], [[26.15, ...WIDE]])
wall('z', -WINGS.ring[1] - T, [-30, 30], ['vats', 'farwest'], [[-20, ...TALL], [0, ...TALL], [16, ...TALL]]); wall('z', WINGS.ring[1] + T, [-30, 30], ['fareast', 'block'], [[-12, ...TALL], [0, ...TALL], [17, ...TALL]])
// Down each side of the two long corridors
wall('z', -16.15, [-30.3, -14.05], ['chemistry', 'west'], [[-26.5], [-18]]); wall('z', -16.15, [-14.05, 1.65], ['cells', 'west'], [[-11], [-2]]); wall('z', -16.15, [1.65, 15.65], ['cold', 'west'], [[4.5], [12.4]]); wall('z', -16.15, [15.65, 30.3], ['plant', 'west'], [[19], [28]])
wall('z', 16.15, [-30.3, -15.85], ['east', 'surgery'], [[-27], [-19]]); wall('z', 16.15, [-15.85, -1.85], ['east', 'records'], [[-13], [-4.2]]); wall('z', 16.15, [-1.85, 13.15], ['east', 'machines'], [[1], [10.8]]); wall('z', 16.15, [13.15, 30.3], ['east', 'lockers'], [[16.5], [27]])
wall('z', -12.65, [-26.8, -16.7], ['west', 'control'], [[-21]]); wall('z', -12.65, [-13.7, 13.7], ['west', 'hall'], [[-8.6, ...WIDE], [5, ...WIDE]]); wall('z', -12.65, [16.7, 26.8], ['west', 'morgue'], [[22]])
wall('z', 12.65, [-26.8, -16.7], ['mess', 'east'], [[-22]]); wall('z', 12.65, [-13.7, 13.7], ['hall', 'east'], [[-5, ...WIDE], [8.6, ...WIDE]]); wall('z', 12.65, [16.7, 26.8], ['generator', 'east'], [[21]])
// Then across
wall('x', -26.65, [-12.5, 0.15], ['north', 'control'], [[-9]]); wall('x', -26.65, [0.15, 12.5], ['north', 'mess'], [[6]]); wall('x', -16.85, [-12.5, 0.15], ['control', 'across'], [[-6]]); wall('x', -16.85, [0.15, 12.5], ['mess', 'across'], [[9]]); wall('x', -13.55, [-12.5, 12.5], ['across', 'hall'], [[2.4, ...WIDE]])
wall('x', 13.55, [-12.5, 12.5], ['hall', 'along'], [[-2.4, ...WIDE]]); wall('x', 16.85, [-12.5, 0.15], ['along', 'morgue'], [[-8]]); wall('x', 16.85, [0.15, 12.5], ['along', 'generator'], [[6]]); wall('x', 26.65, [-12.5, 0.15], ['morgue', 'south'], [[-5]]); wall('x', 26.65, [0.15, 12.5], ['generator', 'south'], [[9]])
wall('z', 0.15, [-26.5, -17], ['control', 'mess'], [[-19]]); wall('z', 0.15, [17, 26.5], ['morgue', 'generator'], [[24.6, ...VENTED]])
wall('x', -14.05, [-24, -16.3], ['chemistry', 'cells'], [[-18.2, ...VENTED]]); wall('x', 1.65, [-24, -16.3], ['cells', 'cold'], [[-18.6]]); wall('x', 15.65, [-24, -16.3], ['cold', 'plant'], [[-18, ...VENTED]])
wall('x', -15.85, [16.3, 24], ['surgery', 'records'], [[18]]); wall('x', -1.85, [16.3, 24], ['records', 'machines'], [[22.8, ...VENTED]]); wall('x', 13.15, [16.3, 24], ['machines', 'lockers'], [[18.2]])

// ---- Floors, ceilings, and what is wrong with them -----------------------------------------------
for (const r of LAB_ROOMS) {
  const [x0, x1] = r.x, [z0, z1] = r.z, w = x1 - x0, d = z1 - z0; yard.solid({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: w / 2 + T, hz: d / 2 + T, bottom: r.h, top: r.h + 0.3 })
  yard.draw(pen => {
    pen.stand(0, 0, 0).sheet(r.floor, [x0 - T, 0, z1 + T], [w + T * 2, 0, 0], [0, 0, -d - T * 2], r.tint, undefined, BIG.has(r.id) && r.id !== 'hall' ? 1.7 : 1.1, [x0, -z1]).sheet(BIG.has(r.id) ? 'rust' : 'padded', [x0, r.h, z0], [w, 0, 0], [0, 0, d], BIG.has(r.id) ? '#4d504a' : '#7e7c6d', undefined, BIG.has(r.id) ? 3 : 1.6, [x0, z0])
    // Whatever was up there has started to come down
    const k = dice(Math.round(x0 * 7 + z0 * 3 + 900)); if (!BIG.has(r.id)) for (let i = 0; i < Math.round(w * d / 22); i++) { const x = x0 + 0.7 + k() * (w - 1.4), z = z0 + 0.7 + k() * (d - 1.4); pen.stand(x, r.h - 0.004, z).sheet('flat', [-0.35, 0, -0.35], [0.7, 0, 0], [0, 0, 0.7], '#0b0b0a'); if (k() < 0.6) pen.stand(x + 0.34, r.h - 0.3, z, k() * 0.5).box('padded', [0.68, 0.02, 0.66], [0, 0, 0], '#6f6d5f', [0, 0, 1.1]); for (let j = 0; j < 2; j++) { const a = (k() - 0.5) * 0.5, b = (k() - 0.5) * 0.5, long = 0.15 + k() * 0.4; pen.stand(x, r.h, z).wire([[a, 0, b], [a + 0.04, -long * 0.6, b], [a + (k() - 0.5) * 0.2, -long, b + 0.05]], 0.009, ['#17171a', '#5b2a1c', '#7a6424'][j + Math.floor(k() * 2)]) } }
  })
}

// ---- Pipes ---------------------------------------------------------------------------------------
/** Along a corridor, up out of everybody's way, with a joint every so often and rust coming out of most of them */
function pipes(on: 'x' | 'z', [from, to]: Pair, runs: readonly (readonly [at: number, y: number, r: number, tint: string])[]) {
  yard.draw(pen => {
    const p = (s: number, at: number, y: number): Triple => on === 'x' ? [s, y, at] : [at, y, s]; pen.stand(0, 0, 0)
    for (const [i, [at, y, r, tint]] of runs.entries()) {
      for (let s = from; s < to - 0.1; s += 3) { const e = Math.min(to, s + 3); pen.rod('rust', p(s, at, y), p(e, at, y), r, tint, 8, r, false); if (e < to) pen.rod('rust', p(e - 0.06, at, y), p(e + 0.06, at, y), r * 1.38, '#57493c', 8) }
      for (let s = from + 1.4 + i * 0.3; s < to; s += 4.5) { const c = p(s, at, y); pen.rod('flat', c, [c[0], low, c[2]], 0.014, '#2b2a26', 4, 0.014, false); pen.rod('rust', p(s - 0.025, at, y), p(s + 0.025, at, y), r + 0.018, '#3e3c36', 8) }
    }
  })
}
pipes('z', [-30, 30], [[-15.75, 2.92, 0.13, '#7a6a52'], [-15.44, 3.02, 0.07, '#5c6f66'], [-13.05, 2.98, 0.09, '#8a5440'], [12.98 + 0.14, 2.93, 0.12, '#6b7468'], [13.42, 3.04, 0.055, '#8a7a3c'], [15.72, 2.95, 0.1, '#7c6350']])
pipes('x', [-12.7, 12.7], [[-29.72, 2.95, 0.11, '#6d6f60'], [-27.1, 3.02, 0.07, '#7c5a44'], [-16.42, 2.94, 0.12, '#7a6a52'], [-13.95, 3.02, 0.06, '#5c6f66'], [16.4, 2.95, 0.11, '#8a5440'], [13.98, 3.03, 0.06, '#8a7a3c'], [29.7, 2.94, 0.13, '#6b7468'], [27.1, 3.03, 0.055, '#7c5a44']])
// Over the hall, between the lamps, going down to whatever is stood under them
yard.draw(pen => { pen.stand(0, 0, 0); for (const [x, r, tint] of [[-6.2, 0.2, '#6b6a58'], [6.2, 0.2, '#6b6a58'], [-1.1, 0.28, '#77604a'], [1.2, 0.16, '#5a6a62']] as const) for (let z = -13.4; z < 13.3; z += 3.35) { pen.rod('rust', [x, high - 0.65, z], [x, high - 0.65, z + 3.35], r, tint, 9, r, false).rod('rust', [x, high - 0.65, z + 3.27], [x, high - 0.65, z + 3.43], r * 1.3, '#4b4338', 9); pen.rod('flat', [x, high - 0.65, z + 1], [x, high, z + 1], 0.02, '#26251f', 4, 0.02, false) } for (const z of [-9, 0, 9]) pen.box('rust', [25, 0.36, 0.2], [0, high - 0.2, z], '#43463f', [0, 0, 0], 't') })

// ---- The hall ------------------------------------------------------------------------------------
/** Everything with something in it, or that used to have: where, how wide and tall, and what became of it */
export interface Tank { x: number; z: number; r: number; /** Where the glass starts, and stops */ foot: number; top: number; /** What the water in it is like. None: it is empty. */ water?: string; holds?: 'spine' | 'hand' | 'long' | 'many' | 'head'; /** Where the hole in it is, for one that is broken: which way, and half how wide, in radians from +z towards +x */ open?: readonly [yaw: number, half: number] }
const SICK = '#54682c', AMBER = '#6e4e1c', MURK = '#36554a'
export const TANKS: readonly Tank[] = [
  // The big one. It got out.
  { x: 0, z: -2.2, r: 2.2, foot: 0.3, top: 5.4, open: [0.35, 1.15] },
  { x: -6.2, z: -9, r: 0.92, foot: 0.55, top: 3, water: SICK, holds: 'spine' }, { x: -6.2, z: -4.7, r: 0.92, foot: 0.55, top: 3, water: MURK, holds: 'long' }, { x: -6.2, z: -0.4, r: 0.92, foot: 0.55, top: 3, open: [1.9, 0.7] }, { x: -6.2, z: 3.8, r: 0.92, foot: 0.55, top: 3, water: AMBER, holds: 'many' }, { x: -6.2, z: 10.6, r: 0.92, foot: 0.55, top: 3, water: SICK, holds: 'head' },
  { x: 6.2, z: -10.2, r: 0.92, foot: 0.55, top: 3, water: MURK, holds: 'head' }, { x: 6.2, z: -5.6, r: 0.92, foot: 0.55, top: 3, water: AMBER, holds: 'long' }, { x: 6.2, z: -1.3, r: 0.92, foot: 0.55, top: 3, water: SICK, holds: 'many' }, { x: 6.2, z: 3, r: 0.92, foot: 0.55, top: 3 }, 
  // The small ones, in the cold room, and one nobody has looked behind the shelves for
  { x: -23.1, z: 3.6, r: 0.55, foot: 0.45, top: 2.3, water: MURK, holds: 'hand' }, { x: -23.1, z: 5.4, r: 0.55, foot: 0.45, top: 2.3, water: SICK, holds: 'spine' }, { x: -23.1, z: 7.2, r: 0.55, foot: 0.45, top: 2.3, water: MURK, holds: 'head' }, { x: -23.1, z: 9, r: 0.55, foot: 0.45, top: 2.3, open: [1.5, 0.8] }, { x: -20.5, z: 5.2, r: 0.55, foot: 0.45, top: 2.3, water: AMBER, holds: 'hand' }, { x: -20.5, z: 7.6, r: 0.55, foot: 0.45, top: 2.3, water: SICK, holds: 'many' }, { x: -20.5, z: 10, r: 0.55, foot: 0.45, top: 2.3 },
  { x: -22.55, z: 13.95, r: 1.25, foot: 0.25, top: 2.75, open: [2.75, 1.05] },
  ...VATS,
]
for (const t of TANKS) {
  const { x, z, r, foot, top, open } = t, rim = r + 0.13, lid = Math.min(0.4, r * 0.4)
  yard.solid({ x, z, hx: rim, hz: rim, bottom: 0, top: foot, round: true }); yard.solid({ x, z, hx: rim, hz: rim, bottom: top, top: top + lid, round: true })
  if (open) yard.solid({ x, z, hx: r + 0.04, hz: r + 0.04, bottom: foot, top, round: true, hole: r - 0.06, arc: [open[0] + open[1], open[0] - open[1] + Math.PI * 2] }); else yard.solid({ x, z, hx: r + 0.03, hz: r + 0.03, bottom: foot, top, round: true })
  yard.draw(pen => {
    const n = r > 4 ? 26 : r > 1.5 ? 18 : 12, ceiling = labRoomAt(x, z)!.h; pen.stand(x, 0, z).rod('rust', [0, 0, 0], [0, foot, 0], rim, '#8a9084', n, r + 0.04).rod('rust', [0, top, 0], [0, top + lid, 0], r + 0.05, '#848a7d', n, rim * 0.82).rod('hazard', [0, foot - 0.09, 0], [0, foot - 0.03, 0], rim + 0.012, '#8d8468', n, rim + 0.012, false)
    if (r < 2.3) pen.rod('rust', [0, top + lid, 0], [0, ceiling > low ? high - 0.65 : ceiling, 0], r * 0.2, '#6b6a58', 7, r * 0.2, false).rod('flat', [r * 0.5, top + lid * 0.6, 0], [r * 0.6, ceiling > low ? high - 0.7 : ceiling, 0.1], 0.025, '#1d1d1b', 5, 0.025, false); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; if (open && Math.cos(a - open[0]) > Math.cos(open[1])) continue; pen.rod('rust', [Math.sin(a) * (r + 0.05), foot - 0.05, Math.cos(a) * (r + 0.05)], [Math.sin(a) * (r + 0.05), top + 0.05, Math.cos(a) * (r + 0.05)], r * 0.035, '#767b70', 5, r * 0.035, false) }
    // What is left of the front of it
    if (open) { const k = dice(Math.abs(Math.round(x * 31 + z * 17 + 400)) + 1); for (let i = 0; i < 26; i++) { const a = open[0] + (k() - 0.5) * open[1] * 2, d = r * (0.8 + k() * 1.1), s = 0.05 + k() * 0.13; pen.stand(x + Math.sin(a) * d, d < rim ? foot + 0.006 : 0.008, z + Math.cos(a) * d, k() * 6).plate('flat', [[-s, 0, 0], [s * 0.4, 0, s], [s, 0, -s * 0.5]], ['#8fa39a', '#6d8078', '#a9bab1'][i % 3], () => [0, 0]) } }
  })
}
/** What is in them. Whoever labelled the jars had stopped being specific. */
const PALE = '#b9a98c', RAW = '#8a5a4a', BONE = '#cfc4a0'
function specimen(pen: Pen, { x, z, r, foot, top, holds }: Tank) {
  const mid = (foot + top) / 2, k = r / 0.92, seed = dice(Math.abs(Math.round(x * 41 + z * 23 + 2000)) + 1); pen.stand(x, mid, z, seed() * 6)
  const at = (a: number, y: number, b: number): Triple => [a * k, y * k, b * k]
  if (holds === 'spine') { for (let i = 0; i < 13; i++) { const y = 0.62 - i * 0.1, a = Math.sin(i * 0.42) * 0.1; pen.box('flat', [0.09 * k, 0.07 * k, 0.1 * k], at(a, y, 0), i % 2 ? BONE : '#a8996f', [0, 0, Math.cos(i * 0.42) * 0.3]); if (i > 1 && i < 8) for (const s of [-1, 1]) pen.wire([at(a, y, 0), at(a + s * 0.24, y - 0.02, 0.06), at(a + s * 0.25, y - 0.1, 0.22), at(a + s * 0.08, y - 0.16, 0.28)], 0.013 * k, BONE, 4) } pen.ball('flat', at(0.15, 0.17, 0.18), at(0.04, 0.8, 0.02), BONE, 1).box('flat', at(0.19, 0.07, 0.12), at(0.04, 0.64, 0.1), '#a8996f', [0.3, 0, 0]); for (const s of [-1, 1]) pen.ball('flat', at(0.045, 0.045, 0.04), at(0.04 + s * 0.06, 0.8, 0.17), '#14100c') }
  else if (holds === 'hand') { pen.rod('flat', at(0, -0.7, 0), at(0.03, -0.05, 0), 0.13 * k, PALE, 7, 0.1 * k).rod('flat', at(0, -0.72, 0), at(0, -0.66, 0), 0.14 * k, RAW, 7).box('flat', at(0.3, 0.32, 0.12), at(0.03, 0.12, 0), PALE, [0, 0, 0.05]); for (let i = 0; i < 6; i++) { const a = -0.13 + i * 0.062; pen.wire([at(a + 0.03, 0.26, 0), at(a * 1.5 + 0.03, 0.5, 0.05), at(a * 1.7 + 0.03, 0.68, 0.16)], 0.029 * k, PALE, 5) } }
  else if (holds === 'long') { pen.ball('flat', at(0.17, 0.42, 0.14), at(0, 0.1, 0), PALE, 1).ball('flat', at(0.14, 0.17, 0.16), at(0, 0.62, 0.1), PALE, 1, [0.5, 0, 0]); for (const s of [-1, 1]) { pen.wire([at(s * 0.14, 0.38, 0), at(s * 0.34, 0.1, 0.12), at(s * 0.26, -0.42, 0.2), at(s * 0.3, -0.86, 0.14)], 0.042 * k, PALE, 5).wire([at(s * 0.08, -0.26, 0), at(s * 0.2, -0.36, 0.32), at(s * 0.12, -0.74, 0.12)], 0.05 * k, PALE, 5).ball('flat', at(0.035, 0.05, 0.03), at(s * 0.055, 0.6, 0.24), '#14100c'); for (let i = 0; i < 3; i++) pen.wire([at(s * 0.3, -0.86, 0.14), at(s * (0.26 + i * 0.05), -1.02, 0.2)], 0.013 * k, PALE, 3) } pen.wire([at(0, 0.1, 0.14), at(0.12, 0.5, 0.5), at(0.05, 1.1, 0.3)], 0.022 * k, '#6a3026', 4) }
  else if (holds === 'many') { pen.ball('flat', at(0.3, 0.26, 0.28), at(0, 0.1, 0), RAW, 1, [0.4, 0.3, 0]); for (let i = 0; i < 9; i++) { const a = i * 0.7, y = -0.1 + seed() * 0.2; pen.wire([at(Math.sin(a) * 0.2, y, Math.cos(a) * 0.2), at(Math.sin(a + 0.3) * 0.46, y - 0.2 + seed() * 0.3, Math.cos(a + 0.3) * 0.46), at(Math.sin(a + 0.7) * 0.42, y - 0.55, Math.cos(a + 0.7) * 0.42), at(Math.sin(a + 0.6) * 0.5, y - 0.95, Math.cos(a + 0.6) * 0.5)], 0.035 * k, i % 3 ? RAW : '#6d4338', 5) } for (let i = 0; i < 5; i++) { const a = i * 1.25; pen.ball('flat', at(0.055, 0.055, 0.055), at(Math.sin(a) * 0.24, 0.16 + (i % 2) * 0.1, Math.cos(a) * 0.24), '#c9c4a6', 1).ball('flat', at(0.03, 0.03, 0.03), at(Math.sin(a) * 0.283, 0.16 + (i % 2) * 0.1, Math.cos(a) * 0.283), '#120d09') } }
  else if (holds === 'head') { pen.ball('flat', at(0.27, 0.33, 0.3), at(0, 0.12, 0), PALE, 1).box('flat', at(0.28, 0.16, 0.2), at(0, -0.16, 0.1), PALE, [0.2, 0, 0]).box('flat', at(0.17, 0.05, 0.05), at(0, -0.14, 0.2), '#1a100c', [0.1, 0, 0.1]).ball('flat', at(0.05, 0.08, 0.06), at(0, 0.02, 0.29), PALE); for (const s of [-1, 1]) pen.ball('flat', at(0.07, 0.055, 0.05), at(s * 0.11, 0.12, 0.25), '#120d0a'); for (let i = 0; i < 6; i++) { const a = i * 1.05; pen.wire([at(Math.sin(a) * 0.08, -0.26, Math.cos(a) * 0.06), at(Math.sin(a) * 0.16, -0.5, Math.cos(a) * 0.14), at(Math.sin(a + 0.4) * 0.12, -0.82, Math.cos(a) * 0.2)], 0.022 * k, i % 2 ? '#6a3026' : '#8a7a5a', 4) } pen.wire([at(0.1, 0.4, 0), at(0.2, 0.8, 0.1), at(0.1, 1.1, 0)], 0.018 * k, '#22221f', 4) }
}
for (const t of TANKS) if (t.holds) yard.draw(pen => specimen(pen, t))
// Off the big one: cable as thick as an arm, and a drain nobody unblocked
yard.draw(pen => { const k = dice(77); for (let i = 0; i < 7; i++) { const a = 1.9 + i * 0.55, pts: Triple[] = []; for (let j = 0; j <= 7; j++) { const d = 2.3 + j * 0.5; pts.push([Math.sin(a + Math.sin(j * 0.8 + i) * 0.14) * d, j ? 0.04 : 0.2, -2.2 + Math.cos(a + Math.sin(j * 0.8 + i) * 0.14) * d]) } pen.stand(0, 0, 0).wire(pts, 0.032 + k() * 0.02, ['#1c1c1a', '#2a2622', '#3c2a20'][i % 3], 5) } pen.stand(2.9, 0.006, 1.6).sheet('flat', [-0.5, 0, 0.5], [1, 0, 0], [0, 0, -1], '#0d0e0c'); for (let i = 0; i < 6; i++) pen.box('rust', [1.02, 0.02, 0.06], [0, 0.012, -0.42 + i * 0.17], '#5b5f58') })
// A gallery down each side of it, and a way across
const deck = (x: Pair, z: Pair) => yard.slab('plate', '#8b8f86', x, [UP - 0.16, UP], z, { every: 1.4 }), rail = (on: 'x' | 'z', line: number, [a, b]: Pair) => {
  yard.solid(on === 'x' ? { x: (a + b) / 2, z: line, hx: (b - a) / 2, hz: 0.035, bottom: UP, top: UP + 1 } : { x: line, z: (a + b) / 2, hx: 0.035, hz: (b - a) / 2, bottom: UP, top: UP + 1 })
  yard.draw(pen => { const p = (s: number, y: number): Triple => on === 'x' ? [s, y, line] : [line, y, s], bent = dice(Math.round(line * 9 + a)); pen.stand(0, 0, 0); for (const y of [0.52, 1]) pen.rod('rust', p(a, UP + y), p(b, UP + y), 0.028, '#8a7434', 6); for (let s = a; s <= b + 0.01; s += (b - a) / Math.max(1, Math.round((b - a) / 1.5))) pen.rod('rust', p(s, UP), p(s + (bent() < 0.15 ? 0.12 : 0), UP + 1), 0.026, '#7d6a34', 5); if (on === 'x') pen.box('rust', [b - a, 0.12, 0.02], [(a + b) / 2, UP + 0.06, line], '#54564d'); else pen.box('rust', [0.02, 0.12, b - a], [line, UP + 0.06, (a + b) / 2], '#54564d') })
}
deck([-12.5, -9.5], [-13.4, 13.4]); deck([9.5, 12.5], [-13.4, 13.4]); deck([-9.5, 9.5], [6.1, 7.9])
rail('z', -9.5, [-11.7, 6.1]); rail('z', -9.5, [7.9, 13.35]); rail('z', 9.5, [-13.35, 6.1]); rail('z', 9.5, [7.9, 11.7]); rail('x', 6.1, [-9.5, 9.5]); rail('x', 7.9, [-9.5, 9.5])
for (const s of [-1, 1]) for (const z of [-10.6, -3.4, 2, 10.8]) yard.post('rust', '#54584f', [s * 9.75, 0, z], 0.11, UP - 0.16, 7)
yard.steps('plate', '#7f8378', [-4.3, 0, -12.6], -Math.PI / 2, 1.5, UP, 0.433); yard.steps('plate', '#7f8378', [4.3, 0, 12.6], Math.PI / 2, 1.5, UP, 0.433)
/** Desks with a dead screen on each */
function desk(x: number, z: number, yaw: number, wide = 1.7, screens = 1) {
  yard.crate('rust', '#6d7266', [x, 0, z], [wide, 0.78, 0.72], { yaw, every: 0.9 }); yard.draw(pen => { const k = dice(Math.round(x * 13 + z * 5 + 700)); pen.stand(x, 0.78, z, yaw).box('flat', [wide + 0.06, 0.035, 0.78], [0, 0.012, 0], '#8b8670'); for (let i = 0; i < screens; i++) { const a = (i - (screens - 1) / 2) * 0.62 + (k() - 0.5) * 0.1; pen.box('flat', [0.44, 0.36, 0.38], [a, 0.23, -0.1], '#a39c80', [0, (k() - 0.5) * 0.4, 0]).box('flat', [0.35, 0.26, 0.02], [a, 0.24, 0.1], k() < 0.4 ? '#33442f' : '#14170f', [0, 0, 0]).box('flat', [0.42, 0.025, 0.15], [a, 0.045, 0.25], '#8f8970', [0, (k() - 0.5) * 0.3, 0]) } for (let i = 0; i < 4; i++) pen.box('flat', [0.2, 0.004, 0.28], [(k() - 0.5) * wide * 0.8, 0.035 + i * 0.004, (k() - 0.5) * 0.4], '#cfc7a6', [0, k() * 6, 0]) })
}
const cupboard = (x: number, z: number, w: number, d: number, h: number, tint: string, facing: 'x' | 'X' | 'z' | 'Z', doors: number, skin: YardSkin = 'rust') => { yard.crate(skin, tint, [x, 0, z], [w, h, d], { every: 1 }); yard.draw(pen => { const side = facing === 'x' || facing === 'X', s = facing === 'x' || facing === 'z' ? 1 : -1, long = side ? d : w, k = dice(Math.round(x * 3 + z * 19 + 1300)); pen.stand(x + (side ? s * w / 2 : 0), 0, z + (side ? 0 : s * d / 2), side ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); for (let i = 0; i < doors; i++) { const c = -long / 2 + long * (i + 0.5) / doors, ajar = k() < 0.16 ? 0.35 + k() * 0.8 : 0; pen.box(skin, [long / doors - 0.03, h - 0.12, 0.022], [c + (ajar ? -0.05 : 0), h / 2 + 0.02, ajar ? 0.1 : 0.012], k() < 0.2 ? '#6a4c38' : tint, [0, ajar, 0]).box('flat', [0.02, 0.09, 0.03], [c + long / doors * 0.33, h * 0.55, 0.035], '#2d2d28'); for (let j = 0; j < 3; j++) pen.box('flat', [long / doors * 0.4, 0.012, 0.004], [c, h - 0.22 - j * 0.045, 0.026], '#24251f') } }) }
/** Pressed steel uprights, and whatever nobody took with them */
function shelves(x: number, z: number, w: number, d: number, h: number, seed: number, stock: 'files' | 'jars' | 'boxes') {
  yard.solid({ x, z, hx: w / 2, hz: d / 2, bottom: 0, top: h }); yard.draw(pen => {
    const k = dice(seed), long = d > w, L = long ? d : w, D = long ? w : d, floors = Math.round(h / 0.52); pen.stand(x, 0, z, long ? Math.PI / 2 : 0); for (const a of [-1, 1]) for (const b of [-1, 1]) pen.box('rust', [0.05, h, 0.05], [a * (L / 2 - 0.03), h / 2, b * (D / 2 - 0.03)], '#5c6157'); pen.box('rust', [L - 0.05, h - 0.1, 0.012], [0, h / 2, 0], '#4c5048')
    for (let f = 0; f < floors; f++) { const y = 0.1 + f * (h - 0.12) / floors; pen.box('rust', [L, 0.03, D], [0, y, 0], '#6c7165'); if (f === floors - 1 && k() < 0.4) continue; for (const side of [-1, 1]) for (let a = -L / 2 + 0.1; a < L / 2 - 0.12;) { const wide = stock === 'files' ? 0.055 + k() * 0.07 : stock === 'jars' ? 0.16 : 0.3 + k() * 0.25, tall = stock === 'files' ? 0.28 + k() * 0.08 : stock === 'jars' ? 0.18 + k() * 0.1 : 0.18 + k() * 0.18; if (k() < 0.24) { a += wide * 2; continue } const c = a + wide / 2, tint = stock === 'files' ? ['#7d6a4a', '#5a5f50', '#6e4334', '#8a8064', '#46545a'][Math.floor(k() * 5)] : stock === 'jars' ? ['#7c8a4a', '#8a6a2e', '#5d7a70'][Math.floor(k() * 3)] : ['#8a744c', '#79684a'][Math.floor(k() * 2)]; if (stock === 'jars') pen.rod('flat', [c, y + 0.02, side * D * 0.25], [c, y + tall, side * D * 0.25], 0.06, tint, 6).rod('flat', [c, y + tall, side * D * 0.25], [c, y + tall + 0.03, side * D * 0.25], 0.062, '#3a3a33', 6); else pen.box('flat', [wide * 0.92, tall, D * 0.42], [c, y + 0.015 + tall / 2, side * D * 0.25], tint, [0, 0, stock === 'files' && k() < 0.12 ? 0.22 : 0]); a += wide } }
  })
}
desk(-3.4, 11.7, Math.PI, 1.9, 2); desk(3.2, -11.2, 0, 1.6, 1); yard.crate('planks', '#7a6a4c', [8.2, 0, -12.6], [1, 0.9, 1], { yaw: 0.2 }).crate('planks', '#857350', [8, 0.9, -12.55], [0.7, 0.6, 0.7], { yaw: -0.3 }); yard.post('rust', '#7a6a2e', [-8.4, 0, 11.9], 0.31, 0.92, 10).post('rust', '#5d6b55', [-7.7, 0, 12.5], 0.31, 0.92, 10)
cupboard(-11.9, 12.7, 1, 1, 1.9, '#66705f', 'z', 1); cupboard(12.05, -11, 0.7, 2.2, 1.9, '#6a7264', 'X', 3)

// ---- The rooms round it --------------------------------------------------------------------------
const bench = (x: number, z: number, w: number, d: number, seed: number) => { yard.crate('rust', '#747b70', [x, 0, z], [w, 0.88, d], { every: 0.9 }); yard.draw(pen => { const k = dice(seed), n = Math.round(w * d * 2.6); pen.stand(x, 0.88, z).box('tile', [w + 0.05, 0.05, d + 0.05], [0, 0.015, 0], '#8c958a', [0, 0, 0], 'b', 1); for (let i = 0; i < n; i++) { const a = (k() - 0.5) * (w - 0.24), b = (k() - 0.5) * (d - 0.24), what = k(), tint = ['#7f9150', '#8a6426', '#5f8278', '#a9b0a4', '#6b3a2c'][Math.floor(k() * 5)]; if (what < 0.45) pen.rod('flat', [a, 0.04, b], [a, 0.15 + k() * 0.09, b], 0.045, tint, 6, 0.028).rod('flat', [a, 0.15, b], [a, 0.27, b], 0.018, '#9aa69c', 5); else if (what < 0.7) pen.rod('flat', [a, 0.05, b], [a + 0.11, 0.05, b + 0.05], 0.03, tint, 5); else if (what < 0.85) pen.box('flat', [0.24, 0.17, 0.2], [a, 0.12, b], '#8d8b78', [0, k() * 6, 0]); else pen.box('flat', [0.2, 0.006, 0.28], [a, 0.045, b], '#cbc3a2', [0, k() * 6, 0]) } }) }
// Chemistry
bench(-20.6, -25.4, 1.1, 4.2, 11); bench(-20.6, -19, 1.1, 4, 12); bench(-23.6, -22.2, 0.7, 8.4, 13); shelves(-23.7, -15.9, 0.5, 2.6, 2.1, 14, 'jars'); cupboard(-20.6, -29.6, 2.6, 0.7, 2.3, '#8b9186', 'z', 2, 'plate'); cupboard(-23.4, -29.4, 1, 1, 1.1, '#7c5a2c', 'z', 1)
// Three cells, two of them with the doors off
for (const z of [-8.9, -4.1]) yard.slab('concrete', '#87837a', [-24, -20.35], [0, low], [z - 0.09, z + 0.09], { every: 1.1 })
const bars = (from: number, to: number) => { yard.solid({ x: -20.4, z: (from + to) / 2, hx: 0.04, hz: (to - from) / 2, bottom: 0, top: low }); yard.draw(pen => { pen.stand(-20.4, 0, 0); for (let z = from + 0.06; z < to; z += 0.16) pen.rod('rust', [0, 0, z], [Math.abs(z + 6.6) < 0.4 ? 0.07 : 0, low, z], 0.021, '#4a4b44', 5, 0.021, false); for (const y of [0.05, 1.1, 2.4, 3.1]) pen.box('rust', [0.055, 0.06, to - from], [0, y, (from + to) / 2], '#54564e') }) }
bars(-13.9, -12.1); bars(-10.8, -8.99); bars(-8.81, -7.1); bars(-5.8, -4.19); bars(-4.01, -2.2); bars(-0.9, 1.5)
for (const [i, z] of [-9.6, -4.8, 0.85].entries()) { yard.crate('rust', '#5f635a', [-22.8, 0, z], [1.9, 0.42, 0.8]); yard.draw(pen => { pen.stand(-22.8, 0.42, z).box('padded', [1.8, 0.12, 0.74], [0, 0.05, 0], ['#7a7258', '#6a5c48', '#77725f'][i], [0, 0.02, 0]).box('padded', [0.4, 0.1, 0.5], [-0.68, 0.14, 0], '#8b856c', [0, 0.2, 0.1]) }); yard.post('rust', '#8c9086', [-23.65, 0, z - 3], 0.2, 0.42, 8) }
// The door off the middle one, on the floor where it landed
yard.draw(pen => { pen.stand(-18.7, 0.05, -5.6, 0.5); for (let a = -0.6; a <= 0.61; a += 0.15) pen.rod('rust', [a, 0, -1.1], [a + (Math.abs(a) < 0.2 ? 0.1 : 0), Math.abs(a) < 0.2 ? 0.12 : 0, 1.1], 0.021, '#4a4b44', 5); for (const b of [-1.1, 0, 1.1]) pen.box('rust', [1.3, 0.05, 0.06], [0, 0, b], '#54564e') }); cupboard(-16.75, -6.4, 0.6, 2, 1.8, '#5f675c', 'X', 2)
// The cold room. The shelves were moved there on purpose.
shelves(-20.75, 13.9, 0.5, 2.9, 2.2, 31, 'jars'); bench(-17, 8.4, 0.9, 3, 32); cupboard(-23.6, 11.1, 0.7, 1.1, 1.5, '#7b8a88', 'x', 1, 'plate')
// The plant room
for (const [x, z] of [[-22.4, 19.3], [-22.4, 24]] as const) { yard.solid({ x, z, hx: 1.2, hz: 1.2, bottom: 0, top: 2.6, round: true }); yard.draw(pen => { pen.stand(x, 0, z).rod('rust', [0, 0, 0], [0, 0.25, 0], 1.2, '#46443c', 12).rod('rust', [0, 0.25, 0], [0, 2.3, 0], 1.1, '#7a5240', 12, 1.1, false).rod('rust', [0, 2.3, 0], [0, 2.62, 0], 1.1, '#6d4a3a', 12, 0.4); for (const y of [0.7, 1.4, 2.1]) pen.rod('rust', [0, y, 0], [0, y + 0.06, 0], 1.13, '#4c3a2e', 12, 1.13, false); pen.rod('rust', [0, 2.6, 0], [0, low, 0], 0.16, '#5d5a4c', 8).rod('rust', [1.05, 1.1, 0], [1.6, 1.1, 0], 0.12, '#5d5a4c', 7).rod('rust', [1.6, 1.1, 0], [1.6, low, 0], 0.1, '#5d5a4c', 7).rod('flat', [1.15, 1.65, 0.3], [1.22, 1.65, 0.32], 0.12, '#c9c2a4', 9) }); yard.solid({ x: x + 1.6, z, hx: 0.12, hz: 0.12, bottom: 0.9, top: low, round: true }) }
yard.crate('rust', '#5f6b54', [-18.2, 0, 23.5], [1.3, 1.1, 2.4], { every: 0.8 }).crate('planks', '#7a6a4c', [-23.2, 0, 28.6], [1.1, 1, 1.1], { yaw: 0.15 }).crate('planks', '#857350', [-21.9, 0, 29], [0.8, 0.7, 0.8], { yaw: -0.4 }).post('rust', '#7a5a42', [-17, 0, 25.6], 0.31, 0.92, 10).post('rust', '#7a6a2e', [-23.5, 0, 16.6], 0.31, 0.92, 10)
yard.draw(pen => { pen.stand(-18.2, 1.1, 23.5).rod('rust', [0, 0.1, -0.8], [0, 0.1, 0.8], 0.36, '#6b5a40', 10).rod('rust', [0, 0.3, 0.2], [0, 2.1, 0.2], 0.09, '#5d5a4c', 7) })
// Control, with everything switched off but the light over it
desk(-9.6, -23.2, Math.PI, 2.4, 3); desk(-6.3, -23.4, Math.PI - 0.12, 2.4, 3); desk(-3, -23.2, Math.PI, 2.2, 2); cupboard(-1.6, -26.1, 2.6, 0.7, 2.1, '#5d665b', 'z', 4); desk(-9.2, -18.6, 0.2, 1.6, 1); shelves(-3.2, -17.4, 2.4, 0.5, 2.1, 41, 'files')
yard.draw(pen => { const k = dice(43); for (const [x, z] of [[-9.2, -22], [-6.6, -21.9], [-3.4, -22.2], [-7.6, -19.6]] as const) { pen.stand(x, 0, z, k() * 6); if (k() < 0.3) pen.tip([1.5, 0, 0], [0, 0.2, 0]); pen.box('padded', [0.44, 0.07, 0.42], [0, 0.46, 0], '#4e4636').box('padded', [0.42, 0.44, 0.06], [0, 0.78, -0.2], '#4e4636', [-0.12, 0, 0]).rod('flat', [0, 0.05, 0], [0, 0.44, 0], 0.025, '#2a2a26', 5); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; pen.rod('flat', [0, 0.06, 0], [Math.sin(a) * 0.24, 0.03, Math.cos(a) * 0.24], 0.018, '#2a2a26', 4) } } })
// Where they ate
for (const [x, z, yaw] of [[4, -23.6, 0.08], [8.6, -20.8, -0.1]] as const) { yard.crate('planks', '#8a7a5a', [x, 0.7, z], [1.8, 0.06, 0.85], { yaw }); yard.solid({ x, z, hx: 0.8, hz: 0.34, bottom: 0, top: 0.7, yaw }); yard.draw(pen => { pen.stand(x, 0, z, yaw); for (const a of [-0.8, 0.8]) for (const b of [-0.32, 0.32]) pen.rod('rust', [a, 0, b], [a, 0.7, b], 0.022, '#55584f', 5); for (const s of [-1, 1]) pen.box('planks', [1.7, 0.045, 0.28], [0, 0.43, s * 0.62], '#7b6c50').box('rust', [0.05, 0.42, 0.24], [-0.7, 0.21, s * 0.62], '#55584f').box('rust', [0.05, 0.42, 0.24], [0.7, 0.21, s * 0.62], '#55584f'); pen.rod('flat', [0.3, 0.76, 0.1], [0.3, 0.86, 0.1], 0.04, '#b8ae90', 7).rod('flat', [-0.4, 0.76, -0.1], [-0.4, 0.775, -0.1], 0.11, '#b9b49e', 9).box('flat', [0.09, 0.03, 0.05], [-0.4, 0.79, -0.1], '#5a3324', [0, 0.4, 0]) }) }
cupboard(11.9, -25.4, 0.9, 1.5, 2.05, '#5e3a30', 'X', 1); cupboard(3, -26.1, 3.6, 0.65, 0.95, '#8c8a72', 'z', 5); cupboard(12, -18.2, 0.8, 0.9, 1.75, '#a7a48e', 'X', 1)
// Drawers, all of them full, and two that were being looked at
yard.crate('plate', '#79827e', [-12.05, 0, 20], [0.9, 2.3, 2.2], { every: 1 }).crate('plate', '#79827e', [-12.05, 0, 24.7], [0.9, 2.3, 3.4], { every: 1 })
yard.draw(pen => { for (const z of [19.45, 20.55, 23.6, 24.7, 25.8]) for (const y of [0.42, 1.15, 1.88]) { pen.stand(-11.6, y, z).box('plate', [0.05, 0.66, 1], [0.02, 0, 0], '#8f9893').box('flat', [0.06, 0.05, 0.22], [0.05, 0.05, 0], '#34372f').box('flat', [0.012, 0.09, 0.16], [0.052, 0.2, 0], '#c5bd9d') } pen.stand(-10.9, 1.15, 25.8).box('plate', [1.5, 0.06, 0.8], [0, -0.22, 0], '#8b948f').box('padded', [1.3, 0.2, 0.5], [0, -0.08, 0], '#a19c86', [0, 0, 0.02]) }); yard.solid({ x: -10.9, z: 25.8, hx: 0.75, hz: 0.4, bottom: 0.86, top: 1.16 })
for (const [x, z, sheeted] of [[-7.6, 21.4, 1], [-3.8, 21.6, 0]] as const) { yard.crate('plate', '#828b87', [x, 0.78, z], [0.85, 0.09, 2.1]); yard.solid({ x, z, hx: 0.25, hz: 0.5, bottom: 0, top: 0.78 }); yard.draw(pen => { pen.stand(x, 0, z).rod('rust', [0, 0, 0], [0, 0.78, 0], 0.2, '#6b726e', 8, 0.13); if (sheeted) pen.box('padded', [0.5, 0.2, 1.3], [0, 0.96, -0.2], '#a39e8a', [0.02, 0.03, 0]).ball('padded', [0.13, 0.13, 0.15], [0, 1, 0.68], '#a39e8a', 1).box('padded', [0.86, 0.3, 1.9], [0.02, 0.76, 0], '#989380', [0, 0.02, 0.03]); else pen.sheet('flat', [-0.3, 0.875, 0.7], [0.6, 0, 0], [0, 0, -1.2], either('#3a1511', '#111c48')) }) }
bench(-1, 19, 1.4, 0.8, 51); cupboard(-0.45, 22.4, 0.7, 1.6, 1.9, '#8b948b', 'X', 2)
// What kept the lights on, more or less
yard.crate('rust', '#6c5a34', [4.6, 0, 22], [4.4, 0.35, 1.9], { every: 0.9 }).crate('rust', '#7a6a38', [3.8, 0.35, 22], [2.5, 1.3, 1.3], { every: 0.7 }).crate('rust', '#5a5d54', [5.9, 0.35, 22], [1.3, 0.95, 1.1], { every: 0.7 }); cupboard(12, 24.4, 0.8, 2.4, 2, '#5d6a62', 'X', 3); cupboard(9.4, 17.4, 2, 0.6, 1.9, '#666b5a', 'z', 3); yard.post('rust', '#6b4632', [1.1, 0, 25.8], 0.31, 0.92, 10).post('rust', '#7a6a2e', [1.8, 0, 26], 0.31, 0.92, 10)
yard.draw(pen => { pen.stand(3.8, 1.65, 22); for (let i = 0; i < 6; i++) pen.box('rust', [0.12, 0.2, 1.1], [-1 + i * 0.38, 0.1, 0], '#4c4732'); pen.rod('rust', [-0.9, 0.2, 0.3], [-0.9, 1.55, 0.3], 0.1, '#5a4a3a', 7).rod('rust', [2.1, -0.4, 0], [2.85, -0.4, 0], 0.42, '#525549', 10); for (const [i, z] of [0.3, 0.55, 0.8].entries()) pen.wire([[2.7, -0.6, z], [4, -1.55, z + 0.4], [6, -1.6, z + 1.6], [7.8, -1.6, z + 2], [7.85, -0.4, z + 2]], 0.03, ['#1b1b18', '#5b2a1c', '#1b1b18'][i], 5) })
// Surgery
yard.crate('rust', '#5d6660', [20.3, 0, -23.2], [0.5, 0.75, 0.9]).crate('padded', '#5b5347', [20.3, 0.75, -23.2], [0.8, 0.14, 2.1], { every: 0.7 }); yard.draw(pen => { pen.stand(20.3, 0, -23.2); for (const [a, b] of [[-0.42, -0.5], [0.42, -0.5], [-0.42, 0.7], [0.42, 0.7]]) pen.box('flat', [0.07, 0.03, 0.3], [a, 0.9, b], '#4b3320', [0, 0, 0.2]); pen.rod('rust', [0.1, low, 0], [0.1, 2.62, 0], 0.045, '#8e9389', 6).rod('rust', [0.1, 2.64, 0], [-0.5, 2.42, 0.2], 0.03, '#8e9389', 5).rod('rust', [-0.5, 2.44, 0.2], [-0.5, 2.28, 0.2], 0.16, '#9aa096', 10, 0.36, false).ball('flat', [0.12, 0.05, 0.12], [-0.5, 2.3, 0.2], '#ffffff') })
bench(23.6, -24, 0.7, 5, 61); cupboard(23.55, -18.3, 0.8, 2.4, 2, '#929a8e', 'X', 3); cupboard(20.6, -29.6, 2.8, 0.7, 1.9, '#8a9286', 'z', 4); yard.crate('plate', '#848c86', [18.7, 0.8, -22.4], [0.5, 0.05, 0.8], { yaw: 0.3 }); yard.draw(pen => { const k = dice(63); pen.stand(18.7, 0, -22.4, 0.3); for (const a of [-0.2, 0.2]) for (const b of [-0.34, 0.34]) pen.rod('flat', [a, 0, b], [a, 0.8, b], 0.013, '#6b706a', 4); for (let i = 0; i < 7; i++) pen.box('flat', [0.018, 0.012, 0.2 + k() * 0.1], [-0.17 + i * 0.055, 0.86, (k() - 0.5) * 0.3], i === 4 ? either('#5a1e16', '#16285e') : '#b4bab2', [0, (k() - 0.5) * 0.4, 0]) })
// Records, by the metre
for (const [i, x] of [18.75, 20.75, 22.75].entries()) shelves(x, -9.6 + (i % 2) * 0.5, 0.55, 5, 2.15, 71 + i, i === 1 ? 'boxes' : 'files'); desk(18.3, -3.2, -0.1, 1.6, 1); cupboard(23.6, -14.9, 0.7, 1.2, 1.3, '#66705f', 'X', 1)
// The machines that did the sums
for (const x of [18.7, 21.7]) for (const z of [2.4, 7.4]) { yard.crate('rust', '#4e544f', [x, 0, z], [0.9, 2.1, 3.4], { every: 0.9 }); yard.draw(pen => { const k = dice(Math.round(x * 11 + z)); for (const s of [-1, 1]) { pen.stand(x + s * 0.45, 0, z, s * Math.PI / 2); for (let i = 0; i < 4; i++) { const c = -1.27 + i * 0.85; pen.box('flat', [0.78, 1.9, 0.02], [c, 1.02, 0.008], '#2c302c'); for (let j = 0; j < 9; j++) pen.box('flat', [0.68, 0.13, 0.02], [c, 0.24 + j * 0.2, 0.02], j % 4 === 2 ? '#4f5750' : '#3a403a'); for (let j = 0; j < 5; j++) pen.box('flat', [0.022, 0.022, 0.012], [c - 0.28 + k() * 0.56, 0.24 + Math.floor(k() * 9) * 0.2, 0.034], ['#e0b050', '#8fd070', '#e05038'][Math.floor(k() * 3)]) } } }) }
desk(23.1, 11.9, -Math.PI / 2, 1.6, 1); yard.draw(pen => { for (const [x, z] of [[20.2, 0.4], [20.2, 9.8]] as const) pen.stand(x, 2.1, z).wire([[-1.1, 0, 0.6], [-0.5, 0.75, 0.2], [0.6, 0.8, 0], [1.2, 0, 0.5]], 0.03, '#171715', 5).wire([[-1.1, 0, 0.8], [-0.3, 0.55, 0.5], [0.7, 0.6, 0.4], [1.2, 0, 0.8]], 0.022, '#5b2a1c', 5) })
// Where they changed, and where they were hosed down
cupboard(23.6, 20.6, 0.7, 4.6, 1.95, '#5f6f6a', 'X', 9); cupboard(20, 20.6, 0.9, 3, 1.95, '#66756f', 'X', 6); yard.crate('planks', '#8a7a5a', [21.8, 0, 20.4], [0.4, 0.44, 2.6]); for (const x of [18.2, 21]) yard.slab('tile', '#9aa59a', [x - 0.07, x + 0.07], [0, 2.1], [27.4, 30], { every: 1 }); yard.draw(pen => { for (const x of [17.2, 19.6, 22.5]) pen.stand(x, 0, 29.9).rod('rust', [0, 1, 0], [0, 2.5, 0], 0.02, '#7d837b', 5).rod('rust', [0, 2.5, 0], [0, 2.44, -0.4], 0.02, '#7d837b', 5).rod('rust', [0, 2.45, -0.4], [0, 2.36, -0.42], 0.03, '#7d837b', 8, 0.09).sheet('flat', [-0.14, 0.008, -0.6], [0.28, 0, 0], [0, 0, -0.28], '#0e0f0d') }); bench(18.4, 25.2, 1.8, 0.6, 81)
// Left in the corridors, against the wall, where somebody in a hurry can still get by
const trolley = (x: number, z: number, yaw: number, over = false) => { yard.crate('padded', '#77725f', [x, over ? 0.1 : 0.66, z], [0.68, over ? 0.6 : 0.13, 1.85], { yaw }); if (!over) yard.solid({ x, z, hx: 0.25, hz: 0.7, bottom: 0, top: 0.66, yaw }); yard.draw(pen => { pen.stand(x, 0, z, yaw); if (over) return; for (const a of [-0.28, 0.28]) for (const b of [-0.8, 0.8]) pen.rod('flat', [a, 0.08, b], [a, 0.68, b], 0.018, '#5c6059', 5).rod('flat', [a - 0.02, 0.07, b], [a + 0.02, 0.07, b], 0.07, '#1c1c1a', 7); pen.rod('flat', [-0.3, 1.02, -0.9], [0.3, 1.02, -0.9], 0.018, '#6a6e66', 5).rod('flat', [-0.3, 0.7, -0.9], [-0.3, 1.02, -0.9], 0.018, '#6a6e66', 5).rod('flat', [0.3, 0.7, -0.9], [0.3, 1.02, -0.9], 0.018, '#6a6e66', 5) }) }
trolley(-13.25, -23.6, 0.05); trolley(15.55, 6, -0.04); trolley(13.25, 24.6, 0.02, true); trolley(-7, 29.55, Math.PI / 2 + 0.05); yard.post('rust', '#7a6a2e', [15.62, 0, -23.2], 0.31, 0.92, 10).post('rust', '#5d6b55', [-15.6, 0, 15.8], 0.31, 0.92, 10).crate('planks', '#7a6a4c', [-11.9, 0, -29.4], [0.9, 0.8, 0.9], { yaw: 0.2 }).crate('planks', '#857350', [11.6, 0, 29.4], [0.9, 0.8, 0.9], { yaw: -0.1 })

// ---- Lights --------------------------------------------------------------------------------------
export interface LabLamp { x: number; y: number; z: number; kind: 'tube' | 'cage' | 'big'; yaw: number; colour: Triple; /** 0 steady, up to 1 for one that has nearly had it */ flicker: number }
export const LAB_LAMPS: LabLamp[] = []
const COLD: Triple = [0.98, 1.06, 0.88], WARM: Triple = [1.3, 0.95, 0.55], WARN: Triple = [1.15, 0.22, 0.12]
function light(x: number, z: number, { kind = 'tube', yaw = 0, colour = COLD, k = 1, reach = 7, flicker = 0, y }: { kind?: LabLamp['kind']; yaw?: number; colour?: Triple; k?: number; reach?: number; flicker?: number; y?: number } = {}) {
  const r = labRoomAt(x, z)!, top = y ?? (kind === 'tube' ? r.h - 0.1 : kind === 'cage' ? r.h - 0.28 : r.h - 1.6), up = !y ? r.h : r.id !== 'hall' ? !BIG.has(r.id) || y > 8 || kind === 'big' ? r.h : y + 0.2 : UP - 0.16; LAB_LAMPS.push({ x, y: top, z, kind, yaw, colour, flicker })
  // What each is screwed to
  yard.draw(pen => { pen.stand(x, top, z, yaw); if (kind === 'tube') pen.box('flat', [0.2, 0.06, 1.42], [0, 0.065, 0], '#7d7f72', [flicker > 0.7 ? 0.05 : 0, 0, 0]).box('flat', [0.06, 0.07, 0.05], [0, 0.01, 0.67], '#5a5b50').box('flat', [0.06, 0.07, 0.05], [0, 0.01, -0.67], '#5a5b50'); else if (kind === 'cage') { pen.rod('flat', [0, 0.06, 0], [0, up - top, 0], 0.05, '#3c3d36', 6, 0.075); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; pen.wire([[Math.sin(a) * 0.075, 0.06, Math.cos(a) * 0.075], [Math.sin(a) * 0.085, -0.07, Math.cos(a) * 0.085], [0, -0.125, 0], [-Math.sin(a) * 0.085, -0.07, -Math.cos(a) * 0.085], [-Math.sin(a) * 0.075, 0.06, -Math.cos(a) * 0.075]], 0.006, '#2d2e28', 3) } } else pen.rod('flat', [0, 0.36, 0], [0, up - top, 0], 0.02, '#24251f', 4, 0.02, false).rod('rust', [0, 0.05, 0], [0, 0.4, 0], 0.62, '#50544a', 12, 0.12, false).rod('rust', [0, 0.4, 0], [0, 0.05, 0], 0.115, '#a9aa98', 12, 0.6, false) });  yard.lamp([x, top - 0.12, z], [colour[0] * k, colour[1] * k, colour[2] * k], reach, [r.x[0] - T - 0.02, r.x[1] + T + 0.02, r.z[0] - T - 0.02, r.z[1] + T + 0.02])
}
for (const [x, z, flicker] of [[-14.4, -26, 0], [-14.4, -19, 0.6], [-14.4, -11.5, 0], [-14.4, 1.4, 0], [-14.4, 7, 0.9], [-14.4, 14.6, 0], [-14.4, 27, 0], [14.4, -28, 0], [14.4, -20.6, 0], [14.4, -13, 0.7], [14.4, -1.6, 0], [14.4, 12, 0], [14.4, 19, 0.5], [14.4, 26, 0]] as const) light(x, z, { flicker })
light(-14.4, -4.8, { kind: 'cage', colour: WARN, k: 1.1, y: 2.86 }); light(-14.4, 21, { kind: 'cage', colour: WARN, y: 2.86 }); light(14.4, 4.5, { kind: 'cage', colour: WARN, y: 2.86 })
for (const [x, z, flicker] of [[-8, -28.4, 0], [1, -28.4, 0.4], [9.4, -28.4, 0], [-9, -15.2, 0], [4.4, -15.2, 0], [10.6, -15.2, 0.8], [-10, 15.2, 0], [-3.6, 15.2, 0.3], [8.6, 15.2, 0], [-9.4, 28.4, 0], [0, 28.4, 0], [8.4, 28.4, 0.7]] as const) light(x, z, { yaw: Math.PI / 2, flicker })
light(-8.6, -21.2, { colour: WARM, k: 0.95, yaw: Math.PI / 2 }); light(-3, -20.6, { colour: WARM, k: 0.8, yaw: Math.PI / 2, flicker: 0.5 }); light(3.6, -21.6, { k: 0.95 }); light(9.4, -22.6, { k: 0.95, flicker: 0.4 }); light(-8, 21.8, { k: 1.1 }); light(-3, 22.2, { k: 0.9, flicker: 0.6 }); light(4, 20, { kind: 'cage', colour: WARM }); light(9.6, 22.4, { kind: 'cage', colour: WARM, k: 0.9 })
light(-19.4, -26.4, {}); light(-19.4, -18.4, { flicker: 0.5 }); light(-18.3, -9.6, { kind: 'cage', colour: WARM, k: 0.9 }); light(-18.3, -1.6, { kind: 'cage', colour: WARM, k: 0.7 }); light(-18.4, 6, { colour: [0.72, 0.95, 1.02], k: 0.8 }); light(-18.4, 13.4, { colour: [0.72, 0.95, 1.02], k: 0.55, flicker: 0.9 }); light(-19, 18.6, { kind: 'cage', colour: WARM }); light(-19.6, 26.6, { kind: 'cage', colour: WARM, k: 0.9 })
light(20.3, -25.6, { k: 1.15 }); light(20.3, -19.2, { k: 0.9, flicker: 0.3 }); light(19.75, -11.6, { colour: WARM, k: 0.75 }); light(19.4, -5, { colour: WARM, k: 0.8 }); light(20.2, 4.6, { k: 0.75, reach: 7 }); light(20, 11.4, { k: 0.75, flicker: 0.6 }); light(19, 17.6, {}); light(21.6, 23.8, { flicker: 0.4 }); light(19.8, 28.2, { k: 0.8 })
// Two over the hall, one of them on its last legs, and whatever comes out of the tanks
light(0, -7.4, { kind: 'big', colour: [1.05, 1.1, 0.95], k: 1.95, reach: 17 }); light(-2.4, 9.8, { kind: 'big', colour: [1.05, 1.1, 0.95], k: 1.8, reach: 16.5, flicker: 0.35 }); for (const [x, z] of [[-11, -11.6], [-11, 1.4], [11, -7.4], [11, 4.6]] as const) light(x, z, { kind: 'cage', colour: COLD, k: 1.1, y: UP - 0.34, reach: 6.5 })
const glowOf: Record<string, Triple> = { [SICK]: [0.62, 0.78, 0.32], [AMBER]: [0.86, 0.6, 0.24], [MURK]: [0.36, 0.64, 0.54] }
for (const t of TANKS) if (t.water) { const r = labRoomAt(t.x, t.z)!; yard.lamp([t.x, (t.foot + t.top) / 2, t.z], glowOf[t.water], t.r > 2 ? 9 : t.r > 0.8 ? 3.6 : 2.6, [r.x[0] - T, r.x[1] + T, r.z[0] - T, r.z[1] + T]) }
buildWings({ yard, light, cupboard, desk, trolley })
// And he has the end of his cigarette, which is more than the rest of that corner has
yard.lamp([-22.3, 1.5, 12.9], [0.95, 0.72, 0.46], 3.4, [-24.2, -20.9, 11.4, 15.6])

// ---- Doors in the ceiling ------------------------------------------------------------------------
/** Down for four seconds, whoever is under it, and then the pump needs a while */
export const BLAST = { /** Seconds: getting there, how long from the button until it lets go, and getting back */ drop: 0.26, holds: 4, lift: 0.8, /** and before the same one works again */ again: 16, thick: 0.26 } as const
export interface BlastDoor { /** It crosses a corridor that runs along this */ along: 'x' | 'z'; x: number; z: number; wide: number; glass: boolean; name: string; /** One each side of it, close enough to slap on the way past */ pads: readonly { at: Triple; yaw: number }[] }
const across = (x: number, z: number, glass: boolean, name: string, wallAt: number, yaw: number): BlastDoor => ({ along: 'z', x, z, wide: 3.2, glass, name, pads: [-1.15, 1.15].map(d => ({ at: [wallAt, 1.22, z + d], yaw })) }), along = (x: number, z: number, glass: boolean, name: string, wallAt: number, yaw: number): BlastDoor => ({ along: 'x', x, z, wide: 3, glass, name, pads: [-1.15, 1.15].map(d => ({ at: [x + d, 1.22, wallAt], yaw })) })
export const BLAST_DOORS: readonly BlastDoor[] = [across(-14.4, -4.8, false, 'W1', -12.8, -Math.PI / 2), across(-14.4, 9.2, true, 'W2', -12.8, -Math.PI / 2), across(14.4, 4.5, true, 'E1', 12.8, Math.PI / 2), across(14.4, -9.2, false, 'E2', 12.8, Math.PI / 2), along(-1.6, -15.2, true, 'N1', -16.7, 0), along(1.6, 15.2, false, 'S1', 16.7, Math.PI), { ...across(-26.15, -13.4, false, 'W3', -24.3, -Math.PI / 2), wide: 3.7 }, { ...across(26.15, 13.4, true, 'E3', 24.3, Math.PI / 2), wide: 3.7 }]
const first = yard.solids.length
for (const d of BLAST_DOORS) yard.solid({ x: d.x, z: d.z, hx: d.along === 'z' ? d.wide / 2 : BLAST.thick / 2, hz: d.along === 'z' ? BLAST.thick / 2 : d.wide / 2, bottom: 0, top: low, gone: true })
// What they come down out of, what they run in, and a line on the floor to say not to stand there
yard.draw(pen => {
  for (const d of BLAST_DOORS) {
    pen.stand(d.x, 0, d.z, d.along === 'z' ? 0 : Math.PI / 2).box('hazard', [d.wide, 0.16, BLAST.thick + 0.22], [0, low - 0.07, 0], '#a3966c', [0, 0, 0], 't').box('flat', [d.wide, 0.02, BLAST.thick], [0, low - 0.155, 0], '#0c0c0b').sheet('hazard', [-d.wide / 2, 0.006, 0.3], [d.wide, 0, 0], [0, 0, -0.6], '#8a7f5c', undefined, 1)
    for (const s of [-1, 1]) for (const f of [-1, 1]) pen.box('rust', [0.07, low - 0.1, 0.06], [s * (d.wide / 2 - 0.035), (low - 0.1) / 2, f * (BLAST.thick / 2 + 0.035)], '#4e524a')
    for (const p of d.pads) { pen.stand(p.at[0], p.at[1], p.at[2], p.yaw).box('rust', [0.34, 0.5, 0.05], [0, 0.03, 0.025], '#6b6248').box('flat', [0.27, 0.36, 0.01], [0, -0.03, 0.052], '#23241f').rod('flat', [0.1, 0.27, 0.03], [0.1, low - p.at[1], 0.03], 0.014, '#1d1d1b', 5, 0.014, false); const k = dice(Math.round(p.at[0] * 7 + p.at[2] * 11 + 3000)); for (let i = 0; i < 12; i++) pen.box('flat', [0.066, 0.056, 0.022], [-0.085 + (i % 3) * 0.085, 0.045 - Math.floor(i / 3) * 0.071, 0.064 - (k() < 0.12 ? 0.012 : 0)], i === 11 ? '#8e3a26' : k() < 0.2 ? '#6f6a55' : '#aaa58c') }
  }
})
const ground = yard.ground({ east: LAB.east, south: LAB.south, low: 0, roof: WINGS.vats })
export const labYard = yard, laboratorySolids = ground.solids, laboratoryContact = ground.contact, laboratoryFloor = ground.floor, collideLaboratory = ground.collide, laboratoryDeck = ground.deck
export const blastSolids: readonly Solid[] = ground.solids.slice(first, first + BLAST_DOORS.length)
/** Milliseconds: when each was last let go, by anybody */
const pressed = BLAST_DOORS.map(() => -1e9)
export const blastReady = (which: number, now: number) => now - pressed[which] >= BLAST.again * 1000
/** How far through its rest it is, 0 to 1 */
export const blastRested = (which: number, now: number) => Math.max(0, Math.min(1, (now - pressed[which]) / (BLAST.again * 1000)))
/** How far down it is, 0 to 1 */
export function blastDown(which: number, now: number) { const t = (now - pressed[which]) / 1000; return t < 0 || t >= BLAST.holds + BLAST.lift ? 0 : t < BLAST.drop ? (t / BLAST.drop) ** 2 : t < BLAST.holds ? 1 : 1 - ((t - BLAST.holds) / BLAST.lift) ** 1.5 }
/** Lets one go, if it has had its rest. Says whether it went. */
export function dropBlast(which: number, now: number) { if (!BLAST_DOORS[which] || !blastReady(which, now)) return false; pressed[which] = now; return true }
export const raiseAll = () => { pressed.fill(-1e9); setBlast(0) }
/** Puts them where they are at this moment, for everybody who might be about to run into one */
export function setBlast(now: number) { blastSolids.forEach((s, i) => { const k = blastDown(i, now); s.gone = k < 0.02; s.bottom = (1 - k) * low }) }
/** What it is like to stand there, for anybody who is made of something */
export const laboratoryLight = (x: number, y: number, z: number, out: Color) => lightIn(yard, BASEMENT, x - LAB.x, y, z - LAB.z, null, out, true)

/** What is stencilled on it, stuck to it, and smeared along it */
export interface LabSign { id: LabPicture; at: Triple; yaw: number; wide: number; tall: number; flat?: boolean; roll?: number }
export const LAB_PICTURES = ['level', 'subject', 'shut', 'cold', 'surgery', 'records', 'cells', 'plant', 'control', 'morgue', 'chemistry', 'lockers', 'smoking', 'days', 'exit', 'mind', 'machines', 'canteen', 'power', 'w', 'smear', 'hands', 'claws', 'pool'] as const
export type LabPicture = typeof LAB_PICTURES[number]
const over = (id: LabPicture, x: number, z: number, yaw: number): LabSign => ({ id, at: [x, 2.66, z], yaw, wide: 1.05, tall: 0.42 }), E = Math.PI / 2, hang = (id: LabPicture, x: number, y: number, z: number, yaw: number, wide = 1.2, roll = 0): LabSign => ({ id, at: [x, y, z], yaw, wide, tall: id === 'smear' || id === 'hands' || id === 'claws' ? wide : wide / 2.5, ...(roll && { roll }) }), lies = (id: LabPicture, x: number, z: number, yaw: number, wide: number): LabSign => ({ id, at: [x, 0.012, z], yaw, wide, tall: wide, flat: true })
export const LAB_SIGNS: readonly LabSign[] = [
  over('chemistry', -15.96, -18, E), over('chemistry', -15.96, -26.5, E), over('cells', -15.96, -11, E), over('cells', -15.96, -2, E), over('cold', -15.96, 4.5, E), over('cold', -15.96, 12.4, E), over('plant', -15.96, 19, E), over('plant', -15.96, 28, E), over('surgery', 15.96, -27, -E), over('surgery', 15.96, -19, -E), over('records', 15.96, -13, -E), over('records', 15.96, -4.2, -E), over('machines', 15.96, 1, -E), over('machines', 15.96, 10.8, -E), over('lockers', 15.96, 16.5, -E), over('lockers', 15.96, 27, -E),
  over('control', -12.84, -21, -E), over('control', -6, -16.66, 0), over('canteen', 9, -16.66, 0), over('canteen', 12.84, -22, E), over('morgue', -8, 16.66, Math.PI), over('morgue', -12.84, 22, -E), over('power', 6, 16.66, Math.PI), over('power', 12.84, 21, E),
  hang('level', -12.84, 1.95, -12.1, -E, 1.6), hang('level', 12.84, 1.95, 12.3, E, 1.6), hang('exit', 0, 3.3, -29.96, 0, 1.3), hang('days', -3, 1.75, -26.86, Math.PI, 1.5, 0.03), hang('smoking', -23.96, 1.7, 12.6, E, 0.8, -0.05), hang('shut', -8.6, 2.2, 13.36, Math.PI, 1.5), hang('shut', 8.4, 2.2, -13.36, 0, 1.5, 0.02), hang('subject', 0, 0.16, 0.135, 0, 0.62), hang('subject', 12.46, 5.6, -2, -E, 3.2), hang('days', 4, 1.8, 26.46, Math.PI, 1.3, -0.04), hang('smoking', 12.46, 1.75, -24, -E, 0.8),
  ...BLAST_DOORS.map((d): LabSign => { const p = d.pads[0]; return hang('mind', p.at[0] + Math.sin(p.yaw) * 0.045, 1.72, p.at[2] + Math.cos(p.yaw) * 0.045, p.yaw, 0.62) }), ...BLAST_DOORS.map((d): LabSign => { const p = d.pads[1]; return hang('mind', p.at[0] + Math.sin(p.yaw) * 0.045, 1.72, p.at[2] + Math.cos(p.yaw) * 0.045, p.yaw, 0.62, 0.05) }),
  lies('smear', 0.9, 1.8, 0.4, 2.6), lies('smear', 2, 4.6, 0.5, 2.6), lies('pool', 1.4, 0.6, 1, 1.7), lies('smear', -14.2, 8, 0.05, 2.4), lies('smear', -14.3, 10.6, 0.02, 2.4), lies('pool', 20.9, -22, 2, 1.9), lies('smear', 18.4, -20.5, 0.9, 2.2), lies('pool', -5, 22.6, 0.4, 1.4), lies('pool', 14.6, -12.4, 1.2, 1.6), lies('smear', -19.2, -6.6, 1.6, 2), lies('smear', -17.7, -6.4, 1.5, 2),
  hang('hands', -12.84, 1.3, -1.6, -E, 1.1), hang('hands', 15.96, 1.2, -8, -E, 1.1), hang('hands', 23.96, 1.2, 17, -E, 1), hang('claws', -15.96, 1.7, -6.5, E, 1.5), hang('claws', 12.84, 1.8, -12.6, E, 1.6), hang('claws', 3, 2, 13.36, Math.PI, 1.8), hang('claws', -23.96, 1.5, -11.4, E, 1.4), hang('hands', -4.6, 1.3, 16.66, Math.PI, 1),
  ...WING_SIGNS,
]
/** Where somebody went for a quiet one and was never asked to come out */
export const LAB_BREAK = { at: [LAB.x - 22.62, 0.255, LAB.z + 14.35] as const, yaw: 2.75 }

// ---- Where everybody starts ----------------------------------------------------------------------
/** The Monster is where it was kept, or under one of the stairs */
const kept = yard.spots([[0, 0.3, -2.2, Math.PI + 0.35], [-10.9, 0, -4.4, -Math.PI / 2], [10.9, 0, 0.4, Math.PI / 2], ...WING_STARTS.kept])
const staff = yard.spots([[-18.3, 0, -28.4, Math.PI], [-18.3, 0, -16, 0], [-22.2, 0, -11.6, -Math.PI / 2], [-22.2, 0, -6.6, -Math.PI / 2], [-18.4, 0, 3.2, Math.PI], [-18.2, 0, 11, Math.PI / 2], [-19.4, 0, 21.4, -Math.PI / 2], [-19.4, 0, 28.6, 0], [18, 0, -28.4, Math.PI], [21.9, 0, -20.8, Math.PI / 2], [18.2, 0, -14.4, Math.PI], [21.7, 0, -4.2, 0], [20.2, 0, -0.6, Math.PI], [20.2, 0, 11.6, 0], [18, 0, 15, Math.PI], [21.8, 0, 26, 0], [-11, 0, -19, Math.PI], [-1.6, 0, -24.4, 0], [6.3, 0, -25.2, 0], [10.6, 0, -18.2, 0], [-10, 0, 18.2, Math.PI], [-2, 0, 25.4, 0], [8, 0, 25, 0], [8.4, 0, 19.4, Math.PI], [0, 0, -28.4, Math.PI / 2], [2, 0, 28.4, -Math.PI / 2], ...WING_STARTS.staff])
export const LAB_DEEP = kept.length, LAB_SPAWNS = [...kept, ...staff]
