import { Vector3 } from 'three'

const GRAVITY = 9.81, was = new Vector3()
/** Something heavy on the end of something short. It goes round, it goes over the top, and it runs down. */
export class Dangle {
  readonly at = new Vector3()
  readonly speed = new Vector3()
  /** From the hand towards the weight */
  readonly way = new Vector3(0, -1, 0)
  constructor(private long: number) {}
  /** Hangs it straight down from somewhere */
  drop(hand: Vector3) { this.at.copy(hand).y -= this.long; this.speed.set(0, 0, 0); this.way.set(0, -1, 0) }
  /** Moves it. Gives back how fast the end of it is going, next to the hand. */
  step(hand: Vector3, delta: number): number {
    // The hand was somewhere else entirely a moment ago
    if (hand.distanceTo(this.at) > this.long * 12) { this.drop(hand); return 0 }
    const steps = Math.max(1, Math.min(8, Math.ceil(delta / 0.006))), dt = Math.min(delta, 0.05) / steps
    for (let i = 0; i < steps; i++) {
      this.speed.y -= GRAVITY * dt; this.speed.multiplyScalar(Math.exp(-0.55 * dt))
      was.copy(this.at); this.at.addScaledVector(this.speed, dt)
      this.way.copy(this.at).sub(hand); const far = this.way.length()
      if (far > 1e-5) this.way.divideScalar(far); else this.way.set(0, -1, 0)
      this.at.copy(hand).addScaledVector(this.way, this.long); this.speed.copy(this.at).sub(was).divideScalar(dt).clampLength(0, 14)
    }
    return this.speed.length()
  }
}
