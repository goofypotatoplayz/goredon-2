import { Vector3 } from 'three'
import { box, drum, propBox, solidProps, type Block, type Lamp, type Plane, type Prop, type PropKind, type Skin, type Spot } from './blocks'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, solidGrid, type Solid } from './solids'

/**
 * THE SUNKEN LINER. A hundred and twenty metres of 1911, going down by the stern and leaning to starboard, and it has been
 * going down for a very long time. It is on the same map as the mall and the silo, further north than both. Everything in
 * here is measured from the middle of the ship: +z is the stern, -z the bow, and y starts at the boiler room floor.
 *
 * The ship is the thing that is level. The sea, the rain and everything hanging lean over instead, which comes to the same
 * and lets people stand up in it.
 */
export const LINER = { x: 0, z: -420, /** Half of how wide she is */ beam: 10, bow: -66, stern: 59 } as const
/** The decks, from the bottom up */
export const DECK = { tank: 0, d: 8, c: 12.5, a: 17, boat: 21.5 } as const
/** How far the sea climbs for every metre to starboard, and for every metre aft */
export const LEAN = { x: 0.06, z: 0.045 } as const
/** The way anything hanging in here hangs */
export const PLUMB = new Vector3(LEAN.x, -1, LEAN.z).normalize()
/** Which way moonlight is going, when there is any, and which way lightning comes in from most of the time */
export const LINER_BEAM = new Vector3(0.3, -1, 0.34).normalize(), FLASH_BEAM = new Vector3(0.62, -0.7, -0.28).normalize()
export const inLiner = (z: number) => z < -300 && z > -540
/** The skylight over the grand staircase */
export const DOME = { z: 1.5, r: 5.6, /** Where the glass starts, and how high it goes from there */ foot: 22.3, tall: 3.3, ribs: 16, rings: 4 } as const
/** Where the superstructure stops at either end, and the open decks begin */
export const HOUSE = { fore: -43, aft: 43 } as const
/** Half the width of the ship at the deck, this far along. Written out again for the graphics card in src/components/Liner.tsx. */
export const wide = (z: number) => { const t = Math.min(1, Math.max(0, (-z - 43.5) / 22.5)), s = Math.min(1, Math.max(0, (z - 44) / 15)); return LINER.beam * (1 - t ** 1.7) * Math.sqrt(1 - s ** 2.4) }
/** The sea, and what has got in. How high each stands, measured amidships. */
export const SEA = 11.2, FLOOD = { hall: 9.7, boiler: 0.1 } as const
export const seaAt = (x: number, z: number, level: number = SEA) => level + x * LEAN.x + z * LEAN.z

const D = Math.PI / 180
/** Repeatable, so everybody hides behind the same wardrobe */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const blocks: Block[] = [], planes: Plane[] = [], props: Prop[] = [], solids: Solid[] = []
const unseen = (s: Solid) => { solids.push(s) }
const slab = (x0: number, x1: number, z0: number, z1: number, bottom: number, top: number): Solid => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, bottom, top })

// ---- Rooms -------------------------------------------------------------------------------------
type Side = 'x' | 'X' | 'z' | 'Z'
interface Way { side: Side; at: number; half: number; low: number; tall: number }
export interface Room {
  id: string; x0: number; x1: number; z0: number; z1: number; y: number; h: number
  wall: Skin; tint: string; floor: Skin; wash: string; ceil?: Skin; roof?: string
  /** Panelled up to here in something else */ dado?: [Skin, string, number]
  /** No wall on this side, no ceiling, no floor: something else is there, or nothing is */ open?: Side; bare?: 'top' | 'floor'
  /** Cut out of the floor: x0 x1 z0 z1 */ pit?: readonly [number, number, number, number]
}
const { tank: T, d: DD, c: C, a: A, boat: B } = DECK, HIGH = 4.05
/** Fourteen cabins that cost more than a house: five down each side, and four without a window */
const CABINS: Room[] = (() => {
  const out: Room[] = [], tints = ['#c9c3a6', '#b5977f', '#9fae9f', '#b9a4a0', '#a7a88c'], each = (24.8 - 2) / 5, inner = (24.8 - 1.5) / 4
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z0 = 14.1 + i * (each + 0.5); out.push({ id: `cabin-${s < 0 ? 'port' : 'star'}-${i}`, x0: s < 0 ? -9.6 : 5.5, x1: s < 0 ? -5.5 : 9.6, z0, z1: z0 + each, y: C, h: 3.1, wall: 'damask', tint: tints[(i * 2 + (s > 0 ? 3 : 0)) % 5], floor: 'carpet', wash: ['#d8b9a6', '#b9c0a6', '#c9b79a'][i % 3], ceil: 'shipwhite', roof: '#d8d2c0', dado: ['mahogany', '#d9cdbf', 1.05] }) }
  for (let i = 0; i < 4; i++) { const z0 = 14.1 + i * (inner + 0.5); out.push({ id: `cabin-mid-${i}`, x0: -2.9, x1: 2.9, z0, z1: z0 + inner, y: C, h: 3.1, wall: i % 2 ? 'oak' : 'damask', tint: i % 2 ? '#c9bba4' : tints[i], floor: i === 2 ? 'parquet' : 'carpet', wash: '#c4b7a2', ceil: 'shipwhite', roof: '#d2ccba', dado: ['mahogany', '#cfc3b4', 1.05] }) }
  return out
})()
export const ROOMS: readonly Room[] = [
  // The staircase goes up the middle of the ship with nothing over it but glass
  { id: 'hall', x0: -7.6, x1: 7.6, z0: -8, z1: 11, y: DD, h: B - 0.45 - DD, wall: 'mahogany', tint: '#e0d3c4', floor: 'marble', wash: '#c9c2b0', bare: 'top' },
  { id: 'dining', x0: -7.6, x1: 7.6, z0: -29, z1: -8.5, y: C, h: B - 0.45 - C, wall: 'damask', tint: '#b7b196', floor: 'runner', wash: '#d6c6b4', ceil: 'plaster', roof: '#d8d2bf', dado: ['oak', '#d2c4ae', 2.3], pit: [2.4, 5.8, -19.6, -15.4] },
  { id: 'bath', x0: -6, x1: 6, z0: -24, z1: -8.5, y: DD, h: 4.05, wall: 'tile', tint: '#bfd0c4', floor: 'tile', wash: '#a9b8ae', ceil: 'plating', roof: '#a8a296' },
  { id: 'forestair', x0: -2.6, x1: 2.6, z0: -37, z1: -29.5, y: C, h: 12.1, wall: 'oak', tint: '#d6c8b4', floor: 'parquet', wash: '#cdbfac', ceil: 'shipwhite', roof: '#cfc9b8' },
  { id: 'writing', x0: -7.6, x1: -3.1, z0: -37, z1: -29.5, y: A, h: HIGH, wall: 'damask', tint: '#a9b0a0', floor: 'parquet', wash: '#c8b9a4', ceil: 'plaster', roof: '#cfc9b6', dado: ['oak', '#cbbca6', 1.2] },
  { id: 'purser', x0: 3.1, x1: 7.6, z0: -37, z1: -29.5, y: A, h: HIGH, wall: 'oak', tint: '#d0c1ab', floor: 'parquet', wash: '#c0b19c', ceil: 'plaster', roof: '#cbc5b2' },
  { id: 'captain', x0: -7.6, x1: 7.6, z0: -43, z1: -37.5, y: A, h: HIGH, wall: 'mahogany', tint: '#d8cabb', floor: 'runner', wash: '#c2b6a4', ceil: 'shipwhite', roof: '#cbc5b4' },
  { id: 'wheelhouse', x0: -5.5, x1: 5.5, z0: -43, z1: -37.6, y: B, h: 2.8, wall: 'oak', tint: '#cbbfa9', floor: 'teak', wash: '#c9c2b4', ceil: 'shipwhite', roof: '#c4beae' },
  { id: 'prom-port', x0: -9.9, x1: -8.1, z0: -43, z1: 43, y: A, h: HIGH, wall: 'shipwhite', tint: '#d9d4c6', floor: 'teak', wash: '#c4bdae', ceil: 'shipwhite', roof: '#bdb7a8', open: 'x' },
  { id: 'prom-star', x0: 8.1, x1: 9.9, z0: -43, z1: 43, y: A, h: HIGH, wall: 'shipwhite', tint: '#d2cdbf', floor: 'teak', wash: '#beb7a8', ceil: 'shipwhite', roof: '#b9b3a4', open: 'X' },
  { id: 'pantry', x0: -9.6, x1: -8.1, z0: -29, z1: 13.6, y: C, h: 2.9, wall: 'shipwhite', tint: '#c9c6b4', floor: 'lino', wash: '#b5b09c', ceil: 'shipwhite', roof: '#b3ae9c' },
  { id: 'lobby', x0: -7.6, x1: 5, z0: 11.5, z1: 13.6, y: C, h: 3.1, wall: 'oak', tint: '#d2c4ae', floor: 'runner', wash: '#cbbba6', ceil: 'shipwhite', roof: '#cdc7b4' },
  { id: 'way-port', x0: -5, x1: -3.4, z0: 14.1, z1: 38.9, y: C, h: 2.9, wall: 'damask', tint: '#b3a98c', floor: 'runner', wash: '#cdbca8', ceil: 'shipwhite', roof: '#c9c3b0', dado: ['oak', '#cfc1ab', 1.15] },
  { id: 'way-star', x0: 3.4, x1: 5, z0: 14.1, z1: 38.9, y: C, h: 2.9, wall: 'damask', tint: '#a9a68e', floor: 'runner', wash: '#c4b5a2', ceil: 'shipwhite', roof: '#c4beac', dado: ['oak', '#c9bba5', 1.15] },
  { id: 'lobby-aft', x0: -5, x1: 5, z0: 39.4, z1: 42, y: C, h: 2.9, wall: 'oak', tint: '#cabca6', floor: 'runner', wash: '#bfb09c', ceil: 'shipwhite', roof: '#c2bca9' },
  { id: 'lounge', x0: -7.6, x1: 7.6, z0: 11.5, z1: 30, y: A, h: HIGH, wall: 'damask', tint: '#b9a98e', floor: 'runner', wash: '#cfbfac', ceil: 'plaster', roof: '#d2ccb8', dado: ['mahogany', '#d9ccbd', 1.5] },
  { id: 'smoking', x0: -7.6, x1: 7.6, z0: 30.5, z1: 43, y: A, h: HIGH, wall: 'mahogany', tint: '#c9b9a8', floor: 'parquet', wash: '#b9a994', ceil: 'oak', roof: '#8f8272' },
  { id: 'lock', x0: -1.6, x1: 1.6, z0: 11.5, z1: 13.4, y: DD, h: 2.8, wall: 'plating', tint: '#b9b3a4', floor: 'tread', wash: '#a8a194', ceil: 'plating', roof: '#8f897c' },
  { id: 'boiler', x0: -9.4, x1: 9.4, z0: 13.9, z1: 42, y: T, h: 11.6, wall: 'boiler', tint: '#d6cec2', floor: 'plating', wash: '#8f887c', ceil: 'boiler', roof: '#a49c90' },
  { id: 'trunk', x0: 2.4, x1: 4.8, z0: 42.5, z1: 44.9, y: T, h: A - T - 0.02, wall: 'plating', tint: '#b2ac9e', floor: 'plating', wash: '#8a8377', bare: 'top' },
  ...CABINS,
]
const roomOf = new Map(ROOMS.map(r => [r.id, r]))
export const THICK = 0.25
/** Doorways and windows, for whoever is hanging the woodwork. `yaw` is degrees round to the way through it. */
export interface Hole { x: number; z: number; /** The floor of a door, the sill of a window */ y: number; half: number; tall: number; across: 'x' | 'z'; kind: 'door' | 'arch' | 'window' | 'hatch'; from: string; to: string }
export const HOLES: Hole[] = []
const ways = new Map<string, Way[]>(ROOMS.map(r => [r.id, []]))
/** Through the wall between two rooms, or out of one of them. Whichever sides of each are half a metre apart. */
function link(a: string, b: string | Side, at: number, kind: Hole['kind'], half: number, tall: number, sill = 0, floor?: number) {
  const p = roomOf.get(a)!, q = roomOf.get(b), side: Side = !q ? b as Side : Math.abs(q.z0 - p.z1 - 0.5) < 0.12 ? 'Z' : Math.abs(p.z0 - q.z1 - 0.5) < 0.12 ? 'z' : Math.abs(q.x0 - p.x1 - 0.5) < 0.12 ? 'X' : 'x', y = (floor ?? Math.max(p.y, q?.y ?? p.y)) + sill
  ways.get(a)!.push({ side, at, half, low: y - p.y, tall }); if (q) ways.get(b)!.push({ side: ({ x: 'X', X: 'x', z: 'Z', Z: 'z' } as const)[side], at, half, low: y - q.y, tall })
  const base = side === 'x' ? p.x0 - THICK : side === 'X' ? p.x1 + THICK : side === 'z' ? p.z0 - THICK : p.z1 + THICK
  HOLES.push({ ...(side === 'x' || side === 'X' ? { x: base, z: at, across: 'x' as const } : { x: at, z: base, across: 'z' as const }), y, half, tall, kind, from: a, to: q ? b : 'out' })
}
// Off the staircase
link('hall', 'dining', 0, 'arch', 1.5, 3, 0, C); link('hall', 'bath', -3.6, 'door', 0.9, 2.5); link('hall', 'lock', 0, 'hatch', 0.9, 2.3); link('hall', 'lobby', -3.6, 'door', 0.9, 2.6, 0, C); link('hall', 'lobby', 3.6, 'door', 0.9, 2.6, 0, C); link('hall', 'lounge', 0, 'arch', 1.5, 3, 0, A); link('hall', 'dining', -5.4, 'arch', 0.8, 2.6, 0, A); link('hall', 'dining', 5.4, 'arch', 0.8, 2.6, 0, A)
for (const p of ['prom-port', 'prom-star']) {
  link('hall', p, 2.2, 'door', 0.8, 2.5, 0, A); for (const z of [-5.4, -1.8, 7.4]) link('hall', p, z, 'window', 0.6, 1.95, 0.85, A)
  for (const z of [-26.4, -22.2, -18, -13.8]) link('dining', p, z, 'window', 0.7, 2.3, 0.75, A)
  link('lounge', p, 20.6, 'door', 0.8, 2.5); for (const z of [13.4, 16.8, 24.4, 27.8]) link('lounge', p, z, 'window', 0.65, 1.95, 0.85)
  for (const z of [33, 36.6, 40.2]) link('smoking', p, z, 'window', 0.65, 1.95, 0.85)
  link(p, 'z', p === 'prom-port' ? -9 : 9, 'hatch', 0.75, 2.6); link(p, 'Z', p === 'prom-port' ? -9 : 9, 'hatch', 0.75, 2.6)
}
link('writing', 'prom-port', -31.6, 'door', 0.75, 2.4); link('writing', 'prom-port', -35.2, 'window', 0.6, 1.9, 0.85); link('purser', 'prom-star', -31.6, 'door', 0.75, 2.4); link('purser', 'prom-star', -35.2, 'window', 0.6, 1.9, 0.85); link('captain', 'prom-port', -40.4, 'window', 0.6, 1.9, 0.85); link('captain', 'prom-star', -40.4, 'window', 0.6, 1.9, 0.85)
link('dining', 'forestair', 0, 'arch', 1.1, 2.8); link('forestair', 'writing', -30.25, 'door', 0.65, 2.4); link('forestair', 'purser', -30.25, 'door', 0.65, 2.4); link('forestair', 'x', -30.25, 'hatch', 0.65, 2.2, 0, B); link('forestair', 'X', -30.25, 'hatch', 0.65, 2.2, 0, B); link('writing', 'captain', -5.2, 'door', 0.75, 2.4); link('purser', 'captain', 5.2, 'door', 0.75, 2.4); link('captain', 'z', 0, 'hatch', 0.8, 2.3)
link('dining', 'pantry', -11, 'door', 0.75, 2.4); link('dining', 'pantry', -26.5, 'door', 0.75, 2.4); link('pantry', 'lobby', 12.55, 'door', 0.75, 2.4)
link('lobby', 'way-port', -4.2, 'arch', 0.72, 2.6); link('lobby', 'way-star', 4.2, 'arch', 0.72, 2.6); link('lobby-aft', 'way-port', -4.2, 'arch', 0.72, 2.6); link('lobby-aft', 'way-star', 4.2, 'arch', 0.72, 2.6)
link('lounge', 'smoking', -3, 'door', 1, 2.6); link('lounge', 'smoking', 4.6, 'door', 1, 2.6); link('smoking', 'Z', 0, 'hatch', 0.9, 2.3)
link('lock', 'boiler', 0, 'hatch', 0.9, 2.3); link('boiler', 'trunk', 3.6, 'hatch', 0.8, 2.3); link('lobby-aft', 'trunk', 3.6, 'hatch', 0.75, 2.2)
for (const r of CABINS) {
  const i = +r.id.slice(-1)
  // Doors never face each other across a passage, and three walls down there have been gone through
  if (r.id.includes('port')) link('way-port', r.id, r.z0 + (i % 2 ? 1.1 : 3.4), 'door', 0.7, 2.2); else if (r.id.includes('star')) link('way-star', r.id, r.z0 + (i % 2 ? 3.4 : 1.1), 'door', 0.7, 2.2); else { if (i !== 1) link('way-port', r.id, r.z0 + 4.4, 'door', 0.7, 2.2); if (i !== 3) link('way-star', r.id, r.z0 + 1.5, 'door', 0.7, 2.2) }
}
link('cabin-port-1', 'cabin-port-2', -7.4, 'hatch', 0.75, 1.9); link('cabin-star-3', 'cabin-star-4', 7.8, 'hatch', 0.75, 1.9); link('cabin-mid-0', 'cabin-mid-1', 1.6, 'hatch', 0.8, 2); link('cabin-mid-2', 'cabin-mid-3', -1.4, 'hatch', 0.8, 2)
// The bridge can see where it is going
for (const x of [-4.2, -2.1, 0, 2.1, 4.2]) link('wheelhouse', 'z', x, 'window', 0.85, 1.15, 1.05); link('wheelhouse', 'x', -38.6, 'hatch', 0.65, 2.2); link('wheelhouse', 'X', -38.6, 'hatch', 0.65, 2.2); link('wheelhouse', 'x', -41.3, 'window', 0.9, 1.15, 1.05); link('wheelhouse', 'X', -41.3, 'window', 0.9, 1.15, 1.05)

