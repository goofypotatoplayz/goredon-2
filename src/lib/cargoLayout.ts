import { statueSolid } from './statue'
import { Vector3 } from 'three'
import { NavGrid } from './navGrid'
import { glass, houseCeiling, houseSolids, STAIRWELL } from './nuthouse'
import { collideSolids, solidContact, solidFloor, type Solid } from './solids'

/**
 * The cargo ship, traced from the hand-drawn map. Every room and hallway is one closed shape;
 * wherever two of them overlap there is a doorway, and what is left of the outlines becomes wall.
 */
export interface Spot { x: number; z: number }
export interface Area {
  id: string
  /** What the sign over the door says; hallways have none */
  name?: string
  points: Spot[]
  height: number
  /** Sides made of glass, looking out into space */
  glass?: number[]
}
/** One stretch of wall. `nx, nz` points into the room. */
export interface Wall { area: string; a: Spot; b: Spot; nx: number; nz: number; length: number; bottom: number; top: number; glass: boolean }
export interface Locker extends Spot { /** Same as a mesh's rotation.y; the door faces +Z before turning */ yaw: number; area: string }

const SCALE = 0.055
/** From a point on the drawing (1500 by 2000) to metres. The top of the page is -Z. */
export const at = (px: number, py: number): Spot => ({ x: (px - 710) * SCALE, z: (py - 1000) * SCALE })
const box = (x1: number, y1: number, x2: number, y2: number) => [at(x1, y1), at(x2, y1), at(x2, y2), at(x1, y2)]
const HALL = 52 // Hallway width on the drawing: just under 3 metres
/** A hallway that sweeps round a corner */
function bend([x0, y0]: number[], [cx, cy]: number[], [x1, y1]: number[], width = HALL) {
  const left: Spot[] = [], right: Spot[] = [], steps = 9
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1
    const dx = u * (cx - x0) + t * (x1 - cx), dy = u * (cy - y0) + t * (y1 - cy), long = Math.hypot(dx, dy)
    left.push(at(x + dy / long * width / 2, y - dx / long * width / 2)); right.unshift(at(x - dy / long * width / 2, y + dx / long * width / 2))
  }
  return [...left, ...right]
}

export const PLASMA = { ...at(710, 570), radius: 175 * SCALE, base: 3.9, tank: 2.6 }
const HIGH = 4.2, LOW = 3.2

