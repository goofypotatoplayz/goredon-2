import { Vector3 } from 'three'
import type { Lamp, Spot } from './blocks'
import { dice } from './cargoTextures'
import { HATCHES, WING_CABINETS, WING_DOORS, WING_EXITS, WING_LAMPS, WING_LINES, WING_ROOMS, WING_SOLIDS, WING_SPAWNS } from './arcadeWings'
import { LOFT_LAMPS, LOFT_SOLIDS } from './arcadeLoft'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, solidGrid, type Solid } from './solids'

/**
 * THE LAST QUARTER. An arcade that shut one night in 1987 with everything still switched on. One tall room crammed with
 * machines, back to back, and nine smaller ones round it, every one of them with at least two ways out. It is on the same map
 * as the mall and the rest, further out than the waterpark. Everything in here is measured from the middle of the big room,
 * and moved into place at the end.
 *
 * Unlike the other places, nothing in here is a photograph. It is drawn a dot at a time (src/lib/arcadeSheets.ts), and lit
 * at its corners (scripts/bake-arcade.ts), the way everything was when it was new.
 *
 * It was a dance hall before it was his. He hung a false ceiling over the lot in 1979 so that nobody would ask, and most of it has
 * come down since: what is up there is in src/lib/arcadeLoft.ts.
 *
 * That was the first ten rooms. The twenty-two he knocked through into afterwards are in src/lib/arcadeWings.ts, and are added on
 * the end of everything in here.
 */
export const ARCADE = { x: 0, z: -800, /** How far anything in it is from the middle */ east: 46, west: -46, north: -46, south: 15.5, /** To the slates */ high: 9.4 } as const
export const inArcade = (z: number) => z < -745 && z > -880
export const ARCADE_BEAM = new Vector3(0.12, -1, 0.08).normalize()