/** One wall, with everything cut out of it that has to be. `out` is which way is away from the room, `deep` how thick. */
function wall(side: Side, base: number, from: number, to: number, low: number, high: number, cuts: readonly Way[], y: number, deep: number, skin: Skin, tint: string, proud = 0, back = false) {
  const across = side === 'x' || side === 'X', out = side === 'x' || side === 'z' ? -1 : 1, face = (out < 0 ? side.toUpperCase() : side.toLowerCase()) + (back ? side : ''), ends = across ? 'zZ' : 'xX'
  const put = (a: number, b: number, bottom: number, top: number, faces: string) => { if (b - a < 0.01 || top - bottom < 0.01) return; const p = base - out * proud, q = base + out * (proud ? 0.02 : deep); blocks.push(across ? box(skin, tint, Math.min(p, q), Math.max(p, q), a, b, bottom, top, face + faces) : box(skin, tint, a, b, Math.min(p, q), Math.max(p, q), bottom, top, face + faces)) }
  const edges = [...new Set([from, to, ...cuts.flatMap(c => [c.at - c.half, c.at + c.half])])].filter(v => v >= from - 1e-6 && v <= to + 1e-6).sort((a, b) => a - b)
  // Lengths of whole wall are left in one piece, so the grain runs through
  let start = from
  const holes = (a: number, b: number) => cuts.filter(c => c.at - c.half < (a + b) / 2 && c.at + c.half > (a + b) / 2 && y + c.low < high && y + c.low + c.tall > low).sort((p, q) => p.low - q.low)
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i], b = edges[i + 1], here = holes(a, b)
    if (!here.length) { if (i === edges.length - 2 || holes(b, edges[i + 2]).length) { put(start, b, low, high, ends); start = b } continue }
    let at = low
    for (const c of here) { put(a, b, at, y + c.low, 't'); at = Math.max(at, y + c.low + c.tall); if (at < high) { const up = here[here.indexOf(c) + 1]; put(a, b, at, up ? y + up.low : high, up ? 'bt' : 'b'); if (up) at = y + up.low } }
    start = b
  }
}
export interface Zone { id: string; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
/** Air. Nobody can be inside the ship anywhere that is not in one of these. */
export const ZONES: Zone[] = []
/** A stretch of floor with a square hole in it, as what is left round the hole */
const round4 = (x0: number, x1: number, z0: number, z1: number, pit?: readonly [number, number, number, number]): [number, number, number, number][] => pit ? ([[x0, x1, z0, pit[2]], [x0, x1, pit[3], z1], [x0, pit[0], pit[2], pit[3]], [pit[1], x1, pit[2], pit[3]]] as [number, number, number, number][]).filter(([a, b, c, d]) => b - a > 0.01 && d - c > 0.01) : [[x0, x1, z0, z1]]
for (const r of ROOMS) {
  const { x0, x1, z0, z1, y, h } = r, mine = ways.get(r.id)!
  ZONES.push({ id: r.id, x0, x1, z0, z1, y0: y, y1: y + h })
  if (r.bare !== 'floor') for (const [a, b, c, d] of round4(x0, x1, z0, z1, r.pit)) { planes.push({ skin: r.floor, tint: r.wash, x0: a, x1: b, z0: c, z1: d, y }); if (y) unseen(slab(a, b, c, d, y - 0.44, y)) }
  if (r.bare !== 'top') for (const [a, b, c, d] of round4(x0, x1, z0, z1, r.id === 'bath' ? roomOf.get('dining')!.pit : undefined)) { planes.push({ skin: r.ceil ?? 'shipwhite', tint: r.roof ?? '#cfc9b8', x0: a, x1: b, z0: c, z1: d, y: y + h, down: true }); unseen(slab(a, b, c, d, y + h, y + h + 0.4)) }
  for (const side of ['x', 'X', 'z', 'Z'] as const) {
    if (r.open === side) continue
    const across = side === 'x' || side === 'X', base = { x: x0, X: x1, z: z0, Z: z1 }[side], out = side === 'x' || side === 'z' ? -1 : 1, [from, to] = across ? [z0, z1] : [x0, x1], cuts = mine.filter(w => w.side === side)
    wall(side, base, from, to, y, y + h, cuts, y, THICK, r.wall, r.tint)
    if (r.dado) wall(side, base, from, to, y, y + r.dado[2], cuts.map(c => ({ ...c, half: c.half + (c.low < r.dado![2] ? 0.14 : 0) })), y, THICK, r.dado[0], r.dado[1], 0.02)
    for (const c of cuts) {
      const low = y + c.low, p = Math.min(base, base + out * THICK), q = Math.max(base, base + out * THICK), pad = 0.08
      const sill = across ? [p, q, c.at - c.half, c.at + c.half] as const : [c.at - c.half, c.at + c.half, p, q] as const
      // What is underfoot in the doorway, and above it
      if ((c.low < 0.01 || c.low > 3) && low !== B) planes.push({ skin: c.low > 3 ? 'parquet' : r.floor, tint: r.wash, x0: sill[0], x1: sill[1], z0: sill[2], z1: sill[3], y: low })
      unseen(slab(...sill, low - 0.44, low))
      ZONES.push({ id: r.id, y0: low, y1: low + c.tall, ...(across ? { x0: base - THICK - pad, x1: base + THICK + pad, z0: c.at - c.half, z1: c.at + c.half } : { x0: c.at - c.half, x1: c.at + c.half, z0: base - THICK - pad, z1: base + THICK + pad }) })
    }
  }
}
// The hole somebody's dinner went through is a zone as well
{ const [a, b, c, d] = roomOf.get('dining')!.pit!; ZONES.push({ id: 'dining', x0: a, x1: b, z0: c, z1: d, y0: C - 0.8, y1: C }); for (const [side, base, from, to] of [['x', a, c, d], ['X', b, c, d], ['z', c, a, b], ['Z', d, a, b]] as const) wall(side, base, from, to, C - 0.45, C, [], C, 0.12, 'plank', '#a59683') }

// ---- The outside of her ------------------------------------------------------------------------
const WHITE = '#cfcabb'
/** The edge of the ship, as straight plates. Each knows how long it is. */
export const PLATES: { x: number; z: number; yaw: number; half: number; mid: boolean }[] = []
{
  const stops = [LINER.bow, -65, -63.2, -61, -58.5, -55.5, -52, -48, -43, -34.4, -25.8, -17.2, -8.6, 0, 8.6, 17.2, 25.8, 34.4, 43, 47, 50, 52.5, 54.5, 56, 57.2, 58.1, 58.7, LINER.stern]
  for (const s of [-1, 1]) for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1], x0 = wide(a) * s, x1 = wide(b) * s, mid = a >= HOUSE.fore && b <= HOUSE.aft, long = Math.hypot(x1 - x0, b - a), yaw = Math.atan2(x1 - x0, b - a), tint = ['#8d8a84', '#827f79', '#97938b', '#878279'][(i * 3 + (s > 0 ? 1 : 0)) % 4]
    PLATES.push({ x: (x0 + x1) / 2, z: (a + b) / 2, yaw, half: long / 2, mid })
    const at = { x: (x0 + x1) / 2, z: (a + b) / 2, hx: 0.09, hz: long / 2 + 0.03, yaw: yaw || 1e-6, faces: s < 0 ? 'x' : 'X' }
    // Black below, a band of red where the paint was thicker, and white above where the money was
    blocks.push({ ...at, skin: 'plating', tint, bottom: 4, top: 14.8 }, { ...at, skin: 'plating', tint: '#b8ab98', bottom: 14.8, top: mid ? A : A + 1.05, ...(!mid && { faces: 'xX' }) })
    if (!mid) blocks.push({ ...at, hx: 0.17, skin: 'teak', tint: '#a39884', bottom: A + 1.05, top: A + 1.13, faces: 'xXtb' })
    else { blocks.push({ ...at, skin: 'shipwhite', tint: WHITE, bottom: A - 0.02, top: A + 0.16, faces: 'xXt' }, { ...at, skin: 'shipwhite', tint: '#c4bfb0', bottom: B - 0.5, top: B + 0.14, faces: 'xXtb' }) }
  }
}
/** Open decks at either end: boards, in strips short enough to follow the edge */
export const HATCH = [2.4, 4.8, 43.5, 44.9] as const
for (const [a, b, skip] of [[LINER.bow + 0.6, HOUSE.fore, undefined], [HOUSE.aft, LINER.stern - 0.3, HATCH]] as const) {
  let z = a
  while (z < b - 0.01) {
    let far = Math.min(b, z + 4); while (far - z > 0.5 && Math.abs(wide(z) - wide(far)) > 0.3) far -= 0.25
    const half = Math.min(wide(z), wide(far)) - 0.04, pit = skip && z < skip[3] && far > skip[2] ? [skip[0], skip[1], Math.max(z, skip[2]), Math.min(far, skip[3])] as const : undefined
    if (half > 0.15) for (const [x0, x1, z0, z1] of round4(-half, half, z, far, pit)) { planes.push({ skin: 'teak', tint: ['#b5ada0', '#aca496', '#bbb3a5'][Math.round(Math.abs(z)) % 3], x0, x1, z0, z1, y: A }); unseen(slab(x0, x1, z0, z1, A - 0.44, A)) }
    z = far
  }
}
// Through the edge of the house, where the smoking room door is and the trunk comes up
unseen(slab(-9.95, 9.95, HOUSE.aft - 0.02, HOUSE.aft + 0.02, A - 0.44, A - 0.01))
/** The boat deck. One long run of boards with a hole in it for the light. */
const deckTint = ['#b8b0a2', '#afa799', '#bcb4a6', '#a9a194']
{
  const stair = [-2.6, 2.6, -37, -29.5] as const, bridge = [-5.5, 5.5, -43, -37.6] as const, stretch = (x0: number, x1: number, z0: number, z1: number, i: number, hole?: number) => { planes.push({ skin: 'teak', tint: deckTint[i % 4], x0, x1, z0, z1, y: B, ...(hole && { hole }) }); unseen({ ...slab(x0, x1, z0, z1, B - 0.44, B), ...(hole && { hole }) }) }
  for (const [i, [a, b]] of [[-43, -37.3], [-37.3, -29.4], [-29.4, -18.5], [-18.5, -8]].entries()) for (const [x0, x1, z0, z1] of round4(-9.95, 9.95, a, b, i === 0 ? bridge : i === 1 ? stair : undefined)) stretch(x0, x1, z0, z1, i)
  stretch(-9.95, -7.6, -8, 11, 1); stretch(7.6, 9.95, -8, 11, 2); stretch(-7.6, 7.6, -8, 11, 0, DOME.r); for (const [i, [a, b]] of [[11, 21.5], [21.5, 32], [32, 43]].entries()) stretch(-9.95, 9.95, a, b, i + 1)
  // Underneath it, over the staircase, plaster on lath: white once
  planes.push({ skin: 'plaster', tint: '#d2ccb8', x0: -7.6, x1: 7.6, z0: -8, z1: 11, y: B - 0.45, down: true, hole: DOME.r + 0.15 })
  blocks.push({ ...drum('mahogany', '#cdbfae', 0, DOME.z, DOME.r + 0.16, B - 0.62, B + 0.02), hole: DOME.r - 0.02, faces: 'iob' }, { ...drum('shipwhite', '#c9c3b2', 0, DOME.z, DOME.r + 0.3, B, DOME.foot), hole: DOME.r, faces: 'iot' }, { ...drum('brass', '#a9a08c', 0, DOME.z, DOME.r + 0.36, DOME.foot, DOME.foot + 0.07), hole: DOME.r - 0.05, faces: 'iotb' })
}
/** Whatever stands on the boat deck with walls: painted steel, all the way round, and a roof that lets it in */
function house(id: string, from: number, eaves: number) {
  const r = roomOf.get(id)!, mine = ways.get(id)!, [x0, x1, z0, z1] = [r.x0 - THICK, r.x1 + THICK, r.z0 - THICK, r.z1 + THICK], top = r.y + r.h
  for (const side of ['x', 'X', 'z', 'Z'] as const) { const across = side === 'x' || side === 'X', base = { x: x0, X: x1, z: z0, Z: z1 }[side], out = side === 'x' || side === 'z' ? -1 : 1, inside = ({ x: 'X', X: 'x', z: 'Z', Z: 'z' } as const)[side]; wall(inside, base + out * 0.06, across ? z0 - 0.06 : x0 - 0.06, across ? z1 + 0.06 : x1 + 0.06, from, top + 0.12, mine.filter(w => w.side === side), r.y, 0.07, 'shipwhite', WHITE) }
  blocks.push(box('teak', '#a59d8f', x0 - eaves, x1 + eaves, z0 - eaves, z1 + eaves, top + 0.12, top + 0.24), box('shipwhite', '#b9b3a3', x0 - eaves + 0.05, x1 + eaves - 0.05, z0 - eaves + 0.05, z1 + eaves - 0.05, top + 0.06, top + 0.12, 'b'))
}
house('wheelhouse', B, 0.45); house('forestair', B, 0.3)
// Both ends of the house, as seen from the decks beyond them
for (const [side, base, rooms] of [['Z', HOUSE.fore - 0.31, ['captain', 'prom-port', 'prom-star']], ['z', HOUSE.aft + 0.31, ['smoking', 'prom-port', 'prom-star']]] as const) wall(side, base, -9.95, 9.95, A, B, rooms.flatMap(id => ways.get(id)!.filter(w => w.side === (side === 'Z' ? 'z' : 'Z'))), A, 0.07, 'shipwhite', WHITE)
for (const [z0, z1, face] of [[HOUSE.fore - 0.42, HOUSE.fore, 'zt'], [HOUSE.aft, HOUSE.aft + 0.42, 'Zt']] as const) blocks.push(box('shipwhite', '#c2bcac', -9.95, 9.95, z0, z1, B - 0.4, B + 0.001, `${face}b`))

