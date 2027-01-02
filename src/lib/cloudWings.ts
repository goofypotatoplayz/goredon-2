import { MathUtils, Vector3, type Quaternion } from 'three'

/**
 * Steel plates, folded up inside what looks like a robot's arm, with a jet under each. They plug in where an arm was. Opened up, one in each shoulder, and nothing underfoot, they fly:
 * hands down to dive and go faster, hands up to turn that into height, one lower than the other to go round. It is all paid for with speed, unless the jets are lit, and then nobody is paying for anything.
 */
export const GLIDE = {
  /** Metres a second: about to fall out of the sky, happy, and as quick as it will go */
  stall: 5.2, cruise: 10.5, most: 27,
  /** How briskly the way it is going comes round to the way it is pointed, and how hard it turns with one hand right down */
  answers: 3.4, turns: 1.35,
  /** How much of its speed the air has off it, in every metre */
  drag: 0.0105, falls: 9.81,
  /** One good flap: how much that is worth, and how long until the next */
  flap: 1.55, rest: 0.68,
  /** Jets: metres a second more, every second, how far over the usual most that gets, and how hard they shove up */
  jets: 15, flatOut: 1.25, shove: 7.5,
} as const
export interface Hold { /** -1 is straight down and 1 is straight up */ pitch: number; /** -1 is round to the left and 1 is round to the right */ bank: number; /** Which way their face is: 0 is away down -z */ look: number }
const flatOf = (turn: Quaternion, look: number) => { n.set(0, 1, 0).applyQuaternion(turn); return Math.atan2(n.x * Math.sin(look) + n.z * Math.cos(look), Math.max(0.2, n.y)) }, n = new Vector3()
/**
 * In a headset: how each hand is tipped, and how high up it is. What counts is how the back of the hand leans along the way they are facing, so it comes to the
 * same thing with their arms out sideways as with them out in front. Both together are the nose, and one being lower than the other is the bank.
 */
export function holdOf(left: Vector3, leftTurn: Quaternion, right: Vector3, rightTurn: Quaternion, look: number, out: Hold): Hold {
  // Nobody holds their hands dead level. Anything up to a few degrees is level.
  const dead = (v: number, d: number) => Math.sign(v) * Math.max(0, Math.abs(v) - d) / (1 - d), nose = (flatOf(leftTurn, look) + flatOf(rightTurn, look)) / 2 / 0.85, wide = Math.max(0.35, Math.hypot(left.x - right.x, left.z - right.z))
  out.pitch = dead(MathUtils.clamp(nose, -1, 1), 0.08); out.bank = dead(MathUtils.clamp((left.y - right.y) / wide * 1.25, -1, 1), 0.08); out.look = look; return out
}
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Glider {
  on = false
  /** Which way it is going, how fast, and how steeply */
  heading = 0; speed = 0; slope = 0
  /** As much as it is leaning, for whoever draws it */
  lean = 0
  private rest = 0;
  /** Takes over from whatever they were doing, at whatever speed they were doing it */
  start(going: Vector3, look: number) {
    const along = Math.hypot(going.x, going.z); this.on = true; this.heading = along > 1.5 ? Math.atan2(-going.x, -going.z) : look
    this.speed = Math.max(GLIDE.stall + 1.2, Math.min(GLIDE.most, going.length())); this.slope = MathUtils.clamp(Math.atan2(going.y, Math.max(0.1, along)), -1.1, 0.6)
  }
  stop() { this.on = false; this.lean = 0 }
  /** Both hands coming down hard together, or a key. Says whether that was one. */
  flap(down: number): boolean { if (this.rest > 0 || down < 1.5) return false; this.rest = GLIDE.rest; this.kick = GLIDE.flap * Math.min(1.35, 0.7 + down * 0.16); return true }
  private kick = 0
  /** One frame. Changes `going`, and keeps the energy honest: what it gains in height it has to have had in speed. */
  step(dt: number, going: Vector3, hold: Hold, rising = 0, burning = false) {
    this.rest = Math.max(0, this.rest - dt)
    const g = GLIDE, slow = burning ? 1 : MathUtils.smoothstep(this.speed, g.stall * 0.75, g.stall * 1.5); if (burning) { this.speed = Math.min(g.most * g.flatOut, this.speed + g.jets * dt); this.beat += g.shove * dt }
    // Under so many metres a second the nose goes down by itself, whatever anybody's hands are doing
    const want = MathUtils.clamp(hold.pitch * (hold.pitch > 0 ? 0.95 : 1.2), -1.2, 0.95) - 0.075, steer = want * (want > 0 ? slow : 1) - (1 - slow) * 0.55
    this.slope += (steer - this.slope) * (1 - Math.exp(-g.answers * dt))
    this.speed += (-g.falls * Math.sin(this.slope) - g.drag * this.speed * this.speed - Math.abs(hold.bank) * 0.9) * dt
    this.speed = MathUtils.clamp(this.speed, g.stall * 0.55, burning ? g.most * g.flatOut : g.most)
    // Leaning does most of it, and it comes round to wherever they are looking in its own time
    const off = turn(hold.look - this.heading), quick = g.turns * MathUtils.clamp(g.cruise / Math.max(g.stall, this.speed), 0.55, 1.5)
    this.heading = turn(this.heading - hold.bank * quick * dt + off * (1 - Math.abs(hold.bank)) * (1 - Math.exp(-0.85 * dt)))
    this.lean += (hold.bank - this.lean) * (1 - Math.exp(-5 * dt))
    const flat = Math.cos(this.slope) * this.speed, k = 1 - Math.exp(-7 * dt)
    going.x += (-Math.sin(this.heading) * flat - going.x) * k; going.z += (-Math.cos(this.heading) * flat - going.z) * k
    this.up += (rising - this.up) * (1 - Math.exp(-2.6 * dt)); if (this.kick) { this.beat += this.kick; this.kick = 0; this.speed = Math.min(g.most, this.speed + 0.7) } this.beat *= Math.exp(-1.5 * dt)
    going.y += (Math.sin(this.slope) * this.speed + this.up + this.beat - going.y) * k
    return going
  }
  private up = 0; private beat = 0
}
/** Blown up in the air with nothing to come down on. It is slow, and it can be steered a bit. */
export function feather(going: Vector3, towards: Vector3 | null, dt: number) {
  if (going.y < -3.6) going.y += (-3.6 - going.y) * (1 - Math.exp(-3 * dt))
  if (towards) { const k = 1 - Math.exp(-1.6 * dt); going.x += (towards.x * 6 - going.x) * k; going.z += (towards.z * 6 - going.z) * k }
  return going
}
