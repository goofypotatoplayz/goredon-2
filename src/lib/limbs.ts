import { MathUtils, Quaternion, Vector3, type Camera } from 'three'
import { isTorn, tear, type Torn, type Triple } from './btm'
import type { Quad, ThingKind } from './playNews'
import { Runner, type Crawl } from './runner'
import { FEEL } from './tuning'
import { shoulderAt, whose } from './whose'

/**
 * Arms and heads that come off, and go back on, and not always on whoever they came off. Two shoulders, two more sockets
 * further round the back that nobody was born with, and one neck. What is lying on the floor is in ./loose, like anything else.
 */
export const LIMB_KINDS = ['arm', 'saw', 'claw', 'shotgun', 'hook', 'glove', 'longarm', 'longleg', 'wing'] as const satisfies readonly ThingKind[]
export type LimbKind = typeof LIMB_KINDS[number]
export const isLimb = (kind: ThingKind): kind is LimbKind => (LIMB_KINDS as readonly string[]).includes(kind)
/** Off something in the cargo hold, by hand. Nothing in either of them goes off, and both of them are a good deal longer than anybody was given to begin with. */
export type Graft = 'longarm' | 'longleg'
export const isGraft = (kind: LimbKind): kind is Graft => kind === 'longarm' || kind === 'longleg'
export const GRAFTS: Record<Graft, { name: string; does: string }> = {
  longarm: { name: 'A long arm', does: 'It reaches nearly twice as far as you do. On the bottom half of you, it runs.' },
  longleg: { name: 'A long leg', does: 'Quick, wherever you put it. Two on the bottom half of you is quicker.' },
}
/** Off something that was not a player, with something on the end of it that goes off */
export type Spoils = Exclude<LimbKind, 'arm' | 'wing' | Graft>
export const SPOILS: Record<Spoils, { name: string; plaque: string; does: string; colour: string }> = {
  saw: { name: "Subject-09's chainsaw", plaque: 'SUBJECT-09', does: 'Hold the trigger. Keep it off your friends.', colour: '#6d6a62' },
  claw: { name: "The Gantry's claw", plaque: 'THE GANTRY', does: 'Trigger: bites whatever it reaches and reels you in.', colour: '#b98a2c' },
  shotgun: { name: "Gunner's shotgun arm", plaque: 'GUNNER', does: 'Trigger: one barrel, then wait for it.', colour: '#4b4f42' },
  hook: { name: "The Enforcer's tow-hook", plaque: 'THE ENFORCER', does: 'Trigger: drags things over here.', colour: '#5b6470' },
  glove: { name: "Mr. Peanut's white glove", plaque: 'MR. PEANUT', does: 'Trigger: a slap, with manners.', colour: '#efeadc' },
}
/** Which of them does something when the trigger goes */
export const isSpoils = (kind: LimbKind): kind is Spoils => kind !== 'arm' && kind !== 'wing' && !isGraft(kind)
/** Metres from the shoulder to the elbow of each, and from there to the far end of the hand */
export const LONG = { upper: 0.52, fore: 0.6 } as const, SHORT = { upper: 0.32, fore: 0.36 } as const
export const lengthOf = (kind: LimbKind) => isGraft(kind) ? LONG : SHORT
/** Metres down one of them from the middle of it, which is where it is when it is lying about, to the end that was joined on. That is the end anybody gets hold of. */
export const rootOf = (kind: LimbKind, cut?: string) => { const was = whose(cut); return was ? shoulderAt(was) : 0.02 - lengthOf(kind).upper }
/** How many times as far away a hand is, on the end of one of those */
export const REACH = 1.85

/** What is plugged into a socket that was not there to begin with */
export interface Fit { kind: LimbKind; colour: string; /** Whose arm it was */ who?: string; /** Which one it was, of which of the things in here (./whose.ts), for one that still is */ cut?: string }
/** Their own, nothing, or something else */
export type Slot = 'own' | null | Fit
/** Left shoulder, right shoulder, and round the back: left and right again */
export type Socket = 0 | 1 | 2 | 3
export const SOCKETS = [0, 1, 2, 3] as const
export const ARM_NAMES = ['left-arm', 'right-arm'] as const
export const sideOf = (socket: Socket) => socket % 2 ? 1 : -1