/** Up from the open decks at either end to the boats */
export const LADDERWAYS = [{ x: -6.4, foot: -49.9, head: HOUSE.fore - 0.3 }, { x: 6.4, foot: 49.9, head: HOUSE.aft + 0.3 }] as const
for (const l of LADDERWAYS) { const n = 15, run = (l.head - l.foot) / n; for (let i = 0; i < n; i++) { const a = l.foot + run * i, b = a + run * 1.12, top = A + (B - A) * (i + 1) / n; blocks.push(box('tread', i % 3 ? '#c2bbb0' : '#aca598', l.x - 0.75, l.x + 0.75, Math.min(a, b), Math.max(a, b), top - 0.06, top)) } }

// ---- The grand staircase -----------------------------------------------------------------------
/** Rails for bodies and hands. src/lib/linerKit.ts turns the balusters. */
export interface Rail { a: readonly [number, number, number]; b: readonly [number, number, number]; kind: 'oak' | 'pipe' | 'deck' }
export const RAILS: Rail[] = []
const rail = (kind: Rail['kind'], ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
  RAILS.push({ kind, a: [ax, ay, az], b: [bx, by, bz] })
  const long = Math.hypot(bx - ax, bz - az), slope = Math.abs(by - ay) > 0.05, n = slope ? Math.max(1, Math.round(Math.abs(by - ay) / 0.4)) : 1, yaw = Math.atan2(bx - ax, bz - az)
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, at = { x: ax + (bx - ax) * t, z: az + (bz - az) * t, hz: long / n / 2, yaw }, y = ay + (by - ay) * t, give = slope ? 0.2 : 0; if (kind === 'oak') unseen({ ...at, hx: 0.055, bottom: y - give, top: y + 0.98 }); else for (const h of kind === 'deck' ? [0.4, 0.72, 1.04] : [0.5, 0.98]) unseen({ ...at, hx: 0.035, bottom: y + h - 0.04 - give, top: y + h + 0.03 + give }) }
}
/** Its steps: half way up in the middle, then back on yourself either side */
export const STAIR = { half: 1.8, inner: 3.2, outer: 5.2, foot: 1, head: -1.9, back: -5.6, steps: 8 } as const
/** Portholes, from inside: two to a cabin, and a row along the pantry passage. `s` is which side of her. */
export const PORTHOLES = [...ROOMS.filter(r => r.id.startsWith('cabin-port') || r.id.startsWith('cabin-star')).flatMap(r => [0.27, 0.74].map(t => ({ s: r.id.includes('port') ? -1 : 1, y: DECK.c + 1.78, z: r.z0 + (r.z1 - r.z0) * t }))), ...[-24, -18.5, -13, -7.5, -2, 3.5, 9].map(z => ({ s: -1, y: DECK.c + 1.78, z }))]
/** Brass standards on the posts at the bottom of each flight. One of the four has had it, and one is thinking about it. */
export const NEWELS = ([[-1, DD, 1], [1, DD, 0], [-1, C, 2], [1, C, 1]] as const).map(([s, y, lit]) => ({ x: s * STAIR.half, y: y + 2.25 / STAIR.steps + 1.05, z: STAIR.foot - (STAIR.foot - STAIR.head) / STAIR.steps / 2, lit }))
/** Holes in each gallery: over the stairs, and over nothing at all */
export const WELL = { x: 5.2, z0: 3.4, z1: 8.8 } as const
{
  const { half, inner, outer, foot, head, back, steps } = STAIR, run = (foot - head) / steps
  for (const y of [DD, C]) {
    const rise = 2.25 / steps
    for (let i = 0; i < steps - 1; i++) {
      const top = y + rise * (i + 1), z1 = foot - run * i, tint = i % 2 ? '#d6c9b8' : '#cabcaa'
      blocks.push(box('mahogany', tint, -half - (i === 0 ? 0.16 : 0), half + (i === 0 ? 0.16 : 0), z1 - run - 0.03, z1, i < 2 && y === DD ? y : top - 0.34, top, 'xXZb'), box('runner', '#c9b6a4', -half + 0.3, half - 0.3, z1 - run - 0.03, z1 + 0.012, top - rise - 0.004, top + 0.012, 'tZ'))
      planes.push({ skin: 'oak', tint: '#bcae9a', x0: -half, x1: half, z0: z1 - run, z1, y: top })
      const up = y + 2.25 + rise * (i + 1), a = head + run * i
      for (const s of [-1, 1]) { const x0 = s < 0 ? -outer : inner, x1 = s < 0 ? -inner : outer; blocks.push(box('mahogany', tint, x0, x1, a, a + run + 0.03, up - 0.34, up, 'xXzb'), box('runner', '#c9b6a4', x0 + 0.24, x1 - 0.24, a - 0.012, a + run + 0.03, up - rise - 0.004, up + 0.012, 'tz')); planes.push({ skin: 'oak', tint: '#bcae9a', x0, x1, z0: a, z1: a + run, y: up }) }
    }
    // The landing, with a wall of carving behind it
    planes.push({ skin: 'parquet', tint: '#c9bba6', x0: -outer, x1: outer, z0: back, z1: head, y: y + 2.25 }); blocks.push(box('mahogany', '#cdbfae', -outer, outer, back, head + 0.02, y + 2.25 - 0.4, y + 2.25 - 0.003, 'xXzZb'))
    if (y === DD) blocks.push(box('mahogany', '#bfb09f', -outer + 0.2, outer - 0.2, back + 0.1, head - 0.4, y, y + 1.86, 'xXzZ'))
    for (const s of [-1, 1]) { rail('oak', s * half, y + rise, foot - run * 0.5, s * half, y + 2.25, head); rail('oak', s * inner, y + 2.25, head, s * inner, y + 4.5 - rise, foot - run * 0.5); rail('oak', s * outer, y + 2.25, head, s * outer, y + 4.5 - rise, foot - run * 0.5); rail('oak', s * half, y + 2.25, head, s * inner, y + 2.25, head); rail('oak', s * outer, y + 2.25, back, s * outer, y + 2.25, head) }
    rail('oak', -outer, y + 2.25, back, outer, y + 2.25, back)
  }
  // Galleries
  for (const y of [C, A]) {
    const x = 7.6
    for (const [x0, x1, z0, z1] of [[-x, x, -8, back], [-x, -outer, back, foot], [outer, x, back, foot], [-x, x, foot, WELL.z0], [-x, -WELL.x, WELL.z0, WELL.z1], [WELL.x, x, WELL.z0, WELL.z1], [-x, x, WELL.z1, 11]]) { planes.push({ skin: 'parquet', tint: '#c9bca8', x0, x1, z0, z1, y }, { skin: 'plaster', tint: '#cdc6b2', x0, x1, z0, z1, y: y - 0.4, down: true }); unseen(slab(x0, x1, z0, z1, y - 0.4, y)) }
    const edge = (x0: number, x1: number, z0: number, z1: number, faces: string) => blocks.push(box('mahogany', '#cfc1b0', x0, x1, z0, z1, y - 0.46, y + 0.02, `${faces}bt`)), e = 0.07
    for (const s of [-1, 1]) { edge(s > 0 ? WELL.x : -WELL.x - e, s > 0 ? WELL.x + e : -WELL.x, WELL.z0 - e, WELL.z1 + e, s > 0 ? 'x' : 'X'); edge(s > 0 ? outer : -outer - e, s > 0 ? outer + e : -outer, back - e, foot, s > 0 ? 'x' : 'X') }
    edge(-WELL.x, WELL.x, WELL.z0 - e, WELL.z0, 'Z'); edge(-WELL.x, WELL.x, WELL.z1, WELL.z1 + e, 'z'); edge(-outer, outer, back - e, back, 'Z'); edge(-outer, outer, foot, foot + e, 'z')
    for (const s of [-1, 1]) { rail('oak', s * (WELL.x + 0.09), y, WELL.z0 - 0.09, s * (WELL.x + 0.09), y, WELL.z1 + 0.09); rail('oak', s * (outer + 0.09), y, back - 0.09, s * (outer + 0.09), y, foot); if (y === C) rail('oak', s * half, y, foot + 0.05, s * inner, y, foot + 0.05) }
    rail('oak', -WELL.x, y, WELL.z1 + 0.09, WELL.x, y, WELL.z1 + 0.09); rail('oak', -outer, y, back - 0.09, outer, y, back - 0.09)
    // Upstairs, whoever was here last went through this one
    if (y === A) { rail('oak', -inner, y, foot + 0.05, inner, y, foot + 0.05); rail('oak', -WELL.x, y, WELL.z0 - 0.09, -1.2, y, WELL.z0 - 0.09); rail('oak', 2.6, y, WELL.z0 - 0.09, WELL.x, y, WELL.z0 - 0.09) } else rail('oak', -WELL.x, y, WELL.z0 - 0.09, WELL.x, y, WELL.z0 - 0.09)
  }
}
/** Posts from the flooded floor to the ceiling, at the corners of everything */
export const POSTS: { x: number; z: number; low: number; high: number; r: number }[] = []
for (const s of [-1, 1]) for (const z of [STAIR.back - 0.2, WELL.z0 - 0.06, WELL.z1 + 0.25]) POSTS.push({ x: s * (WELL.x + 0.26), z, low: DD, high: B - 0.45, r: 0.2 })
for (const s of [-1, 1]) for (const z of [-25.6, -20.2, -13.2]) POSTS.push({ x: s * 4.7, z, low: C, high: B - 0.45, r: 0.24 })
for (const s of [-1, 1]) for (const z of [15.8, 22.2, 27]) POSTS.push({ x: s * 4.2, z, low: A, high: A + HIGH, r: 0.17 })
for (const p of POSTS) unseen({ x: p.x, z: p.z, hx: p.r, hz: p.r, round: true, bottom: p.low, top: p.high })
// The musicians' gallery, at the staircase end of the dining hall
{ const z1 = -8.5, z0 = -11.6, y = A; planes.push({ skin: 'parquet', tint: '#c2b49f', x0: -7.6, x1: 7.6, z0, z1, y }, { skin: 'plaster', tint: '#cbc4b0', x0: -7.6, x1: 7.6, z0, z1, y: y - 0.36, down: true }); unseen(slab(-7.6, 7.6, z0, z1, y - 0.36, y)); blocks.push(box('mahogany', '#cbbdab', -7.6, 7.6, z0 - 0.08, z0, y - 0.46, y + 0.05, 'zZbt')); rail('oak', -7.6, y, z0 + 0.04, 2.8, y, z0 + 0.04); rail('oak', 4.4, y, z0 + 0.04, 7.6, y, z0 + 0.04); for (const x of [-3, 3]) POSTS.push({ x, z: z0 + 0.12, low: C, high: y - 0.36, r: 0.17 }), unseen({ x, z: z0 + 0.12, hx: 0.17, hz: 0.17, round: true, bottom: C, top: y - 0.36 }) }

