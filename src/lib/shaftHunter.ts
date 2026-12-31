import { Vector3 } from 'three'

/**
 * What comes up the shaft after anybody who has asked for quicker monsters. He goes up the wall behind you, stops when he is level, says
 * so, and jumps. He jumps at where you were. Anybody who has moved since is fine.
 */
export const HUNTER = {
  /** Seconds they get to themselves first, and how far down he starts */
  grace: 3.5, from: -5,
  /** Metres from the middle of the shaft to the middle of him, on the wall */
  wall: 7.55,
  /** Metres a second up, down, and across, and radians a second round */
  up: 1.7, down: 3, leap: 11, home: 6.5, round: 1.1,
  /** Close enough to level, and to being behind them, to try it */
  level: 0.9, facing: 0.5,
  winds: 0.85, rests: 2.1,
  /** How near is caught, and how far past where they were he goes */
  reach: 0.78, past: 0.9,
  /** His middle, above their feet */
  chest: 0.75,
} as const
export type Hunting = 'waiting' | 'climbing' | 'winding' | 'leaping' | 'back' | 'resting'
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

export class ShaftHunter {
  doing: Hunting = 'waiting'
  /** Seconds he has been doing it */
  time = 0
  readonly at = new Vector3(0, HUNTER.from, HUNTER.wall)
  private angle = Math.PI / 2
  private readonly aim = new Vector3()
  private go(doing: Hunting) { this.doing = doing; this.time = 0 }
  /** `ceiling` is where the top is. Nobody is chased off that. */
  constructor(private ceiling: number) {}
  reset() { this.go('waiting'); this.at.set(0, HUNTER.from, HUNTER.wall) }
  private cling() { this.at.x = Math.cos(this.angle) * HUNTER.wall; this.at.z = Math.sin(this.angle) * HUNTER.wall }

  /** Says what he has just started, if anything, and `caught` once. `feet` is where they are. */
  step(dt: number, feet: Vector3, climbing: boolean): Hunting | 'caught' | null {
    if (!climbing) { if (this.doing !== 'waiting' || this.time) this.reset(); return null }
    this.time += dt
    const { at } = this, was = this.doing, theirs = Math.atan2(feet.z, feet.x), safe = feet.y >= this.ceiling - 0.3
    if (this.doing === 'waiting') {
      if (this.time < HUNTER.grace) return null
      // The far side from them, so that the first anybody knows of it is the noise
      this.angle = theirs + Math.PI; at.y = Math.max(HUNTER.from, feet.y - 9); this.cling(); this.go('climbing')
    } else if (this.doing === 'climbing' || this.doing === 'resting') {
      if (this.doing === 'resting') { if (this.time < HUNTER.rests) return null; this.go('climbing') }
      const target = Math.min(feet.y + HUNTER.chest, this.ceiling - 2.5), up = target - at.y, off = turn(this.angle, theirs)
      at.y += Math.sign(up) * Math.min(Math.abs(up), (up > 0 ? HUNTER.up : HUNTER.down) * dt); this.angle += Math.sign(off) * Math.min(Math.abs(off), HUNTER.round * dt); this.cling()
      if (!safe && Math.abs(feet.y + HUNTER.chest - at.y) < HUNTER.level && Math.abs(off) < HUNTER.facing) this.go('winding')
    } else if (this.doing === 'winding') {
      if (safe) this.go('climbing')
      else if (this.time >= HUNTER.winds) { this.aim.copy(feet).y += HUNTER.chest; const past = this.aim.clone().sub(at); this.aim.addScaledVector(past.normalize(), HUNTER.past); this.go('leaping') }
    } else {
      // Off the wall and across, or back to it by the shortest way
      if (this.doing === 'back') { this.angle = Math.atan2(at.z, at.x); this.aim.set(Math.cos(this.angle) * HUNTER.wall, at.y, Math.sin(this.angle) * HUNTER.wall) }
      const step = (this.doing === 'leaping' ? HUNTER.leap : HUNTER.home) * dt, far = at.distanceTo(this.aim), before = at.clone()
      if (far <= step) at.copy(this.aim); else at.addScaledVector(this.aim.clone().sub(at).divideScalar(far), step)
      if (this.doing === 'leaping' && !safe) {
        // All the way along what he has just covered, so a slow machine does not have him go straight through anybody
        const them = feet.clone(); them.y += HUNTER.chest; const way = at.clone().sub(before), long = way.lengthSq(), k = long ? Math.min(1, Math.max(0, them.clone().sub(before).dot(way) / long)) : 0
        if (before.addScaledVector(way, k).distanceTo(them) < HUNTER.reach) { this.go('back'); return 'caught' }
      }
      if (far <= step) { if (this.doing === 'back') this.cling(); this.go(this.doing === 'leaping' ? 'back' : 'resting') }
    }
    return this.doing === was ? null : this.doing
  }
}