/** What everybody else is told, and only while there is anything to tell */
export interface LimbNews {
  arms: [string, string, string, string]
  /** Their head, as something loose, and which way they are looking out of it */
  head?: string; look?: Quad
  /** On the wrong way round */
  back?: true
  /** An arm that is walking about by itself */
  crawl?: { id: string; at: Triple; turn: Quad }
  /** One bit to each socket with its trigger down */
  on?: number
  /** In bits all over the floor, and not back yet */
  out?: true
  /** Up on the bottom two, and what they are doing with them, counting from one */
  legs?: number
  /** Which one each of them was, for any that came off something in here. Anybody with an old copy of the game never reads it, and sees a long arm. */
  cuts?: [string, string, string, string]
  /** One that is on its way off, or on: which socket, and how far out of it the end of it is, in metres each way */
  pull?: [socket: number, x: number, y: number, z: number]
}
export const codeOf = (slot: Slot) => slot === 'own' ? 'own' : slot ? slot.kind + slot.colour : ''
export function slotOf(code: string): Slot {
  if (code === 'own') return 'own'
  const [, kind, colour] = /^([a-z]+)(#[0-9a-f]{6})$/i.exec(code) ?? []
  return kind && (LIMB_KINDS as readonly string[]).includes(kind) ? { kind: kind as LimbKind, colour } : null
}
const fine = (v: unknown, n: number, most: number) => Array.isArray(v) && v.length === n && v.every(k => typeof k === 'number' && Number.isFinite(k) && Math.abs(k) <= most)
const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w:.-]{1,80}$/.test(v)
export function readLimbs(value: unknown): LimbNews | undefined {
  const v = value as Partial<LimbNews> | null | undefined
  if (!v || !Array.isArray(v.arms) || v.arms.length !== 4 || !v.arms.every(a => typeof a === 'string' && (a === '' || slotOf(a)))) return undefined
  // Nobody was born with a third one
  if (v.arms[2] === 'own' || v.arms[3] === 'own') return undefined
  const c = v.crawl
  return {
    arms: v.arms as LimbNews['arms'], ...(isId(v.head) && { head: v.head, ...(fine(v.look, 4, 1.01) && { look: v.look }) }), ...(v.back === true && { back: true as const }),
    ...(c && isId(c.id) && fine(c.at, 3, 5000) && fine(c.turn, 4, 1.01) && { crawl: { id: c.id, at: c.at, turn: c.turn } }), ...(Number.isInteger(v.on) && v.on! > 0 && v.on! < 16 && { on: v.on }), ...(v.out === true && { out: true as const }),
    ...(Number.isInteger(v.legs) && v.legs! > 0 && v.legs! < 5 && { legs: v.legs }), ...(fine(v.pull, 4, 4) && (SOCKETS as readonly number[]).includes(v.pull![0]) && { pull: v.pull }),
    ...(Array.isArray(v.cuts) && v.cuts.length === 4 && v.cuts.some(c => whose(c)) && { cuts: v.cuts.map(c => whose(c) ? c : '') as LimbNews['cuts'] }),
  }
}
/** Which arms of somebody's are not there, in the same bits a monster leaves behind */
export const goneIn = (news: LimbNews | undefined): Torn => ARM_NAMES.reduce((torn, name, i) => news && !news.arms[i] ? tear(torn, name) : torn, 0)
/** And which of them are somebody else's */
export const swapsIn = (news: LimbNews | undefined): [Fit | null, Fit | null, Fit | null, Fit | null] => SOCKETS.map(i => { const s = news ? slotOf(news.arms[i]) : null, cut = news?.cuts?.[i]; return !s || s === 'own' ? null : cut ? { ...s, cut } : s }) as [Fit | null, Fit | null, Fit | null, Fit | null]