// ---- The stair at the front --------------------------------------------------------------------
{
  const run = 0.3625, foot = -31, head = foot - run * 8
  for (const [k, y] of [C, A].entries()) {
    for (let i = 0; i < 7; i++) { const rise = 2.25 / 8, a = foot - run * i, b = head + run * i, low = y + rise * (i + 1), high = low + 2.25; blocks.push(box('oak', i % 2 ? '#c9baa4' : '#bcad97', -2.6, -0.15, a - run - 0.03, a, low - 0.24, low, 'XZbt'), box('oak', i % 2 ? '#c9baa4' : '#bcad97', 0.15, 2.6, b, b + run + 0.03, high - 0.24, high, 'xzbt')) }
    blocks.push(box('oak', '#c2b39d', -2.6, 2.6, -37, head, y + 1.95, y + 2.25, 'Zbt'), box('oak', '#c2b39d', -2.6, 2.6, foot, -29.5, y + 4.1, y + 4.5, 'zbt'))
    rail('oak', -0.15, y + 0.28, foot - 0.1, -0.15, y + 2.25, head); rail('oak', 0.15, y + 2.25, head, 0.15, y + 4.22, foot - 0.1); if (k) rail('oak', -2.6, B, foot + 0.05, 0.1, B, foot + 0.05)
  }
}

// ---- The boiler room ---------------------------------------------------------------------------
/** Double-ended, coal fired, lying fore and aft on their cradles */
export const BOILERS = [{ x: -4.9, z: 20.6 }, { x: 4.9, z: 20.6 }, { x: -4.9, z: 29.8 }, { x: 4.9, z: 29.8 }] as const, BOILER = { r: 2.35, half: 2.7, y: 2.95 } as const
for (const b of BOILERS) for (const [w, h] of [[2.3, 0.75], [1.95, 1.4], [1.4, 1.95], [0.7, 2.32]]) unseen({ x: b.x, z: b.z, hx: w, hz: BOILER.half, bottom: BOILER.y - h, top: BOILER.y + h })
for (const b of BOILERS) for (const z of [-1.7, 1.7]) blocks.push(box('boiler', '#8f877b', b.x - 1.9, b.x + 1.9, b.z + z - 0.24, b.z + z + 0.24, 0, 1.15, 'xXzZ'))
export const GRATINGS: { x0: number; x1: number; z0: number; z1: number; y: number }[] = [
  { x0: -9.4, x1: 9.4, z0: 13.9, z1: 15.9, y: DD }, { x0: -9.4, x1: -8, z0: 15.9, z1: 36, y: DD }, { x0: 8, x1: 9.4, z0: 15.9, z1: 28.4, y: DD }, { x0: 8, x1: 9.4, z0: 31.6, z1: 42, y: DD }, { x0: 1.4, x1: 8, z0: 40.4, z1: 42, y: DD },
  // Across, over the firing floor, and lower down between the boilers
  { x0: -8, x1: -1, z0: 24.6, z1: 25.8, y: DD }, { x0: -9.4, x1: -7.6, z0: 34, z1: 40, y: 4 }, { x0: 5.4, x1: 9.4, z0: 34.4, z1: 36, y: 4 },
]
for (const [i, g] of GRATINGS.entries()) { planes.push({ skin: 'grate', tint: ['#cfc6b8', '#bdb4a6', '#c8bfb0'][i % 3], ...g }); unseen(slab(g.x0, g.x1, g.z0, g.z1, g.y - 0.08, g.y)); for (const x of [g.x0 + 0.05, g.x1 - 0.05]) blocks.push(box('tread', '#a39b8f', x - 0.05, x + 0.05, g.z0, g.z1, g.y - 0.2, g.y - 0.002)); for (const z of [g.z0 + 0.05, g.z1 - 0.05]) blocks.push(box('tread', '#a39b8f', g.x0, g.x1, z - 0.05, z + 0.05, g.y - 0.2, g.y - 0.002)) }
{
  // Straight down the middle, between them, into whatever is at the bottom
  const n = 26, run = 0.36, top = 15.9; for (let i = 0; i < n - 1; i++) { const y = DD - DD * (i + 1) / n, z = top + run * i; blocks.push(box('tread', i % 4 ? '#b9b1a5' : '#a29a8e', -1, 1, z, z + run + 0.04, y - 0.06, y)) }
  const end = top + run * (n - 1); for (const s of [-1, 1]) rail('pipe', s, DD, top, s, 0.3, end)
  const a = DD, b = 4
  rail('pipe', -8, a, 15.9, -1, a, 15.9); rail('pipe', 1, a, 15.9, 8, a, 15.9); rail('pipe', -8, a, 15.9, -8, a, 24.6); rail('pipe', -8, a, 25.8, -8, a, 36); rail('pipe', 8, a, 15.9, 8, a, 28.4); rail('pipe', 8, a, 31.6, 8, a, 40.4); rail('pipe', 1.4, a, 40.4, 8, a, 40.4); rail('pipe', -8, a, 24.6, -1, a, 24.6); rail('pipe', -8, a, 25.8, -1, a, 25.8); rail('pipe', -7.6, b, 34, -7.6, b, 38.1); rail('pipe', 5.4, b, 34.4, 8, b, 34.4)
  // Down from the side to the lower platforms, and from those to the floor
  for (const [x0, x1, z0, dz, y0, y1, m] of [[5.4, 6.8, 36, 0.34, 4, 0, 13], [-7.5, -6.2, 39.6, -0.34, 4, 0, 13]] as const) for (let i = 0; i < m - 1; i++) { const y = y0 + (y1 - y0) * (i + 1) / m, z = z0 + dz * i; blocks.push(box('tread', '#b0a89b', x0, x1, Math.min(z, z + dz * 1.1), Math.max(z, z + dz * 1.1), y - 0.06, y)) }
  // Bunkers either side at the stern, with their doors hanging off
  for (const s of [-1, 1]) blocks.push(box('boiler', '#b3aa9e', s > 0 ? 6.9 : -9.4, s > 0 ? 9.4 : -8.2, 38, 38.14, 0, 3.4))
}
/** Up out of there without passing the boilers: rungs, and a few plates to stand on */
export const TRUNK = { x: 3.6, z: 43.7, half: 1.2 } as const
for (const [y, s] of [[3.4, 1], [6.6, -1], [9.6, 1], [14.6, 1]] as const) { const x0 = s > 0 ? 3.7 : 2.4, x1 = s > 0 ? 4.8 : 3.5; planes.push({ skin: 'grate', tint: '#b5ac9e', x0, x1, z0: 42.5, z1: 44.9, y }); unseen(slab(x0, x1, 42.5, 44.9, y - 0.08, y)) }
planes.push({ skin: 'tread', tint: '#a8a093', x0: 2.4, x1: 4.8, z0: 42.5, z1: 43.5, y: C }); unseen(slab(2.4, 4.8, 42.5, 43.5, C - 0.1, C))
for (let y = 0.4; y < A + 0.9; y += 0.36) unseen({ x: 3.6, z: 44.82, hx: 0.24, hz: 0.03, bottom: y - 0.022, top: y + 0.022 })
for (const [x0, x1, z0, z1, f] of [[2.24, 2.4, 43.36, 45.06, 'xXzZt'], [4.8, 4.96, 43.36, 45.06, 'xXzZt'], [2.4, 4.8, 44.9, 45.06, 'zZt'], [2.4, 4.8, 43.36, 43.5, 'zZt']] as const) blocks.push(box('plating', '#a59f92', x0, x1, z0, z1, A, A + 0.42, f))

