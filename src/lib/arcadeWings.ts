import type { Cabinet, Doorway, Room } from './arcade'
import type { Pattern } from './arcadeSheets'
import type { Lamp, Spot } from './blocks'
import { dice } from './cargoTextures'
import type { Solid } from './solids'

/**
 * THE REST OF THE LAST QUARTER. In 1984 he bought the bowling alley behind, and the cold store behind that, and knocked through.
 * Twenty-two more rooms round three sides of the old ones: nothing in here was ever meant to be under one roof, and none of it
 * matches. It is all measured from the middle of the big room, the same as src/lib/arcade.ts, which moves it into place.
 *
 * West, from the back: the lanes, the shoe counter, the cafe and its kitchen, the moon. North: the maze, the dodgems, the
 * pictures, the pennies, and everything only staff ever saw. East: the dead store, the dock, the ghost train, the pool hall,
 * and the front window. There are at least two ways out of all of them, and three out of most.
 *
 * Nothing in here may draw on the old dice: a new machine goes at the end, or every machine in the old rooms changes places.
 */
const wing = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, floor: Room['floor'], wall: Room['wall'], tint: string, more: Partial<Room> = {}): Room => ({ id, x0, x1, z0, z1, h, floor, wall, tint, ...more })
export const WING_ROOMS: readonly Room[] = [
  wing('lanes', -46, -28, -43.6, -19.5, 5.4, 'swirl', 'panel', '#d8c8b0', { paint: '#b8a898', over: 'slab', was: 3.4 }),
  wing('pins', -46, -28, -46, -43.6, 2.6, 'slab', 'block', '#8c8478', { over: 'slab' }),
  wing('shoes', -28, -24, -28.5, -19.5, 4.4, 'swirl', 'panel', '#c8b8a0', { over: 'slab', was: 2.9 }),
  wing('maze', -28, -6, -46, -28.5, 7.6, 'slab', 'ply', '#ffffff', { paint: '#8a8690', over: 'slab' }),
  wing('cafe', -46, -32, -19.5, -3.5, 5, 'checks', 'laminate', '#d8b890', { paint: '#d8c088', over: 'slab', was: 3.2 }),
  wing('cold', -32, -24, -19.5, -13.5, 2.7, 'slab', 'ribs', '#b8c4c0', { paint: '#a8b0ac', over: 'ribs' }),
  wing('kitchen', -32, -24, -13.5, -3.5, 4.4, 'white', 'white', '#e8dcc0', { paint: '#b8a890', over: 'slab', was: 3 }),
  wing('moon', -46, -24, -3.5, 15.5, 6, 'felt', 'sky', '#d8dcf0', { over: 'sky' }),
  wing('dodgems', -24, -3, -28.5, -14, 6.8, 'slab', 'block', '#b09878', { over: 'slab', was: 4.4 }),
  wing('pictures', -3, 12, -28.5, -14, 7.4, 'swirl', 'wall', '#c07868', { paint: '#b06058', over: 'slab', was: 5 }),
  wing('staff', 12, 15, -28.5, -14, 2.6, 'slab', 'block', '#9ca088', { paint: '#a8a490' }),
  wing('count', 15, 23, -20.5, -14, 2.7, 'laminate', 'block', '#a89c84', { paint: '#8a8480' }),
  wing('tea', 15, 23, -28.5, -20.5, 2.7, 'white', 'block', '#b0a878', { paint: '#a89878' }),
  wing('pennies', -6, 18, -46, -28.5, 5.4, 'swirl', 'wall', '#c89468', { over: 'slab', was: 3.5 }),
  wing('plant', 18, 23, -46, -28.5, 5.2, 'slab', 'block', '#8a8074', { over: 'slab', was: 3.6 }),
  wing('dead', 23, 36.5, -46, -26, 6.8, 'slab', 'block', '#8e8a80', { over: 'ribs' }),
  wing('dock', 36.5, 46, -46, -26, 6.8, 'slab', 'block', '#a09684', { paint: '#c8c0b0', over: 'ribs' }),
  wing('train', 23, 46, -26, -9, 4.9, 'slab', 'crypt', '#e8dce8', { paint: '#6a6468', over: 'slab' }),
  wing('suits', 23, 29, -9, 1, 4.2, 'laminate', 'block', '#b89c90', { paint: '#b0a090', over: 'slab', was: 2.8 }),
  wing('office', 23, 29, 1, 8, 2.7, 'laminate', 'panel', '#e0d0b0', { paint: '#8a6a58' }),
  wing('pool', 29, 46, -9, 8, 4.8, 'swirl', 'panel', '#b8a890', { paint: '#7a9a80', over: 'slab', was: 3.1 }),
  wing('window', 23, 46, 8, 15.5, 5, 'checks', 'laminate', '#c8b0a0', { paint: '#a8b4b0', over: 'slab', was: 3.2 }),
]
/** How high each of them is. The false ceilings went the same way as the one in the big room. */
export const UP = Object.fromEntries(WING_ROOMS.map(r => [r.id, r.h])) as Record<string, number>
/** The same as LINES: along one line, from here to there. The first six and the last are the outside of the building. */
export const WING_LINES = [
  ['x', -46, -46, 46], ['z', -46, -46, 15.5], ['z', 46, -46, 15.5], ['x', 15.5, -46, -24], ['x', 15.5, 23, 46],
  ['x', -43.6, -46, -28], ['x', -28.5, -28, 23], ['x', -26, 23, 46], ['x', -20.5, 15, 23], ['x', -19.5, -46, -24], ['x', -13.5, -32, -24], ['x', -9, 23, 46], ['x', -3.5, -46, -24], ['x', 1, 23, 29], ['x', 8, 23, 46],
  ['z', -32, -19.5, -3.5], ['z', -28, -46, -19.5], ['z', -24, -28.5, -14], ['z', -6, -46, -28.5], ['z', -3, -28.5, -14], ['z', 12, -28.5, -14], ['z', 15, -28.5, -14], ['z', 18, -46, -28.5], ['z', 23, -46, -14], ['z', 29, -9, 8], ['z', 36.5, -46, -26],
] as const
const door = (on: 'x' | 'z', line: number, at: number, half = 0.8, high = 2.25, low = 0): Doorway => ({ on, line, at, half, low, high })
export const WING_DOORS: readonly Doorway[] = [
  // Knocked through from the old rooms: the passage, the birthday, the balls, the skee, the prizes, the workshop and the stores
  door('z', -24, -12.3), door('z', -24, -8.6), door('z', -24, 1.1, 0.75), door('z', -24, 11.4, 0.75), door('x', -14, -17.5, 1.1, 2.4), door('x', -14, -7.5, 0.9), door('x', -14, 2, 1, 2.4), door('x', -14, 9.2), door('x', -14, 13), door('x', -14, 20.4),
  door('z', 23, -12.3), door('z', 23, -3.9, 0.75), door('z', 23, 3.9, 0.75), door('z', 23, 14.2, 0.75),
  // The lanes, and the alley behind them
  door('x', -43.6, -45, 0.75), door('x', -43.6, -29.6), door('z', -28, -44.75, 0.75), door('z', -28, -35.5, 1.1, 2.4), door('z', -28, -23.2, 1.3, 2.5), door('x', -19.5, -40, 1.6, 2.6), door('x', -19.5, -30),
  // The shoes, the cold, the kitchen, and what it was all for
  door('z', -24, -21, 0.9), door('x', -28.5, -27, 0.75), door('x', -19.5, -26.4), door('x', -13.5, -29.6), door('z', -24, -16.6, 0.9), door('z', -32, -12.6), door('z', -32, -7.6, 2, 2.4, 1.05), door('x', -3.5, -43, 1.5, 2.5), door('x', -3.5, -34.4), door('x', -3.5, -26.2),
  // The maze, the pictures and the pennies
  door('x', -28.5, -20, 1.1, 2.4), door('z', -6, -34, 1.2, 2.5), door('z', -6, -44), door('z', -3, -26.2, 0.85), door('x', -28.5, 10.7), door('z', 12, -16), door('x', -28.5, 13.4), door('z', 18, -42), door('z', 18, -31),
  // Staff
  door('z', 15, -17.6), door('z', 15, -25.6), door('x', -20.5, 21.2), door('z', 23, -17), door('x', -28.5, 20.4, 0.9), door('z', 23, -36, 0.9),
  // The dead store and the dock. The middle one is the height of the back of a lorry.
  door('z', 36.5, -44, 0.9), door('z', 36.5, -28.2, 0.9), door('z', 36.5, -36, 1.3, 3.4, 1.02), door('x', -26, 34, 0.9), door('x', -26, 43.6, 0.9),
  // The train, the suits, the office, the pool hall and the window
  door('x', -9, 26.4), door('x', -9, 41.5, 1, 2.4), door('z', 29, -6.4), door('x', 1, 27.4), door('z', 29, 2.6), door('x', 8, 24.6), door('x', 8, 33, 1.2, 2.4), door('x', 8, 43.4),
]
/** How the lanes run: away from anybody bowling, towards -z */
export const BOWL = { from: -43.3, pitch: 1.86, count: 7, half: 0.525, z0: -43.4, z1: -26.4, foul: -23.9, east: -31.06, /** The rakes came down on these two and stayed there */ shut: [2, 5] as readonly number[] } as const
export const laneAt = (i: number) => BOWL.from + i * BOWL.pitch
/** Holes that are not doors. Somebody small can go through; he has to go round, and there is always a way round. */
export const HATCHES: readonly Doorway[] = [
  // Where the pins used to go
  ...Array.from({ length: BOWL.count }, (_, i) => i).filter(i => !BOWL.shut.includes(i)).map(i => door('x', -43.6, laneAt(i), 0.62, 1.2)),
  // Out of the projector room, on to the gantry over the dodgems
  door('z', -3, -16.2, 0.6, 3.95, 2.65),
  // Out of the big room at the height of the gallery: down a flight of stairs into the workshop, and across a plank to the top of the climbing frame
  door('z', 14, -1.1, 0.7, 6, 3.7), door('z', -14, 7.6, 0.7, 5.9, 3.7),
  // A window for watching the pool hall from behind a desk
  door('z', 29, 6, 1.1, 2.15, 1),
]