export const AREAS: Area[] = [
  { id: 'server', name: 'SERVER ROOM', points: box(500, 45, 890, 250), height: HIGH, glass: [0] },
  { id: 'plasma', name: 'PLASMA FUEL ROOM', points: Array.from({ length: 32 }, (_, i) => { const a = (i + 0.5) / 32 * Math.PI * 2; return { x: PLASMA.x + Math.cos(a) * PLASMA.radius, z: PLASMA.z + Math.sin(a) * PLASMA.radius } }), height: 7 },
  { id: 'captain', name: "CAPTAIN'S ROOM", points: [at(182, 582), at(182, 470), at(212, 410), at(300, 410), at(327, 455), at(327, 582)], height: HIGH, glass: [0, 1, 2, 3] },
  { id: 'gun', name: 'GUN ROOM', points: box(222, 775, 372, 1110), height: HIGH, glass: [3] },
  { id: 'gym', name: 'THE GYM', points: box(1075, 500, 1240, 900), height: HIGH, glass: [1] },
  { id: 'lobby', name: 'LOBBY', points: box(850, 980, 1070, 1240), height: HIGH },
  { id: 'dock', name: 'DOCK YARD', points: [at(355, 1275), at(525, 1275), at(540, 1290), at(540, 1722), at(372, 1715)], height: 6, glass: [4] },
  { id: 'engine', name: 'ENGINE ROOM', points: box(595, 1200, 820, 1450), height: HIGH },
  { id: 'spawn', name: 'SAFE ZONE', points: box(660, 1635, 795, 1755), height: 3.6, glass: [2] },
  { id: 'thruster-bay', name: 'THRUSTER ENGINE ROOM', points: box(1045, 1270, 1180, 1600), height: 6, glass: [1] },
  { id: 'thruster', name: 'THRUSTER ENGINE ROOM', points: [at(880, 1590), at(1000, 1590), at(1000, 1645), at(1145, 1645), at(1145, 1885), at(1010, 1880), at(890, 1850)], height: HIGH, glass: [3] },

  { id: 'hall-server', points: box(681, 245, 733, 400), height: LOW },
  { id: 'hall-captain', points: box(322, 530, 545, 582), height: LOW },
  { id: 'hall-west', points: box(470, 577, 522, 1140), height: LOW },
  { id: 'hall-gun', points: box(367, 905, 735, 957), height: LOW },
  { id: 'hall-centre', points: box(681, 735, 733, 1205), height: LOW },
  { id: 'hall-gym-north', points: box(880, 550, 1080, 602), height: LOW },
  { id: 'hall-gym-south', points: box(728, 725, 1080, 777), height: LOW },
  { id: 'hall-lobby-north', points: box(728, 905, 1000, 957), height: LOW },
  { id: 'hall-east', points: box(948, 597, 1000, 985), height: LOW },
  { id: 'hall-gym-lobby', points: [at(1082, 895), at(1134, 895), at(1134, 1055), at(1065, 1055), at(1065, 1003), at(1082, 1003)], height: LOW },
  { id: 'hall-dock-bend', points: bend([438, 1281], [438, 1111], [600, 1111]), height: LOW },
  { id: 'hall-lobby-west', points: box(590, 1085, 855, 1137), height: LOW },
  { id: 'hall-thruster-bend', points: bend([1064, 1137], [1125, 1140], [1125, 1276]), height: LOW },
  { id: 'hall-lobby-south', points: box(922, 1235, 974, 1595), height: LOW },
  { id: 'hall-engine', points: box(815, 1330, 927, 1382), height: LOW },
  { id: 'hall-cross', points: box(535, 1492, 1050, 1544), height: LOW },
  { id: 'hall-spawn', points: box(701, 1445, 753, 1640), height: LOW },
  { id: 'hall-thruster', points: box(1055, 1595, 1130, 1650), height: LOW },

  // Not on the drawing. Not on any drawing. Last in the list, so nothing else moved when it turned up.
  { id: 'flesh', name: 'FLESH ROOM', points: box(757, 790, 938, 893), height: 3.7 },
  { id: 'hall-flesh', points: box(728, 819, 762, 863), height: LOW },
  // Not on the drawing either. A way in from the safe zone for people, and a way out to the ship for whatever they are sitting in.
  { id: 'garage', name: 'GARAGE', points: [at(570, 1540), at(626, 1540), at(626, 1580), at(650, 1580), at(650, 1721), at(664, 1721), at(664, 1753), at(548, 1753), at(548, 1580), at(570, 1580)], height: 4.2 },
]
/** Grown, not built: no lockers, no litter, no lamps anyone installed */
export const GROWN = ['flesh', 'hall-flesh']
export const area = (id: string) => AREAS.find(a => a.id === id)!
const isHall = (a: Area) => a.id.startsWith('hall')

const contains = (points: Spot[], x: number, z: number) => {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const p = points[i], q = points[j]
    if ((p.z > z) !== (q.z > z) && x < (q.x - p.x) * (z - p.z) / (q.z - p.z) + p.x) inside = !inside
  }
  return inside
}
export const centreOf = (a: Area): Spot => ({ x: (Math.min(...a.points.map(p => p.x)) + Math.max(...a.points.map(p => p.x))) / 2, z: (Math.min(...a.points.map(p => p.z)) + Math.max(...a.points.map(p => p.z))) / 2 })
/** Which shape a spot belongs to; rooms win over the hallway poking into them. */
export const areaAt = (x: number, z: number) => AREAS.find(a => contains(a.points, x, z))
/** Height of the ceiling over a spot, 0 outside the ship. There is a restaurant over some of it, so it matters how far up you are asking from. */
export const ceilingAt = (x: number, z: number, y = 0) => houseCeiling(x, z, y) || AREAS.reduce((top, a) => a.height > top && contains(a.points, x, z) ? a.height : top, 0)

