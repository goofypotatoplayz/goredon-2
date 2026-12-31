import { NavGrid } from './navGrid'
import type { ThingNews, ThingKind } from './playNews'
import type { Solid } from './solids'

/**
 * MR. PEANUT'S, over the engine room. Not on the drawing either: up the stairs at the back of the lobby, where the smell comes from.
 * An office with two doors and a window, a hall round three sides of it, somewhere to eat, somewhere to cook, and a pantry.
 *
 * Only the building is in here. lib/galleySecurityOffice.ts has the electrics, and lib/nutCrewAI.ts has the staff.
 */
export interface Spot { x: number; z: number }
/** How far up its floor is, and its ceiling over that */
export const UP = 5.4, TALL = 3.2
export type RoomId = 'office' | 'left-hall' | 'front-hall' | 'right-hall' | 'dining' | 'kitchen' | 'pantry'
export interface Room { id: RoomId; x0: number; x1: number; z0: number; z1: number }
const room = (id: RoomId, x0: number, x1: number, z0: number, z1: number): Room => ({ id, x0, x1, z0, z1 })
export const ROOMS: readonly Room[] = [
  room('office', -4.9, 0, 18.6, 23.4), room('left-hall', -4.9, 2.9, 15.8, 18.6), room('front-hall', 0, 2.9, 18.6, 23.4), room('right-hall', -4.9, 2.9, 23.4, 26.2),
  room('dining', 2.9, 15.1, 13.2, 24.2), room('kitchen', 2.9, 15.1, 24.2, 30.8), room('pantry', -2.2, 2.9, 26.2, 30.8),
]
/** Eighteen steps up from the lobby, and somewhere to get your breath back */
export const STAIRS = { x0: 15.1, x1: 18, z0: 13.2, top: 21.7, z1: 24.6, steps: 18 } as const
const within = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1
/** What is left of the stairs once the lobby has had its share: the lobby knocks a hole in its own wall for it */
export const STAIRWELL = { points: [{ x: STAIRS.x0, z: STAIRS.z0 - 0.05 }, { x: STAIRS.x1, z: STAIRS.z0 - 0.05 }, { x: STAIRS.x1, z: STAIRS.z1 }, { x: STAIRS.x0, z: STAIRS.z1 }], height: UP + TALL }
export const roomUp = (x: number, z: number) => ROOMS.find(r => within(r, x, z))
export const onStairs = (x: number, z: number) => within({ ...STAIRS, z0: STAIRS.z0 - 0.05 }, x, z)
/** The ceiling over a spot, for somebody whose feet or hands are at `y`: 0 if this place has nothing to do with them */
export const houseCeiling = (x: number, z: number, y: number) => onStairs(x, z) || y > UP - 0.7 && (roomUp(x, z) || x > -4.9 && x < 15.1 && z > 13.2 && z < 26.2) ? UP + TALL : 0
/** Somebody up there, rather than on their way */
export const isUpstairs = (x: number, y: number, z: number) => y > UP - 0.7 && x > -5 && x < STAIRS.x1 && z > 13 && z < 31

