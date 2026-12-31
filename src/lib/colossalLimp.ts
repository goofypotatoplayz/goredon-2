import { Quaternion, Vector3 } from 'three'

/**
 * SOMEBODY WHO HAS BEEN THROWN. Nobody has any say in what their arms and head do until they land, and then there is the matter of how
 * they landed. Speeds are in the metres of whoever is flying, who is eleven centimetres tall, so nothing here is as slow as it looks.
 */
export const LAND = { /** Metres a second: too slow to matter; a limp; and one arm fewer */ hurts: 15, breaks: 25, tears: 34, /** Seconds of limping for the first two, and what is left of a walk */ limps: [5, 9] as const, slow: 0.48, /** Seconds on their back afterwards */ dazed: 1.7, /** How much of it anybody who is all floppy feels, and what is left of their speed off a wall, and off a floor */ loose: 0.38, wall: 0.42, floor: 0.34, /** Metres a second it has to be to bounce at all */ springs: 9 } as const
export type Landing = 'fine' | 'hurt' | 'broken' | 'torn'
export const landing = (fast: number): Landing => fast < LAND.hurts ? 'fine' : fast < LAND.breaks ? 'hurt' : fast < LAND.tears ? 'broken' : 'torn'
const UP = new Vector3(0, 1, 0), a = new Vector3(), q = new Quaternion(), none = new Quaternion(), aim = new Quaternion()
/** Which way up a head is, on a body with nothing holding any of it still: a heavy bit, a neck, and a head on the end of that */
export class Limp {
  /** Of the body, and then of the head on it, which is what whoever is in there sees out of */
  readonly body = new Quaternion(); readonly head = new Quaternion(); readonly spin = new Vector3(); private readonly nod = new Vector3(); private readonly speed = new Vector3()
  age = 0; /** Seconds since it hit the floor. Less than nothing is still in the air. */ down = -1
  constructor(going: Vector3, luck: () => number = Math.random) { a.crossVectors(UP, going); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); this.spin.copy(a.normalize()).multiplyScalar(Math.min(8.5, 1.6 + going.length() * 0.19)).add(a.set(luck() - 0.5, luck() - 0.5, luck() - 0.5).multiplyScalar(2.6)) }
  /** It has hit something */
  hit(hard: number, luck: () => number = Math.random) { this.spin.multiplyScalar(-0.35).add(a.set(luck() - 0.5, luck() - 0.5, luck() - 0.5).multiplyScalar(Math.min(7, hard * 0.22))); this.speed.addScaledVector(this.spin, -0.6) }
  land() { if (this.down < 0) this.down = 0 }
  /** True for as long as there is any of it left to do */
  step(dt: number): boolean {
    this.age += dt; const fast = this.spin.length(); if (fast > 1e-4) this.body.premultiply(q.setFromAxisAngle(a.copy(this.spin).multiplyScalar(1 / fast), fast * dt)).normalize()
    // The head goes on without the rest of them, and then the neck has something to say about it
    this.speed.addScaledVector(this.nod, -70 * dt).addScaledVector(this.spin, dt * 5).multiplyScalar(Math.exp(-5 * dt)); this.nod.addScaledVector(this.speed, dt).clampLength(0, 0.7); const bent = this.nod.length()
    if (bent > 1e-4) q.setFromAxisAngle(a.copy(this.nod).multiplyScalar(1 / bent), bent); else q.identity(); aim.copy(q).multiply(this.body)
    if (this.down >= 0) { this.down += dt; this.spin.multiplyScalar(Math.exp(-9 * dt)); const k = Math.min(1, Math.max(0, (this.down - LAND.dazed * 0.45) / (LAND.dazed * 0.55))); this.head.copy(aim).slerp(none, k * k * (3 - 2 * k)); return this.down < LAND.dazed }
    this.spin.multiplyScalar(Math.exp(-0.12 * dt)); this.head.copy(none).slerp(aim, Math.min(1, this.age * 5)); return this.age < 9
  }
}