// ---- On the boat deck --------------------------------------------------------------------------
/** Four of them. Three did nothing useful even then, and the last came down in some other storm. */
export const FUNNELS = [{ z: -21, top: 37 }, { z: -11.2, top: 36.4 }, { z: 16.4, top: 37 }, { z: 28.6, top: 27.2 }] as const, FUNNEL = 1.95
for (const [i, f] of FUNNELS.entries()) {
  const tint = ['#b89a72', '#ad8f68', '#b5966e', '#a68a66'][i], bands = [B + 1.5, B + 5.2, B + 8.8, B + 12, f.top].filter(y => y <= f.top)
  if (bands[bands.length - 1] !== f.top) bands.push(f.top)
  blocks.push(box('plating', '#b9b2a4', -2.7, 2.7, f.z - 2.7, f.z + 2.7, B, B + 1.5))
  for (let k = 0; k < bands.length - 1; k++) blocks.push({ ...drum('plating', bands[k] >= B + 12 ? '#6f6a64' : tint, 0, f.z, FUNNEL, bands[k], bands[k + 1]), hole: FUNNEL - 0.09, faces: k === bands.length - 2 ? 'iot' : 'o' })
}
/** The rest of the fourth, across the deck and out over the side */
export const FALLEN = { x: 4.2, z: 34.6, y: B + 1.9, half: 6.6, yaw: 82 * D } as const
for (const [w, h] of [[0.75, 1.86], [1.4, 1.35], [1.85, 0.7]]) unseen({ x: FALLEN.x, z: FALLEN.z, hx: w, hz: FALLEN.half, yaw: FALLEN.yaw, bottom: Math.max(B, FALLEN.y - h), top: FALLEN.y + h })
/** Where each boat was, and what has become of it: still on its chocks, hanging by one end, or gone and nobody knows */
export const BOATS = ([[-26.5, 'in', 'in'], [-16, 'gone', 'in'], [-5.5, 'in', 'hung'], [5, 'gone', 'gone'], [15.5, 'hung', 'in'], [26, 'in', 'gone']] as const).flatMap(([z, port, star]) => [{ z, side: -1, state: port }, { z, side: 1, state: star }] as const)
export const DAVIT = { x: 9.35, apart: 2.7, high: 3.6 } as const
for (const b of BOATS) {
  for (const e of [-1, 1]) { const z = b.z + e * DAVIT.apart; unseen({ x: b.side * DAVIT.x, z, hx: 0.09, hz: 0.09, round: true, bottom: B, top: B + DAVIT.high }); unseen({ x: b.side * (DAVIT.x - 0.55), z, hx: 0.62, hz: 0.07, bottom: B + DAVIT.high - 0.2, top: B + DAVIT.high }) }
  if (b.state === 'in') { unseen({ x: b.side * 8.35, z: b.z, hx: 0.62, hz: 3.1, bottom: B + 0.35, top: B + 1.35 }); unseen({ x: b.side * 8.35, z: b.z, hx: 1, hz: 2.7, bottom: B + 0.7, top: B + 1.4 }) }
  else if (b.state === 'gone') for (const e of [-1, 1]) unseen({ x: b.side * 8.4, z: b.z + e * DAVIT.apart, hx: 0.05, hz: 0.05, round: true, bottom: B + 1 + (e > 0 ? 0.7 : 0), top: B + DAVIT.high })
}
/** Air for people who have not needed any for some time */
export const COWLS = [[-4.4, -24.5, 2.5], [4.2, -17.4, 2.9], [-4.3, -8.6, 2.3], [4.6, 12.4, 2.7], [-4.5, 20, 2.6], [4.4, 24.6, 2.2], [-4.6, 40, 2.4], [3.6, -46.6, 2.6], [-3.4, 54.4, 2.2]] as const
export const deckAt = (z: number) => z < HOUSE.fore || z > HOUSE.aft ? A : B
for (const [x, z, tall] of COWLS) { const y = deckAt(z); unseen({ x, z, hx: 0.3, hz: 0.3, round: true, bottom: y, top: y + tall }); unseen({ x, z: z - 0.15, hx: 0.5, hz: 0.5, round: true, bottom: y + tall - 0.25, top: y + tall + 0.6 }) }
export const MASTS = [{ z: -53, top: 45, nest: 33 }, { z: 52.4, top: 43, nest: 0 }] as const
for (const m of MASTS) { unseen({ x: 0, z: m.z, hx: 0.27, hz: 0.27, round: true, bottom: A, top: m.top }); if (m.nest) { unseen({ x: 0, z: m.z, hx: 0.95, hz: 0.95, round: true, bottom: m.nest - 0.1, top: m.nest }); unseen({ x: 0, z: m.z, hx: 0.97, hz: 0.97, round: true, hole: 0.88, bottom: m.nest, top: m.nest + 1 }); for (let y = A + 0.4; y < m.nest; y += 0.4) unseen({ x: 0, z: m.z + 0.36, hx: 0.22, hz: 0.03, bottom: y - 0.025, top: y + 0.025 }) } }
/** Wire, from one place to another. Thick enough to get a hand round, and it holds. */
export interface Wire { a: readonly [number, number, number]; b: readonly [number, number, number]; r: number; sag: number }
export const WIRES: Wire[] = []
const wire = (a: Wire['a'], b: Wire['a'], r = 0.03, sag = 0) => {
  WIRES.push({ a, b, r, sag })
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), flat = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(long / 0.5), yaw = Math.atan2(b[0] - a[0], b[2] - a[2])
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), tall = Math.abs((b[1] - a[1]) / n - sag * 4 * (1 - 2 * t) / n) / 2; unseen({ x: a[0] + (b[0] - a[0]) * t, z: a[2] + (b[2] - a[2]) * t, hx: r + 0.01, hz: Math.max(0.02, flat / n / 2), yaw, bottom: y - tall - 0.035, top: y + tall + 0.035 }) }
}
for (const f of FUNNELS.slice(0, 3)) for (const s of [-1, 1]) for (const e of [-1, 1]) wire([s * FUNNEL * 0.7, B + 12, f.z + e * FUNNEL * 0.7], [s * 9.4, B + 0.4, f.z + e * 4.6], 0.024)
wire([0, 43.6, -53], [0, 42, 52.4], 0.022, 3.2); wire([0.5, 31, -53], [0.7, 34.4, -22.9], 0.035, 1.2); wire([-0.6, 33.6, -19.2], [-0.6, 33, -13], 0.035, 0.4); wire([0.8, 32.6, -9.3], [0.8, 33.4, 14.5], 0.035, 2.2); wire([-0.8, 30, -9.3], [-0.8, 30.6, 14.5], 0.035, 2.4); wire([0.4, 32, 18.2], [0.4, 36, 52.4], 0.035, 3)
wire([0, 40, -53], [0, A + 1.4, -64.6], 0.03); wire([0, 38, 52.4], [0, A + 1.4, 57.6], 0.03)
for (const m of MASTS) for (const s of [-1, 1]) for (const e of [-1.4, 1.4]) wire([0, m.top - 8, m.z], [s * (wide(m.z + e) - 0.3), A + 1, m.z + e * 1.6], 0.026)
for (const s of [-1, 1]) { wire([s * 1.8, 29.4, -21], [s * 9.35, B + DAVIT.high, -18.7], 0.03, 0.5); wire([s * 1.8, 29, -11.2], [s * 9.35, B + DAVIT.high, -8.2], 0.03, 0.5); wire([s * 1.8, 29.6, 16.4], [s * 9.35, B + DAVIT.high, 12.8], 0.03, 0.5) }
/** Ropes with nothing on the other end any more: x, z, from how high to how low */
export const ROPES = ([[-0.8, -4, 28.2, B + 2.2], [0.8, 0.6, 30.8, 14.6], [-0.8, 4.2, 28, 11.6], [0.8, 8.6, 31.4, B + 2], [2, -30, 32.4, B + 1.5], [0.4, 24, 31.8, B + 2.2], [0.4, 41, 31.4, 19], [5.2, -19.9, 27.2, B + 1.4], [-5.4, -9.7, 26.9, B + 1.7], [5.4, 14.7, 27.4, B + 1.5], [-5.2, 14.7, 27.4, B + 1.8], [0.5, -43, 31.8, 19.4], [0.4, -48.5, 31.2, 18.6], [-4.3, 6.4, B - 0.45, 10.6], [4.3, 6.2, B - 0.45, 13.4], [-3.1, -13.8, B - 0.45, 14.2], [2.6, -23.4, B - 0.45, 14.6], [4.1, -17.4, B - 0.45, 9.4], [-3, 27.6, 11.6, 2.2], [2.8, 36.2, 11.6, 1.6], [-5.6, 36.6, 11.6, 2.6], [3.2, 25.1, 11.6, 2.4], [2.9, 43.1, A - 0.3, 1.8]] as const).map(([x, z, high, low]) => {
  // Up in the open they are tied off to whichever wire is nearest
  let near = 1.6, end: { x: number; z: number; high: number } = { x, z, high }
  if (high > B + 2) for (const w of WIRES) for (let i = 0; i <= 200; i++) { const t = i / 200, p = [0, 1, 2].map(k => w.a[k] + (w.b[k] - w.a[k]) * t), py = p[1] - w.sag * 4 * t * (1 - t), d = Math.hypot(p[0] - x, py - high, p[2] - z); if (d < near) { near = d; end = { x: p[0], z: p[2], high: py } } }
  return { ...end, low, r: 0.04 }
})
for (const r of ROPES) { const n = Math.ceil((r.high - r.low) / 1.6); for (let i = 0; i < n; i++) { const top = r.high - (r.high - r.low) * i / n, bottom = r.high - (r.high - r.low) * (i + 1) / n, drop = r.high - (top + bottom) / 2; unseen({ x: r.x + drop * LEAN.x, z: r.z + drop * LEAN.z, hx: r.r + 0.02, hz: r.r + 0.02, round: true, bottom, top }) } }
/** The ribs of the skylight, which are most of what is left of it */
export const onDome = (a: number, up: number) => ({ x: Math.sin(a) * DOME.r * Math.cos(up * Math.PI / 2), y: DOME.foot + DOME.tall * Math.sin(up * Math.PI / 2), z: DOME.z + Math.cos(a) * DOME.r * Math.cos(up * Math.PI / 2) })
/** Torn right out, by whatever came down through it: ribs that stop short */
export const TORN = new Map([[2, 0.3], [3, 0.18], [4, 0.42], [11, 0.55]])
for (let i = 0; i < DOME.ribs; i++) { const a = i / DOME.ribs * Math.PI * 2, end = TORN.get(i) ?? 0.9, n = Math.ceil(end * 6); for (let k = 0; k < n; k++) { const p = onDome(a, end * k / n), q = onDome(a, end * (k + 1) / n); unseen({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, hx: 0.05, hz: Math.hypot(q.x - p.x, q.z - p.z) / 2 + 0.01, yaw: Math.atan2(q.x - p.x, q.z - p.z), bottom: p.y - 0.05, top: q.y + 0.05 }) } }
// Round the edge of the boat deck, with gaps where the boats went over
for (const s of [-1, 1]) for (const [a, b] of [[-43, -30.4], [-22.6, -20.2], [-11.8, -9.6], [-1.2, 1], [9.2, 11.4], [20.2, 22], [30.2, s > 0 ? 32.2 : 43], ...(s > 0 ? [[37.4, 43]] : [])]) rail('deck', s * 9.88, B, a, s * 9.88, B, b)
rail('deck', -9.88, B, HOUSE.fore - 0.1, -7.2, B, HOUSE.fore - 0.1); rail('deck', -5.6, B, HOUSE.fore - 0.1, 9.88, B, HOUSE.fore - 0.1); rail('deck', -9.88, B, HOUSE.aft + 0.1, 5.6, B, HOUSE.aft + 0.1); rail('deck', 7.2, B, HOUSE.aft + 0.1, 9.88, B, HOUSE.aft + 0.1)
for (const s of [-1, 1]) for (const [a, b] of [[-43, -28.6], [-27.8, -12], [-11, 8.8], [9.8, 24], [26.6, 43]]) rail('deck', s * 9.86, A, a, s * 9.86, A, b)
/** What holds the boat deck up along the open side of the promenade */
export const STANCHIONS = Array.from({ length: 21 }, (_, i) => -42 + i * 4.2)
for (const z of STANCHIONS) for (const s of [-1, 1]) unseen({ x: s * 9.86, z, hx: 0.07, hz: 0.07, round: true, bottom: A, top: B - 0.45 })
for (const l of LADDERWAYS) for (const s of [-1, 1]) rail('pipe', l.x + s * 0.72, A + 0.1, l.foot, l.x + s * 0.72, B, l.head)
/** Forward: the windlass, two capstans and a hatch nobody battened. Aft: a winch, and the hatch over the hold. */
export const WINDLASS = { x: 0, z: -58 } as const, CAPSTANS = [[-3.2, -55.4], [3.2, -55.4], [-4, 50.6], [4, 54]] as const, HATCHES = [{ x0: -2, x1: 2, z0: -50, z1: -46.4 }, { x0: -2.2, x1: 1.6, z0: 46.4, z1: 49.6 }] as const
unseen({ ...WINDLASS, hx: 1.7, hz: 0.55, bottom: A, top: A + 1.1 }); for (const [x, z] of CAPSTANS) unseen({ x, z, hx: 0.42, hz: 0.42, round: true, bottom: A, top: A + 1 })
for (const h of HATCHES) blocks.push(box('plating', '#a49d90', h.x0, h.x1, h.z0, h.z1, A, A + 0.62, 'xXzZ'), box('teak', '#8f8776', h.x0 - 0.06, h.x1 + 0.06, h.z0 - 0.06, h.z1 + 0.06, A + 0.55, A + 0.66, 'xXzZt'))

// ---- Fittings that belong to the ship ----------------------------------------------------------
/** Chimney pieces: where, and which way they look */
export const HEARTHS = [{ x: 0, z: 29.75, y: A, yaw: 180 * D, wide: 2.6 }, { x: -7.35, z: 36.8 + 1.8, y: A, yaw: 90 * D, wide: 1.9 }, { x: -4.6, z: -28.75, y: C, yaw: 0, wide: 2.4 }] as const
for (const h of HEARTHS) { const deep = 0.3, c = Math.round(Math.cos(h.yaw)), s = Math.round(Math.sin(h.yaw)), at = { x: h.x + s * (deep / 2 - 0.02), z: h.z + c * (deep / 2 - 0.02) }; for (const e of [-1, 1]) unseen({ x: at.x + c * e * (h.wide / 2 - 0.2), z: at.z - s * e * (h.wide / 2 - 0.2), hx: c ? 0.2 : deep / 2, hz: c ? deep / 2 : 0.2, bottom: h.y, top: h.y + 1.2 }); unseen({ ...at, hx: c ? h.wide / 2 : deep / 2 + 0.04, hz: c ? deep / 2 + 0.04 : h.wide / 2, bottom: h.y + 1.02, top: h.y + 1.26 }) }
/** A concert grand. It got this far across the room by itself. */
export const PIANOS = [{ x: 4.6, z: 14.4, y: A, yaw: 214 * D }, { x: -4.7, z: -10.2, y: A, yaw: 100 * D }] as const
for (const p of PIANOS) for (const [w, z0, z1] of [[0.74, -0.9, -0.1], [0.66, -0.1, 0.55], [0.48, 0.55, 1.15]]) { const m = (z0 + z1) / 2; unseen({ x: p.x + Math.sin(p.yaw) * m, z: p.z + Math.cos(p.yaw) * m, hx: w, hz: (z1 - z0) / 2, yaw: p.yaw, bottom: p.y + 0.55, top: p.y + 1 }) }
/** On the bridge */
export const HELM = { x: 0, z: -40.6 } as const, TELEGRAPHS = [-2.6, 2.6] as const
unseen({ x: 0, z: HELM.z, hx: 0.5, hz: 0.12, bottom: B, top: B + 1.35 }); for (const x of TELEGRAPHS) unseen({ x, z: -41.4, hx: 0.2, hz: 0.2, round: true, bottom: B, top: B + 1.15 }); unseen({ x: 0, z: -41.9, hx: 0.24, hz: 0.24, round: true, bottom: B, top: B + 1.2 })
/** Canopies: which beds have four posts and something hanging off them */
export const CANOPIES: { x: number; z: number; y: number; yaw: number }[] = []