// ---- What there is to walk into ----------------------------------------------------------------
export const THICK = 0.16
/** A way through a wall: from here to there along it, and how far up it starts and stops, off this floor */
interface Gap { from: number; to: number; low?: number; high: number }
export interface Slab { on: 'x' | 'z'; line: number; from: number; to: number; low: number; high: number }
const DOOR = { from: -3.9, to: -2.5, high: 2.2 }
/** Left is on your left if you are looking out of the window, which you will be */
export const DOORS = [{ side: 'left', x: -3.2, z: 18.6, wide: DOOR.to - DOOR.from, high: DOOR.high, out: { x: -3.4, z: 17.7 }, in: { x: -3.4, z: 19.7 } }, { side: 'right', x: -3.2, z: 23.4, wide: DOOR.to - DOOR.from, high: DOOR.high, out: { x: -3.4, z: 24.3 }, in: { x: -3.4, z: 22.2 } }] as const
export const WINDOW = { x: 0, from: 20.9, to: 22.7, low: 0.72, high: 1.8 } as const
export const HATCH = { z: 24.2, from: 5.2, to: 9.2, low: 0.92, high: 2 } as const
function wall(on: 'x' | 'z', line: number, from: number, to: number, gaps: Gap[] = [], low = UP, high = UP + TALL): Slab[] {
  const out: Slab[] = []; let at = from
  for (const g of [...gaps].sort((a, b) => a.from - b.from)) {
    out.push({ on, line, from: at, to: g.from, low, high })
    if (g.low) out.push({ on, line, from: g.from, to: g.to, low, high: UP + g.low })
    out.push({ on, line, from: g.from, to: g.to, low: UP + g.high, high }); at = g.to
  }
  out.push({ on, line, from: at, to, low, high }); return out.filter(s => s.to - s.from > 0.01 && s.high - s.low > 0.01)
}
/** `on: 'x'` runs along x at that z */
export const SLABS: readonly Slab[] = [
  ...wall('z', -4.9, 15.8, 26.2), ...wall('z', WINDOW.x, 18.6, 23.4, [WINDOW]), ...wall('z', -2.2, 26.2, 30.8),
  ...wall('z', 2.9, 13.2, 30.8, [{ from: 16.3, to: 18.1, high: 2.4 }, { from: 20.1, to: 21.9, high: 2.4 }, { from: 24.5, to: 25.9, high: 2.3 }, { from: 27.9, to: 29.1, high: 2.2 }]),
  ...wall('z', 15.1, 13.2, 30.8, [{ from: 21.9, to: 24, high: 2.4 }]), ...wall('z', 15.1, 13.21, 24.6, [], 0, UP), ...wall('z', STAIRS.x1, 13.21, 24.6, [], 0),
  ...wall('x', 13.2, 2.9, 15.1), ...wall('x', 13.2, 15.1, 18, [], 4.2), ...wall('x', 15.8, -4.9, 2.9), ...wall('x', 18.6, -4.9, 0, [DOOR]), ...wall('x', 23.4, -4.9, 0, [DOOR]), ...wall('x', 26.2, -4.9, 2.9),
  ...wall('x', HATCH.z, 2.9, 15.1, [HATCH, { from: 11.6, to: 13.4, high: 2.3 }]), ...wall('x', 30.8, -2.2, 15.1), ...wall('x', 24.6, 15.1, 18, [], 0),
]
const slabSolid = (s: Slab): Solid => ({ ...(s.on === 'x' ? { x: (s.from + s.to) / 2, z: s.line, hx: (s.to - s.from) / 2 + (s.low === 0 ? 0 : 0.001), hz: THICK / 2 } : { x: s.line, z: (s.from + s.to) / 2, hx: THICK / 2, hz: (s.to - s.from) / 2 }), bottom: s.low, top: s.high })

/** Low enough to step up on to */
export const STAGE = { x: 9, z: 14.7, hx: 4, hz: 1.42, tall: 0.28 } as const
/** Size is all the way across, and `h` is how tall, from `up` off the floor. Drawn by components/NutHouse.tsx with the same numbers. */
export interface Fitting { kind: 'table' | 'stool' | 'fryer' | 'prep' | 'fridge' | 'rack' | 'desk' | 'console' | 'till' | 'bin' | 'box'; x: number; z: number; w: number; d: number; h: number; up?: number; round?: boolean }
const fit = (kind: Fitting['kind'], x: number, z: number, w: number, d: number, h: number, more: Partial<Fitting> = {}): Fitting => ({ kind, x, z, w, d, h, ...more })
const TABLES = [5.6, 8.4, 11.2].flatMap(x => [19.7, 22.1].map(z => ({ x, z })))
export const FITTINGS: readonly Fitting[] = [
  ...TABLES.map(t => fit('table', t.x, t.z, 0.95, 0.95, 0.62, { round: true })), ...TABLES.flatMap(t => [-1, 1].map(s => fit('stool', t.x + s * 0.74, t.z, 0.36, 0.36, 0.36, { round: true }))),
  fit('bin', 14.55, 20.9, 0.6, 0.6, 0.95), fit('till', 4.1, 24.0, 0.9, 0.5, 1),
  ...[5.2, 6.5, 7.8, 9.1].map(x => fit('fryer', x, 30.28, 1.1, 0.8, 0.86)), fit('prep', 7.4, 27.4, 4, 0.9, 0.82), fit('fridge', 14.45, 29.9, 1.1, 1.2, 1.95), fit('fridge', 14.45, 28.5, 1.1, 1.2, 1.95), fit('box', 11.4, 30.2, 0.7, 0.7, 0.6),
  fit('rack', -0.35, 27.65, 0.5, 2.7, 1.9), fit('rack', 1.9, 30.45, 1.8, 0.5, 1.9), fit('box', 0.4, 30.3, 0.6, 0.6, 0.55), fit('box', 2.3, 26.75, 0.7, 0.7, 0.6),
  fit('console', -0.34, 19.75, 0.5, 1.7, 0.6), fit('desk', -4.45, 21.3, 0.7, 1.5, 0.62),
]
const fitted = (f: Fitting): Solid => ({ x: f.x, z: f.z, hx: f.w / 2, hz: f.round ? f.w / 2 : f.d / 2, bottom: UP + (f.up ?? 0), top: UP + (f.up ?? 0) + f.h, round: f.round })

