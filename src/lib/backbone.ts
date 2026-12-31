import { Quaternion, Vector3 } from 'three'

/** How many joints of it come out with a head, how far apart they are, and how thick */
export const BONES = 11, BONE_GAP = 0.052, BONE_R = 0.026
const v = new Vector3()
/** Everything that was holding a head on, hanging out of the bottom of it. It bends, but not as much as it would like to, and it lies on the floor when there is one. */
export class Backbone {
  readonly at = Array.from({ length: BONES }, () => new Vector3()); private readonly was = Array.from({ length: BONES }, () => new Vector3()); private out = false
  /** `neck` is where it comes out, and `down` is the way it was going when it did */
  step(delta: number, neck: Vector3, down: Vector3, floor: (at: Vector3) => number) {
    const { at, was } = this
    if (!this.out || at[0].distanceToSquared(neck) > 4) { this.out = true; at.forEach((p, i) => { p.copy(neck).addScaledVector(down, i * BONE_GAP); was[i].copy(p) }) }
    const steps = Math.min(3, Math.max(1, Math.round(delta * 60))), h = 1 / 60
    for (let n = 0; n < steps; n++) {
      at.forEach((p, i) => { v.copy(p).sub(was[i]).multiplyScalar(0.975).clampLength(0, 0.3); was[i].copy(p); p.add(v); p.y -= 9.81 * h * h })
      for (let pass = 0; pass < 8; pass++) {
        // The first two are still in there
        at[0].copy(neck); at[1].copy(neck).addScaledVector(down, BONE_GAP)
        for (let i = 1; i < BONES; i++) this.tie(i - 1, i, BONE_GAP, false, i < 3)
        // No joint folds right over
        for (let i = 2; i < BONES; i++) this.tie(i - 2, i, BONE_GAP * 1.86, true, i < 4)
      }
      at.forEach((p, i) => { if (i < 2) return; const low = floor(v.copy(p).setY(p.y + 0.2)) + BONE_R; if (p.y < low) { p.y = low; was[i].lerp(p, 0.4); was[i].y = low } })
    }
  }
  private tie(a: number, b: number, long: number, least: boolean, fixed: boolean) {
    const now = v.copy(this.at[b]).sub(this.at[a]).length() || 1e-5; if (least && now > long) return
    v.multiplyScalar((now - long) / now); this.at[a].addScaledVector(v, fixed ? 0 : 0.5); this.at[b].addScaledVector(v, fixed ? -1 : -0.5)
  }
  /** Which way one of them is lying */
  lie(i: number, out: Quaternion) { const a = this.at[Math.max(0, i - 1)], b = this.at[Math.min(BONES - 1, i + 1)]; return out.setFromUnitVectors(UP, v.copy(a).sub(b).normalize()) }
}
const UP = new Vector3(0, 1, 0)