export type Lining = 'wall' | 'block' | 'white' | 'laminate' | 'panel' | 'ply' | 'ribs' | 'crypt' | 'sky'
export type Ground = 'carpet' | 'block' | 'checks' | 'white' | 'laminate' | 'swirl' | 'slab' | 'felt'
export interface Room { id: string; x0: number; x1: number; z0: number; z1: number; h: number; floor: Ground; wall: Lining; /** What colour the paper is in here */ tint: string; /** And the floor, and what is overhead if it is not tiles */ paint?: string; over?: 'slab' | 'ribs' | 'sky'; /** Where the false ceiling was, before it came down. Whatever is above that has not been papered since the war. */ was?: number }
export const ROOMS: readonly Room[] = [
  { id: 'hall', x0: -14, x1: 14, z0: -10.5, z1: 10.5, h: 9.4, floor: 'carpet', wall: 'wall', tint: '#ffffff', over: 'ribs', was: 4.2 },
  { id: 'passage', x0: -24, x1: 23, z0: -14, z1: -10.5, h: 4.2, floor: 'block', wall: 'block', tint: '#a8a49c', over: 'slab', was: 2.7 },
  { id: 'party', x0: -24, x1: -14, z0: -10.5, z1: 0, h: 5, floor: 'checks', wall: 'wall', tint: '#e8b0a0', over: 'slab', was: 3.1 },
  { id: 'balls', x0: -24, x1: -14, z0: 0, z1: 10.5, h: 6.2, floor: 'carpet', wall: 'wall', tint: '#a8d8e8', over: 'slab', was: 3.7 },
  { id: 'skee', x0: -24, x1: -6, z0: 10.5, z1: 15.5, h: 4.6, floor: 'carpet', wall: 'laminate', tint: '#ffffff', over: 'slab', was: 3 },
  { id: 'lobby', x0: -6, x1: 6, z0: 10.5, z1: 15.5, h: 5, floor: 'checks', wall: 'wall', tint: '#e0c0e8', over: 'slab', was: 3 },
  { id: 'toilets', x0: 6, x1: 14, z0: 10.5, z1: 15.5, h: 2.8, floor: 'white', wall: 'white', tint: '#ffffff' },
  { id: 'stores', x0: 14, x1: 23, z0: 10.5, z1: 15.5, h: 2.8, floor: 'block', wall: 'block', tint: '#b8b0a4' },
  { id: 'workshop', x0: 14, x1: 23, z0: -2, z1: 10.5, h: 6.2, floor: 'block', wall: 'block', tint: '#c0b8ac', over: 'slab', was: 3.3 },
  { id: 'prizes', x0: 14, x1: 23, z0: -10.5, z1: -2, h: 5, floor: 'carpet', wall: 'wall', tint: '#f0a8d0', over: 'slab', was: 3.1 },
  ...WING_ROOMS,
]
/** Holes in the walls. `on` is which way the wall runs, `line` where it is, `at` the middle of the hole. */
export interface Doorway { on: 'x' | 'z'; line: number; at: number; half: number; low: number; high: number }
const door = (on: 'x' | 'z', line: number, at: number, half = 0.75, high = 2.25, low = 0): Doorway => ({ on, line, at, half, low, high })
export const DOORWAYS: readonly Doorway[] = [
  door('x', -10.5, -19), door('x', -10.5, -7.4), door('x', -10.5, 9.6), door('x', -10.5, 20.4),
  door('z', -14, -5.6, 1.1, 2.5), door('x', 0, -21.4, 0.9), door('z', -14, 5.4, 1.1, 2.5), door('x', 10.5, -18, 1), door('x', 10.5, -10, 1.1, 2.4),
  // The front of the prize counter, which anybody can go over
  door('z', 14, -8.9), door('z', 14, -5.2, 1.7, 2.5, 1.05), door('z', 14, 3.6, 0.9, 2.4), door('x', -2, 21, 0.8), door('x', 10.5, 20.6, 0.8),
  door('z', 14, 13.2), door('x', 10.5, 10.4), door('z', 6, 13.6), door('x', 10.5, 0, 2.6, 3.3), door('z', -6, 13, 1.1, 2.4),
  ...WING_DOORS,
]
export const WALL = 0.3
/** Every wall there is: along one line, from here to there, with whatever is cut out of it left out */
export interface Panel { on: 'x' | 'z'; line: number; from: number; to: number; low: number; high: number }
const LINES = [['x', -14, -24, 23], ['x', -10.5, -24, 23], ['x', 0, -24, -14], ['x', -2, 14, 23], ['x', 10.5, -24, 23], ['x', 15.5, -24, 23], ['z', -24, -14, 15.5], ['z', -14, -10.5, 10.5], ['z', 14, -10.5, 15.5], ['z', 23, -14, 15.5], ['z', -6, 10.5, 15.5], ['z', 6, 10.5, 15.5]] as const
/** Everything there is to go through, whether or not it was meant to be */
export const GAPS: readonly Doorway[] = [...DOORWAYS, ...HATCHES]
export const PANELS: readonly Panel[] = [...LINES, ...WING_LINES].flatMap(([on, line, from, to]) => {
  const out: Panel[] = [], holes = GAPS.filter(d => d.on === on && d.line === line && d.at > from && d.at < to).sort((a, b) => a.at - b.at), put = (a: number, b: number, low: number, high: number) => { if (b - a > 0.01 && high - low > 0.01) out.push({ on, line, from: a, to: b, low, high }) }
  let at: number = from
  for (const d of holes) { put(at, d.at - d.half, 0, ARCADE.high); put(d.at - d.half, d.at + d.half, 0, d.low); put(d.at - d.half, d.at + d.half, d.high, ARCADE.high); at = d.at + d.half }
  put(at, to, 0, ARCADE.high)
  return out
})

