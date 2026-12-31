import { MathUtils, Quaternion, Vector3 } from 'three'
import { seatAngle, seatRing, TABLE } from './lastCall'
import { bulging, DEADLY, eyeless, throes } from './poison'

/** Seconds into a neck: he is behind them, he has hold of them, the noise, he lets go, it lands, and he is not there any more */
export const SNAP = { here: 0.55, grip: 1.15, crack: 1.95, drop: 2.16, down: 2.62, gone: 4.15 } as const
/** Seconds after the noise that it lands */
const FALLS = SNAP.down - SNAP.crack, HANGS = SNAP.drop - SNAP.crack
/** How far round it goes. Further than they do. */
export const TWIST = 2.05
/** A drawn head hovers this far over the eyes it belongs to */
const LIFT = 0.17, HEAD = 0.26
const UP = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), q = new Quaternion(), v = new Vector3()
const ease = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b)
/** Heads fall. They do not get put down. */
const drop = (t: number, a: number, b: number) => MathUtils.clamp((t - a) / (b - a), 0, 1) ** 2

export interface Seated { /** Where their eyes are, and which way */ head: Vector3; turn: Quaternion; body: Vector3; lean: Quaternion; hands: [Vector3, Vector3]; palms: [Quaternion, Quaternion]; /** 0 sat up, 1 face down */ down: number }
export const newSeated = (): Seated => ({ head: new Vector3(), turn: new Quaternion(), body: new Vector3(), lean: new Quaternion(), hands: [new Vector3(), new Vector3()], palms: [new Quaternion(), new Quaternion()], down: 0 })
/** Metres in towards the table from a chair, across to the right, and up from the floor */
export function atSeat(out: Vector3, seat: number, chairs: number, inward: number, right: number, high: number) { const a = seatAngle(seat, chairs), r = seatRing(chairs) - inward; return out.set(Math.sin(a) * r + Math.cos(a) * right, high, Math.cos(a) * r - Math.sin(a) * right) }

/**
 * Somebody in a chair, alive or otherwise. `out.head` and `out.turn` come in as wherever they really have their head, and go out as
 * wherever it is now. Their middle stays in the chair whatever they do.
 */
export function pose(out: Seated, seat: number, chairs: number, end: { by: 'poison' | 'neck'; ago: number } | null, /** Seconds he has been at it, if he has started */ gripped = -1) {
  const yaw = seatAngle(seat, chairs), rest = TABLE.seat + TABLE.eyes; let down = 0
  if (gripped >= SNAP.here && !end) {
    const held = ease(gripped, SNAP.grip - 0.12, SNAP.grip + 0.1), strain = ease(gripped, SNAP.grip, SNAP.crack)
    out.head.lerp(atSeat(v, seat, chairs, 0, Math.sin(gripped * 61) * 0.006 * strain, rest + strain * 0.05), held)
    out.turn.slerp(q.setFromAxisAngle(UP, yaw - Math.sin(strain * Math.PI / 2) * 0.22), held)
  }
  if (end) {
    const { by, ago } = end, side = seat % 2 ? 1 : -1
    if (by === 'neck') {
      const round = MathUtils.clamp(ago / 0.085, 0, 1), loose = ease(ago, 0.12, HANGS + 0.1)
      down = drop(ago, HANGS, FALLS)
      atSeat(out.head, seat, chairs, 0, 0, rest + 0.05 * (1 - loose))
      out.turn.setFromAxisAngle(UP, yaw + round * TWIST * side).multiply(q.setFromAxisAngle(X, -0.35 * loose))
    } else {
      const t = throes(DEADLY, ago); down = drop(ago, DEADLY.slump!, DEADLY.down!)
      // From wherever they were sitting to where being ill is done from, which is over the table
      const own = 1 - ease(ago, 0.4, 1)
      atSeat(v, seat, chairs, t.forward, t.side, rest - t.down); out.head.lerp(v, 1 - own * 0.9)
      out.turn.slerp(q.setFromAxisAngle(UP, yaw), 1 - own * 0.9).multiply(q.setFromAxisAngle(X, t.pitch))
    }
    if (down > 0) {
      const bounce = by === 'neck' ? ago - FALLS : ago - DEADLY.down!, hop = bounce > 0 && bounce < 0.22 ? Math.sin(bounce / 0.22 * Math.PI) * 0.028 : 0
      out.head.lerp(atSeat(v, seat, chairs, 0.47, side * 0.03, TABLE.top + HEAD - LIFT - 0.012), down).y += hop
      out.turn.slerp(q.setFromAxisAngle(UP, yaw + side * 0.5).multiply(q2.setFromAxisAngle(Z, side * 1.28)).multiply(q2.setFromAxisAngle(X, -0.42)), down)
    }
  }
  // ---- The rest of them follows, as far as a chair lets it
  const reach = MathUtils.clamp((seatRing(chairs) - Math.hypot(out.head.x, out.head.z)) * 1.1, -0.18, 0.5), bend = MathUtils.lerp(reach, 0.86, down)
  atSeat(out.body, seat, chairs, -0.02 + down * 0.05, 0, rest - 0.74 - down * 0.02)
  out.lean.setFromAxisAngle(UP, yaw).multiply(q.setFromAxisAngle(X, -bend))
  out.down = down
  for (const i of [0, 1] as const) {
    const s = i ? 1 : -1
    atSeat(out.hands[i], seat, chairs, MathUtils.lerp(0.37, 0.52, down), s * MathUtils.lerp(0.25, 0.36, down), TABLE.top + 0.05)
    out.palms[i].setFromAxisAngle(UP, yaw + s * MathUtils.lerp(0.3, -0.25, down))
  }
  return out
}
const q2 = new Quaternion()
/** Both of theirs, out or on the way out, for however they went */
export const eyesAfter = (by: 'poison' | 'neck' | 'left' | undefined, ago: number) => ({ gone: by === 'poison' && eyeless(DEADLY, ago), out: by === 'poison' ? bulging(DEADLY, ago) : 0 })

/** An elbow for a hand this far off, bent towards `pole`. Arms that will not reach get a little longer, and nobody says anything. */
export function elbow(out: Vector3, shoulder: Vector3, hand: Vector3, upper: number, fore: number, pole: Vector3) {
  const span = v.copy(hand).sub(shoulder), far = Math.max(0.05, span.length()); span.divideScalar(far)
  const stretch = Math.max(1, far / (upper + fore) * 1.001), a = upper * stretch, b = fore * stretch, along = (a * a - b * b + far * far) / (2 * far), off = Math.sqrt(Math.max(0, a * a - along * along))
  out.copy(pole).addScaledVector(span, -pole.dot(span)); if (out.lengthSq() < 1e-6) out.set(0, -1, 0); out.normalize().multiplyScalar(off)
  return out.addScaledVector(span, along).add(shoulder)
}