// ---- What it is all made of ----------------------------------------------------------------------
/** A box that is exactly what it looks like: drawn, stood on and walked into in the same place */
export interface Block { skin: Pattern; tint: string; x: number; z: number; hx: number; hz: number; bottom: number; top: number; yaw: number }
export const BLOCKS: Block[] = []
export const WING_SOLIDS: Solid[] = []
/** In the way, but drawn by something cleverer: src/lib/arcadeWingKit.ts */
const stop = (x: number, z: number, hx: number, hz: number, bottom: number, top: number, yaw = 0, more: Partial<Solid> = {}) => { WING_SOLIDS.push({ x, z, hx, hz, bottom, top, ...(yaw && { yaw }), ...more }) }
const round = (x: number, z: number, r: number, bottom: number, top: number) => stop(x, z, r, r, bottom, top, 0, { round: true })
const block = (skin: Pattern, tint: string, x: number, z: number, hx: number, hz: number, bottom: number, top: number, yaw = 0) => { BLOCKS.push({ skin, tint, x, z, hx, hz, bottom, top, yaw }); stop(x, z, hx, hz, bottom, top, yaw) }
const span = (skin: Pattern, tint: string, x0: number, x1: number, z0: number, z1: number, bottom: number, top: number) => block(skin, tint, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, bottom, top)
/** Stairs, from the bottom one up. `x` and `z` are the middle of the foot of them, and `dx`, `dz` which way is up. */
const flight = (skin: Pattern, tint: string, x: number, z: number, dx: number, dz: number, half: number, top: number, steps: number, run: number) => { for (let i = 0; i < steps; i++) { const at = (i + 0.5) * run; block(skin, tint, x + dx * at, z + dz * at, dx ? run / 2 : half, dz ? run / 2 : half, 0, top * (i + 1) / (steps + 1)) } }
const each = <T,>(list: readonly T[], what: (one: T, i: number) => void) => { list.forEach(what); return list }

const r = dice(1984)
/** After all the old ones, in the order they were bought */
export const WING_CABINETS: Cabinet[] = []
const cabinet = (x: number, z: number, yaw: number, more: Partial<Cabinet> = {}) => {
  // Out here a good half of them have packed up
  const game = Math.floor(r() * 8), k = r(), screen = k < 0.32 ? game : k < 0.38 ? 8 : k < 0.44 ? 9 : k < 0.5 ? 10 : k < 0.52 ? 11 : k < 0.56 ? 12 : 13 + Math.floor(r() * 3)
  WING_CABINETS.push({ x, z, yaw: yaw + (r() - 0.5) * 0.14, game, screen, dead: screen > 12, ...more })
}

// ---- The lanes -----------------------------------------------------------------------------------
span('laminate', '#d8b078', BOWL.from - 0.8, BOWL.east, BOWL.z1, BOWL.foul, 0, 0.1)
for (let i = 0; i < BOWL.count; i++) { const x = laneAt(i); stop(x, (BOWL.z0 + BOWL.z1) / 2, BOWL.half, (BOWL.z1 - BOWL.z0) / 2, 0, 0.1); span('flat', '#4a3a30', x + 0.78, x + 1.08, BOWL.z0, BOWL.z1, 0, 0.17); if (BOWL.shut.includes(i)) block('steel', '#8a8078', x, -43.36, 0.6, 0.07, 0.1, 1.2) }
// What is painted over the far end, to hide the works
span('flat', '#2a1c18', BOWL.from - 0.85, BOWL.east + 0.1, -43.42, -43.3, 1.22, 2.8)
/** Balls come back up here, or did */
export const RETURNS = each([1, 3, 5].map(i => ({ x: laneAt(i) + 0.93, z: -24.9 })), o => stop(o.x, o.z, 0.3, 0.75, 0.1, 0.66))
export const SCORERS = each([{ x: -42.4, z: -22.9 }, { x: -38.7, z: -22.9 }, { x: -34.9, z: -22.9 }], o => stop(o.x, o.z, 0.55, 0.3, 0, 0.98))
/** Moulded seats, in a row on a rail. `n` of them. */
export const PEWS = each([{ x: -43.1, z: -21.6, n: 4, yaw: Math.PI, tint: '#a85a2c' }, { x: -37.2, z: -21.5, n: 4, yaw: Math.PI, tint: '#8a7434' }, { x: -34.2, z: -21.7, n: 3, yaw: Math.PI + 0.12, tint: '#a85a2c' }, { x: -23.55, z: -26, n: 3, yaw: Math.PI / 2, tint: '#7a3a2c' }, { x: -10.4, z: -14.6, n: 3, yaw: Math.PI, tint: '#7a3a2c' }, { x: 25.6, z: -10, n: 3, yaw: 0, tint: '#5a5a4c' }], o => { stop(o.x, o.z, o.n * 0.28, 0.26, 0.1, 0.46, o.yaw); const s = Math.sin(o.yaw), k = Math.cos(o.yaw); stop(o.x - s * 0.24, o.z - k * 0.24, o.n * 0.28, 0.06, 0.46, 0.88, o.yaw) })
export const BALL_RACKS = each([{ x: -45.6, z: -21.6, hz: 1.2 }, { x: -28.4, z: -31, hz: 1.1 }], o => stop(o.x, o.z, 0.22, o.hz, 0, 1.12))
span('panel', '#a89888', -30.2, -29.8, -31.2, -30.8, 0, UP.lanes); span('panel', '#a89888', -30.2, -29.8, -39.4, -39, 0, UP.lanes)
/** Up over the foul line, for reading out what everybody already knew */
export const BOARDS = each([0, 1, 2, 3, 4, 5, 6].map(i => ({ x: laneAt(i), z: -26.1 })), o => stop(o.x, o.z, 0.42, 0.16, 2.3, 2.86))
for (const x of [-36.6, -35.7, -34.8]) cabinet(x, -20.12, Math.PI)
stop(-33.2, -20.02, 0.42, 0.36, 0, 1.85)
/** Set them up, knock them down, crawl through and pull the belt off, and do it again: what stands behind each lane */
export const SETTERS = each(Array.from({ length: BOWL.count }, (_, i) => ({ x: laneAt(i), z: -44.1 })), o => stop(o.x, o.z, 0.74, 0.33, 1.3, 2.5))
block('laminate', '#8a7a68', -45.4, -45.6, 0.3, 0.2, 0, 0.34, 0.1)

