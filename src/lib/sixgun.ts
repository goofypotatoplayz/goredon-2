import { MathUtils, Vector3 } from 'three'

/**
 * THE OUTLAW'S REVOLVER. He asks for it and it goes round on his finger, twice, with the drum going round the other way inside it.
 * Then the hammer comes back, and then it goes off, wherever it happens to be pointing by then. What comes out does not stop at the
 * first wall, or the one after that. Everybody gets the same six walls, because everybody is told about all of them at once.
 */
export const SHOOT = { /** Milliseconds going round */ twirl: 620, /** when the hammer is all the way back */ cocked: 760, /** when it goes off */ bang: 830, /** and when he can ask again */ again: 1350 } as const
export const RELOAD = { /** The drum is out, and the empties are falling out of it */ out: 260, tipped: 420, /** six more are in */ filled: 1250, /** and it is home */ home: 1500, again: 1650 } as const
export const ROUNDS = 6, TURNS = 2
/** A sixth of the way round */
const NOTCH = Math.PI / 3
export type SixNews = 'cock' | 'bang' | 'out' | 'spill' | 'home' | null
type Doing = 'nothing' | 'shooting' | 'loading' | 'showing off'
/** Milliseconds of nobody asking anything of him before he does it anyway, for himself, and how long he takes over it */
const BORED = 6500, LAZY = 1150
const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10), over = (from: number, to: number, t: number) => MathUtils.clamp((t - from) / (to - from), 0, 1)