// ---- Things left behind ------------------------------------------------------------------------
const OVER = [Math.PI / 2, 0] as const, BACK = [-Math.PI / 2, 0] as const, SIDE = [0, Math.PI / 2] as const
/** A flame by every bed. Nobody has worked out who lights them. */
const BEDSIDE: [x: number, z: number][] = []
const put = (k: PropKind, x: number, y: number, z: number, deg = 0, tip?: readonly [number, number], size?: number) => { props.push({ sheet: 'liner', k, x, y, z, yaw: deg * D, ...(tip && { tip }), ...(size && { size }) }) }
/** Hung from something, and out of true with the ceiling */
const hang = (k: PropKind, x: number, y: number, z: number, deg = 0, size?: number) => { const a = deg * D, c = Math.cos(a), s = Math.sin(a), lx = LEAN.x * c - LEAN.z * s, lz = LEAN.x * s + LEAN.z * c; put(k, x, y, z, deg, [-lz, lx], size) }
/** Up against a wall, by how deep it is. `side` is the wall. */
const against = (k: PropKind, room: string, side: Side, at: number, y?: number, turn = 0, size?: number) => {
  const r = roomOf.get(room)!, deg = { x: 90, X: -90, z: 0, Z: 180 }[side]
  put(k, 0, y ?? r.y, 0, deg + turn, undefined, size)
  const p = props[props.length - 1], b = propBox(p), c = Math.abs(Math.cos(b.yaw!)), s = Math.abs(Math.sin(b.yaw!)), hx = b.hx * c + b.hz * s, hz = b.hx * s + b.hz * c, gap = 0.035
  if (side === 'x' || side === 'X') { p.z = at; p.x = (side === 'x' ? r.x0 + gap + hx : r.x1 - gap - hx) - b.x } else { p.x = at; p.z = (side === 'z' ? r.z0 + gap + hz : r.z1 - gap - hz) - b.z }
}
// Everything in here is standing on something, hanging from something, or lying where it fell. Nothing is strewn about.
{
  // The staircase. The water has everything that was ever stood on the bottom floor.
  hang('chandelier', 0, DOME.foot + DOME.tall - 0.75, DOME.z, 20, 1.45); hang('chandelierShaded', -6.4, B - 0.45, 6, 0); hang('chandelierShaded', 6.4, A - 0.4, -3, 40); hang('chandelierShaded', -6.4, C - 0.4, 6.6, 70); hang('chandelierShaded', 6.4, C - 0.4, 6, 10); hang('hallLamp', -6.4, A - 0.4, -4, 0); hang('hallLamp', 6.4, B - 0.45, 6.4, 0)
  put('settee', -5.8, DD, 8.9, 118); put('armchair', 3.4, DD, 7.2, 40, BACK); put('roundTable', 0.6, DD, 5.6, 0, OVER); put('tallClock', 6.4, DD, -6.4, 12, OVER); put('bust', 4.2, DD, 2.6, 30, SIDE); put('barnacles', -2.4, DD, 7.5, 0); put('barnacles', 2.6, DD, 9.6, 90); put('carver', -4.4, DD, 4.4, 200, SIDE); put('suitcase', 1.9, DD, 8.9, 70, OVER); 
  for (const s of [-1, 1]) { against('console', 'hall', s < 0 ? 'x' : 'X', 4.6, C, s * 4); against('settee', 'hall', s < 0 ? 'x' : 'X', -3.4, C, s * -3); against('tallClock', 'hall', s < 0 ? 'x' : 'X', 9.6, C); put('bust', s * 7.3, C + 0.95, 4.9, s * -90 + 10); against('throne', 'hall', s < 0 ? 'x' : 'X', 9.8, A); against('landscape', 'hall', s < 0 ? 'x' : 'X', -2.2, C + 1.7); against('townscape', 'hall', s < 0 ? 'x' : 'X', 1.4, C + 1.55) }
  put('armchair', -6.5, A, -6.4, 40); put('armchair', 6.2, A, -6.6, 300, SIDE); put('smallTable', -6.7, A, 5.4, 10); put('vase', -6.7, A + 0.746, 5.4, 0); put('lowTable', 6.4, C, 2.3, 8, SIDE); put('candelabra', -6.9, C + 0.95, 4.3, 0); put('teaset', 0.4, C, 2.6, 0); put('papers', -1.6, A, 2.4, 0); for (const s of [-1, 1]) { blocks.push(box('marble', '#d8d0c0', s * 2.36 - 0.24, s * 2.36 + 0.24, 1.0, 1.48, DD, DD + 0.98), box('marble', '#e2dbcc', s * 2.36 - 0.29, s * 2.36 + 0.29, 0.95, 1.53, DD + 0.98, DD + 1.05)); put('lion', s * 2.36, DD + 1.05, 1.24, 180) } 
  // Dinner was the last thing anybody did properly
  const F = C
  hang('chandelier', -3, B - 0.45, -17, 30, 1.15); hang('chandelier', 2.8, B - 0.45, -25, 0, 1.15); hang('hallLamp', -5, A - 0.36, -10, 0); hang('hallLamp', 5, A - 0.36, -10, 0)
  for (const [i, [x, z, deg, tip]] of ([[-5.7, -13.4, 0, 0], [-2.2, -13.6, 20, 0], [0.9, -14.3, 0, 0], [-6, -17.6, 60, 0], [-2.8, -18.4, 0, 0], [0.4, -19.2, 40, 0], [6, -22.6, 0, 0], [3.2, -23.2, 10, 1], [0.2, -24.8, 0, 0], [-6, -22, 30, 0], [6, -26.8, 70, 0], [2.6, -27.2, 0, 0]] as const).entries()) {
    put('roundTable', x, F, z, deg, tip ? OVER : undefined)
    if (!tip) { for (const a of [20, 150, 265].slice(0, 2 + i % 2)) put('setting', x + Math.sin(a * D) * 0.42, F + 1.005, z + Math.cos(a * D) * 0.42, a); put(i % 3 ? 'candelabraLow' : 'candelabra', x + 0.05, F + 1.005, z - 0.03, deg * 3, i % 4 === 3 ? OVER : undefined); if (i % 2) put('goblet', x + 0.25, F + 1.005, z - 0.3, 0); put('bottle', x - 0.24, F + 1.005, z + 0.12, 60 * i, i % 2 ? SIDE : undefined) }
    for (let k = 0; k < 3; k++) { const a = (i * 47 + k * 118) * D, r = 1.05 + (i * 3 + k) % 3 * 0.16, fall = (i * 5 + k * 3) % 9; put('carver', x + Math.sin(a) * r, F, z + Math.cos(a) * r, a / D + 180 + (fall % 3 - 1) * 14, fall === 1 ? BACK : fall === 6 && i > 6 ? SIDE : undefined) }
  }
  against('sideboard', 'dining', 'X', -12.6); against('sideboard', 'dining', 'x', -20.2); against('console', 'dining', 'z', 4.6); put('teaset', 4.6, F + 0.949, -28.6, 10); put('pot', -7.1, F + 0.95, -20.6, 0); put('bust', 5.2, F + 0.949, -28.7, 0); against('landscape', 'dining', 'z', 4.6, F + 2.7, 0, 1.2); against('landscape', 'dining', 'x', -15.8, F + 2.55); against('townscape', 'dining', 'X', -24.4, F + 2.5, 4); against('oval', 'dining', 'x', -24.2, F + 2.6); put('mantelClock', -4.6, F + 1.27, -28.62, 0); put('candelabra', -5.4, F + 1.27, -28.6, 0); put('candelabra', -3.8, F + 1.27, -28.6, 0); against('landscape', 'dining', 'z', -4.6, F + 2.1, 0, 1.3)
  put('carver', 1.9, A, -10.2, 20); put('carver', 0.4, A, -9.6, 60, BACK); put('papers', -2.8, A, -10, 0); put('carver', -3.6, A, -9.4, 280)
  // Whatever went through the floor is on the tiles underneath
  put('roundTable', 4.4, DD, -17.2, 0, [2.6, 0.3]); put('carver', 3.1, DD, -16.2, 40, SIDE); put('carver', 5.2, DD, -18.8, 140, BACK); put('barnacles', -4.6, DD, -13, 0); put('barnacles', -4.2, DD, -22, 0); against('mirror', 'bath', 'x', -15, DD + 1.2); against('mirror', 'bath', 'x', -17.4, DD + 1.2); against('mirror', 'bath', 'X', -12, DD + 1.2, 3); put('chest', -5.4, DD, -10.6, 0); 
  // The front stair, and the offices either side of it
  hang('hallLamp', 1.4, C + 12.1, -33.5, 0); against('oval', 'forestair', 'z', -1.4, C + 3.9); against('landscape', 'forestair', 'z', 0.4, A + 3.9); put('suitcase', -2, C, -30.1, 20); put('suitcaseB', -1.5, C, -30, 80, OVER)
  put('longTable', -5.4, A, -33, 88); put('carver', -4.4, A, -33.2, 260); put('carver', -6.5, A, -32.6, 100, BACK); against('sideboard', 'writing', 'z', -6.4); against('commode', 'writing', 'Z', -5.6); put('oilLamp', -5.4, A + 0.741, -33.5, 0); put('papers', -5.2, A + 0.74, -32.6, 80, undefined, 0.5); put('papers', -4.6, A, -35.4, 0); put('books', -5.4, A + 0.741, -32.45, 30); put('mantelClock', -5.6, A + 1.212, -29.75, 180); hang('chandelierShaded', -5.4, A + HIGH, -33.2, 0, 0.8); against('townscape', 'writing', 'z', -4, A + 1.5)
  put('longTable', 5.3, A, -34.2, 2); put('throne', 5.4, A, -35.6, 6); put('switchbox', 7.2, A, -34, -90, undefined, 0.8); against('wardrobe', 'purser', 'x', -34.6); against('telephone', 'purser', 'X', -33.4, A + 1.35); put('suitcase', 4, A, -30.6, 100); put('suitcaseB', 4.3, A, -31.2, 40, OVER); put('crate', 6.6, A, -29.95, 4); put('papers', 5, A + 0.74, -34.2, 200, undefined, 0.5); put('stormLamp', 6.1, A + 0.741, -34.2, 0); put('papers', 5.8, A, -32.4, 0); hang('chandelierShaded', 5.3, A + HIGH, -33.4, 30, 0.8)
  // The captain's
  put('longTable', 0.4, A, -40.4, 6, undefined, 1.15); put('throne', 0.6, A, -38.6, 184); put('compass', -0.2, A + 0.86, -40.4, 40); put('goblet', 1.2, A + 0.86, -40.3, 0); put('papers', 0.6, A + 0.86, -40.4, 10, undefined, 0.6); against('bed', 'captain', 'x', -41.2, undefined, 90); against('wardrobe', 'captain', 'X', -38.8); put('chest', 6.4, A, -41.6, 80); put('settee', 3.6, A, -42.5, 6); against('landscape', 'captain', 'Z', 2.6, A + 1.6, 0, 1.1); put('bottle', 0, A, -39.4, 40, SIDE); against('tallClock', 'captain', 'Z', -2, undefined); hang('chandelierShaded', 0.4, A + HIGH, -40.2, 0, 0.9)
  // The bridge
  put('longTable', 3.9, B, -38.3, 3); put('compass', 3.5, B + 0.741, -38.3, 0); put('papers', 4.2, B + 0.741, -38.3, 0, undefined, 0.55); put('telephone', -1.4, B + 1.3, -37.72, 180); put('telephone', -0.9, B + 1.3, -37.72, 180); hang('hallLamp', 1.4, B + 2.8, -39.2, 0, 0.8)
  // Behind the scenes
  put('barrel', -9.1, C, -23.6, 0); put('barrel', -9.05, C, -22.7, 40); put('crate', -8.45, C, -17, 88); put('pot', -9.3, C, -6, 0); put('crate', -9.2, C, 1.4, 90); put('crate', -9.24, C + 0.35, 1.3, 84); put('bottles', -9.2, C + 0.7, 1.3, 88); put('barrel', -9.1, C, 7.2, 0, SIDE)
  // Passages
  put('commode', -7.1, C, 12.5, 90); put('vase', -7.1, C + 1.21, 12.3, 0); against('landscape', 'lobby', 'Z', 0, C + 1.35); against('settee', 'lobby', 'Z', 0.4); hang('hallLamp', 0, C + 3.1, 12.5, 0); put('suitcase', 2.4, C, 13.2, 10); 
  for (const [k, x, z, deg, tip] of [['suitcase', -3.75, 18.4, 84, 0], ['suitcaseB', -4.6, 24.1, 40, 1], ['papers', -4.2, 31.5, 0, 0], ['suitcase', 4.6, 20.2, 96, 1], ['carver', 4.5, 30.6, 240, 2], ['suitcaseB', 3.8, 35.4, 80, 0], ['papers', 4.2, 23.6, 0, 0], ['bottle', 4.1, 33, 0, 2]] as const) put(k, x, C, z, deg, tip === 1 ? OVER : tip === 2 ? SIDE : undefined)
  put('console', -1, C, 41.6, 180); put('vaseBrass', -1.3, C + 0.949, 41.65, 0); against('mirror', 'lobby-aft', 'Z', -1, C + 1.2); put('suitcase', 1.2, C, 40.2, 30); put('suitcaseB', 0.6, C, 40.5, 340); hang('hallLamp', 0, C + 2.9, 40.7, 0)
  // Fourteen cabins, each let to somebody
  for (const r of CABINS) {
    const i = +r.id.slice(-1), side = r.id.split('-')[1], { x0, x1, z0, z1 } = r, mid = (z0 + z1) / 2
    if (side === 'mid') {
      const flip = i % 2 ? 1 : -1, bz = flip > 0 ? z0 + 1.07 : z1 - 1.07, bx = i === 1 ? -1.6 : 1.5
      // Its head is where its -z is
      put('bed', bx, C, bz, flip > 0 ? 0 : 180); CANOPIES.push({ x: bx, z: bz, y: C, yaw: flip > 0 ? 0 : Math.PI })
      BEDSIDE.push([bx + (i === 1 ? 1.1 : -1.1), flip > 0 ? z0 + 0.3 : z1 - 0.3]); put('nightstand', bx + (i === 1 ? 1.1 : -1.1), C, flip > 0 ? z0 + 0.26 : z1 - 0.26, flip > 0 ? 0 : 180); put('oilLamp', bx + (i === 1 ? 1.1 : -1.1), C + 0.7, flip > 0 ? z0 + 0.26 : z1 - 0.26, 0); against('wardrobe', r.id, i % 2 ? 'X' : 'x', mid + (i === 1 ? 1.3 : i === 2 ? -1.4 : 0.6)); if (i !== 0) against('commode', r.id, 'Z', i === 1 ? -0.6 : -2.1); put('armchair', i % 2 ? 0.6 : -0.7, C, mid + flip * 1.5, 40 + i * 70, i === 2 ? BACK : undefined); put('papers', 0.2, C, mid, i * 90); hang('hallLamp', 0, C + 3.1, mid, 0); against('mirror', r.id, i % 2 ? 'x' : 'X', mid + 0.4, C + 1.1); if (i % 2) put('chest', bx, C, bz + 1.36, 90)
      continue
    }
    const port = side === 'port', inner: Side = port ? 'X' : 'x', far = (i + (port ? 0 : 1)) % 2 === 0, bed = far ? 'z' : 'Z', k = far ? 1 : -1, bz = far ? z0 : z1, ox = port ? x0 : x1, o = port ? 1 : -1
    // Bed along the end wall, foot towards the door
    put('bed', ox + o * 1.08, C, bz + k * 0.8, port ? 90 : -90); if (i % 2 === 0) CANOPIES.push({ x: ox + o * 1.08, z: bz + k * 0.8, y: C, yaw: port ? Math.PI / 2 : -Math.PI / 2 })
    BEDSIDE.push([ox + o * 0.3, bz + k * 1.85]); put('nightstand', ox + o * 0.27, C, bz + k * 1.85, port ? 90 : -90); put(i % 2 ? 'oilLamp' : 'candelabraLow', ox + o * 0.27, C + 0.7, bz + k * 1.85, 0)
    against(i % 3 ? 'wardrobe' : 'commode', r.id, far ? 'Z' : 'z', port ? x0 + 1.05 + (i % 2) * 0.2 : x1 - 1.05); if (i % 3 !== 1) against('landscape', r.id, bed, port ? x0 + 1.4 : x1 - 1.4, C + 1.55, 0, 0.8); against('mirror', r.id, inner, bz + k * 0.9, C + 1.12, 0, 0.9)
    put('armchair', port ? x1 - 1.4 : x0 + 1.4, C, mid + k * 1.1, (port ? 240 : 110) + i * 20, i === 3 ? SIDE : undefined); put('suitcase', port ? x1 - 0.7 : x0 + 0.7, C, bz + k * 0.5, 70 + i * 40, i % 2 ? OVER : undefined); if (i % 2) put('chest', ox + o * 2.45, C, bz + k * 0.9, 2)
    put(i % 2 ? 'papers' : 'books', port ? x1 - 2 : x0 + 2, C, mid, i * 50)
  }
  // The lounge
  hang('chandelier', 0, A + HIGH, 20.8, 0, 0.95); hang('chandelierShaded', -5.4, A + HIGH, 26, 20); hang('chandelierShaded', 5.6, A + HIGH, 26.4, 0); hang('chandelierShaded', -5.6, A + HIGH, 15, 0)
  put('davenport', -1.9, A, 26.4, 60); put('davenport', 2.2, A, 26.8, 292); put('lowTable', 0.2, A, 26.6, 12); put('teaset', 0.2, A + 0.559, 26.6, 60); put('chesterfield', -5.4, A, 21.6, 82, BACK); put('settee', 5.6, A, 23.2, 268); put('armchair', 3.6, A, 21.4, 200); put('armchair', 4.9, A, 18.9, 30, SIDE); put('armchair', -3.2, A, 17.4, 140); put('smallTable', -3.9, A, 18.5, 0); put('armchair', -5, A, 18.6, 80); put('smallTable', 2.4, A, 18.2, 0, OVER); put('armchair', -2.6, A, 13.4, 320, BACK); 
  against('sideboard', 'lounge', 'Z', -5.8); against('sideboard', 'lounge', 'z', -5.4); against('tallClock', 'lounge', 'z', 2.4); put('mantelClock', 0, A + 1.27, 29.62, 180); put('vaseBrass', 0.9, A + 1.27, 29.6, 0); put('candelabra', -0.9, A + 1.27, 29.6, 0); against('landscape', 'lounge', 'Z', 0, A + 1.95, 0, 1.5); against('townscape', 'lounge', 'z', 5.2, A + 1.7); against('oval', 'lounge', 'z', -3.1, A + 1.8); put('carver', 3.7, A, 13.2, 30, SIDE); put('papers', 3.2, A, 15.4, 0); put('books', -4.2, A, 28.6, 20, SIDE)
  // The smoking room
  hang('chandelierShaded', -2.6, A + HIGH, 36.4, 0); hang('chandelierShaded', 3, A + HIGH, 38, 45); put('chesterfield', -5.4, A, 40.7, 60); put('chesterfield', -5.2, A, 35.4, 120); put('lowTable', -4.6, A, 38.2, 4); put('candelabraLow', -4.7, A + 0.56, 38, 0); put('roundTable', 2.4, A, 34.2, 0); put('roundTable', 5.4, A, 36.8, 0, OVER); put('roundTable', 4.6, A, 40.6, 30); for (const [x, z, deg, tip] of [[1.3, 34.4, 80, 0], [2.7, 35.4, 190, 0], [3.5, 33.8, 280, 1], [6.4, 35.4, 0, 2], [3.6, 41, 120, 0], [5.6, 41.2, 220, 1]] as const) put('carver', x, A, z, deg, tip === 1 ? BACK : tip === 2 ? SIDE : undefined); put('bottles', 2.3, A + 1.005, 34.2, 20); put('goblet', 2.8, A + 1.005, 34.5, 0); put('goblet', 4.5, A + 1.005, 40.4, 0); against('sideboard', 'smoking', 'z', 0.8); against('landscape', 'smoking', 'x', 38.6, A + 1.95); against('landscape', 'smoking', 'Z', 3.6, A + 1.6); put('bust', -7.2, A + 1.27, 39.2, 90); against('tallClock', 'smoking', 'Z', 6.4)
  // Out in the weather
  put('crate', -4.6, B, -14.8, 10); put('crate', -4.55, B + 0.35, -14.85, 20); put('ropeCoil', 4.8, B, -26.6, 0); put('ropeCoil', -6.2, B, 11.8, 90); put('barrel', 3.9, B, 21.4, 0); put('barrel', 4.6, B, 20.9, 0, SIDE); put('chest', -5.2, B, 33.4, 86); put('suitcase', 7.4, B, -13.4, 60, OVER); put('suitcaseB', -7.2, B, -20.8, 15); put('armchair', -3.6, B, 36.6, 60, BACK); put('stormLamp', -3.4, B, 12.6, 0)
  for (const [x, z, deg] of [[-5.86, -40, -90], [5.86, -40, 90], [-2.99, -34, -90], [2.99, -34, 90]] as const) put('lifebuoy', x, B + 1.1, z, deg); for (const [side, z] of [[-1, -24.3], [-1, 9.6], [-1, 31], [1, -20.1], [1, 11.6]]) put('lifebuoy', side * 8.2, A + 1.2, z, side * 90)
  put('ropeCoil', -4.4, A, -60, 0); put('ropeCoil', 5.2, A, -47.6, 130); put('ropeCoil', 2.8, A, 54.8, 30); put('barrel', -6.6, A, -52.4, 0); put('barrel', -7.4, A, 46.4, 0, SIDE); put('crate', 5.6, A, -52, 40); put('chest', -5.4, A, 46.2, 12); 
  for (const [x, z, deg, tip] of [[-8.7, -20.4, 90, 0], [-8.8, -7, 90, 0], [-8.7, 15.4, 84, 2], [-8.8, 26, 95, 0], [8.7, -22, 270, 2], [8.8, -3.6, 272, 0], [8.7, 14.6, 260, 0], [8.8, 30.6, 270, 0]] as const) put('carver', x, A, z, deg, tip ? SIDE : undefined)
  // The bottom
  put('coalHeap', -8, 0, 36.8, 0); put('coalHeap', 8.2, 0, 40, 80, undefined, 1.1); put('coalHeap', 8.4, 0, 38.9, 200, undefined, 0.8); put('coalHeap', -2.8, 0, 33.7, 30, undefined, 0.7); put('coalSpill', 3.8, 0, 34.6, 0); put('coalSpill', -4.4, 0, 25.4, 0); put('coalSpill', 4.9, 0, 25.4, 90); put('coalSpill', -1.4, 0, 38.6, 0); 
  put('crate', -8.8, 0, 15, 90); put('barrel', 8.7, 0, 15, 0); put('barrel', 8.6, 0, 15.9, 0); put('switchbox', -3.4, DD, 14.12, 0); put('switchbox', -4.1, DD, 14.12, 0); put('barnacles', -4, 0, 41, 0); put('barnacles', 0.8, 0, 36, 60); put('barnacles', 5.8, 0, 41.2, 0); put('barnacles', -8.6, 0, 32.6, 0)
  // What the sea put there itself
  const cling = dice(77); for (let i = 0; i < 26; i++) put(cling() < 0.5 ? 'barnacles' : 'barnaclesSmall', -7 + cling() * 14, DD, -7.6 + cling() * 18.2, cling() * 360, undefined, 0.8 + cling() * 0.8)
  for (let i = 0; i < 22; i++) put('barnaclesSmall', -9 + cling() * 18, 0, 26 + cling() * 15.5, cling() * 360, undefined, 1 + cling())
}

