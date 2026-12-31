import type { Solid } from './solids'

/**
 * FOUR MORE THINGS IN THE BEDROOM: the machine that vehicles come out of, a sheet of blueprints, a toaster nobody turned round to look at,
 * and somebody's PC with the side off. Where they stand, and what there is of them to walk into. Room metres, and no imports, so that the
 * room can have these in it without either of them having to be first.
 */
/** The third machine. Along the back of the board, facing it. `hx` is along the front of it. */
export const GARAGE = { x: 0, z: -2.95, hx: 0.9, hz: 0.32, top: 1.06, yaw: 0, tray: [0, 0.34, -2.47] as const } as const
export const GARAGE_KINDS = ['driver', 'seat', 'wheel', 'rotor', 'jet', 'turret', 'tnt'] as const
export const GARAGE_BUTTONS = GARAGE_KINDS.map((kind, i) => ({ kind, x: -0.63 + (i < 4 ? i * 0.42 : (i - 3) * 0.42), y: i < 4 ? 0.87 : 0.645 }))
/** Bolted onto the end of the first machine: three drawings, with a button under each */
export const PLANS_BOARD = { x: -2.68, z: 1.36, hx: 0.05, hz: 0.3, top: 1.32, yaw: Math.PI / 2 } as const
export const PLAN_BUTTONS = [1.12, 0.8, 0.48].map(y => ({ x: 0.17, y })) as readonly { x: number; y: number }[]

/** Two slots, a lever, and a flight of toast up to them from the board. `sits` is how high the bread is when nobody is stood on it, and `sinks` when somebody has been. */
export const TOASTER = { x: 2.3, z: 0.36, hx: 0.2, hz: 0.29, top: 0.3, slots: [-0.09, 0.09] as const, /** Half of a slot, across and along */ wide: 0.062, long: 0.24, sits: 0.285, sinks: 0.13, thick: 0.024, lever: [0, 0.2, 0.33] as const } as const
/** Milliseconds: going down, toasting, coming up, and getting its breath back. And how fast somebody leaves, in their own metres. */
export const TOASTS = { down: 260, cooks: 1500, up: 110, rests: 2600, /** Metres a second, in the metres of whoever is on it, and the most it leans any one way. The bricks are heavier. */ throws: 14.9, bricks: 4.7, leans: 45 } as const
const { x: tx, z: tz } = TOASTER, rim = 0.018
const TOASTER_SOLIDS: readonly Solid[] = [
  ...[-1, 1].map((s): Solid => ({ x: tx + s * (TOASTER.hx - rim / 2), z: tz, hx: rim / 2, hz: TOASTER.hz, bottom: 0, top: TOASTER.top })), { x: tx, z: tz, hx: TOASTER.slots[1] - TOASTER.wide, hz: TOASTER.hz, bottom: 0, top: TOASTER.top },
  ...[-1, 1].map((s): Solid => ({ x: tx, z: tz + s * (TOASTER.hz + TOASTER.long) / 2, hx: TOASTER.hx, hz: (TOASTER.hz - TOASTER.long) / 2, bottom: 0, top: TOASTER.top })), { x: tx, z: tz, hx: TOASTER.hx, hz: TOASTER.hz, bottom: 0, top: 0.1 },
  // Seven slices, each on more of the same
  ...Array.from({ length: 7 }, (_, i): Solid => ({ x: 2.13, z: -0.31 + i * 0.056, hx: 0.085, hz: 0.028, bottom: 0, top: 0.055 + i * 0.034 })),
]