// ---- The machines --------------------------------------------------------------------------------
/** Turned so it is facing +z when `yaw` is 0. `game` is what is painted on it; `screen` is what it is showing. */
export interface Cabinet { x: number; z: number; yaw: number; game: number; screen: number; /** On its back or its face */ down?: 1 | -1; /** Marquee and all: nothing left in it */ dead?: boolean; tall?: number; /** What it is standing on, if that is not the floor */ y?: number }
export const CABINET = { wide: 0.72, deep: 0.86, tall: 1.92 } as const
const r = dice(1987)
export const CABINETS: Cabinet[] = []
const cabinet = (x: number, z: number, yaw: number, more: Partial<Cabinet> = {}) => {
  // Whatever it was showing when they locked the door. A third of them have packed up since.
  const game = Math.floor(r() * 8), k = r(), screen = k < 0.52 ? game : k < 0.62 ? 8 : k < 0.7 ? 9 : k < 0.77 ? 10 : k < 0.81 ? 11 : k < 0.86 ? 12 : 13 + Math.floor(r() * 3)
  CABINETS.push({ x, z, yaw: yaw + (r() - 0.5) * 0.09, game, screen, dead: screen > 12, ...more })
}
/** Four rows of two, back to back, with just enough room to walk between them if nobody else is */
export const ISLANDS = [-6.15, -2.05, 2.05, 6.15] as const
for (const [row, z] of ISLANDS.entries()) for (const [side, from, to] of [[-1, -11.4, -3.5], [1, 3.5, 11.4]] as const) for (const face of [1, -1]) for (let i = 0; i < 10; i++) {
  const x = from + (to - from) * (i + 0.5) / 10
  // Gaps, so nobody can ever be cornered for long: one somewhere in each run, right through both sides of it
  if (i === [3, 6, 5, 2][row] + (side > 0 ? 1 : 0)) continue
  if (row === 2 && side < 0 && i === 8 && face > 0) { cabinet(x, z + 1.05, 0.5, { down: -1, screen: 15, dead: true }); continue }
  if (row === 1 && side > 0 && i === 1 && face < 0) { cabinet(x - 0.3, z - 1.0, Math.PI + 0.35, { down: 1, screen: 13, dead: true }); continue }
  cabinet(x, z + face * 0.45, face > 0 ? 0 : Math.PI)
}
// Round the walls of the big room
for (let i = 0; i < 6; i++) if (i !== 2) cabinet(-4.9 + i * 0.86, -9.86, 0)
for (let i = 0; i < 7; i++) if (i !== 4) cabinet(0.6 + i * 0.86, -9.86, 0)
for (let i = 0; i < 5; i++) cabinet(-13.36, -3.6 + i * 0.86, Math.PI / 2)
for (let i = 0; i < 4; i++) cabinet(13.36, -2.6 + i * 0.86, -Math.PI / 2)
for (let i = 0; i < 4; i++) cabinet(3.4 + i * 0.86, 9.86, Math.PI)
/**
 * The dark corner. Two machines are pushed across it, with their backs to whoever is behind them, and there is just enough
 * room to get round the end if anybody thinks of looking.
 */
export const NOOK = { x: -12.95, z: -9.72, /** Which way he is facing: out, and a little towards the gap */ yaw: 0.62 } as const
cabinet(-11.7, -8.95, 0.42, { game: 2, screen: 13, dead: true }); cabinet(-12.55, -8.02, 0.62, { game: 7, screen: 14, dead: true })
// Ones that never made it out of the workshop, and one nobody could be bothered to carry any further than the passage
cabinet(22.3, 1.2, -Math.PI / 2, { screen: 12 }); cabinet(22.3, 2.2, -Math.PI / 2, { screen: 15, dead: true }); cabinet(20.6, 0.5, 1.4, { down: 1, dead: true, screen: 14 }); cabinet(-13.1, -13.2, 0.15, { screen: 11 }); cabinet(5.6, -13.3, -0.1, { dead: true, screen: 13 }); cabinet(15.2, 14.7, Math.PI + 0.1, { dead: true, screen: 15 }); cabinet(16.1, 14.8, Math.PI - 0.06, { dead: true, screen: 13 })
CABINETS.push(...WING_CABINETS)

