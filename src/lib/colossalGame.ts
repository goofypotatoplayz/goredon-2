import { Quaternion, Vector3 } from 'three'
import { isTorn, type HuntState } from './btm'
import { BATCH, colossal, colossalHud, FLATTENED, launch, MOST_BRICKS, MOST_HELD, MOST_HITS, Squeeze, toNews, type BrickNews, type Exit, type Held, type MiniPlay, type RipLimb } from './colossal'
import { Bodies } from './colossalBodies'
import { drives, BOARD, eachCell, flattens, halves, seatAt, seatTurn, TINTS, works, type Brick, type BrickKind, type Seat, type Triple } from './colossalBricks'
import { chest, climb, FACING, gut, inAcid, INSIDE, slide, SLIDE, Slosh, SORE, STAY, stomach, TEETH, TIDE } from './colossalGut'
import { jaws, SAYS } from './colossalJaw'
import { LAND, landing, Limp } from './colossalLimp'
import type { Moving } from './colossalMoving'
import { aboard, awayFrom, intoCabin, plunge, PLUNGE } from './colossalPlane'
import { drive, HOMES, hurl, onRide, onTipped, parked, RIDE, SEATS, type Ride, type Stick } from './colossalRides'
import { MACHINE, ROOM, WORKSHOP } from './colossalRoom'
import { GARAGE } from './extraRoom'
import { STATIONS } from './radio'
import { bits, blocked, intoMoving, outOf, run, running, slices, SPRING } from './colossalWorks'

/**
 * WHAT GOES ON IN COLOSSAL. Who has hold of what, whose game is doing which sums, and who has just been stood on.
 *
 * Each loose brick belongs to whoever last touched it: their game drops it, and says where it went. Each vehicle belongs to whoever is
 * driving it. Whether somebody small has had it is up to their own game and nobody else's. All places are in room metres.
 */