export class SixGun {
  /** How many are left in it */
  left = ROUNDS
  doing: Doing = 'nothing'
  /** Radians the whole gun is round its trigger guard, the muzzle coming up and back over first */
  twirl = 0
  /** Radians the drum is round, and how far out of the frame it is hanging, 0 to 1 */
  drum = 0
  out = 0
  /** 0 is down, 1 is back */
  hammer = 0
  /** How much of the last kick there still is */
  kick = 0
  /** How tight what grew over it has hold of it: 1 is all the way, and it lets go while it is going round */
  hold = 1
  /** Which of the empties is still in there to be seen: all of them, until they fall out */
  spilt = 1
  private since = 0
  private notch = 0
  private last = 0
  private quiet = 0
  /** Whether he could shoot if he asked */
  get ready() { return this.doing === 'nothing' || this.doing === 'showing off' }
  /** Milliseconds until he can */
  wait(now: number) { return this.doing === 'shooting' ? Math.max(0, SHOOT.again - (now - this.since)) : this.doing === 'loading' ? Math.max(0, RELOAD.again - (now - this.since)) : 0 }
  /** A. Gives back what comes of it: round it goes, or there was nothing in it, and now there is about to be. */
  pull(now: number): 'twirl' | 'load' | null {
    if (!this.ready) return null
    if (!this.left) { this.load(now); return 'load' }
    this.begin('shooting', now); return 'twirl'
  }
  /** Six more, whether or not he has used the last six */
  load(now: number): boolean { if (!this.ready || this.left === ROUNDS) return false; this.begin('loading', now); return true }
  /** Somebody else's game says so, and that is that */
  show(what: 'twirl' | 'load', now: number) { this.begin(what === 'twirl' ? 'shooting' : 'loading', now) }
  private begin(doing: Doing, now: number) { this.doing = doing; this.since = this.last = this.quiet = now; this.twirl = this.out = 0; this.hammer = 0; this.drum = this.notch * NOTCH }
  /** Everything it does by itself. One thing happens at a time, and it says what, once. */
  step(now: number, dt: number, idles = true): SixNews {
    this.kick = MathUtils.damp(this.kick, 0, 6.5, dt)
    const t = now - this.since, was = this.last - this.since, passed = (at: number) => was < at && t >= at; this.last = now
    if (this.doing === 'nothing') {
      this.hammer = this.twirl = this.out = 0; this.hold = MathUtils.damp(this.hold, 1, 14, dt); this.quiet ||= now
      if (idles && now - this.quiet > BORED) this.begin('showing off', now)
      return null
    }
    if (this.doing === 'showing off') {
      // One turn, slowly, and back the other way for the last of it. Nothing goes off.
      this.twirl = ease(t / LAZY) * Math.PI * 2; this.drum = this.notch * NOTCH - ease(t / LAZY) * NOTCH * 6; this.hold = 1 - Math.sin(Math.PI * Math.min(1, t / LAZY)) ** 0.5
      if (t >= LAZY) this.rest(now)
      return null
    }
    if (this.doing === 'shooting') {
      const round = ease(t / SHOOT.twirl), cock = over(SHOOT.twirl, SHOOT.cocked, t)
      // Past where it was going, and back
      this.twirl = round * TURNS * Math.PI * 2 + Math.sin(over(SHOOT.twirl * 0.86, SHOOT.cocked, t) * Math.PI) * 0.16
      this.drum = this.notch * NOTCH - (1 - (1 - over(0, SHOOT.cocked, t)) ** 2.4) * (Math.PI * 8) + cock * NOTCH
      this.hammer = t < SHOOT.bang ? ease(cock) : 0; this.hold = t < SHOOT.twirl ? Math.max(0, 1 - t / 70) : over(SHOOT.twirl, SHOOT.cocked - 40, t)
      const bang = passed(SHOOT.bang); if (bang) { this.notch = (this.notch + 1) % ROUNDS; this.left = Math.max(0, this.left - 1); this.kick = 1; this.spilt = 1 }
      if (t >= SHOOT.bang) this.drum = this.notch * NOTCH
      if (t >= SHOOT.again) this.rest(now)
      return bang ? 'bang' : passed(SHOOT.cocked) ? 'cock' : null
    }
    this.hold = 1; this.out = ease(over(0, RELOAD.out, t)) * (1 - ease(over(RELOAD.filled, RELOAD.home, t))); this.spilt = t < RELOAD.tipped ? 1 : t < RELOAD.filled ? 0 : 1
    this.drum = this.notch * NOTCH + (1 - (1 - over(RELOAD.tipped, RELOAD.home, t)) ** 3) * Math.PI * 10
    const home = passed(RELOAD.home), spill = passed(RELOAD.tipped); if (home) { this.left = ROUNDS; this.notch = 0 }
    if (t >= RELOAD.again) this.rest(now)
    return home ? 'home' : spill ? 'spill' : passed(RELOAD.out) ? 'out' : null
  }
  private rest(now: number) { this.doing = 'nothing'; this.twirl = this.out = this.hammer = 0; this.drum = this.notch * NOTCH; this.hold = this.spilt = 1; this.quiet = now }
  reset() { this.left = ROUNDS; this.notch = 0; this.kick = 0; this.since = this.last = 0; this.rest(0) }
}
/** Everybody else's, by whose it is, for whatever is drawing them. Each of them only does what it is told it did. */
export const drawnGuns = new Map<string, SixGun>()
export const gunOf = (id: string) => { let gun = drawnGuns.get(id); if (!gun) drawnGuns.set(id, gun = new SixGun()); return gun }

// ---- What comes out of it --------------------------------------------------------------------------
/** `fast` is metres a second out of the barrel, `keeps` how much of its speed and of the harm in it is left after each wall */
export const SLUG = { reach: 260, bounces: 6, fast: 150, keeps: 0.93, wide: 0.11 } as const
/** What there is to hit, somewhere: which way that faces, or nothing */
export type Touch = (at: Vector3) => Vector3 | null
/** One straight piece of the way it went. `out` is which way whatever is at the end of it faces, if there is anything there. */
export interface Leg { from: Vector3; to: Vector3; way: Vector3; long: number; out: Vector3 | null }
const STEP = 0.09, probe = new Vector3(), a = new Vector3(), b = new Vector3(), side = new Vector3(), up = new Vector3()

