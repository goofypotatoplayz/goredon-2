import { MathUtils, Vector3 } from 'three'
import { FEEL } from './tuning'

/**
 * SUBJECT-09 HAS LEGS. Nobody else in this game does, so nothing about how it gets around is shared with them. Its arms push
 * off nothing. A stick, or four keys, decides where it is going, and everything else is worked out from that and from what is
 * in front of it: run into a wall and it goes up the wall.
 *
 * Nothing in here knows about a headset, a keyboard or a screen, so all of it can be tried out in a test (tests/subject.test.ts).
 */
export type Contact = (point: Vector3) => Vector3 | null
export interface Stick { /** Which way, in the world, and how far over it is: 0 to 1 */ way: Vector3; /** A click of the left stick, or space, this frame */ leap: boolean; /** A click of the right stick, or C, this frame */ duck: boolean }
/** Not going anywhere */
export const idle = (): Stick => ({ way: new Vector3(), leap: false, duck: false })

/** How far over a stick has to be before anybody meant it */
export const DEAD = 0.16
/** Turns what a stick says into which way that is in the world, for somebody facing `yaw`. Pushed all the way over is flat out. */
export function wayOf(x: number, y: number, yaw: number, out: Vector3): Vector3 {
  const far = Math.hypot(x, y); if (far < DEAD) return out.set(0, 0, 0)
  const hard = Math.min(1, (far - DEAD) / (0.92 - DEAD)) / far, sin = Math.sin(yaw), cos = Math.cos(yaw)
  return out.set((x * cos + y * sin) * hard, 0, (y * cos - x * sin) * hard)
}

/** What it is doing with all four of them */
export type Crawl = 0 | /** Down on all fours */ 1 | /** On its way up something */ 2 | /** Across the underneath of something */ 3
export class Runner {
  /** It wants to be down */
  ducked = false
  /** There is something over it, so it stays down whatever it wants */
  under = false
  climbing = false
  /** It is on the ceiling. It has not noticed. */
  over = false
  /** Which way the wall it is on faces */
  readonly wall = new Vector3()
  /** Seconds since it last had hold of one, and until it can take hold of one again */
  private loose = 0
  private off = 0
  /** Seconds since there was a floor under it. There is a moment's grace, as there is for anybody who runs off a ledge. */
  private aloft = 0
  /** Seconds left of going up over something low, and of having had a ceiling in reach */
  private vault = 0
  private roof = 0
  /** The wall it came up on to the ceiling by. Still being pushed at that means carry on, and carry on is away from it. */
  private readonly cameBy = new Vector3()
  private turned = false
  private readonly way = new Vector3()
  reset() { this.ducked = this.under = this.climbing = this.over = this.turned = false; this.loose = this.off = this.aloft = this.vault = this.roof = 0 }
  /** Low to the ground, whether it wants to be or not */
  get low() { return this.ducked || this.under || this.over }
  /** Everybody else sees it on all fours */
  get crawl(): Crawl { return this.over ? 3 : this.climbing ? 2 : this.low ? 1 : 0 }

