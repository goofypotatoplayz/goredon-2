import { MOODS, type Mood } from './bobWalk'
import { LIMBS, type Limb, type Torn, type Triple } from './btm'
import { OUTFITS, type Outfit } from './cosmetics'
import { readMini, type MiniPlay } from './colossal'
import { readNutNews, type NutNews } from './nutNews'
import { readManorNews, type ManorNews } from './manorNews'
import { readWaveNews, type WaveNews } from './shades'
import { readParcelNews, type ParcelNews } from './parcelNews'
import { readSkyNews, type SkyNews } from './skyNews'
import { isPart, type Part } from './duel'
import { readCupNews, type CupNews } from './lastCall'
import { STATIONS } from './radio'
import { SLUG } from './sixgun'
import { MONSTER_KINDS } from './monster'
import { isNut, whose, type Victim } from './whose'

/**
 * Everything players do to each other and to whatever is lying about, as one kind of packet. Whoever does a thing says so once,
 * every other game does the same sums, and whoever did it says where it ended up.
 */
export type Quad = [number, number, number, number]
export const THINGS = ['cup', 'brick', 'spanner', 'can', 'plank', 'bottle', 'tin', 'crate', 'barrel', 'shell', 'boomer', 'fries', 'burger', 'soda', 'tray', 'standee', 'body', 'gordon', 'head', 'arm', 'saw', 'claw', 'shotgun', 'hook', 'glove', 'longarm', 'longleg', 'wing', /** A player's, with the player still in it */ 'noggin'] as const
export type ThingKind = typeof THINGS[number]
export interface ThingNews { id: string; kind: ThingKind; at: Triple; turn: Quad; going: Triple; spin: Triple; /** Whose it was, if it was anybody's */ colour?: string; outfit?: Outfit; torn?: Torn; /** Black, and still smoking */ burnt?: boolean; /** Has not hit the floor, or anything else, since it was made */ live?: boolean; /** On a Gordon: what it does while it is up */ walks?: 'about' | 'lane'; /** On an arm, or a player's head: which of them it belongs to */ who?: string; /** In Colossal: off somebody a tenth of the size */ wee?: true; /** The very one that came off something: ./whose.ts */ cut?: string; /** How much of them has been left on a wall, 0 to 1 */ raw?: number }
/** Two hands, the two extra ones, a loose arm holding itself up, and whatever that has hold of */
export type Grip = 0 | 1 | 2 | 3 | 4 | 5
export interface Trophy { hook: number; limb: 'saw' | 'claw' | 'shotgun' | 'hook' | 'glove'; /** Who put it there */ by: string }
export const HOOK_COUNT = 6, TROPHY_LIMBS = ['saw', 'claw', 'shotgun', 'hook', 'glove'] as const, LIMB_NEWS = ['off', 'on', 'head', 'neck', 'twist', 'hung'] as const
export type BobNews = [id: string, x: number, y: number, z: number, yaw: number, pace: number, mood: Mood]
export const SWITCHES = ['free', 'press', 'saws', 'fan', 'war', 'lane', /** Washes the white room down. It does not stay on. */ 'hose'] as const
export type Switch = typeof SWITCHES[number]
export type Play =
  | CupNews
  /** Has drunk something they mixed themselves. It wears off. */
  | { kind: 'prank' }
  | { kind: 'fx'; what: 'blast' | 'dry' | 'open' | 'home' | 'sparks' | /** The Outlaw's has started going round, or is having six more put in it */ 'twirl' | 'reload'; at: Triple; aim: Triple }
  /** What came out of it: every corner it will ever turn, muzzle first, so that everybody watches the same one */
  | { kind: 'slug'; path: Triple[] }
  | { kind: 'carry'; on: boolean; hand: 0 | 1; going: Triple }
  | { kind: 'add'; things: ThingNews[] }
  | { kind: 'grab'; id: string; hand: Grip }
  | { kind: 'drop'; id: string; at: Triple; turn: Quad; going: Triple; spin: Triple; /** It has stopped, and this is where */ rest: boolean }
  | { kind: 'boom'; id: string; at: Triple }
  | { kind: 'gone'; id: string }
  | { kind: 'clear' }
  /** Something of theirs has come off, or gone back on: where, and which way it went */
  | { kind: 'limb'; what: typeof LIMB_NEWS[number]; at: Triple; aim: Triple }
  /** By a hand, or by a glove, or by a hand that is not attached to anybody */
  | { kind: 'slap'; going: Triple }
  /** They are the Monster, and somebody has hold of an arm of theirs and is pulling. `off` is that it ought to have come away by now. */
  /** It has. It is in that hand. */
  /** Somebody has used an arm that used to be a monster's, on them */
  | { kind: 'armed'; with: Trophy['limb']; n: number; at: Triple; aim: Triple }
  /** Nothing left of them: where the head had got to, if it was not on them, and where they were, if nothing else is going to say so */
  | { kind: 'undone'; at?: Triple; head?: Triple; aim: Triple; by: string }
  /** One of the things in the cargo hold is an arm short, on whichever of its lives this is */
  | { kind: 'robbed'; what: Victim; life: number; /** Left arm, right arm, left leg, right leg */ limb: number }
  /** What is on the wall in the cargo ship's lobby. One when it goes up, and all of them for somebody new. */
  | { kind: 'trophies'; hung: Trophy[] }
  /** Where every Walking Bob has got to, from whichever game does their thinking */
  | { kind: 'walk'; bobs: BobNews[] }
  | { kind: 'smoke'; which: number }
  /** Downtown: a car that has been hit, or a shutter that has been pulled down */
  | { kind: 'alarm'; which: number }
  | { kind: 'gate'; which: number }
  /** One of the doors in the laboratory's ceiling, let go */
  | { kind: 'lock'; which: number }
  | { kind: 'switch'; which: Switch; on: boolean }
  | { kind: 'hit'; hard: number; at: Triple; aim: Triple; how: 'fist' | 'boom' | 'trap' }
  /** Hit, there, that hard: from whoever it was, or from whoever hit a Bob, who does not say much */
  | { kind: 'beaten'; id: string; part: Part; at: Triple; hard: number }
  /** An arm, or a head, has come off a Bob, and this is everything he is missing now */
  | { kind: 'maim'; id: string; torn: Torn; limb: 'left-arm' | 'right-arm' | 'head'; at: Triple; aim: Triple; hand: 0 | 1 }
  /** Where a cart is and what it is doing, from whoever is driving it, or whoever has just had it made */
  /** Somebody, or a Bob, along a wall, and what it left on it. `raw` is how much of a Bob that is altogether. Nobody else needs telling: they know. */
  | { kind: 'grind'; id: string; from: Triple; to: Triple; facing: Triple; raw: number }
  | { kind: 'cart'; id: string; at: Triple; yaw: number; speed: number; steer: number; fresh?: boolean }
  | { kind: 'cart-gone'; id: string }
  /** A monster has picked one up, and which way round; and it has let go, one way or another */
  | { kind: 'cart-lift'; id: string; hand: 0 | 1; turn: number }
  | { kind: 'cart-toss'; id: string; at: Triple; yaw: number; going: Triple; spin: [number, number] }
  /** Somebody in it has been at the radio. 0 is off. */
  | { kind: 'cart-radio'; id: string; on: number }
  /** Which carts are there already? */
  | { kind: 'carts' }
  /** Its horn, which is the only thing on it that has been tested */
  | { kind: 'honk'; id: string }
  /** A monster has killed somebody who was in that one, so that is the lot of them */
  | { kind: 'wreck'; id: string }
  /** Jerry's bus: somebody has pulled the chain on the roof, or been at the boombox. 0 is off. */
  | { kind: 'bus-horn' }
  | { kind: 'boombox'; on: number }
  /** Somebody new, asking what they have missed */
  | { kind: 'hello' }
  /** Something in the Wild West has given: which parts of it (never what they were holding up, because everybody can work that out), where it was hit, which way and how hard, and in which match */
  | { kind: 'ruin'; n: number; parts: number[]; at: Triple; way: Triple; power: number }
  /** Somebody new there, asking what is still up */
  | { kind: 'ruins-please' }
  /** And what is not, a letter to every four parts, and which bridges are up */
  | { kind: 'ruins'; n: number; all: string; up: [boolean, boolean] }
  /** A drawbridge, going one way or the other */
  | { kind: 'hoist'; which: 0 | 1; up: boolean }
  /** Something done to the staff upstairs, or a button in their office, for whoever is running the night */
  | NutNews
  /** Something in the castle that moves, moved; and what the Guard has got under the floor */
  | ManorNews
  | WaveNews
  /** Storms, and crows (lib/skyNews.ts) */
  | SkyNews
  /** DNA in boxes (lib/parcels.ts) */
  | ParcelNews
  /** Everything that only happens in Colossal (lib/colossal.ts) */
  | MiniPlay

