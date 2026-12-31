import { MathUtils, Vector3 } from 'three'

/**
 * DREDGE'S ANCHOR. It goes the way his arm was going when the trigger went down, or near enough: if there is somebody over
 * that way it goes to them, and leans after them on the way. How hard it was swung is how fast and how far. Then the winch
 * in his chest takes the chain back in, through anything.
 */
/** Metres a second a fist has to be doing, as the player's own arm moves, before letting go of it throws anything */
export const LEAST_SWING = 1.1
/** Nobody swings faster than this without letting go of the controller */
const MOST_SWING = 10
/** Metres a second, and metres of chain, for a swing that hard */
export const throwSpeed = (swing: number) => 9 + 4.2 * MathUtils.clamp(swing, 0, MOST_SWING)
export const throwReach = (swing: number) => 4 + 2.1 * MathUtils.clamp(swing, 0, MOST_SWING)
/** What a flat screen throws it like */
export const FLAT_SWING = 5
/** How wide it is, for hitting people with */
export const ANCHOR_WIDE = 0.62
/** Degrees off the way his arm went, or off the middle of what he is looking at, that somebody can be and still be who he meant */
export const AIM_HELP = { arm: 46, eyes: 24, /** With the arm at least roughly agreeing */ roughly: 88 }
/** Radians a second it can come round after somebody who has moved */
const LEAN = 1.9
const REEL = 17, HOLD = 0.16, DROP = 3.2
export type AnchorState = /** On his arm */ 'home' | 'flying' | /** Stopped, for a moment, in whatever it hit */ 'stuck' | 'reeling'
export type AnchorNews = 'thrown' | 'hit-wall' | 'end-of-chain' | 'home' | null

export class Anchor {
  state: AnchorState = 'home'
  readonly at = new Vector3()
  /** Which way it is pointing */
  readonly aim = new Vector3(0, 0, -1)
  readonly speed = new Vector3()
  /** Metres of chain left before it stops dead */
  private left = 0
  private wait = 0
  get out() { return this.state !== 'home' }
  /** `swing` is how the arm is moving, in metres a second as the player feels it. Gives back whether that was hard enough. */
  launch(from: Vector3, swing: Vector3, /** Whoever it is for, if it is for anybody */ prey?: Vector3 | null) {
    const hard = swing.length()
    if (this.out || !(hard >= LEAST_SWING)) return false
    this.state = 'flying'; this.at.copy(from); this.aim.copy(swing).divideScalar(hard); this.left = throwReach(hard)
    if (prey) {
      // Aimed a little high, since it drops, and with just enough chain to get there
      const far = from.distanceTo(prey), t = far / throwSpeed(hard)
      this.aim.copy(prey).sub(from); this.aim.y += DROP * t * t / 2; this.aim.normalize(); this.left = Math.max(this.left, Math.min(far + 1, this.left * 1.6))
    }
    this.speed.copy(this.aim).multiplyScalar(throwSpeed(hard))
    return true
  }
  /** It has gone through somebody, or something has stopped it */
  stick() { if (this.state === 'flying') { this.state = 'stuck'; this.wait = HOLD; this.speed.set(0, 0, 0) } }
  /** Moves it. `solid` is whether a place is inside something, `arm` is where it belongs. `each` is asked about every bit of the way it flies. */
  step(dt: number, arm: Vector3, solid: (at: Vector3) => boolean, each?: (at: Vector3) => boolean, /** Where whoever it is for has got to */ prey?: Vector3 | null): AnchorNews {
    if (this.state === 'home') { this.at.copy(arm); return null }
    if (this.state === 'flying') {
      this.speed.y -= DROP * dt
      if (prey) {
        const fast = this.speed.length(), off = was.copy(prey).sub(this.at).angleTo(this.speed)
        // Once it is past them it is past them
        if (off > 0.001 && off < 1.2) this.speed.lerp(was.setLength(fast), Math.min(1, LEAN * dt / off)).setLength(fast)
      }
      const long = this.speed.length() * dt, steps = Math.max(1, Math.ceil(long / 0.22))
      for (let i = 0; i < steps; i++) {
        const bit = Math.min(long / steps, this.left)
        was.copy(this.at); this.at.addScaledVector(this.speed, bit / Math.max(0.001, this.speed.length())); this.left -= bit
        if (each?.(this.at)) { this.stick(); return null }
        if (solid(this.at)) { this.at.copy(was); this.stick(); return 'hit-wall' }
        if (this.left <= 0.001) { this.stick(); return 'end-of-chain' }
      }
      this.aim.copy(this.speed).normalize()
      return null
    }
    if (this.state === 'stuck') { this.wait -= dt; if (this.wait <= 0) this.state = 'reeling'; return null }
    was.copy(arm).sub(this.at)
    const far = was.length(), take = REEL * dt
    if (far <= Math.max(take, 0.25)) { this.state = 'home'; this.at.copy(arm); return 'home' }
    // It comes back crown first, so it still points the way it was thrown
    this.at.addScaledVector(was.divideScalar(far), take); this.aim.lerp(was.negate(), Math.min(1, dt * 6)).normalize()
    return null
  }
  reset() { this.state = 'home'; this.speed.set(0, 0, 0); this.left = this.wait = 0 }
}
const was = new Vector3()

/** Who a throw is for: `swing` is the way his arm went, `look` the way his head is facing. The nearest to either, and nobody at all if nobody is close. */
export function meantFor<T extends { chest: Vector3 }>(from: Vector3, swing: Vector3, look: Vector3, people: readonly T[]): T | null {
  const reach = throwReach(swing.length()) * 1.6; let best: T | null = null, least = 1
  for (const one of people) {
    const way = was.copy(one.chest).sub(from), far = way.length()
    if (far > reach || far < 0.01) continue
    const arm = MathUtils.radToDeg(way.angleTo(swing)), eyes = MathUtils.radToDeg(way.angleTo(look))
    // A nearer one wins between two that are about as close to the line
    const off = Math.min(arm / AIM_HELP.arm, arm < AIM_HELP.roughly ? eyes / AIM_HELP.eyes : 9)
    if (off < 1 && off + far * 0.012 < least + (best ? 0 : 1)) { least = off + far * 0.012; best = one }
  }
  return best
}

/** How fast a fist is really going. One frame of it is mostly jitter, so this goes by where it was a moment ago. */
export class Swing {
  private past: { at: Vector3; t: number }[] = []
  private readonly now = new Vector3()
  /** Seconds it looks back over */
  constructor(private over = 0.07) {}
  /** `at` is in the player's own space, so being carried along does not count as swinging */
  add(at: Vector3, t: number) {
    const spare = this.past.length > 24 ? this.past.shift()! : { at: new Vector3(), t: 0 }
    spare.at.copy(at); spare.t = t; this.past.push(spare)
  }
  get speed(): Vector3 {
    const last = this.past[this.past.length - 1]
    this.now.set(0, 0, 0)
    if (!last) return this.now
    let first = last
    for (let i = this.past.length - 2; i >= 0 && last.t - this.past[i].t <= this.over * 1.6; i--) { first = this.past[i]; if (last.t - first.t >= this.over) break }
    return last.t - first.t > 0.004 ? this.now.copy(last.at).sub(first.at).divideScalar(last.t - first.t) : this.now
  }
  clear() { this.past.length = 0 }
}