export const SPAWN: Spot = centreOf(area('spawn'))
/** Monsters stay out of the spawn room and the last stretch of hallway in front of it. */
const SAFE_LINE = at(0, 1572).z
export const SAFE_DOOR = { x: at(727, 0).x, z: SAFE_LINE, width: HALL * SCALE }
/** The same thing across the way out of the garage */
export const GARAGE_DOOR = { x: at(598, 0).x, z: SAFE_LINE, width: 56 * SCALE }
export const isSafe = (x: number, z: number) => z > SAFE_LINE && x > at(546, 0).x && x < at(800, 0).x
/** Where carts turn up, which way they are facing when they do, and the button for one */
export const GARAGE = { pad: at(598, 1658), yaw: 0, button: { ...at(638, 1612), yaw: -Math.PI / 2 } }

/** Where the Mimic takes people. The door is the narrow part of the throat, `den` is where it stands and waits. */
export const FLESH = { door: { ...at(746, 841), width: 44 * SCALE, height: LOW }, den: at(905, 841), low: at(757, 790), high: at(938, 893) }
export const inFlesh = (x: number, z: number, deep = 0) => x > FLESH.low.x + deep && x < FLESH.high.x && z > FLESH.low.z && z < FLESH.high.z

// ---- Walls ------------------------------------------------------------------------------------
/** The way upstairs is not one of the rooms down here, but the lobby still has to have a hole in it */
const OPENINGS: readonly { points: Spot[]; height: number }[] = [...AREAS, STAIRWELL]
function buildWalls(): Wall[] {
  return AREAS.flatMap(own => {
    const { points } = own
    const turning = points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p.x * q.z - q.x * p.z }, 0) > 0 ? 1 : -1
    return points.flatMap((a, edge) => {
      const b = points[(edge + 1) % points.length], dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz)
      const nx = -dz / length * turning, nz = dx / length * turning
      const cuts = [0, 1]
      for (const other of OPENINGS) if (other !== own) other.points.forEach((c, i) => {
        const d = other.points[(i + 1) % other.points.length], ex = d.x - c.x, ez = d.z - c.z, cross = dx * ez - dz * ex
        if (Math.abs(cross) < 1e-9) return
        const t = ((c.x - a.x) * ez - (c.z - a.z) * ex) / cross, s = ((c.x - a.x) * dz - (c.z - a.z) * dx) / cross
        if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t)
      })
      cuts.sort((p, q) => p - q)
      const pieces: Wall[] = []
      for (let i = 0; i + 1 < cuts.length; i++) {
        if ((cuts[i + 1] - cuts[i]) * length < 0.004) continue
        const mid = (cuts[i] + cuts[i + 1]) / 2, x = a.x + dx * mid, z = a.z + dz * mid
        // An opening is as tall as the lower ceiling; a taller room keeps its wall above it
        const opening = OPENINGS.reduce((top, o) => o !== own && o.height > top && contains(o.points, x, z) ? o.height : top, 0)
        if (opening >= own.height) continue
        const from = { x: a.x + dx * cuts[i], z: a.z + dz * cuts[i] }, to = { x: a.x + dx * cuts[i + 1], z: a.z + dz * cuts[i + 1] }
        const last = pieces[pieces.length - 1]
        if (last && last.bottom === opening && Math.hypot(last.b.x - from.x, last.b.z - from.z) < 0.01) { last.b = to; last.length = Math.hypot(to.x - last.a.x, to.z - last.a.z) }
        else pieces.push({ area: own.id, a: from, b: to, nx, nz, length: Math.hypot(to.x - from.x, to.z - from.z), bottom: opening, top: own.height, glass: !!own.glass?.includes(edge) })
      }
      return pieces
    })
  })
}
export const WALLS = buildWalls()
const THICK = 0.3
const wallSolids: Solid[] = WALLS.map(w => ({
  x: (w.a.x + w.b.x) / 2 - w.nx * THICK / 2, z: (w.a.z + w.b.z) / 2 - w.nz * THICK / 2,
  hx: w.length / 2, hz: THICK / 2, bottom: w.bottom, top: w.top + 1, yaw: Math.atan2(-(w.b.z - w.a.z), w.b.x - w.a.x),
}))

