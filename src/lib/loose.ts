import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { BOB_STANDS, Walker } from './bobWalk'
import type { Ground } from './ground'
import { Doll } from './doll'
import { colossal } from './colossal'
import { isLimb, rootOf } from './limbs'
import { brief, briefTurn, type Grip, type Play, type ThingKind, type ThingNews } from './playNews'
import { wornBy } from './grinding'
import { FEEL } from './tuning'
import { Tumble } from './tumble'

/**
 * Everything on the floor that can be picked up. Each game keeps its own copy and does its own sums; whoever let go of a thing
 * says how it left their hand, and then where it stopped, so nobody's cup ends up on a different table from anybody else's.
 */
interface Sort { /** How far the middle of it is off the floor once it has stopped */ rest: number; long?: Vector3; flat?: Vector3; ends?: Quaternion; /** How near a hand has to be to the middle of it */ grab: number; bounce: number; /** How much of its speed along the floor it keeps from one bounce to the next. With it, a thing rolls. */ roll?: number; /** How far in front of the hand it is held */ out: number; /** What it sounds like when it lands */ knock: 'china' | 'stone' | 'metal' | 'wood' | 'meat'; heavy: number }
const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), UPRIGHT = new Quaternion()
export const SORTS: Record<ThingKind, Sort> = {
  cup: { rest: 0.045, long: Y, grab: 0.2, bounce: 0.4, out: 0.06, knock: 'china', heavy: 0.3 }, bottle: { rest: 0.04, long: Y, grab: 0.22, bounce: 0.34, out: 0.06, knock: 'china', heavy: 0.4 }, can: { rest: 0.034, long: Y, grab: 0.2, bounce: 0.46, out: 0.05, knock: 'metal', heavy: 0.2 }, tin: { rest: 0.06, ends: UPRIGHT, grab: 0.22, bounce: 0.3, out: 0.07, knock: 'metal', heavy: 0.5 },
  brick: { rest: 0.04, ends: UPRIGHT, grab: 0.22, bounce: 0.14, out: 0.08, knock: 'stone', heavy: 1 }, spanner: { rest: 0.02, long: X, grab: 0.24, bounce: 0.3, out: 0.05, knock: 'metal', heavy: 0.8 }, plank: { rest: 0.025, long: X, grab: 0.42, bounce: 0.22, out: 0.06, knock: 'wood', heavy: 0.8 },
  crate: { rest: 0.35, ends: UPRIGHT, grab: 0.62, bounce: 0.16, out: 0.42, knock: 'wood', heavy: 2 }, barrel: { rest: 0.3, long: Y, grab: 0.66, bounce: 0.24, out: 0.4, knock: 'metal', heavy: 2.4 }, boomer: { rest: 0.3, long: Y, grab: 0.66, bounce: 0.24, out: 0.4, knock: 'metal', heavy: 2.4 }, shell: { rest: 0.09, long: Y, grab: 0.44, bounce: 0.18, out: 0.12, knock: 'metal', heavy: 1.6 },
  fries: { rest: 0.045, ends: UPRIGHT, grab: 0.2, bounce: 0.2, out: 0.06, knock: 'wood', heavy: 0.2 }, burger: { rest: 0.045, ends: UPRIGHT, grab: 0.2, bounce: 0.12, out: 0.07, knock: 'meat', heavy: 0.3 }, soda: { rest: 0.05, long: Y, grab: 0.2, bounce: 0.3, out: 0.06, knock: 'wood', heavy: 0.3 }, tray: { rest: 0.016, ends: UPRIGHT, grab: 0.28, bounce: 0.3, out: 0.12, knock: 'metal', heavy: 0.5 },
  /** Cardboard. His feet are a long way from the middle of him. */
  standee: { rest: 0.03, flat: Z, grab: 0.5, bounce: 0.1, out: 0.3, knock: 'wood', heavy: 0.7 },
  head: { rest: 0.25, grab: 0.44, bounce: 0.36, out: 0.27, knock: 'meat', heavy: 0.8 },
  /** A player's own, which is the only thing in here anybody would want to roll down a corridor */
  noggin: { rest: 0.24, grab: 0.42, bounce: 0.64, roll: 0.86, out: 0.27, knock: 'meat', heavy: 0.7 },
  /** All of them are held by the end that was joined on, whatever `out` says, with the hand of it out in front */
  arm: { rest: 0.07, long: Z, grab: 0.36, bounce: 0.2, out: 0.3, knock: 'meat', heavy: 0.8 }, saw: { rest: 0.09, long: Z, grab: 0.4, bounce: 0.2, out: 0.3, knock: 'metal', heavy: 1.2 }, claw: { rest: 0.09, long: Z, grab: 0.4, bounce: 0.22, out: 0.3, knock: 'metal', heavy: 1.2 },
  shotgun: { rest: 0.08, long: Z, grab: 0.4, bounce: 0.2, out: 0.3, knock: 'metal', heavy: 1.2 }, hook: { rest: 0.08, long: Z, grab: 0.4, bounce: 0.24, out: 0.3, knock: 'metal', heavy: 1.2 }, glove: { rest: 0.08, long: Z, grab: 0.4, bounce: 0.18, out: 0.3, knock: 'meat', heavy: 0.8 },
  longarm: { rest: 0.07, long: Z, grab: 0.55, bounce: 0.18, out: 0.5, knock: 'meat', heavy: 1.1 }, longleg: { rest: 0.08, long: Z, grab: 0.55, bounce: 0.18, out: 0.5, knock: 'meat', heavy: 1.3 },
  /** More sail than arm. It comes down like a kite that has given up. */
  wing: { rest: 0.06, long: Z, grab: 0.5, bounce: 0.1, out: 0.3, knock: 'wood', heavy: 0.6 },
  body: { rest: 0.2, grab: 0.34, bounce: 0, out: 0.24, knock: 'meat', heavy: 3 }, gordon: { rest: 0.2, grab: 0.34, bounce: 0, out: 0.24, knock: 'meat', heavy: 3 },
}
export const explodes = (kind: ThingKind) => kind === 'shell' || kind === 'boomer'
/** Metres a second it takes to set one off */
export const TOUCHY: Partial<Record<ThingKind, number>> = { shell: 2.6, boomer: 4.6 }
/** Metres: dead inside the first, blown over inside the second */
export const BLAST = { kills: 3.4, shoves: 8 } as const
export const hollow = (kind: ThingKind) => kind === 'body' || kind === 'gordon'

