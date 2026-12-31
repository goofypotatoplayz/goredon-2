import { MathUtils, Vector3 } from 'three'
import { box, drum, propBox, sizeOf, solidProps, type Block, type Lamp, type Plane, type Prop, type PropKind, type Skin, type Spot } from './blocks'
import { collideLiner, inLiner, LINER_DEEP, LINER_SPAWNS, linerContact, linerDeck, linerFloor } from './liner'
import { arcadeContact, arcadeDeck, ARCADE_DEEP, arcadeFloor, ARCADE_SPAWNS, collideArcade, inArcade } from './arcade'
import { collidePark, inPark, PARK_DEEP, parkContact, parkDeck, parkFloor, PARK_SPAWNS } from './park'
import { collideSilo, inSilo, SILO_DEEP, siloContact, siloDeck, siloFloor, SILO_SPAWNS } from './silo'
import { collideSandbox, inSandbox, sandboxContact, sandboxDeck, sandboxFloor } from './sandbox'
import { collideWildwest, inWest, WEST_DEEP, WEST_SPAWNS, wildwestContact, wildwestDeck, wildwestFloor } from './wildwest'
import { collideStripmall, inStreet, STRIPMALL_DEEP, STRIPMALL_SPAWNS, stripmallContact, stripmallDeck, stripmallFloor } from './stripmall'
import { collideLaboratory, inLaboratory, LAB_DEEP, LAB_SPAWNS, laboratoryContact, laboratoryDeck, laboratoryFloor } from './laboratory'
import { collideManor, inManor, MANOR_DEEP, MANOR_SPAWNS, manorContact, manorDeck, manorFloor } from './manor'
import { collideWarzone, inWarzone, warzoneContact, WARZONE_DEEP, warzoneDeck, warzoneFloor, WARZONE_SPAWNS } from './warzone'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, type Solid } from './solids'

/**
 * THE ABANDONED MALL, and the beach shop everybody waits in before they are let into it. Both are on one map, a long way
 * apart, with the missile silo (./silo) further off still, so a match can start and end without anybody travelling anywhere.
 * The mall and the silo are only ever reached through BTM. What moves about asks this file, wherever on the map it is.
 *
 * It is a cross: a round atrium under a glass dome, two wide concourses running north and south of it, and two long low
 * hallways east and west. Everything solid is a block in the lists below, or a prop with a size. The same lists are drawn,
 * bumped into and lit (scripts/bake-mall.ts), so no two of them can ever disagree.
 */
export const MALL = { x: 46, z: 58, /** The upper deck, how thick it is, and the ceiling over it */ upper: 5, slab: 0.35, roof: 9.65 }
/** Half the width of the hall round the atrium, of a concourse, and of a hallway, and how far back a shop goes */
export const HALL = 18, WING = 8, LANE = 4, DEEP = 14
/** The hole through the middle of everything, and the glass on top of it: wall up to `glass`, a drum of windows up to `drum`, then a dome */
export const ROTUNDA = { r: 11.5, glass: 11.4, drum: 15.5, dome: 7.5, /** How many panes go round it, and how many rows of them there are in the dome */ panes: 24, rows: 6 }
/** The beach shop, far off in the dark */
export const WAITING = { x: 0, z: 140, hx: 7, hz: 5.5, height: 3.5 }

/** Repeatable, so everybody walks round the same mall */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

// ---- The shops ---------------------------------------------------------------------------------
type Fit = 'clothes' | 'shelves' | 'electrical' | 'diner' | 'barber' | 'furniture' | 'books' | 'stock' | 'gutted' | 'garden'
export interface Shop {
  name: string; fit: Fit; upper: boolean
  /** The middle of its doorway, which way in is, and how wide it is */
  x: number; z: number; ix: number; iz: number; wide: number
  /** Pulled down and padlocked. There is usually another way in. */
  shut: boolean
  /** Its sign: 0 nobody has paid for the electricity, 1 still lit, in between is trying */
  lit: number
}
const NAMES: readonly (readonly [string, Fit, (0 | 1)?, number?])[] = [
  // Downstairs: north-west, north-east, south-west, south-east, then the hallways
  ['SLACKS & SONS', 'clothes', 0, 1], ['TOY COFFIN', 'shelves'], ['SHORT BACK & SIDES', 'barber', 0, 0.5], ['', 'gutted', 1],
  ['BURGER BOG', 'diner', 0, 0.6], ['VOLT & SONS TV', 'electrical'], ['', 'garden'], ['SOLE SURVIVOR', 'stock', 1],
  ['MR. PEANUT\'S NUT HUT', 'diner', 0, 1], ['BOOK ENDS', 'books'], ['FORMAL WARE', 'clothes', 0, 0.4], ['', 'stock', 1],
  ['SIT DOWN SOFAS', 'furniture', 0, 0.7], ['GREEN FINGERS', 'garden'], ['DISCOUNT DAVE', 'shelves', 1], ['HAT CHECK', 'clothes'],
  ['REWIND VIDEO', 'shelves', 0, 0.5], ['', 'gutted'], ['PHOTO FINISH', 'electrical'], ['PIZZA CAVITY', 'diner'], ['GOOD BOY PETS', 'garden', 1], ['CARPET BAGGERS', 'furniture'],
  ['DEAD ZONE PHONES', 'electrical', 0, 0.8], ['CUT PRICE CUTS', 'barber'], ['', 'stock'], ['MUM\'S KITCHEN', 'furniture', 1], ['PAPER JAM', 'books'], ['', 'gutted'],
  // Upstairs
  ['LADIES THINGS', 'clothes'], ['', 'garden'], ['FLICKERS', 'electrical', 0, 0.5], ['WELL READ', 'books', 1],
  ['LAZY BOYS', 'furniture'], ['PRIZE CORNER', 'shelves', 0, 0.6], ['', 'gutted'], ['TANS 4 U', 'barber', 1],
  ['SCOOPS OF DOOM', 'diner', 0, 0.5], ['', 'stock'], ['BIG & SMALL', 'clothes'], ['THE GOOD CHAIR', 'furniture'],
  ['HOBBY HORSE', 'shelves', 1], ['WATTS LEFT', 'electrical'], ['', 'garden'], ['NAN\'S WOOL', 'clothes', 0, 0.4],
  ['', 'gutted'], ['TWICE SHY', 'clothes'], ['SPLIT ENDS', 'barber', 0, 0.7], ['', 'stock', 1], ['ODD SOCKS', 'clothes'], ['DOG EARED', 'books'],
  ['CHAIR TODAY', 'furniture'], ['', 'garden'], ['TIN & TONIC', 'shelves'], ['LAST ORDERS', 'diner', 0, 0.4], ['', 'gutted', 1], ['SMALL PRINT', 'books'],
]
const UNIT = 10, ROOM = (MALL.x - HALL) / 3
const PLACES = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sz]) => [0, 1, 2, 3].map(i => ({ x: sx * WING, z: sz * (HALL + UNIT * (i + 0.5)), ix: sx, iz: 0, wide: UNIT })))
  .concat([[-1, -1], [-1, 1], [1, -1], [1, 1]].flatMap(([sx, sz]) => [0, 1, 2].map(i => ({ x: sx * (HALL + ROOM * (i + 0.5)), z: sz * LANE, ix: 0, iz: sz, wide: ROOM }))))
export const SHOPS: Shop[] = NAMES.map(([name, fit, shut = 0, lit = 0], i) => ({ name, fit, shut: !!shut, lit, upper: i >= PLACES.length, ...PLACES[i % PLACES.length] }))
export const floorOf = (shop: Pick<Shop, 'upper'>) => shop.upper ? MALL.upper : 0
/** From a shop's own measurements, `u` back from the doorway and `v` along it, to the map's */
export const inShop = (s: Shop, u: number, v: number) => ({ x: s.x + s.ix * u + s.iz * v, z: s.z + s.iz * u - s.ix * v })
/** The turn that makes something in a shop face its doorway */
const outward = (s: Shop) => Math.atan2(-s.ix, -s.iz)
/** Which shop a place is inside, or -1 */
export function shopAt(x: number, y: number, z: number) {
  return SHOPS.findIndex(s => { const dx = x - s.x, dz = z - s.z, u = dx * s.ix + dz * s.iz, v = dx * s.iz - dz * s.ix; return u > -0.2 && u < DEEP && Math.abs(v) < s.wide / 2 && y > MALL.upper - 0.5 === s.upper })
}