/** Claw machines, in a ring round the one that is not there any more */
export interface Claw { x: number; z: number; yaw: number; /** Its glass, and what is in it, and what has hold of what */ full: number }
export const CLAW = { half: 0.5, sill: 0.82, glass: 1.86, tall: 2.24 } as const
export const CLAWS: readonly Claw[] = [{ x: -1.25, z: -4.1, yaw: 0, full: 1 }, { x: 1.25, z: -4.1, yaw: 0, full: 0.4 }, { x: -1.25, z: 4.1, yaw: Math.PI, full: 0.7 }, { x: 1.25, z: 4.1, yaw: Math.PI, full: 1 }]
/** Where he was bolted down. He took the machine with him: he is wearing it. */
export const PLINTH = { x: 0, z: 0, half: 0.72, top: 0.16 } as const
/** Sit-down racers, tables with a sheet of glass on them, and the rest of what takes up room */
export const RACERS = [{ x: 7.75, z: 9.35, yaw: Math.PI }, { x: 12.75, z: 9.35, yaw: Math.PI }] as const
export const PINBALLS = [{ x: -12.7, z: 1.9, yaw: Math.PI / 2 }, { x: -12.7, z: 2.8, yaw: Math.PI / 2 }, { x: -6.6, z: 9.55, yaw: Math.PI }, { x: -5.6, z: 9.55, yaw: Math.PI }, { x: -4.6, z: 9.55, yaw: Math.PI }] as const
export const HOCKEY = { x: 0, z: 8.1, hx: 1.25, hz: 0.68, top: 0.84 } as const
/** The deep end, and what there is to climb on over it */
export const PIT = { x0: -23.6, x1: -16.4, z0: 2.4, z1: 9.9, wall: 0.72, balls: 0.34 } as const
export const FRAME_DECKS = [{ x0: -23.6, x1: -20.6, z0: 6.6, z1: 9.9, y: 1.5 }, { x0: -23.6, x1: -21.4, z0: 3.2, z1: 6.6, y: 2.1 }] as const
export const LANES = { from: -22.6, wide: 1.05, count: 7, z0: 11.9, z1: 15.2 } as const
export const TABLES = [{ x: -20.6, z: -7.6 }, { x: -20.6, z: -3.6 }, { x: -17, z: -8.3 }, { x: -17, z: -2.9 }] as const
export const SHELVES = [{ x: 22.6, z: -7.6, hx: 0.28, hz: 2.2 }, { x: 17.8, z: -2.44, hx: 2, hz: 0.26 }] as const

