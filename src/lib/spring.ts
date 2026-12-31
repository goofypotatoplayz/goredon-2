import { MathUtils, Vector3 } from 'three'

/**
 * COIL'S ARMS. Each is one long spring. Holding the trigger locks it, and every bit of swinging, pulling and winding after
 * that goes into it. Letting go of the trigger lets go of the arm: the claw goes straight where it was pointing, and how
 * hard it was wound is how fast and how far. If it shuts on somebody they come back with it. If it shuts on a wall, he goes
 * to the wall.
 */
/** How much of a full wind a metre of swinging puts in, and what it leaks out a second while nothing is moving */
const WINDS = 0.26, LEAKS = 0.05
/** Metres a second below which an arm is only being held still */
const STILL = 0.55
/** Less than this and it only twangs */
export const LEAST_WOUND = 0.12
export const flySpeed = (wound: number) => 13 + 27 * MathUtils.clamp(wound, 0, 1)
export const flyReach = (wound: number) => 5 + 25 * MathUtils.clamp(wound, 0, 1)
/** What a flat screen puts in, a second, for holding the button down: it has no arm to swing */
export const FLAT_WIND = 0.75
/** How wide a claw is, open, for shutting on people */
export const CLAW_WIDE = 0.7
/** Metres a second: somebody coming in, the claw coming back empty, and the whole of him going to a wall */
const REEL = 15, SNAP = 34, HAUL = 17
/** Any nearer than this and it was only ever leaning on a wall */
const HAUL_LEAST = 3
/** How far off the wall he stops, and how long he has to get there */
const ARRIVE = 1.9, HAUL_MOST = 2.6
/** How near somebody has to be before they are in his grasp */
export const GRASPED = 1.15
export type ArmState = 'home' | 'flying' | /** Has somebody, and is bringing them */ 'reeling' | /** Has hold of the building, and is bringing him */ 'hauling' | 'back'
export type ArmNews = 'missed' | 'caught' | 'bit-wall' | 'arrived' | 'delivered' | 'home' | null

export class SpringArm {
  state: ArmState = 'home'
  /** 0 slack, 1 as tight as it goes */
  wound = 0
  readonly at = new Vector3()
  readonly aim = new Vector3(0, 0, -1)
  private left = 0; private speed = 0; private spent = 0
  /** Whoever is on the end of it */
  prey: string | null = null
  get out() { return this.state !== 'home' }
  /** Held down, with the fist going this many metres a second */
  wind(dt: number, speed: number) {
    if (this.out || !Number.isFinite(speed)) return
    this.wound = MathUtils.clamp(this.wound + (speed > STILL ? Math.min(speed, 9) * WINDS * dt : -LEAKS * dt), 0, 1)
  }
  /** Lets go. Gives back whether there was enough in it to go anywhere. */
  release(from: Vector3, aim: Vector3) {
    const wound = this.wound
    this.wound = 0
    if (this.out || wound < LEAST_WOUND || !(aim.lengthSq() > 1e-6)) return false
    this.state = 'flying'; this.at.copy(from); this.aim.copy(aim).normalize(); this.speed = flySpeed(wound); this.left = flyReach(wound); this.prey = null; this.spent = 0
    return true
  }
  /** Lets go of whatever it has */
  drop() { if (this.out) { this.state = 'back'; this.prey = null } }
  /**
   * Moves it. `hand` is where it belongs. `solid` is whether a place is inside something and `catches` is who, if anybody, it
   * would shut on there: both are asked about every bit of the way.
   */
  step(dt: number, hand: Vector3, solid: (at: Vector3) => boolean, catches: (at: Vector3) => string | null): ArmNews {
    if (this.state === 'home') { this.at.copy(hand); return null }
    if (this.state === 'flying') {
      const steps = Math.max(1, Math.ceil(this.speed * dt / 0.2)), bit = this.speed * dt / steps
      for (let i = 0; i < steps; i++) {
        was.copy(this.at); this.at.addScaledVector(this.aim, Math.min(bit, this.left)); this.left -= bit
        const who = catches(this.at)
        if (who) { this.prey = who; this.state = 'reeling'; this.spent = 0; return 'caught' }
        if (solid(this.at)) { this.at.copy(was); this.spent = 0; this.state = this.at.distanceTo(hand) > HAUL_LEAST ? 'hauling' : 'back'; return 'bit-wall' }
        if (this.left <= 0) { this.state = 'back'; return 'missed' }
      }
      return null
    }
    this.spent += dt
    was.copy(hand).sub(this.at)
    const far = was.length()
    if (this.state === 'hauling') { if (far < ARRIVE || this.spent > HAUL_MOST) { this.state = 'back'; return 'arrived' } return null }
    const take = (this.state === 'reeling' ? REEL : SNAP) * dt
    if (this.state === 'reeling' && far <= GRASPED) { this.state = 'back'; return 'delivered' }
    if (far <= Math.max(take, 0.12)) { this.state = 'home'; this.at.copy(hand); this.prey = null; return 'home' }
    this.at.addScaledVector(was.divideScalar(far), take)
    // It comes back the way it went, claw last
    this.aim.lerp(was.negate(), Math.min(1, dt * 9)).normalize()
    return null
  }
  /** How fast the whole of him is going, and which way, if this arm has the building. False if it has not. */
  haul(body: Vector3, out: Vector3) {
    if (this.state !== 'hauling') return false
    out.copy(this.at).sub(body); const far = out.length() || 1
    // Quick to start, and not into the wall
    out.multiplyScalar(HAUL * Math.min(1, 0.35 + far / 6) / far)
    return true
  }
  reset() { this.state = 'home'; this.wound = 0; this.prey = null; this.speed = this.left = this.spent = 0 }
}
const was = new Vector3()

/** MOLTEN'S IRON HAND. Holding a trigger heats it, letting go lets it cool, and it has to be glowing before it does anything to anybody. */
const HEATS = 0.95, COOLS = 1.5
/** How hot it has to be to go through somebody */
export const HOT_ENOUGH = 0.8
export const heat = (now: number, held: boolean, dt: number) => MathUtils.clamp(now + (held ? dt / HEATS : -dt / COOLS), 0, 1)