type Put = readonly [k: PropKind, u: number, v: number, turn?: number, more?: { y?: number; tip?: readonly [number, number]; size?: number }]
type Slab = readonly [skin: Skin, tint: string, u0: number, u1: number, v0: number, v1: number, bottom: number, top: number]
const OVER = [Math.PI / 2, 0] as const, BACK = [-Math.PI / 2, 0] as const, SIDE = [0, Math.PI / 2] as const
/** How each kind of shop was left. Facing the door unless turned. The ways through to next door are at the back, 10.4 to 12.8 metres in, along both side walls. */
const FITS: Record<Fit, { slabs: readonly Slab[]; props: readonly Put[] }> = {
  clothes: {
    slabs: [['wood', '#ffffff', 7.6, 8.3, -1.6, 1.6, 0, 1.02], ['plaster', '#e6ddd0', 10.9, 11, -2.4, 2.4, 0, 2.5], ['wood', '#c9b8a4', 11, 13.6, -0.05, 0.05, 0, 2.3]],
    props: [['rail', 2.6, -3.2, 0.1], ['rail', 4.4, -3.3, -0.06], ['railBare', 3.4, 2.7, 1.5], ['rail', 5.9, 3.2, 1.62], ['rail', 6.6, -2.9, 1.3, { tip: [1.45, 0] }], ['dummy', 1, 3.3, 0.3], ['dummyHeadless', 1.1, -2.8, -0.4], ['dummyBust', 1.2, 2.2, 0.9], ['dummyArm', 3.9, 0.6, 2.2], ['heap', 4.9, 1.1, 0.4], ['heapSmall', 6.3, -0.7, 2], ['heap', 9.6, 3.1, 1], ['register', 7.9, 0.7, 0.2, { y: 1.02 }], ['carton', 9.4, -3.6, 0.5], ['dummyLegs', 12.6, 1.6, 2.4, { tip: OVER }], ['stool', 9.2, -0.6, 1], ['dummyHead', 12.4, -1.2, 1.2]],
  },
  shelves: {
    slabs: [['wood', '#ffffff', 1.9, 2.6, -4.2, -2, 0, 1.02]],
    props: [['shelving', 4.6, -2.6, 1.5], ['shelving', 4.9, 2.7, -1.62], ['shelving', 8.4, -1.4, 1.57], ['cubbies', 8, 2.3, 1.7], ['cubbies', 9.9, -3.3, 0.05], ['shelf', 13.7, -2.6], ['shelf', 13.7, -1.5], ['shelf', 13.7, 2.3], ['shelf', 9.4, 0.9, 0.5, { tip: [1.2, 0] }], ['register', 2.2, -2.6, 0.3, { y: 1.02 }], ['duck', 3.4, 0.7, 2.4], ['duck', 13.6, 2.4, 0, { y: 1.05 }], ['carton', 6.6, -0.2, 0.7], ['carton', 6.9, 0.3, 2, { tip: SIDE }], ['carton', 12.4, 3.6, 0.2], ['can', 5.7, 0.8, 0, { tip: SIDE }], ['can', 6.1, 0.4, 1, { tip: SIDE }], ['can', 13.6, -1.4, 0, { y: 0.8 }], ['crate', 11.8, 0.6, 0.4], ['trashbag', 2.6, 3.9, 1], ['rat', 7.2, 3.9, 1.9]],
  },
  electrical: {
    slabs: [['wood', '#d6cfc4', 6.4, 7.1, -3.4, 0.6, 0, 1.02], ['metal', '#ffffff', 13.4, 13.98, -3.6, 3.6, 0, 0.9]],
    props: [['shelving', 3.6, -3.3, 1.55], ['rack', 3.4, 3.7, -1.5], ['rack', 5.2, 3.6, -1.65], ['tv', 1.1, -3.2, 0.2], ['tv', 1.2, -2.4, -0.3], ['telly', 1.1, -3, 0.1, { y: 0.45 }], ['telly', 1.2, 2.5, -0.3], ['tv', 1.1, 3.4, 0.3], ['tv', 13.6, -2.6, 0.1, { y: 0.9 }], ['tv', 13.6, -1.6, -0.1, { y: 0.9 }], ['telly', 13.6, -0.5, 0, { y: 0.9 }], ['tv', 13.6, 1.2, 0.2, { y: 0.9 }], ['telly', 13.6, 2.6, -0.2, { y: 0.9 }], ['tv', 9.3, 1.4, 1.1, { tip: [-1.5, 0] }], ['telly', 8.8, 2.2, 2.4, { tip: SIDE }], ['boombox', 6.7, -2.4, 0.3, { y: 1.02 }], ['camcorder', 6.8, -1.1, 0.8, { y: 1.02 }], ['register', 6.8, 0, 0, { y: 1.02 }], ['carton', 9.9, -3.7, 0.4], ['carton', 9.6, -3.1, 1.1], ['cables', 5, 1.1, 0, { y: 4.6 }], ['carton', 9.8, -3.5, 0.2, { y: 0.33 }], ['fusebox', 13.94, 3.95, 0, { y: 1.6 }]],
  },
  diner: {
    slabs: [['tile', '#f2ede2', 8.2, 8.9, -3.4, 2.6, 0, 1.08], ['metal', '#ffffff', 13.2, 13.98, -3.8, 3.4, 0, 0.95], ['tile', '#ded6c6', 8.9, 9, -3.4, -3.3, 0, 1.08]],
    props: [['table', 2.9, -2.9, 0.4], ['table', 3.6, 2.7, 1.2], ['table', 6, -0.4, 0.2, { tip: [1.5, 0.3] }], ['chair', 2.1, -3.3, 2.7], ['chair', 3.8, -2.6, -1.4], ['chair', 2.7, 2.6, 1.7], ['chair', 4.4, 3.5, -2.3], ['chair', 5.1, 1.3, 0.5, { tip: BACK }], ['chair', 6.6, 2.9, 2.2, { tip: [0, 1.6] }], ['chair', 5.4, -3.8, -0.6], ['stool', 7.5, -2.8], ['stool', 7.5, -1.9, 1], ['stool', 7.5, -0.6, 2, { tip: SIDE }], ['stool', 7.6, 1.4], ['register', 8.5, 1.8, 3.1, { y: 1.08 }], ['crate', 11.6, 3.9, 0.3], ['crate', 11.6, 3.9, 0.5, { y: 0.25 }], ['bin', 10, -4.1, 1.2], ['trashbag', 9.9, -3.2, 0.6], ['can', 8.5, -0.4, 0, { y: 1.08 }], ['can', 8.6, -1.2, 1, { y: 1.08 }], ['rat', 12.6, -1.4, 1.2], ['chalkboard', 1, 2.2, 0.4]],
  },
  barber: {
    slabs: [['plaster', '#dfe3da', 9.6, 9.7, -4.4, 1.2, 0, 2.6], ['wood', '#a98d76', 4, 7.6, 4, 4.45, 0, 0.9], ['wood', '#e0d6c8', 1.8, 2.5, -4, -2.4, 0, 1.02]],
    props: [['barber', 4.4, 2.6, -1.4], ['barber', 6, 2.7, -1.7], ['barber', 7.6, 2.4, -0.9, { tip: [0, 0.16] }], ['chair', 4.4, -4.1, 1.6], ['chair', 5.2, -4.1, 1.5], ['chair', 6.1, -4, 1.9], ['chair', 7.3, -3.2, 0.7, { tip: BACK }], ['register', 2.2, -3.1, 0.2, { y: 1.02 }], ['heapSmall', 6.5, 0.5, 1], ['can', 5, 4.2, 0, { y: 0.9 }], ['can', 6.4, 4.25, 0, { y: 0.9 }], ['carton', 11.4, -2.4, 0.4], ['wheelchair', 11.7, 1.9, -2.6], ['dummyHead', 4.4, 4.2, -1.5, { y: 0.97 }], ['dummyHead', 5.7, 4.2, -1.7, { y: 0.97 }], ['trashbag', 13.2, -3.8, 1]],
  },
  furniture: {
    slabs: [['wood', '#ffffff', 8.6, 9.3, 1.6, 3.9, 0, 1.02]],
    props: [['sofa', 3.1, -2.9, 0.15], ['sofa', 6.2, -3.1, 1.4], ['sofa', 5.4, 2.9, -1.2], ['armchair', 2.7, 2.4, -0.5], ['armchair', 8.8, -2.2, 0.8, { tip: BACK }], ['lounger', 4.5, -0.3, 2.2], ['lounger', 2.2, 3.9, -0.9], ['table', 7.2, 0.4, 0.3], ['sofa', 12.6, -2.6, 0, { tip: [-1.5, 0] }], ['bench', 13.5, 2, 0.05], ['tv', 7.2, 0.4, 0.6, { y: 1.01 }], ['suitcase', 9.9, 3.2, 0.3], ['heapSmall', 4, 1.4, 0], ['register', 8.9, 3.1, 0, { y: 1.02 }], ['carton', 11.2, 3.9, 0.8], ['rat', 6.2, 1.6, 0.4], ['cagelight', 6.2, 0.2, 0.3, { y: 4.62 }]],
  },
  books: {
    slabs: [['wood', '#d9cbb8', 1.7, 2.4, 2.2, 4.2, 0, 1.02]],
    props: [['cubbies', 4.2, -3, 1.57], ['cubbies', 5.4, -3, 1.57], ['cubbies', 7.8, -2.9, 1.66], ['cubbies', 5, 1.8, 1.5], ['cubbies', 6.3, 1.9, 1.63], ['shelving', 8.6, 2.6, -1.5], ['shelf', 13.7, -3.1], ['shelf', 13.7, -2], ['shelf', 13.7, 0.3], ['shelf', 13.7, 1.4], ['shelf', 11, -1.6, 0.2, { tip: [1.35, 0] }], ['books', 13.6, -3, 0, { y: 0.72 }], ['books', 13.6, -2.2, 0, { y: 1.05 }], ['books', 13.6, 0.4, 0, { y: 0.4 }], ['books', 13.6, 1.5, 0, { y: 1.35 }], ['books', 3.1, 0.3, 0.7, { tip: BACK }], ['books', 3.5, -0.4, 2.1, { tip: OVER }], ['books', 10.4, 0.6, 1.2, { tip: BACK }], ['register', 2, 3, -0.2, { y: 1.02 }], ['armchair', 10, 3.7, -0.6], ['ladder', 12.6, 3, 0.9], ['carton', 3.4, 3.9, 0.6]],
  },
  stock: {
    slabs: [['concrete', '#ffffff', 6.9, 7.1, -1.6, 5, 0, 3]],
    props: [['chest', 3.2, -3.6, 1.5], ['chest', 4.4, -3.7, 1.62], ['chest', 3.8, -3.6, 1.5, { y: 0.45 }], ['carton', 3, 2.6, 0.3], ['carton', 3.5, 3.1, 1.2], ['carton', 3.2, 2.8, 0.6, { y: 0.33 }], ['carton', 2.4, 3.9, 0.1], ['carton', 5.6, 3.7, 1.3], ['handtruck', 5.2, 1.4, 0.8], ['shelving', 9.6, 2.9, -1.57], ['rack', 13.4, -2.2], ['rack', 13.4, -1.2, 0.05], ['crate', 13.4, -2.2, 0, { y: 0.905 }], ['crate', 8.8, -3.4, 0.2], ['crate', 8.8, -3.4, 0.4, { y: 0.25 }], ['crate', 9.4, -3.8, 0.9], ['cart', 5.5, -1, 2.3], ['cart', 9.2, 0.6, 0.6, { tip: SIDE }], ['dummyBust', 12.8, 1.7, 0.4], ['dummyBust', 13.2, 2.4, -0.3], ['dummyHeadless', 12.9, 3.2, 0.1], ['dummyArm', 11.6, 1.9, 1], ['bin', 1.4, -2.5, 0.7], ['ladder', 6.3, 3.4, 1.6]],
  },
  gutted: {
    slabs: [['concrete', '#e6e2d8', 5.9, 6.1, -5, -1.4, 0, 2.7], ['plank', '#ffffff', 8.6, 9.7, 1.4, 4.2, 0, 0.12]],
    props: [['rubbleBig', 3.4, 2.8, 0.4], ['rubbleBig', 8.2, -2.8, 2.2], ['rubbleSmall', 5, 0.9, 1], ['rubbleSmall', 12.4, 2.6, 3], ['ladder', 4, -2.6, 0.7], ['cement', 9, 2.2, 0.2, { y: 0.12 }], ['cement', 9.1, 2.8, 0.4, { y: 0.12 }], ['cement', 9, 2.5, 1.5, { y: 0.29 }], ['cables', 4.6, 0.6, 0, { y: 4.6 }], ['cables', 7.6, 2.2, 1, { y: 4.6 }], ['ceilingTile', 2.6, -1.8, 0.4], ['ceilingTileBroken', 3.4, -0.9, 1.2], ['ceilingTile', 7.4, 0.3, 2.2], ['ceilingTileBroken', 9.8, -0.7, 0.3], ['ceilingTile', 11, 1.2, 1.7], ['trashbag', 2, -3.9, 0.5], ['trashbag', 2.5, -4.2, 1.5], ['duct', 6.6, 2.9, 0.4, { y: 0.03, tip: [0, 0.1] }], ['sofa', 12.3, -2.7, 0.9], ['suitcase', 11.4, -3.6, 1.2], ['wheelchair', 9.8, 3.8, 2.6], ['shrubSmall', 3.8, 3.7, 1], ['weed', 5.4, -0.5, 1]],
  },
  garden: {
    slabs: [['wood', '#c4c9b4', 1.9, 2.6, -4.3, -2.4, 0, 1.02]],
    props: [['trough', 3.6, 3.1, 1.6], ['trough', 5.1, 3.2, 1.5], ['planter', 4.2, -3.4, 0.2], ['planter', 7.8, -0.4, 1.3], ['shrub', 3.6, 3.1, 0.3, { y: 0.06 }], ['shrub', 5.2, 3.3, 2, { y: 0.06 }], ['shrubSmall', 6.5, 2.7, 1], ['fern', 4.2, -3.4, 0.5, { y: 0.3 }], ['fern', 7.8, -0.4, 1.9, { y: 0.3 }], ['nettle', 6.3, 3.9, 0.7], ['nettle', 9.2, -3.7, 2], ['nettleSmall', 8.4, -3.1, 1], ['nettleSmall', 2.9, 1.8, 0.2], ['floorVine', 6, 0.7, 0.4], ['floorVine', 10.2, 2, 2.2], ['wallVine', 13.96, 0.6, 0], ['weed', 5.8, -1.7, 1], ['weed', 9, 1.1, 2.6], ['weedSmall', 3.3, -1, 0.4], ['rack', 13.4, -3.2], ['succulent', 13.4, -3.1, 0, { y: 0.915, size: 1.5 }], ['succulent', 2.2, -3, 0, { y: 1.02, size: 1.5 }], ['register', 2.2, -3.8, 0, { y: 1.02 }], ['cement', 9.6, 3.9, 0.3], ['shrub', 12.4, 3.2, 1.6], ['vineLong', 4.8, -1.4, 0, { y: 4.6 }], ['vineShort', 5.5, 0.9, 1, { y: 4.6 }], ['vineLong', 8.7, 2.4, 2, { y: 4.6 }]],
  },
}
const FLOORS: Record<Fit, [Skin, string]> = { clothes: ['carpet', '#ffffff'], shelves: ['lino', '#d9d2c4'], electrical: ['carpet', '#c9d2dc'], diner: ['checker', '#ffffff'], barber: ['checker', '#e6e0d4'], furniture: ['boards', '#cbbfae'], books: ['boards', '#a89a8a'], stock: ['screed', '#ffffff'], gutted: ['screed', '#d8d0c2'], garden: ['slate', '#d5d3c4'] }
const WALLS: readonly [Skin, string][] = [['plaster', '#f2ead8'], ['pink', '#e8dcc8'], ['plaster', '#cfd8d2'], ['brick', '#ffffff'], ['pink', '#c9c2a4'], ['plaster', '#e8d8c0'], ['pink', '#9fb0ac']]
export const DOOR = { half: 1.4, tall: 3 }
/** Where the walls between shops have been knocked through, measured from the front */
const GAP = [10.6, 12.6] as const

