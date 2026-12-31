import type { Vector3 } from 'three'
import type { Beast } from './beasts'

/** The Royal Knight has wings, and they work. A, held, takes him wherever he is looking. */
export const WINGS = { /** Metres a second */ speed: 8.5, /** How briskly he comes round to a new way of looking */ eases: 3.4, /** Above whatever is under him, and no further */ most: 24, /** Seconds of Space, on a keyboard, before it stops being a jump */ wait: 0.22 } as const
export const flies = (beast: Beast | null | undefined) => beast === 'guard'
/** One frame of it. `look` is which way his head is facing, and is one long. */
export function glide(going: Vector3, look: Vector3, dt: number, /** Metres he is off the floor */ up = 0) {
  const k = 1 - Math.exp(-WINGS.eases * dt), rise = look.y * WINGS.speed * (look.y > 0 ? Math.min(1, Math.max(0, (WINGS.most - up) / 3)) : 1)
  going.x += (look.x * WINGS.speed - going.x) * k; going.z += (look.z * WINGS.speed - going.z) * k
  // Straight out of a fall as well, or it is only a slower way of landing
  going.y += (rise - going.y) * (going.y < rise ? 1 - Math.exp(-WINGS.eases * 2.2 * dt) : k)
  return going
}