// ---- Shoes, and the maze -------------------------------------------------------------------------
/** Everybody's size but yours */
export const SHOE_RACK = { x: -24.4, z: -25.3, hx: 0.22, hz: 2.9, tall: 2.2 } as const
stop(SHOE_RACK.x, SHOE_RACK.z, SHOE_RACK.hx, SHOE_RACK.hz, 0, SHOE_RACK.tall)
block('panel', '#c8a888', -26.1, -25, 0.28, 1.9, 0, 1.02); block('laminate', '#7a6a58', -26.1, -25, 0.34, 1.96, 1.02, 1.08)

/** Laser tag: an upstairs, a tower, and a bridge from one to the other */
export const DECK = 2.6
const BOARD = '#b8b0a8', PLY = '#ffffff'
span('ply', BOARD, -24, -9, -45.85, -42.6, DECK - 0.14, DECK); span('ply', BOARD, -17.6, -15.9, -42.6, -37, DECK - 0.14, DECK); span('ply', BOARD, -20, -13.5, -37, -33, DECK - 0.14, DECK)
flight('ply', '#c8b8a0', -23.15, -39.66, 0, -1, 0.85, DECK, 7, 0.42); flight('ply', '#c8b8a0', -10.56, -35.4, -1, 0, 0.8, DECK, 7, 0.42)
// Something to duck behind, up there
for (const [x0, x1, z0, z1, top] of [[-22.3, -17.65, -42.7, -42.6, 3.5], [-15.85, -11.3, -42.7, -42.6, 3.5], [-17.6, -17.5, -41.9, -39.2, 3.4], [-16, -15.9, -40.4, -37.1, 3.4], [-20, -19.9, -37, -33, 3.6], [-19.9, -17.4, -33.1, -33, 3.5], [-15.2, -13.5, -33.1, -33, 3.5], [-13.6, -13.5, -37, -36.2, 3.5], [-13.6, -13.5, -34.6, -33.1, 3.5], [-19.9, -17.65, -37, -36.9, 3.3], [-15.8, -13.6, -37, -36.9, 3.3]] as const) span('ply', PLY, x0, x1, z0, z1, DECK, top)
for (const [x, z] of [[-23.9, -42.7], [-19.6, -42.7], [-14, -42.7], [-9.1, -42.7], [-19.9, -36.9], [-13.6, -36.9], [-19.9, -33.1], [-13.6, -33.1]] as const) span('laminate', '#6a5a4a', x - 0.07, x + 0.07, z - 0.07, z + 0.07, 0, DECK - 0.14)
/** Everything to hide behind on the ground. Different heights: some of it hides nobody. */
for (const [x0, x1, z0, z1, top] of [[-27.85, -24.9, -38.3, -38.16, 2.3], [-25.2, -25.06, -36.9, -33.6, 1.5], [-26, -21.9, -31.2, -31.06, 2.3], [-21.9, -21.76, -33.4, -31.06, 2.3], [-12.6, -8.7, -39.8, -39.66, 2.3], [-8.9, -8.76, -37.7, -32.7, 1.9], [-16.6, -12.2, -31, -30.86, 1.45], [-12.3, -12.16, -30.86, -28.65, 2.3], [-17.6, -17.46, -32.6, -30.2, 2.3], [-25.9, -25.76, -44.3, -40.6, 2.1], [-19.5, -17.2, -40.3, -40.16, 1.9], [-14.6, -14.46, -41.96, -40.2, 1.9], [-23.2, -21.4, -36.7, -36.56, 1.35], [-10.9, -10.76, -33.4, -31.6, 1.6], [-20.2, -20.06, -35.8, -33.4, 1.3], [-16.8, -16.66, -36.4, -33.9, DECK - 0.14], [-21, -20.86, -41, -38, 1.6], [-14.6, -11.4, -42.1, -41.96, 1.2], [-9.7, -6.15, -30.9, -30.76, 1.5]] as const) span('ply', PLY, x0, x1, z0, z1, 0, top)
// A way up for anybody who will not queue for the stairs
block('laminate', '#c8b088', -10.2, -41.2, 0.52, 0.5, 0, 1.2, 0.06); block('laminate', '#b8a078', -10.5, -40.2, 0.4, 0.36, 0, 0.62, -0.12); block('laminate', '#c8b088', -7.3, -40.6, 0.5, 0.5, 0, 1, 0.3)
export const DRUMS = each([[-22.7, -34.6, '#7a4a2c'], [-22.1, -35.2, '#5a6248'], [-22.8, -35.5, '#7a4a2c'], [-14.4, -39, '#5a6248'], [-13.9, -29.4, '#7a4a2c'], [-7, -36.4, '#4a5660'], [42.2, -44.6, '#4a5660'], [42.9, -45.1, '#7a4a2c'], [43.5, -44.5, '#4a5660'], [22.3, -31.4, '#5a6248']] as const, ([x, z]) => round(x, z, 0.3, 0, 0.9))
/** Plywood people, on sticks, for practising on */
export const TARGETS = each([[-24.2, -29.6, 0.7], [-11, -34.2, -1.9], [-19, -29.6, 2.6], [-26.4, -39.8, 0.4], [-7.2, -45.2, -0.5]] as const, ([x, z]) => round(x, z, 0.16, 0, 1.75))

// ---- The Fry-Up ----------------------------------------------------------------------------------
/** A table and the two benches it is between */
export const BOOTHS = each([{ x: -45, z: -17.7 }, { x: -45, z: -15.2 }, { x: -45, z: -12.7 }, { x: -45, z: -10.2 }], o => { for (const s of [-1, 1]) { stop(o.x, o.z + s * 0.82, 0.8, 0.27, 0, 0.45); stop(o.x, o.z + s * 1.12, 0.8, 0.07, 0, 1.18) } stop(o.x + 0.05, o.z, 0.7, 0.36, 0.68, 0.76) })
/** Round, bolted to the floor, with four stools nobody ever got both knees under. The last one has been over. */
export const ROUNDS = each([{ x: -39.4, z: -15.2, turn: 0.2 }, { x: -36.2, z: -16.6, turn: 0.7 }, { x: -36.4, z: -12.4, turn: 0.1 }, { x: -40, z: -11, turn: 0.5 }, { x: -36.8, z: -8.2, turn: 0.9 }], o => { round(o.x, o.z, 0.16, 0, 0.68); round(o.x, o.z, 0.52, 0.68, 0.76); for (let k = 0; k < 4; k++) { const a = o.turn + k * Math.PI / 2; round(o.x + Math.sin(a) * 0.86, o.z + Math.cos(a) * 0.86, 0.17, 0, 0.46) } })
span('laminate', '#c89858', -45.85, -42.2, -8.5, -8.2, 0, 1.05)
/** Mr Patty. He has been told he frightens the children. */
export const PATTY = { x: -34, z: -18, yaw: -0.35 } as const
round(PATTY.x, PATTY.z, 0.55, 0, 2.2)
export const JUKEBOX = [{ x: -32.5, z: -15.6, yaw: -Math.PI / 2 }, { x: 30.1, z: 0.2, yaw: Math.PI / 2 }] as const
for (const o of JUKEBOX) stop(o.x, o.z, 0.42, 0.3, 0, 1.5, o.yaw)
for (const x of [-39.9, -39, -38.1]) cabinet(x, -4.14, Math.PI)
// The kitchen: all of it steel, and all of it needing a wipe
export const ISLAND = { x: -28.2, z: -8.4, hx: 0.5, hz: 2 } as const
stop(ISLAND.x, ISLAND.z, ISLAND.hx, ISLAND.hz, 0, 0.92)
export const RANGE = { x0: -31.8, x1: -27.6, z: -4.05, hz: 0.4 } as const
stop((RANGE.x0 + RANGE.x1) / 2, RANGE.z, (RANGE.x1 - RANGE.x0) / 2, RANGE.hz, 0, 0.94); span('ribs', '#c0b8a8', RANGE.x0 - 0.04, RANGE.x1 + 0.1, -4.75, -3.66, 2.1, 3)
block('ribs', '#c8c8c0', -31.42, -10.7, 0.4, 0.5, 0, 1.95); block('steel', '#c8ccc8', -24.55, -5.9, 0.38, 1.3, 0, 0.9)
// The cold store: warm, these thirty years
export const COLD_RACKS = each([{ x: -31.5, z: -16.6, hx: 0.3, hz: 1.7 }, { x: -27.6, z: -16.5, hx: 0.32, hz: 1.3 }], o => stop(o.x, o.z, o.hx, o.hz, 0, 2))
/** Sides of something, wrapped, on the rail. They were not on the menu. */
export const SIDES = [{ x: -25.4, z: -14.6 }, { x: -25.4, z: -15.3 }, { x: -25.45, z: -18.3 }] as const
for (const o of SIDES) stop(o.x, o.z, 0.2, 0.26, 0.62, 2.2)

