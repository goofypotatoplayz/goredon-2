import { CLOTHES_IDS, HAT_IDS, isBody, JERRYS_IDS, type Cosmetic, type Outfit, type SoldId } from './cosmetics'
import type { Solid } from './solids'

/**
 * Jerry's wrecked double-decker, parked along the windows on the right of the ship. The back is torn open and
 * is the way in. Lengths inside the bus are measured from its middle: +Z is the open back.
 */
export const BUS = {
  x: 6.4,
  z: -1.6,
  halfWidth: 2,
  /** Open back, wall behind Jerry, and tip of the bonnet */
  back: 6.2,
  front: -4.2,
  nose: -5.3,
  floor: 0.2,
  sill: 1.2,
  windowTop: 2.02,
  /** Underneath upstairs, and what people up there stand on */
  ceiling: 2.45,
  deck: 2.6,
  deckSill: 3.02,
  deckTop: 4.4,
  roofUnder: 4.75,
  /** Flat, these days, and people stand on that as well */
  roof: 4.9,
  rail: 5.6,
} as const

export const JERRY = { x: -1.2, z: -3.2, seat: 0.44, scale: 0.52 }

/** Up to the top deck in the front corner: once round, nearly, and out facing the back. It climbs clockwise, seen from above. */
export const STAIRS = { x: 0.66, z: -2.85, r: 1.2, pole: 0.09, treads: 9, from: -50 * Math.PI / 180, each: 30 * Math.PI / 180, landing: 75 * Math.PI / 180 } as const
const RISE = (BUS.deck - BUS.floor) / (STAIRS.treads + 1)
export interface Tread { top: number; arc: readonly [number, number] }
/** Every tread, and then the bit of floor at the top */
export const TREADS: readonly Tread[] = [
  ...Array.from({ length: STAIRS.treads }, (_, i) => ({ top: BUS.floor + RISE * (i + 1), arc: [STAIRS.from - STAIRS.each * (i + 1), STAIRS.from - STAIRS.each * i] as const })),
  { top: BUS.deck, arc: [STAIRS.from - STAIRS.each * STAIRS.treads - STAIRS.landing, STAIRS.from - STAIRS.each * STAIRS.treads] },
]
/** What is left of the way round once there is a way out at the top */
export const STAIR_RAIL = [STAIRS.from - STAIRS.each * (STAIRS.treads - 1), STAIRS.from - STAIRS.each * STAIRS.treads - STAIRS.landing + Math.PI * 2] as const
/** The outside of the stairs has one too, from high enough up to need it */
const HELD_FROM = 2
export const BANISTER = 0.6
export const banisters = TREADS.slice(HELD_FROM, -2).map(({ top, arc }) => ({ arc, bottom: top, top: Math.min(top + BANISTER, BUS.ceiling) }))

/** Through the roof. The ladder is on the side nearest the front, so there is a whole roof to fall over onto. */
export const HATCH = { x: -1.05, z: 1.85, r: 0.85 } as const
export const LADDER = { x: HATCH.x, z: HATCH.z - 0.59, half: 0.27 } as const

/** What is upstairs, and which way it faces */
export const MONSTER_BOARD = { x: 1.84, z: 0.4, yaw: -Math.PI / 2, width: 3.3 } as const
/** Stood on by anybody who wants to see themselves in something they cannot afford */
export const PAD = { x: -0.85, z: 4.6, r: 0.6 } as const
export const MIRROR = { x: PAD.x, z: 5.86, width: 1.2, height: 1.75 } as const
export const TRY_PANEL = { x: 0.12, z: 5.02, yaw: -Math.PI * 0.78, width: 1.0 } as const
export const SOFA = { x: -1.55, z: -0.35, half: 1.0 } as const
/** And on the roof */
export const HORN = { x: 0, z: -3.7 } as const
export const BOOMBOX = { x: 1.25, z: 4.9, yaw: -Math.PI * 0.75 } as const
export const ROOF_BENCHES = [{ x: 1.35, z: -0.8 }, { x: 1.35, z: 1.4 }] as const