/** Metres of the wet end that are inside whatever fist has hold of it, and which way round the rest of it goes from there */
const FIST = 0.05, OUTWARDS = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)

export class Thing {
  readonly id: string; readonly kind: ThingKind; colour: string; outfit: ThingNews['outfit']; torn: number; burnt: boolean; live: boolean; walks: ThingNews['walks']; readonly who: string | undefined; readonly wee: boolean; readonly cut: string | undefined; raw: number
  readonly at = new Vector3(); readonly turn = new Quaternion()
  tumble: Tumble | null = null; doll: Doll | null = null
  /** What a Walking Bob thinks with, and stands on */
  walker: Walker | null = null
  held: { who: string; hand: Grip } | null = null
  /** This player let go of it last, so this game is the one that says where it stops */
  mine = false
  told = false
  /** Goes up when something has been done to how it looks */
  marks = 0
  /** Milliseconds: a Gordon that has been knocked down, and when */
  downAt = 0
  /** Where it was made, for one that walks about */
  readonly home = new Vector3()
  readonly born = performance.now()
  /** Not where it started, so somebody who has just arrived has to be told */
  moved = false
  /** How fast the hand that has it is going, and not how far behind that hand it is */
  readonly carried = new Vector3(); private readonly before = new Vector3(); private readonly to = new Vector3(); private readonly way = new Quaternion(); private fresh = true
  /** Seconds it has been in this hand */
  private since = 0
  /** It has only just come off somebody, and it is not all the way out of them yet */
  slow = false
  constructor(news: ThingNews) {
    this.id = news.id; this.kind = news.kind; this.colour = news.colour ?? '#7d8288'; this.outfit = news.outfit; this.torn = news.torn ?? 0; this.burnt = !!news.burnt; this.live = !!news.live; this.walks = news.walks; this.who = news.who; this.wee = !!news.wee; this.cut = news.cut; this.raw = news.raw ?? 0
    this.at.set(...news.at); this.turn.set(...news.turn); this.home.copy(this.at)
    if (this.kind === 'gordon' && this.walks === 'about') this.walker = new Walker(this.at, yawOf(this.turn))
    if (this.kind === 'body' || this.kind === 'gordon' && !this.walks) this.doll = new Doll(this.at, this.turn, new Vector3(...news.going), new Vector3(...news.spin)); else if (news.going.some(n => n) || news.live) this.fling(news)
  }
  get sort() { return SORTS[this.kind] }
  /** How many times as big as it was made it looks from here. Only in Colossal is that ever anything but one. */
  get size() { return colossal.K * (this.wee ? 0.1 : 1) }
  /** Where a hand gets hold of it: the middle, or the end of an arm that used to be in a shoulder */
  grip(out: Vector3) { return isLimb(this.kind) ? out.set(0, 0, (rootOf(this.kind, this.cut) + FIST) * this.size).applyQuaternion(this.turn).add(this.at) : out.copy(this.at) }
  /** On its feet, or where its feet would be */
  get up() { return this.kind === 'gordon' && !!this.walks && !this.doll }
  /** Back on its feet, wherever it ended up */
  getUp() { const doll = this.doll; if (!doll) return; doll.chest(this.at); this.doll = null; this.torn = 0; this.raw = 0; if (this.walker) { doll.facing(this.turn); this.walker = new Walker(this.at.setY(this.at.y - 0.2 + BOB_STANDS), yawOf(this.turn)); this.walker.rising = 1 } }
  get still() { return !this.held && (this.doll ? this.doll.still : !this.tumble || this.tumble.still) }
  fling({ at, turn, going, spin }: Pick<ThingNews, 'at' | 'turn' | 'going' | 'spin'>) {
    this.at.set(...at); this.turn.set(...turn); this.held = null; this.fresh = true; this.moved = true; this.told = false
    if (hollow(this.kind)) { if (this.up) this.downAt = performance.now(); if (this.doll) { this.doll.shove(new Vector3(...going).sub(this.doll.going(new Vector3()))) } else this.doll = new Doll(this.at, this.turn, new Vector3(...going), new Vector3(...spin)); return }
    const { rest, long, flat, ends, bounce, roll } = this.sort, rolls = this.kind === 'noggin'
    // It falls in metres of its own, so that it lands in the same place whoever is watching, however big they are
    this.tumble = new Tumble({ at: this.at.clone().divideScalar(this.size), turn: this.turn, speed: new Vector3(...going).divideScalar(this.size), spin: new Vector3(...spin), rest, bounce: rolls ? FEEL.limbs.headBounce : bounce, ...(roll && { roll: rolls ? FEEL.limbs.headRoll : roll }), ...(long && { long }), ...(flat && { flat }), ...(ends && { ends }) })
  }
  /** Stopped, and this is where */
  settle({ at, turn }: Pick<ThingNews, 'at' | 'turn'>) {
    this.held = null; this.moved = true
    // A body lies how it fell on every screen. It only has to be in the right place.
    if (this.doll) { const by = new Vector3(...at).sub(this.doll.chest(new Vector3())); if (by.length() > 0.6) this.doll.pose(new Vector3(...at), new Quaternion(...turn), new Vector3(), new Vector3()); return }
    this.at.set(...at); this.turn.set(...turn); this.tumble = null
  }
  /** Says how hard it has just hit something */
  step(dt: number, ground: Ground, hand: { at: Vector3; turn: Quaternion; /** Already where the thing is, and not where it is held from */ bare?: boolean } | null): number {
    if (this.held && hand) {
      // An arm is held by the end that was in a shoulder, and it points wherever the hand does
      const root = isLimb(this.kind) && !hand.bare ? rootOf(this.kind, this.cut) + FIST : null, turn = root === null ? hand.turn : this.way.copy(hand.turn).multiply(OUTWARDS)
      const to = this.to.set(0, 0, hand.bare ? 0 : (root === null ? -this.sort.out : -root) * this.size).applyQuaternion(turn).add(hand.at)
      if (this.fresh) { this.fresh = false; this.since = 0; this.carried.set(0, 0, 0) }
      else this.carried.lerp(this.before.subVectors(to, this.before).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 22), 1 - Math.exp(-dt / FEEL.hands.throwMemory))
      this.before.copy(to); this.since += dt; this.moved = true
      if (this.doll) { this.doll.step(dt, ground, to); this.at.copy(to); this.doll.facing(this.turn); return 0 }
      // Comes up into the hand rather than jumping there, and then stays put in it
      const firm = MathUtils.smoothstep(this.since, 0, FEEL.hands.settle)
      // Straight off somebody, it is dragged there, and it lets go of them last
      if (this.slow) { if (this.since > FEEL.limbs.drags) this.slow = false; const k = this.since / FEEL.limbs.drags, pace = 1.4 + 20 * k * k * k; this.at.lerp(to, 1 - Math.exp(-pace * dt)); this.turn.slerp(turn, 1 - Math.exp(-pace * dt)); return 0 }
      this.at.lerp(to, 1 - Math.exp(-(14 + 44 * firm) * dt)); this.turn.slerp(turn, 1 - Math.exp(-(10 + 26 * firm) * dt)); return 0
    }
    if (this.doll) { this.doll.step(dt, ground); this.doll.chest(this.at); this.doll.facing(this.turn); const hard = this.doll.thud; this.doll.thud = 0; return hard }
    if (!this.tumble || this.tumble.still) return 0
    const k = this.size, out = (at: Vector3) => k === 1 ? at : world.copy(at).multiplyScalar(k)
    const hit = this.tumble.step(dt, at => ground.floor(out(at)) / k, at => { const wall = ground.contact(out(at)); return !!wall && wall.y < 0.5 })
    this.at.copy(this.tumble.at).multiplyScalar(k); this.turn.copy(this.tumble.turn)
    return hit
  }
  news(): ThingNews { const going = this.doll?.going(new Vector3()) ?? this.tumble?.speed.clone().multiplyScalar(this.size) ?? new Vector3(); return { id: this.id, kind: this.kind, at: brief(this.at), turn: briefTurn(this.turn), going: brief(this.still ? going.set(0, 0, 0) : going.clone().clampLength(0, 40)), spin: [0, 0, 0], colour: this.colour, ...(this.outfit && { outfit: this.outfit }), ...(this.torn && { torn: this.torn }), ...(this.burnt && { burnt: true }), ...(this.walks && { walks: this.walks }), ...(this.who && { who: this.who }), ...(this.wee && { wee: true as const }), ...(this.cut && { cut: this.cut }), ...(this.raw && { raw: this.raw }) } }
}