/** Shut unless `gone`, and whoever is running the office says which */
export const doorSolids: readonly [Solid, Solid] = [0, 1].map(i => ({ x: DOORS[i].x, z: DOORS[i].z, hx: DOORS[i].wide / 2 + 0.02, hz: 0.07, bottom: UP, top: UP + DOORS[i].high, gone: true })) as unknown as [Solid, Solid]
/** Stops anybody. Does not stop a torch, or a bullet, which is how it got like that. */
export const glass: Solid = { x: WINDOW.x, z: (WINDOW.from + WINDOW.to) / 2, hx: 0.02, hz: (WINDOW.to - WINDOW.from) / 2, bottom: UP + WINDOW.low, top: UP + WINDOW.high }
const RUN = (STAIRS.top - STAIRS.z0) / STAIRS.steps, RISE = UP / STAIRS.steps
/** Where each step is: its front edge, how deep, and how far up */
export const STEPS = Array.from({ length: STAIRS.steps }, (_, i) => ({ z: STAIRS.z0 + i * RUN, deep: RUN, top: (i + 1) * RISE }))
export const houseSolids: readonly Solid[] = [
  ...SLABS.map(slabSolid), ...FITTINGS.map(fitted), ...doorSolids,
  // The floor, which is somebody else's ceiling, and it stops short of being both
  { x: 5.1, z: 22, hx: 10, hz: 8.88, bottom: UP - 0.4, top: UP },
  { x: STAGE.x, z: STAGE.z, hx: STAGE.hx, hz: STAGE.hz, bottom: UP, top: UP + STAGE.tall },
  ...STEPS.map((s, i) => ({ x: (STAIRS.x0 + STAIRS.x1) / 2, z: (s.z + (i === STEPS.length - 1 ? STAIRS.z1 : s.z + s.deep)) / 2, hx: (STAIRS.x1 - STAIRS.x0) / 2, hz: ((i === STEPS.length - 1 ? STAIRS.z1 : s.z + s.deep) - s.z) / 2, bottom: 0, top: s.top })),
]
/** What can be seen past, or not. Furniture is low, and none of it saves anybody. */
export const screensUp: readonly Solid[] = houseSolids.filter(s => s.top > UP + 1.2)

// ---- What the lights and the cameras know --------------------------------------------------------
export const CAMS = [
  { name: 'STAGE', room: 'dining', at: [9, UP + 2.85, 20], look: [9, UP + 0.9, 14.6], lure: { x: 9, z: 17.2 } }, { name: 'DINING', room: 'dining', at: [14.8, UP + 2.9, 16.8], look: [6.5, UP + 0.4, 21.5], lure: { x: 7, z: 18.2 } },
  { name: 'KITCHEN', room: 'kitchen', at: [14.7, UP + 2.9, 24.7], look: [6.4, UP + 0.3, 29], lure: { x: 11, z: 28.7 } }, { name: 'HALLWAY', room: 'left-hall', at: [2.55, UP + 2.8, 16.05], look: [-3.6, UP + 0.6, 18], lure: { x: -0.4, z: 17.2 } },
] as const satisfies readonly { name: string; room: RoomId; at: readonly [number, number, number]; look: readonly [number, number, number]; lure: Spot }[]
/** `on` is what has to be working for it to be: the building, the office, one of the two hall lights, or the emergency one on the stairs, which is on its own battery */
export interface HouseLamp { x: number; y: number; z: number; colour: string; power: number; reach: number; on: 'house' | 'office' | 'left' | 'right' | 'stairs' }
export const HOUSE_LAMPS: readonly HouseLamp[] = [
  { x: 16.55, y: UP + 1.9, z: 18.4, colour: '#ff8a5c', power: 7, reach: 9, on: 'stairs' }, { x: 13.6, y: UP + 2.9, z: 21.8, colour: '#ffb468', power: 8, reach: 8, on: 'house' },
  { x: 9, y: UP + 2.9, z: 15.4, colour: '#ff6a4a', power: 10, reach: 8, on: 'house' }, { x: 6.8, y: UP + 2.7, z: 20.9, colour: '#ffc070', power: 8, reach: 8, on: 'house' },
  { x: 11, y: UP + 2.9, z: 27.4, colour: '#cfe0c4', power: 8, reach: 8, on: 'house' }, { x: 5.6, y: UP + 2.9, z: 28.4, colour: '#cfe0c4', power: 7, reach: 7, on: 'house' },
  { x: -2.4, y: UP + 2.8, z: 21, colour: '#ffd59a', power: 7, reach: 6, on: 'office' }, { x: -2.6, y: UP + 2.8, z: 17.2, colour: '#e8f0d8', power: 11, reach: 7, on: 'left' }, { x: -2.6, y: UP + 2.8, z: 24.8, colour: '#e8f0d8', power: 11, reach: 7, on: 'right' },
  { x: 0.9, y: UP + 1.7, z: 29.2, colour: '#ff9a50', power: 2.2, reach: 4, on: 'stairs' },
]

