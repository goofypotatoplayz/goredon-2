import { Quaternion, Vector3 } from 'three'
import { BOARD, Bricks, gapTo, HIGHEST, KINDS, STUDS, TINTS, works, type Brick, type BrickKind, type Quad, type Seat, type Triple } from './colossalBricks'
import { gut, ORGANS, stomach, type Organ } from './colossalGut'
import { BODY, gap as gapFrom, Moving, type Part } from './colossalMoving'
import { HOMES, parked, RIDE, type Ride, type RideKind } from './colossalRides'
import { BIG_SPOTS, HOLE, inHole, ROOM, ROOM_SOLIDS, TINY_SPOTS } from './colossalRoom'
import type { Prompt } from './cargoRun'
import { LIMBS, type Limb, type Torn } from './btm'
import { readHome, type HomeNews } from './colossalHome'
import { readRig, type RigNews } from './brickVehicle'
import { readExtra, type ExtraNews } from './extraNews'
import type { Limp } from './colossalLimp'
import { awayFrom, helm } from './colossalPlane'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, type Solid } from './solids'

/**
 * COLOSSAL. A big room, a green board, and a button that makes people a tenth of the size.
 *
 * Nobody is really made any smaller. Whoever presses the button stays exactly as big as they were, and in their game the room is made
 * ten times bigger round them: that way they walk, jump, reach, hear and see the same as anybody anywhere else, only everything takes
 * ten times as long to get to. So a place in here is either in room metres, which everybody agrees on, or in the metres of whoever is
 * looking, which are `K` times as many. What people say about themselves is always in their own.
 */
export const TEN = 10
export type RipLimb = 'left-arm' | 'right-arm' | 'head'
export interface BrickNews { id: string; kind: BrickKind; tint: number; set?: Seat; at: Triple; turn: Quad; going: Triple; spin: Triple; rest?: boolean; /** Where its motor has been told to go, and how far it has got */ gear?: [to: number, k: number] }
/** Every way there is of not being inside somebody any more */
export const EXITS = ['burp', 'gone', 'digested', 'cut', 'freed', 'cells', 'teeth', 'drove', 'flap', 'chute'] as const
export type Exit = typeof EXITS[number]
/** What somebody small can have in one hand */
export const TOOLS = ['knife', 'gun', 'tack'] as const
export type Tool = typeof TOOLS[number]
/** Everything that goes bang in here */
export const SHOTS = ['gun', 'jet', 'shell'] as const
export type Shot = typeof SHOTS[number]
/** How each sort of plastic robot goes, when it goes */
export const FALLS = ['head', 'spin', 'apart', 'salute'] as const
export type Fall = typeof FALLS[number]
export type CellNews = [n: number, x: number, y: number, z: number, left: number]
export type BotNews = [n: number, x: number, y: number, z: number, yaw: number, left: number, walks: 0 | 1]
/** Something a giant has swallowed that was not a person: a brick, or one of the vehicles, with or without anybody in it */
export type Held = { n: number } & ({ brick: BrickKind; tint: number } | { ride: number })
export type MiniPlay =
  /** How the bedroom is (lib/colossalHome.ts) */
  | HomeNews
  /** Things built out of bricks with somebody at the wheel (lib/brickVehicle.ts), and the toaster, the PC and the blueprints (lib/extraNews.ts) */
  | RigNews | ExtraNews
  /** Where the Roomba has got to, what it is in the middle of, and what is in the bag, from whoever is thinking for it; and somebody has slapped it */
  | { kind: 'vac'; at: [x: number, z: number]; yaw: number; speed: number; mode: number; had: number; bin: [kind: number, tint: number][] }
  | { kind: 'vac-hush' }
  /** Lead, in something big enough to stand it; and that was enough of it */
  | { kind: 'ride-hit'; which: number; hard: number; at: Triple }
  | { kind: 'ride-ruin'; which: number; spin: 1 | -1 }
  /** A whole car, down in one; what is in there by now; how hard somebody is pulling on the teeth; and a car coming back out between them */
  | { kind: 'mini-gulp'; which: number; since: number }
  | { kind: 'mini-holds'; list: Held[] }
  | { kind: 'mini-jaw'; in: string; pull: number }
  | { kind: 'mini-drove'; in: string; which: number; at: Triple; yaw: number }
  /** Something of theirs came off when they landed, and nobody else was to blame */
  | { kind: 'mini-lost'; limb: RipLimb; at: Triple; aim: Triple }
  /** Bricks as they are now, whether anybody had heard of them or not */
  | { kind: 'bricks'; list: BrickNews[] }
  | { kind: 'bricks-please' }
  | { kind: 'brick-moves'; list: [id: string, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number, /** The fastest it has been since the last time anybody was told */ fast: number][]; }
  | { kind: 'brick-break'; ids: string[]; at: Triple; push: Triple }
  | { kind: 'brick-gone'; ids: string[] }
  /** A giant has somebody, or has not; something of theirs has come off; and that is the end of them */
  | { kind: 'mini-grab'; who: string; hand: 0 | 1; on: boolean; /** How long they have been squeezed for, out of how long it takes */ squeeze?: number; /** Let go of: how fast the hand was going, in room metres */ going?: Triple }
  | { kind: 'mini-crush'; who: string }
  | { kind: 'mini-burst'; at: Triple; colour: string }
  | { kind: 'mini-ride'; which: number; at: Triple; yaw: number; lean: [number, number]; speed: number; rotor: number; /** Which way its gun is pointing */ turret?: number }
  | { kind: 'mini-boom'; which: number }
  /** One that is on, being pulled at, and how far out of true it is; and somebody at a lever */
  | { kind: 'brick-pry'; id: string; by: Triple }
  | { kind: 'brick-gear'; id: string; to: number; k: number }
  /** A giant has hold of a car, or has let go of it, and how fast it was going when they did */
  | { kind: 'mini-lift'; which: number; hand: 0 | 1; on: boolean; going?: Triple; spin?: number }
  /** Down it goes. How long whoever is at the bottom has been there, if there is anybody. */
  | { kind: 'mini-eat'; who: string; since: number }
  | { kind: 'mini-sore'; which: number; in: string }
  | { kind: 'mini-out'; how: Exit; in: string }
  /** Somebody small has shot at something, and what was at the other end of it: somebody, or somebody's robot, or a wall */
  | { kind: 'mini-shot'; what: Shot; from: Triple; to: Triple; who?: string; bot?: [of: string, n: number] }
  | { kind: 'mini-stab'; at: Triple; who?: string; bot?: [of: string, n: number] }
  /** A hole in the front of somebody, going by which way up they are, and how much of the way through it is */
  | { kind: 'mini-carve'; who: string; at: Triple; deep: number }
  | { kind: 'mini-organ'; in: string; organ: Organ; hard: number }
  /** A giant has had enough. Everybody out. */
  | { kind: 'mini-felled'; at: Triple; colour: string }
  /** White ones, after whoever is saying so; and somebody else has hit one of them */
  | { kind: 'mini-cells'; in: string; chest: boolean; list: CellNews[] }
  | { kind: 'mini-cell-hit'; of: string; n: number; hard: number }
  /** Plastic robots, from whoever wound them up */
  | { kind: 'mini-bots'; list: BotNews[] }
  | { kind: 'mini-bot-hit'; of: string; n: number; hard: number; push: Triple }
  | { kind: 'mini-bot-down'; n: number; how: Fall; at: Triple; yaw: number; push: Triple }
  | { kind: 'mini-dart'; n: number; from: Triple; to: Triple }
  /** Somebody has turned the radio on, or over, or off, which is nothing */
  | { kind: 'mini-radio'; which: number; on: number }
