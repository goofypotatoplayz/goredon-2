import type { Skin } from './blocks'
import type { Gap, P } from './parkTools'

/**
 * THE REST OF THE RESORT. The waterpark was only ever the middle of it. Round all four sides of that they went on adding things for
 * twenty years, whenever there was money: caves, a spa, a taller slide tower, a diving hall, tanks with fish in them, a pool for
 * swimming in, a ballroom. Every one of them backs on to the next, so there is no outside anywhere, only the next room.
 * This says how they fit together. What is in each of them is in ./parkWest, ./parkNorth, ./parkEast and ./parkSouth.
 * Measured from the foot of the old slide tower, like everything else.
 */
export type RoomId = 'old' | 'hall' | 'spa' | 'caves' | 'drop' | 'staff' | 'stores' | 'plant' | 'palms' | 'lockers' | 'diving' | 'sealife' | 'kids' | 'fifty' | 'cafe' | 'kitchen' | 'ballroom'
/** As far as anybody can go: the inside of the outermost walls */
export const RESORT = { west: -104, east: 105, north: -95, south: 95 } as const
/** What a wall is faced with, from the floor up. The last of them goes all the way. */
type Course = readonly [skin: Skin, tint: string, to: number]
export interface Room { x0: number; x1: number; z0: number; z1: number; /** Floor to ceiling */ high: number; walls: readonly Course[] }
/** Wall to wall, measured to the middle of each wall. The hall comes first: it sticks out of the side of the old building. */
export const ROOMS: Readonly<Record<RoomId, Room>> = {
  hall: { x0: -21.5, x1: 21.5, z0: -59.5, z1: -30.5, high: 21.7, walls: [] },
  old: { x0: -40.5, x1: 62.5, z0: -30.5, z1: 60.5, high: 21.7, walls: [] },
  spa: { x0: -104, x1: -40.5, z0: -95, z1: -44, high: 5.6, walls: [['pooltile', '#8fa096', 1.5], ['plaster', '#a8a48f', 9]] },
  caves: { x0: -104, x1: -40.5, z0: -44, z1: 32, high: 8.4, walls: [['bunker', '#a79c86', 9]] },
  drop: { x0: -104, x1: -40.5, z0: 32, z1: 95, high: 31, walls: [['painted', '#7e9290', 2.4], ['formwork', '#a5a79c', 40]] },
  staff: { x0: -40.5, x1: -21.5, z0: -95, z1: -59.5, high: 3, walls: [['plaster', '#8d9a8a', 1.3], ['plaster', '#b9b29a', 9]] },
  stores: { x0: -40.5, x1: -21.5, z0: -59.5, z1: -30.5, high: 6.4, walls: [['concrete', '#b1ab9c', 9]] },
  plant: { x0: -21.5, x1: 21.5, z0: -95, z1: -59.5, high: 8.5, walls: [['bunker', '#b7b2a2', 9]] },
  palms: { x0: 21.5, x1: 44, z0: -59.5, z1: -30.5, high: 9, walls: [['brick', '#b9a893', 3.2], ['plaster', '#a9ab98', 9]] },
  lockers: { x0: 44, x1: 74, z0: -59.5, z1: -30.5, high: 3.2, walls: [['pooltile', '#b09a68', 2.1], ['plaster', '#b5ad93', 9]] },
  diving: { x0: 21.5, x1: 74, z0: -95, z1: -59.5, high: 20, walls: [['pooltile', '#a9bcc0', 3], ['formwork', '#a9aaa2', 30]] },
  sealife: { x0: 74, x1: 105, z0: -95, z1: -30.5, high: 4.6, walls: [['formwork', '#59686b', 9]] },
  kids: { x0: 62.5, x1: 105, z0: -30.5, z1: 20, high: 6.6, walls: [['pooltile', '#c0b27e', 1.2], ['plaster', '#a5b0a8', 9]] },
  fifty: { x0: 62.5, x1: 105, z0: 20, z1: 95, high: 6.9, walls: [['pooltile', '#c3cbc2', 2.2], ['brick', '#b4ab9b', 9]] },
  cafe: { x0: -40.5, x1: 12, z0: 60.5, z1: 95, high: 5.2, walls: [['wood', '#a08c70', 1.1], ['plaster', '#b3a78c', 9]] },
  kitchen: { x0: 12, x1: 24, z0: 60.5, z1: 95, high: 3.2, walls: [['pooltile', '#c9cabb', 2.3], ['plaster', '#a9a591', 9]] },
  ballroom: { x0: 24, x1: 62.5, z0: 60.5, z1: 95, high: 6, walls: [['mahogany', '#b09a86', 1.05], ['damask', '#b3a48c', 9]] },
}
const LIST = Object.entries(ROOMS) as [RoomId, Room][]
/** Which of them somewhere is in, going by the floor plan. Off the edge of it is the nearest thing to the middle. */
export function roomAt(x: number, z: number): RoomId { for (const [id, r] of LIST) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return id; return 'old' }

