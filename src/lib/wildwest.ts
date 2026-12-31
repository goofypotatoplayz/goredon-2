import { Vector3, type Color } from 'three'
import './westNorth'
import './westSouth'
import './westRail'
import './westForts'
import './westCanyon'
import { BRIDGES } from './westForts'
import { SUNDOWN, town, WEST, WEST_BREAK, type Triple } from './westKit'
import { Ruin } from './westRuin'
import { WarLight } from './warLight'
import type { Yard } from './yard'
export { BRIDGES } from './westForts'
export { inWest, SUNDOWN, WEST, WEST_BREAK } from './westKit'

/**
 * SMALL MERCY, POP. 0. A main street with a church at one end of it, a railway along the bottom, a mine in the hill, a wash
 * down the right-hand side, and two forts that do not speak. It is all inside a canyon, and all of it comes to bits: what is
 * stood on what is in `westRuin`, the buildings are in `westNorth` and `westSouth`, and the bridges are in `westForts`.
 * It is on the same map as the rest of BTM, a long way past the strip mall, and takes turns with the silo.
 */
town.finish()
const ground = town.ground({ east: WEST.east, south: WEST.south, low: WEST.wash, roof: 60 })
export const westTown = town, wildwestSolids = ground.solids, wildwestContact = ground.contact
/** The yard only looks a couple of metres down, and then says it is the bottom of the wash. From a balcony it hardly ever is, so this goes on looking. */
const below = new Vector3()
function further(found: number, x: number, y: number, z: number): number { for (let from = y - 2.2; found <= WEST.wash && from > WEST.wash - 2.2; from -= 2.2) found = ground.floor(below.set(x, from, z)); return found }
export const wildwestFloor = (at: Vector3) => further(ground.floor(at), at.x, at.y, at.z)
export const collideWildwest: typeof ground.collide = (position, previous, velocity, height, radius) => further(ground.collide(position, previous, velocity, height, radius), position.x, position.y, position.z)
export const wildwestDeck = (x: number, y: number, z: number) => further(ground.deck(x, y, z), x, y, z)
/** Everything that has been done to it. It is all put back for the next match. */
export const ruin = new Ruin(town.parts, ground.solids)

// ---- Bridges -------------------------------------------------------------------------------------
/** Where each one was when somebody last pulled something, which way it was sent, and when. 0 is down, and 1 is up. */
export const hoists = BRIDGES.map(() => ({ from: 0, to: 0 as 0 | 1, at: -1e9 }))
/** How far up it is */
export function lift(which: number, now: number) { const { from, to, at } = hoists[which], step = Math.max(0, now - at) / 1000 / BRIDGES[which].takes; return to ? Math.min(1, from + step) : Math.max(0, from - step) }
export const moving = (which: number, now: number) => lift(which, now) !== hoists[which].to
/** Sends it up or down from wherever it has got to. Nothing, if that is where it was going already, or if somebody has broken it. */
export function hoist(which: number, to: 0 | 1, now: number): boolean { const h = hoists[which]; if (!h || h.to === to || !ruin.stands(BRIDGES[which].part)) return false; h.from = lift(which, now); h.to = to; h.at = now; return true }
/** Radians: how far round it is, with that much of it wound in */
export const tipped = (up: number) => up * Math.PI / 2 * 0.985
/** Puts what can be stood on where the boards are */
export function settle(which: number, up: number) {
  const b = BRIDGES[which], a = tipped(up), c = Math.cos(a), s = Math.sin(a), { hinge: [x, y, z], way: [wx, wz], long, first, slices, wide } = b, box = town.parts[b.part].box
  for (let i = 0; i < slices; i++) { const from = long * i / slices, to = long * (i + 1) / slices, m = (from + to) / 2 * c, h = (to - from) / 2 * c + 0.14 * s, it = ground.solids[first + i]; it.x = WEST.x + x + wx * m; it.z = WEST.z + z + wz * m; it.hx = wx ? h : wide / 2; it.hz = wz ? h : wide / 2; it.bottom = y + from * s - 0.3 * c; it.top = y + to * s + 0.02 * c }
  const far = Math.max(0.2, long * c), x0 = Math.min(x, x + wx * far), x1 = Math.max(x, x + wx * far), z0 = Math.min(z, z + wz * far), z1 = Math.max(z, z + wz * far); box.x0 = x0 - (wx ? 0.15 : wide / 2); box.x1 = x1 + (wx ? 0.15 : wide / 2); box.z0 = z0 - (wz ? 0.15 : wide / 2); box.z1 = z1 + (wz ? 0.15 : wide / 2); box.y0 = y - 0.3; box.y1 = y + Math.max(0.05, long * s)
}
/** Everything the way it was before anybody came */
export function mendWest() { ruin.mend(); hoists.forEach((h, i) => { h.from = h.to = 0; h.at = -1e9; settle(i, 0) }) }
BRIDGES.forEach((_, i) => settle(i, 0))