// ---- What still works --------------------------------------------------------------------------
const WARM = '#ffc88e', COLD = '#cdd8d1', DIM = '#ffb979'
const lamp = (x: number, y: number, z: number, power: number, flicker = 0, colour = WARM, kind: Lamp['kind'] = 'cage', yaw = 0): Lamp => ({ x, y, z, colour, power, kind, flicker, yaw })
/** Brackets on walls. `yaw` is which way each looks. */
export const SCONCES: { x: number; y: number; z: number; yaw: number; lamp: number }[] = []
const lampList: Lamp[] = []
const sconce = (x: number, y: number, z: number, deg: number, power: number, flicker = 0, colour = WARM) => { SCONCES.push({ x, y, z, yaw: deg * D, lamp: lampList.length }); lampList.push(lamp(x + Math.sin(deg * D) * 0.19, y + 0.1, z + Math.cos(deg * D) * 0.19, power, flicker, colour, 'bare', deg * D)) }
{
  for (const s of [-1, 1]) { const w = s * 7.6, d = -s * 90; sconce(w, C + 2, -6.8, d, 3.8, s < 0 ? 0 : 0.6); sconce(w, C + 2, 8, d, 3.8, s < 0 ? 0.5 : 0); sconce(w, A + 2.05, 5, d, 3.4, s < 0 ? 0.6 : 0); sconce(w, A + 2.05, -3.6, d, 3.6, s < 0 ? 0 : 0.7); sconce(w, DD + 2.2, 6, d, 3.4, s < 0 ? 0 : 0.7, DIM) }
  sconce(-2.6, DD + 2.2, 11, 180, 2.6, 0, DIM); for (const n of NEWELS) if (n.lit) lampList.push(lamp(n.x, n.y + 0.86, n.z, 3.4, n.lit > 1 ? 0.55 : 0, WARM, 'bare')); lampList.push(lamp(0, B + 0.6, DOME.z + 0.4, 5.5, 0, WARM, 'bare'))
  for (const [x, z, f] of [[-7.6, -12.6, 0], [7.6, -16, 0.5], [-7.6, -18, 0.6], [7.6, -20, 0], [-7.6, -27.8, 0], [7.6, -27.6, 0.7]]) sconce(x, C + 2.65, z, x < 0 ? 90 : -90, 2.6, f); lampList.push(lamp(2.8, B - 2.2, -25, 6, 0, WARM, 'bare'), lamp(-3, B - 2.2, -17, 5, 0.4, WARM, 'bare'))
  sconce(-6, DD + 2.3, -19.6, 90, 2.4, 0, COLD); sconce(6, DD + 2.3, -14.2, -90, 2, 0.6, COLD); sconce(-6, DD + 2.3, -10, 90, 1.6, 0.5, COLD)
  sconce(-2.6, C + 2.1, -31.8, 90, 1.8); sconce(2.6, A + 2, -34.5, -90, 2, 0.5); sconce(0, B + 2.2, -29.5, 180, 1.8); sconce(-7.6, A + 2, -33.4, 90, 2); sconce(3.1, A + 2, -32.2, 90, 2.4); sconce(-3, A + 2, -37.5, 180, 1.9); sconce(7.6, A + 2, -42, -90, 1.8, 0.6); sconce(-5, B + 2, -37.6, 180, 1.3, 0.4); sconce(3, B + 2.1, -37.6, 180, 1.5)
  for (const [z, f] of [[-24.4, 0.6], [-16, 0], [-5, 0.5], [5.4, 0]]) sconce(-8.1, C + 2.05, z, -90, 1.6, f, COLD)
  sconce(-5.6, C + 2.05, 11.5, 0, 1.6); sconce(1.4, C + 2.05, 11.5, 0, 1.6, 0.5)
  // Between the doors, never in one
  for (const s of [-1, 1]) for (const [k, z] of (s < 0 ? [16.2, 22, 23.4, 29, 29.6, 35, 35.8] : [17, 21, 23.8, 28.3, 30.6, 34.1, 37.2]).entries()) sconce(k % 2 ? s * 5 : s * 3.4, C + 1.95, z, k % 2 ? -s * 90 : s * 90, 1.25, [0, 0.6, 0, 0.8, 0.45, 0, 0.7][(k + (s > 0 ? 3 : 0)) % 7])
  sconce(-2.4, C + 2, 39.4, 0, 1.5); sconce(1.8, C + 2, 42, 180, 1.4, 0.6)
  for (const r of CABINS) { const i = +r.id.slice(-1), port = r.id.includes('port'), mid = r.id.includes('mid'); if (mid) sconce(i % 2 ? 1 : -0.6, C + 1.95, i % 2 ? r.z0 : r.z1, i % 2 ? 0 : 180, 1.5, i === 1 ? 0.6 : 0); else sconce(port ? r.x1 - 1.2 : r.x0 + 1.2, C + 1.95, (i + (port ? 0 : 1)) % 2 ? r.z0 : r.z1, (i + (port ? 0 : 1)) % 2 ? 0 : 180, 1.3, [0, 0.6, 0, 0, 0.8][i]) }
  for (const [x, z, d, f] of [[-7.6, 18.7, 90, 0], [7.6, 18.7, -90, 0.5], [-7.6, 26.1, 90, 0.6], [7.6, 26.1, -90, 0], [-2, 30, 180, 0], [2, 30, 180, 0], [2.9, 11.5, 0, 0.6], [-1.9 - 0.2, 11.5, 0, 0]] as const) sconce(x, A + 2.1, z, d, 2, f)
  for (const [x, z, d, f] of [[-7.6, 34.8, 90, 0], [7.6, 34.8, -90, 0], [7.6, 38.4, -90, 0.6], [-1.4, 30.5, 0, 0.5], [-2, 43, 180, 0]] as const) sconce(x, A + 2.1, z, d, 1.8, f)
  for (const [z, f] of [[-33, 0], [-20.1, 0.6], [-7.2, 0], [10, 0.5], [22.6, 0], [35, 0.6]]) for (const s of [-1, 1]) lampList.push(lamp(s * 8.35, A + 3.2, z + (s > 0 ? 3 : 0), 1.7, s > 0 ? (f ? 0 : 0.7) : f))
  lampList.push(lamp(0, DD + 2.5, 12.4, 1.3, 0), lamp(-6, 10.4, 14.3, 5, 0), lamp(6, 10.4, 14.3, 4, 0.6), lamp(0, 9.8, 25.2, 7, 0), lamp(-9, 6.4, 28.6, 4, 0.6), lamp(9, 6.2, 22, 4.4, 0), lamp(0, 8, 34.6, 5.5, 0.4, DIM), lamp(-6.4, 3, 41.7, 4.4, 0, DIM), lamp(7.8, 6.6, 36, 3.4, 0, DIM), lamp(0, 3, 20.6, 2.6, 0.6, DIM), lamp(3.6, 6, 44.6, 2, 0), lamp(3.6, 11.6, 42.8, 1.6, 0.5), lamp(0, 3.6, 41.7, 3.2, 0, DIM))
  for (const [x, z] of BEDSIDE) lampList.push(lamp(x, C + 0.98, z, 0.85, 0, DIM, 'bare'))
  // On deck
  lampList.push(lamp(-3.05, B + 2.35, -31.6, 2.6, 0.4), lamp(3.05, B + 2.35, -31.6, 2.6), lamp(-5.95, B + 2.3, -39.6, 1.8), lamp(-2.86, B + 1.9, -11.2, 2.4, 0.6), lamp(2.86, B + 1.9, 16.4, 2.6), lamp(-2.86, B + 1.9, 28.6, 2.4), lamp(1.4, A + 2.6, HOUSE.fore - 0.4, 2.8), lamp(-1.6, A + 2.6, HOUSE.aft + 0.4, 2.8, 0.5), lamp(0, A + 4, -52.6, 3), lamp(0.3, 33.9, -52.4, 1.4, 0.6), lamp(0, A + 4.4, 52, 3))
}