// ---- Moon golf -----------------------------------------------------------------------------------
/** One mountain, made of ever smaller pieces of plywood, with the ninth hole at the top of it */
export const MOUNTAIN = { x: -35.4, z: 6.2, rings: [[3.1, 0.3], [2.45, 0.6], [1.85, 0.9], [1.3, 1.2], [0.8, 1.5]] } as const
for (const [q, top] of MOUNTAIN.rings) round(MOUNTAIN.x, MOUNTAIN.z, q, 0, top)
export const ROCKET = { x: -43, z: 11, q: 0.72, tall: 3.3 } as const
round(ROCKET.x, ROCKET.z, ROCKET.q, 0.5, ROCKET.tall); for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; round(ROCKET.x + Math.sin(a) * 0.85, ROCKET.z + Math.cos(a) * 0.85, 0.14, 0, 1) }
/** It came down hard, in 1985, off a badly fixed hook */
export const SAUCER = { x: -40.4, z: 1.9, q: 1.75 } as const
round(SAUCER.x, SAUCER.z, SAUCER.q, 0, 0.62); round(SAUCER.x, SAUCER.z, 0.8, 0, 1.2)
/** Moon base: somewhere to be cornered, except that there is a way out of both ends, and a roof */
export const BASE = { x0: -31.2, x1: -26.6, z0: 8.6, z1: 12.6, top: 2.34 } as const
{ const { x0, x1, z0, z1, top } = BASE, t = 0.12, skin = 'ribs', tint = '#b8b8ac', gap = 0.8; span(skin, tint, x0, x1, z0, z0 + t, 0, top); span(skin, tint, x0, x1, z1 - t, z1, 0, top); for (const [x, mid] of [[x0, 11.2], [x1 - t, 10]] as const) { span(skin, tint, x, x + t, z0 + t, mid - gap, 0, top); span(skin, tint, x, x + t, mid + gap, z1 - t, 0, top) } span('ply', '#c8c8c8', x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, top, top + 0.12) }
block('laminate', '#a89880', -29.6, 13.2, 0.5, 0.45, 0, 1.15, 0.05); block('laminate', '#988870', -30.6, 13.1, 0.36, 0.36, 0, 0.6, 0.4)
/** Edges of the fairways: low enough to step over, high enough to go flying */
export const KERBS = each([[-45.4, -41.6, 4.9, 5.05], [-41.75, -41.6, 5.05, 8.4], [-45.4, -45.25, 5.05, 9.4], [-39.2, -39.05, 9.6, 14.6], [-39.05, -33.4, 14.45, 14.6], [-39.05, -34.6, 11.2, 11.35], [-33.55, -33.4, 12.8, 14.45], [-37, -28.6, 0.6, 0.75], [-37, -36.85, 0.75, 2.4], [-28.75, -28.6, 0.75, 6.6], [-31.6, -31.45, 2.6, 6.6], [-31.6, -28.6, 6.6, 6.75]] as const, ([x0, x1, z0, z1]) => stop((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0.14))
export const HOLES = [[-43.5, 5.7], [-34.4, 13.8], [-30.1, 5.9], [-36.2, 1.5], [-25.6, 14.4]] as const
/** The first man to come in under par. His arm fell off. */
export const SPACEMAN = { x: -26, z: 6.4, yaw: -2.2 } as const
round(SPACEMAN.x, SPACEMAN.z, 0.4, 0, 1.95)
block('panel', '#b8a088', -30.4, -2.9, 1.2, 0.36, 0, 1.05)

// ---- The dodgems ---------------------------------------------------------------------------------
export const RING = { x0: -21.8, x1: -7.6, z0: -26.4, z1: -16.4, floor: 0.12, net: 3.3 } as const
span('steel', '#a8a49c', RING.x0, RING.x1, RING.z0, RING.z1, 0, RING.floor)
/** Rubber all the way round, less the bits people have to get in by */
export const BUFFERS = each([[-21.9, -18.9, -26.5, -26.2], [-16.4, -7.5, -26.5, -26.2], [-21.9, -18.9, -16.6, -16.3], [-15.9, -9.6, -16.6, -16.3], [-22, -21.7, -26.5, -22.2], [-22, -21.7, -19.8, -16.3], [-7.7, -7.4, -26.5, -24], [-7.7, -7.4, -21.4, -16.3]] as const, ([x0, x1, z0, z1]) => stop((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0.44))
export const CARS = each([{ x: -19.6, z: -24.6, yaw: 0.7 }, { x: -18.3, z: -23.5, yaw: 2.2 }, { x: -14.2, z: -25.2, yaw: 1.5 }, { x: -9.4, z: -24.9, yaw: -0.8 }, { x: -12.6, z: -21.6, yaw: 0.35 }, { x: -11.1, z: -22.2, yaw: -1.3 }, { x: -19.8, z: -18.2, yaw: -2.5 }, { x: -9.1, z: -18.3, yaw: 2.9 }, { x: -14.4, z: -17.9, yaw: 1.7, over: true }], o => { if ('over' in o && o.over) stop(o.x, o.z, 0.42, 0.95, 0, 1.12, o.yaw); else { stop(o.x, o.z, 0.58, 0.92, 0.12, 0.6, o.yaw); const s = Math.sin(o.yaw), k = Math.cos(o.yaw); stop(o.x - s * 0.45, o.z - k * 0.45, 0.42, 0.12, 0.6, 1.02, o.yaw) } })
for (const x of [RING.x0 - 0.05, RING.x1 + 0.05]) for (const z of [RING.z0 - 0.05, -21.4, RING.z1 + 0.05]) round(x, z, 0.09, 0, RING.net)
/** Whoever sat in here had one switch, and a microphone, and all the power he was ever going to get */
export const HUT = { x: -22.95, z: -27.55, hx: 0.75, hz: 0.7 } as const
stop(HUT.x, HUT.z, HUT.hx, HUT.hz, 0, 2.3)
span('steel', '#8a8078', -4.6, -3.15, -21, -14.15, DECK - 0.12, DECK); flight('steel', '#8a8078', -3.87, -23.94, 0, 1, 0.72, DECK, 7, 0.42); span('steel', '#7a6a58', -4.66, -4.6, -21, -15.5, DECK, 3.5)
for (const z of [-20.9, -17.6]) round(-4.55, z, 0.06, 0, DECK - 0.12)

// ---- The pictures --------------------------------------------------------------------------------
/** Five rows going up, two aisles going round, and the projectors over the way in */
export const RAKE = { x0: -1.3, x1: 10.3, from: -25.3, deep: 1.15, rows: 5, rise: 0.3, aisle: [3.7, 5.3], booth: 2.65, back: -14.15 } as const
export const rowZ = (i: number) => RAKE.from + i * RAKE.deep
for (let i = 0; i < RAKE.rows; i++) span('swirl', '#a85850', RAKE.x0, RAKE.x1, rowZ(i), rowZ(i + 1), 0, RAKE.rise * (i + 1))
{ const { x0, x1, aisle: [a, b], booth, back } = RAKE, z = rowZ(RAKE.rows), front = z + 1.2; for (let i = 0; i < 3; i++) span('swirl', '#a85850', a, b, z + i * 0.4, z + (i + 1) * 0.4, 0, 1.8 + i * 0.3)
  // The booth stands on the back of the seats and on nothing much else, and people walk in underneath it
  span('slab', '#8a8078', x0, a, z, front, 0, booth); span('slab', '#8a8078', b, x1, z, front, 0, booth); span('slab', '#8a8078', -2.85, 11.85, front, back, booth - 0.15, booth)
  for (const [p, q] of [[x0, a], [b, x1]] as const) { span('block', '#7a6a60', p, q, z, z + 0.14, booth, 3.5); span('block', '#7a6a60', p, q, z, z + 0.14, 4.15, UP.pictures) }
  for (const p of [x0 + 0.1, 2.9, 6.2, x1 - 0.1]) span('block', '#7a6a60', p - 0.12, p + 0.12, -16.4, -16.16, 0, booth - 0.15) }
/** Half a row each. Where nobody sits: the seat that came off in somebody's hands. */
export const SEATS = each(Array.from({ length: RAKE.rows * 2 }, (_, n) => { const i = Math.floor(n / 2), left = n % 2 === 0; return { x: left ? 1.25 : 7.75, z: rowZ(i + 1) - 0.3, y: RAKE.rise * (i + 1), n: 7, gone: [n * 5 % 7, n * 3 % 9] } }), o => { stop(o.x, o.z, 2.2, 0.24, o.y, o.y + 0.44); stop(o.x, o.z + 0.22, 2.2, 0.06, o.y + 0.44, o.y + 0.92) })
span('laminate', '#8a5a48', 0, 8.6, -28.35, -27.3, 0, 0.32)
export const PROJECTORS = each([{ x: 1.5, z: -18.6 }, { x: 7.6, z: -18.6 }], o => stop(o.x, o.z, 0.3, 0.5, RAKE.booth, RAKE.booth + 1.6))
block('laminate', '#a88a68', 5.9, -14.5, 1.5, 0.3, RAKE.booth, RAKE.booth + 0.86)
block('panel', '#b89878', 5.6, -14.6, 1.5, 0.3, 0, 1.05)
/** It has been going round since the credits */
export const POPCORN = { x: -2.35, z: -15, half: 0.4 } as const
stop(POPCORN.x, POPCORN.z, POPCORN.half, POPCORN.half, 0, 1.85)

// ---- Staff ---------------------------------------------------------------------------------------
export const LOCKERS = each([{ x: 12.36, z: -21.8, half: 2.7, yaw: Math.PI / 2 }, { x: 17, z: -28.12, half: 1.5, yaw: 0 }], o => stop(o.x, o.z, o.half, 0.21, 0, 1.9, o.yaw))
export const BIN = { x: 14.5, z: -21.8 } as const
stop(BIN.x, BIN.z, 0.3, 0.45, 0, 1)
export const CCTV = { x: 17.3, z: -14.62, hx: 1.9, hz: 0.42 } as const
stop(CCTV.x, CCTV.z, CCTV.hx, CCTV.hz, 0, 0.78); stop(CCTV.x, CCTV.z + 0.14, 1.75, 0.28, 0.78, 1.95)
export const COUNTING = { x: 18.9, z: -18, hx: 0.95, hz: 0.5 } as const
stop(COUNTING.x, COUNTING.z, COUNTING.hx, COUNTING.hz, 0, 0.8)
export const SAFES = each([{ x: 15.6, z: -20, yaw: 0.02, open: true }, { x: 23.65, z: 6.9, yaw: Math.PI / 2, open: false }], o => stop(o.x, o.z, 0.36, 0.36, 0, 1.15, o.yaw))
export const SOFA = { x: 17.2, z: -20.98 } as const
stop(SOFA.x, SOFA.z, 1.1, 0.4, 0, 0.44); stop(SOFA.x, SOFA.z + 0.27, 1.1, 0.12, 0.44, 0.92)
export const CARDS = { x: 18.5, z: -24.4 } as const
stop(CARDS.x, CARDS.z, 0.8, 0.5, 0.66, 0.74, 0.2); block('laminate', '#9a8a70', 22.55, -25.1, 0.3, 1.6, 0, 0.9)

// ---- The pennies ---------------------------------------------------------------------------------
/** Pushers: eight-sided, with a shelf going in and out, and a drop that is always just about to go */
export const PUSHERS = each([{ x: 0, z: -41, on: true }, { x: 6.4, z: -38.4, on: false }, { x: 0.6, z: -33.4, on: false }, { x: 12.4, z: -42.2, on: true }], o => round(o.x, o.z, 1.32, 0, 2.15))
export interface Bandit { x: number; z: number; yaw: number; on: boolean; over?: boolean }
export const BANDITS: Bandit[] = []
const bandits = (x: number, z: number, yaw: number, count: number, skip: number, both = false) => { const s = Math.sin(yaw), k = Math.cos(yaw); for (let i = 0; i < count; i++) for (const back of both ? [0, 1] : [0]) { const on = r() < 0.38; if (i === skip) continue; const along = (i - (count - 1) / 2) * 0.76, out = both ? 0.34 : 0, turn = yaw + back * Math.PI, d = back ? -out : out; BANDITS.push({ x: x + k * along + s * d, z: z - s * along + k * d, yaw: turn + (r() - 0.5) * 0.05, on }) } }
bandits(12.2, -35.4, 0.5, 6, 3, true); bandits(6.6, -32.4, -0.35, 5, 1, true); bandits(6.6, -45.5, 0, 7, 4); bandits(-5.48, -39.2, Math.PI / 2, 5, 2)
BANDITS.push({ x: 3.6, z: -36, yaw: 0.9, on: false, over: true })
for (const b of BANDITS) if (b.over) stop(b.x, b.z, 0.34, 0.84, 0, 0.62, b.yaw); else stop(b.x, b.z, 0.35, 0.31, 0, 1.68, b.yaw)
/** Five tin horses. They have all been scratched. */
export const DERBY = { x: -1.6, z: -45.5, hx: 2.4, hz: 0.34 } as const
stop(DERBY.x, DERBY.z, DERBY.hx, DERBY.hz, 0, 1); for (let k = 0; k < 5; k++) round(DERBY.x - 1.8 + k * 0.9, DERBY.z + 0.85, 0.17, 0, 0.6)
/** Notes in, coins out, and one pane of very thick glass */
export const KIOSK = { x: 15.6, z: -38.6, half: 1.05 } as const
stop(KIOSK.x, KIOSK.z, KIOSK.half, KIOSK.half, 0, 2.5, 0.2)
for (const [i, x] of [-4.6, -3.7, -2.8, -1.9, -1, 2.6, 3.5, 4.4, 6.2, 7.1].entries()) cabinet(x, -29.2, Math.PI, i === 3 ? { screen: 11, dead: false } : {})

// ---- The plant room ------------------------------------------------------------------------------
export const BOILER = { x: 20.4, z0: -40.4, z1: -36.8, q: 0.75, mid: 0.95 } as const
stop(BOILER.x, (BOILER.z0 + BOILER.z1) / 2, BOILER.q, (BOILER.z1 - BOILER.z0) / 2, 0, BOILER.mid + BOILER.q)
export const TANK = { x: 21.9, z: -44.8, q: 0.7, tall: 2.6 } as const
round(TANK.x, TANK.z, TANK.q, 0, TANK.tall)
export const PUMP = { x: 20.2, z: -33.6 } as const
stop(PUMP.x, PUMP.z, 0.4, 0.55, 0, 0.8); block('steel', '#7a8078', 18.3, -35.4, 0.15, 1.5, 0.5, 2.1)
/** Big enough to lie along, for anybody who would rather not be found. It goes the whole way down the room. */
export const TRUNK = { x: 22.25, z0: -45.8, z1: -28.7, half: 0.42, y: 2.72, high: 0.5 } as const
stop(TRUNK.x, (TRUNK.z0 + TRUNK.z1) / 2, TRUNK.half, (TRUNK.z1 - TRUNK.z0) / 2, TRUNK.y, TRUNK.y + TRUNK.high)

// ---- Where machines go ---------------------------------------------------------------------------
/** Racking: two shelves to climb and a plank between the tops of them */
export const RACKS = each([{ x: 27, z0: -43.4, z1: -31.6, half: 0.66 }, { x: 31.4, z0: -41.4, z1: -29.8, half: 0.66 }], o => { const mid = (o.z0 + o.z1) / 2, long = (o.z1 - o.z0) / 2; for (const y of [1.45, 2.95]) stop(o.x, mid, o.half, long, y - 0.1, y); for (const x of [-1, 1]) for (let k = 0; k <= 4; k++) stop(o.x + x * (o.half - 0.04), o.z0 + 0.05 + (long * 2 - 0.1) * k / 4, 0.05, 0.05, 0, k % 2 ? 2.95 : 3.7) })
span('laminate', '#a88a60', 27.6, 30.8, -38, -37.4, 2.95, 3.01)
block('laminate', '#a89070', 28.2, -30.9, 0.45, 0.42, 0, 0.72, 0.1); block('laminate', '#98805e', 30.2, -29.1, 0.4, 0.4, 0, 0.72, -0.2); block('laminate', '#a89070', 25.9, -30.9, 0.4, 0.4, 0, 0.5, 0.3)
const shelved = (x: number, z: number, y: number, down: 1 | -1, yaw = 0) => cabinet(x, z, yaw, { y, down, dead: true, screen: 13 + Math.floor(r() * 3) })
shelved(27, -42, 1.45, 1); shelved(27.05, -39.6, 1.45, -1); shelved(26.95, -33, 1.45, 1); shelved(31.4, -40, 1.45, 1); shelved(31.45, -34.6, 1.45, -1); shelved(31.4, -32, 1.45, 1); shelved(27, -36, 2.95, 1); shelved(31.4, -30.9, 2.95, 1)
for (let i = 0; i < 6; i++) if (i !== 4) cabinet(24.6 + i * 0.9, -45.38, Math.PI, { dead: true, screen: 13 + i % 3 }) // Faces to the wall
for (let i = 0; i < 5; i++) cabinet(24 + i * 0.95, -26.75, Math.PI, { dead: true, screen: 13 + (i + 1) % 3 })
cabinet(34.6, -38.8, 1.1, { down: 1, dead: true, screen: 15 }); cabinet(33.9, -31.6, 0.3, { down: -1, dead: true, screen: 13 }); cabinet(35.4, -32.6, -0.5, { dead: true, screen: 14 }); cabinet(23.7, -40.6, Math.PI / 2, { screen: 12, dead: false })
/** Under dust sheets, so they would keep. Nobody has looked. */
export const SHROUDS = each([{ x: 33.6, z: -43.6, yaw: 0.2, tall: 1.98 }, { x: 34.7, z: -43.2, yaw: -0.3, tall: 2.3 }, { x: 24.2, z: -31.6, yaw: 1.5, tall: 1.95 }, { x: 24.1, z: -30.4, yaw: 1.7, tall: 1.6 }, { x: 28.9, z: -44.2, yaw: 0.5, tall: 1.7 }], o => stop(o.x, o.z, 0.46, 0.5, 0, o.tall, o.yaw))
span('laminate', '#9a8462', 35.75, 36.35, -37.3, -34.7, 0, 0.68); span('laminate', '#a89070', 35.2, 35.75, -37.3, -34.7, 0, 0.34)

// ---- The dock ------------------------------------------------------------------------------------
span('slab', '#a8a298', 36.65, 40.3, -41.6, -30.6, 0, 1.02); for (const s of [1, -1]) for (const [i, top] of [0.68, 0.34].entries()) { const at = s > 0 ? -30.6 + i * 0.45 : -41.6 - (i + 1) * 0.45; span('slab', '#a8a298', 37.4, 39.6, at, at + 0.45, 0, top) }
/** Backed in to take the last of it away. Whoever was driving never came back for the van. */
export const VAN = { x0: 40.36, x1: 44.5, z: -36.15, half: 1.25, bed: 1.02, top: 3.25, cab: 45.75 } as const
{ const { x0, x1, z, half, bed, top, cab } = VAN, mid = (x0 + x1) / 2, long = (x1 - x0) / 2; stop(mid, z, long, half, 0, bed); for (const s of [-1, 1]) stop(mid, z + s * (half - 0.03), long, 0.04, bed, top); stop(x1, z, 0.05, half, bed, top); stop(mid, z, long, half, top - 0.06, top + 0.02); stop((x1 + cab) / 2, z, (cab - x1) / 2, half - 0.12, 0, 2.3) }
cabinet(43.95, -36.6, -Math.PI / 2, { y: VAN.bed, dead: true, screen: 14 }); cabinet(43.9, -35.6, -Math.PI / 2, { y: VAN.bed, dead: true, screen: 13 })
export const FORKLIFT = { x: 43.6, z: -30.4, yaw: -0.5 } as const
stop(FORKLIFT.x, FORKLIFT.z, 0.55, 0.95, 0, 1.05, FORKLIFT.yaw); stop(FORKLIFT.x + Math.sin(FORKLIFT.yaw) * 1.02, FORKLIFT.z + Math.cos(FORKLIFT.yaw) * 1.02, 0.4, 0.08, 0, 2.1, FORKLIFT.yaw)
export const PALLETS = each([{ x: 41.6, z: -27.4, n: 6, yaw: 0.05 }, { x: 45, z: -42.2, n: 4, yaw: 0.2 }], o => stop(o.x, o.z, 0.6, 0.5, 0, o.n * 0.14, o.yaw))

// ---- The ghost train -----------------------------------------------------------------------------
/** Boards, floor to ceiling. The rails go the long way through; there is always a gap for whoever has to go and fix it. */
for (const [x0, x1, z0, z1] of [
  // The front of it, with a mouth to go in by and a hole to come out of
  [28.5, 28.66, -10.6, -9.15], [28.5, 28.66, -16.8, -12.7], [28.5, 28.66, -19.5, -18.6], [23.15, 24, -19.58, -19.42], [25.7, 28.5, -19.58, -19.42],
  [26.5, 32, -22.68, -22.52], [31.92, 32.08, -22.52, -14.2], [33.9, 38.6, -14.28, -14.12], [34, 43, -11.88, -11.72], [38.52, 38.68, -19.6, -14.28], [35.2, 42.4, -22.68, -22.52], [42.32, 42.48, -22.52, -16.6], [35.12, 35.28, -22.52, -17.2],
] as const) span('crypt', '#d8ccd8', x0, x1, z0, z1, 0, UP.train)
export const TRACK = [[27, -15.2], [27, -11.7], [30.2, -11.7], [30.2, -21], [24.9, -21.1], [24.9, -24.2], [33.6, -24.2], [33.6, -15.8], [36.9, -15.8], [36.9, -21], [40.5, -21], [40.5, -13], [44.2, -13], [44.2, -10.4], [31.6, -10.4], [30.2, -11.7]] as const
export const TRUCKS = each([{ x: 27, z: -14.3, yaw: 0, off: 0 }, { x: 30.2, z: -16.4, yaw: Math.PI, off: 0 }, { x: 36.9, z: -18.4, yaw: Math.PI, off: 0 }, { x: 41.2, z: -16.9, yaw: 0.5, off: 1 }], o => { stop(o.x, o.z, 0.5, 0.7, 0, 0.62, o.yaw); const s = Math.sin(o.yaw), k = Math.cos(o.yaw); stop(o.x - s * 0.58, o.z - k * 0.58, 0.5, 0.12, 0.62, 1.2, o.yaw) })
/** Things on hinges that come out at people. All of them are out. */
export const FRIGHTS = [{ id: 'ghoul', x: 31.7, z: -19.6, yaw: -1.2, tall: 1.9 }, { id: 'reaper', x: 24, z: -23.4, yaw: 0.9, tall: 2.1 }, { id: 'reaper', x: 38.1, z: -21.9, yaw: -0.4, tall: 2.2 }, { id: 'ghoul', x: 45.3, z: -15.6, yaw: -1.7, tall: 2 }, { id: 'ghoul', x: 32.9, z: -25.5, yaw: 0.1, tall: 1.7 }, { id: 'reaper', x: 39.4, z: -9.6, yaw: Math.PI, tall: 1.9 }, { id: 'ghoul', x: 36, z: -14.7, yaw: 2.9, tall: 1.6 }] as const
export const COFFIN = { x: 44.9, z: -20.2, yaw: 0.12 } as const
stop(COFFIN.x, COFFIN.z, 0.36, 1, 0, 0.6, COFFIN.yaw)
block('panel', '#a89078', 24.1, -14.7, 0.5, 0.7, 0, 1.05); block('panel', '#8a7868', 24.1, -14.7, 0.56, 0.76, 1.05, 1.1)

// ---- Suits, the office, and the pool hall --------------------------------------------------------
export const RAIL = { x: 25.7, z: -3.9, half: 2.5, high: 1.72 } as const
stop(RAIL.x, RAIL.z, 0.26, RAIL.half, 0.1, RAIL.high)
export const HEADS = { x: 28.58, z: -2.7, hx: 0.25, hz: 1.9 } as const
stop(HEADS.x, HEADS.z, HEADS.hx, HEADS.hz, 0, 2.05)
block('laminate', '#a89478', 24.1, 0.42, 0.8, 0.38, 0, 0.82)
/** The one that is not on a hanger */
export const GOOSE_SUIT = { x: 28.1, z: -8.3, yaw: -0.7 } as const
round(GOOSE_SUIT.x, GOOSE_SUIT.z, 0.36, 0, 2.05)
export const DESK = { x: 26.4, z: 5.2, yaw: 0.25 } as const
stop(DESK.x, DESK.z, 0.85, 0.45, 0, 0.78, DESK.yaw)
export const FILES = [26.7, 27.25, 27.8, 28.35] as const
for (const x of FILES) stop(x, 7.55, 0.24, 0.3, 0, x > 27.5 && x < 28 ? 0.72 : 1.35)
export const TABLES_GREEN = each([{ x: 33.2, z: -5.2, yaw: 0.04 }, { x: 38.1, z: -5, yaw: Math.PI / 2 }, { x: 33.4, z: -0.4, yaw: -0.05 }, { x: 38, z: 0.3, yaw: 0.02 }, { x: 34.1, z: 4.6, yaw: Math.PI / 2 + 0.06 }, { x: 39.2, z: 5, yaw: 0.5, over: true }], o => { if ('over' in o && o.over) stop(o.x, o.z, 0.22, 1.25, 0, 1.4, o.yaw); else stop(o.x, o.z, 0.74, 1.28, 0.55, 0.86, o.yaw) })
export const COUNTER = { x: 43, z: -0.4, hx: 0.3, hz: 4, top: 1.12, back: 45.58 } as const
stop(COUNTER.x, COUNTER.z, COUNTER.hx, COUNTER.hz, 0, COUNTER.top); stop(COUNTER.back, COUNTER.z, 0.26, 3.4, 0, 2.2)
export const STOOLS = each([[42.3, -3.6], [42.35, -2.5], [42.2, -1.1], [42.3, 0.9], [42.3, 2.1]] as const, ([x, z]) => round(x, z, 0.17, 0, 0.74))

// ---- The front window ----------------------------------------------------------------------------
/** Three horses going round for ever, or for ninety seconds, whichever was the sooner */
export const CAROUSEL = { x: 29.4, z: 12, q: 1.6, floor: 0.24, roof: 2.55 } as const
round(CAROUSEL.x, CAROUSEL.z, CAROUSEL.q, 0, CAROUSEL.floor); round(CAROUSEL.x, CAROUSEL.z, 0.26, 0, CAROUSEL.roof); for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; stop(CAROUSEL.x + Math.sin(a) * 1.05, CAROUSEL.z + Math.cos(a) * 1.05, 0.42, 0.16, 0.6, 1.15, a) }
export const RIDES = each([{ kind: 'rocket', x: 34.4, z: 13.8, yaw: -2.6 }, { kind: 'elephant', x: 37.4, z: 13.5, yaw: 2.8 }, { kind: 'bus', x: 40.6, z: 13.9, yaw: -1.4 }, { kind: 'duck', x: 44.6, z: 12, yaw: -1.9 }] as const, o => { stop(o.x, o.z, 0.38, 0.62, 0, 0.3, o.yaw); stop(o.x, o.z, 0.34, 0.72, 0.3, 1.1, o.yaw) })
/** Four for a dollar, and none of them any good. There are feet under the curtain of one of these. */
export const PHOTOS = each([{ x: 27.2, z: 8.66, feet: false }, { x: 38.4, z: 8.66, feet: true }], o => stop(o.x, o.z, 0.95, 0.46, 0, 2))
for (const x of [35.7, 36.6]) cabinet(x, 8.62, 0); cabinet(40.4, 8.64, 0); cabinet(41.3, 8.62, 0)

// ---- Light ---------------------------------------------------------------------------------------
/** Not much of it. Half of what is up there has gone, and nobody was ever going to be sent up a ladder. */
export const WING_LAMPS: Lamp[] = []
/** These are bigger rooms than the old ones, with less in them that glows. The failing ones light people up as well, and are left a little lower for it. */
const lamp = (x: number, z: number, y: number, colour: string, power: number, kind: Lamp['kind'] = 'tube', flicker = 0, yaw = 0) => { WING_LAMPS.push({ x, y, z, colour, power: power * (flicker ? 1.3 : 1.7), kind, flicker, yaw }) }
const ACROSS = Math.PI / 2, WARM = '#ffc888', TUBE = '#d0dcc0', COLD = '#b8d0d8', SODIUM = '#ff9a48'
lamp(-41.5, -21.8, 4.04, WARM, 7.1, 'tube', 0, ACROSS); lamp(-33.6, -22.4, 4.04, WARM, 6.4, 'tube', 0.5, ACROSS); lamp(-39.6, -42.7, 3.82, SODIUM, 7.3, 'tube', 0, ACROSS); lamp(-33.6, -42.7, 3.82, SODIUM, 4.9, 'tube', 0, ACROSS); lamp(-29, -34.6, 3.94, '#e8b080', 4.3, 'bare')
lamp(-41.6, -31.4, 4.04, '#e8b080', 6.2, 'bare'); lamp(-35.4, -33.6, 4.04, '#e8b080', 4.8, 'bare', 0.6)
lamp(-42.4, -45, 2.4, TUBE, 2.4, 'bare', 0.6); lamp(-31.6, -45.1, 2.4, WARM, 2.6, 'bare'); lamp(-26, -23.4, 3.33, WARM, 5.8)
lamp(-26, -30.6, 5.12, '#a890d8', 10.8); lamp(-16.8, -35, 5.52, SODIUM, 10.5, 'bare', 0.4); lamp(-10, -44.2, 5.32, '#a890d8', 9.3, 'tube', 0, ACROSS); lamp(-20.6, -44.4, 2.2, '#d86a4a', 2.6, 'bare'); lamp(-8, -31.8, 5.12, COLD, 9.4, 'tube', 0.5); lamp(-22.4, -38.6, 5.12, WARM, 9.4, 'bare'); lamp(-10.6, -37.8, 5.12, WARM, 9.4, 'bare')
lamp(-43.4, -14, 3.76, '#ffb060', 6.2, 'bare'); lamp(-37.6, -14.2, 3.76, '#ffb060', 7, 'bare', 0.45); lamp(-37, -6.4, 3.76, TUBE, 4.2); lamp(-28.4, -10.2, 3.44, TUBE, 7.2, 'tube', 0.55); lamp(-29.6, -5.4, 1.98, WARM, 1.8, 'bare'); lamp(-29.4, -17.6, 2.5, COLD, 3.6)
lamp(-42.6, 1, 4.36, '#98a0d8', 10.4); lamp(-36.4, 11.8, 4.36, '#98a0d8', 10.4, 'tube', 0.5, 0.6); lamp(-27.4, 2.6, 4.21, WARM, 9.7, 'bare'); lamp(-34.6, 3, 4.21, WARM, 6.9, 'bare'); lamp(-41.4, 8.6, 4.21, '#d8a878', 6.9, 'bare'); lamp(-28.9, 10.6, 2.1, '#e8a868', 2.2, 'bare'); lamp(-44.8, 14.2, 4.11, '#c8503a', 2.7, 'bare')
lamp(-19.4, -21.4, 4.91, SODIUM, 9.9, 'bare'); lamp(-10.4, -21.6, 4.91, SODIUM, 8.5, 'bare', 0.5); lamp(-23, -15.2, 4.61, TUBE, 4.9); lamp(-14.6, -27.4, 4.81, SODIUM, 7.1, 'bare'); lamp(-5, -26.4, 4.41, WARM, 5, 'bare')
lamp(4.4, -26.2, 3.4, '#c0d0e8', 7, 'bare', 0.3); lamp(4.6, -16.2, 2.35, WARM, 4.6, 'bare'); lamp(4.5, -22.4, 5.61, '#d89078', 8.1, 'bare'); lamp(-0.6, -16, 5.51, '#e8c088', 6.8, 'bare'); lamp(5, -15.2, 5.51, '#e8c088', 5.4, 'bare'); lamp(9.8, -16.8, 5.71, '#e8c088', 2.4, 'bare', 0.6)
lamp(13.8, -24.8, 2.45, TUBE, 2.8, 'tube', 0.6); lamp(13.6, -16.4, 2.45, TUBE, 2.6); lamp(18.8, -17.2, 2.5, '#ffd8a0', 4.4, 'bare'); lamp(19, -24.4, 2.5, TUBE, 4)
lamp(0.2, -37.4, 4.1, '#ffb868', 7.5, 'bare'); lamp(9.6, -41, 4.1, '#ffb868', 7.2, 'bare', 0.5); lamp(11.6, -31.6, 4.1, '#ff9a68', 6.6, 'bare'); lamp(-3.4, -30.6, 4.1, '#ffb868', 5, 'bare'); lamp(15.6, -38.6, 2.3, '#e8f0d0', 1.6, 'bare')
lamp(20.4, -31, 3.97, SODIUM, 4.5, 'bare'); lamp(20.4, -42.6, 3.97, '#ff6a40', 4, 'bare', 0.5); lamp(20.4, -36.3, 0.6, '#ff7a30', 0.9, 'bare')
lamp(29.2, -34.4, 5.22, TUBE, 8.6); lamp(25, -43.6, 5.12, SODIUM, 4.8, 'bare', 0.55); lamp(34.4, -29.6, 5.12, TUBE, 5.9); lamp(38.6, -33.6, 5.12, SODIUM, 10.8, 'bare'); lamp(38.8, -40.4, 5.12, SODIUM, 6.7, 'bare'); lamp(43.4, -43.4, 5.02, SODIUM, 6.8, 'bare', 0.4); lamp(42.4, -36.2, 3, WARM, 1.6, 'bare'); lamp(41.8, -28.4, 5.02, TUBE, 4.6)
lamp(25.8, -12.6, 3.67, WARM, 7.6, 'bare'); lamp(30.3, -14.6, 3.67, '#d86a50', 8.1, 'bare'); lamp(24.8, -24.4, 3.67, '#a0b878', 8.1, 'bare', 0.5); lamp(33.6, -19, 3.67, '#98a0d0', 9.5); lamp(40.6, -18, 3.67, '#a0b878', 8.7, 'bare'); lamp(44.2, -23.6, 3.67, '#d86a50', 8.1, 'bare', 0.4); lamp(39, -10.4, 3.67, '#98a0d0', 7.6); lamp(36.8, -19.4, 3.67, '#d8905c', 6.8, 'bare'); lamp(30.4, -20.8, 3.67, '#a0b878', 4.9, 'bare'); lamp(44.1, -13.4, 3.67, WARM, 4.9, 'bare'); lamp(36, -13, 3.67, '#d8905c', 4.6, 'bare'); lamp(35, -24.4, 3.67, WARM, 4.3, 'bare')
lamp(27.2, -5.2, 3.19, TUBE, 4.9, 'tube', 0.5); lamp(24.4, -1, 3.19, WARM, 3.3, 'bare'); lamp(26.4, 4.6, 2.5, '#ffd090', 3.8, 'bare')
for (const [x, z, power, flicker] of [[33.2, -5.2, 5.4, 0], [38.1, -5, 5, 0.5], [33.4, -0.4, 5.4, 0], [34.1, 4.6, 5, 0]] as const) lamp(x, z, 2.35, '#e8d8a0', power, 'bare', flicker)
lamp(44.4, -0.6, 3.51, '#e89a58', 7, 'tube'); lamp(40.4, 1.6, 3.41, WARM, 5.7, 'bare'); lamp(28.4, 14.4, 3.76, '#e8b8a0', 5.6); lamp(35.6, 11.4, 3.76, COLD, 6.5, 'tube', 0.45, ACROSS); lamp(43, 11, 3.76, WARM, 6.2)
/** Tubes that went years ago, still up there: x, z, y, and which way they run */
export const SPENT = [[-37.6, -22, 5.2, ACROSS], [-41.4, -32, 5.3, 0], [-36, -32, 5.3, 0], [-43.4, -6, 4.85, 0], [-33.8, -9, 4.85, 0], [-32.6, 1, 5.8, 0], [-39, 13, 5.8, 0.3], [-25.6, -17.4, 2.55, 0], [-20, -39.4, 6.9, 0], [-12, -32, 6.9, ACROSS], [13.6, -20.6, 2.5, 0], [4.6, -35.6, 5.25, 0], [15.2, -31, 5.25, ACROSS], [30.6, -27.6, 6.5, ACROSS], [40.2, -40, 6.5, 0], [25.4, -17.4, 4.7, 0], [30.6, -7.6, 4.65, 0], [41, 3.6, 4.65, 0], [25.6, 11, 4.85, 0], [39.8, 11.2, 4.85, ACROSS]] as const
export const WING_EXITS = [{ x: -45.7, z: -31, y: 2.6, yaw: ACROSS }, { x: -28.2, z: -33.6, y: 2.75, yaw: -ACROSS }, { x: -45.7, z: 3.2, y: 2.7, yaw: ACROSS }, { x: -20, z: -14.24, y: 2.7, yaw: Math.PI }, { x: 41, z: -45.7, y: 3.75, yaw: 0 }, { x: 45.7, z: -12, y: 2.7, yaw: -ACROSS }, { x: 30.6, z: 15.26, y: 2.75, yaw: Math.PI }, { x: 9.4, z: -14.3, y: 2.42, yaw: Math.PI }] as const

// ---- Who else starts where -----------------------------------------------------------------------
/** Survivors only. He still wakes up in the workshop. */
export const WING_SPAWNS: Spot[] = ([
  [-45, -25, 0], [-29.4, -41, -1], [-39.6, -20.6, 0], [-34, -45.3, 1.6], [-27.2, -24.6, 0], [-26.8, -33, 1.6], [-14.9, -29.7, 2.4], [-20.6, -44.2, 1.6], [-7.4, -42.6, 0.6], [-41.9, -13.5, 0.4], [-34.2, -14.5, 0], [-25.4, -10.4, 1.6], [-29.4, -15.2, 1], [-44.6, -1.6, 2.6], [-44.6, 13.4, 1.2], [-25.6, 12.8, 2], [-32.6, 2.2, 3],
  [-22.9, -23.8, 1.6], [-6, -18.6, 0], [-13, -27.5, 0.6], [-2.1, -22, 0], [6.6, -26.4, 0], [3.6, -16.4, 3], [13.6, -27, 3], [21.6, -15.8, 1.2], [20.6, -26.6, 2.6], [3.4, -39.8, 0.7], [-4.6, -32, 1.2], [15.6, -44.4, -0.8], [10.2, -38, 0.4], [21.8, -34.4, 0],
  [24.4, -36, 1.6], [35.2, -40.8, -0.6], [44.4, -40.4, 3], [44.6, -27.4, -2], [26, -24.4, 1.6], [33.6, -17.4, 0], [44.2, -18.2, 0], [25.4, -17.6, 0], [24.3, -6.9, 0.3], [30.6, -7.8, 0.5], [36, 2, 2.4], [44.6, -6.2, 3], [45, 9.6, 3], [32.2, 13.4, -1.2],
] as const).map(([x, z, yaw]) => ({ x, y: 0, z, yaw }))