export interface Stall { id: SoldId; x: number; y: number; z: number; yaw: number }
/** Racks up both walls, two shelves high, which leaves the whole middle of the bus to stand about in */
export const RACK = { x: 1.68, deep: 0.25, from: -0.95, to: 5.55, shelves: [0.04, 1.05], top: 2.12 } as const
/** The price in front of each thing, tipped so that it can be read from where anybody's eyes are: the low ones up, and the high ones down */
export const SIGN = { y: 0.225, z: 0.17, tall: 0.37, tilt: [-0.42, 0.1] } as const
const COLUMNS = Math.ceil(JERRYS_IDS.length / 4), PITCH = (RACK.to - RACK.from) / (COLUMNS - 1)
export const RACK_WIDTH = PITCH - 0.03
/** Cheapest by the way in and dearest by Jerry, low shelf and then high shelf, left and then right. */
export const STALLS: Stall[] = JERRYS_IDS.map((id, i) => {
  const side = i % 4 < 2 ? -1 : 1
  return { id, x: side * RACK.x, y: RACK.shelves[i % 2], z: RACK.to - Math.floor(i / 4) * PITCH, yaw: -side * Math.PI / 2 }
})

const wall = (x: number, z: number, hx: number, hz: number, bottom: number, top: number, more: Partial<Solid> = {}): Solid =>
  ({ x: BUS.x + x, z: BUS.z + z, hx, hz, bottom, top, ...more })