/** Shop windows that have been put through, with what is left of the glass still in the putty: one corner of each opening, the other, and how high it starts. Nobody walks into glass they cannot see. */
export const SMASHED: { a: { x: number; z: number }; b: { x: number; z: number }; low: number; high: number }[] = []
function buildShops() {
  const blocks: Block[] = [], planes: Plane[] = [], props: Prop[] = []
  SHOPS.forEach((shop, i) => {
    const y = floorOf(shop), tall = MALL.upper - MALL.slab, half = shop.wide / 2, random = dice(i * 97 + 13), mirrored = random() < 0.5 ? -1 : 1
    const put = (s: Skin, t: string, u0: number, u1: number, v0: number, v1: number, bottom: number, top: number, faces?: string) => {
      const a = inShop(shop, u0, v0), b = inShop(shop, u1, v1)
      blocks.push(box(s, t, Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z), y + bottom, y + top, faces))
    }
    const a = inShop(shop, 0, -half), b = inShop(shop, DEEP, half), flat = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }, [floor, wash] = FLOORS[shop.fit]
    planes.push({ skin: floor, tint: wash, ...flat, y }, { skin: 'ceiling', tint: '#ffffff', ...flat, y: y + tall, down: true })
    // The front: a doorway in the middle, a window either side, and the strip the sign hangs on
    put('terrazzo', '#d8d0c0', 0, 0.24, -half, half, DOOR.tall, tall)
    for (const s of [-1, 1]) {
      const span = (v0: number, v1: number): [number, number] => s < 0 ? [-v1, -v0] : [v0, v1]
      put('terrazzo', '#d8d0c0', 0, 0.24, ...span(half - 0.55, half), 0, DOOR.tall); put('metal', '#ffffff', 0.04, 0.2, ...span(DOOR.half, DOOR.half + 0.12), 0, DOOR.tall)
      put('terrazzo', '#c2b9a8', 0, 0.24, ...span(DOOR.half + 0.12, half - 0.55), 0, 0.5)
      const [w0, w1] = [DOOR.half + 0.12, half - 0.55], kind = shop.shut ? 'board' : ['glass', 'open', 'board', 'glass', 'open'][Math.floor(random() * 5)]
      put('metal', '#d8d4cc', 0.08, 0.16, ...span((w0 + w1) / 2 - 0.03, (w0 + w1) / 2 + 0.03), 0.5, DOOR.tall)
      if (kind === 'glass') { const [v0, v1] = span(w0, w1), mid = (v0 + v1) / 2; for (const [p, q] of [[v0, mid - 0.03], [mid + 0.03, v1]]) SMASHED.push({ a: inShop(shop, 0.12, p), b: inShop(shop, 0.12, q), low: y + 0.5, high: y + DOOR.tall }) }
      else if (kind === 'board') for (let k = 0; k < 6; k++) { const at = 0.52 + k * 0.415; if (k !== 3 || shop.shut) put('plank', ['#ffffff', '#cfc6b8', '#e8ddd0'][k % 3], 0.02, 0.07, ...span(w0 - random() * 0.12, w1 + random() * 0.1), at, at + 0.33 + random() * 0.07) }
    }
    if (shop.shut) {
      const tagged = random() < 0.55
      blocks.push({ ...((): Block => { const c = inShop(shop, 0.02, -DOOR.half), d = inShop(shop, 0.2, DOOR.half); return box('metal', '#fff', Math.min(c.x, d.x), Math.max(c.x, d.x), Math.min(c.z, d.z), Math.max(c.z, d.z), y, y + DOOR.tall) })(), unseen: true })
      for (const v of [-0.7, 0.7]) props.push({ sheet: 'mall', k: tagged === v > 0 ? 'shutterTagged' : 'shutter', ...inShop(shop, 0.18, v), y, yaw: outward(shop), size: 1.28 })
    }
    const narrow = shop.wide / UNIT
    for (const [s, t, u0, u1, v0, v1, bottom, top] of FITS[shop.fit].slabs) put(s, t, u0, u1, ...(mirrored > 0 ? [v0 * narrow, v1 * narrow] : [-v1 * narrow, -v0 * narrow]) as [number, number], bottom, top)
    for (const [k, u, v, turn = 0, more] of FITS[shop.fit].props) {
      if (!sizeOf('mall', k)) continue
      const against = u > 13, wobble = against ? 0 : 0.28
      props.push({ sheet: 'mall', k, ...inShop(shop, u + (random() - 0.5) * wobble, mirrored * v * narrow + (random() - 0.5) * wobble), yaw: outward(shop) + mirrored * turn + (against ? 0 : (random() - 0.5) * 0.3), ...more, y: y + (more?.y ?? 0), shop: i })
    }
    // Whatever has come down since, and what has come up
    for (let n = 0; n < 7; n++) props.push({ sheet: 'mall', k: (['ceilingTile', 'ceilingTileBroken', 'weedSmall', 'can', 'rubbleSmall', 'twig', 'weed'] as const)[Math.floor(random() * 7)], ...inShop(shop, 1.4 + random() * 11.6, (random() - 0.5) * (shop.wide - 1.4)), y, yaw: random() * 7, shop: i })
  })
  /** A wall across the shops. `c` is where it stands; it runs back from the front at `from`. */
  const wall = (along: 'x' | 'z', c: number, sign: number, from: number, y: number, way: boolean, [skin, tint]: readonly [Skin, string], faces?: string) => {
    const tall = MALL.upper - MALL.slab, put = (u0: number, u1: number, bottom: number, top: number) => { const a = sign * (from + u0), b = sign * (from + u1); blocks.push(along === 'z' ? box(skin, tint, Math.min(a, b), Math.max(a, b), c - 0.1, c + 0.1, bottom, top, faces) : box(skin, tint, c - 0.1, c + 0.1, Math.min(a, b), Math.max(a, b), bottom, top, faces)) }
    if (!way) return put(0.24, DEEP, y, y + tall)
    put(0.24, GAP[0], y, y + tall); put(GAP[1], DEEP, y, y + tall); put(GAP[0], GAP[1], y + 2.9, y + tall)
  }
  for (const y of [0, MALL.upper]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (let i = 0; i <= 4; i++) wall('z', b * (HALL + UNIT * i), a, WING, y, i > 0 && i < 4, WALLS[(i * 3 + a + b + (y ? 2 : 0) + 9) % WALLS.length], i === 0 ? 'zZxX' : undefined)
    for (let i = 0; i <= 3; i++) wall('x', a * (HALL + ROOM * i), b, LANE, y, i > 0 && i < 3, WALLS[(i * 2 + a - b + (y ? 4 : 0) + 11) % WALLS.length])
  }
  return { blocks, planes, props }
}

// ---- Everything else ---------------------------------------------------------------------------
const STEPS = 16, TREAD = 0.5
/** Four dead escalators, two to a concourse. `foot` is where it starts and `head` where it lets you off; each is turned to match the other end. */
export const ESCALATORS = [{ x: -1.5, foot: 28, head: 36 }, { x: 1.5, foot: 48, head: 40 }].flatMap(e => [e, { x: -e.x, foot: -e.foot, head: -e.head }])
const ESCALATOR_HALF = 1.15
/** The openings in the upper deck over each concourse, with a bridge between them */
export const WELLS = [[22, 36], [40, 54]] as const
const WELL = 3
/** The dry fountain Mr. Peanut stands in, and the block he stands on */
export const PLINTH = { r: 3.6, height: 0.5, block: 1.7, top: 1.35, /** As wide as he is and no wider, from his shoes to his hat: how far out, from how high to how high */ body: [[0.76, 0, 1], [1.04, 1, 2.6], [0.9, 2.6, 4], [0.52, 4, 5]] as const }
/** The pillars round the atrium, clear of every way in */
const RING = Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4; return { x: Math.cos(a) * 14.6, z: Math.sin(a) * 14.6 } })