// ---- Furniture that gets in the way ------------------------------------------------------------
/** Everything here is drawn by CargoShip with the same numbers. Sizes are full width, depth and height in metres. */
export type PropKind = 'rack' | 'chair' | 'console' | 'table' | 'turret' | 'crate' | 'treadmill' | 'bench' | 'weights' | 'bag' | 'sofa' | 'desk' | 'vending' | 'shuttle' | 'engine' | 'cone' | 'gun-rack' | 'cot' | 'medic' | 'container'
export interface Prop extends Spot { kind: PropKind; w: number; d: number; h: number; yaw: number; bottom?: number; round?: boolean; /** Something else goes on top of it */ bare?: boolean }
const prop = (kind: PropKind, spot: Spot, w: number, d: number, h: number, yaw = 0, more: Partial<Prop> = {}): Prop => ({ kind, ...spot, w, d, h, yaw, ...more })
const SOUTH = 0, EAST = Math.PI / 2, NORTH = Math.PI, WEST = -Math.PI / 2

export const PROPS: Prop[] = [
  // Two rows of servers with an aisle down the middle, open where the hallway comes in
  ...[535, 575, 615, 775, 815, 855].flatMap(x => [prop('rack', at(x, 110), 1.7, 0.9, 2.5, SOUTH), prop('rack', at(x, 178), 1.7, 0.9, 2.5, NORTH)]),
  prop('chair', at(258, 470), 0.8, 0.8, 1.3, NORTH), prop('console', at(256, 432), 2.6, 0.7, 0.95, SOUTH), prop('table', at(216, 545), 1.6, 1, 0.75),
  prop('turret', at(243, 985), 1.7, 1.5, 1.7, WEST), prop('turret', at(243, 1055), 1.7, 1.5, 1.7, WEST),
  prop('crate', at(345, 800), 1.1, 1.1, 1), prop('crate', at(323, 797), 0.8, 0.8, 0.7, 0.3), prop('crate', at(350, 1085), 1.2, 1, 1.1, 0.1),
  ...[545, 600, 655].map(y => prop('treadmill', at(1215, y), 1, 2, 1.2, EAST)),
  prop('bench', at(1165, 720), 0.6, 1.6, 0.5, 0.2), prop('bench', at(1165, 780), 0.6, 1.6, 0.5, -0.1), prop('weights', at(1222, 760), 2.6, 0.6, 1, WEST), prop('bag', at(1120, 850), 0.55, 0.55, 1.9, 0, { round: true, bottom: 0.7 }),
  prop('desk', at(1010, 1185), 3.2, 0.8, 1.05, NORTH), prop('sofa', at(885, 1190), 2.2, 0.85, 0.7, EAST), prop('sofa', at(905, 1040), 2.2, 0.85, 0.7, 0.25), prop('vending', at(1055, 1215), 0.9, 0.8, 1.95, NORTH),
  prop('shuttle', at(445, 1560), 5.2, 2.2, 1.6), prop('shuttle', at(445, 1655), 5.2, 2.2, 1.6),
  prop('crate', at(515, 1320), 1.2, 1.2, 1.1), prop('crate', at(515, 1344), 1.1, 1.1, 0.9, 0.2), prop('crate', at(385, 1400), 1.3, 1.1, 1.1, -0.2), prop('crate', at(500, 1440), 1.1, 1.1, 1, 0.5),
  // Three crates. Whatever was in them is not in them now.
  prop('container', at(396, 1441), 2.3, 3, 2.4, EAST), prop('container', at(396, 1491), 2.3, 3, 2.4, EAST), prop('container', at(507, 1493), 2.3, 3, 2.4, WEST),
  ...[1285, 1335, 1388].map(y => prop('engine', at(622, y), 1.7, 2.1, 2.1, EAST)),
  prop('engine', at(790, 1250), 1.5, 2, 1.9, WEST),
  prop('cone', at(1172, 1435), 5.4, 5.4, 5, 0, { round: true }),
  prop('console', at(970, 1862), 3.2, 0.8, 1, NORTH), prop('cone', at(1100, 1850), 2.4, 2.4, 2.8, 0, { round: true }), prop('crate', at(915, 1700), 1.1, 1.1, 1, 0.4),
  prop('gun-rack', at(674, 1694), 2.6, 0.5, 1.75, EAST), prop('cot', at(778, 1722), 1, 2.1, 0.5), prop('medic', at(784, 1665), 0.9, 0.45, 1.5, WEST), prop('table', at(718, 1744), 2.9, 0.8, 0.56, NORTH, { bare: true }),
  // Spares, for something
  prop('crate', at(559, 1738), 1, 1, 0.9, 0.12), prop('crate', at(577, 1741), 0.8, 0.8, 0.7, -0.2), prop('engine', at(564, 1600), 1.5, 1.9, 1.8, EAST),
]
/**
 * THE SHAFT. A hatch in the floor of the dock yard that is not on any of the plans, with the lid gone and the wind coming up it. There is no bottom to it, in here.
 * Half as wide each way as it is on the inside; the kerb round it is low enough to fall over on one side, where something has bent it.
 */
