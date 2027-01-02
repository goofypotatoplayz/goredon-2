import { toast } from 'sonner'
import { Quaternion, Vector3 } from 'three'
import type { Triple } from './btm'
import { cargoRun } from './cargoRun'
import { colossal } from './colossal'
import { limbBlood } from './limbBlood'
import { from, playBoneSound, playClampSound, playClangSound, playCrunchSound, playFleshHitSound, playPlateSound, playSnapSound, playSpurtSound, playTearSound } from './gameSounds'
import { ripApart } from './playerGore'
import { codeOf, GRAFTS, isGraft, isLimb, limbs, rootOf, seatOf, SOCKETS, SPOILS, yawIn, type Graft, type LimbKind, type Socket, type Spoils } from './limbs'
import { loose, newId, type Thing } from './loose'
import { letGo, pickUp, put } from './looseWork'
import type { MonsterKind } from './monster'
import { vrMultiplayer } from './multiplayer'
import { brief, briefTurn, type Grip, type LIMB_NEWS, type ThingNews } from './playNews'
import { BENCH } from './cargoLayout'
import { LANE, SANDBOX } from './sandbox'
import { cutOf, labelOf, whose, type Victim } from './whose'

/** Taking pieces off this player and putting them back on, told to everybody else as it is done */
type What = typeof LIMB_NEWS[number]
const v = new Vector3(), still: Triple = [0, 0, 0], me = () => vrMultiplayer.localId
/** What it sounds and looks like, on whoever's screen */
export function limbHeard(what: What, at: Vector3, aim: Vector3, /** How big they look from here */ k = 1) {
  if (what === 'off' || what === 'head') { limbBlood.snap(at, aim, what === 'head' ? 1.25 : 1, k); ripApart(what === 'head' ? 'head' : 'arm', at, aim, k); from(at, near => { playSnapSound(near); playBoneSound(near); playTearSound(near); playCrunchSound(near * 0.7); playSpurtSound(near * 0.8); playFleshHitSound(near * 0.8) }, 26) }
  else if (what === 'on') { limbBlood.spray(at, aim, { count: 7, speed: 1.4, k }); from(at, near => { playClampSound(near); playBoneSound(near * 0.8); playPlateSound(near * 0.5) }, 26) }
  else if (what === 'neck') { limbBlood.spray(at, aim, { count: 6, speed: 1.2, k }); from(at, near => { playClampSound(near * 0.8); playBoneSound(near) }, 22) }
  else if (what === 'twist') from(at, near => { playBoneSound(near); playSnapSound(near * 0.7) }, 22)
  else from(at, near => { playClampSound(near); playClangSound(near) }, 26)
}
export function say(what: What, at: Vector3, aim: Vector3) { limbHeard(what, at, aim); vrMultiplayer.play({ kind: 'limb', what, at: brief(at), aim: brief(aim) }) }
const colourOf = () => vrMultiplayer.players.get(me())?.color ?? '#05cdff'
const make = (kind: ThingNews['kind'], at: Vector3, turn: Quaternion, colour: string, who?: string, going: Vector3 | null = null, cut?: string) => put({ id: newId(me()), kind, at: brief(at), turn: briefTurn(turn), going: going ? brief(going) : still, spin: still, colour, ...(who && { who }), ...(cut && { cut }), ...(colossal.tiny && { wee: true as const }) })

