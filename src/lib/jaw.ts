import { Matrix4, Quaternion, Vector3 } from 'three'

/**
 * GUNNER'S JAW. It is not joined to anything any more. Two tendons hold up one side and one the other, none of them the same
 * length, and the rest is gravity and wherever his head has just been.
 */
type V = readonly [number, number, number]
/** The jaw's own two corners and its chin, and what each corner hangs from under the skull, faced +Z */
export const CORNERS: readonly V[] = [[-0.1, 0, 0], [0.1, 0, 0], [0, -0.035, 0.13]]
export const TENDONS: readonly { from: V; to: 0 | 1 | 2; long: number }[] = [{ from: [-0.112, -0.05, 0.02], to: 0, long: 0.1 }, { from: [-0.09, -0.06, 0.075], to: 0, long: 0.135 }, { from: [0.112, -0.05, 0.02], to: 1, long: 0.2 }]
const STEP = 1 / 90, KEEP = 0.985, p = new Vector3(), q = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), basis = new Matrix4()
export class HangingJaw {
  readonly points = CORNERS.map(() => ({ at: new Vector3(), was: new Vector3() }))
  readonly hooks = TENDONS.map(() => new Vector3())
  readonly at = new Vector3()
  readonly turn = new Quaternion()
  private spare = 0
  private hung = false
  /** Somewhere on the skull, out in the world */
  private place(from: V, head: Vector3, turn: Quaternion, size: number, out: Vector3) { return out.set(...from).multiplyScalar(size).applyQuaternion(turn).add(head) }
  /** `loud` shakes it. `size` is how big the skull has been made. */
  update(delta: number, head: Vector3, turn: Quaternion, size: number, loud = 0) {
    TENDONS.forEach((t, i) => this.place(t.from, head, turn, size, this.hooks[i]))
    if (!this.hung || this.points[0].at.distanceTo(this.hooks[0]) > 1.5 * size) { this.hung = true; CORNERS.forEach((c, i) => { this.place([c[0], c[1] - 0.2, c[2] + 0.04], head, turn, size, this.points[i].at); this.points[i].was.copy(this.points[i].at) }) }
    this.spare = Math.min(0.1, this.spare + delta)
    for (; this.spare >= STEP; this.spare -= STEP) {
      for (const [i, one] of this.points.entries()) { p.copy(one.at).sub(one.was).multiplyScalar(KEEP).clampLength(0, 0.09 * size); one.was.copy(one.at); one.at.add(p); one.at.y -= 9.81 * STEP * STEP * size; if (loud > 0.05) one.at.addScaledVector(p.set(Math.sin(performance.now() * 0.05 + i * 2), Math.cos(performance.now() * 0.071 + i), 0).applyQuaternion(turn), loud * 0.0016 * size) }
      for (let round = 0; round < 8; round++) {
        for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) { p.set(...CORNERS[a]).sub(q.set(...CORNERS[b])); const want = p.length() * size; p.copy(this.points[b].at).sub(this.points[a].at); const far = p.length() || 1e-5; p.multiplyScalar((far - want) / far / 2); this.points[a].at.add(p); this.points[b].at.sub(p) }
        // A tendon pulls. It never pushes.
        TENDONS.forEach((t, i) => { const end = this.points[t.to].at, far = p.copy(end).sub(this.hooks[i]).length(), most = t.long * size; if (far > most) end.addScaledVector(p.divideScalar(far), most - far) })
      }
    }
    // Which way up that has left it
    x.copy(this.points[1].at).sub(this.points[0].at).normalize(); this.at.copy(this.points[0].at).add(this.points[1].at).multiplyScalar(0.5); z.copy(this.points[2].at).sub(this.at); y.crossVectors(z, x).normalize(); z.crossVectors(x, y)
    // Its chin is a little below its corners, so what it points along is a little above its chin
    this.turn.setFromRotationMatrix(basis.makeBasis(x, y, z)).multiply(LIFT)
  }
}
const LIFT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan2(0.035, 0.13))