// ---- What stops anybody --------------------------------------------------------------------------
const solids: Solid[] = [], stop = (x: number, z: number, hx: number, hz: number, bottom: number, top: number, yaw?: number, more: Partial<Solid> = {}) => { solids.push({ x, z, hx, hz, bottom, top, ...(yaw && { yaw }), ...more }) }
for (const p of PANELS) { const mid = (p.from + p.to) / 2, half = (p.to - p.from) / 2 + (p.low || p.high < ARCADE.high ? 0 : 0); if (p.on === 'x') stop(mid, p.line, half, WALL / 2, p.low, p.high); else stop(p.line, mid, WALL / 2, half, p.low, p.high) }
for (const c of CABINETS) { const y = c.y ?? 0; if (c.down) stop(c.x, c.z, CABINET.wide / 2, CABINET.tall / 2, y, y + CABINET.deep * 0.9, c.yaw); else stop(c.x, c.z, CABINET.wide / 2, CABINET.deep / 2, y, y + CABINET.tall, c.yaw) }
for (const c of CLAWS) stop(c.x, c.z, CLAW.half, CLAW.half, 0, CLAW.tall, c.yaw)
stop(PLINTH.x, PLINTH.z, PLINTH.half, PLINTH.half, 0, PLINTH.top)
for (const c of RACERS) { stop(c.x, c.z + 0.5, 0.62, 0.5, 0, 1.75); stop(c.x, c.z - 0.75, 0.5, 0.62, 0, 0.5); stop(c.x, c.z - 1.2, 0.36, 0.12, 0.5, 1.15) }
for (const c of PINBALLS) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); stop(c.x, c.z, 0.32, 0.66, 0.5, 0.98, c.yaw); stop(c.x - s * 0.56, c.z - k * 0.56, 0.34, 0.14, 0.98, 1.72, c.yaw) }
stop(HOCKEY.x, HOCKEY.z, HOCKEY.hx, HOCKEY.hz, 0, HOCKEY.top)
{
  // The pit: a wall to get over, and a floor of balls to stand on
  const { x0, x1, z0, z1, wall, balls } = PIT, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
  stop(mx, z0, (x1 - x0) / 2, 0.12, 0, wall); stop(x1, mz, 0.12, (z1 - z0) / 2, 0, wall); stop(mx, z1 + 0.1, (x1 - x0) / 2, 0.12, 0, wall); stop(mx, mz, (x1 - x0) / 2, (z1 - z0) / 2, 0, balls)
  for (const d of FRAME_DECKS) { stop((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2, (d.x1 - d.x0) / 2, (d.z1 - d.z0) / 2, d.y - 0.12, d.y); for (const x of [d.x0 + 0.08, d.x1 - 0.08]) for (const z of [d.z0 + 0.08, d.z1 - 0.08]) stop(x, z, 0.07, 0.07, 0, d.y - 0.12, undefined, { round: true }) }
}
for (let i = 0; i < LANES.count; i++) { const x = LANES.from + i * LANES.wide; stop(x, 13.075, 0.42, 1.175, 0, 0.62); stop(x, 14.75, 0.46, 0.45, 0, 1.9) }
for (const t of TABLES) stop(t.x, t.z, 0.5, 0.9, 0.62, 0.74)
stop(14, -5.2, 0.42, 1.7, 1.0, 1.08); for (const s of SHELVES) stop(s.x, s.z, s.hx, s.hz, 0, 2.2)
/** Everything else that is only a box, with what it is made of: [x, z, half across, half deep, bottom, top, colour, turned] */
export const LUMPS: readonly (readonly [x: number, z: number, hx: number, hz: number, bottom: number, top: number, tint: string, yaw?: number])[] = [
  // The front desk, a bench, and what has been piled up against the doors
  [3.9, 13.1, 0.4, 1.3, 0, 1.05, '#6a4a7a'], [-3.6, 14.95, 1.3, 0.32, 0, 0.46, '#7a2a34'], [-0.7, 15.0, 0.5, 0.3, 0, 0.8, '#6b5a48', 0.1], [0.5, 14.9, 0.45, 0.35, 0, 0.62, '#5a4c3e', -0.15],
  // Benches in the workshop, a cage of spares, and a locker
  [18.4, 9.75, 2.4, 0.42, 0, 0.9, '#5a5248'], [22.45, 6.9, 0.36, 1.6, 0, 0.9, '#5a5248'], [14.6, 8.4, 0.3, 0.9, 0, 1.95, '#4a5a52'],
  // Boxes in the stores
  [22.2, 11.4, 0.6, 0.55, 0, 1.1, '#7a6248', 0.1], [22.1, 12.8, 0.55, 0.6, 0, 0.7, '#6e5842', -0.08], [22.2, 12.7, 0.42, 0.42, 0.7, 1.35, '#7f684e', 0.3], [18.2, 14.85, 0.9, 0.42, 0, 1.75, '#5b544c'], [16.4, 11.2, 0.5, 0.4, 0, 0.8, '#745e46', 0.2],
  // Along the passage
  [-22.8, -13.2, 0.6, 0.5, 0, 1.15, '#66584a', 0.08], [-3.2, -13.35, 0.8, 0.36, 0, 0.95, '#4c5650'], [14.4, -13.3, 0.55, 0.4, 0, 1.3, '#6c5b49', -0.12], [22.2, -11.4, 0.45, 0.6, 0, 0.9, '#5b5148'],
  // Two cubicles, and what is in them
  [12.9, 15.0, 0.22, 0.3, 0, 0.44, '#b8c2ba'], [11.5, 15.0, 0.22, 0.3, 0, 0.44, '#b8c2ba'], [12.2, 14.5, 0.03, 0.95, 0.15, 1.95, '#6a7f8a'], [10.8, 14.5, 0.03, 0.95, 0.15, 1.95, '#6a7f8a'], [8.2, 15.15, 1.1, 0.26, 0.74, 0.88, '#a8b2aa'],
  // Cola, more cola, and a machine for getting change to put in the others
  [-7.9, 9.98, 0.42, 0.36, 0, 1.85, '#a8241c'], [12.6, -9.98, 0.42, 0.36, 0, 1.85, '#a8241c'], [-2.3, -9.98, 0.36, 0.3, 0, 1.5, '#c8a830'], [-4.9, 11.0, 0.36, 0.3, 0, 1.5, '#c8a830'],
  // The birthday
  [-23.3, -5.3, 0.4, 1.4, 0, 0.8, '#7a5a86'], [-15, -0.6, 0.5, 0.32, 0, 0.7, '#6a5a70'],
]
for (const [x, z, hx, hz, bottom, top, , yaw] of LUMPS) stop(x, z, hx, hz, bottom, top, yaw)
/** Trunking, slung under the roof of the big room, for anybody who would rather not be on the floor. One of them stops short: the rest of it is on somebody else's roof. */
export const DUCTS = [{ x0: -13.6, x1: 13.6, z: -5.3, y: 6, half: 0.3 }, { x0: -13.6, x1: 7.4, z: 4.5, y: 5.8, half: 0.26 }] as const
for (const d of DUCTS) stop((d.x0 + d.x1) / 2, d.z, (d.x1 - d.x0) / 2, d.half, d.y, d.y + 0.42)
solids.push(...LOFT_SOLIDS, ...WING_SOLIDS)

// ---- Light ---------------------------------------------------------------------------------------
const lampList: Lamp[] = []
const lamp = (x: number, z: number, y: number, colour: string, power: number, kind: Lamp['kind'] = 'tube', flicker = 0, yaw = 0) => { lampList.push({ x, y, z, colour, power, kind, flicker, yaw }) }
// Coloured tubes over the gallery and one under it. There were twelve. The rest of the light is the machines, and what hangs down between them on whatever flex he had.
lamp(-13.7, -5.4, 5.3, '#ff4fa8', 9); lamp(-13.7, 3.4, 5.5, '#3fd8e0', 9, 'tube', 0.55); lamp(13.7, -6.4, 5.4, '#ff4fa8', 9); lamp(13.7, 2.8, 5.3, '#3fd8e0', 9); lamp(3.4, -10.2, 5, '#8a5cff', 10, 'tube', 0, Math.PI / 2); lamp(-1.4, -10.2, 3.3, '#8a5cff', 4, 'tube', 0, Math.PI / 2); lamp(4.6, 10.2, 5.2, '#ff9a4a', 11, 'tube', 0, Math.PI / 2)
lamp(0.3, 0.2, 4.7, '#ff5a38', 7, 'bare', 0.6); lamp(-7.6, 0.1, 4.3, '#8a5cff', 6.4); lamp(7.8, -0.4, 4.5, '#8a5cff', 6.8, 'tube', 0.45); lamp(-8.6, -8.1, 4.2, '#ff9a5a', 3.6, 'bare'); lamp(7.2, 5.2, 3.9, '#ff7ab8', 3.6, 'bare'); lamp(-9.4, 8.2, 4, '#ffb070', 4, 'bare'); lamp(13.2, 7.4, 3.2, '#3fd8e0', 3)
lamp(-19, -5.2, 3.8, '#ffc890', 8, 'bare'); lamp(-19.6, 5.6, 4.7, '#a8d8ff', 9, 'tube', 0.4); lamp(-16.4, 1.2, 4, '#ffb070', 4.6, 'bare'); lamp(-20, 12.4, 3.6, '#ffd49a', 5.6); lamp(-11, 12.6, 3.6, '#ffd49a', 5, 'tube', 0.5); lamp(1.7, 13.4, 3.7, '#ff7ac0', 7); lamp(9.4, 12.6, 2.65, '#c8e8d0', 4.4, 'tube', 0.6); lamp(12.8, 12, 2.65, '#c8e8d0', 1.8); lamp(18.6, 13, 2.65, '#ffb870', 2.6, 'bare')
lamp(18.4, 5, 4.3, '#ff6a40', 6.4, 'bare', 0.5); lamp(18.4, 9.4, 3, '#ffd8a0', 4.2, 'bare'); lamp(16.8, 1.4, 4.9, '#c8d8d0', 4.4); lamp(18.6, -6, 3.8, '#ff9ad0', 8); lamp(-18, -12.3, 3.2, '#d8e0c8', 4); lamp(-6, -12.3, 3.2, '#d8e0c8', 4, 'tube', 0.5); lamp(9, -12.3, 3.2, '#d8e0c8', 4); lamp(20, -12.3, 3, '#ff5a38', 2.4, 'bare')
export const EXITS = [{ x: 0, z: 15.3, y: 2.72, yaw: Math.PI }, { x: -13.8, z: -5.6, y: 2.75, yaw: Math.PI / 2 }, { x: 13.8, z: 3.6, y: 2.65, yaw: -Math.PI / 2 }, { x: 20.4, z: -13.8, y: 2.4, yaw: 0 }, ...WING_EXITS] as const
for (const e of EXITS) lamp(e.x + Math.sin(e.yaw) * 0.2, e.z + Math.cos(e.yaw) * 0.2, e.y, '#e8301e', 1, 'exit', 0, e.yaw)
lampList.push(...LOFT_LAMPS, ...WING_LAMPS)

// ---- Who starts where ----------------------------------------------------------------------------
/** Where the Monster wakes up: on the floor of the workshop, or in the stores behind it. */
const deep: Spot[] = [{ x: 18.4, y: 0, z: 6.4, yaw: Math.PI / 2 }, { x: 18.8, y: 0, z: 3.2, yaw: Math.PI / 2 }, { x: 19.6, y: 0, z: 13, yaw: Math.PI / 2 }]
/** Everybody else, as far off as there is any more arcade, and then all over the rest of it */
const far: Spot[] = ([[-22.6, -9.4, 0], [-22.4, -1.4, 0], [-18.8, -5.6, -1.6], [-15.2, -9.4, 0.8], [-15.3, 1.2, 2.4], [-19, 1.2, 1.6], [-22.8, 1.2, 3.1], [-23, 11.1, -1.6], [-18, 11.2, -1.6], [-13, 12.6, -1.6], [-8, 13, -1.6], [-2, 12.4, 0], [-18, -12.2, -1.6], [-10.4, -12.2, -1.6], [0.6, -12.2, -1.6], [-12.6, 8.6, 2.4], [-10, -4.1, -1.6], [-10, 0, -1.6], [-10, 4.1, -1.6], [-9.6, -8.4, -1.6], [-4.8, 0, -1.6], [-3.2, 7.6, 0]] as const).map(([x, z, yaw]) => ({ x, y: 0, z, yaw }))
far.push(...WING_SPAWNS)
export const ARCADE_DEEP = deep.length

// ---- Moved to where it really is -----------------------------------------------------------------
const move = <T extends { x: number; z: number }>(list: readonly T[]) => list.map(o => ({ ...o, x: o.x + ARCADE.x, z: o.z + ARCADE.z }))
export const ARCADE_LAMPS: Lamp[] = move(lampList), ARCADE_SPAWNS: Spot[] = move([...deep, ...far]), arcadeSolids: Solid[] = move(solids)
/** Where the light is measured, for everybody and everything that moves about */
export const ARCADE_PROBES: { x: number; y: number; z: number }[] = move(ROOMS.flatMap((room) => { const { x0, x1, z0, z1, h } = room, apart = WING_ROOMS.includes(room) ? 2.3 : 1.7, out: { x: number; y: number; z: number }[] = [], nx = Math.max(2, Math.round((x1 - x0) / apart)), nz = Math.max(2, Math.round((z1 - z0) / apart)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) for (const y of h > 5.9 ? [1, 3.4, h - 1.9] : h > 4 ? [1, 3.2] : [1.1]) out.push({ x: x0 + (x1 - x0) * (i + 0.5) / nx, y, z: z0 + (z1 - z0) * (k + 0.5) / nz }); return out }))

const near = solidGrid(arcadeSolids, ARCADE.x, ARCADE.z)
export const roomAt = (x: number, z: number, slack = 0): Room | undefined => ROOMS.find(r => x - ARCADE.x > r.x0 - slack && x - ARCADE.x < r.x1 + slack && z - ARCADE.z > r.z0 - slack && z - ARCADE.z < r.z1 + slack)
const ceiling = (x: number, z: number) => roomAt(x, z)?.h ?? 2.7
export function arcadeContact(point: Vector3): Vector3 | null {
  if (point.y < 0.12) return new Vector3(0, 1, 0)
  if (point.y > ceiling(point.x, point.z) - 0.12) return new Vector3(0, -1, 0)
  return solidContact(point, near(point))
}
export const arcadeFloor = (position: Vector3) => Math.max(0, solidFloor(position, position.y, near(position)))
export function collideArcade(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  position.x = Math.min(ARCADE.x + ARCADE.east - radius, Math.max(ARCADE.x + ARCADE.west + radius, position.x)); position.z = Math.min(ARCADE.z + ARCADE.south - radius, Math.max(ARCADE.z + ARCADE.north + radius, position.z))
  // Never up through the low ceiling of the next room along
  const top = Math.min(ceiling(position.x, position.z), ceiling(previous.x, previous.z)) - height
  if (position.y > top) { position.y = Math.max(0, top); velocity.y = Math.min(0, velocity.y) }
  return Math.max(0, collideSolids(position, previous, velocity, near(previous), height, radius).floor)
}

// ---- What can be seen from where -----------------------------------------------------------------
/** The rooms on either side of each way through, and where its two edges are */
const THROUGH = GAPS.map(d => ({ d, sides: [-0.3, 0.3].map(off => ROOMS.findIndex(r => { const x = d.on === 'x' ? d.at : d.line + off, z = d.on === 'x' ? d.line + off : d.at; return x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 })) }))
const WAYS = ROOMS.map((_, i) => THROUGH.filter(w => w.sides.includes(i)).map(({ d, sides }) => ({ on: d.on, line: d.line, from: d.at - d.half - 0.14, to: d.at + d.half + 0.14, /** Which way through is out of this room */ way: sides[1] === i ? -1 : 1, next: sides[1] === i ? sides[0] : sides[1] })))
/**
 * Marks every room any part of which could be seen from here, looking any way at all: this one, whatever is through its doors,
 * and whatever is through theirs that lines up. Walls go up to the ceiling everywhere, so this is only ever a matter of looking
 * down on it from above. Nobody has to be told what they cannot see, and the headset does not have to draw it.
 */
export function roomsSeen(x: number, z: number, seen: Uint8Array): Uint8Array {
  x -= ARCADE.x; z -= ARCADE.z
  const here = ROOMS.findIndex(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1); if (here < 0) return seen.fill(1)
  seen.fill(0)
  // Between two lines out from the eye, a to its left and b to its right. None to start with: it can turn round.
  const look = (room: number, ax: number, az: number, bx: number, bz: number, all: boolean, deep: number, came: number) => {
    seen[room] = 1; if (deep > 14) return
    for (const w of WAYS[room]) {
      const away = (w.line - (w.on === 'x' ? z : x)) * w.way; if (away < -0.2 || all && w.next === came) continue
      // Standing in it: everything the far side of it is in plain view
      const along = w.on === 'x' ? x : z; if (all && away < 0.4 && along > w.from - 0.3 && along < w.to + 0.3) { look(w.next, 0, 0, 0, 0, true, deep + 1, room); continue }
      const flat = Math.max(away, 0.02) * w.way
      let px = w.on === 'x' ? w.from - x : flat, pz = w.on === 'x' ? flat : w.from - z, qx = w.on === 'x' ? w.to - x : flat, qz = w.on === 'x' ? flat : w.to - z
      if (px * qz - pz * qx < 0) { [px, qx] = [qx, px]; [pz, qz] = [qz, pz] }
      if (!all) {
        if (px * bz - pz * bx <= 0 || ax * qz - az * qx <= 0) continue
        if (ax * pz - az * px < 0) { px = ax; pz = az } if (qx * bz - qz * bx < 0) { qx = bx; qz = bz }
      }
      look(w.next, px, pz, qx, qz, false, deep + 1, room)
    }
  }
  look(here, 0, 0, 0, 0, true, 0, -1)
  return seen
}
const drop = new Vector3()
/** What something falling here lands on */
export function arcadeDeck(x: number, y: number, z: number) { drop.set(x, y, z); return Math.max(0, solidFloor(drop, y - 0.27, near(drop), 0.01)) }
