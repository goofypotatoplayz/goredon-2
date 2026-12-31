import { Vector3 } from 'three'
import { guestOf, Host, isGhost, isMoving, laid, lastTwo, living, mayDrink, mayRing, maySwap, pointedAt, seatRing, seatSpot, TABLE, type CupNews, type Phase, type Supper } from './lastCall'

/** How often whoever is running it says how it is going, in seconds, when nothing has happened. Anything that has is said at once. */
const EVERY = 0.2
/** Seconds from a cup being lifted to it being empty, for anybody without a hand of their own to lift it with */
export const LIFT = 0.75
export interface SupperHud { phase: Phase; round: number; seconds: number; living: number; me: 'eating' | 'drinker' | 'done' | 'ghost' | 'dying' | 'waiting'; holding: boolean; alone: boolean; winner?: string; at?: string; won: boolean; /** Worth hitting, and worth spending */ bell: boolean; token: boolean; swapping: boolean; lastTwo: boolean; /** By whom */ rung?: string }
const EMPTY: SupperHud = { phase: 'waiting', round: 0, seconds: 0, living: 0, me: 'waiting', holding: false, alone: false, won: false, bell: false, token: false, swapping: false, lastTwo: false }

/** The table, as this player has it: the one being run here, or the last anybody said about the one being run somewhere else. */
class Table {
  private host = new Host()
  private seen = laid()
  private keeping = false
  private told = 0
  private said = ''
  private listeners = new Set<() => void>()
  private hud = EMPTY
  me = ''
  /** The cup in this player's hand, and how long since they started on it. `hand` is a controller, or 2 for a keyboard. */
  mine: { cup: number; hand: 0 | 1 | 2; lifted: number } | null = null
  /** When anybody else picked theirs up to drink it: only looks, and only for people without a tracked hand */
  readonly lifts = new Map<string, number>()
  /** Where a spectator has got to: round the table, out from it, and up */
  readonly ghost = { round: 0, out: 1, up: 1.75, fresh: false }
  /** Bumped to have this player put back in their chair, facing the right way */
  recentre = 0

  get supper(): Supper { return this.keeping ? this.host.supper : this.seen }
  get running() { return this.keeping }
  silent = (id: string) => isGhost(this.supper, id)
  get dead() { return !!guestOf(this.supper, this.me)?.fate }
  get haunting() { return isGhost(this.supper, this.me) }

  arrive(me: string) { this.me = me; this.mine = null; this.lifts.clear(); this.ghost.fresh = true; this.recentre++ }
  leave() { this.body = 0; this.keeping = false; this.host = new Host(); this.seen = laid(); this.mine = null; this.lifts.clear(); this.publish() }
  /** What whoever is running it says */
  hear(s: Supper) { if (!this.keeping) this.seen = s }

  /** Once a frame, for as long as they are in the room */
  step(dt: number, now: number, keeper: boolean, present: readonly string[], share: (s: Supper) => void) {
    if (keeper && !this.keeping) this.host.adopt(this.seen)
    else if (!keeper && this.keeping) this.seen = structuredClone(this.host.supper)
    this.keeping = keeper
    if (keeper) {
      this.host.step(dt, present)
      const s = this.host.supper, said = JSON.stringify([s.n, s.round, s.phase, s.at, s.chairs, s.guests.map(g => [g.id, g.seat, g.fate]), s.drinkers, s.drunk, s.cups, s.rung, s.spent, s.swap && [s.swap.a, s.swap.b]])
      if (said !== this.said || now - this.told > EVERY) { this.said = said; this.told = now; share(s) }
    } else {
      if (this.seen.swap) this.seen.swap.left = Math.max(0, this.seen.swap.left - dt); else this.seen.left = Math.max(0, this.seen.left - dt)
      for (const g of this.seen.guests) if (g.fate) g.ago = (g.ago ?? 0) + dt
    }
    // Out of time, or beaten to it
    if (this.mine) { const c = this.supper.cups[this.mine.cup]; if (!c || c.empty || isMoving(this.supper, this.mine.cup) || c.by && c.by !== this.me || !mayDrink(this.supper, this.me)) this.mine = null }
    this.publish()
  }