// ---- Light ---------------------------------------------------------------------------------------
/** An evening like this one goes in at the door, off the floor, up the wall and round the room twice, so nowhere in town is ever as dark as it has any right to be */
class Evening extends WarLight {
  at(x: number, y: number, z: number, normal: Triple | null, out: Color): Color {
    super.at(x, y, z, normal, out); const n = normal ?? [0, 0, 0], shut = 1 - this.open(x + n[0] * 0.45, normal ? Math.max(y + n[1] * 0.45, y < -0.1 ? y + 0.1 : 0.12) : y, z + n[2] * 0.45), k = shut * shut * (0.86 - n[1] * 0.14)
    out.r += 0.62 * k; out.g += 0.6 * k; out.b += 0.56 * k; return out
  }
}
let lamp: WarLight | null = null
/** The light in the place. What will be left over once something is broken is not in the way of any of it yet. */
export const westLight = () => { if (lamp) return lamp; const later = new Set(town.parts.flatMap(p => p.rest)), decks = new Set(BRIDGES.flatMap(b => Array.from({ length: b.slices }, (_, i) => b.first + i))); return lamp = new Evening({ solids: town.solids.filter((_, i) => !later.has(i) && !decks.has(i)), lamps: town.lamps } as unknown as Yard, SUNDOWN) }
/** What it is like to stand there, for anybody who is made of something */
export const wildwestLight = (x: number, y: number, z: number, out: Color) => westLight().at(x - WEST.x, y, z - WEST.z, null, out)

// ---- Where everybody starts ----------------------------------------------------------------------
const at = (...list: readonly (readonly [number, number, number, number])[]) => town.spots(list)
/** The Monster starts on the edge of it: with the dead, outside the mine, down the wash, or up the canyon */
const low = at([-88, 0, 30.4, Math.PI / 2], [-93, 0, -53, Math.PI / 2], [70, WEST.wash, -74, 0], [99, 0, 62, -Math.PI / 2])
/** Everybody else is indoors, which they think is going to help */
const rest = at([-44, 0.3, -12.4, Math.PI], [-49.6, WEST.first, -24.6, 0], [-65, 0.3, -12.6, 0], [-24, 0.3, -12, 0], [-9.4, 0.3, -13.2, 0], [-12, WEST.first, -19.4, Math.PI], [16, 0.3, -12.6, 0], [21.6, WEST.second, -18, Math.PI], [32.2, 0.3, -13, 0], [50.5, 0, -20, 0], [-63.6, 0.3, 12, 0], [-38, 0.3, 16.6, Math.PI], [-36, 1.5, 27.6, Math.PI], [-18, 0.3, 14.6, Math.PI], [-1, 0, 15, Math.PI], [38, 0.22, 16.4, Math.PI], [-6, 1.02, 50, 0], [4, 1.02, 54.4, Math.PI], [-93.8, 0.9, 0, Math.PI / 2], [-2, 0, -70, 0])
export const WEST_DEEP = low.length, WEST_SPAWNS = [...low, ...rest]
/** Last cell on the right. The door has been open the whole time. */
Object.assign(WEST_BREAK, { at: [WEST.x - 60.6, WEST.walk + 0.01, WEST.z - 20.7] as Triple, yaw: 0 })
