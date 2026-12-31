import { MathUtils, Vector3 } from 'three'

/**
 * THE ENFORCER'S HOOKS. Pull a trigger and both of them leave, each the way its own hand is pointing, on as much chain as it
 * takes to get across a car park. Whatever they go into, they stay in for as long as a trigger is down. A wall, or the edge of a
 * roof, and he is winched over to it. A head, and one good yank brings it back without the rest.
 */
/** Metres of chain there are, and how fast it goes out, comes back, and brings him along */
export const TOW_REACH = 70
const FLIES = 58, RETURNS = 64, WINCH = 21
/** How far short of a wall he stops, before he is made bigger or smaller */
const SHORT = 1.7
/** How near anybody has to be to a hook on its way past, and how far to either side of straight ahead it will lean to manage it */
export const TOW_WIDE = 0.62
const LEAN = 0.55, LEAN_FAR = 0.03
/** Milliseconds a hook stays where it was once it has been yanked, since everybody else hears about these things a bit late */
const LINGER = 380
/** What counts as a yank: this far back, this quickly, or else so far back that there is no other explanation */
const YANK = 0.15, YANK_SPEED = 1.4, HAULED_BACK = 0.55
export type TowState = 'home' | 'flying' | /** Has hold of the building */ 'latched' | /** Has hold of a head */ 'bitten' | /** Has just had it off */ 'ripped' | 'back'
export type TowNews = 'missed' | 'bit-wall' | 'caught' | 'home' | null

export class TowHook {
  state: TowState = 'home'
  readonly at = new Vector3()
  readonly aim = new Vector3(0, 0, -1)
  prey: string | null = null
  private left = 0; private since = 0
  /** Where the hand was, next to his own head, when it went in, and which way they were from him */
  private readonly hand = new Vector3(); private readonly away = new Vector3()
  get out() { return this.state !== 'home' }
  get holding() { return this.state === 'latched' || this.state === 'bitten' }
  shoot(from: Vector3, aim: Vector3) {
    if (this.out || !(aim.lengthSq() > 1e-6)) return false
    this.state = 'flying'; this.at.copy(from); this.aim.copy(aim).normalize(); this.left = TOW_REACH; this.prey = null; this.since = 0
    return true
  }
  /** Comes out of whatever it was in */
  drop() { if (this.out && this.state !== 'ripped') { this.state = 'back'; this.prey = null } }
  /** `solid` is whether somewhere is inside something, and `catches` who it would go into there. Both are asked about every bit of the way. */
  step(dt: number, hand: Vector3, solid: (at: Vector3) => boolean, catches: (at: Vector3) => string | null): TowNews {
    this.since += dt * 1000
    if (this.state === 'home') { this.at.copy(hand); return null }
    if (this.state === 'flying') {
      const steps = Math.max(1, Math.ceil(FLIES * dt / 0.2)), bit = FLIES * dt / steps
      for (let i = 0; i < steps; i++) {
        was.copy(this.at); this.at.addScaledVector(this.aim, bit); this.left -= bit
        const who = catches(this.at)
        if (who) { this.prey = who; this.state = 'bitten'; this.since = 0; return 'caught' }
        if (solid(this.at)) { this.at.copy(was); this.state = 'latched'; this.since = 0; return 'bit-wall' }
        if (this.left <= 0) { this.state = 'back'; return 'missed' }
      }
      return null
    }
    if (this.state === 'latched' || this.state === 'bitten') return null
    if (this.state === 'ripped') { if (this.since > LINGER) this.state = 'back'; return null }
    was.copy(hand).sub(this.at)
    const far = was.length(), take = RETURNS * dt
    if (far <= Math.max(take, 0.15)) { this.state = 'home'; this.at.copy(hand); return 'home' }
    this.at.addScaledVector(was.divideScalar(far), take); this.aim.lerp(was.negate(), Math.min(1, dt * 9)).normalize()
    return null
  }
  /** Once it is in somebody: remembers where his hand was. `hand` and everything after goes by where his own head is, so falling does not count as pulling. */
  sink(hand: Vector3, head: Vector3) { this.hand.copy(hand).sub(head); this.away.copy(this.at).sub(head).setY(0); if (this.away.lengthSq() < 0.01) this.away.set(0, 0, -1); this.away.normalize() }
  /** How far back he has pulled it, in the arms of somebody of ordinary size */
  pulled(hand: Vector3, head: Vector3, size: number) { return was.copy(this.hand).sub(hand).add(head).dot(this.away) / Math.max(1, size / 2) }
  /** Whether that was a yank. `speed` is how fast his hand is going. */
  yanked(hand: Vector3, head: Vector3, size: number, speed: number) { if (this.state !== 'bitten' || this.since < 170) return false; const back = this.pulled(hand, head, size); return back > YANK && speed > YANK_SPEED * size || back > HAULED_BACK }
  /** Milliseconds it has been in whoever it is in */
  get time() { return this.since }
  rip() { if (this.state !== 'bitten') return null; const id = this.prey; this.state = 'ripped'; this.since = 0; this.prey = null; return id }
  reset() { this.state = 'home'; this.prey = null; this.left = this.since = 0 }
}
const was = new Vector3(), sum = new Vector3()

/** Which way both hooks between them are taking him, if either has the building. One takes him to it. Two hang him in the middle. */
export function winched(hooks: readonly TowHook[], body: Vector3, size: number, out: Vector3) {
  let any = 0; sum.set(0, 0, 0)
  for (const h of hooks) if (h.state === 'latched') { sum.add(h.at); any++ }
  // With a hook in somebody he stands his ground
  if (!any || hooks.some(h => h.state === 'bitten')) { out.set(0, 0, 0); return false }
  sum.divideScalar(any); out.copy(sum).sub(body)
  const far = out.length() || 1, short = any > 1 && hooks[0].at.distanceTo(hooks[1].at) > SHORT * size ? 0.3 : SHORT * size * 0.6, left = far - short
  // Quick to start and gentle to stop, and then he just hangs there, which takes a little doing
  out.multiplyScalar(MathUtils.clamp(left * 5, 0, WINCH * Math.min(1, 0.4 + far / 8)) / far)
  if (out.lengthSq() < 0.04) out.set(0, 0.11, 0)
  return true
}
/** Leans a shot towards the nearest head to it, if one is near enough that he was obviously going for it. Gives back who, if anybody. */
export function towards(from: Vector3, aim: Vector3, heads: readonly { id: string; at: Vector3 }[], most = TOW_REACH): string | null {
  let best: { id: string; at: Vector3 } | null = null, close = 1
  aim.normalize()
  for (const h of heads) { was.copy(h.at).sub(from); const along = was.dot(aim); if (along <= 0.3 || along > most) continue; const off = was.addScaledVector(aim, -along).length() / (LEAN + along * LEAN_FAR); if (off < close) { close = off; best = h } }
  if (best) aim.copy(best.at).sub(from).normalize()
  return best && best.id
}