  /** Somebody, here or anywhere, has done something with a cup. Everybody believes it straight away; whoever is running it has the last word. */
  news(who: string, { what, cup, hand }: CupNews, now: number) {
    if (what === 'lift') { if (mayDrink(this.supper, who)) this.lifts.set(who, now); return }
    // Only whoever is running it can say whether either of these did anything
    if (what === 'bell' || what === 'swap') { if (this.keeping) { if (what === 'bell') this.host.ring(who); else this.host.swap(who) } return }
    if (this.keeping) { if (what === 'take') this.host.take(who, cup, hand); else if (what === 'back') this.host.putBack(who, cup); else this.host.drink(who, cup) }
    else { const c = this.seen.cups[cup]; if (!c) return; if (what === 'take' && !c.empty && !isMoving(this.seen, cup) && !c.by && mayDrink(this.seen, who)) { for (const o of this.seen.cups) if (o.by === who) delete o.by; c.by = who; c.hand = hand } else if (what === 'back' && c.by === who) delete c.by }
    if (what !== 'take') this.lifts.delete(who)
  }

  /** Changes whenever they have to be put somewhere else */
  get place() { const s = this.supper, g = guestOf(s, this.me); return `${this.recentre}:${this.body}:${this.body ? '' : g?.seat}:${this.body ? '' : s.chairs}` }
  /** Where this player's feet are, and which way they face: in their chair, or drifting about behind everybody else's */
  stand(at: Vector3): number {
    const s = this.supper, g = guestOf(s, this.me)
    if (g && !this.away()) { const { x, z, yaw } = seatSpot(g.seat, s.chairs); at.set(x, TABLE.seat, z); return yaw }
    const { round, out, up } = this.ghost, r = seatRing(s.chairs) + out
    at.set(Math.sin(round) * r, up - TABLE.eyes, Math.cos(round) * r); return round
  }
  /** Out of their body. That is not the moment they are dead: whoever has been poisoned is there for all of it. */
  private body = 0
  away() { return this.body > 0 }
  /** How long each sort of end is watched from the inside */
  leaveBody(after: { poison: number; neck: number }) {
    const s = this.supper, g = guestOf(s, this.me), out = !g ? isGhost(s, this.me) : !!g.fate && (g.ago ?? 0) > (g.fate === 'poison' ? after.poison : after.neck), was = this.body
    this.body = out ? 1 : 0
    if (out && !was) { const near = g ? seatSpot(g.seat, s.chairs).yaw : 0.5; Object.assign(this.ghost, { round: near + 0.55, out: 0.95, up: 1.8 }) }
    return this.body !== was
  }

  private publish() {
    const s = this.supper, g = guestOf(s, this.me), haunting = isGhost(s, this.me)
    const next: SupperHud = { phase: s.phase, round: s.round, seconds: Math.max(0, Math.ceil(s.left)), living: living(s).length, alone: !!s.alone, holding: !!this.mine, won: !!s.winner && s.winner === this.me, bell: mayRing(s, this.me), token: maySwap(s, this.me), swapping: !!s.swap, lastTwo: lastTwo(s), ...(s.rung && { rung: s.rung }), me: haunting ? g && !this.away() ? 'dying' : 'ghost' : !g || s.phase === 'waiting' ? 'waiting' : s.drinkers.includes(this.me) ? s.drunk.includes(this.me) ? 'done' : 'drinker' : 'eating', ...(s.winner && { winner: s.winner }), ...(s.phase === 'pointing' ? { at: pointedAt(s) } : s.phase === 'snapping' && { at: s.doomed[s.at] }) }
    if (JSON.stringify(next) === JSON.stringify(this.hud)) return
    this.hud = next; this.listeners.forEach(tell => tell())
  }
  readonly get = () => this.hud
  readonly subscribe = (tell: () => void) => { this.listeners.add(tell); return () => { this.listeners.delete(tell) } }
}
export const table = new Table()
