import type { Vector3 } from 'three'
import { FEEL } from './tuning'

/**
 * Boots on a deck. Whatever speed somebody has the way they are walking they mostly keep; whatever they have any other way
 * goes at once, so a corner is a corner and letting go of the keys is stopping. `way` is where their legs are taking them:
 * undefined for nowhere, null for a headset, where it is arms that do the walking and there has to be some glide to it.
 */
export function grip(velocity: Vector3, way: Vector3 | null | undefined, sliding: boolean, dt: number) {
  const { glide, stop, armGlide } = FEEL.move
  if (sliding || !way || way.lengthSq() < 1e-6) {
    const keep = Math.exp(-(sliding ? 0.16 : way === null ? armGlide : stop) * dt)
    velocity.x *= keep; velocity.z *= keep
    return
  }
  const long = Math.hypot(way.x, way.z) || 1, x = way.x / long, z = way.z / long, along = velocity.x * x + velocity.z * z
  // Backwards is not the way anybody is walking either
  const ahead = along * Math.exp(-(along > 0 ? glide : stop) * dt), aside = Math.exp(-stop * dt)
  velocity.x = x * ahead + (velocity.x - x * along) * aside; velocity.z = z * ahead + (velocity.z - z * along) * aside
}
