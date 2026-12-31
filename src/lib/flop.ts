import { Quaternion, Vector3 } from 'three'
import { Limp } from './colossalLimp'

/**
 * SOMEBODY ELSE, HAVING BEEN THROWN. Whoever it is only says where their head has got to and that none of it was their idea, so
 * everything else about how they go is made up here, on the screen of whoever is watching: over and over, with their arms wherever
 * the air puts them, and then in a heap. In the metres of whoever is flying.
 */
const UP = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3(), q = new Quaternion(), ARM = 0.66, SIDES = [-1, 1] as const
export class Flop {
  limp: Limp | null = null
  /** The middle of them, which way up that is, and both hands */
  readonly chest = new Vector3(); readonly turn = new Quaternion(); readonly head = new Vector3(); readonly face = new Quaternion(); readonly hands = [new Vector3(), new Vector3()] as const
  private readonly was = [new Vector3(), new Vector3()] as const; private readonly last = new Vector3(); private readonly start = new Quaternion(); private readonly shoulder = new Vector3()
  /** `how` is 1 for on their way and 2 for on the floor. False once they are nobody's rag. */
  step(dt: number, how: 0 | 1 | 2, at: Readonly<Vector3>, yaw: number): boolean {
    if (!how) { this.limp = null; return false }
    if (!this.limp) { this.start.setFromAxisAngle(UP, yaw); this.last.copy(at); this.limp = new Limp(v.set(0, 0, 0)); this.limp.spin.set(0, 0, 0); this.hands.forEach((h, i) => { h.copy(at).add(v.set(SIDES[i] * 0.4, -0.8, 0).applyQuaternion(this.start)); this.was[i].copy(h) }) }
    const { limp } = this, going = v.copy(at).sub(this.last).divideScalar(Math.max(dt, 1e-3)), fast = going.length(); this.last.copy(at)
    // Head over heels the way they are going, and quicker the harder it was
    if (how === 1) { w.crossVectors(UP, going); if (w.lengthSq() > 1) limp.spin.lerp(w.normalize().multiplyScalar(Math.min(11, 3 + fast * 0.16)), 1 - Math.exp(-5 * dt)); limp.down = -1; limp.age = Math.min(limp.age, 1) } else limp.land()
    limp.step(dt); this.turn.copy(limp.body).multiply(this.start)
    // On the floor nobody stays stood on their head
    if (how === 2) { w.copy(UP).applyQuaternion(this.turn); const flat = v.copy(w).setY(w.y * 0.04); if (flat.lengthSq() < 0.02) flat.set(0, 0.04, 1).applyQuaternion(this.start); q.setFromUnitVectors(w, flat.normalize()); limp.body.premultiply(q.slerp(NONE, Math.exp(-11 * dt))); this.turn.copy(limp.body).multiply(this.start) }
    // About the middle of them and not about their hat, and never through the floor they are lying on
    const lie = how === 2 ? 1 : 0; this.chest.copy(at); if (!lie) this.chest.y -= 0.35; this.head.copy(UP).applyQuaternion(this.turn).multiplyScalar(0.62).add(this.chest); if (lie) { v.copy(at).sub(this.head); this.chest.x += v.x; this.chest.z += v.z; this.head.x += v.x; this.head.z += v.z; const floor = at.y - 0.16; this.chest.y = Math.max(this.chest.y, floor + 0.24); this.head.y = Math.max(floor + 0.27, this.head.y) }
    this.face.copy(this.turn)
    this.hands.forEach((hand, i) => {
      const was = this.was[i], h = Math.min(dt, 0.04); v.copy(hand).sub(was).multiplyScalar(0.985).clampLength(0, 1.4); was.copy(hand); hand.add(v); hand.y -= 9.81 * h * h
      const root = this.shoulder.set(SIDES[i] * 0.29, 0.16, 0).applyQuaternion(this.turn).add(this.chest); v.copy(hand).sub(root); const long = v.length() || 1e-4; if (long > ARM) hand.copy(root).addScaledVector(v, ARM / long); else if (long < 0.22) hand.copy(root).addScaledVector(v, 0.22 / long)
      // Arms do not go through whoever they are on
      v.copy(hand).sub(this.chest); if (v.lengthSq() < 0.09) hand.copy(this.chest).add(v.setLength(0.3)); if (lie) hand.y = Math.max(hand.y, at.y - 0.08)
    })
    return true
  }
}
const NONE = new Quaternion()