/** Every length of railing upstairs: from where to where, at the height of its floor */
export const RAILINGS: { x0: number; z0: number; x1: number; z1: number; y: number }[] = []
function buildShell() {
  const { x, z, upper, slab, roof } = MALL, blocks: Block[] = [], planes: Plane[] = [], low = upper - slab
  const deck = (x0: number, x1: number, z0: number, z1: number, faces = '', hole?: number) => blocks.push({ ...box('concrete', '#e8e0d0', x0, x1, z0, z1, low, upper, faces), ...(hole && { hole }) })
  const area = (skin: Skin, tint: string, x0: number, x1: number, z0: number, z1: number, y: number, hole?: number) => planes.push({ skin, tint, x0, x1, z0, z1, y, ...(hole && { hole }) })
  const over = (x0: number, x1: number, z0: number, z1: number, y: number, hole?: number) => planes.push({ skin: 'ceiling', tint: '#ffffff', x0, x1, z0, z1, y, down: true, ...(hole && { hole }) })
  // The hall round the atrium
  const MID = 13
  planes.push({ skin: 'slate', tint: '#e2d8c8', x0: -MID, x1: MID, z0: -MID, z1: MID, y: 0, fine: 15 })
  area('slate', '#e2d8c8', -HALL, -MID, -HALL, HALL, 0); area('slate', '#e2d8c8', MID, HALL, -HALL, HALL, 0); area('slate', '#e2d8c8', -MID, MID, -HALL, -MID, 0); area('slate', '#e2d8c8', -MID, MID, MID, HALL, 0); area('tile', '#d8cfc0', -HALL, HALL, -HALL, HALL, upper, ROTUNDA.r); over(-HALL, HALL, -HALL, HALL, low, ROTUNDA.r); over(-HALL, HALL, -HALL, HALL, roof, ROTUNDA.r)
  deck(-HALL, HALL, -HALL, HALL, '', ROTUNDA.r)
  blocks.push({ ...drum('concrete', '#ded5c4', 0, 0, ROTUNDA.r + 0.3, low, upper), hole: ROTUNDA.r }, { ...drum('metal', '#ffffff', 0, 0, ROTUNDA.r + 0.36, upper + 0.98, upper + 1.06), hole: ROTUNDA.r + 0.24 })
  // Bars under the handrail, which is what stops anybody. They are put up one at a time, in Mall.tsx.
  blocks.push({ ...drum('metal', '#ffffff', 0, 0, ROTUNDA.r + 0.32, upper, upper + 1), hole: ROTUNDA.r + 0.28, unseen: true })
  for (let i = 0; i < 72; i++) { const at = (k: number) => { const a = k / 72 * Math.PI * 2; return [Math.sin(a) * (ROTUNDA.r + 0.3), Math.cos(a) * (ROTUNDA.r + 0.3)] }, [p, q] = [at(i), at(i + 1)]; RAILINGS.push({ x0: p[0], z0: p[1], x1: q[0], z1: q[1], y: upper }) }
  // The drum the dome sits on
  blocks.push({ ...drum('plaster', '#d9d2c4', 0, 0, ROTUNDA.r + 0.4, roof, ROTUNDA.glass), hole: ROTUNDA.r }, { ...drum('metal', '#d8d4cc', 0, 0, ROTUNDA.r + 0.3, ROTUNDA.glass, ROTUNDA.glass + 0.16), hole: ROTUNDA.r - 0.16 })
  for (const p of RING) for (const [a, b] of [[0, low], [upper, roof]]) blocks.push(drum('terrazzo', '#cfc6b6', p.x, p.z, 0.5, a, b), drum('concrete', '#b8b0a0', p.x, p.z, 0.62, a, a + 0.25))
  for (const s of [-1, 1]) {
    // Concourses
    const near = s * HALL, far = s * z, zs = (a: number, b: number): [number, number] => [Math.min(s * a, s * b), Math.max(s * a, s * b)]
    area('tile', '#e6dccb', -WING, WING, Math.min(near, far), Math.max(near, far), 0); over(-WING, WING, Math.min(near, far), Math.max(near, far), roof)
    for (const t of [-1, 1]) { const x0 = Math.min(t * WELL, t * WING), x1 = Math.max(t * WELL, t * WING); deck(x0, x1, ...zs(HALL, z), t < 0 ? 'X' : 'x'); area('tile', '#d8cfc0', x0, x1, ...zs(HALL, z), upper); over(x0, x1, ...zs(HALL, z), low) }
    for (const [a, b] of [[HALL, WELLS[0][0]], [WELLS[0][1], WELLS[1][0]], [WELLS[1][1], z]]) { deck(-WELL, WELL, ...zs(a, b), 'zZ'); area('tile', '#d8cfc0', -WELL, WELL, ...zs(a, b), upper); over(-WELL, WELL, ...zs(a, b), low) }
    // Railings round the openings, with a gap where each escalator arrives
    const rail = (x0: number, x1: number, z0: number, z1: number) => { blocks.push({ ...box('metal', '#ffffff', x0, x1, z0, z1, upper, upper + 0.96), unseen: true }); const wide = Math.abs(x1 - x0) > Math.abs(z1 - z0); RAILINGS.push(wide ? { x0, x1, z0: (z0 + z1) / 2, z1: (z0 + z1) / 2, y: upper } : { x0: (x0 + x1) / 2, x1: (x0 + x1) / 2, z0, z1, y: upper }); blocks.push(box('metal', '#ffffff', x0 - (wide ? 0 : 0.03), x1 + (wide ? 0 : 0.03), z0 - (wide ? 0.03 : 0), z1 + (wide ? 0.03 : 0), upper + 0.96, upper + 1.03)) }
    for (const [a, b] of WELLS) {
      const [z0, z1] = zs(a, b)
      for (const t of [-1, 1]) rail(t * WELL - 0.02, t * WELL + 0.02, z0, z1)
      for (const end of [a, b]) {
        const stair = ESCALATORS.find(e => e.head === s * end)
        if (!stair) rail(-WELL, WELL, s * end - 0.02, s * end + 0.02)
        else { rail(-WELL, stair.x - ESCALATOR_HALF - 0.1, s * end - 0.02, s * end + 0.02); rail(stair.x + ESCALATOR_HALF + 0.1, WELL, s * end - 0.02, s * end + 0.02) }
      }
    }
    // The far wall, and the doors in it that nobody is getting through
    blocks.push(box('plaster', '#d6cfbf', -x, x, s * z, s * (z + 0.4), 0, roof, s > 0 ? 'z' : 'Z'), box('metal', '#ffffff', -3.4, 3.4, s * (z - 0.1), s * z, 0, 3.1))
    for (let k = 0; k < 8; k++) blocks.push(box('plank', ['#ffffff', '#d6ccbc', '#bfb5a4'][k % 3], -3.3 + (k % 3) * 0.12, 3.3 - (k * 7 % 4) * 0.1, s * (z - 0.16), s * (z - 0.1), 0.12 + k * 0.37, 0.42 + k * 0.37))
    for (const t of [-1, 1]) for (const at of [28, 38, 48]) for (const [a, b] of [[0, low], [upper, roof]]) blocks.push(drum('terrazzo', '#cfc6b6', t * 7.1, s * at, 0.36, a, b))
    // Hallways: a floor above and below, no way of seeing one from the other
    const [x0, x1] = [Math.min(s * HALL, s * x), Math.max(s * HALL, s * x)]
    area('slate', '#cfc6b8', x0, x1, -LANE, LANE, 0); area('slate', '#d8d0c2', x0, x1, -LANE, LANE, upper); over(x0, x1, -LANE, LANE, low); over(x0, x1, -LANE, LANE, roof); deck(x0, x1, -HALL, HALL)
    for (const t of [-1, 1]) deck(Math.min(t * WING, t * (WING + DEEP)), Math.max(t * WING, t * (WING + DEEP)), ...zs(HALL, z))
    blocks.push(box('brick', '#e8dfd2', s * x, s * (x + 0.4), -HALL, HALL, 0, roof, s > 0 ? 'x' : 'X'))
    // Solid ground behind the shops, so there is never a crack to fall through
    for (const t of [-1, 1]) blocks.push(box('brick', '#d8cfc0', Math.min(s * (WING + DEEP), s * x), Math.max(s * (WING + DEEP), s * x), Math.min(t * HALL, t * z), Math.max(t * HALL, t * z), 0, roof, (s > 0 ? 'x' : 'X') + (t > 0 ? 'z' : 'Z')))
  }
  for (const { x: mid, foot, head } of ESCALATORS) {
    const way = Math.sign(head - foot)
    for (let i = 0; i < STEPS; i++) { const a = foot + way * i * TREAD, b = a + way * TREAD; blocks.push(box('step', i % 2 ? '#ffffff' : '#d8d8d4', mid - ESCALATOR_HALF, mid + ESCALATOR_HALF, Math.min(a, b), Math.max(a, b), 0, upper * (i + 1) / STEPS)) }
    // The sides, in lengths, so nobody is walled in at the bottom
    for (const side of [-1, 1]) for (let i = 0; i < STEPS; i += 2) {
      const a = foot + way * i * TREAD, b = a + way * TREAD * 2, at = mid + side * (ESCALATOR_HALF + 0.05), top = upper * (i + 2) / STEPS
      blocks.push(box('metal', '#e8e4dc', at - 0.05, at + 0.05, Math.min(a, b), Math.max(a, b), 0, Math.min(top + 0.35, upper + 0.4)))
    }
  }
  // The fountain, dry, and its rim
  blocks.push(drum('terrazzo', '#c9c0ae', 0, 0, PLINTH.r, 0, PLINTH.height), drum('concrete', '#d2c8b6', 0, 0, PLINTH.block, PLINTH.height, PLINTH.top), ...PLINTH.body.map(([r, low, high]) => ({ ...drum('concrete', '#fff', 0, 0, r, PLINTH.top + low, PLINTH.top + high), unseen: true })))
  // Two kiosks that sold phone covers
  for (const [px, pz, w, d] of [[11.6, -13.2, 1.5, 1], [-12.4, 12.6, 1, 1.5]]) blocks.push(box('wood', '#e6dccb', px - w, px + w, pz - d, pz + d, 0, 1.08), box('metal', '#ffffff', px - w, px - w + 0.08, pz - d, pz - d + 0.08, 1.08, 2.6), box('metal', '#ffffff', px + w - 0.08, px + w, pz + d - 0.08, pz + d, 1.08, 2.6), box('painted', '#ffffff', px - w - 0.1, px + w + 0.1, pz - d - 0.1, pz + d + 0.1, 2.6, 2.72))
  return { blocks, planes }
}