export type Happened = { what: 'land'; thing: Thing; hard: number } | { what: 'boom'; thing: Thing } | { what: 'rest'; thing: Thing }
/** Bodies and spawned things there can be at once. The oldest ones that nobody has hold of go first. */
export const MOST = { body: 8, gordon: 14, other: 46 } as const
export class LooseBox {
  readonly things = new Map<string, Thing>()
  private readonly round: Thing[] = []
  /** Goes up whenever something is added or taken away */
  revision = 0
  private listeners = new Set<() => void>()
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private changed() { this.revision++; this.listeners.forEach(l => l()) }
  /** Something looks different */
  touch() { this.changed() }
  empty() { if (this.things.size) { this.things.clear(); this.changed() } }
  add(news: ThingNews): Thing {
    const old = this.things.get(news.id)
    if (old) { if (news.torn !== undefined) old.torn = news.torn; if (news.raw) old.raw = Math.max(old.raw, news.raw); if (news.burnt) old.burnt = true; if (news.going.some(n => n)) old.fling(news); else old.settle(news); old.marks++; this.changed(); return old }
    const thing = new Thing(news); this.things.set(news.id, thing)
    if (!isClutter(news.id)) this.thin(news.kind)
    this.changed(); return thing
  }
  private thin(kind: ThingKind) {
    const same = [...this.things.values()].filter(t => !isClutter(t.id) && (hollow(kind) ? t.kind === kind : !hollow(t.kind))), most = kind === 'body' ? MOST.body : kind === 'gordon' ? MOST.gordon : MOST.other
    // Never the head somebody has six seconds to find, nor either arm: two of each to a person, so nobody can fill the place with them
    const wanted = (t: Thing) => !!t.who && (t.kind === 'noggin' || t.kind === 'arm') && same.filter(o => o.who === t.who && o.kind === t.kind).slice(-2).includes(t)
    for (const t of same.slice(0, Math.max(0, same.length - most))) if (!t.held && !wanted(t)) this.things.delete(t.id)
  }
  /** Whoever is looking has changed size, so all of it is that much further off */
  grow(by: number) { for (const t of this.things.values()) t.at.multiplyScalar(by) }
  remove(id: string) { if (this.things.delete(id)) this.changed() }
  /** Everything anybody made, which is everything but the clutter that came with the place */
  clear() { let any = false; for (const [id, t] of this.things) if (!isClutter(id) && t.walks !== 'lane') { this.things.delete(id); any = true } if (any) this.changed() }
  hear(from: string, play: Play) {
    if (play.kind === 'add') play.things.forEach(t => this.add(t))
    else if (play.kind === 'grab') { const t = this.things.get(play.id); if (t) { if (t.up) { t.downAt = performance.now(); t.doll = new Doll(t.at, t.turn, new Vector3()) } t.held = { who: from, hand: play.hand }; t.mine = false; t.slow = (t.kind === 'arm' || t.kind === 'longarm' || t.kind === 'longleg') && performance.now() - t.born < 400 } }
    else if (play.kind === 'drop') { const t = this.things.get(play.id); if (t && (!t.held || t.held.who === from)) { t.mine = false; if (play.rest) t.settle(play); else t.fling(play) } }
    else if (play.kind === 'gone' || play.kind === 'boom') this.remove(play.id)
    else if (play.kind === 'maim') { const t = this.things.get(play.id); if (t) { t.torn |= play.torn; this.changed() } }
    else if (play.kind === 'grind') { const t = this.things.get(play.id); if (t && play.raw > t.raw) { const was = wornBy(t.raw); t.raw = play.raw; if (wornBy(t.raw) !== was) { t.marks++; this.changed() } } }
    else if (play.kind === 'clear') this.clear()
    else if (play.kind === 'walk') for (const [id, x, y, z, yaw, pace, mood] of play.bobs) { const t = this.things.get(id); if (t?.up) t.walker?.hear([x, y, z], yaw, pace, mood) }
  }
  /** Whatever a hand could pick up from here: the nearest one, by its middle, or by the wet end of an arm */
  nearest(at: Vector3, slack = 0): Thing | null {
    let best: Thing | null = null, close = 0
    for (const t of this.things.values()) { if (t.held) continue; const metres = t.grip(v).distanceTo(at) - (t.size === 1 ? t.sort.grab : Math.max(0.1, t.sort.grab * t.size)) - slack; if (metres < close) { close = metres; best = t } }
    return best
  }
  /** Whatever somebody on a flat screen is looking at and could reach */
  ahead(from: Vector3, aim: Vector3, reach: number): Thing | null {
    let best: Thing | null = null, least = 0.3
    for (const t of this.things.values()) { if (t.held) continue; const away = v.copy(t.at).sub(from), along = away.dot(aim); if (along < 0 || away.length() > reach) continue; const miss = away.addScaledVector(aim, -along).length() - t.sort.grab * t.size * 0.55; if (miss < least) { least = miss; best = t } }
    return best
  }
  step(dt: number, ground: Ground, handOf: (who: string, hand: Grip) => { at: Vector3; turn: Quaternion; bare?: boolean } | null, tell: (h: Happened) => void) {
    // Things are added and taken away while this goes round, so it goes round a list of its own, and always the same one
    const all = this.round; all.length = 0; for (const t of this.things.values()) all.push(t)
    for (const t of all) {
      const hand = t.held && handOf(t.held.who, t.held.hand)
      // Whoever had it has gone, and it has not
      if (t.held && !hand) t.fling({ at: brief(t.at), turn: briefTurn(t.turn), going: [0, 0, 0], spin: [0, 0, 0] })
      const was = t.still, hard = t.step(dt, ground, hand)
      if (hard > 0.7) { tell({ what: 'land', thing: t, hard }); const fuse = TOUCHY[t.kind]; if (fuse && hard > fuse && t.mine) tell({ what: 'boom', thing: t }) }
      if (!was && t.still && t.mine && !t.told) { t.told = true; tell({ what: 'rest', thing: t }) }
    }
  }
}
const v = new Vector3(), world = new Vector3(), yawOf = (turn: Quaternion) => new Euler().setFromQuaternion(turn, 'YXZ').y
/** What came with the building has the same name in every game, so nobody has to be told it is there */
export const isClutter = (id: string) => id.startsWith('c:')
export const loose = new LooseBox()
let made = 0
export const newId = (me: string) => `${me}.${++made}.${Date.now().toString(36)}`