export const SHAFT = { ...at(449, 1386), hx: 1.3, hz: 1.12, yaw: 0.16, kerb: 0.5, bent: 0.3, thick: 0.2, /** Metres down that it stops being the cargo ship */ gone: -7, deep: 34 } as const
const inShaftBox = (x: number, z: number, more: number) => { const dx = x - SHAFT.x, dz = z - SHAFT.z, cos = Math.cos(SHAFT.yaw), sin = Math.sin(SHAFT.yaw); return Math.abs(dx * cos - dz * sin) < SHAFT.hx + more && Math.abs(dx * sin + dz * cos) < SHAFT.hz + more }
/** Over the hole, so there is no floor */
export const overShaft = (x: number, z: number) => inShaftBox(x, z, 0)
const shaftSolids: Solid[] = ([[0, 1], [0, -1], [1, 0], [-1, 0]] as const).map(([sx, sz]) => { const x = sx * (SHAFT.hx + SHAFT.thick / 2), z = sz * (SHAFT.hz + SHAFT.thick / 2), cos = Math.cos(SHAFT.yaw), sin = Math.sin(SHAFT.yaw); return { x: SHAFT.x + x * cos + z * sin, z: SHAFT.z - x * sin + z * cos, hx: sx ? SHAFT.thick / 2 : SHAFT.hx + SHAFT.thick, hz: sz ? SHAFT.thick / 2 : SHAFT.hz, yaw: SHAFT.yaw, bottom: -SHAFT.deep, top: sz === 1 ? SHAFT.bent : SHAFT.kerb } })

/** Where a player stands to use the gun rack */
export const GUN_RACK = { x: PROPS.find(p => p.kind === 'gun-rack')!.x, z: PROPS.find(p => p.kind === 'gun-rack')!.z }

