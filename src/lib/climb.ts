import { Vector3 } from 'three'

/**
 * CLIMBING. Close a hand on anything at all and it stays where it is: a wall, a ceiling, a pipe, the edge of a roof. A hand
 * that was shut before it got there sticks just as well. The rest of its owner goes the other way. Whichever hand took hold
 * last is the one doing the lifting, and letting go halfway through a pull is how anybody gets over the top.
 */
export const CLIMB = {
  /** Metres short of something that a closing hand still finds it */ reach: 0.12,
  /** Metres: anything flat has to be this far over the floor to be held on to, or everybody would be stuck to it */ ledge: 0.32,
  /** Metres a second, at most, off the end of a good pull */ fling: 6.6,
  /** Metres: past this the arm has come out of its socket, so it lets go instead */ long: 0.85,
  /** Metres a second up a wall on a keyboard */ speed: 2.5,
} as const
export interface Hand { at: Vector3; /** Grip held in */ shut: boolean; /** Nothing else in it */ free: boolean; /** What it is touching, and which way that faces */ touching: Vector3 | null; /** How far it is over whatever its owner would be standing on */ over: number }
export type ClimbNews = { hand: 0 | 1 }

export class Climb {
  private anchors: [Vector3 | null, Vector3 | null] = [null, null]
  private lead: 0 | 1 = 0
  private readonly going = new Vector3(); private readonly move = new Vector3()
  get hanging() { return !!(this.anchors[0] || this.anchors[1]) }
  has(hand: number) { return !!this.anchors[hand] }
  /** Where one hand is stuck, in the world. That is where it is drawn, whatever its owner's real one is doing. */
  at(hand: number): Readonly<Vector3> | null { return this.anchors[hand] }
  /** What it has hold of has moved, so that has too */
  shift(hand: number, by: Vector3) { this.anchors[hand]?.add(by) }
  drop() { this.anchors = [null, null]; this.going.set(0, 0, 0) }
  /**
   * `out` is how far to move whoever it is.
   * Says when they let go of the last thing they had, and how fast they were going.
   */
  step(hands: readonly Hand[], dt: number, size: number, out: Vector3): { news: ClimbNews[]; flung: Vector3 | null } {
    const news: ClimbNews[] = [], before = this.hanging; out.set(0, 0, 0)
    for (const i of [0, 1] as const) {
      const h = hands[i], shut = !!h && h.shut && h.free
      if (!shut) { this.anchors[i] = null; continue }
      const held = this.anchors[i]
      if (held) { if (held.distanceTo(h.at) > CLIMB.long * size) this.anchors[i] = null; continue }
      // Only the floor lets go, and only the one it would be standing on
      if (h.touching && (h.touching.y < 0.5 || h.over > CLIMB.ledge * size)) { this.anchors[i] = h.at.clone(); this.lead = i; news.push({ hand: i }) }
    }
    if (!this.anchors[this.lead]) this.lead = this.lead ? 0 : 1
    const anchor = this.anchors[this.lead]
    if (anchor) {
      out.copy(anchor).sub(hands[this.lead].at).clampLength(0, 0.2 * size)
      // The other hand slides along with it, instead of the two of them arguing
      const other = this.lead ? 0 : 1; if (this.anchors[other]) this.anchors[other]!.lerp(this.move.copy(hands[other].at).add(out), 0.4)
      if (dt > 0) this.going.lerp(this.move.copy(out).divideScalar(dt), Math.min(1, dt * 14))
      return { news, flung: null }
    }
    if (!before) return { news, flung: null }
    const flung = this.going.clone().clampLength(0, CLIMB.fling * Math.sqrt(size)); this.going.set(0, 0, 0); return { news, flung }
  }
}
const spot = new Vector3(), ROUND = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]] as const
/** Whatever a closing hand is just short of. Nobody should have to push their fist into a wall to find it. */
export function feelRound(contact: (at: Vector3) => Vector3 | null, at: Vector3, far: number): Vector3 | null {
  const here = contact(at); if (here) return here
  for (const [x, y, z] of ROUND) { const n = contact(spot.set(at.x + x * far, at.y + y * far, at.z + z * far)); if (n) return n }
  return null
}
/** On a flat screen: whether there is a wall right in front, somewhere between the knees and the eyes. The number is how high up it, 0 to 2. */
export function wallInFront(contact: (at: Vector3) => Vector3 | null, feet: Vector3, heading: number, tall: number, wide: number): number {
  let top = -1; for (const [i, share] of [0.12, 0.45, 0.85].entries()) for (let d = wide * 0.7; d < wide + 0.42; d += 0.11) { const n = contact(spot.set(feet.x - Math.sin(heading) * d, feet.y + tall * share, feet.z - Math.cos(heading) * d)); if (n && Math.abs(n.y) < 0.6) { top = i; break } }
  return top
}
