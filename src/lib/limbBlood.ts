import { Quaternion, Vector3 } from 'three'
import type { Ground } from './ground'

/**
 * What comes out of a player when a piece of them comes off. Brighter than what is in everybody else, and there is a lot of it: a burst where it broke, a stream for as long as the hole is open, and a mess on the floor and up the walls that dries and goes.
 */
interface Drop { at: Vector3; going: Vector3; size: number; life: number; /** Where it was when anybody last looked for a wall */ from: Vector3; turn: number }
export interface Mark { at: Vector3; turn: Quaternion; size: number; age: number; tile: number }
const UP = new Vector3(0, 1, 0), out = new Quaternion(), spin = new Quaternion(), before = new Vector3(), edgeAt = new Vector3()
export const MOST_DROPS = 720, MOST_MARKS = 170, DRIES = 70
const spread = (n: number) => (Math.random() - 0.5) * 2 * n
class LimbBlood {
  readonly drops: Drop[] = []; readonly marks: Mark[] = []
  ground: Ground | null = null
  private count = 0
  /** `k` is how big whoever it is coming out of looks from here */
  spray(at: Vector3, aim: Vector3, { count = 20, speed = 2.6, wide = 0.6, size = 0.012, k = 1 } = {}) {
    speed *= Math.sqrt(k); size *= k
    for (let i = 0; i < count; i++) {
      if (this.drops.length >= MOST_DROPS) this.drops.shift()
      const fast = speed * (0.35 + Math.random() * 0.85); this.drops.push({ at: at.clone(), going: new Vector3(aim.x + spread(wide), aim.y + spread(wide), aim.z + spread(wide)).normalize().multiplyScalar(fast), size: size * (0.5 + Math.random() * 1.1), life: 3, from: at.clone(), turn: this.count++ % 3 })
    }
  }
  /** Something has just come away: most of it goes the way the pull went, and some goes everywhere */
  snap(at: Vector3, aim: Vector3, big = 1, k = 1) { this.spray(at, aim, { count: Math.round(80 * big), speed: 4.2, wide: 0.55, k }); this.spray(at, UP, { count: Math.round(42 * big), speed: 2.8, wide: 1.2, size: 0.019, k }); if (this.ground) this.mark(before.set(at.x, this.ground.floor(at), at.z), UP, (0.2 + 0.1 * big) * k) }
  /** Out of an open shoulder, for as long as it is one: it comes with the heart, and it never quite stops in between. `owed` is what was left over from last time. */
  stream(at: Vector3, aim: Vector3, dt: number, open: number, owed: number, k = 1): number {
    // The first few seconds are the worst of it
    const fresh = Math.max(0.45, 1 - open / 14), beat = Math.max(0, Math.sin(open * 7.4)) ** 3, due = owed + dt * (44 + 170 * beat) * fresh, many = Math.min(16, Math.floor(due))
    if (many) this.spray(at, aim, { count: many, speed: (1.1 + 3.3 * beat) * (0.6 + 0.4 * fresh), wide: 0.2 + 0.12 * beat, size: 0.0125, k }); return due - many
  }
  mark(at: Vector3, normal: Vector3, size: number) {
    // One on top of another only makes it bigger
    const same = this.marks.find(m => m.at.distanceTo(at) < (m.size + size) * 0.45 && m.age < 8); if (same) { same.size = Math.min(0.5, Math.hypot(same.size, size * 0.6)); same.age = Math.min(same.age, 2); return }
    if (this.marks.length >= MOST_MARKS) this.marks.shift()
    this.marks.push({ at: at.clone().addScaledVector(normal, 0.006 + this.marks.length % 8 * 0.0006), turn: out.setFromUnitVectors(UP, normal).clone().multiply(spin.setFromAxisAngle(UP, Math.random() * 6.3)), size, age: 0, tile: Math.floor(Math.random() * 4) })
  }
  step(dt: number) {
    let kept = 0
    for (const d of this.drops) {
      if ((d.life -= dt) <= 0) continue
      before.copy(d.at); d.going.y -= 9.81 * dt; d.at.addScaledVector(d.going, dt)
      // One in three of them looks for a wall each time round, and it looks at the whole of the way there
      if ((d.turn = (d.turn + 1) % 3) === 0) { const wall = d.size > 0.007 ? this.ground?.contact(d.at) : null; if (wall && Math.abs(wall.y) < 0.5) { this.mark(this.edge(d.from, d.at), wall, d.size * 6); continue } d.from.copy(d.at) }
      const floor = this.ground?.floor(before) ?? -Infinity
      if (d.at.y <= floor + 0.01) { if (d.size > 0.009) this.mark(before.set(d.at.x, floor, d.at.z), UP, d.size * 5.5); continue }
      this.drops[kept++] = d
    }
    this.drops.length = kept
    for (const m of this.marks) m.age += dt; while (this.marks[0]?.age > DRIES) this.marks.shift()
  }
  /** Where on the way it went in */
  private edge(from: Vector3, to: Vector3) { let a = 0, b = 1; for (let i = 0; i < 4; i++) { const mid = (a + b) / 2; if (this.ground?.contact(edgeAt.lerpVectors(from, to, mid))) b = mid; else a = mid } return edgeAt.lerpVectors(from, to, a) }
  clear() { this.drops.length = this.marks.length = 0 }
}
export const limbBlood = new LimbBlood()