/** Under the window of the same room: a table with spare arms on it (lib/limbWork.ts) */
export const BENCH = { x: at(718, 0).x, z: at(0, 1744).z, top: 0.6 } as const

/** Abaddon again, in the corner of the lobby */
export const LOBBY_STATUE = { ...at(1040, 996), yaw: -0.3 }

const propSolids: Solid[] = [
  ...PROPS.map(p => ({ x: p.x, z: p.z, hx: p.w / 2, hz: p.d / 2, bottom: p.bottom ?? 0, top: (p.bottom ?? 0) + p.h, yaw: p.yaw, round: p.round })),
  { x: PLASMA.x, z: PLASMA.z, hx: PLASMA.base, hz: PLASMA.base, bottom: 0, top: 0.45, round: true },
  { x: PLASMA.x, z: PLASMA.z, hx: PLASMA.tank, hz: PLASMA.tank, bottom: 0, top: 8, round: true },
  statueSolid(LOBBY_STATUE),
]

// ---- Hiding lockers ----------------------------------------------------------------------------
export const LOCKER = { width: 0.95, depth: 0.85, height: 2.1 }
const touches = (s: Solid, x: number, z: number, gap: number) => {
  const dx = x - s.x, dz = z - s.z
  if (s.round) return Math.hypot(dx, dz) < s.hx + gap
  const cos = Math.cos(s.yaw ?? 0), sin = Math.sin(s.yaw ?? 0)
  return Math.hypot(Math.max(0, Math.abs(dx * cos - dz * sin) - s.hx), Math.max(0, Math.abs(dx * sin + dz * cos) - s.hz)) < gap
}
/** Spreads lockers along the solid walls of every room and hallway except the plasma room, and the one with no solid walls. */
function placeLockers(): Locker[] {
  const placed: Locker[] = []
  for (const a of AREAS) {
    if (a.id === 'plasma' || GROWN.includes(a.id)) continue
    const free: Locker[] = []
    for (const w of WALLS) {
      if (w.area !== a.id || w.glass || w.bottom > 0 || w.length < 1.3) continue
      for (let along = 0.62; along <= w.length - 0.62; along += 0.3) {
        const x = w.a.x + (w.b.x - w.a.x) * along / w.length + w.nx * (LOCKER.depth / 2 + 0.02), z = w.a.z + (w.b.z - w.a.z) * along / w.length + w.nz * (LOCKER.depth / 2 + 0.02)
        const front = { x: x + w.nx * 0.9, z: z + w.nz * 0.9 }
        if (propSolids.some(s => touches(s, x, z, 0.75) || touches(s, front.x, front.z, 0.5))) continue
        // He likes people to be able to walk all the way round him
        if (Math.hypot(x - LOBBY_STATUE.x, z - LOBBY_STATUE.z) < 1.8) continue
        // Never in a doorway, and never across from another opening's edge
        if (WALLS.some(o => o !== w && o.bottom === 0 && [o.a, o.b].some(p => Math.hypot(p.x - x, p.z - z) < 0.62))) continue
        if (AREAS.some(o => o !== a && contains(o.points, x, z))) continue
        free.push({ x, z, yaw: Math.atan2(w.nx, w.nz), area: a.id })
      }
    }
    const around = a.points.reduce((sum, p, i) => sum + Math.hypot(p.x - a.points[(i + 1) % a.points.length].x, p.z - a.points[(i + 1) % a.points.length].z), 0)
    const wanted = isHall(a) ? Math.max(1, Math.round(around / 26)) : Math.max(2, Math.round(around / 15))
    for (let i = 0; i < wanted; i++) {
      let best: Locker | null = null, room = 1.6
      for (const spot of free) {
        const nearest = Math.min(30, ...placed.map(p => Math.hypot(p.x - spot.x, p.z - spot.z)))
        if (nearest > room + 0.01) { room = nearest; best = spot }
      }
      if (best) placed.push(best)
    }
  }
  return placed
}
export const LOCKERS = placeLockers()
/** Just outside a locker's door */
export const inFront = (l: Locker): Spot => ({ x: l.x + Math.sin(l.yaw) * 0.95, z: l.z + Math.cos(l.yaw) * 0.95 })

