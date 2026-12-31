import { Quaternion, Vector3 } from 'three'

/**
 * A piece of somebody on its way to the floor. It turns over, it bounces like meat rather than like a ball, it does not go
 * through walls, and in the end it lies down on its side like anything else that is longer than it is wide.
 */
const UP = new Vector3(0, 1, 0), axis = new Vector3(), next = new Vector3(), lie = new Quaternion(), turned = new Quaternion()
export interface Dropped { /** How it ends up, for something with a right way up, whichever way it happens to be pointing by then */ ends?: Quaternion; at: Vector3; turn?: Quaternion; speed?: Vector3; spin?: Vector3; /** How far the middle of it is off the floor once it has stopped */ rest: number; /** Which way along itself it is longest. Without one it stops whichever way up it was. */ long?: Vector3; /** Or which way along itself it is thinnest, so that it ends up on its front or on its back */ flat?: Vector3; /** How much of a bounce it keeps */ bounce?: number; /** It is round: how much of its speed along the floor it keeps from one bounce to the next, and then it rolls */ roll?: number }
export class Tumble {
  at = new Vector3(); turn = new Quaternion(); speed = new Vector3(); spin = new Vector3(); rest: number; long: Vector3 | null; flat: Vector3 | null; ends: Quaternion | null; bounce: number; roll: number
  /** Nothing more is going to happen to it */
  still = false
  /** It has touched the floor, and is only getting comfortable */
  down = false
  private settled = 0
  constructor({ at, turn, speed, spin, rest, long, flat, ends, bounce = 0.32, roll = 0 }: Dropped) { this.at.copy(at); if (turn) this.turn.copy(turn); if (speed) this.speed.copy(speed); if (spin) this.spin.copy(spin); this.rest = rest; this.long = long?.clone().normalize() ?? null; this.flat = flat?.clone().normalize() ?? null; this.ends = ends ?? null; this.bounce = bounce; this.roll = roll }
  /** Says how hard it has just hit something, in metres a second. Mostly 0. */
  step(dt: number, floor: (at: Vector3) => number, solid?: (at: Vector3) => boolean): number {
    if (this.still) return 0
    dt = Math.min(dt, 0.033)
    if (this.down && this.roll) return this.rolls(dt, floor, solid)
    if (this.down) {
      // Over on to its side, and what is left of the slide
      this.settled += dt; this.speed.multiplyScalar(Math.exp(-7 * dt)); next.copy(this.at).addScaledVector(this.speed, dt); next.y = floor(this.at) + this.rest
      if (!solid?.(next)) this.at.copy(next)
      if (this.long) { axis.copy(this.long).applyQuaternion(this.turn); next.copy(axis).setY(0); if (next.lengthSq() < 1e-4) next.set(1, 0, 0); lie.setFromUnitVectors(axis, next.normalize()); turned.copy(lie).multiply(this.turn); this.turn.slerp(turned, 1 - Math.exp(-11 * dt)) }
      else if (this.flat) { axis.copy(this.flat).applyQuaternion(this.turn); lie.setFromUnitVectors(axis, next.set(0, axis.y < 0 ? -1 : 1, 0)); turned.copy(lie).multiply(this.turn); this.turn.slerp(turned, 1 - Math.exp(-11 * dt)) }
      else if (this.ends) { axis.set(0, 0, 1).applyQuaternion(this.turn); turned.setFromAxisAngle(UP, Math.atan2(axis.x, axis.z)).multiply(this.ends); this.turn.slerp(turned, 1 - Math.exp(-9 * dt)) }
      if (this.settled > 0.9) { this.still = true; if (this.long || this.flat) this.turn.copy(turned) }
      return 0
    }
    this.speed.y -= 9.81 * dt; next.copy(this.at).addScaledVector(this.speed, dt)
    const ground = floor(this.at) + this.rest
    let hit = 0
    if (solid && next.y > ground && solid(next)) { hit = Math.hypot(this.speed.x, this.speed.z); { const back = this.roll ? this.bounce : 0.28; this.speed.x *= -back; this.speed.z *= -back } next.set(this.at.x, next.y, this.at.z); if (solid(next)) { next.y = this.at.y; this.speed.y = Math.min(0, this.speed.y) * -0.2 } }
    this.at.copy(next)
    const fast = this.spin.length(); if (fast > 1e-4) this.turn.premultiply(lie.setFromAxisAngle(axis.copy(this.spin).divideScalar(fast), fast * dt)).normalize()
    if (this.at.y < ground) {
      hit = Math.max(hit, -this.speed.y); this.at.y = ground
      if (this.speed.y > -1.5) { this.down = true; this.speed.y = 0; return hit }
      this.speed.y *= -this.bounce; { const keeps = this.roll || 0.55; this.speed.x *= keeps; this.speed.z *= keeps }; if (this.roll) this.spun(0.6); else this.spin.multiplyScalar(0.5)
    }
    return hit
  }
  /** Its spin comes round to match how fast the floor is going by under it */
  private spun(k: number) { next.set(this.speed.z, 0, -this.speed.x).divideScalar(this.rest); this.spin.lerp(next, k) }
  /** Along the floor, off the walls, down any stairs, and slower all the time */
  private rolls(dt: number, floor: (at: Vector3) => number, solid?: (at: Vector3) => boolean): number {
    let hit = 0; const fast = Math.hypot(this.speed.x, this.speed.z), slow = Math.max(0, fast - (0.55 + fast * 0.22) * dt) / (fast || 1); this.speed.x *= slow; this.speed.z *= slow; this.speed.y = 0
    next.copy(this.at).addScaledVector(this.speed, dt)
    if (solid?.(next)) {
      // Whichever way it is still allowed to go, it goes, and it comes back the other way
      const x = !solid(axis.set(next.x, next.y, this.at.z)), z = !solid(axis.set(this.at.x, next.y, next.z)); hit = fast; if (!x) this.speed.x *= -this.bounce; if (!z || x && z) this.speed.z *= -this.bounce; next.copy(this.at)
    }
    const under = floor(next) + this.rest; this.at.copy(next)
    if (under < this.at.y - 0.06) this.down = false; else this.at.y = under
    this.spun(1 - Math.exp(-14 * dt)); const turns = this.spin.length(); if (turns > 1e-4) this.turn.premultiply(lie.setFromAxisAngle(axis.copy(this.spin).divideScalar(turns), turns * dt)).normalize()
    if (fast < 0.12) { this.still = true; this.speed.set(0, 0, 0); this.spin.set(0, 0, 0) }
    return hit
  }
  /** Thrown, this fast, away from a place */
  static away(at: Vector3, from: Vector3, hard: number, up: number, aim: Vector3, random = Math.random) { return new Vector3().copy(at).sub(from).setY(0).normalize().multiplyScalar(hard * (0.6 + random() * 0.7)).addScaledVector(aim, hard * 0.75).addScaledVector(UP, up * (0.6 + random() * 0.7)) }
}