/** Set down one at a time, by hand, where somebody would have left them */
function dressMall(): Prop[] {
  const out: Prop[] = [], up = MALL.upper, put = (k: PropKind, x: number, z: number, yaw = 0, y = 0, tip?: readonly [number, number], size?: number) => { out.push({ sheet: 'mall', k, x, y, z, yaw, ...(tip && { tip }), ...(size && { size }) }) }
  /** A stretch of ceiling that gave up */
  const collapse = (x: number, z: number, y: number, seed: number) => {
    const r = dice(seed), roof = y ? MALL.roof : up - MALL.slab
    put('rubbleBig', x, z, r() * 7, y); put('rubbleSmall', x + 1.1, z - 0.5, r() * 7, y); put('cables', x + 0.2, z + 0.3, r() * 7, roof); put('cables', x - 0.5, z - 0.2, r() * 7, roof, undefined, 0.8)
    for (let i = 0; i < 6; i++) { const a = r() * 7, d = 0.7 + r() * 1.5; put(r() < 0.5 ? 'ceilingTile' : 'ceilingTileBroken', x + Math.cos(a) * d, z + Math.sin(a) * d, r() * 7, y + r() * 0.03, [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3]) }
    put('weed', x + 0.6, z + 0.9, r() * 7, y); put('tubelight', x - 0.4, z + 0.8, r() * 7, y + 0.05, undefined, 1.35)
  }
  /** A planter that has had a decade to itself */
  const jungle = (x: number, z: number, y: number, seed: number, along = 0) => {
    const r = dice(seed), c = Math.cos(along), s = Math.sin(along), at = (u: number, v: number) => [x + u * c + v * s, z - u * s + v * c] as const
    put('trough', ...at(-0.66, 0), along, y); put('trough', ...at(0.66, 0.04), along + 0.05, y)
    for (const u of [-0.95, -0.35, 0.4, 0.95]) put(r() < 0.55 ? 'shrub' : r() < 0.5 ? 'nettle' : 'fern', ...at(u, (r() - 0.5) * 0.2), r() * 7, y + 0.07, undefined, 0.9 + r() * 0.5)
    put('floorVine', ...at((r() - 0.5) * 1.2, 0.7), r() * 7, y); put('floorVine', ...at((r() - 0.5) * 1.6, -0.8), r() * 7, y)
    for (let i = 0; i < 4; i++) put((['weed', 'weedSmall', 'nettleSmall', 'fernSmall'] as const)[Math.floor(r() * 4)], ...at((r() - 0.5) * 3, (r() < 0.5 ? 1 : -1) * (0.45 + r() * 0.7)), r() * 7, y)
  }
  // The atrium. Everything is under the moon here, so this is where it has all been growing.
  jungle(-7.6, -4.4, 0, 21, 0.5); jungle(7.9, 5.1, 0, 33, 0.7); jungle(5.6, -8.4, 0, 45, -0.6); jungle(-6.2, 8.2, 0, 57, -0.4)
  for (const [a, d, k, s] of [[0.3, 3.1, 'fern', 1.2], [1.4, 3.2, 'shrub', 1.1], [2.2, 2.9, 'nettle', 1.2], [3.3, 3.1, 'fern', 1], [4.4, 3, 'shrubSmall', 1.2], [5.5, 3.2, 'nettle', 1], [2.8, 2.4, 'fernSmall', 1], [0.9, 2.3, 'weed', 1], [4.9, 2.4, 'fern', 0.8]] as const) put(k, Math.cos(a) * d, Math.sin(a) * d, a * 3, PLINTH.height, undefined, s)
  for (const a of [0.7, 2.6, 4.7]) put('floorVine', Math.cos(a) * 2.7, Math.sin(a) * 2.7, a, PLINTH.height)
  put('mallBench', 4.7, 6.4, -2.4); put('mallBench', -5.3, 4.1, 2.1, 0, OVER); put('mallBench', -3.4, -6.6, 0.4); put('mallBench', 8.6, -2.6, -1.4, 0, BACK)
  put('cart', 6.1, 1.2, 1.1, 0, SIDE); put('cart', 7.3, 1.9, 2.4); put('cart', -9.6, 1.9, 0.5); put('wheelchair', -1.6, 7.4, 2.7); put('suitcase', -2.6, 7.1, 0.5, 0, OVER); put('wetfloor', 2.8, 5.1, 0.6); put('wetfloor', -4.6, -2.7, 2, 0, SIDE)
  put('rubbleBig', 9.6, 9.3, 1); put('rubbleSmall', 8.8, 10.4, 2); put('rubbleSmall', -9.4, -9.2, 0); put('branch', 3.1, -4.6, 1); put('branch', -3.6, 5.2, 2.4); put('twig', 1.2, 5.6, 0.4); put('twig', -5.8, -1, 1.4); put('dummyHeadless', 10.4, -12, 2.5, 1.08); put('dummyArm', 9.4, -11.4, 0.4); put('dummyBust', 12.4, -13.4, -0.6, 1.08); put('register', -12.2, 12, 1.2, 1.08); put('telly', -12.6, 13.4, 1.9, 1.08); put('stool', -10.9, 13.5, 0, 0, SIDE)
  put('bin', 12.9, 4.9, 0.3); put('trashbag', 13.6, 4.6, 1); put('trashbag', 13.4, 5.6, 2.1); put('bin', -13.1, -5.4, 2, 0, SIDE); put('payphone', -17.86, 9.2, Math.PI / 2, 1.15); put('payphone', -17.86, 10, Math.PI / 2, 1.15); put('extinguisher', 17.6, 7.3, -1.6); put('camera', 17.7, 5.4, -1.9, 4); put('camera', -17.7, -5.4, 1.2, 4)
  // Hanging off the edge of the upper deck, all the way round, and up the pillars
  const r = dice(77)
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + (r() - 0.5) * 0.2; if (r() < 0.8) put(r() < 0.45 ? 'vineLong' : 'vineShort', Math.cos(a) * (ROTUNDA.r - 0.06), Math.sin(a) * (ROTUNDA.r - 0.06), r() * 7, up + 0.02, undefined, 0.8 + r() * 0.5) }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + (r() - 0.5) * 0.4; put('vineLong', Math.cos(a) * (ROTUNDA.r - 0.1), Math.sin(a) * (ROTUNDA.r - 0.1), r() * 7, MALL.roof + 0.4, undefined, 0.9 + r() * 0.4) }
  for (const p of RING) if (r() < 0.75) put('vineLong', p.x * 0.965, p.z * 0.965, r() * 7, up - MALL.slab - r() * 0.6, undefined, 1.1)
  // North concourse: the ceiling came in, and people left in a hurry
  collapse(-4.8, -24.4, 0, 3); jungle(4.9, -31.5, 0, 69, 1.57); put('mallBench', -5.4, -31.2, 1.57); put('mallBench', 5.4, -23.3, -1.5); put('cart', 4.2, -26.2, 2.7); put('cart', -4.4, -34.8, 0.4, 0, SIDE); put('cart', 3, -20.4, 1.9); put('suitcase', 4.5, -23.8, 0.5); put('suitcase', -4.2, -20.7, 1.9, 0, BACK); put('heapSmall', -3.4, -21.3, 0.3)
  put('wetfloor', 1.7, -25.6, 0.9); put('chalkboard', 6.4, -21, -1.2); put('bin', -6.6, -26.1, 1.3); put('trashbag', -6.4, -25.2, 0.6); put('chair', 4.1, -38.4, 0.7); put('chair', 5.2, -39.1, 2.9); put('table', 4.7, -38, 0.3); put('chair', -5.3, -41, 1.1, 0, BACK); put('wheelchair', -4.3, -44.6, 0.9); collapse(4.4, -46.5, 0, 9); jungle(-5.1, -50.8, 0, 81, 1.5); put('mallBench', 0.4, -56.2, 0.1); put('trashbag', 3.6, -56.8, 1); put('trashbag', 4.2, -56.4, 2); put('carton', 3.2, -56.1, 0.4); put('dummyLegs', -1.9, -56.6, 0.4); put('rat', 2.4, -55.2, 2); put('payphone', -7.86, -38, 1.57, 1.15); put('dummy', -6.5, -46.4, 1.9)
  put('floorVine', 1.2, -53.4, 1); put('floorVine', -1.4, -19.6, 2.4); put('weed', 2.6, -33.4, 1); put('weed', -2.2, -29.1, 3); put('nettleSmall', 0.8, -41.4, 2); put('rubbleSmall', -1.3, -38.1, 1); put('rubbleSmall', 5.8, -54.6, 1.7)
  // South concourse: somebody lived here for a while afterwards
  jungle(-4.9, 25.2, 0, 93, 1.6); collapse(4.9, 34.6, 0, 15); put('sofa', -4.2, 38.4, 2.6); put('armchair', -5.9, 36.9, 1.3); put('chest', -4.9, 36.6, 0.3); put('can', -4.8, 36.5, 0, 0.45); put('can', -5, 36.8, 0, 0.45); put('boombox', -4.9, 36.3, 1.8, 0.45); put('suitcase', -6.3, 38.4, 1.4); put('heap', -3.6, 36.4, 0.7); put('bin', -3.2, 37.4, 0); put('cart', -2.9, 39, 1.2)
  put('mallBench', 5.3, 21.6, -1.6); put('mallBench', 5.5, 27.4, -1.5, 0, OVER); put('cart', -3.8, 20.3, 0.7); put('cart', 3.6, 29.6, 2.9, 0, SIDE); put('cart', 4.6, 30.2, 0.4); put('chalkboard', -6.2, 31, 1.3, 0, BACK); put('wetfloor', -2.1, 45.6, 0.4); put('dummyHeadless', 5.9, 40.2, -1.3); put('dummyArm', 5.1, 40.9, 2); put('handtruck', 5.8, 44.4, -0.9); put('carton', 5, 44.9, 0.3); put('carton', 5.4, 45.5, 1.1); put('carton', 5.1, 45.2, 0.7, 0.33)
  put('chair', -5, 43.8, 0.2); put('chair', -4, 44.9, -1.8, 0, SIDE); put('table', -5.2, 45, 1); jungle(4.8, 51.6, 0, 105, 1.5); collapse(-4.7, 53.2, 0, 27); put('trashbag', 1.2, 56.9, 1); put('trashbag', 0.4, 56.6, 0); put('trashbag', 0.8, 56.8, 2, 0.42); put('dummyBust', -2.4, 56.4, 2.8); put('rat', -0.6, 55.6, 1); put('extinguisher', -7.5, 48.6, 1.4); put('payphone', 7.86, 38, -1.57, 1.15); put('telly', 2.6, 55.8, 2.9)
  put('floorVine', 1.5, 20.1, 1); put('floorVine', -1, 32.4, 2); put('weed', 2.4, 38.6, 0); put('nettleSmall', -0.6, 24.3, 1); put('nettle', 2.2, 56.3, 1); put('weedSmall', -2.6, 49.2, 2); put('rubbleSmall', 0.6, 38.9, 0.6)
  // West hallway: nothing works and nobody comes down here
  collapse(-23.4, 1.4, 0, 39); put('mallBench', -28.6, -2.9, 0.05); put('mallBench', -33.8, 2.9, 3.1); put('cart', -30.7, 1.7, 0.8); put('wheelchair', -36.5, -1.6, 1.4); put('bin', -26.4, 3.2, 1); put('trashbag', -27.2, 3.3, 2); put('dummy', -44.6, 0.8, 1.57); put('dummyHeadless', -44.8, -0.9, 1.4); put('dummyBust', -44.4, 2.4, 1.8); collapse(-39.6, 1.8, 0, 51); jungle(-43.4, -2.8, 0, 117, 0.1); put('suitcase', -31.4, -1.8, 0.7, 0, OVER); put('wetfloor', -20.6, -1.7, 1.2); put('fusebox', -45.94, -2.9, 1.57, 1.6); put('weed', -25.4, -1.2, 1); put('weed', -34.8, 0.4, 2); put('duct', -36.8, 1.4, 0.7, 0.025, [0, 0.08])
  // East hallway: the food court end
  put('table', 23.6, -1.9, 0.3); put('chair', 22.7, -2.4, 0.9); put('chair', 24.5, -1.5, -1.9); put('chair', 23.4, -0.7, 2.9, 0, BACK); put('table', 27.8, 2, 1.2); put('chair', 27, 2.8, 2.4); put('chair', 28.8, 1.4, -0.8); put('chair', 29.4, 2.9, 0.3, 0, SIDE); put('table', 32.4, -1.7, 0.5, 0, [1.5, 0.4]); put('chair', 31.6, -2.8, 0.4); put('chair', 33.5, -0.8, -2, 0, OVER); put('crate', 35.6, 2.9, 0.3); put('crate', 35.6, 2.9, 0.6, 0.25); put('crate', 36.3, 3.1, 1.2); put('bin', 37.4, -3.2, 0.2); put('trashbag', 38, -3.1, 1); put('trashbag', 38.6, -3.3, 2); collapse(40.3, 1.6, 0, 63); jungle(20.6, 2.8, 0, 129, 0); put('cart', 42.6, -1.6, 2.2); put('mallBench', 44.8, 0.6, -1.57); put('rat', 37, -2.1, 1); put('floorVine', 30.4, 0.3, 1); put('weed', 25.8, 0.4, 2); put('wetfloor', 34.4, 0.8, 0.5)
  // Upstairs round the atrium
  jungle(-15.8, 0.8, up, 141, 1.57); jungle(15.9, -1.4, up, 153, 1.5); put('mallBench', -13.6, -9.2, 0.9, up); put('mallBench', 9.8, 14.2, -2.5, up); put('cart', 13.8, 9.4, 1.8, up); put('cart', -9.4, 14.6, 2.7, up, SIDE); collapse(-15.6, 13.8, up, 75); put('chair', 13.4, -8.8, 1, up); put('chair', 14.6, -9.6, 2.8, up); put('dummyBust', 16.8, -16.6, -2.4, up); put('dummy', 16, -17, -2.8, up); put('dummyHeadless', 17, -15.6, -1.8, up); put('bin', -16.9, -8.2, 0.3, up); put('trashbag', -16.6, -9.1, 1, up); put('payphone', 17.86, 9, -1.57, up + 1.15); put('floorVine', -12.6, 3.6, 1, up); put('floorVine', 12.7, -4.6, 2, up); put('floorVine', 2.1, 13.4, 0, up); put('floorVine', -4.4, -13, 1, up); put('weed', 6.4, -13.6, 1, up); put('weed', -11.2, 8.4, 2, up); put('suitcase', -8.9, 12.8, 0.4, up); put('camera', -17.7, 5.4, 2.1, up + 3.6)
  // Upstairs, north and south
  put('mallBench', -5.6, -26.4, 1.55, up); put('mallBench', 5.7, -44.4, -1.6, up, OVER); put('cart', 5.2, -34, 0.6, up); put('cart', -4.9, -47.2, 1.4, up); collapse(5.6, -27.4, up, 87); jungle(-1.4, -38.2, up, 165, 0.05); put('wheelchair', 5.4, -52.4, -1.2, up); put('bin', -6.7, -55.8, 0.4, up); put('trashbag', -5.9, -56.2, 1, up); put('sofa', 1.2, -56.4, 0.1, up); put('heap', -2, -55.8, 1, up); put('dummyLegs', 3.4, -56.4, 0.3, up); put('weed', -4.6, -33.6, 1, up); put('floorVine', -5.4, -42, 1, up); put('chair', 0.9, -20.4, 2, up); put('table', -0.6, -19.8, 0.4, up); put('chair', -1.8, -20.6, 0.9, up, BACK)
  collapse(-5.7, 30.8, up, 99); put('mallBench', 5.6, 32.2, -1.5, up); put('mallBench', -5.5, 45.4, 1.6, up); put('cart', -5.1, 24.6, 2, up); put('cart', 4.9, 50.6, 0.3, up, SIDE); jungle(0.8, 38.1, up, 177, 0.1); put('chair', 5.2, 25.2, 0.8, up); put('chair', 5.9, 26.4, 2, up, SIDE); put('handtruck', -5.9, 52.2, 1, up); put('carton', -5.2, 53, 0.3, up); put('carton', -5.6, 53.5, 1, up); put('bench', 1.6, 56.9, 3.1, up); put('dummy', -1.8, 56.6, 3.3, up); put('rat', 5.2, 44, 1, up); put('floorVine', 5, 38, 1, up); put('nettleSmall', -5.1, 38.6, 1, up); put('weed', 4.6, 56, 2, up); put('payphone', -7.86, 38, 1.57, up + 1.15)
  // Upstairs hallways
  collapse(-28.2, -1.5, up, 111); put('mallBench', -22.6, 2.9, 3.1, up); put('chair', -33, -2.6, 0.4, up); put('chair', -34, -2.9, 0.1, up); put('wheelchair', -42.8, 0.4, 1.57, up); jungle(-37.6, 2.7, up, 189, 0); put('trashbag', -44.9, 2.6, 0, up); put('trashbag', -44.4, 3.1, 1, up); put('cart', -25.4, 1.9, 1, up); put('duct', -31, 1.2, 0.5, up + 0.02, [0, 0.06]); put('weed', -40.2, -1.8, 2, up)
  collapse(35.8, 1.5, up, 123); put('mallBench', 25.2, -2.9, 0, up); put('mallBench', 41.4, 2.9, 3.2, up, OVER); put('cart', 30.6, -1.8, 2.6, up); put('dummyHeadless', 44.8, 0.2, -1.57, up); put('dummyArm', 43.6, 1.1, 0.6, up); jungle(28.4, 2.8, up, 201, 0); put('bin', 38.6, -3.2, 1, up); put('trashbag', 39.4, -3.2, 1, up); put('suitcase', 22.2, 1.8, 0.4, up, OVER); put('weed', 33.2, -0.4, 1, up); put('telly', 44.2, -3, -1.2, up)
  // Ducts and cables that never got covered up again, and creepers up the end walls
  for (const [x, z, yaw, y] of [[-5, -28, 0, 4.3], [-5, -29.8, 0, 4.3], [5.2, 42, 0, 4.3], [5.2, 43.8, 0, 4.3], [-32, 2.6, 1.57, 4.3], [-33.8, 2.6, 1.57, 4.3], [27, -2.7, 1.57, 9.3], [28.8, -2.7, 1.57, 9.3], [14.8, -8, 0.4, 9.3]]) put('duct', x, z, yaw, y)
  put('wallVine', 17.86, 11.4, -1.57, 0); put('wallVine', -17.86, -11, 1.57, 0); put('wallVine', 12.4, 17.86, 3.14, 0); put('wallVine', -12.6, -17.86, 0, 0); put('wallVine', -17.86, 11.6, 1.57, up); put('wallVine', 12.2, -17.86, 0, up); put('wallVine', -5.4, 57.8, 3.14, 0); put('wallVine', 5.2, -57.8, 0, up); put('wallVine', 45.86, -1, -1.57, 0)
  // And a bit of everything that never got swept up
  const mess = dice(4242)
  for (let i = 0; i < 230; i++) {
    const y = mess() < 0.45 ? up : 0, hall = mess() < 0.4, x = hall ? (HALL + mess() * 27) * (mess() < 0.5 ? -1 : 1) : (mess() - 0.5) * 15, z = hall ? (mess() - 0.5) * 7.2 : (mess() < 0.25 ? mess() * 17 : HALL + mess() * 39) * (mess() < 0.5 ? -1 : 1)
    if (deckUnder(x, y + 0.5, z) !== y || !y && Math.hypot(x, z) < PLINTH.r + 0.5) continue
    put((['ceilingTile', 'ceilingTile', 'ceilingTileBroken', 'rubbleSmall', 'weed', 'weedSmall', 'can', 'twig', 'can', 'fernSmall'] as const)[Math.floor(mess() * 10)], x, z, mess() * 7, y)
  }
  // Weeds have come up through the cracks, thickest where the moon gets in, and round the foot of every pillar
  const green = dice(909), GREEN = ['weed', 'weed', 'weedSmall', 'nettleSmall', 'fernSmall', 'shrubSmall', 'fern'] as const
  for (let i = 0; i < 150; i++) {
    const near = i < 60, a = green() * 7, d = 4.4 + green() ** 0.7 * 9, x = near ? Math.cos(a) * d : (green() - 0.5) * 14.6, z = near ? Math.sin(a) * d : (HALL + green() * 38) * (green() < 0.5 ? -1 : 1), y = !near && green() < 0.3 ? up : 0
    if (deckUnder(x, y + 0.5, z) !== y || Math.abs(x) < 3.2 && ESCALATORS.some(e => z > Math.min(e.foot, e.head) - 0.6 && z < Math.max(e.foot, e.head) + 0.6)) continue
    put(GREEN[Math.floor(green() * GREEN.length)], x, z, green() * 7, y, undefined, 0.8 + green() * 0.6)
  }
  for (const p of RING) for (let i = 0; i < 2; i++) { const a = green() * 7; put(i ? 'fernSmall' : 'nettleSmall', p.x + Math.cos(a) * 0.72, p.z + Math.sin(a) * 0.72, green() * 7) }
  return out
}