  /**
   * One frame. `speed` is how fast it is going and is changed in place; `feet` is the middle of it at floor level.
   * Gives back what it just did, for whatever makes the noise.
   */
  step(dt: number, speed: Vector3, { feet, stick, contact, grounded, wide, tall, pace = 1, walls = true }: { /** How quick it is, next to the one these were made for */ pace?: number; /** Whether it goes up them, and over the ceiling */ walls?: boolean; feet: Vector3; stick: Stick; contact: Contact; grounded: boolean; /** From the middle of it to the outside */ wide: number; /** How tall it is, standing up */ tall: number }): 'leap' | 'took-hold' | 'over' | 'let-go' | null {
    const { subject: made } = FEEL, subject = pace === 1 ? made : { ...made, runSpeed: made.runSpeed * pace, climbSpeed: made.climbSpeed * pace, jump: made.jump * (0.35 + 0.65 * pace) }, hard = stick.way.length(), was = this.climbing
    let news: 'leap' | 'took-hold' | 'over' | 'let-go' | null = null
    this.off = Math.max(0, this.off - dt); this.aloft = grounded ? 0 : this.aloft + dt
    this.vault = Math.max(0, this.vault - dt)
    // ---- On the ceiling, for as long as the stick is over, there is still some ceiling, and nobody has asked it to come down
    if (this.over) {
      const above = ceilingOver(contact, feet, tall * LOW); this.roof = above === null ? this.roof - dt : 0.22
      const way = this.way.copy(stick.way), into = -way.dot(this.cameBy)
      if (this.turned && into < 0.25 * hard) this.turned = false
      if (this.turned) way.addScaledVector(this.cameBy, 2 * into)
      if (hard < 0.3 || stick.leap || stick.duck || this.roof <= 0) { this.over = this.turned = false; this.off = 0.35; this.aloft = 1; speed.y = Math.min(speed.y, 0); return 'let-go' }
      const k = 1 - Math.exp(-subject.grip * dt), quick = subject.runSpeed * 0.8; speed.x += (way.x * quick - speed.x) * k; speed.z += (way.z * quick - speed.z) * k
      // A beam, or a duct, is only somewhere the ceiling is lower
      const beam = lintel(contact, feet, at.copy(way).divideScalar(way.length() || 1), wide, tall * LOW, tall * LEDGE)
      speed.y = beam ? -Math.min(12, beam * quick * hard / 0.6 + 2) : above === null ? 4 : 2.5
      return null
    }
    if (stick.duck) this.ducked = !this.ducked
    // ---- Anything it could step over, it steps over. It does not even look down.
    const step = hard > 0.3 && !was && this.aloft < 0.5 ? ledgeAhead(contact, feet, at.copy(stick.way).divideScalar(hard), wide, Math.max(1, Math.hypot(speed.x, speed.z) * 0.1 / 0.3), tall * LEDGE, tall * (this.low ? LOW : 1)) : null
    if (step) { this.vault = 0.16; this.aloft = 0; speed.y = Math.max(speed.y, Math.min(13, step.up / Math.max(dt, (step.far - wide) / Math.max(4, Math.hypot(speed.x, speed.z))) + 0.6)) }
    this.under = !this.ducked && !this.climbing && !this.vault && roofed(contact, feet, tall)

    // ---- Up a wall, for as long as it is being pushed into one
    const wall = walls && hard > 0.3 && !this.off && !this.vault ? wallAhead(contact, feet, at.copy(stick.way).divideScalar(hard), wide, this.low ? tall * LOW : tall, was) : null
    this.climbing = !!wall
    if (wall) {
      this.wall.copy(wall)
      if (stick.leap) { speed.copy(wall).multiplyScalar(subject.runSpeed * 0.55).setY(subject.jump * 0.8); this.climbing = false; this.off = 0.3; return 'leap' }
      if (ceilingOver(contact, feet, tall) !== null) { this.climbing = false; this.over = this.turned = true; this.cameBy.copy(wall); this.roof = 0.6; speed.set(0, 9, 0); return 'took-hold' }
      // Straight up it, flat out, and pressed against it so as not to come off. Gravity is somebody else's problem.
      const across = at.copy(stick.way).addScaledVector(wall, -stick.way.dot(wall)).multiplyScalar(subject.runSpeed * 0.5)
      speed.set(across.x - wall.x * 2.2, subject.climbSpeed * Math.min(1, hard), across.z - wall.z * 2.2)
      this.loose = 0
      return was ? null : 'took-hold'
    }
    if (was && hard > 0.3 && !this.off) {
      // The top of it. Over, and off again, without going up into the air like a cork.
      speed.copy(stick.way).multiplyScalar(subject.runSpeed).setY(Math.min(speed.y, 3.4)); this.loose = 0.12; news = 'over'
    } else if (was) speed.y = Math.min(speed.y, 1.2) // Let go of it, and it lets go
    this.loose = Math.max(0, this.loose - dt)

    // It jumped, and there was something up there, and it had not finished going wherever it was going
    if (walls && hard > 0.3 && this.aloft > 0.1 && speed.y > 1.5 && !this.vault && !this.off && ceilingOver(contact, feet, tall) !== null) { this.over = true; this.turned = false; this.roof = 0.6; speed.y = 9; return 'took-hold' }

    // ---- Along the floor: there at once, and stopped nearly as soon
    if (!step) speed.y -= (this.vault ? 26 : 9.81) * dt
    const quick = this.aloft > 0.12 && !this.loose ? subject.airGrip : hard ? subject.grip : subject.stop, k = 1 - Math.exp(-quick * dt)
    speed.x += (stick.way.x * subject.runSpeed - speed.x) * k; speed.z += (stick.way.z * subject.runSpeed - speed.z) * k
    if (stick.leap && this.aloft < 0.14) { speed.y = subject.jump; this.aloft = 1; this.under = false; news = 'leap' }
    return news
  }
}
/** How tall it is on all fours, next to how tall it is */
export const LOW = 0.47
/** What it can put a foot on top of without breaking its stride, as a share of how tall it is */
export const LEDGE = 0.46
const at = new Vector3(), probe = new Vector3(), found = new Vector3()
/** Anything it could walk up without noticing is not a wall */
const STEP = 0.42
/** Whatever upright thing is right in front of it, and which way that faces */
export function wallAhead(contact: Contact, feet: Vector3, way: Vector3, wide: number, tall: number, /** On it already: hold on until the feet are clear of the top */ on: boolean): Vector3 | null {
  for (let y = on ? 0.06 : STEP; y < tall; y += 0.3) for (const out of [wide + 0.08, wide + 0.2]) {
    const normal = contact(probe.copy(feet).addScaledVector(way, out).setY(feet.y + y))
    // Not a floor, not a ceiling, and not something it is only brushing past
    if (normal && Math.abs(normal.y) < 0.5 && normal.x * way.x + normal.z * way.z < -0.62) return found.copy(normal).setY(0).normalize()
  }
  return null
}
/** Something low and flat on top, right in front: how far up it is, and how far off. Not a wall, and not a step it would never have noticed. */
export function ledgeAhead(contact: Contact, feet: Vector3, way: Vector3, wide: number, /** How many times 30 cm to look ahead */ looks: number, most: number, tall: number): { up: number; far: number } | null {
  for (let i = 0; i <= looks; i++) {
    const far = wide + 0.08 + i * 0.3; let up = -1
    for (let y = 0.3; y <= most + 0.12; y += 0.11) { const n = contact(probe.copy(feet).addScaledVector(way, far).setY(feet.y + y)); if (n && n.y > -0.5) up = y; else if (up >= 0 || n) break }
    if (up < 0) continue
    if (up > most) return null
    // And somewhere to be once it is up there
    for (let y = up + 0.3; y < up + tall - 0.1; y += 0.3) if (contact(probe.copy(feet).addScaledVector(way, far).setY(feet.y + y))) return null
    return { up: up + 0.04, far }
  }
  return null
}
/** How far over the top of its head a ceiling is, or null */
export function ceilingOver(contact: Contact, feet: Vector3, tall: number): number | null {
  for (let y = 0; y <= 0.36; y += 0.09) { const n = contact(probe.copy(feet).setY(feet.y + tall + y)); if (n) { if (n.y < -0.5) return y; if (y) return null } }
  return null
}
/** On the ceiling: how far down it has to come to get under whatever is hanging off it in front */
function lintel(contact: Contact, feet: Vector3, way: Vector3, wide: number, tall: number, most: number): number {
  let low = 0; for (const far of [wide + 0.1, wide + 0.5, wide + 0.9]) for (let y = tall - 0.14; y > tall - most; y -= 0.14) { if (contact(probe.copy(feet).addScaledVector(way, far).setY(feet.y + y))) low = Math.max(low, tall - y + 0.14); else break }
  return low
}
/** Whether there is anything to bang its head on, if it stood up */
export function roofed(contact: Contact, feet: Vector3, tall: number): boolean {
  for (let y = tall * LOW + 0.12; y < tall - 0.12; y += 0.22) if (contact(probe.copy(feet).setY(feet.y + y))) return true
  return false
}

