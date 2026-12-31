import { Euler, Quaternion, Vector3 } from 'three'
import { lieBack } from './lowBody'
import type { Moving } from './colossalMoving'

/**
 * GIANTS, AS SOMETHING TO CLIMB. Everybody their proper size is a head, a trunk and two arms, all of it solid, all of it moving, and all
 * of it exactly where it looks like it is to somebody a tenth of the size. Sums are the same ones the rest of them is drawn with
 * (components/RemoteVRPlayers.tsx), so there is never a foot of nothing between a shoulder and whoever is stood on it. Room metres.
 */
export interface Bulk { id: string; tiny?: boolean; head: { position: readonly number[]; rotation: readonly number[] }; leftHand: { position: readonly number[]; visible?: boolean }; rightHand: { position: readonly number[]; visible?: boolean } }
/** How fat each bit is, and how far over the eyes the head floats */
export const FLESH = { head: 0.262, trunk: 0.246, upper: 0.084, fore: 0.078, hand: 0.092, lift: 0.17 } as const
/** Metres a second a bit of somebody has to be going before anybody only standing on it comes off, and before a grip does */
export const SHAKES = { feet: 1.7, grip: 3.4 } as const
interface Pose { head: Vector3; look: Quaternion; body: Vector3; turn: Quaternion; hands: [Vector3, Vector3]; seen: number }
const UP = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), q = new Quaternion(), q2 = new Quaternion(), e = new Euler()
export class Bodies {
  readonly poses = new Map<string, Pose>()
  private frame = 0
  /** Where all of somebody is by now. `quick` is how much of the way to where they last said they were. */
  pose(who: Bulk, quick: number): Pose {
    let one = this.poses.get(who.id); const fresh = !one; if (!one) this.poses.set(who.id, one = { head: new Vector3(), look: new Quaternion(), body: new Vector3(), turn: new Quaternion(), hands: [new Vector3(), new Vector3()], seen: 0 })
    const k = fresh ? 1 : quick; one.seen = this.frame; one.head.lerp(v.set(who.head.position[0], who.head.position[1], who.head.position[2]), k); one.look.slerp(q.set(who.head.rotation[0], who.head.rotation[1], who.head.rotation[2], who.head.rotation[3]), k)
    const yaw = e.setFromQuaternion(one.look, 'YXZ').y, back = lieBack(one.head.y), down = v.set(Math.sin(yaw) * back.out, -back.down, Math.cos(yaw) * back.out); one.body.copy(one.head).addScaledVector(down, 0.72); one.body.y = Math.max(one.body.y, back.rest)
    q.setFromAxisAngle(UP, yaw); if (back.out > 0) q.premultiply(q2.setFromUnitVectors(UP, down.negate())); one.turn.slerp(q, fresh ? 1 : k * 0.5)
    for (const i of [0, 1] as const) { const raw = i ? who.rightHand : who.leftHand; if (raw.visible) v.set(raw.position[0], raw.position[1], raw.position[2]); else v.set(i ? 0.42 : -0.42, -0.16, -0.12).applyQuaternion(one.turn).add(one.body); one.hands[i].lerp(v, k) }
    return one
  }
  /** Everybody big, put into whatever is keeping track of what there is to stand on */
  into(all: readonly Bulk[], moving: Moving, dt: number) {
    this.frame++; for (const who of all) {
      if (who.tiny) continue; const { head, look, body, turn, hands } = this.pose(who, Math.min(1, dt * 24)), id = who.id
      v.copy(head).y += FLESH.lift; moving.put(`${id}:head`, 'limb', v, look, [0, 0, 0], FLESH.head)
      moving.put(`${id}:trunk`, 'limb', v.set(0, 0.2, 0).applyQuaternion(turn).add(body), turn, [0, 0.06, 0], FLESH.trunk)
      for (const i of [0, 1] as const) { const side = i ? 1 : -1; a.set(side * 0.29, 0.38, 0).applyQuaternion(turn).add(body); b.set(side * 0.1, -0.1, 0.09).applyQuaternion(turn).addScaledVector(a, 0.5).addScaledVector(hands[i], 0.5); moving.bone(`${id}:upper-${i}`, a, b, FLESH.upper); moving.bone(`${id}:fore-${i}`, b, hands[i], FLESH.fore); moving.put(`${id}:hand-${i}`, 'limb', hands[i], turn, [0, 0, 0], FLESH.hand) }
    }
    for (const [id, one] of this.poses) if (one.seen !== this.frame) this.poses.delete(id)
  }
  clear() { this.poses.clear() }
  /** Where somebody's mouth is: in the middle of the drawing of it, on the front of a head that floats a bit over the eyes */
  mouth(who: Bulk, scale: number, out: Vector3) { q.set(who.head.rotation[0], who.head.rotation[1], who.head.rotation[2], who.head.rotation[3]); return out.set(0, -0.088, -0.232).applyQuaternion(q).add(w.set(who.head.position[0], who.head.position[1] + FLESH.lift, who.head.position[2])).multiplyScalar(scale) }
  /** And their belly, for whoever is in there */
  belly(who: Bulk, out: Vector3) { const one = this.poses.get(who.id) ?? this.pose(who, 1); return out.set(0, 0.13, -0.16).applyQuaternion(one.turn).add(one.body) }
}