// ---- Light -------------------------------------------------------------------------------------
const LIT_BACKS = [1, 6, 13, 20, 24, 29, 33, 40, 47, 52, 9, 36, 43]
/** Whatever is still on the emergency circuit. Colours are of old tubes and old bulbs, not of anything anybody chose. */
export const LAMPS: Lamp[] = [
  // Pointed at Mr. Peanut, and still working after all this time
  { x: 5.2, y: 4.5, z: 10.4, colour: '#ffdba8', power: 26, kind: 'spot', flicker: 0 }, { x: -9.8, y: 4.5, z: 6.2, colour: '#ffd9a6', power: 13, kind: 'spot', flicker: 0 },
  ...([[-4.6, -21.4, 0, 0], [4.8, -36.6, 0, 0.6], [-4.6, -43.2, 0, 0], [4.4, -52.6, 0, 0], [4.7, 24.6, 0, 0], [-4.8, 33.4, 0, 0.7], [4.7, 45.8, 0, 0], [-4.6, 50.2, 0, 0], [-20.4, 0, 0, 0.5], [-31.6, 0, 0, 0], [-42.4, 0, 0, 0.8], [21.8, 0, 0, 0], [32, 0, 0, 0.6], [42.8, 0, 0, 0], [13.4, 11.8, 0, 0], [-13.8, -11, 0, 0], [12.6, -10.8, 0, 0.5],
    [-5.4, -31, 1, 0], [5.4, -22.6, 1, 0.5], [5.4, -48, 1, 0], [-5.4, 27, 1, 0], [5.4, 40, 1, 0.6], [-5.4, 49.6, 1, 0], [-24.2, 0, 1, 0], [-39.4, 0, 1, 0.5], [24.8, 0, 1, 0.7], [38.6, 0, 1, 0], [-14.8, 9.4, 1, 0], [14.9, -10, 1, 0]] as const).map(([x, z, deck, flicker]): Lamp => ({ x, z, y: (deck ? MALL.roof : MALL.upper - MALL.slab) - 0.12, colour: '#d5e2cf', power: 7.5, kind: 'tube', flicker, yaw: Math.abs(x) > HALL ? Math.PI / 2 : 0 })),
  ...([[0, -57.7, 0, 0], [0, 57.7, 0, Math.PI], [-45.7, 0, 0, Math.PI / 2], [45.7, 0, 0, -Math.PI / 2], [0, -57.7, 1, 0], [0, 57.7, 1, Math.PI], [-45.7, 0, 1, Math.PI / 2], [45.7, 0, 1, -Math.PI / 2]] as const).map(([x, z, deck, yaw]): Lamp => ({ x, z, y: (deck ? MALL.upper : 0) + 3.6, colour: '#d8412c', power: 1.6, kind: 'exit', flicker: 0, yaw })),
  // A bulb left on in the back of somewhere
  ...LIT_BACKS.map((i, n): Lamp => ({ ...inShop(SHOPS[i], 8 + n % 3, n % 2 ? 1.2 : -1.4), y: floorOf(SHOPS[i]) + 2.9, colour: '#ffb877', power: 3.4, kind: 'bare', flicker: n % 4 === 3 ? 0.6 : 0 })),
  // Most of the others have something hanging on somewhere. One in five has nothing at all.
  ...SHOPS.flatMap((s, i): Lamp[] => LIT_BACKS.includes(i) || i % 5 === 3 ? [] : i % 2 ? [{ ...inShop(s, 5.6 + i % 3 * 1.4, i % 4 - 1.5), y: floorOf(s) + 2.9, colour: ['#ffb877', '#ffc890', '#f2b27c'][i % 3], power: 1.9, kind: 'bare', flicker: i % 11 === 4 ? 0.6 : 0 }] : [{ ...inShop(s, 6.4 + i % 3, i % 4 - 1), y: floorOf(s) + MALL.upper - MALL.slab - 0.12, colour: '#cfdccb', power: 3.1, kind: 'tube', flicker: i % 7 === 2 ? 0.7 : 0, yaw: s.ix ? Math.PI / 2 : 0 }]),
  ...SHOPS.flatMap((s): Lamp[] => s.lit ? [{ ...inShop(s, -0.35, 0), y: floorOf(s) + 3.8, colour: '#ffdca6', power: 3.2, kind: 'sign', flicker: s.lit < 1 ? 1 - s.lit : 0 }] : []),
]
/** The way moonlight is going when it comes through the dome */
export const MOONBEAM = new Vector3(0.34, -1, 0.2).normalize()

const shops = buildShops(), shell = buildShell()
export const mallProps: Prop[] = [...shops.props, ...dressMall(), ...LAMPS.flatMap((l): Prop[] => l.kind === 'tube' ? [{ sheet: 'mall', k: 'tubelight', x: l.x, y: l.y + 0.1, z: l.z, yaw: (l.yaw ?? 0) + Math.PI / 2, size: 1.6 }] : [])]
export const mallPlanes: Plane[] = [...shell.planes, ...shops.planes]
export const mallBlocks: Block[] = [...shell.blocks, ...shops.blocks]