export interface Someone { id: string; map: string; tiny?: boolean; color: string; head: { position: readonly number[]; rotation: readonly number[] }; leftHand: { position: readonly number[]; visible?: boolean }; rightHand: { position: readonly number[]; visible?: boolean }; hunt?: Pick<HuntState, 'torn'>; cart?: { id: string; seat: number }; /** Whoever they are inside of, and whether that is their chest */ gut?: string; chest?: boolean; /** What is in their hands */ arms?: readonly (string | null)[] }
/** Everything that can be seen or heard of it. Nobody has to be watching. */
export interface Show { click(at: Vector3): void; clack(at: Vector3, many: number): void; land(at: Vector3, hard: number): void; burst(at: Vector3, colour: string, own: boolean): void; piece(limb: RipLimb, at: Vector3, aim: Vector3, colour: string, /** Whose it was */ who: string): void; boom(at: Vector3, /** How many times as big as a car */ big?: number): void; /** A motor: going, stopping at the end, or stopping because of something */ motor(at: Vector3, what: 'lever' | 'end' | 'stuck' | 'spring'): void; /** One stud letting go */ creak(at: Vector3, how: number): void; /** Down it goes, for whoever it was and for everybody watching */ gulp(at: Vector3, who: string, own: boolean): void; /** Somebody is hitting the inside of a stomach */ sore(which: number, inside: string): void; out(how: Exit, at: Vector3, colour: string, own: boolean): void; /** Somebody is turning blue, from the inside of them */ dissolve(own: boolean): void; /** All of a giant, all at once */ felled(at: Vector3, colour: string, own: boolean): void; say(what: End | Exit): void; /** Something big has taken one, or has had enough of them */ plane?(at: Vector3, how: 'hit' | 'ruin'): void; /** Something that was not a person has gone down */ gobble?(at: Vector3, own: boolean): void; /** This player has landed, badly */ landed?(how: 'hurt' | 'broken' | 'torn' | 'knocked', fast: number): void }
/** Every way there is of having had it */
export type End = 'flat' | 'crushed' | 'headless' | 'boom' | 'run over' | 'shot' | 'digested' | 'felled' | 'crashed' | 'splat' | 'swept' | 'window'
/** Anything else that is going on in here, with its own idea of how: weapons, robots, and what lives in people (lib/colossalFight.ts and friends) */
export interface Also { reset(): void; /** Anything of theirs that can be stood on */ solid?(moving: Moving): void; /** A giant's hand going that fast. True if that was something of theirs. */ swat?(at: Vector3, fast: number, now: number): boolean; hear?(from: string, play: MiniPlay, now: number): void; step?(dt: number, now: number, me: { head: Vector3; feet: Vector3 }): void }
const quiet: Show = { dissolve() {}, felled() {}, motor() {}, creak() {}, gulp() {}, sore() {}, out() {}, click() {}, clack() {}, land() {}, burst() {}, piece() {}, boom() {}, say() {} }
/** How far a head is above the hand that has it, and how often anything on the move gets mentioned */
export const HOLD = 0.075, EVERY = 0.08, RIDE_EVERY = 0.066
/** Seconds a loose brick gets with nobody taking any notice of it, and how many of those it spends going */
export const LITTER = { lasts: 30, goes: 1.2 } as const
/** Room metres from something going up: near enough to go with it, and near enough to be thrown about by it. A big one is that many times as much. */
export const BLAST = { kills: 0.16, throws: 0.75, big: 2.1 } as const
const v = new Vector3(), w = new Vector3(), q = new Quaternion(), NOBODY: ReadonlySet<string> = new Set()
const lerpYaw = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k
export const rideOf = (who: Pick<Someone, 'cart'>): { which: number; seat: 0 | 1 } | null => { const m = who.cart && /^mini-(\d{1,2})$/.exec(who.cart.id); return m && Number(m[1]) < HOMES.length && who.cart!.seat < 2 ? { which: Number(m[1]), seat: who.cart!.seat as 0 | 1 } : null }
/** What anybody in the Roomba says they are in, instead of somebody's name */
export const VACUUM = 'roomba'
export const game = {
  me: '', players: new Map<string, Someone>() as ReadonlyMap<string, Someone>, send: (_play: MiniPlay, _to?: string) => {}, show: quiet, made: 0,
  /** Every bit of ground covered this frame by anything going fast enough to matter. A slow machine can move a brick further in one go than somebody is tall. */
  swept: [] as { b: Brick; from: Vector3; to: Vector3 }[],
  /** The fastest each of ours has been since it was last mentioned. Going by when the news turns up would let a brick off for having a slow connection. */
  peak: new Map<string, number>(),
  /** Who has whom, as far as anybody has said */
  grips: new Map<string, { by: string; hand: 0 | 1; squeeze: number }>(),
  squeeze: new Squeeze(), wheel: HOMES.map(() => null) as (string | null)[], also: [] as Also[], asked: false, talked: 0, rode: 0, told: 0, pried: 0, woke: 0,
  /** Everybody big, as something solid; and how everything in whoever has eaten this player is leaning */
  bodies: new Bodies(), slosh: new Slosh(),
  /** When whoever is in there first went down. The tide in somebody counts from that. */
  fed: 0,
  /** What everybody big has in them that was never a person, as far as they have said */
  holds: new Map<string, Held[]>(), held: 0,
  /** Whether something going that way has just left by the window. Filled in by whoever looks after windows. */
  outside: (_at: Vector3, _going: Vector3, _dt: number): boolean => false,
  /** How hard this player is climbing back up somebody's throat, and how hard they are pulling on the teeth */
  climbs: 0, pulls: 0,
  start(me: string, players: ReadonlyMap<string, Someone>, send: (play: MiniPlay, to?: string) => void, show: Show) { colossal.arrive(); Object.assign(game, { me, players, send, show, asked: false, wheel: HOMES.map(() => null), squeeze: new Squeeze(), fed: 0, climbs: 0, pulls: 0 }); for (const one of game.also) one.reset(); jaws.reset(); game.holds.clear(); game.bodies.clear(); game.slosh.forget(); game.grips.clear(); game.peak.clear(); game.swept.length = 0; return () => { Object.assign(game, { send: () => {}, show: quiet }); game.grips.clear(); for (const one of game.also) one.reset(); colossal.arrive() } },
  here: () => [...game.players.values()].filter(p => p.map === 'colossal' && p.id !== game.me),
  eldest: (but?: string) => [game.me, ...game.here().map(p => p.id)].filter(id => id !== but).sort()[0] ?? game.me,
  scale: (p: Pick<Someone, 'tiny'>) => p.tiny ? 0.1 : 1,
  headOf(p: Someone, out: Vector3) { return out.set(p.head.position[0], p.head.position[1], p.head.position[2]).multiplyScalar(game.scale(p)) },
  /** Where one of somebody's hands is. People with a mouse have theirs out in front of them. */
  handOf(p: Someone, hand: 0 | 1, out: Vector3) { const from = hand ? p.rightHand : p.leftHand; if (from.visible) return out.set(from.position[0], from.position[1], from.position[2]).multiplyScalar(game.scale(p)); return resting(game.headOf(p, w), q.set(p.head.rotation[0], p.head.rotation[1], p.head.rotation[2], p.head.rotation[3]), hand, out) },

  // ---- Bricks
  tell(list: readonly Brick[], to?: string) { for (let i = 0; i < list.length; i += BATCH) game.send({ kind: 'bricks', list: list.slice(i, i + BATCH).map(toNews) }, to) },
  /** One out of the machine. When there are too many, whichever has been lying about the longest makes room. */
  make(kind: BrickKind, tint: number, now: number, luck = Math.random): Brick {
    const { all } = colossal.bricks; if (all.size >= MOST_BRICKS) { const old = [...all.values()].filter(b => !b.set && b.hand === null).sort((a, b) => a.born - b.born)[0] ?? [...all.values()][0]; all.has(old.id) && game.gone([old.id]) }
    const out = drives(kind), [x, y, z] = out ? GARAGE.tray : works(kind) ? WORKSHOP.tray : MACHINE.tray, on = 0.9 + luck() * 0.35, aside = (luck() - 0.5) * 0.5, off = (luck() - 0.5) * 0.3, brick = colossal.bricks.add({ id: `${game.me}:${++game.made}:${Math.floor(now).toString(36)}`, kind, tint: tint % TINTS.length, by: game.me, born: now, at: out ? new Vector3(x + off, y + halves(kind)[1], z + 0.02) : new Vector3(x + 0.02, y + halves(kind)[1], z + off), going: out ? new Vector3(aside, 0.5, on) : new Vector3(on, 0.5, aside), spin: new Vector3((luck() - 0.5) * 3, (luck() - 0.5) * 4, (luck() - 0.5) * 3) })
    // Turned end on, or a long one never gets out of the hole
    brick.turn.setFromAxisAngle(v.set(0, 1, 0), Math.PI / 2); game.tell([brick]); return brick
  },
  gone(ids: string[]) { for (const id of ids) colossal.bricks.remove(id); game.send({ kind: 'brick-gone', ids }) },
  take(b: Brick, hand: 0 | 1) { b.hand = hand; b.by = game.me; b.rest = false; b.still = 0; b.told = null; game.tell([b]); game.wake(b.at, 0.3) },
  /** Let go of. On, if there is somewhere for it to go on, and otherwise wherever it was thrown. */
  put(b: Brick, seat: Seat | null, going?: Vector3, spin?: Vector3): boolean {
    b.hand = null; b.by = game.me; if (seat && colossal.bricks.held(b.kind, seat) && colossal.bricks.push(b, seat)) { game.tell([b]); game.show.click(b.at); return true }
    b.rest = false; b.still = 0; b.going.copy(going ?? v.set(0, 0, 0)).clampLength(0, 9); b.spin.copy(spin ?? v.set(0, 0, 0)).clampLength(0, 20); game.tell([b]); return false
  },
  /** Somebody big has hold of one that is on, and is pulling. How far it has come, out of how far it takes, and `by` is which way. */
  pry(b: Brick, by: Vector3, now: number): number {
    if (!b.set) return 0; const needs = colossal.bricks.tug(b), far = by.length(), share = Math.min(1, far / needs), had = b.lean ? b.lean.by.length() / 0.3 / needs : 0, studs = Math.max(1, colossal.bricks.clutch(b)), k = Math.floor(share * Math.min(6, studs)), was = Math.floor(Math.min(1, had) * Math.min(6, studs))
    b.lean = { by: v.copy(by).multiplyScalar(0.3).clampLength(0, 0.05).clone(), when: now }; if (k > was) game.show.creak(b.at, share)
    if (now - game.pried > 90) { game.pried = now; const f = (n: number) => Math.round(n * 1e4) / 1e4; game.send({ kind: 'brick-pry', id: b.id, by: [f(b.lean.by.x), f(b.lean.by.y), f(b.lean.by.z)] }) } return share
  },
  /** And off it comes, into the hand that was pulling, and down comes anything that only had that to stand on. How many that was. */
  pluck(b: Brick, hand: 0 | 1, going: Vector3): number {
    const from = b.at.clone(), over = colossal.bricks.pluck(b); game.take(b, hand); game.show.click(from); if (!over.length) return 0
    const push = v.copy(going).clampLength(0, 1.6).multiplyScalar(0.4).clone(); colossal.bricks.scatter(over, from, push, game.me); game.show.clack(from, over.length); game.wake(from, 0.7); const round = (n: number) => Math.round(n * 1e4) / 1e4
    game.send({ kind: 'brick-break', ids: over, at: from.toArray().map(round) as Triple, push: push.toArray().map(round) as Triple }); return over.length
  },
  /** The lever on anything with a motor in it */
  crank(b: Brick) { if (!b.gear || !b.set) return; b.gear.to = b.kind === 'springboard' ? 1 : b.gear.to ? 0 : 1; b.gear.by = game.me; b.gear.stuck = 0; game.show.motor(b.at, 'lever'); game.wake(b.at, 0.6); game.send({ kind: 'brick-gear', id: b.id, to: b.gear.to, k: Math.round(b.gear.k * 1e4) / 1e4 }) },
  /** Anything lying about near there had better have another think about what it is lying on */
  wake(at: Vector3, reach: number) { for (const b of colossal.bricks.all.values()) if (!b.set && b.rest && b.at.distanceTo(at) < reach) { b.rest = false; b.still = 0; b.by = game.me } },
  /** A giant's hand, both triggers down, going through whatever is there. How many that knocked off. */
  smash(at: Vector3, going: Vector3, reach = 0.07): number {
    const ids = colossal.bricks.broken(at, reach); if (!ids.length) return 0; const push = v.copy(going).clampLength(0, 7).clone(), round = (n: number) => Math.round(n * 1e4) / 1e4
    colossal.bricks.scatter(ids, at, push, game.me); game.wake(at, 0.7); game.show.clack(at, ids.length)
    game.send({ kind: 'brick-break', ids, at: at.toArray().map(round) as Triple, push: push.toArray().map(round) as Triple }); return ids.length
  },
  learn(news: BrickNews, from: string, now: number) {
    const { bricks } = colossal; let b = bricks.all.get(news.id); const at = new Vector3(...news.at), turn = new Quaternion(...news.turn).normalize()
    if (!b) { if (bricks.all.size >= MOST_BRICKS + 40) return; b = bricks.add({ id: news.id, kind: news.kind, tint: news.tint, at: at.clone(), turn: turn.clone(), born: now }) }
    b.idle = 0; if (news.gear && b.gear) [b.gear.to, b.gear.k] = news.gear
    if (news.set) {
      const same = b.set && b.set.every((n, i) => n === news.set![i]); if (same) return; bricks.pull(b); b.hand = null; b.by = from
      // Two people put two of them in the same place. The one with the lower name stays, and that is the end of it.
      const there = new Set<string>(), slip = (o: Brick) => { bricks.pull(o); o.rest = false; o.told = null; o.still = 0 }; eachCell(b.kind, news.set, key => { const id = bricks.taken.get(key); if (id) there.add(id) })
      if (there.size && [...there].every(id => b.id < id)) { for (const id of there) slip(bricks.all.get(id)!); for (const id of bricks.adrift(NOBODY)) slip(bricks.all.get(id)!) }
      if (!bricks.fits(b.kind, news.set)) { b.at.copy(at); b.turn.copy(turn); slip(b); return }
      if (bricks.push(b, news.set)) game.show.click(b.at)
      return
    }
    if (b.set) bricks.pull(b); b.hand = null; b.by = from; b.told = { at, turn, when: now }; b.going.set(...news.going); b.spin.set(...news.spin); b.still = 0
    b.rest = !!news.rest; if (b.rest) { b.at.copy(at); b.turn.copy(turn); b.told = null; b.fast = 0 }
  },

  // ---- People
  /** Whoever small is nearest a hand, if they are near enough, and nobody has them already */
  near(at: Vector3, reach: number): Someone | null { let best: Someone | null = null, close = reach; for (const p of game.here()) { if (!p.tiny || p.gut || game.grips.has(p.id)) continue; const d = game.headOf(p, v).setY(v.y - 0.035).distanceTo(at); if (d < close) { close = d; best = p } } return best },
  grab(who: string, hand: 0 | 1) { colossal.has = { who, hand }; game.squeeze.held = 0; game.grips.set(who, { by: game.me, hand, squeeze: 0 }); game.send({ kind: 'mini-grab', who, hand, on: true }) },
  /** Let go of, or thrown, which is letting go of somebody while the hand is still moving */
  drop(going?: Vector3) { const { has } = colossal; if (!has) return; colossal.has = null; game.squeeze.held = 0; game.grips.delete(has.who); const f = (n: number) => Math.round(n * 1e3) / 1e3, way = going && v.copy(going).clampLength(0, 9); game.send({ kind: 'mini-grab', who: has.who, hand: has.hand, on: false, ...(way && { going: [f(way.x), f(way.y), f(way.z)] as Triple }) }); colossalHud.set({ squeezing: 0 }) },
  /** Both grips, for three seconds. True on the one that does it. */
  crush(both: boolean, dt: number, now: number): boolean {
    const { has } = colossal; if (!has) { game.squeeze.held = 0; return false } const done = game.squeeze.step(both, dt); colossalHud.set({ squeezing: Math.round(game.squeeze.share * 20) / 20 })
    if (done) { game.send({ kind: 'mini-crush', who: has.who }); game.squeeze.held = 0; return true }
    if (now - game.talked > 200) { game.talked = now; game.send({ kind: 'mini-grab', who: has.who, hand: has.hand, on: true, ...(game.squeeze.share > 0.02 && { squeeze: Math.round(game.squeeze.share * 100) / 100 }) }) } return false
  },
  /** That is that. Bits everywhere, and back to the size they came in. */
  die(how: End, head: Vector3, now: number) {
    if (!colossal.tiny) return; const colour = game.players.get(game.me)?.color ?? '#05cdff'; colossalHud.set({ bin: null }); v.copy(head).clamp(w.set(-ROOM.x, 0, -ROOM.z), new Vector3(ROOM.x, ROOM.up, ROOM.z)); game.send({ kind: 'mini-burst', at: v.toArray() as Triple, colour }); game.show.burst(v.clone(), colour, true); game.grips.delete(game.me)
    colossal.resize(false, now); game.show.say(how)
  },
  // ---- Eating
  /** How far a place is from this player's mouth: the one they have, or the one everybody else can see */
  lips(at: Vector3, head: Vector3, look: Quaternion): number { const own = v.set(0, -0.075, -0.09).applyQuaternion(look).add(head).distanceTo(at), drawn = v.set(0, 0.082, -0.232).applyQuaternion(look).add(head).distanceTo(at); return Math.min(own, drawn) },
  inside: (whose: string) => game.here().filter(p => p.gut === whose),
  /** Down in one. Whether there is anything of them left after that is up to them. */
  eat(who: string, now: number): boolean {
    const p = game.players.get(who); if (!p?.tiny || p.gut || colossal.tiny) return false; if (colossal.has?.who === who) { colossal.has = null; game.squeeze.held = 0; colossalHud.set({ squeezing: 0 }) } game.grips.delete(who)
    if (!game.inside(game.me).length) game.fed = now; game.send({ kind: 'mini-eat', who, since: Math.max(0, Math.round((now - game.fed) / 10) / 100) }); const me = game.players.get(game.me); game.show.gulp(me ? game.bodies.mouth(me, 1, v).clone() : game.headOf(p, v).clone(), who, false); return true
  },
  /** Gone. Everything after this happens somewhere blue. */
  swallowed(who: string, since: number) {
    const by = game.players.get(who); if (!by) return; const car = colossal.ride?.seat === 0 ? colossal.ride.which : undefined; game.enter(who, false); gut.clock = since; colossal.gut!.way = { along: SLIDE.from, fast: 0, wait: TEETH.waits, ...(car !== undefined && { car }) }
    colossal.place(TEETH.at.clone().setY(TEETH.at.y - 1.6), TEETH.yaw); game.show.gulp(game.bodies.mouth(by, 1, v).clone(), game.me, true)
  },
  /** In through the front, by way of a hole they made themselves */
  climbIn(who: string) { if (!colossal.tiny || colossal.gut || colossal.by || !game.players.get(who)) return; game.enter(who, true); colossal.place(INSIDE.clone(), FACING) },
  enter(who: string, deep: boolean) {
    colossal.by = colossal.ride = null; colossal.out = null; colossal.on = null; colossal.aloft = false; colossal.limp = null; colossal.gut = { who, gone: 0, sores: [0, 0, 0], chest: deep, way: null, been: 0, ends: 0, by: 'digested' }; gut.now = deep ? chest : stomach; game.slosh.forget(); game.grips.delete(game.me)
    colossalHud.set({ grip: null, ride: null, eaten: { gone: 0, left: STAY, chest: deep } })
  },
  // ---- Things that are not people, on their way down
  /** What this player has in them has changed, or somebody has just turned up who does not know */
  holding(to?: string) { game.send({ kind: 'mini-holds', list: game.holds.get(game.me) ?? [] }, to) },
  pocket(one: { brick: BrickKind; tint: number } | { ride: number }) { const list = game.holds.get(game.me) ?? []; list.push({ n: ++game.held, ...one }); if (list.length > MOST_HELD) list.shift(); game.holds.set(game.me, list); game.holding(); const me = game.players.get(game.me); if (me) game.show.gobble?.(game.bodies.mouth(me, 1, v).clone(), true) },
  /** One brick. They are not as filling as they look. */
  munch(b: Brick) { if (colossal.tiny) return; game.gone([b.id]); game.pocket({ brick: b.kind, tint: b.tint }) },
  /** A whole vehicle, and whoever is in it can explain it to each other on the way down */
  gulp(which: number, now: number) {
    const r = colossal.rides[which]; if (colossal.tiny || r.gone > now) return; if (!game.inside(game.me).length) game.fed = now; r.held = r.thrown = r.ruin = null; r.gone = now + RIDE.back * 1000; game.wheel[which] = null
    game.send({ kind: 'mini-gulp', which, since: Math.max(0, Math.round((now - game.fed) / 10) / 100) }); game.pocket({ ride: which })
  },
  /** The nearest thing with an engine floating about in there, if it is near enough to get into */
  salvage(at: Vector3, reach: number, where: (n: number, seconds: number, out: Vector3) => Vector3): { n: number; ride: number; at: Vector3 } | null { const { gut: g } = colossal; if (!g) return null; let best: { n: number; ride: number; at: Vector3 } | null = null, near = reach; for (const one of game.holds.get(g.who) ?? []) if ('ride' in one) { const d = where(one.n, gut.clock, v).distanceTo(at); if (d < near) { near = d; best = { n: one.n, ride: one.ride, at: v.clone() } } } return best },
  /** Hold of the bootlace, or in the driving seat of something that was swallowed: back up, the way they came */
  ascend(car?: number) { const { gut: g } = colossal; if (!g || g.chest || g.way || g.ends) return; g.way = { along: Math.min(SLIDE.to + 7, stomach.progress(w.copy(colossal.at).multiplyScalar(colossal.K))), fast: 0, wait: 0, up: true, ...(car !== undefined && { car }) } },
  /** Two rows of teeth, and this is what is holding them apart */
  holdOpen(dt: number, now: number) {
    const { gut: g } = colossal; if (!g) return; const at = g.way && !g.way.up && g.way.wait > 0, pull = at ? Math.min(1, Math.max(0, game.pulls)) : 0; jaws.pull(g.who, game.me, pull, now); if (at && pull > 0.02) g.way!.wait = Math.max(g.way!.wait, 1.4 + dt)
    if (now - jaws.told > SAYS && (pull > 0.02 || jaws.said)) { jaws.told = now; jaws.said = pull > 0.02; game.send({ kind: 'mini-jaw', in: g.who, pull: Math.round(pull * 100) / 100 }) }
    if (at && jaws.open(g.who) >= 1) game.emerge(g.way!.car === undefined ? 'teeth' : 'drove', now)
  },
  /** Back out into the room at the wheel of something, for as long as it is still in one piece */
  drove(which: number, whose: string, at: Vector3, yaw: number, now: number): boolean {
    const r = colossal.rides[which]; if (r.gone <= now && (r.held || r.thrown || r.ruin || game.riders(which).some(Boolean))) return false; const flies = RIDE[r.kind].on !== 'wheels', fresh = Object.assign(r, parked(which)); fresh.at.copy(at); fresh.yaw = yaw; fresh.speed = RIDE[r.kind].fast * (flies ? 0.75 : 0.5); fresh.rotor = flies ? 1 : 0; fresh.climb = 0.1
    game.wheel[which] = game.me; colossal.ride = { which, seat: 0 }; colossalHud.set({ ride: { which, seat: 0, kind: r.kind }, radio: 0 }); game.send({ kind: 'mini-drove', in: whose, which, at: at.toArray() as Triple, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)) }); return true
  },

  // ---- Landing
  /** Thrown, and nobody has any say in what their arms do until they stop */
  tumble(going: Vector3) { if (colossal.tiny) colossal.limp = new Limp(going) },
  /** They have hit something, that fast, in their own metres. What that was like. */
  landed(fast: number, head: Vector3, now: number, stopped = true) {
    const { limp } = colossal; if (limp) { if (stopped) limp.land(); else limp.hit(fast) } if (!colossal.tiny || colossal.gut || colossal.by || colossal.ride || now < colossal.safe) return; const how = landing(fast); if (how === 'fine') return
    if (!limp && how !== 'hurt') { game.tumble(v.set(0, -fast * 0.3, 0).clone()); colossal.limp!.land() }
    colossal.lame = Math.max(colossal.lame, now + LAND.limps[how === 'hurt' ? 0 : 1] * 1000); colossalHud.set({ lame: true })
    if (how === 'torn') { const left = (['left-arm', 'right-arm'] as const).filter(l => !isTorn(colossal.torn | colossal.off, l)); if (!left.length) { game.die('splat', head, now); return } game.shed(left[Math.floor(Math.random() * left.length)], head) } game.show.landed?.(how, fast)
  },
  /** Something of theirs has gone on without them */
  shed(limb: RipLimb, head: Vector3, aim = new Vector3((Math.random() - 0.5) * 1.4, 0.9, (Math.random() - 0.5) * 1.4)) {
    const at = head.clone().setY(Math.max(0.01, head.y - 0.03)).clamp(v.set(-ROOM.x, 0, -ROOM.z), w.set(ROOM.x, ROOM.up, ROOM.z)), round = (n: number) => Math.round(n * 1e4) / 1e4; aim.clampLength(0, 1.9); colossal.rip(limb); game.show.piece(limb, at, aim, game.players.get(game.me)?.color ?? '#05cdff', game.me); game.send({ kind: 'mini-lost', limb, at: at.toArray().map(round) as Triple, aim: aim.toArray().map(round) as Triple })
  },
  /** Something has gone up, there. Everybody small near enough goes with it, and everybody a bit further off goes the other way. */
  blast(at: Vector3, big: number, head: Vector3, now: number) {
    if (!colossal.tiny || colossal.gut || colossal.by || colossal.ride || now < colossal.safe) return; const away = v.copy(head).sub(at), far = away.length(); if (far > BLAST.throws * big) return; if (far < BLAST.kills * big) { game.die('boom', head, now); return }
    const k = 1 - far / (BLAST.throws * big), going = away.setY(0).normalize().multiplyScalar(6 + k * 15).setY(4 + k * 10).clone(); colossal.out = { at: null, going }; colossal.aloft = true; game.tumble(going); colossal.lame = Math.max(colossal.lame, now + 4000 * k + 1500); colossalHud.set({ lame: true })
    if (k > 0.62) { const left = (['left-arm', 'right-arm'] as const).filter(l => !isTorn(colossal.torn | colossal.off, l)); if (left.length) game.shed(left[0], head, going.clone().setLength(1.4)) } game.show.landed?.('knocked', going.length())
  },

  /** Hitting one of the sore places. Everybody in there is helping, whether they meant to or not. */
  hurt(which: number, now: number) { const { gut: g } = colossal; if (!g || g.chest || g.ends || now - g.sores[which] < 350) return; game.send({ kind: 'mini-sore', which, in: g.who }); game.sored(which, now) },
  sored(which: number, now: number) { const { gut: g } = colossal; if (!g) return; g.sores[which] = now; game.show.sore(which, g.who); if (g.sores.every(t => t && now - t < SORE.within * 1000)) game.emerge('burp', now) },
  /** As much of them as there was going to be is gone. A moment of being blue, and then none at all. */
  dissolve(how: Exit) { const { gut: g } = colossal; if (!g || g.ends) return; g.ends = 0.75; g.by = how; g.gone = 1; game.show.dissolve(true) },
  /** Out, one way or another, and where that leaves them */
  emerge(how: Exit, now: number) {
    const { gut: g } = colossal; if (!g) return; const by = game.players.get(g.who), colour = game.players.get(game.me)?.color ?? '#05cdff'; colossal.gut = null; gut.now = stomach; colossalHud.set({ eaten: null }); game.send({ kind: 'mini-out', how, in: g.who }); colossal.safe = now + 3500
    if (how === 'digested' || how === 'cells') { game.show.out(how, by ? game.bodies.belly(by, v).clone() : new Vector3(0, 0.5, 0), colour, true); colossal.resize(false, now); game.show.say(how); return }
    const at = new Vector3(0, BOARD, 0.4), going = new Vector3(), car = g.way?.car; if (by) {
      const look = q.set(by.head.rotation[0], by.head.rotation[1], by.head.rotation[2], by.head.rotation[3]), ahead = new Vector3(0, 0, -1).applyQuaternion(look)
      if (how === 'teeth' || how === 'drove') {
        game.bodies.mouth(by, 1, at).addScaledVector(ahead, how === 'drove' ? 0.24 : 0.11); going.copy(ahead).setY(Math.max(-0.1, ahead.y)).multiplyScalar(4).setY(2.2)
        if (how === 'drove' && car !== undefined) { at.x = Math.min(ROOM.x - 0.65, Math.max(-ROOM.x + 0.65, at.x)); at.z = Math.min(ROOM.z - 0.65, Math.max(-ROOM.z + 0.65, at.z)); if (game.drove(car, g.who, at, Math.atan2(-ahead.x, -ahead.z), now)) { game.show.out(how, at, colour, true); game.show.say(how); return } }
      } else if (how === 'burp') { game.bodies.mouth(by, 1, at).addScaledVector(ahead, 0.09); going.copy(ahead).multiplyScalar(9).setY(Math.max(ahead.y * 9, 0) + 3.4) } else { game.bodies.belly(by, at); ahead.setY(0).normalize(); at.addScaledVector(ahead, 0.16); going.copy(ahead).multiplyScalar(how === 'freed' ? 7 : 3).setY(how === 'freed' ? 6 : 2) }
    }
    at.x = Math.min(ROOM.x - 0.1, Math.max(-ROOM.x + 0.1, at.x)); at.z = Math.min(ROOM.z - 0.1, Math.max(-ROOM.z + 0.1, at.z)); colossal.out = { at: at.clone().multiplyScalar(colossal.K), going }; game.show.out(how, at, colour, true); game.show.say(how)
  },
  /** `hand` is how fast whatever had them was going, in room metres. Fast enough, and they are in the air for some time. */
  letGo(hand?: Vector3) { const { by } = colossal; if (!by) return; colossal.by = null; colossalHud.set({ grip: null }); const away = hand && launch(hand); colossal.aloft = !!away; if (away) game.tumble(away); colossal.out = { at: null, going: away || (hand?.clone().multiplyScalar(colossal.K).clampLength(0, 6) ?? new Vector3()) } },

  // ---- Vehicles
  riders: (which: number): (Someone | null)[] => { const out: (Someone | null)[] = [null, null]; for (const p of game.here()) { const r = rideOf(p); if (r?.which === which && p.tiny) out[r.seat] ??= p } return out },
  /** Whose game is moving it: whoever is in the left seat, or whoever is in the other one if nobody is */
  driver(which: number): string | null { const r = colossal.rides[which]; if (r.held) return r.held.by; if (r.thrown) return r.thrown.by; const [a, b] = game.riders(which), mine = colossal.ride?.which === which ? colossal.ride.seat : -1; return mine === 0 ? game.me : a?.id ?? (mine === 1 ? game.me : b?.id ?? null) },
  board(which: number, now: number): boolean { const r = colossal.rides[which]; if (!colossal.tiny || colossal.by || colossal.gut || r.gone > now || r.held || r.thrown || r.ruin) return false; const [a, b] = game.riders(which); if (a && b) return false; const seat = a ? 1 : 0; colossal.ride = { which, seat }; colossalHud.set({ ride: { which, seat, kind: r.kind }, radio: r.radio }); return true },
  /** The next thing on the radio, for everybody in it and anybody near enough to complain */
  tune(which: number) { const r = colossal.rides[which]; r.radio = (r.radio + 1) % (STATIONS + 1); colossalHud.set({ radio: r.radio }); game.send({ kind: 'mini-radio', which, on: r.radio }) },
  leave(floor: (at: Vector3) => number, clear: (at: Vector3) => boolean) {
    const { ride } = colossal; if (!ride) return; const r = colossal.rides[ride.which], out = new Vector3(), ways: Triple[] = [[-0.16, 0, 0], [0.16, 0, 0], [0, 0, 0.24], [0, 0, -0.24]]; if (ride.seat) ways.reverse(); if (r.kind === 'plane') ways.unshift([0, 0.105, -0.2], [0, 0.105, -0.12])
    const way = ways.find(o => { onRide(r, o, out); return clear(v.copy(out).setY(out.y + 0.05)) && clear(v.setY(out.y + 0.09)) }); if (way) onRide(r, way, out); else out.copy(r.at).setY(r.at.y + 0.16)
    out.y = Math.max(out.y, floor(v.copy(out).setY(out.y + 0.03))); colossal.out = { at: out.multiplyScalar(colossal.K), going: new Vector3(0, r.climb * 3, 0) }; colossal.ride = null; colossalHud.set({ ride: null })
  },
  /** A whole car, in one hand, with or without anybody in it */
  hoist(which: number, hand: 0 | 1, now: number): boolean { const r = colossal.rides[which]; if (r.gone > now || r.held || r.ruin || colossal.tiny) return false; r.held = { by: game.me, hand }; r.thrown = r.told = null; r.speed = r.climb = 0; game.wheel[which] = game.me; game.send({ kind: 'mini-lift', which, hand, on: true }); return true },
  /** Put down, or thrown. How far it goes, and whether there is anything left of it, depends on the arm. */
  heave(which: number, going: Vector3) { const r = colossal.rides[which]; if (r.held?.by !== game.me) return; const { hand } = r.held, way = going.clone().clampLength(0, 9), spin = way.length() > 0.8 ? Math.max(-12, Math.min(12, (way.x + way.z) * 1.7)) : 0; r.held = null; r.thrown = { by: game.me, going: way, spin }; const f = (n: number) => Math.round(n * 1e3) / 1e3; game.send({ kind: 'mini-lift', which, hand, on: false, going: [f(way.x), f(way.y), f(way.z)], spin: f(spin) }) },
  boom(which: number, now: number, tell: boolean, head: Vector3) {
    const r = colossal.rides[which]; if (r.gone > now) return; const along = colossal.tiny && !colossal.gut && aboard(r, head), fell = !!r.ruin, big = r.kind === 'plane' ? BLAST.big : 1; r.held = r.thrown = r.ruin = null; r.gone = now + RIDE.back * 1000; const at = v.copy(r.at).setY(r.at.y + 0.06).clone(); game.show.boom(at, big); if (tell) game.send({ kind: 'mini-boom', which }); if (colossal.ride?.which === which || along) game.die(game.crashed || fell ? 'crashed' : 'boom', head, now); else game.blast(at, big, head, now)
  },
  // ---- Anything big enough to be shot at
  /** That much lead has gone into one. Whoever is flying it finds out what that means. */
  riddle(which: number, hard: number, at: Vector3, now: number, tell: boolean, head: Vector3) {
    const r = colossal.rides[which]; if (r.gone > now) return; r.hits += hard; game.show.plane?.(at, 'hit'); const f = (n: number) => Math.round(n * 1e4) / 1e4; if (tell) game.send({ kind: 'ride-hit', which, hard, at: [f(at.x), f(at.y), f(at.z)] }); if (r.hits >= PLUNGE.takes && !r.ruin && game.boss(which) === game.me) game.ruin(which, now, true, head)
  },
  /** Whoever has to do the sums about one, when there is nobody in the front of it */
  boss: (which: number) => { const at = game.driver(which) ?? game.wheel[which]; return at && (at === game.me || game.players.get(at)?.map === 'colossal') ? at : game.eldest() },
  /** That was too much. If it is in the air it is on its way down, and otherwise it is where it is already. */
  ruin(which: number, now: number, tell: boolean, head: Vector3, spin: 1 | -1 = Math.random() < 0.5 ? 1 : -1) {
    const r = colossal.rides[which]; if (r.gone > now || r.ruin) return; if (tell && (r.at.y < BOARD + 0.12 || r.held || r.thrown)) { game.boom(which, now, true, head); return } r.held = r.thrown = null; r.ruin = { age: 0, spin }; if (tell) { game.wheel[which] = game.me; game.send({ kind: 'ride-ruin', which, spin }) } game.show.plane?.(r.at.clone(), 'ruin')
  },
  /** A giant's hand, going that fast. Whatever it goes through goes up. */
  swat(at: Vector3, fast: number, now: number, head: Vector3): boolean { if (fast < RIDE.smack) return false; for (const one of game.also) if (one.swat?.(at, fast, now)) return true; for (const r of colossal.rides) if (r.gone <= now && !r.held && !r.thrown && !r.ruin && awayFrom(r, at, 0.07) < (r.kind === 'plane' ? 0.05 : RIDE.reach)) { if (r.kind === 'plane') game.ruin(r.which, now, true, head); else game.boom(r.which, now, true, head); return true } return false },

  // ---- News
  hear(from: string, play: MiniPlay, now: number, head: Vector3) {
    const { bricks } = colossal, who = game.players.get(from)
    switch (play.kind) {
      case 'bricks': for (const b of play.list) game.learn(b, from, now); break
      case 'bricks-please': if (game.eldest(from) === game.me) { game.tell([...bricks.all.values()], from); for (const r of colossal.rides) if (r.gone <= now) { game.send(rideNews(r), from); if (r.radio) game.send({ kind: 'mini-radio', which: r.which, on: r.radio }, from) } } if (game.holds.get(game.me)?.length) game.holding(from); break
      case 'brick-moves': for (const [id, x, y, z, qx, qy, qz, qw, fast] of play.list) { const b = bricks.all.get(id); if (!b || b.set || b.hand !== null) continue; const to = new Vector3(x, y, z); b.fast = fast; b.idle = 0; if (fast > FLATTENED) game.swept.push({ b, from: b.told?.at ?? b.at.clone(), to }); b.by = from; b.rest = false; b.told = { at: to, turn: new Quaternion(qx, qy, qz, qw).normalize(), when: now } } break
      // Only somebody big has hands for it
      case 'brick-break': if (!who?.tiny) { const at = new Vector3(...play.at); bricks.scatter(play.ids, at, new Vector3(...play.push), from); game.show.clack(at, play.ids.length) } break
      case 'brick-pry': { const b = bricks.all.get(play.id); if (b?.set && !who?.tiny) b.lean = { by: new Vector3(...play.by), when: now }; break }
      case 'brick-gear': { const b = bricks.all.get(play.id); if (!b?.gear) break; const moved = b.gear.to !== play.to || b.kind === 'springboard' && play.to === 1; b.gear.to = play.to; b.gear.k = play.k; b.gear.by = from; if (moved) game.show.motor(b.at, 'lever'); break }
      case 'mini-lift': {
        const r = colossal.rides[play.which]; if (r.gone > now) break; if (play.on) { if (who?.tiny || r.held && r.held.by !== from && r.held.by < from) break; r.held = { by: from, hand: play.hand }; r.thrown = null; game.wheel[play.which] = from; break }
        if (r.held && r.held.by !== from) break; r.held = null; game.wheel[play.which] = from; r.thrown = play.going ? { by: from, going: new Vector3(...play.going), spin: play.spin ?? 0 } : null; if (!play.going) r.speed = r.climb = r.pitch = r.roll = 0; break
      }
      case 'mini-eat': {
        if (who?.tiny || !who) break; game.grips.delete(play.who); if (play.who !== game.me) { game.show.gulp(game.bodies.mouth(who, 1, v).clone(), play.who, false); break }
        // Somebody else's game says so, so it had better look like it from here
        const near = game.bodies.mouth(who, 1, v).distanceTo(head) < 0.5 || game.headOf(who, v).distanceTo(head) < 0.5; if (!colossal.tiny || colossal.gut || now < colossal.safe && !colossal.by || colossal.by?.who !== from && !near) break; game.swallowed(from, play.since); break
      }
      case 'mini-gulp': {
        const r = colossal.rides[play.which]; if (who?.tiny || !who || r.gone > now) break; const at = game.bodies.mouth(who, 1, new Vector3()), mine = colossal.tiny && !colossal.gut && (colossal.ride?.which === play.which || aboard(r, head)), near = r.at.distanceTo(at) < 1.2; if (!near) break; r.held = r.thrown = r.ruin = null; r.gone = now + RIDE.back * 1000; game.wheel[play.which] = null; if (mine) game.swallowed(from, play.since); else game.show.gobble?.(at, false); break
      }
      case 'mini-holds': if (!who?.tiny) { if (play.list.length) game.holds.set(from, play.list); else game.holds.delete(from) } break
      case 'mini-jaw': if (who?.tiny && who.gut === play.in) jaws.pull(play.in, from, play.pull, now); break
      case 'mini-drove': {
        const r = colossal.rides[play.which]; if (!who?.tiny) break; const mine = play.in === game.me, list = game.holds.get(play.in); if (list) { const i = list.findIndex(h => 'ride' in h && h.ride === play.which); if (i >= 0) { list.splice(i, 1); if (mine) game.holding() } }
        if (colossal.ride?.which === play.which || r.held && r.gone <= now) break; Object.assign(r, parked(play.which)); r.at.set(...play.at); r.yaw = play.yaw; game.wheel[play.which] = from; const by = game.players.get(play.in); if (by) game.show.out('drove', game.bodies.mouth(by, 1, v).clone(), who.color, false); break
      }
      case 'ride-hit': if (who?.tiny) game.riddle(play.which, play.hard, new Vector3(...play.at), now, false, head); break
      case 'ride-ruin': if (!who?.tiny || game.boss(play.which) === from) { game.ruin(play.which, now, false, head, play.spin); if (!who?.tiny && game.boss(play.which) !== from && game.boss(play.which) !== game.me) game.wheel[play.which] = from } break
      case 'mini-lost': if (who?.tiny) game.show.piece(play.limb, new Vector3(...play.at), new Vector3(...play.aim), who.color, from); break
      case 'mini-sore': if (colossal.gut?.who === play.in && who?.gut === play.in) game.sored(play.which, now); else if (play.in === game.me) game.show.sore(play.which, play.in); break
      case 'mini-out': { const by = game.players.get(play.in); if (by) game.show.out(play.how, (play.how === 'burp' || play.how === 'teeth' ? game.bodies.mouth(by, 1, v) : game.bodies.belly(by, v)).clone(), who?.color ?? '#05cdff', false); break }
      case 'brick-gone': for (const id of play.ids) bricks.remove(id); break
      case 'mini-grab': {
        if (!play.on) { const g = game.grips.get(play.who); if (g && (g.by === from || play.who === from)) game.grips.delete(play.who); if (play.who === game.me && colossal.by?.who === from) game.letGo(play.going ? new Vector3(...play.going) : this.fling.clone().divideScalar(colossal.K)); if (colossal.has?.who === play.who && play.who === from) { colossal.has = null; game.squeeze.held = 0 } break }
        if (who?.tiny) break
        if (play.who !== game.me) { game.grips.set(play.who, { by: from, hand: play.hand, squeeze: play.squeeze ?? 0 }); break }
        if (!colossal.tiny || colossal.gut || colossal.by && colossal.by.who !== from || !colossal.by && now < colossal.safe) { game.send({ kind: 'mini-grab', who: game.me, hand: play.hand, on: false }); break }
        if (!colossal.by) { colossal.ride = null; this.fling.set(0, 0, 0) } colossal.by = { who: from, hand: play.hand }; colossalHud.set({ ride: null, grip: { squeeze: play.squeeze ?? 0 } }); break
      }
      case 'mini-crush': if (play.who === game.me && colossal.by?.who === from) game.die('crushed', head, now); break
      case 'mini-burst': game.show.burst(new Vector3(...play.at), play.colour, false); game.grips.delete(from); break
      case 'mini-ride': { const r = colossal.rides[play.which]; if (r.gone > now || game.driver(play.which) === game.me) break; game.wheel[play.which] = from; r.told = { at: new Vector3(...play.at), yaw: play.yaw, when: now }; [r.pitch, r.roll] = play.lean; r.speed = play.speed; r.rotor = play.rotor; r.turret = play.turret ?? 0; break }
      // Giants do it by hand, and the other way to do it is to be driving
      case 'mini-boom': if (!who?.tiny || game.boss(play.which) === from || game.wheel[play.which] === from) game.boom(play.which, now, false, head); break
      case 'mini-radio': { const r = colossal.rides[play.which]; r.radio = play.on; if (colossal.ride?.which === play.which) colossalHud.set({ radio: play.on }); break }
      case 'mini-felled': game.show.felled(new Vector3(...play.at), play.colour, false); if (colossal.gut?.who === from && !colossal.gut.ends) game.emerge('freed', now); break
    }
    for (const one of game.also) one.hear?.(from, play, now)
  },
  /** How fast whatever has them is going, in their own metres */
  fling: new Vector3(),

  // ---- Every frame
  step(dt: number, now: number, me: { head: Vector3; feet: Vector3 }, stick: Stick | null) {
    const { bricks } = colossal, others = game.here(), known = (id: string) => id === game.me || others.some(p => p.id === id)
    if (!game.asked && others.length) { game.asked = true; game.send({ kind: 'bricks-please' }) }
    // ---- Whoever has gone home has let go
    for (const [who, g] of game.grips) if (!known(who) || !known(g.by) || (who === game.me ? !colossal.tiny : !game.players.get(who)?.tiny)) { game.grips.delete(who); if (colossal.has?.who === who) { colossal.has = null; colossalHud.set({ squeezing: 0 }) } }
    if (colossal.by && (!known(colossal.by.who) || game.players.get(colossal.by.who)?.tiny)) game.letGo();
    // ---- Anything with a motor in it, and then everything there is that moves and can be stood on
    const { moving: footing } = colossal, people = game.here().filter(p => p.tiny && !p.gut).map(p => ({ feet: game.headOf(p, new Vector3()).setY(Math.max(0, p.head.position[1] * 0.1 - 0.1)), tall: 0.11 })); if (colossal.tiny && !colossal.gut) people.push({ feet: me.feet, tall: Math.max(0.06, me.head.y - me.feet.y + 0.02) })
    const live: ReturnType<typeof slices> = []; let turning = false; footing.begin()
    for (const b of bricks.all.values()) {
      const g = b.gear; if (b.lean && now - b.lean.when > 260) b.lean = null; if (!g || !works(b.kind)) continue
      if (!b.set) { if (g.k || g.to) { g.to = 0; g.v = 0; g.k = b.kind === 'turntable' ? 0 : Math.max(0, g.k - dt * 3) } continue }
      if (running(b.kind, g)) {
        turning ||= g.by === game.me; const before = g.k, sprung = b.kind === 'springboard' && g.to === 1 && before === 0, stop = run(b.kind, g, dt)
        // Only whoever pulled it has to work out what is in the way. Everybody else is told.
        if (g.by === game.me && g.k !== before && b.kind !== 'turntable') { const what = blocked(b, g.k, bricks, people); if (what) { g.k = before; g.v = 0; if (g.stuck <= 0) { g.stuck = 0.6; g.to = g.to ? 0 : 1; game.show.motor(b.at, 'stuck'); game.send({ kind: 'brick-gear', id: b.id, to: g.to, k: Math.round(g.k * 1e4) / 1e4 }) } } }
        if (stop && b.kind !== 'springboard') game.show.motor(b.at, 'end'); if (sprung) game.spring(b, me.feet)
      }
      live.push(...slices(b)); intoMoving(b, footing)
    }
    bricks.live = live; if (turning && now - game.woke > 200) { game.woke = now; for (const b of bricks.all.values()) if (b.gear?.by === game.me && b.set && works(b.kind) && running(b.kind, b.gear)) game.wake(b.at, 0.55) }
    colossal.at.copy(me.head); if (colossal.lame && now > colossal.lame) { colossal.lame = 0; colossalHud.set({ lame: false }) }
    if (colossal.tiny || game.here().some(p => p.tiny)) { const own = game.players.get(game.me); game.bodies.into(own && !colossal.tiny ? [...others, own] : others, footing, dt) } for (const one of game.also) one.solid?.(footing)
    jaws.step(dt, now)
    // ---- Inside somebody: until it has finished with them, or they have finished with it
    const { gut: g } = colossal; if (g && g.who !== VACUUM) {
      const by = game.players.get(g.who); gut.clock += dt; if (!by || by.map !== 'colossal' || by.tiny) game.emerge('gone', now)
      else if (g.ends) { if ((g.ends -= dt) <= 0) game.emerge(g.by, now) }
      else {
        game.slosh.step(game.headOf(by, v), dt); g.been += g.way && (g.way.up || game.pulls > 0) ? 0 : dt; game.holdOpen(dt, now); if (!colossal.gut) return game.after(dt, now, me); const feet = w.copy(me.feet).multiplyScalar(colossal.K), deep = g.chest || g.way ? 0 : inAcid(feet, gut.clock)
        // Down the throat, whether they were ready or not. The end of it is a drop.
        if (g.way?.up) { if (climb(g.way, game.climbs, dt) === null) { g.way = null; colossal.out = { at: null, going: new Vector3() } } }
        else if (g.way && slide(g.way, dt)) { const fast = g.way.fast; g.way = null; colossal.out = { at: null, going: new Vector3(0, -fast * 0.55, 0) } }
        g.gone = Math.min(1, Math.max(0, g.gone + (deep > 0.12 ? dt / TIDE.eats * Math.min(1.5, 0.5 + deep) : -dt / TIDE.heals))); const left = g.chest ? 0 : Math.max(0, STAY - g.been)
        colossalHud.set({ eaten: { gone: Math.round(g.gone * 40) / 40, left: Math.ceil(left), chest: g.chest } }); if (g.gone >= 1 || !g.chest && left <= 0) game.dissolve('digested')
      }
    }
    if (!colossal.tiny) { const all = game.inside(game.me), deep = all.filter(p => p.chest).length; colossalHud.set({ full: all.length - deep, within: deep }) }
    // ---- Loose ones
    const moving: Brick[] = [], litter: string[] = []; for (const b of bricks.all.values()) {
      // Half a minute with nobody wanting it, and it goes. Whoever had it last says so, or whoever is in charge if they have left.
      if (b.set || b.hand !== null) b.idle = 0; else if ((b.idle += dt) > LITTER.lasts && (b.by === game.me || !known(b.by) && game.eldest() === game.me) || b.idle > LITTER.lasts + 6) { litter.push(b.id); continue }
      if (b.set || b.rest) continue; if (b.hand !== null) { b.fast = 0; moving.push(b); continue }
      if (b.by === game.me && game.outside(b.at, b.going, dt)) { litter.push(b.id); continue }
      if (b.by !== game.me && !known(b.by) && game.eldest() === game.me) { b.by = game.me; b.told = null }
      if (b.by === game.me) { const from = b.at.clone(), quick = b.going.length(), hard = bricks.tumble(b, dt), fast = Math.max(quick, b.fast); game.peak.set(b.id, Math.max(fast, game.peak.get(b.id) ?? 0)); if (fast > FLATTENED) game.swept.push({ b, from, to: b.at.clone() }); if (hard > 0.5 && now - b.knocked > 90) { b.knocked = now; game.show.land(b.at, hard) } if (b.rest) game.tell([b]); else moving.push(b) }
      else if (b.told) { const k = Math.min(1, dt * 16); b.at.lerp(b.told.at, k); b.turn.slerp(b.told.turn, k); if (now - b.told.when > 1500) b.fast = 0 } else { bricks.tumble(b, dt); b.rest = false }
    }
    if (litter.length) game.gone(litter)
    if (moving.length && moving.length < 80) bricks.jostle([...moving, ...[...bricks.all.values()].filter(b => !b.set && b.rest && moving.some(m => m.at.distanceToSquared(b.at) < 0.09))])
    if ((game.told2 += dt) > EVERY && moving.length) { game.told2 = 0; const f = (n: number) => Math.round(n * 1e4) / 1e4; for (let i = 0; i < moving.length; i += BATCH) game.send({ kind: 'brick-moves', list: moving.slice(i, i + BATCH).map(b => [b.id, f(b.at.x), f(b.at.y), f(b.at.z), f(b.turn.x), f(b.turn.y), f(b.turn.z), f(b.turn.w), b.hand === null ? Math.min(39, f(game.peak.get(b.id) ?? 0)) : 0]) }); game.peak.clear() }
    // ---- Vehicles
    const send = (game.rode += dt) > RIDE_EVERY; if (send) game.rode = 0
    if (colossal.ride) { const { which, seat } = colossal.ride; if (others.some(p => { const r = rideOf(p); return p.tiny && r?.which === which && r.seat === seat && p.id < game.me })) { const free = game.riders(which)[1 - seat] === null; if (free) { colossal.ride.seat = (1 - seat) as 0 | 1; colossalHud.set({ ride: { which, seat: colossal.ride.seat, kind: colossal.rides[which].kind } }) } else game.leave(() => 0, () => true) } }
    for (const r of [...colossal.rides]) {
      if (r.gone) { if (now < r.gone) continue; colossal.rides[r.which] = parked(r.which); game.wheel[r.which] = null; continue }
      if (r.held && !known(r.held.by)) { r.held = null; r.thrown = { by: game.eldest(), going: new Vector3(), spin: 0 } } if (r.thrown && !known(r.thrown.by)) r.thrown.by = game.eldest()
      // In somebody's hand it is as fast as the hand is. In the air it is nobody's fault any more.
      if (r.held?.by === game.me) { r.told = null; const h = colossal.hands[r.held.hand], up = v.set(0, 1, 0).applyQuaternion(h.turn), ahead = w.set(0, 0, -1).applyQuaternion(h.turn); r.at.copy(h.at).y -= RIDE.hangs; r.yaw = lerpYaw(r.yaw, Math.atan2(-ahead.x, -ahead.z), Math.min(1, dt * 14)); r.pitch = Math.max(-1.4, Math.min(1.4, -Math.asin(Math.max(-1, Math.min(1, ahead.y))) * 0.8)); r.roll = Math.max(-1.4, Math.min(1.4, up.dot(new Vector3(Math.cos(r.yaw), 0, -Math.sin(r.yaw))))); r.rotor = Math.max(0, r.rotor - dt * 0.4); if (send) game.send(rideNews(r)); continue }
      if (r.ruin) { if (game.boss(r.which) === game.me) { r.told = null; if (plunge(r, dt, bricks.near(r.at.x, r.at.z), bricks.half) || r.ruin.age > 12) { game.boom(r.which, now, true, me.head); continue } if (send) game.send(rideNews(r)) } else { r.ruin.age += dt; if (r.told) { const k = Math.min(1, dt * 14); r.at.lerp(r.told.at, k); r.yaw = lerpYaw(r.yaw, r.told.yaw, k) } if (r.ruin.age > 14) game.boom(r.which, now, false, me.head) } continue }
      if (r.thrown?.by === game.me && game.outside(r.at, r.thrown.going, dt)) { game.boom(r.which, now, true, me.head); continue }
      if (r.thrown?.by === game.me) { r.told = null; const { hit, done } = hurl(r, dt, bricks.near(r.at.x, r.at.z), bricks.half); if (hit > RIDE.crash) { game.boom(r.which, now, true, me.head); continue } if (send) game.send(rideNews(r)); if (done) { game.wheel[r.which] = null; game.send(rideNews(r)); game.send({ kind: 'mini-lift', which: r.which, hand: 0, on: false }) } else if (hit > 0.5) game.show.land(r.at, hit); continue }
      if (r.held || r.thrown) { if (r.told) { const k = Math.min(1, dt * 16); r.at.lerp(r.told.at, k); r.yaw = lerpYaw(r.yaw, r.told.yaw, k) } if (r.thrown) r.thrown.going.y -= 9.81 * dt * 0.5; continue }
      const at = game.driver(r.which), mine = at === game.me; if (at) game.wheel[r.which] = at; else if (game.wheel[r.which] && !known(game.wheel[r.which]!)) game.wheel[r.which] = game.eldest()
      if (mine || !at && game.wheel[r.which] === game.me) { r.told = null; const hit = drive(r, mine ? stick : null, dt, bricks.near(r.at.x, r.at.z), bricks.half); if (hit > RIDE.prang && RIDE[r.kind].on === 'wings') { if (mine) game.crashed = true; game.boom(r.which, now, true, me.head); game.crashed = false; continue } if (send) game.send(rideNews(r)); if (!at && Math.abs(r.speed) < 0.01 && Math.abs(r.climb) < 0.01 && r.rotor < 0.01) game.wheel[r.which] = null }
      else if (r.told) { const k = Math.min(1, dt * 14); r.rolled += r.speed * dt; r.at.lerp(r.told.at, k); r.yaw = lerpYaw(r.yaw, r.told.yaw, k) }
    }
    if (colossal.tiny) for (const r of colossal.rides) if (r.kind === 'plane' && r.gone <= now) intoCabin(r, footing); footing.end()
    // ---- And whether any of that has landed on anybody
    if (colossal.tiny && now > colossal.safe && !colossal.by && !colossal.gut) { if (!colossal.ride && colossal.rides.some(r => r.thrown && r.gone <= now && r.thrown.going.length() > FLATTENED && v.copy(me.feet).setY(me.feet.y + 0.05).distanceTo(r.at) < 0.13 && !aboard(r, me.head))) game.die('run over', me.head, now); const tall = Math.max(0.06, me.head.y - me.feet.y + 0.02); for (const { b, from, to } of game.swept) {
      const steps = Math.min(24, Math.ceil(from.distanceTo(to) / 0.05)); let hit = false; for (let i = 0; i <= steps && !hit; i++) hit = flattens({ ...b, at: from.clone().lerp(to, steps ? i / steps : 1) }, me.feet, tall, 0.022)
      if (hit) { game.die('flat', me.head, now); break }
    } }
    if (colossal.tiny && colossal.aloft && !colossal.gut && !colossal.by && game.outside(me.head, colossal.speed, dt)) game.die('window', me.head, now)
    game.after(dt, now, me)
  },
  after(dt: number, now: number, me: { head: Vector3; feet: Vector3 }) { colossal.moving.end(); game.swept.length = 0; for (const one of game.also) one.step?.(dt, now, me) },
  told2: 0, /** Nobody hit it. It hit something. */ crashed: false,
  /** Up it goes, and so does anything that was on it. People see to themselves. */
  spring(b: Brick, feet: Vector3) {
    game.show.motor(b.at, 'spring'); const [up, along] = SPRING.throws, way = v.set(0, 0, 1).applyQuaternion(b.turn).clone(), over = (at: Vector3, tall: number) => { const spot = outOf(b, bits('springboard', 0).at, w), d = at.clone().sub(spot), side = Math.abs(d.x * way.z - d.z * way.x); return side < SPRING.wide / 2 + 0.02 && Math.abs(d.dot(way)) < SPRING.long / 2 + 0.02 && d.y > -0.02 && d.y < tall }
    if (colossal.tiny && !colossal.by && !colossal.gut && !colossal.ride && over(feet, 0.06)) colossal.out = { at: null, going: way.clone().multiplyScalar(along).setY(up) }
    for (const one of colossal.bricks.all.values()) if (!one.set && one.hand === null && b.gear?.by === game.me && over(one.at, 0.14)) { one.rest = false; one.still = 0; one.by = game.me; one.told = null; one.going.copy(way).multiplyScalar(1.9).setY(3.1); one.spin.set(4, 1, 2); game.tell([one]) }
  },
}
export const rideNews = (r: Ride): MiniPlay => { const f = (n: number) => Math.round(n * 1e4) / 1e4; return { kind: 'mini-ride', which: r.which, at: [f(r.at.x), f(r.at.y), f(r.at.z)], yaw: f(Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw))), lean: [f(Math.max(-1.5, Math.min(1.5, r.pitch))), f(Math.max(-1.5, Math.min(1.5, r.roll)))], speed: f(Math.max(-2.9, Math.min(2.9, r.speed))), rotor: f(r.rotor), ...(r.turret && { turret: f(r.turret) }) } }
/** Where a hand is on somebody who is playing with a mouse */
export function resting(head: Vector3, look: Quaternion, hand: 0 | 1, out: Vector3) { return out.set(hand ? 0.2 : -0.2, -0.13, -0.56).applyQuaternion(look).add(head) }
/** Where somebody in one of those seats has their eyes */
export const eyesIn = (r: Ride, seat: 0 | 1, out: Vector3) => r.held || r.thrown ? onTipped(r, SEATS[r.kind][seat], out) : onRide(r, SEATS[r.kind][seat], out)
/** What everybody else is told about how much of this player is left, and what is being done to the rest */
export const minced = (): HuntState => { return { match: 0, health: colossal.tiny ? Math.round(colossal.hits / MOST_HITS * 100) : Math.round(colossal.health), torn: colossal.torn, ...(colossal.tiny && colossal.limp && !colossal.gut && { flop: colossal.limp.down < 0 ? 1 as const : 2 as const }), dead: false, burst: false, reach: [0, 0], held: [null, null], curl: [[0, 0, 0], [0, 0, 0]] } }
/** The nearest brick on the way from there, that way, that is either pushed on or the board itself: where on it */
export function looksAt(eye: Vector3, way: Vector3, most: number): Vector3 | null {
  let near = most; const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { let a = 0, b = near; for (const [o, d, lo, hi] of [[eye.x, way.x, x0, x1], [eye.y, way.y, y0, y1], [eye.z, way.z, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return; continue } const s = (lo - o) / d, t = (hi - o) / d; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t)); if (a > b) return } if (a > 0) near = Math.min(near, a) }
  for (const s of colossal.bricks.boxes()) slab(s.x - s.hx, s.x + s.hx, s.bottom, s.top, s.z - s.hz, s.z + s.hz); slab(-1.92, 1.92, 0, BOARD, -1.92, 1.92); return near < most ? eye.clone().addScaledVector(way, near) : null
}
export const seatPose = (kind: BrickKind, seat: Seat, at: Vector3, turn: Quaternion) => { seatAt(kind, seat, at); seatTurn(seat[3], turn) }