// ---- What everybody else sees it do ---------------------------------------------------------------
/** Where a foot is while it runs: forwards, up, and which way the toe points. `phase` is a share of one whole stride. */
export function footAt(phase: number, speed: number, out: { ahead: number; up: number; tip: number }) {
  const p = phase - Math.floor(phase), go = Math.min(1, speed / 6), reach = 0.12 + 0.36 * go
  // On the floor and going backwards for less than half of it. The rest is getting it round to the front again.
  if (p < 0.42) { const t = p / 0.42; out.ahead = MathUtils.lerp(reach, -reach, t); out.up = 0; out.tip = t > 0.7 ? (t - 0.7) * -2.2 : 0 } else { const t = (p - 0.42) / 0.58; out.ahead = MathUtils.lerp(-reach, reach, t * t * (3 - 2 * t)); out.up = Math.sin(t * Math.PI) * (0.1 + 0.42 * go); out.tip = MathUtils.lerp(-0.7, 0.3, t) * go }
  return out
}
/**
 * The scuttle: where each of the four of them comes down, from the middle of it. Never smooth: a foot is in one place, and then it is
 * in the next. In between it shivers.
 */
export function scuttleAt(limb: 0 | 1 | 2 | 3, phase: number, time: number, speed: number, out: Vector3): Vector3 {
  const side = limb % 2 ? 1 : -1, front = limb < 2, p = phase + (limb === 0 || limb === 3 ? 0 : 0.5) + limb * 0.045, k = p - Math.floor(p), going = Math.min(1, speed / 3)
  // Three quarters of the time it is planted. Then it is somewhere else.
  const swing = k < 0.72 ? 1 - k / 0.72 * 2 : (k - 0.72) / 0.28 * 2 - 1, up = k < 0.72 ? 0 : Math.sin((k - 0.72) / 0.28 * Math.PI)
  const twitch = Math.sin(time * 31 + limb * 2.1) * Math.sin(time * 7.3 + limb * 4) > 0.72 ? Math.sin(time * 140 + limb) * 0.05 : 0
  return out.set(side * (front ? 0.62 : 0.72) + twitch, up * (0.1 + 0.26 * going) + Math.abs(twitch), (front ? -0.62 : 0.46) - swing * 0.32 * going + twitch * 0.6)
}
/**
 * How high the middle of it is on all fours. It keeps itself near the floor, because that is where its legs reach to, but never so
 * near that it comes away from its own head: off a ledge, or half way through a jump, the whole of it goes up together.
 * `hung` is where its neck would like it, and `ground` is what is under it. In multiples of its own size.
 */