const lockerSolids: Solid[] = LOCKERS.map(l => ({ x: l.x, z: l.z, hx: LOCKER.width / 2, hz: LOCKER.depth / 2, bottom: 0, top: LOCKER.height, yaw: l.yaw }))
export const cargoSolids: readonly Solid[] = [...wallSolids, ...propSolids, ...lockerSolids, ...houseSolids, ...shaftSolids]
/** The flesh room's door. Gone while it is open, and as solid as any wall once the Mimic has somebody inside. */
export const fleshDoor: Solid = { x: FLESH.door.x, z: FLESH.door.z, hx: 0.2, hz: FLESH.door.width / 2 + 0.1, bottom: 0, top: LOW + 1, gone: true }
const everything: readonly Solid[] = [...cargoSolids, fleshDoor]

// ---- Looking things up quickly -----------------------------------------------------------------
const CELL = 4, buckets = new Map<string, Solid[]>()
for (const s of [...everything, glass]) {
  const reach = (s.round ? s.hx : Math.hypot(s.hx, s.hz)) + 0.8
  for (let i = Math.floor((s.x - reach) / CELL); i <= Math.floor((s.x + reach) / CELL); i++) for (let j = Math.floor((s.z - reach) / CELL); j <= Math.floor((s.z + reach) / CELL); j++) {
    const key = `${i},${j}`
    // Long thin walls reach far on paper: keep only the squares they really cross
    if (!touches(s, (i + 0.5) * CELL, (j + 0.5) * CELL, CELL * 0.71 + 0.8)) continue
    const list = buckets.get(key)
    if (list) list.push(s); else buckets.set(key, [s])
  }
}
const NONE: Solid[] = []
const near = (x: number, z: number) => buckets.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? NONE

export function cargoContact(point: Vector3): Vector3 | null {
  const r = 0.12
  if (point.y < r && !overShaft(point.x, point.z)) return new Vector3(0, 1, 0)
  if (point.y > ceilingAt(point.x, point.z, point.y) - r) return new Vector3(0, -1, 0)
  return solidContact(point, near(point.x, point.z))
}
/** Nothing at all, over the shaft */
export const cargoFloor = (position: Vector3) => Math.max(overShaft(position.x, position.z) ? -Infinity : 0, solidFloor(position, position.y, near(position.x, position.z)))

/** Keeps a body inside the ship. Returns the height of whatever is underfoot. */
export function collideCargo(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius?: number): number {
  const { floor } = collideSolids(position, previous, velocity, near(position.x, position.z), height, radius)
  const top = ceilingAt(position.x, position.z, position.y)
  if (!top) {
    // Somehow through a wall: back to where they came from, or home if that is no better
    if (ceilingAt(previous.x, previous.z, previous.y)) { position.x = previous.x; position.z = previous.z } else { position.x = SPAWN.x; position.z = SPAWN.z; position.y = 0 }
    velocity.set(0, 0, 0)
  } else if (position.y + height > top) { position.y = top - height; velocity.y = Math.min(0, velocity.y) }
  return Math.max(overShaft(position.x, position.z) ? -Infinity : 0, floor)
}

