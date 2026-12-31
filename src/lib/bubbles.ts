import { Vector3 } from 'three'

/** Soap bubbles. They do nothing at all. */
export interface Bubble { position: Vector3; velocity: Vector3; size: number; life: number; age: number; wobble: number }
const MOST = 160
const pool: Bubble[] = Array.from({ length: MOST }, () => ({ position: new Vector3(), velocity: new Vector3(), size: 0, life: 0, age: 1, wobble: 0 }))
let next = 0
/** Bubbles a second out of one gun */
export const BUBBLE_RATE = 11

export const bubbles = {
  all: pool,
  blow(from: Vector3, aim: Vector3) {
    const one = pool[next++ % MOST], loose = () => Math.random() - 0.5
    one.position.copy(from)
    one.velocity.copy(aim).multiplyScalar(1.3 + Math.random() * 1.5); one.velocity.x += loose() * 0.7; one.velocity.y += loose() * 0.6; one.velocity.z += loose() * 0.7
    one.size = 0.014 + Math.random() ** 2 * 0.042; one.life = 2.2 + Math.random() * 3.4; one.age = 0; one.wobble = Math.random() * 6
  },
  update(dt: number) {
    for (const one of pool) {
      if (one.age >= one.life) continue
      one.age += dt
      // Air stops them almost at once, then they drift up
      one.velocity.multiplyScalar(Math.exp(-1.7 * dt)); one.velocity.y += 0.16 * dt
      one.position.addScaledVector(one.velocity, dt)
      one.position.x += Math.sin(one.age * 2.3 + one.wobble) * 0.05 * dt; one.position.z += Math.cos(one.age * 1.9 + one.wobble) * 0.05 * dt
      if (one.position.y < one.size) one.age = one.life
    }
  },
}