/** A way through. `at` is the middle of the wall it goes through, which runs `way`. */
export interface Door extends Gap { way: 'x' | 'z'; at: number; /** Low down, and only for whoever fits */ crawl?: boolean }
const door = (way: 'x' | 'z', at: number, from: number, to: number, high = 2.8, low = 0): Door => ({ way, at, from, to, low, high })
export const DOORS: readonly Door[] = [
  // Out of the old building, on every side
  door('z', -40.5, -5.2, -1.8, 3), door('z', -40.5, 18.2, 21.6, 3), door('z', -40.5, 41.6, 45.2, 3.4), door('x', -30.5, -36.6, -33.4), door('x', -30.5, 25, 28.4, 3), door('x', -30.5, 45.6, 49),
  door('z', 62.5, 8.2, 11.4), door('z', 62.5, 54.4, 57.6), door('x', 60.5, -27.2, -24.3), door('x', 60.5, 28.5, 31.4),
  // The hall: over the sills of its windows, and up behind where the waves came from
  ...[-21.5, 21.5].flatMap(x => [[-54, -50.4], [-47.6, -44], [-41.2, -37.6], [-34.8, -31.2]].map(([from, to]) => door('z', x, from, to, 5.6, 1.15))), door('x', -59.5, 5.2, 8.2, 5.1, 2.3),
  // West
  door('x', -44, -97, -94), door('x', -44, -64, -60.6), door('z', -40.5, -88.5, -86, 2.5), door('z', -40.5, -67, -64.4, 2.5), door('x', 32, -99, -95.8), door('x', 32, -52, -48.6, 3.4), door('z', -40.5, -36, -33.2), door('z', -40.5, 68, 71.6, 3), door('z', -40.5, 86, 89),
  // North
  door('x', -59.5, -32.4, -29.6, 2.5), door('z', -21.5, -79.4, -76.6, 2.5), door('z', -21.5, -66, -63.4, 2.5), door('z', 21.5, -90, -87), door('z', 21.5, -68, -65.2), door('z', 44, -55, -52.4, 2.5), door('z', 44, -38, -35.4, 2.5), door('x', -59.5, 31, 34.4), door('x', -59.5, 49, 51.6, 2.5), door('x', -59.5, 66, 68.6, 2.5),
  // East, and round to the south
  door('z', 74, -47, -44.4, 2.5), door('x', -30.5, 65.5, 68.5, 2.5), door('z', 74, -82, -78.6), door('x', -30.5, 80, 83.4), door('x', -30.5, 97, 100), door('x', 20, 66, 69.4), door('x', 20, 97, 100.4), door('z', 62.5, 66, 69.4), door('z', 62.5, 86.4, 89), door('z', 24, 64, 66.6, 2.4), door('z', 24, 84, 86.6, 2.4), door('z', 12, 66.5, 69.1, 2.4), door('z', 12, 80, 82.6, 2.4),
]
/** Where the family slide goes through from the tall tower into the caves */
export const BURROW = { x: -80, y: 2.8, half: 1.75 } as const
const HOLES: readonly Door[] = [...DOORS, door('x', 32, BURROW.x - BURROW.half, BURROW.x + BURROW.half, BURROW.y + 1.65, BURROW.y - 1.5), /** Somewhere to put a tray through */ door('z', 12, 71.5, 76.5, 2.1, 1.05)]
/** Everything cut through one line on the plan */
export const gapsIn = (way: 'x' | 'z', at: number): Gap[] => HOLES.filter(d => d.way === way && d.at === at)