/** Out of its socket, and into the hand that was pulling it. Nobody can pull off their last one, but a monster can, and `going` is where it sent it. */
export function takeOff(socket: Socket, at: Vector3, turn: Quaternion, aim: Vector3, hand: Grip | null, going: Vector3 | null = null): Thing | null {
  const slot = limbs.arms[socket]; if (!slot || !going && !limbs.canLose(socket)) return null
  // Whatever it had hold of goes with nobody
  letGo(socket, v.set(0, 0, 0))
  const thing = slot === 'own' ? make('arm', at, turn, colourOf(), me(), going) : make(slot.kind, at, turn, slot.colour, slot.who, going, slot.cut)
  limbs.arms[socket] = null; limbs.slack[socket] = null; if (socket > 1) limbs.up = false; limbs.on &= ~(1 << socket); limbs.fresh.add(thing.id); if (slot === 'own' && (socket === 0 || socket === 1)) { limbs.lost[socket] = thing.id; limbs.missing[socket] = 0 }
  if (hand !== null) pickUp(thing, hand)
  say('off', at, aim); limbs.changed(); return thing
}
/** Whichever arm is going, by something a good deal stronger than they are: `towards` is where it is stood. Says which it had. */
export function tornOff(eyes: Vector3, turn: Quaternion, towards: Vector3): 0 | 1 | null {
  const { arms } = limbs, side = arms[1] && (Math.random() < 0.5 || !arms[0]) ? 1 : arms[0] ? 0 : null; if (side === null || !limbs.here) return null
  const going = towards.clone().multiplyScalar(-0.6).setY(2.2); going.x += (Math.random() - 0.5) * 2
  return takeOff(side, seatOf(side, eyes, turn, yawIn(turn), new Vector3()), turn, towards.clone().setY(0.2), null, going) ? side : null
}
/** Into a socket, whoever is pushing. Anybody's arm fits anybody: they were all put together by the same people. */
export function plugIn(thing: Thing, socket: Socket, at: Vector3, aim: Vector3) {
  if (!isLimb(thing.kind) || limbs.arms[socket] || thing.kind === 'wing' && socket > 1) return false
  const own = thing.kind === 'arm' && thing.who === me() && socket < 2
  // From wherever it was held, and in from there. It has never been a short way.
  limbs.slack[socket] = { off: shoulderOf(thing, new Vector3()).sub(at).clampLength(0, 0.7), out: false, strain: 0 }
  limbs.arms[socket] = own ? 'own' : { kind: thing.kind, colour: thing.colour, ...(thing.who && { who: thing.who }), ...(thing.cut && { cut: thing.cut }) }
  for (const i of [0, 1] as const) if (limbs.lost[i] === thing.id) limbs.lost[i] = null
  limbs.fresh.delete(thing.id); gone(thing.id); say('on', at, aim); limbs.changed()
  // What to do with those is painted on the rack they came off
  if (thing.kind === 'wing') return true
  const whos = whose(thing.cut)
  if (isGraft(thing.kind)) toast(whos ? labelOf(whos) : GRAFTS[thing.kind].name, { description: GRAFTS[thing.kind].does }); else if (thing.kind !== 'arm') toast(SPOILS[thing.kind].name, { description: SPOILS[thing.kind].does })
  if (socket > 1 && limbs.canStand) toast('You could stand on those.', { description: 'B on the right controller gets you up on them, and down again. \\ on a keyboard.', duration: 4200 })
  return true
}
export function gone(id: string) { loose.remove(id); vrMultiplayer.play({ kind: 'gone', id }) }
/** Clean off at the neck, with somebody still looking out of it */
export function headOff(at: Vector3, turn: Quaternion, hand: Grip | null, going: Vector3 | null = null) {
  if (limbs.head) return null
  const thing = make('noggin', at, turn, colourOf(), me(), going); limbs.head = { id: thing.id, clear: false }; limbs.back = false
  if (hand !== null) pickUp(thing, hand)
  say('head', v.copy(at).setY(at.y - 0.2).clone(), new Vector3(0, 1, 0)); limbs.changed(); return thing
}
export function headOn(at: Vector3, backwards: boolean) {
  if (!limbs.head) return; const { id } = limbs.head; limbs.head = null; limbs.back = backwards; gone(id); say('neck', at, new Vector3(0, 1, 0)); limbs.changed()
  if (backwards) toast('That is on backwards.', { description: 'Both hands on it, and twist. Hold / on a keyboard.' })
}
/** Everything in one place again, without any fuss: somewhere this does not happen, or somebody else has got hold of them */
export function tidyUp(all = false) {
  if (limbs.head) gone(limbs.head.id); for (const id of limbs.lost) if (id && loose.things.has(id)) gone(id)
  for (const hand of [2, 3, 4, 5] as const) letGo(hand, v.set(0, 0, 0))
  const kept = limbs.arms.map((s, i) => i < 2 ? s ?? 'own' : s) as typeof limbs.arms; limbs.whole(); if (!all) limbs.arms = kept; limbs.changed()
}
/** What somebody who has just turned up needs to know, that nobody else is holding still enough to tell them */
export function mineNow(): ThingNews[] { const things: ThingNews[] = []; for (const id of [limbs.head?.id, limbs.crawl?.id]) { const t = id && loose.things.get(id); if (t) things.push(t.news()) } return things }