// ---- Where a match starts ----------------------------------------------------------------------
const facing = (x: number, z: number, y: number, tx: number, tz: number): Spot => ({ x, y, z, yaw: Math.atan2(x - tx, z - tz) })
/** The Monster wakes up in the stokehold, up to its knees. Everybody else is as high up and as far forward as the ship goes. */
const deep = [facing(-3.4, 37.4, 0, 0, 20), facing(2.6, 38.6, 0, 0, 20), facing(-0.4, 40.6, 0, 0, 20), facing(4.4, 38.4, 0, 0, 30)]
const high = [
  facing(-1.6, -39.4, B, 0, -44), facing(2, -39.6, B, 0, -44), facing(-3.4, -41.6, B, 2, -40), facing(4.6, -40.2, B, 0, -42), facing(-7.4, -40.8, B, -7, -20), facing(7.6, -39.4, B, 7, -20), facing(-6.6, -33.4, B, 0, -10), facing(6.6, -31, B, 0, -10), facing(-4.2, -28.6, B, 0, 0), facing(3.6, -27.4, B, 0, 0), facing(-6.4, -22.4, B, 0, 10), facing(5.8, -15.2, B, 0, 10), facing(-6.2, -12.4, B, 0, 10),
  facing(-6.4, 2.2, A, 0, 4), facing(6.4, 2.2, A, 0, 4), facing(-6.4, -3.6, A, 0, 4), facing(5.9, -4.6, A, 0, 4), facing(0, -6.8, A, 0, 4), facing(-5.9, -30.4, A, -5, -40), facing(4.4, -32.4, A, 5, -40), facing(-2.2, -41.6, A, 2, -38), facing(4.6, -40, A, 0, -40), facing(0, -45, A, 0, -60), facing(4.4, -49.6, A, 0, -60), facing(-4.4, -56.8, A, 0, -40), facing(6.8, -9.8, A, 0, -20), facing(0.2, -30.3, A, 0, -36),
]
/** How many of the places at the front of the list are the Monster's */
export const LINER_DEEP = deep.length

// ---- All of it, where it really is -------------------------------------------------------------
const move = <S extends { x: number; z: number }>(list: readonly S[]) => list.map(o => ({ ...o, x: o.x + LINER.x, z: o.z + LINER.z }))
export const linerBlocks: Block[] = move(blocks), linerPlanes: Plane[] = planes.map(p => ({ ...p, z0: p.z0 + LINER.z, z1: p.z1 + LINER.z })), linerProps: Prop[] = move(props)
export const LINER_LAMPS: Lamp[] = move(lampList.map(l => ({ ...l, power: l.y > DECK.boat ? l.power : l.power * (l.colour === COLD ? 1.7 : 1.35) }))), LINER_SPAWNS: Spot[] = move([...deep, ...high])
/** Places the light is measured as well, for whatever moves about where nothing is lying to go by */
export const LINER_PROBES: { x: number; y: number; z: number }[] = move([
  ...ROOMS.flatMap(r => { const out: { x: number; y: number; z: number }[] = [], n = (a: number, b: number) => Math.max(1, Math.round((b - a) / 3.4)), i = n(r.x0, r.x1), j = n(r.z0, r.z1); for (let y = r.y + 1.1; y < r.y + r.h - 0.5; y += 4.4) for (let a = 0; a < i; a++) for (let b = 0; b < j; b++) out.push({ x: r.x0 + (r.x1 - r.x0) * (a + 0.5) / i, y, z: r.z0 + (r.z1 - r.z0) * (b + 0.5) / j }); return out }),
  ...[-6, 0, 6].flatMap(x => Array.from({ length: 12 }, (_, i) => ({ x, y: B + 1.2, z: -41 + i * 7.4 })).filter(p => Math.hypot(p.x, p.z - DOME.z) > 6 || Math.abs(p.x) > 5)), ...[-60, -56, -51, -46.5, 46, 50.5, 55].flatMap(z => [-0.55, 0.55].map(k => ({ x: wide(z) * k, y: A + 1.2, z }))), ...[-21, -11, 0, 16, 28].flatMap(z => [-4, 4].map(x => ({ x, y: 30, z }))),
])

// ---- Bumping into it ---------------------------------------------------------------------------
export const linerSolids: Solid[] = [...linerBlocks.map(({ skin: _s, tint: _t, faces: _f, unseen: _u, ...s }) => s), ...move(solids), ...solidProps(linerProps)]
const near = solidGrid(linerSolids, LINER.x, LINER.z), TOP = 46, OUT = 7
/** Which part of her somewhere is in: a room, a deck, or over the side. Null for the inside of a wall. */
export function linerZone(x: number, y: number, z: number, slack = 0.02): string | null {
  const px = x - LINER.x, pz = z - LINER.z
  for (const r of ZONES) if (px > r.x0 - slack && px < r.x1 + slack && pz > r.z0 - slack && pz < r.z1 + slack && y > r.y0 - 0.6 && y < r.y1 + 0.2) return r.id
  if (Math.abs(px) > LINER.beam + OUT || pz < LINER.bow - OUT || pz > LINER.stern + OUT) return null
  if (y > B - 0.6 && pz > HOUSE.fore - 0.4 && pz < HOUSE.aft + 0.4) return 'boat'
  if (y > A - 0.6 && (pz < HOUSE.fore - 0.1 || pz > HOUSE.aft + 0.1)) return pz < 0 ? 'bow' : 'stern'
  return Math.abs(px) > wide(pz) - 0.35 ? 'side' : null
}
/** Under the sky, where the rain gets */
export const outdoors = (x: number, y: number, z: number) => { const zone = linerZone(x, y, z); return zone === null || ['boat', 'bow', 'stern', 'side', 'prom-port', 'prom-star'].includes(zone) }
export function linerContact(point: Vector3): Vector3 | null {
  if (point.y < 0.12) return new Vector3(0, 1, 0)
  return solidContact(point, near(point))
}
/** Over the side, as far as the water. There is no floor under it. */
const overboard = (x: number, y: number, z: number) => y < A - 0.6 && Math.abs(x) > wide(z) - 0.1 && linerZone(x + LINER.x, y, z + LINER.z) === 'side'
export const linerFloor = (position: Vector3) => Math.max(overboard(position.x - LINER.x, position.y, position.z - LINER.z) ? seaAt(position.x - LINER.x, position.z - LINER.z) - 0.2 : 0, solidFloor(position, position.y, near(position)))
/** The sea gives people back. Nobody has ever worked out why. */
export function collideLiner(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  if (position.y > TOP - height) { position.y = TOP - height; velocity.y = Math.min(0, velocity.y) }
  const { floor } = collideSolids(position, previous, velocity, near(previous), height, radius), x = position.x - LINER.x, z = position.z - LINER.z
  if (overboard(x, position.y, z)) {
    if (position.y > seaAt(x, z) - 0.9) return Math.max(-50, solidFloor(position, previous.y, near(previous), radius))
    const along = Math.min(LINER.stern - 7, Math.max(LINER.bow + 14, z)), inside = along > HOUSE.fore - 1 && along < HOUSE.aft + 1
    position.set(LINER.x + (Math.sign(x) || 1) * (inside ? 9 : wide(along) - 1.4), A + 0.05, LINER.z + (inside ? Math.min(HOUSE.aft - 1.5, Math.max(HOUSE.fore + 1.5, along)) : along)); velocity.set(0, 0, 0)
    return A
  }
  // Nobody is ever left inside a wall
  if (!linerZone(position.x, position.y, position.z) && linerZone(previous.x, previous.y, previous.z)) { position.x = previous.x; position.z = previous.z; velocity.x = velocity.z = 0; return Math.max(0, solidFloor(position, previous.y, near(previous), radius)) }
  return Math.max(0, floor)
}
const drop = new Vector3()
/** What something falling here lands on. Over the side, that is the sea. */
export function linerDeck(x: number, y: number, z: number) { drop.set(x, y, z); return Math.max(overboard(x - LINER.x, y, z - LINER.z) ? seaAt(x - LINER.x, z - LINER.z) : 0, solidFloor(drop, y - 0.27, near(drop), 0.01)) }