/** Windows to the outside. All of them have bars, and nobody gets out by one. */
export interface Glazing { way: 'x' | 'z'; at: number; from: number; to: number; low: number; high: number; panes: number; rows: number; room: RoomId }
const glaze = (room: RoomId, way: 'x' | 'z', at: number, low: number, high: number, panes: number, rows: number, spans: readonly P[]): Glazing[] => spans.map(([from, to]) => ({ room, way, at, from, to, low, high, panes, rows }))
export const WING_GLAZING: readonly Glazing[] = [
  ...glaze('drop', 'x', RESORT.south, 8, 27, 3, 6, [[-99, -92], [-86, -79], [-73, -66], [-60, -53]]), ...glaze('drop', 'z', RESORT.west, 13, 26, 3, 4, [[40, 47], [55, 62], [78, 85]]),
  ...glaze('diving', 'x', -59.5, 11, 17.8, 4, 3, [[26, 34], [38, 46], [50, 58], [62, 70]]), ...glaze('cafe', 'x', RESORT.south, 0.5, 4.3, 4, 2, [[-37, -29], [-26.4, -18.4], [-15.8, -7.8], [-5.2, 2.8]]),
  ...glaze('ballroom', 'x', RESORT.south, 1.7, 4.8, 2, 3, [[31, 34], [40, 43], [49, 52]]), ...glaze('fifty', 'z', RESORT.east, 3.4, 6.1, 4, 2, [[25, 33], [39, 47], [53, 61], [67, 75], [81, 89]]), ...glaze('fifty', 'x', RESORT.south, 3.4, 6.1, 4, 2, [[72, 80], [86, 94]]),
  ...glaze('kids', 'z', RESORT.east, 2.4, 5.4, 3, 2, [[-25, -19], [-13, -7], [1, 7]]), ...glaze('caves', 'z', RESORT.west, 3.6, 7, 3, 2, [[-22, -15], [6, 13]]), ...glaze('plant', 'x', RESORT.north, 5.6, 7.6, 3, 1, [[-17, -11], [6, 12]]), ...glaze('sealife', 'z', RESORT.east, 3.2, 4.2, 4, 1, [[-88, -80], [-46, -38]]), ...glaze('spa', 'z', RESORT.west, 1.6, 2.7, 3, 1, [[-78, -73], [-65, -60]]), ...glaze('staff', 'x', RESORT.north, 1.5, 2.6, 2, 1, [[-39, -36], [-27, -24]]),
]
/** Holes in the ceilings, with a kerb round each and what is left of its glass */
export const SKYLIGHTS: readonly { room: RoomId; x0: number; x1: number; z0: number; z1: number }[] = [
  { room: 'kids', x0: 70, x1: 73.4, z0: -22, z1: -6 }, { room: 'kids', x0: 82, x1: 86, z0: -14, z1: 6 }, { room: 'kids', x0: 94.6, x1: 98, z0: -4, z1: 12 }, { room: 'fifty', x0: 81.6, x1: 86.4, z0: 32, z1: 44 }, { room: 'fifty', x0: 81.6, x1: 86.4, z0: 50, z1: 62 }, { room: 'fifty', x0: 81.6, x1: 86.4, z0: 68, z1: 80 },
  { room: 'drop', x0: -90, x1: -86, z0: 38, z1: 88 }, { room: 'drop', x0: -62, x1: -58, z0: 38, z1: 88 }, { room: 'diving', x0: 40, x1: 43.6, z0: -92, z1: -64 }, { room: 'diving', x0: 54, x1: 57.6, z0: -92, z1: -64 },
  { room: 'caves', x0: -92, x1: -86, z0: -33, z1: -26 }, { room: 'caves', x0: -77, x1: -69, z0: -9, z1: 0 }, { room: 'caves', x0: -58, x1: -53, z0: 9, z1: 16 }, { room: 'spa', x0: -77, x1: -69, z0: -73, z1: -65 },
  { room: 'stores', x0: -35, x1: -32, z0: -53, z1: -49 }, { room: 'stores', x0: -30, x1: -27, z0: -41, z1: -37 }, { room: 'lockers', x0: 52, x1: 54, z0: -46, z1: -44 }, { room: 'lockers', x0: 63.6, x1: 65.6, z0: -50, z1: -48 }, { room: 'cafe', x0: -34, x1: -31, z0: 66, z1: 82 }, { room: 'cafe', x0: -8, x1: -5, z0: 72, z1: 90 }, { room: 'ballroom', x0: 41, x1: 45, z0: 74, z1: 78 },
]
/** The palm house has no ceiling, only glass */
export const GLASSHOUSE = { ridge: 2.6, bays: 9 } as const