const fine = (n: unknown, most = 5000): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < most
const three = (v: unknown, most?: number): v is Triple => Array.isArray(v) && v.length === 3 && v.every(n => fine(n, most))
const four = (v: unknown): v is Quad => Array.isArray(v) && v.length === 4 && v.every(n => fine(n, 1.01)) && Math.abs(Math.hypot(...(v as Quad)) - 1) < 0.05
const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w:.-]{1,80}$/.test(v)
const handOf = (v: unknown): v is 0 | 1 => v === 0 || v === 1
const gripOf = (v: unknown): v is Grip => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 6
const trophyOf = (v: unknown): v is Trophy => { const t = v as Partial<Trophy> | null; return !!t && Number.isInteger(t.hook) && t.hook! >= 0 && t.hook! < HOOK_COUNT && TROPHY_LIMBS.includes(t.limb!) && typeof t.by === 'string' && t.by.length <= 40 }
/** Nothing anybody throws goes faster than this, whatever they say */
const FAST = 60
export function readThing(value: unknown): ThingNews | null {
  const v = value as Partial<ThingNews> | null | undefined
  if (!v || !isId(v.id) || !THINGS.includes(v.kind as ThingKind) || !three(v.at) || !four(v.turn) || !three(v.going, FAST) || !three(v.spin, FAST)) return null
  return { id: v.id, kind: v.kind!, at: v.at, turn: v.turn, going: v.going, spin: v.spin, ...(typeof v.colour === 'string' && /^#[0-9a-f]{6}$/i.test(v.colour) && { colour: v.colour }), ...(v.outfit && OUTFITS.includes(v.outfit) && { outfit: v.outfit }), ...(Number.isInteger(v.torn) && v.torn! >= 0 && v.torn! < 1 << LIMBS.length && { torn: v.torn }), ...(v.burnt === true && { burnt: true }), ...(v.live === true && { live: true }), ...((v.walks === 'about' || v.walks === 'lane') && { walks: v.walks }), ...(isId(v.who) && { who: v.who }), ...(v.wee === true && { wee: true as const }), ...(whose(v.cut) && { cut: v.cut }), ...(typeof v.raw === 'number' && v.raw > 0 && v.raw <= 1 && { raw: v.raw }) }
}
const lengthOf = (path: readonly Triple[]) => path.reduce((n, p, i) => i ? n + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]) : 0, 0)
const oneOf = (v: string) => (MONSTER_KINDS as readonly string[]).includes(v)
export function readPlay(value: unknown): Play | null {
  const v = value as Record<string, unknown> | null | undefined
  if (!v || typeof v !== 'object') return null
  switch (v.kind) {
    case 'cup': return readCupNews(v)
    case 'nut': return readNutNews(v)
    case 'manor': return readManorNews(v)
    case 'wave': return readWaveNews(v)
    case 'sky': return readSkyNews(v)
    case 'dna': return readParcelNews(v)
    case 'prank': return { kind: 'prank' }
    case 'fx': return ['blast', 'dry', 'open', 'home', 'sparks', 'twirl', 'reload'].includes(v.what as string) && three(v.at) && three(v.aim, 2) ? { kind: 'fx', what: v.what as 'blast', at: v.at, aim: v.aim } : null
    case 'slug': return Array.isArray(v.path) && v.path.length > 1 && v.path.length <= SLUG.bounces + 2 && v.path.every((p): p is Triple => three(p, 2000)) && lengthOf(v.path) <= SLUG.reach + 1 ? { kind: 'slug', path: v.path } : null
    case 'carry': return handOf(v.hand) && three(v.going, FAST) ? { kind: 'carry', on: v.on === true, hand: v.hand, going: v.going } : null
    case 'add': { const things = Array.isArray(v.things) ? v.things.slice(0, MOST_AT_ONCE).map(readThing).filter(t => !!t) : []; return things.length ? { kind: 'add', things } : null }
    case 'grab': return isId(v.id) && gripOf(v.hand) ? { kind: 'grab', id: v.id, hand: v.hand } : null
    case 'drop': return isId(v.id) && three(v.at) && four(v.turn) && three(v.going, FAST) && three(v.spin, FAST) ? { kind: 'drop', id: v.id, at: v.at, turn: v.turn, going: v.going, spin: v.spin, rest: v.rest === true } : null
    case 'boom': return isId(v.id) && three(v.at) ? { kind: 'boom', id: v.id, at: v.at } : null
    case 'gone': return isId(v.id) ? { kind: 'gone', id: v.id } : null
    case 'clear': return { kind: 'clear' }
    case 'limb': return LIMB_NEWS.includes(v.what as 'off') && three(v.at) && three(v.aim, 2) ? { kind: 'limb', what: v.what as 'off', at: v.at, aim: v.aim } : null
    case 'slap': return three(v.going, 14) ? { kind: 'slap', going: v.going } : null
    case 'armed': return TROPHY_LIMBS.includes(v.with as 'saw') && Number.isSafeInteger(v.n) && (v.n as number) >= 0 && three(v.at) && three(v.aim, 2) ? { kind: 'armed', with: v.with as 'saw', n: v.n as number, at: v.at, aim: v.aim } : null
    case 'undone': return (three(v.at) || three(v.head)) && three(v.aim, 2) && typeof v.by === 'string' && v.by.length <= 64 ? { kind: 'undone', aim: v.aim, by: v.by, ...(three(v.at) && { at: v.at }), ...(three(v.head) && { head: v.head }) } : null
    case 'robbed': return typeof v.what === 'string' && (oneOf(v.what) || isNut(v.what)) && Number.isInteger(v.life) && (v.life as number) >= 0 && (isNut(v.what) ? [0, 1] : [0, 1, 2, 3]).includes(v.limb as number) ? { kind: 'robbed', what: v.what as Victim, life: v.life as number, limb: v.limb as number } : null
    case 'trophies': { const hung = Array.isArray(v.hung) ? v.hung.slice(0, HOOK_COUNT).filter(trophyOf).map(({ hook, limb, by }) => ({ hook, limb, by })) : []; return hung.length ? { kind: 'trophies', hung } : null }
    case 'walk': { const bobs = Array.isArray(v.bobs) ? v.bobs.slice(0, MOST_AT_ONCE).filter((b): b is BobNews => Array.isArray(b) && b.length === 7 && isId(b[0]) && b.slice(1, 6).every(n => fine(n)) && Math.abs(b[5] as number) < 12 && MOODS.includes(b[6] as Mood)) : []; return bobs.length ? { kind: 'walk', bobs } : null }
    case 'bus-horn': return { kind: 'bus-horn' }
    case 'boombox': return typeof v.on === 'number' && Number.isInteger(v.on) && v.on >= 0 && v.on <= STATIONS ? { kind: 'boombox', on: v.on } : null
    case 'hello': return { kind: 'hello' }
    case 'carts': return { kind: 'carts' }
    case 'cart': return isId(v.id) && three(v.at) && fine(v.yaw, 7) && fine(v.speed, 9) && fine(v.steer, 1.1) ? { kind: 'cart', id: v.id, at: v.at, yaw: v.yaw, speed: v.speed, steer: v.steer, ...(v.fresh === true && { fresh: true }) } : null
    case 'cart-lift': return isId(v.id) && handOf(v.hand) && fine(v.turn, 7) ? { kind: 'cart-lift', id: v.id, hand: v.hand, turn: v.turn } : null
    case 'cart-toss': return isId(v.id) && three(v.at) && fine(v.yaw, 7) && three(v.going, FAST) && Array.isArray(v.spin) && v.spin.length === 2 && v.spin.every(n => fine(n, 9)) ? { kind: 'cart-toss', id: v.id, at: v.at, yaw: v.yaw, going: v.going, spin: v.spin as [number, number] } : null
    case 'cart-radio': return isId(v.id) && typeof v.on === 'number' && Number.isInteger(v.on) && v.on >= 0 && v.on <= STATIONS ? { kind: 'cart-radio', id: v.id, on: v.on } : null
    case 'cart-gone': return isId(v.id) ? { kind: 'cart-gone', id: v.id } : null
    case 'honk': return isId(v.id) ? { kind: 'honk', id: v.id } : null
    case 'wreck': return isId(v.id) ? { kind: 'wreck', id: v.id } : null
    case 'beaten': return isId(v.id) && isPart(v.part) && three(v.at, 1) && fine(v.hard, 1.01) && v.hard >= 0 ? { kind: 'beaten', id: v.id, part: v.part, at: v.at, hard: v.hard } : null
    case 'grind': return isId(v.id) && three(v.from) && three(v.to) && Math.hypot(...v.from.map((n, i) => n - (v.to as Triple)[i])) < 3 && three(v.facing, 1.01) && fine(v.raw, 1.01) && v.raw >= 0 ? { kind: 'grind', id: v.id, from: v.from, to: v.to, facing: v.facing, raw: v.raw } : null
    case 'maim': return isId(v.id) && Number.isInteger(v.torn) && (v.torn as number) > 0 && (v.torn as number) < 1 << LIMBS.length && ['left-arm', 'right-arm', 'head'].includes(v.limb as Limb) && three(v.at) && three(v.aim, 2) && handOf(v.hand) ? { kind: 'maim', id: v.id, torn: v.torn as Torn, limb: v.limb as 'head', at: v.at, aim: v.aim, hand: v.hand } : null
    case 'smoke': return v.which === 0 || v.which === 1 ? { kind: 'smoke', which: v.which } : null
    case 'alarm': return Number.isInteger(v.which) && (v.which as number) >= 0 && (v.which as number) < 48 ? { kind: 'alarm', which: v.which as number } : null
    case 'gate': return Number.isInteger(v.which) && (v.which as number) >= 0 && (v.which as number) < 8 ? { kind: 'gate', which: v.which as number } : null
    case 'lock': return Number.isInteger(v.which) && (v.which as number) >= 0 && (v.which as number) < 8 ? { kind: 'lock', which: v.which as number } : null
    case 'switch': return SWITCHES.includes(v.which as Switch) ? { kind: 'switch', which: v.which as Switch, on: v.on === true } : null
    case 'hit': return fine(v.hard, 200) && v.hard >= 0 && three(v.at) && three(v.aim, 2) && ['fist', 'boom', 'trap'].includes(v.how as string) ? { kind: 'hit', hard: v.hard, at: v.at, aim: v.aim, how: v.how as 'fist' } : null
    case 'ruin': { const { n, parts, at, way, power } = v; return Number.isSafeInteger(n) && (n as number) >= 0 && Array.isArray(parts) && parts.length > 0 && parts.length <= MOST_FALLEN && parts.every(p => Number.isInteger(p) && p > 0 && p < MOST_PARTS) && three(at) && three(way, 2) && fine(power, 20) && power > 0 ? { kind: 'ruin', n: n as number, parts: parts as number[], at, way, power } : null }
    case 'ruins-please': return { kind: 'ruins-please' }
    case 'ruins': { const { n, all, up } = v; return Number.isSafeInteger(n) && (n as number) >= 0 && typeof all === 'string' && all.length <= MOST_PARTS / 4 && /^[0-9a-f]*$/.test(all) && Array.isArray(up) && up.length === 2 && up.every(u => typeof u === 'boolean') ? { kind: 'ruins', n: n as number, all, up: up as [boolean, boolean] } : null }
    case 'hoist': return handOf(v.which) && typeof v.up === 'boolean' ? { kind: 'hoist', which: v.which, up: v.up } : null
    default: return readMini(v)
  }
}
export const MOST_AT_ONCE = 60
/** How many parts of a town anybody can knock out with one blow, and how many there could ever be */
export const MOST_FALLEN = 48, MOST_PARTS = 8192
/** Thousandths, to send */
export const brief = (v: { x: number; y: number; z: number }): Triple => [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000]
export const briefTurn = (q: { x: number; y: number; z: number; w: number }): Quad => { const long = Math.hypot(q.x, q.y, q.z, q.w) || 1; return [q.x, q.y, q.z, q.w].map(n => Math.round(n / long * 10000) / 10000) as Quad }