const between = (x0: number, x1: number, z0: number, z1: number, bottom: number, top: number, more: Partial<Solid> = {}) => wall((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, bottom, top, more)
const W = BUS.halfWidth, bodyMiddle = (BUS.back + BUS.front) / 2, bodyHalf = (BUS.back - BUS.front) / 2
/** A floor with a round hole through it: a square with the hole in the middle, and four plain bits round that */
const holed = (hole: { x: number; z: number; r: number }, bottom: number, top: number) => {
  const { x, z, r } = hole
  return [
    wall(x, z, r, r, bottom, top, { hole: r }),
    between(-W, x - r, BUS.front, BUS.back, bottom, top), between(x + r, W, BUS.front, BUS.back, bottom, top),
    between(x - r, x + r, BUS.front, z - r, bottom, top), between(x - r, x + r, z + r, BUS.back, bottom, top),
  ]
}
/** One bar to stop a chest and one lower down for anybody very small. Hands go round either. */
const rail = (x0: number, x1: number, z0: number, z1: number) => [between(x0, x1, z0, z1, BUS.rail - 0.08, BUS.rail), between(x0, x1, z0, z1, BUS.roof + 0.3, BUS.roof + 0.36)]
/** Round the edge of the roof, and round three sides of the hole in it */
export const RAILS: ReadonlyArray<readonly [x0: number, x1: number, z0: number, z1: number]> = [
  [-W, -W + 0.05, BUS.front, BUS.back], [W - 0.05, W, BUS.front, BUS.back],
  [-W, W, BUS.front, BUS.front + 0.05], [-W, W, BUS.back - 0.05, BUS.back],
  [HATCH.x + HATCH.r + 0.03, HATCH.x + HATCH.r + 0.08, HATCH.z - HATCH.r + 0.15, HATCH.z + HATCH.r + 0.08],
  [-W, HATCH.x + HATCH.r + 0.08, HATCH.z + HATCH.r + 0.03, HATCH.z + HATCH.r + 0.08],
]
const round = (arc: readonly [number, number], bottom: number, top: number, hx: number = STAIRS.r, hole: number = STAIRS.pole) => wall(STAIRS.x, STAIRS.z, hx, hx, bottom, top, { round: true, hole, arc })

export const busSolids: Solid[] = [
  wall(0, bodyMiddle, W, bodyHalf, 0, BUS.floor),
  wall(-W + 0.07, bodyMiddle, 0.07, bodyHalf, 0, BUS.roof),
  wall(W - 0.07, bodyMiddle, 0.07, bodyHalf, 0, BUS.roof),
  wall(0, BUS.front + 0.07, W, 0.07, 0, BUS.roof),
  wall(0, BUS.back - 0.07, W, 0.07, BUS.ceiling, BUS.roof),
  wall(0, (BUS.nose + BUS.front) / 2, 1.3, (BUS.front - BUS.nose) / 2, 0, 1.15),
  // Fingers have to reach the buttons, so hands pass through the racks
  ...[-1, 1].map(side => wall(side * RACK.x, (RACK.from + RACK.to) / 2, RACK.deep, (RACK.to - RACK.from + PITCH) / 2, 0, RACK.top, { handsPass: true })),
  wall(JERRY.x, JERRY.z, 0.42, 0.45, 0, 1.6),
  // The stairs, and the pole up the middle of them
  wall(STAIRS.x, STAIRS.z, STAIRS.pole, STAIRS.pole, BUS.floor, BUS.deck + 0.75, { round: true }),
  ...TREADS.map(({ top, arc }, i) => round(arc, i < STAIRS.treads ? top - 0.07 : BUS.ceiling, top)),
  ...banisters.map(({ arc, bottom, top }) => round(arc, bottom, top, STAIRS.r + 0.05, STAIRS.r)),
  round(STAIR_RAIL, BUS.deck, BUS.deck + 0.75, STAIRS.r + 0.05, STAIRS.r),
  // Upstairs
  ...holed(STAIRS, BUS.ceiling, BUS.deck),
  wall(SOFA.x, SOFA.z, 0.3, SOFA.half, BUS.deck, BUS.deck + 0.34),
  wall(-0.72, SOFA.z, 0.2, 0.2, BUS.deck, BUS.deck + 0.3, { round: true }),
  wall(-1.25, -3.1, 0.42, 0.22, BUS.deck, BUS.deck + 0.34),
  wall(MONSTER_BOARD.x, MONSTER_BOARD.z, 0.06, MONSTER_BOARD.width / 2, BUS.deck, BUS.roofUnder, { handsPass: true }),
  wall(MIRROR.x, MIRROR.z, MIRROR.width / 2 + 0.06, 0.16, BUS.deck, BUS.deck + MIRROR.height + 0.2),
  wall(TRY_PANEL.x, TRY_PANEL.z, 0.12, 0.12, BUS.deck, BUS.deck + 0.95, { round: true, handsPass: true }),
  wall(LADDER.x, LADDER.z, LADDER.half, 0.04, BUS.deck, BUS.roof),
  // And the roof
  ...holed(HATCH, BUS.roofUnder, BUS.roof),
  ...RAILS.flatMap(at => rail(...at)),
  wall(HORN.x, HORN.z, 0.05, 0.05, BUS.roof, BUS.roof + 1.25, { round: true, handsPass: true }),
  wall(BOOMBOX.x, BOOMBOX.z, 0.36, 0.2, BUS.roof, BUS.roof + 0.45, { yaw: BOOMBOX.yaw, handsPass: true }),
  ...ROOF_BENCHES.map(({ x, z }) => wall(x, z, 0.24, 0.62, BUS.roof, BUS.roof + 0.34)),
]

/** Which floor of the bus somebody's eyes are on: 0 for downstairs, 1 for up, 2 for the roof */
export const deckOf = (eyes: number) => eyes < BUS.deck ? 0 : eyes < BUS.roof ? 1 : 2
/** Stood on the pad, for as far as the mirror is concerned: anywhere on it, on the right floor */
export const onPad = (x: number, eyes: number, z: number) => deckOf(eyes) === 1 && Math.hypot(x - BUS.x - PAD.x, z - BUS.z - PAD.z) < PAD.r + 0.1

const PAINTS = ['#e98a5b', '#05cdff', '#39ff14', '#ff4fa0', '#ffd700', '#9b5cf0', '#f0f4f8', '#ff2233', '#10b981', '#3d6bff', '#7a5230', '#ff9ecb']
/** How long Jerry keeps one outfit on */
const CHANGES_EVERY = 10 * 60 * 1000
export interface JerrysLook { color: string; hat: Cosmetic; clothes: Outfit; plushie: boolean }
/** What Jerry has on. He grabs whatever is nearest off his own stock, and everyone in a room sees him in the same thing. */
export function jerrysLook(room: string, now: number): JerrysLook {
  let seed = 2166136261
  for (const letter of `${room}/${Math.floor(now / CHANGES_EVERY)}`) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619) >>> 0
  const random = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ seed >>> 15, seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const one = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)]
  // Nothing that would leave nobody recognising him
  return { color: one(PAINTS), hat: one(HAT_IDS.filter(id => id !== 'coilmask' && id !== 'sunglasses')), clothes: one(CLOTHES_IDS.filter(id => !isBody(id) && id !== 'astronaut')), plushie: random() < 0.35 }
}

/** Whether a spot on the deck is inside the bus, or within `margin` of it. */
export const nearBus = (x: number, z: number, margin = 0) =>
  Math.abs(x - BUS.x) < BUS.halfWidth + margin && z > BUS.z + BUS.front - margin && z < BUS.z + BUS.back + margin