// ---- Where everybody goes ------------------------------------------------------------------------
export const POSTS = {
  peanut: { x: 9, z: 14.6, yaw: 0 }, wally: { x: 6.2, z: 14.5, yaw: 0.25 }, sammy: { x: 10.5, z: 29, yaw: Math.PI }, pip: { x: 11.8, z: 14.5, yaw: -0.25 },
} as const
/** Where Wally starts his run from, where Pip likes to stand, and both ends of the duct */
export const RUN_UP = { x: 6.6, z: 17.2 }, AT_WINDOW = { x: 0.7, z: 21.7 }, DUCT = { in: { x: 3.6, z: 29.7 }, out: { x: -4.1, z: 20 } }
/** Somebody has been hiding in here, in a paper hat, having a cigarette. He is not on the rota. */
export const PANTRY_BREAK = { at: [-1.5, UP, 30.42] as const, yaw: Math.PI }
export const STANDEE = { x: 13.9, z: 19.2 }

let grid: NavGrid | null = null
/** Where a nut can get to, doors and all: whether a door is open is for whoever is walking into it to find out */
export const nutNav = () => grid ??= new NavGrid({ minX: -4.9, maxX: 15.1, minZ: 13.2, maxZ: 30.8 }, houseSolids.filter(s => !doorSolids.includes(s) && s.top > UP).map(s => ({ ...s, bottom: s.bottom - UP, top: s.top - UP })), 0.4, 2.1, ({ x, z }) => { const r = roomUp(x, z); return !!r && r.id !== 'pantry' })
/** What is underfoot up there, for something walking about on it */
export const nutFloor = (x: number, z: number) => UP + (Math.abs(x - STAGE.x) < STAGE.hx && Math.abs(z - STAGE.z) < STAGE.hz ? STAGE.tall : 0)

// ---- For throwing --------------------------------------------------------------------------------
/** Left out since the last shift: on the tables, on the counter, on the floor. Same things and same places in everybody's game. */
export const nutClutter = (): ThingNews[] => {
  const out: ThingNews[] = [], put = (kind: ThingKind, x: number, high: number, z: number, yaw = 0, colour?: string) => { out.push({ id: `c:nuthouse:${out.length}`, kind, at: [x, UP + high, z], turn: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], going: [0, 0, 0], spin: [0, 0, 0], ...(colour && { colour }) }) }
  TABLES.forEach((t, i) => { const a = i * 1.7; put('tray', t.x, 0.636, t.z, a); put('burger', t.x + Math.sin(a) * 0.1, 0.69, t.z + Math.cos(a) * 0.06, a); put('fries', t.x - Math.cos(a) * 0.12, 0.69, t.z + Math.sin(a) * 0.06, a * 2); put('soda', t.x + Math.cos(a + 1) * 0.3, 0.695, t.z - Math.sin(a + 1) * 0.3) })
  for (const [i, x] of [5.9, 7.3, 8.9].entries()) { put('cup', x, HATCH.low + 0.05, HATCH.z, i, ['#c8c2b0', '#a8443a', '#4a6a7c'][i]) }
  put('soda', -4.4, 0.695, 21.7); put('fries', -4.45, 0.665, 21.2, 0.6); put('burger', -4.4, 0.665, 20.85, 0.4)
  put('tray', 6.3, 0.836, 27.4, 0.2); put('burger', 7.2, 0.865, 27.5); put('burger', 7.5, 0.865, 27.25, 1); put('spanner', 8.6, 0.84, 27.4, 0.5); put('can', 1.2, 0.034, 21.9, 0, '#a8443a'); put('tin', 13.2, 0.06, 25.6, 0.4, '#c89a3c')
  put('standee', STANDEE.x, 0.882, STANDEE.z, -1.1); put('standee', 1.45, 0.882, 16.3, 0.3)
  return out
}