// ---- The beach shop ----------------------------------------------------------------------------
/** Where a match can be held */
export const VENUE_IDS = ['mall', 'silo', 'arcade', 'liner', 'park', 'warzone', 'laboratory', 'stripmall', 'wildwest', 'manor'] as const
export type Venue = typeof VENUE_IDS[number]
export const isVenue = (value: unknown): value is Venue => VENUE_IDS.some(id => id === value)
/** What each is called, and how it is spoken of: "Enjoy ..." */
export const VENUES: Record<Venue, { name: string; the: string }> = { mall: { name: 'Abandoned Mall', the: 'the shops' }, silo: { name: 'Missile Silo', the: 'the view down' }, liner: { name: 'Sunken Liner', the: 'the sea air' }, park: { name: 'Abandoned Waterpark', the: 'the slides' }, warzone: { name: 'War Zone', the: 'the peace and quiet' }, arcade: { name: 'Last Quarter Arcade', the: 'the high scores' }, laboratory: { name: 'The Laboratory', the: 'the experiment' }, stripmall: { name: 'Midnight Strip Mall', the: 'the late opening' }, wildwest: { name: 'Small Mercy', the: 'the fresh air' }, manor: { name: "Abaddon's Evil Manor Castle", the: 'the hospitality' } }
/** Four stands, and the maps that take turns on three of them. Whatever a stand is showing is what can be voted for. The last one always has the castle on it: nobody has managed to take it down. */
export const STANDS: readonly { x: number; venue: Venue }[] = [{ x: -3, venue: 'mall' }, { x: 0, venue: 'silo' }, { x: 3, venue: 'liner' }, { x: 5.45, venue: 'manor' }]
const TURNS: readonly (readonly Venue[])[] = [['mall', 'arcade'], ['wildwest', 'silo', 'warzone', 'laboratory'], ['stripmall', 'liner', 'park'], ['manor']]
/** Which stand the frontier, the silo, the war and the laboratory have between them, and which the shops, the liner and the waterpark do */
export const CONTESTED = 1, SHARED = 2
/** Two turns, four turns and three turns come round again after twelve */
const OFFERED = Array.from({ length: 12 }, (_, round) => STANDS.map((s, i) => ({ ...s, venue: TURNS[i][round % TURNS[i].length] })))
/** What is on the stands, going by how many matches have been played */
export const standsNow = (rounds: number): typeof STANDS => OFFERED[Math.abs(Math.trunc(rounds)) % OFFERED.length] ?? OFFERED[0]
export const onOffer = (venue: Venue, rounds: number) => standsNow(rounds).some(s => s.venue === venue)
export const STAND_Z = WAITING.z - 3.5
/** Openings in its walls, in metres from the middle of the room: which wall, from where to where, and how high */
export const OPENINGS = [{ wall: 'x', from: -4.1, to: -0.9, low: 0.95, high: 2.75 }, { wall: 'x', from: 0.3, to: 4.3, low: 0.95, high: 2.75 }, { wall: 'Z', from: -4.9, to: -1.7, low: 0, high: 2.6 }, { wall: 'Z', from: -0.4, to: 5.6, low: 1.12, high: 2.6 }] as const
/** Boards standing in a row under the first window, from the middle of the room, and how high the ones along the other wall hang */
export const RACK = { x: -6.1, from: -3.65, gap: 0.5, count: 6 } as const, WALL_BOARDS = [0.3, 0.86, 1.42] as const
export const SUNBEAM = new Vector3(0.74, -0.52, -0.46).normalize()
function buildWaiting() {
  const { x, z, hx, hz, height } = WAITING, blocks: Block[] = [], planes: Plane[] = [], props: Prop[] = []
  const wall = (side: 'x' | 'X' | 'z' | 'Z') => {
    const along = side === 'x' || side === 'X' ? hz : hx, s = side === 'x' || side === 'z' ? -1 : 1, holes = OPENINGS.filter(o => o.wall === side)
    const put = (a: number, b: number, bottom: number, top: number, skin: Skin = 'bamboo', thick = 0.16, proud = 0) => blocks.push(side === 'x' || side === 'X' ? box(skin, '#ffffff', Math.min(x + s * (hx - proud), x + s * (hx + thick)), Math.max(x + s * (hx - proud), x + s * (hx + thick)), z + a, z + b, bottom, top) : box(skin, '#ffffff', x + a, x + b, Math.min(z + s * (hz - proud), z + s * (hz + thick)), Math.max(z + s * (hz - proud), z + s * (hz + thick)), bottom, top))
    let from: number = -along
    for (const hole of [...holes].sort((a, b) => a.from - b.from)) {
      put(from, hole.from, 0, height); if (hole.low) put(hole.from, hole.to, 0, hole.low); put(hole.from, hole.to, hole.high, height)
      // Rough posts and a sill round each
      for (const at of [hole.from, hole.to]) put(at - 0.07, at + 0.07, hole.low, hole.high, 'plank', 0.18, 0.05)
      put(hole.from - 0.12, hole.to + 0.12, hole.high - 0.02, hole.high + 0.12, 'plank', 0.18, 0.06); if (hole.low) put(hole.from - 0.12, hole.to + 0.12, hole.low - 0.1, hole.low + 0.02, 'plank', 0.24, 0.12)
      from = hole.to
    }
    put(from, along, 0, height)
  }
  for (const side of ['x', 'X', 'z', 'Z'] as const) wall(side)
  planes.push({ skin: 'deck', tint: '#ffffff', x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y: 0 }, { skin: 'cane', tint: '#ffffff', x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y: height, down: true })
  // Beams, corner posts and a skirting of old boards
  for (const at of [-4.6, -1.6, 1.6, 4.6]) blocks.push(box('plank', '#d8c4a8', x + at - 0.08, x + at + 0.08, z - hz, z + hz, height - 0.24, height))
  blocks.push(box('plank', '#c9b496', x - hx, x + hx, z - 0.1, z + 0.1, height - 0.4, height - 0.22))
  for (const a of [-1, 1]) for (const b of [-1, 1]) blocks.push(drum('cane', '#e8d4b0', x + a * (hx - 0.12), z + b * (hz - 0.12), 0.13, 0, height))
  // The tiki bar along the far side: bamboo front, a slab of driftwood on top, thatch over it
  blocks.push(box('cane', '#ffffff', x + 0.2, x + 5.4, z + 3.2, z + 3.75, 0, 1.02), box('wood', '#e0b684', x + 0, x + 5.6, z + 3.05, z + 3.85, 1.02, 1.1))
  for (const at of [0.15, 5.45]) blocks.push(drum('cane', '#e8d4b0', x + at, z + 3.2, 0.07, 1.1, 2.62))
  blocks.push(box('thatch', '#ffffff', x - 0.3, x + 5.9, z + 2.75, z + 4.1, 2.56, 2.86))
  // A back shelf beside it, and under one window a step for the boards to stand on, with a bar behind for them to lean on
  blocks.push(box('painted', '#ffffff', x - hx, x - hx + 0.45, z - 0.55, z + 0.2, 0, 1), box('plank', '#e8d4b4', x - hx, x + RACK.x + 0.42, z + RACK.from - 0.35, z + RACK.from + (RACK.count - 1) * RACK.gap + 0.4, 0, 0.12), box('cane', '#e8d4b0', x + RACK.x - 0.42, x + RACK.x - 0.34, z + RACK.from - 0.35, z + RACK.from + (RACK.count - 1) * RACK.gap + 0.4, 1.12, 1.2))
  // Two pegs for each board on the other wall, and two trestles with one that somebody is still fixing
  for (const y of WALL_BOARDS) for (const at of [0.62, 1.8]) blocks.push({ ...box('plank', '#d8c4a8', x + hx - 0.26, x + hx, z + at - 0.035, z + at + 0.035, y - 0.07, y), handsPass: true })
  for (const at of [-4.95, -3.75]) blocks.push(box('plank', '#d8c4a8', x + at - 0.035, x + at + 0.035, z + 1.18, z + 1.82, 0.76, 0.84), box('plank', '#cbb594', x + at - 0.03, x + at + 0.03, z + 1.24, z + 1.31, 0, 0.76), box('plank', '#cbb594', x + at - 0.03, x + at + 0.03, z + 1.69, z + 1.76, 0, 0.76))
  for (const stand of STANDS.slice(0, 3)) blocks.push({ ...drum('cane', '#f0dcb8', stand.x, STAND_Z, 0.3, 0, 0.66), handsPass: true }, { ...box('wood', '#d9ad7c', stand.x - 0.46, stand.x + 0.46, STAND_Z - 0.3, STAND_Z + 0.3, 0.66, 0.72), handsPass: true })
  const put = (k: PropKind, px: number, pz: number, yaw = 0, y = 0, tip?: readonly [number, number], size?: number) => props.push({ sheet: 'beach', k, x: x + px, y, z: z + pz, yaw, ...(tip && { tip }), ...(size && { size }) })
  put('palm', -6.1, 4.5, 0.6); put('palm', 6.3, -4.4, 2.2, 0, undefined, 1.05); put('aroid', -6.3, -4.6, 1); put('aroid', -5.1, 5, 2.4, 0, undefined, 0.9); put('aroid', 6.4, 4.7, 3); put('calathea', -5.9, 3.5, 0.6); put('calathea', 5.6, -5, 1.8); put('anthurium', -6.76, -0.18, 1.4, 1); put('planter', -6.6, 2.1, 1.57); put('calathea', -6.6, 2, 0, 0.34); put('calathea', -6.6, 2.5, 2, 0.34, undefined, 0.8)
  put('boardA', -4.6, -5.28, 0.06, 0, [-0.1, 0]); put('boardB', -5.25, -5.24, -0.06, 0, [-0.12, 0.03], 1.04); put('boardC', 4.35, -5.27, 0.05, 0, [-0.1, 0]); put('boardA', 4.98, -5.26, -0.05, 0, [-0.11, -0.02], 0.96); put('boardB', 5.62, -5.24, 0.1, 0, [-0.12, -0.04], 1.03)
  for (let i = 0; i < RACK.count; i++) put((['boardB', 'boardC', 'boardA'] as const)[i % 3], RACK.x, RACK.from + i * RACK.gap, 0.92 + (i * 3 % 4) * 0.03, 0.12, [-0.13, 0], 0.94 + (i * 5 % 4) * 0.04)
  WALL_BOARDS.forEach((y, i) => put((['boardA', 'boardB', 'boardC'] as const)[i], hx - 0.13, 2.26, -Math.PI / 2, y, [-0.05, Math.PI / 2]))
  // One across the trestles, and two that did not fit anywhere else
  put('boardC', -3.32, 1.5, Math.PI / 2, 0.7, [-Math.PI / 2, 0]); put('boardB', -3.7, 1.2, 0.12, 2.86, [-Math.PI / 2, 0]); put('boardA', 3.75, 1.15, -0.16, 2.86, [-Math.PI / 2, 0]); put('tiki', 1.75, -5.05, 0.05); put('tiki', -1.75, -5.05, -0.08, 0, undefined, 1.03); put('tiki', -1.3, 5.1, 3, 0, undefined, 0.9)
  put('barstool', 1, 2.5, 0.3); put('barstool', 2.1, 2.45, 1.2); put('barstool', 3.3, 2.6, 2); put('barstool', 4.6, 2.4, 0.8); put('footstool', -2.9, 2.2, 1.1); put('bench', -4.1, 3.2, 2.7)
  put('register', 0.8, 3.45, 3, 1.1); put('boombox', 4.9, 3.5, -2.8, 1.1); put('bananas', 2.6, 3.4, 0.6, 1.1); put('bowl', 2.6, 3.4, 0, 1.1, undefined, 1.35); put('shell', 1.8, 3.3, 2.6, 1.1); put('lantern', 4.1, 3.6, 0.4, 1.1); put('hat', 3.4, 3.35, 0.6, 1.1)
  put('shark', 1.35, 3.6, 2.9, 1.1, undefined, 0.8); put('basket', 6.6, -1.35, 1.5); put('suitcase', 6.6, 3.55, -1.5); put('cooler', 6.55, -0.45, -1.57)
  put('pillowA', -4, 3.1, 2.6, 0.45, undefined, 0.8); put('crate', 5.9, 3.6, 0.2); put('crate', 5.9, 3.6, 0.5, 0.25); put('chair', -5.35, -0.35, 1.2); put('lifebuoy', -6.94, -4.75, 1.57, 1.9, undefined, 0.8); put('jacket', 6.93, 3.6, -1.57, 1.8); put('jacket', 6.93, 4.5, -1.57, 1.76)
  put('fan', 0, 0.9, 0, height); put('pendant', -3, -2, 0, height, undefined, 0.8); put('pendant', 3, -2, 1, height, undefined, 0.8); put('vineLong', -6.76, 4.7, 0, height); put('vineShort', -6.82, -0.7, 1, height, undefined, 0.8); put('vineShort', -1.6, 5.3, 0, 2.7); put('vineLong', -5, 5.3, 2, 2.75, undefined, 0.7); put('vineShort', 5.7, 5.3, 1, 2.75); put('vineShort', -0.2, 3, 0, 2.6, undefined, 0.6); put('vineShort', 5.8, 2.9, 2, 2.6, undefined, 0.8)
  return { blocks, planes, props }
}
const waiting = buildWaiting()
export const waitingBlocks = waiting.blocks, waitingPlanes = waiting.planes, waitingProps = waiting.props
/** Keeps people in where the wall has a hole in it */
const PANES: Solid[] = [...STANDS.slice(3).map((s): Solid => ({ x: s.x, z: STAND_Z, hx: 0.46, hz: 0.3, bottom: 0, top: 0.72, handsPass: true })), ...OPENINGS.map(o => o.wall === 'x' ? { x: WAITING.x - WAITING.hx - 0.1, z: WAITING.z + (o.from + o.to) / 2, hx: 0.1, hz: (o.to - o.from) / 2, bottom: o.low, top: WAITING.height } : { x: WAITING.x + (o.from + o.to) / 2, z: WAITING.z + WAITING.hz + 0.1, hx: (o.to - o.from) / 2, hz: 0.1, bottom: o.low, top: WAITING.height })]