/** Taller than anybody small has ever seen the top of, with a corner of the glass gone. In there it is a building with weather. */
export const TOWER = { x: 4.1, z: 1.1, hx: 0.34, hz: 0.62, top: 1.24, wall: 0.018, /** Where the glass stops short, from the front corner, and how high up it starts again */ door: 0.2, high: 0.26, /** The hole over the last fan */ hole: { x: 0.02, z: -0.4, half: 0.13 } } as const
export interface Fan { /** From the middle of the floor of it */ x: number; y: number; z: number; r: number; /** Metres a second straight up, in the metres of whoever is on it, and how far up it can still be felt */ kicks: number; high: number }
/** Lying on their backs, blowing at the ceiling. The first gets somebody onto the graphics card, the second onto the cooler, and the third out of the roof. */
export const FANS: readonly Fan[] = [{ x: -0.13, y: 0.05, z: 0.36, r: 0.115, kicks: 12.6, high: 0.7 }, { x: 0, y: 0.63, z: 0, r: 0.1, kicks: 9.8, high: 0.42 }, { x: 0.02, y: 0.9, z: -0.4, r: 0.115, kicks: 13.5, high: 0.9 }]
const { x: px, z: pz, hx: PX, hz: PZ, top: PT, wall: W, hole } = TOWER, inPc = (x: number, z: number, hx: number, hz: number, bottom: number, top: number, more: Partial<Solid> = {}): Solid => ({ x: px + x, z: pz + z, hx, hz, bottom, top, ...more })
/** Everything in there that is not a wall */
export const TOWER_PARTS = {
  floor: inPc(0, 0, PX, PZ, 0, 0.022), power: inPc(0.06, -0.36, 0.25, 0.22, 0.022, 0.22), card: inPc(0.09, -0.13, 0.22, 0.36, 0.56, 0.62), cooler: inPc(0.1, -0.36, 0.2, 0.2, 0.8, 0.88), drive: inPc(0.25, 0.42, 0.07, 0.12, 0.022, 0.3), pump: inPc(0.24, 0.3, 0.08, 0.08, 0.72, 0.78),
} as const satisfies Record<string, Solid>
/** Four sticks of memory, stood on end */
export const STICKS = [0, 1, 2, 3].map(i => inPc(0.285, 0.1 + i * 0.04, 0.032, 0.009, 0.66, 0.98)) as readonly Solid[]
const TOWER_SOLIDS: readonly Solid[] = [
  ...Object.values(TOWER_PARTS), ...STICKS, ...FANS.map(f => inPc(f.x, f.z, f.r + 0.012, f.r + 0.012, f.y - 0.028, f.y, { round: true })),
  inPc(PX - W / 2, 0, W / 2, PZ, 0, PT), inPc(0, -PZ + W / 2, PX, W / 2, 0, PT), inPc(0, PZ - W / 2, PX, W / 2, 0, PT),
  inPc(-PX + W / 2, -TOWER.door / 2, W / 2, PZ - TOWER.door / 2, 0, PT), inPc(-PX + W / 2, PZ - TOWER.door / 2, W / 2, TOWER.door / 2, TOWER.high, PT),
  // The roof, in four, round the hole
  inPc((hole.x - hole.half - PX) / 2, 0, (hole.x - hole.half + PX) / 2, PZ, PT - W, PT), inPc((hole.x + hole.half + PX) / 2, 0, (PX - hole.x - hole.half) / 2, PZ, PT - W, PT),
  inPc(hole.x, (hole.z - hole.half - PZ) / 2, hole.half, (hole.z - hole.half + PZ) / 2, PT - W, PT), inPc(hole.x, (hole.z + hole.half + PZ) / 2, hole.half, (PZ - hole.z - hole.half) / 2, PT - W, PT),
]
/** On the roof, where only one size of person can see it and the other has to climb */
export const POWER = { x: px + 0.2, y: PT, z: pz + 0.5 } as const
/** Whether somewhere is inside of it */
export const inTower = (at: { x: number; y: number; z: number }) => Math.abs(at.x - px) < PX && Math.abs(at.z - pz) < PZ && at.y < PT
/** A tin of drawing pins next to every rack. One for each hand. */
export const TACKS = [{ x: 1.14, z: 1.77, y: 0.05 }, { x: -0.97, z: -1.8, y: 0.05 }, { x: -7.7, z: -0.27, y: 0 }] as const
export const TACK = { r: 0.032, high: 0.03, /** Of a hand, and of a pair of feet */ reach: 0.06, near: 0.13 } as const
export const EXTRA_SOLIDS: readonly Solid[] = [
  { x: GARAGE.x, z: GARAGE.z, hx: GARAGE.hx, hz: GARAGE.hz, bottom: 0, top: GARAGE.top }, { x: GARAGE.tray[0], z: GARAGE.tray[2], hx: 0.36, hz: 0.18, bottom: 0, top: 0.24 }, { x: PLANS_BOARD.x, z: PLANS_BOARD.z, hx: PLANS_BOARD.hx, hz: PLANS_BOARD.hz, bottom: 0, top: PLANS_BOARD.top },
  ...TOASTER_SOLIDS, ...TOWER_SOLIDS, ...TACKS.map(({ x, y, z }): Solid => ({ x, z, hx: TACK.r, hz: TACK.r, bottom: y, top: y + TACK.high, round: true })),
]
