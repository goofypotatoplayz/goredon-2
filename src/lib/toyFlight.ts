import { Vector3 } from 'three'

/** Metres a second, on the way out and on the way home, and how far away it gets before it only hangs there */
export const TOY_FLIES = { out: 8, home: 15, far: 14 } as const
export type ToyNews = 'off' | 'bump' | 'home' | null
/**
 * THE TOY MONSTER, let go of. For as long as the trigger is held it goes wherever the hand is pointing, and turns if that
 * does. The moment it is not, it comes back, through anything in the way, so nobody can ever lose one.
 */
export class ToyFlight {
  out = false
  readonly at = new Vector3()
  readonly going = new Vector3()
  private readonly want = new Vector3()
  private bumped = 0

  /** `home` is the hand, or wherever else it lives */
  step(dt: number, { home, aim, held, wall }: { home: Vector3; aim: Vector3; held: boolean; wall: (at: Vector3) => Vector3 | null }): ToyNews {
    this.bumped = Math.max(0, this.bumped - dt)
    if (!this.out) { if (!held) return null; this.out = true; this.at.copy(home); this.going.copy(aim).setLength(TOY_FLIES.out); return 'off' }
    const away = this.want.copy(this.at).sub(home), metres = away.length()
    // Its owner has gone to another map, and it had better have gone as well
    if (metres > 60) { this.back(); return 'home' }
    if (!held) {
      const speed = Math.min(TOY_FLIES.home, Math.max(this.going.length(), 4) + 26 * dt)
      if (metres <= speed * dt + 0.12) { this.back(); return 'home' }
      this.going.copy(away).multiplyScalar(-speed / metres); this.at.addScaledVector(this.going, dt)
      return null
    }
    this.want.copy(aim).normalize().multiplyScalar(TOY_FLIES.out)
    // On the end of a piece of string nobody can see
    if (metres > TOY_FLIES.far) { away.copy(home).addScaledVector(aim, TOY_FLIES.far).sub(this.at).multiplyScalar(3).clampLength(0, TOY_FLIES.out); this.going.lerp(away, 1 - Math.exp(-6 * dt)) } else this.going.lerp(this.want, 1 - Math.exp(-5 * dt))
    this.at.addScaledVector(this.going, dt)
    const face = wall(this.at); if (!face) return null
    const into = this.going.dot(face); this.at.addScaledVector(this.going, -dt)
    if (into < 0) this.going.addScaledVector(face, -1.5 * into)
    if (this.bumped || into > -2) return null
    this.bumped = 0.4; return 'bump'
  }
  back() { this.out = false; this.going.set(0, 0, 0) }
}