export const NECK_GIVES = 0.1
export function slung(hung: number, ground: number, size: number) {
  const give = NECK_GIVES * size
  return Math.min(hung + give, Math.max(hung - give, Math.min(ground + 0.66 * size, Math.max(ground + 0.36 * size, hung))))
}
/** Where a knee, or an elbow, is, between two ends that are not going to move: bent `towards` whichever way it bends */
export function bend(a: Vector3, b: Vector3, upper: number, lower: number, towards: Vector3, out: Vector3): Vector3 {
  const way = at.copy(b).sub(a), long = Math.max(0.001, Math.min(way.length(), (upper + lower) * 0.999)); way.normalize()
  const along = (upper * upper - lower * lower + long * long) / (2 * long), high = Math.sqrt(Math.max(0, upper * upper - along * along))
  probe.copy(towards).addScaledVector(way, -towards.dot(way)); if (probe.lengthSq() < 1e-6) probe.set(0, 1, 0).addScaledVector(way, -way.y); probe.normalize()
  return out.copy(a).addScaledVector(way, along).addScaledVector(probe, high)
}

// ---- The arm -------------------------------------------------------------------------------------
/** Metres from its wrist to the tip of the blade, as big as it really is, and how much further than its own thickness that catches */
export const BLADE = { long: 1.16, wide: 0.2 }
/** Out this far, it is going round */
export const LIVE = 0.82
/** Whether, and where, the nearest point of a line comes within `r` of another line */
export function lineGap(a: Vector3, b: Vector3, c: Vector3, d: Vector3): number {
  let least = Infinity; for (let i = 0; i <= 8; i++) { const p = at.lerpVectors(a, b, i / 8), way = probe.copy(d).sub(c), long = way.lengthSq(), t = long > 1e-8 ? MathUtils.clamp(found.copy(p).sub(c).dot(way) / long, 0, 1) : 0; least = Math.min(least, found.copy(c).addScaledVector(way, t).distanceTo(p)) }
  return least
}