/** Metres to the first thing in the way, and which way that faces. Never more than `most`, and then it faces nowhere. */
export function meet(from: Vector3, way: Vector3, most: number, touch: Touch): { far: number; out: Vector3 | null } {
  const at = (d: number) => touch(probe.copy(from).addScaledVector(way, d))
  let clear = 0, hit = 0
  for (let d = STEP; ; d += STEP + Math.min(0.06, d * 0.002)) { const to = Math.min(d, most); if (at(to)) { hit = to; break } clear = to; if (to >= most) return { far: most, out: null } }
  // Somewhere between the last place there was nothing and the first place there was
  for (let i = 0; i < 12; i++) { const mid = (clear + hit) / 2; if (at(mid)) hit = mid; else clear = mid }
  const said = at(hit)!.clone().normalize()
  if (said.dot(way) < -0.02) return { far: clear, out: said }
  // It has clipped a corner, or a slope that only says which way is up: worked out from three places side by side instead
  side.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize(); up.crossVectors(way, side)
  const near = (off: Vector3): number | null => { const on = (d: number) => touch(probe.copy(from).addScaledVector(off, 0.05).addScaledVector(way, d)); for (let d = Math.max(0, clear - 0.5); d <= hit + 0.5; d += 0.02) if (on(d)) { let low = d - 0.02, high = d; for (let i = 0; i < 10; i++) { const mid = (low + high) / 2; if (on(mid)) high = mid; else low = mid } return high } return null }
  const p = near(side), q = near(up)
  if (p === null || q === null) return { far: clear, out: way.clone().negate() }
  a.copy(side).multiplyScalar(0.05).addScaledVector(way, p - hit); b.copy(up).multiplyScalar(0.05).addScaledVector(way, q - hit); const n = a.cross(b)
  if (n.lengthSq() < 1e-12) return { far: clear, out: way.clone().negate() }
  n.normalize(); return { far: clear, out: (n.dot(way) > 0 ? n.negate() : n).clone() }
}
/** The whole way it goes, worked out before it has gone anywhere: straight until something is in the way, and then off that at the angle it came in at. */
export function course(from: Vector3, aim: Vector3, touch: Touch, { reach = SLUG.reach, bounces = SLUG.bounces }: { reach?: number; bounces?: number } = {}): Leg[] {
  const legs: Leg[] = [], way = aim.clone().normalize(), at = from.clone(); let left = reach
  for (let n = 0; n <= bounces && left > 0.05; n++) {
    const { far, out } = meet(at, way, left, touch), to = at.clone().addScaledVector(way, far)
    legs.push({ from: at.clone(), to, way: way.clone(), long: at.distanceTo(to), out }); left -= far
    if (!out) break
    way.reflect(out).normalize(); at.copy(to).addScaledVector(out, 0.012)
    // Wedged. Nothing gets out of a corner that tight.
    if (touch(at)) break
  }
  return legs
}
/** Backwards out of a wall he has the end of the barrel in, as far as wherever his eyes are */
export function muzzleClear(eyes: Vector3, muzzle: Vector3, touch: Touch): Vector3 {
  const way = muzzle.clone().sub(eyes), long = way.length(); if (long < 1e-4) return muzzle.clone()
  const { far, out } = meet(eyes, way.divideScalar(long), long, touch); return out ? eyes.clone().addScaledVector(way, Math.max(0, far - 0.05)) : muzzle.clone()
}
/** What everybody else is told: every corner in it, one after another, the first of them being the muzzle */
export const cornersOf = (legs: readonly Leg[]): [number, number, number][] => [legs[0].from, ...legs.map(l => l.to)].map(p => p.toArray().map(n => Math.round(n * 100) / 100) as [number, number, number])
/** And back again. Which way each wall faced is halfway between how it came in and how it left. */
export function legsFrom(corners: readonly (readonly number[])[]): Leg[] {
  const at = corners.map(p => new Vector3(p[0], p[1], p[2])), ways = at.slice(1).map((p, i) => p.clone().sub(at[i])), legs: Leg[] = []
  ways.forEach((w, i) => { const long = w.length(); if (long < 1e-3) return; const way = w.clone().divideScalar(long), next = ways[i + 1]?.lengthSq() ? ways[i + 1].clone().normalize() : null, out = next ? next.sub(way) : null; legs.push({ from: at[i], to: at[i + 1], way, long, out: out ? out.lengthSq() > 1e-6 ? out.normalize() : way.clone().negate() : null }) })
  return legs
}
/** Metres from somewhere to the nearest it ever came */
export function passedBy(corners: readonly (readonly number[])[], at: Vector3): number {
  let least = Infinity
  for (let i = 1; i < corners.length; i++) { const [p, q] = [corners[i - 1], corners[i]], u = q[0] - p[0], v = q[1] - p[1], w = q[2] - p[2], t = MathUtils.clamp(((at.x - p[0]) * u + (at.y - p[1]) * v + (at.z - p[2]) * w) / (u * u + v * v + w * w || 1), 0, 1); least = Math.min(least, Math.hypot(at.x - p[0] - u * t, at.y - p[1] - v * t, at.z - p[2] - w * t)) }
  return least
}
/** And which way it was going when it was that near. Up, if it never went anywhere. */
export function wayPast(corners: readonly (readonly number[])[], at: Vector3): Vector3 {
  let least = Infinity; const way = new Vector3(0, 1, 0)
  for (let i = 1; i < corners.length; i++) { const pair = [corners[i - 1], corners[i]], far = passedBy(pair, at); if (far < least) { least = far; way.set(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1], pair[1][2] - pair[0][2]) } }
  return way.lengthSq() ? way.normalize() : way.set(0, 1, 0)
}
/** One of them on its way. It goes through whoever it meets, once each, and carries on. */
export class Slug {
  readonly at = new Vector3()
  /** Metres gone, and which leg that is on */
  gone = 0
  leg = 0
  done = false
  /** How long all of it is */
  readonly long: number
  private into = 0
  private struck = new Set<string>()
  constructor(readonly legs: readonly Leg[]) { this.long = legs.reduce((n, l) => n + l.long, 0); if (legs.length) this.at.copy(legs[0].from); else this.done = true }
  /** What is left of it, 1 to begin with */
  get power() { return SLUG.keeps ** this.leg }
  /**
   * Goes as far as it would in that long. `body` finds the first thing that bleeds between here and there, `hurt` is told about it,
   * and `wall` about each wall as it gets there.
   */
  step(dt: number, { body, hurt, wall, went }: { body?: (from: Vector3, way: Vector3, most: number, but: ReadonlySet<string>) => { id: string; at: number } | null; hurt?: (id: string, at: Vector3, way: Vector3, power: number) => void; wall?: (at: Vector3, way: Vector3, out: Vector3, power: number, n: number) => void; went?: (from: Vector3, way: Vector3, far: number) => void } = {}) {
    let left = SLUG.fast * this.power * Math.min(dt, 0.1)
    while (left > 1e-6 && !this.done) {
      const leg = this.legs[this.leg], far = Math.min(left, leg.long - this.into), from = leg.from.clone().addScaledVector(leg.way, this.into)
      if (body) for (let tries = 0; tries < 12; tries++) { const hit = body(from, leg.way, far, this.struck); if (!hit) break; this.struck.add(hit.id); hurt?.(hit.id, from.clone().addScaledVector(leg.way, hit.at), leg.way, this.power) }
      went?.(from, leg.way, far); this.into += far; this.gone += far; left -= far; this.at.copy(leg.from).addScaledVector(leg.way, this.into)
      if (this.into < leg.long - 1e-6) continue
      if (leg.out) wall?.(leg.to, leg.way, leg.out, this.power, this.leg)
      if (this.leg + 1 >= this.legs.length) { this.done = true; break }
      // It is slower for the rest of this step as well
      this.leg++; this.into = 0; left *= SLUG.keeps
    }
  }
}
