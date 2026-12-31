import { MathUtils, Vector3 } from 'three'
import { bend, footAt, scuttleAt, type Crawl } from './runner'

/**
 * Two arms where nobody has arms, being walked about on. This is only what it looks like, on whoever's screen: where each of them
 * comes down, and which way it bends in the middle. Where they are going is ./runner, the same as for Subject-09.
 */
const UP = new Vector3(0, 1, 0), step = { ahead: 0, up: 0, tip: 0 }, way = new Vector3()
export class Gait {
  /** Strides, so far, and how fast it is going */
  phase = 0; speed = 0
  private readonly last = new Vector3(); private ready = false
  /** Once a frame, with wherever the middle of them is */
  step(dt: number, body: Vector3, crawl: Crawl) {
    const went = this.ready ? crawl > 1 ? body.distanceTo(this.last) : Math.hypot(body.x - this.last.x, body.z - this.last.z) : 0; this.last.copy(body); this.ready = true
    if (went > 3) return // They have been put somewhere else
    this.speed = MathUtils.damp(this.speed, went / Math.max(dt, 1e-3), 9, dt); this.phase += went / (0.7 + Math.min(1, this.speed / 7) * 1.1)
  }
  /** Where the far end of one is. `side` is 0 for the left. */
  foot(side: 0 | 1, crawl: Crawl, hip: Vector3, yaw: number, floor: number, long: number, time: number, out: Vector3): Vector3 {
    const s = side ? 1 : -1, reach = long * 1.02
    if (crawl === 1) { scuttleAt(side ? 3 : 2, this.phase, time, this.speed, out).multiplyScalar(0.8); out.y += floor + 0.05; const y = out.y; return out.setY(0).applyAxisAngle(UP, yaw).add(way.set(hip.x, 0, hip.z)).setY(y) }
    if (crawl === 2) return out.set(s * 0.3, -0.12 + Math.sin(this.phase * Math.PI * 2 + side * Math.PI) * 0.34, -0.42).applyAxisAngle(UP, yaw).add(hip)
    if (crawl === 3) return out.set(s * 0.34, 0.42, Math.sin(this.phase * Math.PI * 2 + side * Math.PI) * 0.36).applyAxisAngle(UP, yaw).add(hip)
    footAt(this.phase + side * 0.5, this.speed, step); const high = hip.y - floor, off = high > reach
    // Nothing under them: they hang, one a bit further forward than the other, and both looking for a floor
    if (off) return out.set(s * 0.05, -reach * 0.86, (side ? -0.16 : 0.2) - Math.sin(time * 5 + side * 2) * 0.05).applyAxisAngle(UP, yaw).add(hip)
    return out.set(s * 0.04, 0, -step.ahead * Math.min(1.5, long)).applyAxisAngle(UP, yaw).add(hip).setY(floor + 0.05 + step.up * long)
  }
  /** Which way the middle of one goes: forwards, like a knee, or up and out, like something else */
  knee(side: 0 | 1, crawl: Crawl, hip: Vector3, foot: Vector3, yaw: number, upper: number, fore: number, out: Vector3) { const s = side ? 1 : -1; way.set(crawl ? s : s * 0.22, crawl ? 0.9 : 0.12, crawl ? 0.1 : -1).applyAxisAngle(UP, yaw); return bend(hip, foot, upper * 1.12, fore * 1.12, way.clone(), out) }
}
