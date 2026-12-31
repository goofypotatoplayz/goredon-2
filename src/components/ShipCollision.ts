import { MathUtils, Vector3 } from 'three'
import { busSolids } from '@/lib/bus'
import { HOLO_TERMINAL } from '@/lib/holoTerminal'
import { KNIFE_DESK } from '@/lib/knives'
import { KITTY_SIGN, kittySolid } from '@/lib/kitty'
import { LOBBY_BOARD } from '@/lib/lobbyBoard'
import { MOD_STAND, OWNER_STAND } from '@/lib/modStand'
import { DECK_STATUE, statueSolid } from '@/lib/statue'
import { collideSolids, solidContact, solidFloor, type Solid } from '@/lib/solids'

// Everything standing on the deck uses this same world-space collision catalogue.
export const shipSolids: Solid[] = [
  { x: KNIFE_DESK.x, z: KNIFE_DESK.z, hx: 0.45, hz: 0.3, bottom: 0, top: 0.84 },
  // Jerry's bus
  ...busSolids,
  // Cargo crates
  ...[[6.8, 1.1, -12], [7.7, 0.8, -10.9], [-7, 1, -4], [-7.2, 0.9, 6], [7, 1.1, 10]].map(([x, top, z]) => ({ x, z, hx: 0.575, hz: 0.525, bottom: 0, top })),
  // Floor vents
  ...[[-4.2, 2], [5.5, -8], [-5.5, -14]].map(([x, z]) => ({ x, z, hx: 0.55, hz: 0.35, bottom: 0, top: 0.18 })),
  // Holographic nav terminal
  { ...HOLO_TERMINAL, hx: 0.5, hz: 0.5, bottom: 0, top: 1.05, round: true },
  // Warp drive housing and the forward hatch
  { x: 0, z: 15.8, hx: 2.6, hz: 0.2, bottom: 1.2, top: 6.4 },
  { x: 0, z: -17.82, hx: 2.1, hz: 0.12, bottom: 0, top: 5.3 },
  // Kitty and his sign
  kittySolid,
  { x: KITTY_SIGN.x, z: KITTY_SIGN.z, hx: 0.65, hz: 0.06, yaw: KITTY_SIGN.yaw, bottom: 0, top: 1.56 },
  // Abaddon, in the corner
  statueSolid(DECK_STATUE),
  // Multiplayer board
  { x: LOBBY_BOARD.x, z: LOBBY_BOARD.z, hx: LOBBY_BOARD.width / 2, hz: 0.06, yaw: LOBBY_BOARD.yaw, bottom: 0, top: LOBBY_BOARD.top, handsPass: true },
  // The keypads on the top deck of the bus. Hands go to it, not off it.
  ...[MOD_STAND, OWNER_STAND].map(s => ({ x: s.x, z: s.z, hx: s.width / 2, hz: 0.14, yaw: s.yaw, bottom: s.y, top: s.top, handsPass: true })),
]
const CEILING = 7.8

export function handContact(point: Vector3): Vector3 | null {
  const r = 0.12
  if (point.y < r) return new Vector3(0, 1, 0)
  if (point.y > CEILING - r) return new Vector3(0, -1, 0)
  if (point.x < -8.9 + r) return new Vector3(1, 0, 0)
  if (point.x > 8.9 - r) return new Vector3(-1, 0, 0)
  if (point.z < -17.9 + r) return new Vector3(0, 0, 1)
  if (point.z > 15.9 - r) return new Vector3(0, 0, -1)
  return solidContact(point, shipSolids)
}

export const shipFloor = (position: Vector3) => Math.max(0, solidFloor(position, position.y, shipSolids))

/** Returns the height of whatever is underfoot. */
export function collidePlayer(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius?: number): number {
  position.x = MathUtils.clamp(position.x, -8.35, 8.35)
  position.z = MathUtils.clamp(position.z, -17.5, 15.5)
  if (position.y > CEILING - height) { position.y = CEILING - height; velocity.y = Math.min(0, velocity.y) }
  return Math.max(0, collideSolids(position, previous, velocity, shipSolids, height, radius).floor)
}