const UP = new Vector3(0, 1, 0), v = new Vector3(), q = new Quaternion()
export const yawIn = (turn: Quaternion) => { v.set(0, 0, -1).applyQuaternion(turn); return Math.atan2(-v.x, -v.z) }
/** Where each socket is on somebody, from their eyes: a shoulder leans with them, and the other two only turn round with them */
export function seatOf(socket: Socket, eyes: Vector3, turn: Quaternion, yaw: number, out: Vector3) {
  return socket < 2 ? out.set(sideOf(socket) * 0.23, -0.24, 0.04).applyQuaternion(turn).add(eyes) : out.set(sideOf(socket) * 0.24, -0.55, 0.1).applyAxisAngle(UP, yaw).add(eyes)
}
/** The third and fourth hands copy the first two, lower down and wider. Without one to copy they hang there. */
export function extraHand(socket: 2 | 3, hand: Vector3 | null, eyes: Vector3, yaw: number, out: Vector3) {
  return hand ? out.set(sideOf(socket) * 0.2, -0.27, 0.05).applyAxisAngle(UP, yaw).add(hand) : out.set(sideOf(socket) * 0.46, -0.6, -0.34).applyAxisAngle(UP, yaw).add(eyes)
}
/** Just past the fingers of a hand that is walking about, for whatever it has picked up */
export const tipOf = (at: Vector3, turn: Quaternion, out: Vector3) => out.set(0, 0.07, 0.42).applyQuaternion(turn).add(at)
/** Which way round a head has gone on. Straight up or down says nothing, so it gets the benefit of the doubt. */
export function wrongWay(head: Vector3, torso: Vector3) { const x = Math.hypot(head.x, head.z) * Math.hypot(torso.x, torso.z); return x > 1e-4 && (head.x * torso.x + head.z * torso.z) / x < 0 }

/** Something being pulled off. It holds, it gives, and then it goes: nothing comes off in one jerk of the wrist. */
export class Pull {
  /** 0 to 1, and off at 1 */
  strain = 0
  private readonly start = new Vector3()
  constructor(readonly what: Socket | 'head', readonly hand: 0 | 1, grip: Vector3, seat: Vector3) { this.start.copy(grip).sub(seat) }
  /** Metres the right way: up for a head, and for an arm sideways out of the shoulder or straight along it */
  far(grip: Vector3, seat: Vector3, yaw: number) {
    v.copy(grip).sub(seat).sub(this.start); if (this.what === 'head') return v.y
    const along = this.start.lengthSq() > 1e-4 ? v.dot(this.start) / this.start.length() : 0
    return Math.max(along, (v.x * Math.cos(yaw) - v.z * Math.sin(yaw)) * sideOf(this.what))
  }
  /** How far out of its socket that has got it, in metres each way. It does not want to come, to begin with. */
  off(grip: Vector3, seat: Vector3, out: Vector3) { return out.copy(grip).sub(seat).sub(this.start).multiplyScalar(0.25 + 0.7 * Math.min(1, this.strain)).clampLength(0, 0.55) }
  step(dt: number, far: number) {
    const { armPull, headPull, armGive, headGive } = FEEL.limbs, give = this.what === 'head' ? headGive : armGive
    // Past the end of what it will give, or it only stretches
    this.strain += (MathUtils.clamp(far / (this.what === 'head' ? headPull : armPull), 0, 1.25) - this.strain) * (1 - Math.exp(-give * dt)); return this.strain >= 1
  }
}

/** How far the end of one is out of its socket, and which way it is going */
export interface Slack { off: Vector3; /** Off, for as long as somebody is pulling, or back in */ out: boolean; /** 0 to 1: how near it is to letting go altogether */ strain: number }
const pulls = (slack: readonly (Slack | null)[]): Pick<LimbNews, 'pull'> => { const i = slack.findIndex(s => s && s.off.lengthSq() > 1e-4); if (i < 0) return {}; const { off } = slack[i]!, r = (n: number) => Math.round(Math.max(-4, Math.min(4, n)) * 100) / 100; return { pull: [i, r(off.x), r(off.y), r(off.z)] } }