/** What each of them had on when it went down. It changes about, so nobody has to fight the same one all night. */
const POCKETS: Record<MonsterKind, readonly Spoils[]> = { robot: ['claw', 'hook'], creature: ['saw', 'claw'], mannequin: ['hook', 'saw'], mimic: ['shotgun', 'saw'] }
/** What is left of each of the cargo hold's: two arms and two legs to a life, and what colour they are */
export const HIDES: Record<Victim, string> = { peanut: '#cfc8b6', wally: '#6a1a14', sammy: '#b4ab94', pip: '#4e622a', robot: '#8b9296', creature: '#6d3a3c', mannequin: '#d8c8b4', mimic: '#8a4a48' }
export const NPC_LIMBS = ['upperArmL', 'upperArmR', 'thighL', 'thighR'] as const
/** Where each of those starts and ends, in the world, as this screen is drawing them, and how hard this player is pulling at one */
export const joints: Partial<Record<Victim, readonly { a: Vector3; b: Vector3 }[]>> = {}
export const wrench: { kind: Victim | null; limb: number; /** 0 to 1 */ k: number; to: Vector3 } = { kind: null, limb: 0, k: 0, to: new Vector3() }
class Robbed {
  /** The one that went most recently, and when, because that is the one still running */
  last: { kind: Victim; life: number; limb: number; at: number } | null = null
  private readonly all = new Map<Victim, { life: number; bits: number }>()
  /** Which of its four are missing, in bits. Whatever comes back next has all of them again. */
  of(kind: Victim, life: number) { const r = this.all.get(kind); return r?.life === life ? r.bits : 0 }
  has(kind: Victim, life: number, limb: number) { return !!(this.of(kind, life) & 1 << limb) }
  take(kind: Victim, life: number, limb: number) { this.all.set(kind, { life, bits: this.of(kind, life) | 1 << limb }); this.last = { kind, life, limb, at: performance.now() } }
  clear() { this.all.clear(); this.last = null }
}
export const robbed = new Robbed()
/** One of them, off, and into the hand that had hold of it. An arm is long and a leg is quick, whoever they are on. */
export function ripOff(what: Victim, life: number, limb: number, at: Vector3, turn: Quaternion, hand: Grip) {
  if (robbed.has(what, life, limb)) return null
  robbed.take(what, life, limb); vrMultiplayer.play({ kind: 'robbed', what, life, limb })
  const thing = make(limb > 1 ? 'longleg' : 'longarm', at, turn, HIDES[what], undefined, null, cutOf(what, limb)); pickUp(thing, hand); return thing
}
export function dropSpoils(what: MonsterKind | 'peanut', life: number, at: Vector3, hand: Grip | null = null) {
  const pocket = what === 'peanut' ? ['glove'] as const : POCKETS[what], kind = pocket[life % pocket.length]
  const thing = make(kind, at, new Quaternion().setFromAxisAngle(v.set(0, 1, 0), Math.random() * 6.3), SPOILS[kind].colour, undefined, hand !== null ? null : new Vector3((Math.random() - 0.5) * 2.4, 3, (Math.random() - 0.5) * 2.4))
  if (hand !== null) pickUp(thing, hand); return thing
}
/** An arm off somebody who is a monster just now. It is theirs, so it is their game that makes one. */
export const spareArm = (kind: Spoils | Graft, at: Vector3, turn: Quaternion, going: Vector3, colour = '#7a6a5c', cut?: string) => make(kind, at, turn, isGraft(kind) ? colour : SPOILS[kind].colour, undefined, going, cut)
/** Bits of people who are not here any more. Whoever has one in their hand can finish with it first. */
export function sweep(here: (id: string) => boolean) { for (const t of [...loose.things.values()]) if (t.who && (t.kind === 'arm' || t.kind === 'noggin') && !here(t.who) && !(t.held && here(t.held.who))) loose.remove(t.id) }
/** One of each, on the counter at the shooting lane, for anybody who would rather not earn it */
export const COUNTER: ThingNews[] = (['saw', 'claw', 'shotgun', 'hook', 'glove'] as const).map((kind, i) => ({ id: `c:limb.${kind}`, kind, at: [SANDBOX.x + LANE.x - 4.2 + i * 1.7, 1.03, SANDBOX.z - 19], turn: [0, Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)], going: still, spin: still, colour: SPOILS[kind].colour }))

