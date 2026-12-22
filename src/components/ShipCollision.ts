import { Vector3 } from 'three'
import { PLAYER_AVATAR_SCALE, STAND_SCALE, STAND_X, STAND_Z } from './RobotAvatar'
import { KNIFE_DESK } from '@/lib/knives'

// The visible stand, worker, vents and cargo use this same world-space collision catalogue.
const boxes = [
  { x: KNIFE_DESK.x, z: KNIFE_DESK.z, hx: 0.45, hz: 0.3, top: 0.84 },
  { x: STAND_X, z: STAND_Z, hx: 1.05 * STAND_SCALE, hz: 0.55 * STAND_SCALE, top: 1.28 * STAND_SCALE },
  { x: STAND_X, z: STAND_Z - 1.05 * STAND_SCALE, hx: 0.65 * PLAYER_AVATAR_SCALE, hz: 0.48 * PLAYER_AVATAR_SCALE, top: 2.43 * PLAYER_AVATAR_SCALE },
  ...[[6.8, 1.1, -12], [7.7, 0.8, -10.9], [-7, 1, -4], [-7.2, 0.9, 6], [7, 1.1, 10]].map(([x, top, z]) => ({ x, z, hx: 0.575, hz: 0.525, top })),
  ...[[-4.2, 2], [5.5, -8], [-5.5, -14]].map(([x, z]) => ({ x, z, hx: 0.55, hz: 0.35, top: 0.18 })),
]
export function handContact(point: Vector3): Vector3 | null {
  const r = 0.12
  if (point.y < r) return new Vector3(0, 1, 0)
  if (point.y > 7.8 - r) return new Vector3(0, -1, 0)
  if (point.x < -8.9 + r) return new Vector3(1, 0, 0)
  if (point.x > 8.9 - r) return new Vector3(-1, 0, 0)
  if (point.z < -17.9 + r) return new Vector3(0, 0, 1)
  if (point.z > 15.9 - r) return new Vector3(0, 0, -1)
  for (const box of boxes) {
    const x = point.x - box.x, z = point.z - box.z
    if (Math.abs(x) >= box.hx + r || Math.abs(z) >= box.hz + r || point.y > box.top + r || point.y < 0) continue
    const dx = box.hx + r - Math.abs(x), dz = box.hz + r - Math.abs(z), dy = box.top + r - point.y
    if (dy < dx && dy < dz) return new Vector3(0, 1, 0)
    return dx < dz ? new Vector3(Math.sign(x) || 1, 0, 0) : new Vector3(0, 0, Math.sign(z) || 1)
  }
  return null
}
export function collidePlayer(position: Vector3, previous: Vector3, velocity: Vector3) {
  for (const box of boxes) {
    const hx = box.hx + 0.3, hz = box.hz + 0.3
    if (position.y >= box.top || Math.abs(position.x - box.x) >= hx || Math.abs(position.z - box.z) >= hz) continue
    if (Math.abs(previous.x - box.x) >= hx) { position.x = previous.x; velocity.x = 0 }
    else if (Math.abs(previous.z - box.z) >= hz) { position.z = previous.z; velocity.z = 0 }
    else { // Resolve a room-scale headset/body overlap or a large frame delta without trapping the player.
      const dx = hx - Math.abs(position.x - box.x), dz = hz - Math.abs(position.z - box.z)
      if (dx < dz) { position.x = box.x + (Math.sign(position.x - box.x) || 1) * hx; velocity.x = 0 }
      else { position.z = box.z + (Math.sign(position.z - box.z) || 1) * hz; velocity.z = 0 }
    }
  }
}