/** Everything that hides someone behind it: walls, and furniture taller than a player. */
const screens = everything.filter(s => s.bottom < 1 && s.top > 1.5)
/** How far along a ray it runs into the ship, up to `most` metres. `list` narrows what can stop it. */
export function castRay(from: Vector3, direction: Vector3, most: number, list: readonly Solid[] = everything): number {
  let reach = most
  if (direction.y < -1e-6 && list === everything) { const down = from.y / -direction.y; if (!overShaft(from.x + direction.x * down, from.z + direction.z * down)) reach = Math.min(reach, down) }
  for (const s of list) {
    if (s.gone) continue
    const ox = from.x - s.x, oz = from.z - s.z
    let enter = 0, leave = reach
    const slab = (start: number, along: number, low: number, high: number) => {
      if (Math.abs(along) < 1e-9) { if (start < low || start > high) leave = -1; return }
      const a = (low - start) / along, b = (high - start) / along
      enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b))
    }
    slab(from.y, direction.y, s.bottom, s.top)
    if (leave < enter) continue
    if (s.round) {
      const a = direction.x ** 2 + direction.z ** 2, b = ox * direction.x + oz * direction.z, c = ox * ox + oz * oz - s.hx ** 2, root = b * b - a * c
      if (a < 1e-9) { if (c > 0) continue } else { if (root < 0) continue; enter = Math.max(enter, (-b - Math.sqrt(root)) / a); leave = Math.min(leave, (-b + Math.sqrt(root)) / a) }
    } else {
      const cos = Math.cos(s.yaw ?? 0), sin = Math.sin(s.yaw ?? 0)
      slab(ox * cos - oz * sin, direction.x * cos - direction.z * sin, -s.hx, s.hx)
      slab(ox * sin + oz * cos, direction.x * sin + direction.z * cos, -s.hz, s.hz)
    }
    if (enter <= leave) reach = enter
  }
  return reach
}
const eye = new Vector3(), sight = new Vector3()
/** Whether two spots can see each other */
export function canSee(a: Spot, b: Spot): boolean {
  const far = Math.hypot(b.x - a.x, b.z - a.z)
  if (far < 0.01) return true
  return castRay(eye.set(a.x, 1.2, a.z), sight.set((b.x - a.x) / far, 0, (b.z - a.z) / far), far, screens) >= far - 0.01
}

/** The same for two people who may be standing on things. `y` is where their feet are, and what they stand on hides nobody. */
export function canSpot(a: Spot & { y?: number }, b: Spot & { y?: number }): boolean {
  const low = a.y ?? 0, high = b.y ?? 0
  if (low < 0.35 && high < 0.35) return canSee(a, b)
  const far = Math.hypot(b.x - a.x, high - low, b.z - a.z)
  if (far < 0.01) return true
  const under = (s: Solid, p: Spot, y: number) => y > 0.35 && Math.abs(s.top - y) < 0.12 && touches(s, p.x, p.z, 0.35)
  return castRay(eye.set(a.x, low + 1.2, a.z), sight.set((b.x - a.x) / far, (high - low) / far, (b.z - a.z) / far), far, screens.filter(s => !under(s, a, low) && !under(s, b, high))) >= far - 0.01
}

/** What a monster can haul itself onto. Hiding places are left alone: nothing ever gets into, onto or through a locker. */
const CLIMBABLE: PropKind[] = ['crate', 'container', 'shuttle', 'engine', 'rack', 'sofa', 'table', 'desk', 'console', 'vending', 'bench', 'cot']
const climbable = propSolids.filter((_, i) => PROPS[i] && CLIMBABLE.includes(PROPS[i].kind))
let grid: NavGrid | null = null
/** Where the monster can walk and climb: everywhere it fits, except the safe zone. */
export function monsterNav(): NavGrid {
  const xs = AREAS.flatMap(a => a.points.map(p => p.x)), zs = AREAS.flatMap(a => a.points.map(p => p.z))
  return grid ??= new NavGrid({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }, cargoSolids, 0.5, 2.7, spot => !isSafe(spot.x, spot.z + 0.8) && !inShaftBox(spot.x, spot.z, 0.5) && ceilingAt(spot.x, spot.z) > 0, { solids: climbable, headroom: (spot, top) => ceilingAt(spot.x, spot.z) - top - 1.45 })
}