// ---- What can be seen from where ---------------------------------------------------------------
const NEXT = new Map<RoomId, { door: Door; to: RoomId }[]>(LIST.map(([id]) => [id, []]))
for (const d of HOLES) { const m = (d.from + d.to) / 2, [a, b] = d.way === 'x' ? [roomAt(m, d.at - 0.6), roomAt(m, d.at + 0.6)] : [roomAt(d.at - 0.6, m), roomAt(d.at + 0.6, m)]; NEXT.get(a)!.push({ door: d, to: b }); NEXT.get(b)!.push({ door: d, to: a }) }
// The hall is open to the yard along the whole of one side
const OPEN: Partial<Record<RoomId, RoomId>> = { hall: 'old', old: 'hall' }
export const neighbours = (id: RoomId): readonly RoomId[] => [...new Set([...NEXT.get(id)!.map(n => n.to), ...(OPEN[id] ? [OPEN[id]] : [])])]
/** Metres to a doorway before nobody could say whether there was a room behind it */
const TOO_FAR = 46
const TURN = Math.PI * 2, turned = (a: number) => a - Math.round(a / TURN) * TURN
/**
 * Every room somebody standing at (x, z) could see any of: their own, and then through each door into the next, and through that one's doors
 * for as long as there is a straight line through all of them. Everything else need not be drawn. Heights do not come into it.
 * `facing` is which way they are looking, 0 north and round towards east: then it is only that way, and a good bit to either side of it.
 */
export function roomsSeen(x: number, z: number, out = new Set<RoomId>(), facing?: number): Set<RoomId> {
  out.clear()
  const look = (id: RoomId, mid: number, half: number, deep: number, last?: RoomId) => {
    out.add(id)
    if (OPEN[id] && OPEN[id] !== last) look(OPEN[id], mid, half, deep, id)
    if (deep > 5) return
    for (const { door: d, to } of NEXT.get(id)!) {
      const [ax, az, bx, bz] = d.way === 'x' ? [d.from, d.at, d.to, d.at] : [d.at, d.from, d.at, d.to], off = Math.abs(d.way === 'x' ? z - d.at : x - d.at), along = d.way === 'x' ? x : z
      // In the doorway, or as good as: all of whatever is next
      if (off < 0.9 && along > d.from - 0.8 && along < d.to + 0.8) { if (!deep) look(to, mid, half, 1); continue }
      if (off < 0.05) continue
      // A doorway that far across the building is a smudge in the dark, whatever is through it
      if (Math.hypot(off, Math.max(0, d.from - along, along - d.to)) > TOO_FAR) continue
      const a = Math.atan2(ax - x, az - z), wide = turned(Math.atan2(bx - x, bz - z) - a), middle = a + wide / 2, h = Math.abs(wide) / 2 + 0.012, apart = turned(middle - mid)
      const low = Math.max(-half, apart - h), high = Math.min(half, apart + h)
      if (half < Math.PI && low >= high || (d.way === 'x' ? Math.sign(z - d.at) !== Math.sign(centre(id, 'z') - d.at) : Math.sign(x - d.at) !== Math.sign(centre(id, 'x') - d.at))) continue
      // Two doors off, a crack no wider than a finger held out at arm's length is only ever dark
      if (deep > 0 && half < Math.PI && high - low < 0.045) continue
      if (half >= Math.PI) look(to, middle, h, deep + 1); else look(to, mid + (low + high) / 2, (high - low) / 2, deep + 1)
    }
  }
  look(roomAt(x, z), facing ?? 0, facing === undefined ? Math.PI : 1.4, 0)
  return out
}
const centre = (id: RoomId, way: 'x' | 'z') => way === 'x' ? (ROOMS[id].x0 + ROOMS[id].x1) / 2 : (ROOMS[id].z0 + ROOMS[id].z1) / 2