/** This player's own set */
class Limbs {
  arms: [Slot, Slot, Slot, Slot] = ['own', 'own', null, null]
  /** Which loose thing each of their own arms is, while it is one, and when it went missing altogether */
  readonly lost: [string | null, string | null] = [null, null]; readonly missing = [0, 0]
  head: { id: string; /** Has been far enough away to be put back */ clear: boolean } | null = null
  back = false
  crawl: LimbNews['crawl'] | null = null
  on = 0
  /** Up on the bottom two, if there are two */
  up = false
  /** What does the running, for as long as they are (src/lib/runner.ts) */
  readonly runner = new Runner()
  /** How far out of its socket the end of each of them is: coming off, or not quite on yet */
  readonly slack: [Slack | null, Slack | null, Slack | null, Slack | null] = [null, null, null, null]
  /** Somewhere any of this happens */
  here = false
  /** A hand that is pulling at its owner, so it is not picking anything up */
  readonly pulling = [false, false]
  /** A hand that is pulling at somebody else, and on a flat screen, whether there is anybody there to be pulled at */
  readonly theirs = [false, false]; quarry = false
  /** Arms of theirs that something else has seen to: a long fall in Colossal, or one of the curses. They cannot be pulled off, or pulled with. */
  bare: Torn = 0
  /** On a flat screen, where F has other things to do: there is an arm or a head for it to pick up or put down, and that comes first */
  reaching = false
  /** Whoever had the last piece off them, for the blame */
  by = ''
  /** Milliseconds: they are in bits until then */
  outUntil = 0
  /** Things that came off a moment ago and have to be taken away before they can go back on */
  readonly fresh = new Set<string>()
  /** How far the view is from the neck it belongs on, and how it has been turned */
  readonly away = new Vector3(); readonly neck = new Quaternion(); turned = false
  /** Which way the rest of them is facing, on a flat screen, while the head is somewhere else */
  yaw: number | null = null
  /** Where each of their four hands is, for whatever is in it */
  readonly hands = SOCKETS.map(() => new Vector3()); readonly turns = SOCKETS.map(() => new Quaternion())
  /** Gunner's arm has gone off: from here, that way. Whoever does the sums for guns in this place does these as well. */
  readonly blasts: { from: Vector3; turn: Quaternion }[] = []
  revision = 0
  private readonly listeners = new Set<() => void>()
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  changed() { this.revision++; this.listeners.forEach(l => l()) }
  /** Shoulders with nothing on them, in the bits everything else already understands */
  get gone(): Torn { return this.here ? ARM_NAMES.reduce((torn, name, i) => this.arms[i] ? torn : tear(torn, name), 0) : 0 }
  /** The same, and the ones with something else on them: there is no arm of theirs to draw */
  get hidden(): Torn { return this.here ? ARM_NAMES.reduce((torn, name, i) => this.arms[i] === 'own' ? torn : tear(torn, name), 0) : 0 }
  /** On a flat screen, whichever hand there is */
  get flat(): 0 | 1 { return isTorn(this.gone | this.bare, 'right-arm') ? 0 : 1 }
  /** Whether there is anything on that shoulder that works */
  has(side: 0 | 1) { return !!this.arms[side] && !isTorn(this.bare, ARM_NAMES[side]) }
  /** Wearing something with a trigger, or being a hand on the floor: on a flat screen that click is spoken for, and it is not a punch */
  get armed() { return this.here && (!!this.crawl || this.arms.some(s => s && s !== 'own' && s.kind !== 'arm' && s.kind !== 'wing')) }
  /** Both triggers, and they are wings. Either grip, and they are only hands again. */
  jets = false
  /** Holding them down while they are: that is a good deal of noise, and a good deal of speed */
  burning = false
  /** One of those in that shoulder, and nothing wrong with it, whether it is open or not */
  wears(side: 0 | 1) { const s = this.arms[side]; return this.here && !!s && s !== 'own' && s.kind === 'wing' && !this.slack[side] }
  /** And open, so that there is something to fly on */
  sails(side: 0 | 1) { return this.jets && this.wears(side) }
  /** One in each, which is how many it takes */
  get winged() { return this.sails(0) && this.sails(1) && !this.out && !this.outUntil }
  /** On a flat screen, how far out they are being held, 0 to 1, and what the mouse is asking of them (src/lib/cloudWings.ts) */
  readonly spread = { k: 0, pitch: 0, bank: 0 }
  /** Whether there is something at both hips to stand on */
  get canStand() { return !!this.arms[2] && !!this.arms[3] }
  /** Whether they are standing on them */
  get walks() { return this.here && this.up && this.canStand && !this.outUntil }
  /** How much of what they are standing on was made for it, 0 to 1 */
  get stock() { return [2, 3].reduce((n, i) => { const s = this.arms[i]; return n + (s && s !== 'own' && isGraft(s.kind) ? 0.5 : 0) }, 0) }
  /** Metres up in the air that puts them */
  get stilts() { return this.walks ? 0.42 + this.stock * 0.4 : 0 }
  /** How many times as fast as anybody else they are, for what they have got on */
  get pace() { return this.here ? this.arms.reduce((n: number, s) => n + (s && s !== 'own' ? s.kind === 'longleg' ? 0.3 : s.kind === 'longarm' ? 0.12 : 0 : 0), 1) : 1 }
  /** A hand with a gun in it, or a camera, holds it in close, however long the arm is */
  readonly folded = [false, false]
  /** Whether that hand is on the end of a long one */
  long(side: 0 | 1) { if (this.folded[side]) return false; const s = this.arms[side]; return this.here && !!s && s !== 'own' && isGraft(s.kind) }
  /** Puts a hand where it really is, on the end of a long one: out along the line from their shoulder, in whatever metres they are */
  longer(side: 0 | 1, hand: Vector3, eyes: Vector3, yaw: number) { if (!this.long(side)) return hand; v.set(sideOf(side) * 0.23, -0.24, 0.04).applyAxisAngle(UP, yaw).add(eyes); return hand.sub(v).multiplyScalar(REACH).add(v) }
  /** The view is somewhere the body is not */
  get out() { return !!this.head || !!this.crawl }
  /** An arm only comes off if there is another one to pull it with, and a shoulder always beats a socket round the back */
  canLose(socket: Socket) { return socket > 1 ? !!this.arms[socket] : this.has(socket as 0 | 1) && this.has(socket ? 0 : 1) }
  /** Somewhere to put one of those. Nobody has ever got a wing to stay in round the back. */
  open(kind: LimbKind = 'arm'): Socket | null { return SOCKETS.find(i => !this.arms[i] && (kind !== 'wing' || i < 2)) ?? null }
  told(look: Quaternion): LimbNews | undefined {
    if (this.outUntil) return { arms: ['own', 'own', '', ''], out: true }
    if (!this.here || !this.head && !this.back && !this.crawl && this.slack.every(s => !s) && this.arms.every((s, i) => codeOf(s) === (i < 2 ? 'own' : ''))) return undefined
    const round = (n: number) => Math.round(n * 100) / 100
    const cuts = this.arms.map(s => s && s !== 'own' && s.cut || '')
    return { arms: this.arms.map(codeOf) as LimbNews['arms'], ...(cuts.some(c => c) && { cuts: cuts as LimbNews['cuts'] }), ...(this.head && { head: this.head.id, look: [round(look.x), round(look.y), round(look.z), round(look.w)] as Quad }), ...(this.back && { back: true as const }), ...(this.crawl && { crawl: this.crawl }), ...(this.on && { on: this.on }), ...(this.walks && { legs: this.runner.crawl + 1 }), ...pulls(this.slack) }
  }
  /** Everything of their own, back where it belongs */
  whole() { this.arms = ['own', 'own', null, null]; this.lost[0] = this.lost[1] = null; this.head = null; this.back = false; this.crawl = null; this.on = 0; this.jets = this.burning = false; this.up = false; this.runner.reset(); this.slack.fill(null); this.fresh.clear(); this.level(); this.changed() }
  level() { this.away.set(0, 0, 0); this.neck.identity(); this.turned = false; this.yaw = null }
}
export const limbs = new Limbs()
/** Where the player is, whatever their head is up to. Anything that hunts, hits, buys or carries wants this and not the camera. */
export const eyesOf = (camera: Camera, out: Vector3) => camera.getWorldPosition(out).sub(limbs.away)
/** And which way they are facing */
export const bodyLook = (camera: Camera, out: Quaternion) => limbs.yaw !== null ? out.setFromAxisAngle(UP, limbs.yaw) : limbs.turned ? camera.getWorldQuaternion(out).premultiply(q.copy(limbs.neck).invert()) : camera.getWorldQuaternion(out)