// ---- Bumping into it ---------------------------------------------------------------------------
/** Which of the places somebody is in: here, the silo (`inSilo`), the liner (`inLiner`), the waterpark (`inPark`), the arcade (`inArcade`), the war (`inWarzone`), the laboratory (`inLaboratory`), the strip mall (`inStreet`), the frontier (`inWest`), the sandbox (`inSandbox`), or the mall */
export function isWaiting(z: number) { return z > 100 }
/** A thousand solid things is too many to ask about every one of them for every hand. Each square of the map knows its own. */
const CELL = 4, REACH = 2.2
const grid = new Map<number, Solid[]>(), cell = (x: number, z: number) => Math.floor(x / CELL + 64) * 256 + Math.floor(z / CELL + 64)
export const mallSolids: Solid[] = [...mallBlocks, ...solidProps(mallProps)], waitingSolids: Solid[] = [...waitingBlocks, ...PANES, ...solidProps(waitingProps)]
for (const s of [...mallSolids, ...waitingSolids]) {
  const turned = s.yaw ? Math.hypot(s.hx, s.hz) : 0, hx = (turned || s.hx) + REACH, hz = (turned || s.hz) + REACH
  for (let x = Math.floor((s.x - hx) / CELL); x <= Math.floor((s.x + hx) / CELL); x++) for (let z = Math.floor((s.z - hz) / CELL); z <= Math.floor((s.z + hz) / CELL); z++) { const k = cell(x * CELL + 0.5, z * CELL + 0.5); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(s) }
}
const NONE: Solid[] = [], near = (at: { x: number; z: number }) => grid.get(cell(at.x, at.z)) ?? NONE
const HAND = 0.12, underDome = (x: number, z: number) => Math.hypot(x, z) < ROTUNDA.r
export function mallContact(point: Vector3): Vector3 | null {
  if (inSilo(point.z)) return siloContact(point)
  if (inLiner(point.z)) return linerContact(point)
  if (inPark(point.z)) return parkContact(point)
  if (inArcade(point.z)) return arcadeContact(point)
  if (inWarzone(point.z)) return warzoneContact(point)
  if (inLaboratory(point.z)) return laboratoryContact(point)
  if (inStreet(point.z)) return stripmallContact(point)
  if (inWest(point.z)) return wildwestContact(point)
  if (inManor(point.z)) return manorContact(point)
  if (inSandbox(point.z)) return sandboxContact(point)
  if (point.y < HAND) return new Vector3(0, 1, 0)
  if (point.y > (isWaiting(point.z) ? WAITING.height : MALL.roof) - HAND && !underDome(point.x, point.z)) return new Vector3(0, -1, 0)
  return solidContact(point, near(point))
}
export const mallFloor = (position: Vector3) => inSilo(position.z) ? siloFloor(position) : inLiner(position.z) ? linerFloor(position) : inPark(position.z) ? parkFloor(position) : inArcade(position.z) ? arcadeFloor(position) : inWarzone(position.z) ? warzoneFloor(position) : inLaboratory(position.z) ? laboratoryFloor(position) : inStreet(position.z) ? stripmallFloor(position) : inWest(position.z) ? wildwestFloor(position) : inManor(position.z) ? manorFloor(position) : inSandbox(position.z) ? sandboxFloor(position) : Math.max(0, solidFloor(position, position.y, near(position)))
export function collideMall(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  if (inSilo(previous.z)) return collideSilo(position, previous, velocity, height, radius)
  if (inLiner(previous.z)) return collideLiner(position, previous, velocity, height, radius)
  if (inPark(previous.z)) return collidePark(position, previous, velocity, height, radius)
  if (inArcade(previous.z)) return collideArcade(position, previous, velocity, height, radius)
  if (inWarzone(previous.z)) return collideWarzone(position, previous, velocity, height, radius)
  if (inLaboratory(previous.z)) return collideLaboratory(position, previous, velocity, height, radius)
  if (inStreet(previous.z)) return collideStripmall(position, previous, velocity, height, radius)
  if (inWest(previous.z)) return collideWildwest(position, previous, velocity, height, radius)
  if (inManor(previous.z)) return collideManor(position, previous, velocity, height, radius)
  if (inSandbox(previous.z)) return collideSandbox(position, previous, velocity, height, radius)
  // Nothing gets out through a corner, however fast it was thrown
  const shop = isWaiting(previous.z), { x, z, hx, hz } = shop ? WAITING : { x: 0, z: 0, hx: MALL.x, hz: MALL.z }, roof = shop ? WAITING.height : MALL.roof
  position.x = MathUtils.clamp(position.x, x - hx + radius, x + hx - radius); position.z = MathUtils.clamp(position.z, z - hz + radius, z + hz - radius)
  if (position.y > roof - height) { position.y = roof - height; velocity.y = Math.min(0, velocity.y) }
  return Math.max(0, collideSolids(position, previous, velocity, near(previous), height, radius).floor)
}
/** Which deck something falling here will land on. Rough, but quick enough to ask for every drop of blood. */
export function deckUnder(x: number, y: number, z: number) {
  if (inSilo(z)) return siloDeck(x, y, z)
  if (inLiner(z)) return linerDeck(x, y, z)
  if (inPark(z)) return parkDeck(x, y, z)
  if (inArcade(z)) return arcadeDeck(x, y, z)
  if (inWarzone(z)) return warzoneDeck(x, y, z)
  if (inLaboratory(z)) return laboratoryDeck(x, y, z)
  if (inStreet(z)) return stripmallDeck(x, y, z)
  if (inWest(z)) return wildwestDeck(x, y, z)
  if (inManor(z)) return manorDeck(x, y, z)
  if (inSandbox(z)) return sandboxDeck(x, y, z)
  // From inside the slab still counts, for whatever fell a little way in before anybody looked
  if (y < MALL.upper - MALL.slab || isWaiting(z) || Math.hypot(x, z) < ROTUNDA.r) return 0
  const far = Math.abs(z)
  return Math.abs(x) < WELL && WELLS.some(([a, b]) => far > a && far < b) ? 0 : MALL.upper
}

// ---- Where a match starts ----------------------------------------------------------------------
/** One place just inside the door of everywhere that is open, and one at each end of each deck. Everybody faces the middle. */
export const SPAWNS: Spot[] = [
  ...SHOPS.filter(s => !s.shut).map(s => ({ ...inShop(s, 1.7, 0), y: floorOf(s), yaw: Math.atan2(s.ix, s.iz) })),
  ...[0, MALL.upper].flatMap(y => [-1, 1].map(s => ({ x: 0, y, z: s * (y ? 21.3 : 54.6), yaw: s > 0 ? 0 : Math.PI }))),
]
/** Everywhere a match can start, by where it is held. A roster gives places in one of these. */
export const spawnsOf = (venue: Venue) => venue === 'silo' ? SILO_SPAWNS : venue === 'liner' ? LINER_SPAWNS : venue === 'park' ? PARK_SPAWNS : venue === 'arcade' ? ARCADE_SPAWNS : venue === 'warzone' ? WARZONE_SPAWNS : venue === 'laboratory' ? LAB_SPAWNS : venue === 'stripmall' ? STRIPMALL_SPAWNS : venue === 'wildwest' ? WEST_SPAWNS : venue === 'manor' ? MANOR_SPAWNS : SPAWNS
/** How far it is from one to the other for somebody on foot: another deck is a long way round */
export const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) * 2.4
const gaps = new Map<readonly Spot[], number[][]>()
/** Picks places for this many players so the two closest are as far apart as they can be made. Gives back places in `spots`, in no particular order. */
export function spreadOut(count: number, random: () => number = Math.random, spots: readonly Spot[] = SPAWNS): number[] {
  const wanted = Math.min(count, spots.length)
  if (wanted < 1) return []
  let best: number[] = [], most = -1
  const far = gaps.get(spots) ?? spots.map(a => spots.map(b => apart(a, b))), gap = (a: number, b: number) => far[a][b], closest = (places: readonly number[]) => { let least = Infinity; places.forEach((a, i) => { for (let j = i + 1; j < places.length; j++) least = Math.min(least, gap(a, places[j])) }); return least }
  gaps.set(spots, far)
  // Plenty of arrangements are equally good; take any of them, so nobody learns where the Monster starts
  const offer = (places: number[], least: number) => { if (!best.length || least > most + 1e-6 || least > most - 1e-6 && random() < 0.4) { best = places; most = Math.max(most, least) } }
  if (wanted <= 4) {
    // Few enough to try every arrangement there is
    const pick = (places: number[], from: number, least: number) => {
      if (places.length === wanted) return offer(places, least)
      for (let i = from; i < spots.length; i++) { const now = places.reduce((l, p) => Math.min(l, gap(p, i)), least); if (now >= most - 1e-6) pick([...places, i], i + 1, now) }
    }
    pick([], 0, Infinity)
  } else for (let first = 0; first < spots.length; first++) {
    const chosen = [first], near = [...far[first]]
    while (chosen.length < wanted) {
      let next = -1
      near.forEach((d, i) => { if (!chosen.includes(i) && (next < 0 || d > near[next])) next = i })
      chosen.push(next); near.forEach((d, i) => { near[i] = Math.min(d, gap(next, i)) })
    }
    // Then move people one at a time for as long as that helps. Only somebody in the closest pair is worth moving.
    for (let better = true; better;) {
      better = false
      for (let k = 0; k < wanted; k++) {
        const others = chosen.filter((_, j) => j !== k), now = closest(chosen), rest = closest(others)
        if (rest <= now + 1e-6) continue
        let to = chosen[k], most = now
        spots.forEach((_, i) => { if (others.includes(i)) return; const least = Math.min(rest, ...others.map(o => gap(o, i))); if (least > most + 1e-6) { most = least; to = i } })
        if (to !== chosen[k]) { chosen[k] = to; better = true }
      }
    }
    offer(chosen, closest(chosen))
  }
  for (let i = best.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [best[i], best[j]] = [best[j], best[i]] }
  return best
}
/** How many places at the front of each list are the Monster's, and the rest of the list */
const STARTS = { silo: { deep: SILO_DEEP, high: SILO_SPAWNS.slice(SILO_DEEP) }, liner: { deep: LINER_DEEP, high: LINER_SPAWNS.slice(LINER_DEEP) }, park: { deep: PARK_DEEP, high: PARK_SPAWNS.slice(PARK_DEEP) }, arcade: { deep: ARCADE_DEEP, high: ARCADE_SPAWNS.slice(ARCADE_DEEP) }, warzone: { deep: WARZONE_DEEP, high: WARZONE_SPAWNS.slice(WARZONE_DEEP) }, laboratory: { deep: LAB_DEEP, high: LAB_SPAWNS.slice(LAB_DEEP) }, stripmall: { deep: STRIPMALL_DEEP, high: STRIPMALL_SPAWNS.slice(STRIPMALL_DEEP) }, wildwest: { deep: WEST_DEEP, high: WEST_SPAWNS.slice(WEST_DEEP) }, manor: { deep: MANOR_DEEP, high: MANOR_SPAWNS.slice(MANOR_DEEP) } }
/**
 * Where everybody starts: a place for each of `count` people, the one at `monster` as far from the rest as the map goes. In the
 * silo that is the bottom of the exhaust tunnels, with everybody else at the top of the shaft. On the liner it is
 * the flooded end of the boiler room, with everybody else up by the bridge or at the top of the grand staircase. At the
 * waterpark it is the showers, with everybody else up the slide tower or at the far end of the wave pool. At the arcade it is
 * the workshop he was built in, with everybody else over on the far side of the machines. In the laboratory it is the tank it was
 * kept in, or under the stairs beside it, with everybody else in the rooms round the outside. Downtown it is
 * over the crossing, round the back, or on a roof across the road, with everybody else in and out of the shops. In Small Mercy
 * it is down the mine, or out in the canyon, with everybody else indoors and hoping. In the castle it is in front of the throne, at
 * the altar, or at the head of the table, with everybody else shown to their rooms.
 */
export function startingPlaces(count: number, monster: number | null, venue: Venue, random: () => number = Math.random): number[] {
  if (venue === 'mall') return spreadOut(count, random)
  const { deep, high } = STARTS[venue], above = spreadOut(monster === null ? count : count - 1, random, high).map(i => i + deep)
  if (monster !== null) above.splice(monster, 0, Math.floor(random() * deep))
  return above
}
export const waitingSpot = (index: number): Spot => ({ x: WAITING.x - 2.4 + index % 4 * 1.3, y: 0, z: WAITING.z - 1.2 + Math.floor(index / 4) % 3 * 0.95, yaw: 0 })