/** The same five, in the cargo ship, on a bench across from the gun rack. They work on everything the guns do, and nobody has to wait for them to cool. */
const benched = (kind: Spoils, i: number, id: string): ThingNews => ({ id, kind, at: [BENCH.x - 1.12 + i * 0.56, BENCH.top + 0.1, BENCH.z], turn: [0, 1, 0, 0], going: still, spin: still, colour: SPOILS[kind].colour })
const FIVE = ['saw', 'claw', 'shotgun', 'hook', 'glove'] as const
export const BENCHED: ThingNews[] = FIVE.map((kind, i) => benched(kind, i, `c:bench.${kind}`))
/** Which of them has gone from the bench, as something to put there instead. Whoever has been here longest does the filling up. */
export function restock(): ThingNews[] { return FIVE.flatMap((kind, i) => { const spot = benched(kind, i, ''); return [...loose.things.values()].some(t => t.kind === kind && !t.held && Math.hypot(t.at.x - spot.at[0], t.at.z - spot.at[2]) < 0.8 && t.at.y > BENCH.top - 0.3) ? [] : [{ ...spot, id: newId(me()) }] }) }

/** The nearest open socket to the shoulder end of something, near enough to go in */
export function socketNear(end: Vector3, reach: number, eyes: Vector3, turn: Quaternion, yaw: number, kind: LimbKind = 'arm'): Socket | null {
  let best: Socket | null = null, close = reach; for (const i of SOCKETS) { if (limbs.arms[i] || kind === 'wing' && i > 1) continue; const far = seatOf(i, eyes, turn, yaw, v).distanceTo(end); if (far < close) { close = far; best = i } } return best
}
export const shoulderOf = (t: Thing, out: Vector3) => out.set(0, 0, rootOf(isLimb(t.kind) ? t.kind : 'arm', t.cut)).applyQuaternion(t.turn).add(t.at)
export const kindOn = (socket: Socket): LimbKind | null => { const s = limbs.arms[socket]; return s && s !== 'own' ? s.kind : null }
export const slotCodes = () => limbs.arms.map((s, i) => codeOf(s) + (s && s !== 'own' && s.cut || '') + (limbs.slack[i] ? '~' : '')).join()
/** Whether anything else has hold of them, or they are inside it, or sat in it */
export const seized = () => cargoRun.dying || !!cargoRun.hold || cargoRun.locker >= 0 || !!colossal.by || !!colossal.gut || !!colossal.ride