const fine = (n: unknown, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most, three = (v: unknown, most: number): v is Triple => Array.isArray(v) && v.length === 3 && v.every(n => fine(n, most))
const named = (v: unknown): v is string => typeof v === 'string' && /^[\w:.-]{1,80}$/.test(v), hand = (v: unknown): v is 0 | 1 => v === 0 || v === 1, limbed = (v: unknown): v is RipLimb => v === 'left-arm' || v === 'right-arm' || v === 'head', within = (v: unknown, most: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < most
const turned = (v: unknown): v is Quad => Array.isArray(v) && v.length === 4 && v.every(n => fine(n, 1.01)) && Math.abs(Math.hypot(...v as Quad) - 1) < 0.05
const owned = (v: unknown): v is [string, number] => Array.isArray(v) && v.length === 2 && named(v[0]) && within(v[1], 1e6)
/** Bricks there can be, and how many get talked about at once */
export const MOST_BRICKS = 260, BATCH = 24, FAR = 12
function readBrick(value: unknown): BrickNews | null {
  const b = value as Partial<BrickNews> | null | undefined; if (!b || !named(b.id) || !KINDS.includes(b.kind as BrickKind) || !within(b.tint, TINTS.length) || !three(b.at, FAR) || !turned(b.turn) || !three(b.going, 40) || !three(b.spin, 40)) return null
  const set = Array.isArray(b.set) && b.set.length === 4 && within(b.set[0], STUDS) && within(b.set[1], STUDS) && within(b.set[2], HIGHEST) && within(b.set[3], 4) ? b.set : undefined
  const gear = works(b.kind as BrickKind) && Array.isArray(b.gear) && b.gear.length === 2 && (b.gear[0] === 0 || b.gear[0] === 1) && fine(b.gear[1], 1) && b.gear[1] >= 0 ? b.gear : undefined
  return { id: b.id, kind: b.kind!, tint: b.tint, at: b.at, turn: b.turn, going: b.going, spin: b.spin, ...(set && { set }), ...(b.rest === true && { rest: true }), ...(gear && { gear }) }
}
/** How many things there can be floating about in one stomach */
export const MOST_HELD = 14
const readHeld = (value: unknown): Held | null => { const h = value as { n?: unknown; brick?: unknown; tint?: unknown; ride?: unknown } | null | undefined; if (!h || !within(h.n, 1e6)) return null; if (KINDS.includes(h.brick as BrickKind) && within(h.tint, TINTS.length)) return { n: h.n, brick: h.brick as BrickKind, tint: h.tint }; return within(h.ride, HOMES.length) ? { n: h.n, ride: h.ride } : null }
/** Other people's games send these. Nothing in them is believed until it has been through here. */
export function readMini(v: Record<string, unknown>): MiniPlay | null {
  const ids = (many: unknown) => Array.isArray(many) ? many.slice(0, MOST_BRICKS).filter(named) : []
  switch (v.kind) {
    case 'bricks': { const list = Array.isArray(v.list) ? v.list.slice(0, BATCH).map(readBrick).filter(b => !!b) : []; return list.length ? { kind: 'bricks', list } : null }
    case 'bricks-please': return { kind: 'bricks-please' }
    case 'brick-moves': { const list = Array.isArray(v.list) ? v.list.slice(0, BATCH).filter((b): b is [string, number, number, number, number, number, number, number, number] => Array.isArray(b) && b.length === 9 && fine(b[8], 40) && b[8] >= 0 && named(b[0]) && b.slice(1, 4).every(n => fine(n, FAR)) && turned(b.slice(4, 8))) : []; return list.length ? { kind: 'brick-moves', list } : null }
    case 'brick-break': { const list = ids(v.ids); return list.length && three(v.at, FAR) && three(v.push, 12) ? { kind: 'brick-break', ids: list, at: v.at, push: v.push } : null }
    case 'brick-gone': { const list = ids(v.ids); return list.length ? { kind: 'brick-gone', ids: list } : null }
    case 'mini-grab': return named(v.who) && hand(v.hand) ? { kind: 'mini-grab', who: v.who, hand: v.hand, on: v.on === true, ...(fine(v.squeeze, 1) && v.squeeze > 0 && { squeeze: v.squeeze }), ...(v.on !== true && three(v.going, 9.1) && { going: v.going }) } : null
    case 'mini-crush': return named(v.who) ? { kind: 'mini-crush', who: v.who } : null
    case 'mini-burst': return three(v.at, FAR) && typeof v.colour === 'string' && /^#[0-9a-f]{6}$/i.test(v.colour) ? { kind: 'mini-burst', at: v.at, colour: v.colour } : null
    case 'mini-ride': return within(v.which, HOMES.length) && three(v.at, FAR) && fine(v.yaw, 100) && Array.isArray(v.lean) && v.lean.length === 2 && v.lean.every(n => fine(n, 1.6)) && fine(v.speed, 3) && fine(v.rotor, 1) ? { kind: 'mini-ride', which: v.which, at: v.at, yaw: v.yaw, lean: v.lean as [number, number], speed: v.speed, rotor: v.rotor, ...(fine(v.turret, 7) && { turret: v.turret }) } : null
    case 'mini-boom': return within(v.which, HOMES.length) ? { kind: 'mini-boom', which: v.which } : null
    case 'brick-pry': return named(v.id) && three(v.by, 0.4) ? { kind: 'brick-pry', id: v.id, by: v.by } : null
    case 'brick-gear': return named(v.id) && (v.to === 0 || v.to === 1) && fine(v.k, 1) && v.k >= 0 ? { kind: 'brick-gear', id: v.id, to: v.to, k: v.k } : null
    case 'mini-lift': return within(v.which, HOMES.length) && hand(v.hand) ? { kind: 'mini-lift', which: v.which, hand: v.hand, on: v.on === true, ...(v.on !== true && three(v.going, 9.1) && { going: v.going }), ...(v.on !== true && fine(v.spin, 20) && { spin: v.spin }) } : null
    case 'mini-eat': return named(v.who) && fine(v.since, 7200) && v.since >= 0 ? { kind: 'mini-eat', who: v.who, since: v.since } : null
    case 'mini-sore': return within(v.which, 3) && named(v.in) ? { kind: 'mini-sore', which: v.which, in: v.in } : null
    case 'mini-out': return EXITS.includes(v.how as Exit) && named(v.in) ? { kind: 'mini-out', how: v.how as Exit, in: v.in } : null
    case 'mini-shot': return SHOTS.includes(v.what as Shot) && three(v.from, FAR) && three(v.to, FAR) ? { kind: 'mini-shot', what: v.what as Shot, from: v.from, to: v.to, ...(named(v.who) && { who: v.who }), ...(owned(v.bot) && { bot: v.bot }) } : null
    case 'mini-stab': return three(v.at, FAR) ? { kind: 'mini-stab', at: v.at, ...(named(v.who) && { who: v.who }), ...(owned(v.bot) && { bot: v.bot }) } : null
    case 'mini-carve': return named(v.who) && three(v.at, 0.6) && fine(v.deep, 1) && v.deep >= 0 ? { kind: 'mini-carve', who: v.who, at: v.at, deep: v.deep } : null
    case 'mini-organ': return named(v.in) && ORGANS.includes(v.organ as Organ) && fine(v.hard, 1) && v.hard > 0 ? { kind: 'mini-organ', in: v.in, organ: v.organ as Organ, hard: v.hard } : null
    case 'mini-felled': return three(v.at, FAR) && typeof v.colour === 'string' && /^#[0-9a-f]{6}$/i.test(v.colour) ? { kind: 'mini-felled', at: v.at, colour: v.colour } : null
    case 'mini-cells': { const list = Array.isArray(v.list) ? v.list.slice(0, 8).filter((c): c is CellNews => Array.isArray(c) && c.length === 5 && within(c[0], 1e6) && c.slice(1, 4).every(n => fine(n, 500)) && fine(c[4], 9)) : []; return named(v.in) ? { kind: 'mini-cells', in: v.in, chest: v.chest === true, list } : null }
    case 'mini-cell-hit': return named(v.of) && within(v.n, 1e6) && fine(v.hard, 3) && v.hard > 0 ? { kind: 'mini-cell-hit', of: v.of, n: v.n, hard: v.hard } : null
    case 'mini-bots': { const list = Array.isArray(v.list) ? v.list.slice(0, 8).filter((b): b is BotNews => Array.isArray(b) && b.length === 7 && within(b[0], 1e6) && b.slice(1, 4).every(n => fine(n, FAR)) && fine(b[4], 7) && fine(b[5], 9) && (b[6] === 0 || b[6] === 1)) : []; return { kind: 'mini-bots', list } }
    case 'mini-bot-hit': return named(v.of) && within(v.n, 1e6) && fine(v.hard, 9) && v.hard > 0 && three(v.push, 9.1) ? { kind: 'mini-bot-hit', of: v.of, n: v.n, hard: v.hard, push: v.push } : null
    case 'mini-bot-down': return within(v.n, 1e6) && FALLS.includes(v.how as Fall) && three(v.at, FAR) && fine(v.yaw, 7) && three(v.push, 9.1) ? { kind: 'mini-bot-down', n: v.n, how: v.how as Fall, at: v.at, yaw: v.yaw, push: v.push } : null
    case 'mini-dart': return within(v.n, 1e6) && three(v.from, FAR) && three(v.to, FAR) ? { kind: 'mini-dart', n: v.n, from: v.from, to: v.to } : null
    case 'home': return readHome(v)
    case 'vac': return Array.isArray(v.at) && v.at.length === 2 && v.at.every(n => fine(n, FAR)) && fine(v.yaw, 7) && fine(v.speed, 2) && within(v.mode, 4) && within(v.had, 1e6) && Array.isArray(v.bin) ? { kind: 'vac', at: v.at as [number, number], yaw: v.yaw, speed: v.speed, mode: v.mode, had: v.had, bin: v.bin.slice(0, 18).filter((b): b is [number, number] => Array.isArray(b) && b.length === 2 && within(b[0], KINDS.length) && within(b[1], TINTS.length)) } : null
    case 'vac-hush': return { kind: 'vac-hush' }
    case 'ride-hit': return within(v.which, HOMES.length) && fine(v.hard, 9) && v.hard > 0 && three(v.at, FAR) ? { kind: 'ride-hit', which: v.which, hard: v.hard, at: v.at } : null
    case 'ride-ruin': return within(v.which, HOMES.length) && (v.spin === 1 || v.spin === -1) ? { kind: 'ride-ruin', which: v.which, spin: v.spin } : null
    case 'mini-gulp': return within(v.which, HOMES.length) && fine(v.since, 7200) && v.since >= 0 ? { kind: 'mini-gulp', which: v.which, since: v.since } : null
    case 'mini-holds': { const list = Array.isArray(v.list) ? v.list.slice(0, MOST_HELD).map(readHeld).filter(h => !!h) : []; return { kind: 'mini-holds', list } }
    case 'mini-jaw': return named(v.in) && fine(v.pull, 1) && v.pull >= 0 ? { kind: 'mini-jaw', in: v.in, pull: v.pull } : null
    case 'mini-drove': return named(v.in) && within(v.which, HOMES.length) && three(v.at, FAR) && fine(v.yaw, 7) ? { kind: 'mini-drove', in: v.in, which: v.which, at: v.at, yaw: v.yaw } : null
    case 'mini-lost': return limbed(v.limb) && three(v.at, FAR) && three(v.aim, 2) ? { kind: 'mini-lost', limb: v.limb, at: v.at, aim: v.aim } : null
    case 'mini-radio': return within(v.which, HOMES.length) && within(v.on, 40) ? { kind: 'mini-radio', which: v.which, on: v.on } : null
    default: return readRig(v) ?? readExtra(v)
  }
}
export const toNews = (b: Brick): BrickNews => { const f = (n: number, by = 1e4) => Math.round(n * by) / by, t = (v: Vector3): Triple => [f(v.x), f(v.y), f(v.z)]; return { id: b.id, kind: b.kind, tint: b.tint, at: t(b.at), turn: [f(b.turn.x), f(b.turn.y), f(b.turn.z), f(b.turn.w)], going: t(b.going), spin: t(b.spin), ...(b.set && { set: b.set }), ...(b.rest && { rest: true }), ...(b.gear && { gear: [b.gear.to, f(b.gear.k)] as [number, number] }) } }

// ---- How long a giant has to hold somebody for, how hard, and how fast a brick has to be going
/** Seconds of both grips; metres of pulling before something gives; metres a second for a brick to be the end of somebody */
export const SQUEEZE = 3, FLATTENED = 1.5, /** How near a giant's hand has to be to somebody, or to a brick */ PINCH = 0.13, LIFT = 0.07, /** Metres a second of swing, to break anything */ SWIPE = 1.1, /** Seconds nothing can touch somebody who has just been shrunk */ GRACE = 1.6
/** What a throw is worth to somebody who weighs next to nothing: how much faster than the hand they leave it, how much of that turns into height, and how little there is up there to stop them. All of it in the metres of whoever is flying. */
export const THROW = { more: 3.4, up: 0.36, least: 4.5, most: 84, /** The slowest a hand can be going, in room metres, and still have meant it */ meant: 0.55, /** How much of the usual pull there is on them, and how much of their speed they lose in a second */ falls: 0.4, drag: 0.03 } as const
/** How fast somebody small leaves a giant's hand that was going that fast. Null is only being let go of. */
export function launch(hand: Readonly<Vector3>): Vector3 | null { const fast = hand.length(); if (fast < THROW.meant) return null; const out = hand.clone().multiplyScalar(TEN * THROW.more); out.y += Math.max(THROW.least, Math.hypot(out.x, out.z) * THROW.up) * Math.min(1, fast / 1.4); return out.clampLength(0, THROW.most) }
/** Both grips, all the way down, for as long as it takes. Let go of either and it starts again. */
export class Squeeze { held = 0; step(both: boolean, dt: number): boolean { const was = this.held; this.held = both ? this.held + dt : 0; return was < SQUEEZE && this.held >= SQUEEZE } get share() { return Math.min(1, this.held / SQUEEZE) } }
/** Which bit of somebody the other hand is nearest, going by which way up they are being held */
/** How many of anything somebody small can stand */
export const MOST_HITS = 6
/** How somebody sounds, to somebody who is not their size */
export const sizedVoice = (me: boolean, them: boolean): 'giant' | 'tiny' | 'plain' => me === them ? 'plain' : me ? 'giant' : 'tiny'

// ---- The place itself
const EMPTY = { tiny: false, torn: 0 as Torn, grip: null as null | { squeeze: number }, squeezing: 0, ride: null as null | { which: number; seat: 0 | 1; kind: RideKind }, /** Inside somebody: how much of them has gone, out of all of it; how long they have got; and which bit of whoever it is they are in */ eaten: null as null | { gone: number; left: number; chest: boolean }, /** What a giant has left, out of a hundred, and what somebody small has, out of six */ health: 100, hits: 6, tools: [null, null] as (Tool | null)[], /** On a giant: how many are in their chest, and not to be shown round it */ within: 0, /** Inside the Roomba, and how far round the hinge on the flap has got */ bin: null as null | { pry: number }, /** Walking with a limp */ lame: false, /** What is on, in whatever they are sitting in */ radio: 0, /** How many a giant has in there */ full: 0, prompt: null as null | Prompt }
export type ColossalHud = typeof EMPTY
const listeners = new Set<() => void>()
let hud: ColossalHud = EMPTY
export const colossalHud = { get: () => hud, subscribe: (hear: () => void) => { listeners.add(hear); return () => { listeners.delete(hear) } }, set(next: Partial<ColossalHud>) { if (Object.entries(next).every(([k, v]) => JSON.stringify(hud[k as keyof ColossalHud]) === JSON.stringify(v))) return; hud = { ...hud, ...next }; listeners.forEach(hear => hear()) } }
const v = new Vector3()
export const colossal = {
  /** Metres to a metre of the room, for this player */
  K: 1,
  bricks: new Bricks(ROOM_SOLIDS, [ROOM.x, ROOM.z, ROOM.up]),
  rides: HOMES.map((_, i) => parked(i)) as Ride[],
  torn: 0 as Torn,
  /** And of the ones they have had off themselves, or changed for something else. There is nothing there for a fall to break. */
  off: 0 as Torn,
  /** On somebody small: who has them, in which hand, and what is being pulled and how hard */
  by: null as null | { who: string; hand: 0 | 1 },
  /** On a giant: who they have, and in which hand */
  has: null as null | { who: string; hand: 0 | 1 },
  /** Where each hand of this player is and how fast it is going, in room metres, and whether it is any use */
  hands: [0, 1].map(() => ({ at: new Vector3(), going: new Vector3(), turn: new Quaternion(), on: false })),
  ride: null as null | { which: number; seat: 0 | 1 },
  /** Where they are to be stood once whatever had hold of them has let go, and how fast they were going. In their own metres. */
  out: null as null | { /** Null is wherever they are already */ at: Vector3 | null; going: Vector3 },
  /** Inside somebody: who, how much of them has been digested, and which of the sore places have been hit, and when */
  gut: null as null | { who: string; gone: number; sores: [number, number, number]; /** Got in through the front, with a knife, instead of down the throat */ chest: boolean; /** On the way down, or behind the teeth, or on the way back up: on what, if it has wheels */ way: null | { along: number; fast: number; wait: number; up?: boolean; car?: number }; /** Seconds in there */ been: number; /** Seconds of going blue, before there is nothing there */ ends: number; by: Exit },
  /** On a giant: how much is left of them, and when that last got any less */
  health: 100, struck: 0,
  /** On somebody small: the same, only there is a good deal less of it */
  hits: 6, stung: 0,
  /** What is in each of their hands */
  tools: [null, null] as (Tool | null)[],
  /** Thrown, and not down yet. There is hardly any air at that size. */
  aloft: false,
  /** Nobody is holding any of them up: which way round they are, until they have landed and got over it */
  limp: null as null | Limp,
  /** Until when one leg is not doing what it is told, and how badly */
  lame: 0,
  /** Air going past, or somebody's idea of a push: added to however fast they are going, once, in their own metres. And how fast that is. */
  wind: new Vector3(), speed: new Vector3(),
  /** Where their head is, in room metres */
  at: new Vector3(),
  /** Whatever there is that moves and can be stood on: giants, and anything with a motor in it. Room metres. */
  moving: new Moving(),
  /** What somebody small is on, if that is one of those, and how fast it last took them along, in their own metres */
  on: null as null | Part, momentum: new Vector3(),
  /** Their arms are busy, and are not for walking on */
  busy: false,
  /** Which hands have something in them, or are on their way through something */
  holds: [false, false],
  /** Until when nothing can happen to them, and until when they have no head */
  safe: 0,
  /** Moves this player, and says how big the room is from now on. Filled in by whoever has the player. */
  place: (_at: Vector3, _yaw: number) => {},
  /** Called when everything has just got that many times bigger, or smaller, for whatever is lying about that is not in room metres */
  grew: (_by: number) => {},
  /** Keys, from whoever is listening to those */
  keys: new Set<string>(), asked: new Set<string>(),
  get tiny() { return colossal.K > 1 },
  /** Somewhere to stand, and which way to look */
  spot(tiny: boolean, luck = Math.random): { at: Vector3; yaw: number } {
    if (!tiny) { const [x, z, yaw] = BIG_SPOTS[Math.floor(luck() * BIG_SPOTS.length)]; return { at: new Vector3(x, 0, z), yaw } }
    const from = Math.floor(luck() * TINY_SPOTS.length); for (let i = 0; i < TINY_SPOTS.length; i++) { const [x, z] = TINY_SPOTS[(from + i) % TINY_SPOTS.length]; if (!colossal.bricks.near(x, z).some(s => s.top > BOARD + 0.01 && s.bottom < 0.4 && Math.abs(x - s.x) < s.hx + 0.06 && Math.abs(z - s.z) < s.hz + 0.06)) return { at: new Vector3(x, BOARD, z), yaw: Math.atan2(x, z) } }
    return { at: new Vector3(0, BOARD, 0.4), yaw: 0 }
  },
  /** One size or the other, and somewhere to be it */
  resize(tiny: boolean, now: number) {
    const was = colossal.K; colossal.K = tiny ? TEN : 1; if (was !== colossal.K) colossal.grew(colossal.K / was); colossal.torn = 0; colossal.by = colossal.has = colossal.ride = colossal.out = colossal.gut = colossal.on = null; colossal.momentum.set(0, 0, 0); colossal.safe = now + GRACE * 1000; colossal.aloft = false; colossal.health = 100; colossal.hits = MOST_HITS; colossal.struck = colossal.stung = 0; colossal.limp = null; colossal.lame = 0; colossal.wind.set(0, 0, 0); gut.now = stomach
    const { at, yaw } = colossal.spot(tiny); colossal.place(at.multiplyScalar(colossal.K), yaw); colossalHud.set({ tiny, torn: 0, grip: null, squeezing: 0, ride: null, prompt: null, eaten: null, bin: null, lame: false, health: 100, hits: MOST_HITS })
  },
  /** One size or the other, on the spot: what a watch does, instead of a button. `at` is their feet, in room metres. */
  shift(tiny: boolean, at: Vector3, yaw: number, now: number) {
    const x = Math.min(ROOM.x - 0.35, Math.max(-ROOM.x + 0.35, at.x)), z = Math.min(ROOM.z - 0.35, Math.max(-ROOM.z + 0.35, at.z)), low = tiny ? Math.max(0, solidFloor(v.set(x, at.y, z), at.y + 0.03, colossal.bricks.near(x, z), 0.03)) : 0; colossal.resize(tiny, now)
    colossal.place((tiny ? new Vector3(x, low, z) : clearOf(x, z)).multiplyScalar(colossal.K), yaw)
  },
  arrive() { colossal.K = 1; colossal.bricks.clear(); colossal.rides = HOMES.map((_, i) => parked(i)); colossal.torn = 0; colossal.aloft = false; colossal.limp = null; colossal.lame = 0; colossal.wind.set(0, 0, 0); colossal.health = 100; colossal.hits = MOST_HITS; colossal.struck = colossal.stung = 0; colossal.tools = [null, null]; gut.now = stomach; colossal.by = colossal.has = colossal.ride = colossal.out = colossal.gut = colossal.on = null; colossal.moving.clear(); colossal.momentum.set(0, 0, 0); colossal.busy = false; colossal.asked.clear(); colossalHud.set(EMPTY) },
  rip(limb: Limb) { colossal.torn |= 1 << LIMBS.indexOf(limb); colossalHud.set({ torn: colossal.torn }) },
}
/** Somewhere a whole person can stand, as near there as there is. Nobody grows up inside of a sofa. */
function clearOf(x: number, z: number): Vector3 { const free = (a: number, b: number) => Math.abs(a) < ROOM.x - 0.3 && Math.abs(b) < ROOM.z - 0.3 && !colossal.bricks.near(a, b).some(s => s.top > 0.16 && s.bottom < 1.2 && Math.abs(a - s.x) < (s.yaw ? Math.hypot(s.hx, s.hz) : s.hx) + 0.28 && Math.abs(b - s.z) < (s.yaw ? Math.hypot(s.hx, s.hz) : s.hz) + 0.28); for (let r = 0; r < 4; r += 0.2) for (let k = 0; k < 12; k++) { const a = x + Math.cos(k / 6 * Math.PI) * r, b = z + Math.sin(k / 6 * Math.PI) * r; if (free(a, b)) return new Vector3(a, 0, b) } return new Vector3(BIG_SPOTS[0][0], 0, BIG_SPOTS[0][1]) }
/** Which brick a hand could pick up: loose, and near enough. The nearest, when there are several. */
export function brickNear(at: Vector3, reach = LIFT): Brick | null { let best: Brick | null = null, near = reach; for (const b of colossal.bricks.all.values()) { if (b.set || b.hand !== null) continue; const d = gapTo(b, at); if (d < near) { near = d; best = b } } return best }
/** `seat` is for somebody who wants to get in: with something long, that is only at the one end of it */
export const rideNear = (at: Vector3, reach: number, now: number, seat = false): Ride | null => { let best: Ride | null = null, near = reach; for (const r of colossal.rides) { if (r.gone > now || r.ruin && seat) continue; const d = seat && r.kind === 'plane' ? helm(r, v).distanceTo(at) * 1.6 : awayFrom(r, at); if (d < near) { near = d; best = r } } return best }
export const RIDE_REACH = RIDE.reach
/** The nearest one that is on, and how far a hand is from it */
export function builtNear(at: Vector3, reach: number): Brick | null { let best: Brick | null = null, near = reach; for (const b of colossal.bricks.all.values()) { if (!b.set) continue; const d = gapTo(b, at); if (d < near) { near = d; best = b } } return best }

// ---- What there is to stand on and push off, in the metres of whoever is asking
const big = new Map<Solid, Solid>(); let from = -1, had = 1
/** The same solids, as big as they look */
function around(x: number, z: number): Solid[] { const K = colossal.K, { bricks } = colossal, list = K === 1 ? bricks.near(x, z) : bricks.fixed(x / K, z / K); if (from !== bricks.revision || had !== K) { big.clear(); from = bricks.revision; had = K } if (K === 1) return list as Solid[]; return list.map(s => { let b = big.get(s); if (!b) { b = { ...s, x: s.x * K, z: s.z * K, hx: s.hx * K, hz: s.hz * K, bottom: s.bottom * K, top: s.top * K }; big.set(s, b) } return b }) }
const spot = new Vector3()
export function colossalContact(p: Vector3): Vector3 | null { if (colossal.gut) return gut.now.contact(p); const K = colossal.K; if (K > 1) { const on = colossal.moving.contact(spot.copy(p).divideScalar(K), BODY.hand / K); if (on) return on.normal } if (p.y < 0.12) return new Vector3(0, 1, 0); if (K > 1 && inHole(p.x / K, p.z / K)) return holeWall(p, K); if (Math.abs(p.x) > ROOM.x * K - 0.12) return new Vector3(-Math.sign(p.x), 0, 0); if (Math.abs(p.z) > ROOM.z * K - 0.12) return new Vector3(0, 0, -Math.sign(p.z)); if (p.y > ROOM.up * K - 0.12) return new Vector3(0, -1, 0); return solidContact(p, around(p.x, p.z)) }
export const colossalFloor = (p: Vector3): number => colossal.gut ? gut.now.floor(p) : Math.max(0, solidFloor(p, p.y, around(p.x, p.z)), colossal.K > 1 ? (colossal.moving.floor(spot.copy(p).divideScalar(colossal.K), BODY.step / colossal.K)?.y ?? -Infinity) * colossal.K : -Infinity)
export function collideColossal(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  if (colossal.gut) return gut.now.collide(position, velocity, height, radius, previous)
  const K = colossal.K, x = ROOM.x * K - radius, z = ROOM.z * K - radius; if (K > 1 && throughHole(position, previous, velocity, height, radius, K)) return 0
  position.x = Math.min(x, Math.max(-x, position.x)); position.z = Math.min(z, Math.max(-z, position.z)); if (position.y > ROOM.up * K - height) { position.y = ROOM.up * K - height; velocity.y = Math.min(0, velocity.y) }
  const still = Math.max(0, collideSolids(position, previous, velocity, around(previous.x, previous.z), height, radius).floor); if (K === 1) return still
  spot.copy(position).divideScalar(K); const top = colossal.moving.collide(spot, velocity, height / K, radius / K, BODY.step / K, still / K); position.copy(spot).multiplyScalar(K); return Math.max(still, top * K)
}
/** Somebody small, in the hole in the wall, or in what is on the other side of it. Three boxes, end to end, and they are always in one of them. */
function throughHole(at: Vector3, was: Vector3, going: Vector3, tall: number, r: number, K: number): boolean {
  const { x, z, half, high, deep, den } = HOLE, wall = x * K, back = (x - deep) * K; if (at.x > wall + r) return false
  const lined = Math.abs(at.z - z * K) < half * K - r * 0.9; if (at.x > wall - 0.02 && !(lined && at.y + Math.min(tall, 0.6) < high * K)) return false; if (at.x > back && was.x > wall + r && !lined) return false; if (at.x > back - r && was.x <= back - r + 1e-6 && !lined) { at.x = back - r; going.x = Math.min(0, going.x) }
  const stop = (axis: 'x' | 'z', low: number, up: number) => { if (at[axis] < low) { at[axis] = low; going[axis] = Math.max(0, going[axis]) } else if (at[axis] > up) { at[axis] = up; going[axis] = Math.min(0, going[axis]) } }
  if (at.x > back - r + 1e-6) stop('z', (z - half) * K + r * 0.9, (z + half) * K - r * 0.9); else { stop('x', den.x0 * K + r, wall); stop('z', den.z0 * K + r, den.z1 * K - r) }
  const roof = (at.x > back - r + 1e-6 ? high : den.up) * K; if (at.y + tall > roof) { at.y = Math.max(0, roof - tall); going.y = Math.min(0, going.y) } return true
}
const holeWall = (p: Vector3, K: number): Vector3 | null => { const { x, z, half, high, deep, den } = HOLE, tight = p.x > (x - deep) * K, near = 0.12; if (tight) return Math.abs(p.z - z * K) > half * K - near ? new Vector3(0, 0, -Math.sign(p.z - z * K)) : p.y > high * K - near ? new Vector3(0, -1, 0) : null; if (p.x < den.x0 * K + near) return new Vector3(1, 0, 0); if (p.z < den.z0 * K + near) return new Vector3(0, 0, 1); if (p.z > den.z1 * K - near) return new Vector3(0, 0, -1); return p.y > den.up * K - near ? new Vector3(0, -1, 0) : p.x > (x - deep) * K - near && (Math.abs(p.z - z * K) > half * K || p.y > high * K) ? new Vector3(-1, 0, 0) : null }
/** Something with hold of the wall: the part of the game that does climbing */
export interface Holds { at(hand: number): Readonly<Vector3> | null; shift(hand: number, by: Vector3): void }
const moved = new Vector3(), feeling = new Vector3(), carried = new Vector3()
/**
 * Somebody small, on something that moves: an arm, a deck, a lift. Says how far it has taken them since the last frame, in their own
 * metres, and takes their hands along with it. `dt` is however long it really was, however long that was. A giant who means it can shake them off, and it is a good deal harder with two grips on.
 */
export function colossalCarry(feet: Vector3, holds: Holds, dt: number, shakes: { feet: number; grip: number }): { by: Vector3; flung: Vector3 | null } | null {
  const { moving, K } = colossal; if (K === 1 || colossal.gut || !moving.parts.size || dt <= 0) { colossal.on = null; return null }
  let hung = 0, on: Part | null = null; carried.set(0, 0, 0)
  for (const hand of [0, 1]) { const at = holds.at(hand); if (!at) continue; spot.copy(at).divideScalar(K); const part = touched(spot, (BODY.hand + 0.16) / K); if (!part) continue; moving.through(part, spot, moved).multiplyScalar(K).sub(at as Vector3); holds.shift(hand, moved); carried.add(moved); hung++; on = part }
  if (hung) carried.divideScalar(hung)
  else { spot.copy(feet).divideScalar(K); const part = under(spot, BODY.step / K * 0.6); if (part) { moving.through(part, spot, moved).multiplyScalar(K); carried.copy(moved).sub(feet); on = part } }
  colossal.on = on; if (!on) { colossal.momentum.multiplyScalar(Math.exp(-dt * 30)); return null }
  // How fast over the last tenth of a second or so. News of somebody big comes in lumps, and one lump is not a shake.
  colossal.momentum.lerp(feeling.copy(carried).divideScalar(dt), 1 - Math.exp(-dt * 14)); const fast = feeling.copy(colossal.momentum).length() / K
  if (fast > (hung ? shakes.grip : shakes.feet)) { colossal.on = null; return { by: carried.multiplyScalar(0.4), flung: feeling.multiplyScalar(0.7).setY(feeling.y * 0.7 + 3).clampLength(0, 17).clone() } }
  return { by: carried, flung: null }
}
/** As it was before any of it moved this frame, since that is when somebody was on it */
const before = { at: new Vector3(), turn: new Quaternion() }
function asWas<T>(part: Part, ask: () => T): T { before.at.copy(part.at); before.turn.copy(part.turn); part.at.copy(part.wasAt); part.turn.copy(part.wasTurn); const said = ask(); part.at.copy(before.at); part.turn.copy(before.turn); return said }
const touched = (at: Vector3, reach: number): Part | null => { let best: Part | null = null, near = reach; const out = new Vector3(); for (const part of colossal.moving.parts.values()) { if (part.at.distanceTo(at) > 1.2) continue; const d = asWas(part, () => gapFrom(part, at, out)); if (d < near) { near = d; best = part } } return best }
const under = (feet: Vector3, slack: number): Part | null => { let best: Part | null = null, high = -Infinity; for (const part of colossal.moving.parts.values()) { if (part.at.distanceTo(feet) > 1.2) continue; const y = asWas(part, () => colossal.moving.top(part, feet.x, feet.z)); if (y > high && feet.y < y + slack && feet.y > y - 0.05) { high = y; best = part } } return best }
