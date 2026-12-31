import { Quaternion, Vector3 } from 'three'
import type { Ground } from './ground'
import { FEEL } from './tuning'

/** A hand, with nobody on the end of it, walking about on its fingers. Floors, walls, and over the top of whatever it has climbed. */
const UP = new Vector3(0, 1, 0), dir = new Vector3(), probe = new Vector3(), side = new Vector3(), lean = new Quaternion(), was = new Vector3()
/** How far off a surface the ground says something is touching it, and how far off one this rides */
const FEELS = 0.12, RIDES = 0.05
export class Crawler {
  readonly at = new Vector3(); readonly normal = new Vector3(0, 1, 0); readonly ahead = new Vector3(0, 0, -1)
  /** Metres a second, down */
  falling = 0
  /** Metres it has walked, for the fingers and the patter of them */
  walked = 0
  constructor(at: Vector3, yaw: number, /** Which loose thing it is */ readonly id = '') { this.at.copy(at); this.ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw)) }
  get climbing() { return this.normal.y < 0.5 }
  /** `x` and `y` are a stick, and `yaw` is wherever its owner is looking. Pushed at a wall, forwards is up. */
  step(dt: number, x: number, y: number, yaw: number, ground: Ground) {
    const { crawlSpeed, crawlClimb } = FEEL.limbs, push = Math.min(1, Math.hypot(x, y))
    if (!this.falling && push > 0.12) {
      dir.set(-Math.sin(yaw) * y + Math.cos(yaw) * x, 0, -Math.cos(yaw) * y - Math.sin(yaw) * x).normalize()
      // Stood up against the wall, the way the floor would be if somebody folded it
      if (this.climbing) dir.applyQuaternion(lean.setFromUnitVectors(UP, this.normal))
      dir.addScaledVector(this.normal, -dir.dot(this.normal)).normalize()
      const next = ground.contact(probe.copy(this.at).addScaledVector(this.normal, 0.2).addScaledVector(dir, 0.16))
      if (next && next.dot(this.normal) < 0.5) { was.copy(this.normal); this.normal.copy(next).normalize(); this.at.addScaledVector(was, 0.12); dir.copy(was) }
      const far = (this.climbing ? crawlClimb : crawlSpeed) * push * dt; this.at.addScaledVector(dir, far); this.walked += far; this.ahead.copy(dir)
    }
    if (!this.falling && !this.hold(ground)) {
      // Off the top of something: over the edge and on to it, or down
      if (this.climbing) this.at.addScaledVector(this.normal, -0.2).y += 0.16
      this.normal.copy(UP); this.ahead.setY(0); if (this.ahead.lengthSq() < 1e-4) this.ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw)); this.ahead.normalize(); this.falling = 0.01
    }
    if (this.falling) { this.falling += 9.81 * dt; this.at.y -= this.falling * dt; const floor = ground.floor(this.at); if (this.at.y <= floor + RIDES) { this.at.y = floor + RIDES; this.falling = 0 } }
    return push > 0.12
  }
  /** Feels under itself for something to stand on, and stands on it */
  private hold(ground: Ground) {
    for (let far = 0.26; far > -0.3; far -= 0.02) {
      const on = ground.contact(probe.copy(this.at).addScaledVector(this.normal, far)); if (!on) continue
      if (on.dot(this.normal) < 0.5) continue
      this.at.copy(probe).addScaledVector(this.normal, RIDES - FEELS); this.normal.copy(on).normalize(); return true
    }
    return false
  }
  /** Fingers first, knuckles away from whatever it is on */
  turn(out: Quaternion) { const z = dir.copy(this.ahead).addScaledVector(this.normal, -this.ahead.dot(this.normal)).normalize(); side.crossVectors(this.normal, z); return basis(out, side, this.normal, z) }
}
function basis(out: Quaternion, x: Vector3, y: Vector3, z: Vector3) {
  const t = x.x + y.y + z.z
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); return out.set((y.z - z.y) * s, (z.x - x.z) * s, (x.y - y.x) * s, 0.25 / s) }
  if (x.x > y.y && x.x > z.z) { const s = 2 * Math.sqrt(1 + x.x - y.y - z.z); return out.set(0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s) }
  if (y.y > z.z) { const s = 2 * Math.sqrt(1 + y.y - x.x - z.z); return out.set((y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s, (z.x - x.z) / s) }
  const s = 2 * Math.sqrt(1 + z.z - x.x - y.y); return out.set((z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s, (x.y - y.x) / s)
}