/** What a hand going this fast does to whatever it lets go of. Setting a cup down stays gentle; a real swing carries. */
export function throwOf(hand: Vector3): Vector3 {
  const { throwBoost, tossSpeed, throwSpeed } = FEEL.hands
  return hand.clone().multiplyScalar(MathUtils.lerp(1, throwBoost, MathUtils.smoothstep(hand.length(), tossSpeed, throwSpeed)))
}
/** How far a blast sends something, and which way. Nothing at all past the edge of it. */
export function thrown(at: Vector3, from: Vector3, heavy = 1): Vector3 {
  const away = new Vector3().copy(at).sub(from), metres = away.length(), k = Math.max(0, 1 - metres / BLAST.shoves)
  return away.setY(0).normalize().multiplyScalar(13 * k / Math.sqrt(heavy)).setY(k > 0 ? (3 + 6 * k) / Math.sqrt(heavy) : 0)
}
/**
 * Where a Gordon in the lane has got to, by the clock on the wall, so every game agrees without being told. It goes up and down
 * for as long as anybody wants to throw things at it. One that walks about does its own thinking: see bobWalk.ts.
 */
export function strolls(home: Vector3, seed: number, now: number, out: Vector3): number {
  const t = now / 1000 + seed * 7.3
  const half = 5.5, s = (t * 0.32 + seed) % 2, k = s < 1 ? s : 2 - s; out.set(home.x + (k * 2 - 1) * half, home.y, home.z); return s < 1 ? Math.PI / 2 : -Math.PI / 2
}
export const seedOf = (id: string) => { let n = 7; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 9973; return n / 997 }
