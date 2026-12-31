import { SCRAPES, TO_BONE } from './grinding'
import { isVenue, onOffer, spawnsOf, startingPlaces, VENUE_IDS, type Venue } from './mall'
import { readBeast, type Beast } from './beasts'
import { BLOW } from './beating'
import { isPart, type Part } from './duel'

/**
 * BE THE MONSTER. One player's game keeps the time and the score for the room and tells everybody else, the same way the
 * goose and the cargo ship's monsters are run. If that player leaves, whoever takes over carries on from the last thing they
 * heard. Each survivor's own game decides what has been done to them, so nobody dies twice or for no reason they can see.
 */
export const HUNT_SECONDS = 180, PING_EVERY = 30, PING_SHOWS = 5, RESULT_SECONDS = 8, BTM_REWARD = 100
/** How long everybody has to change their minds, from the first vote */
export const COUNTDOWN = 10
/** What the last one standing has to last, once there is only one */
export const OVERTIME = 30
/** Seconds missing from the room before somebody counts as gone */
const GONE_AFTER = 5
/** More than a room ever holds, and no more than there are places to start in either map */
const MOST = 24

export type Winner = 'survivors' | 'monster' | /** Nobody: it was called off, or it was only somebody having a look round */ 'nobody'
export interface Match {
  /** Which match this is. Goes up. */
  n: number
  phase: 'waiting' | 'hunt' | 'over'
  /** Where it is being held */
  venue: Venue
  /** Seconds until this part of it ends. Between matches: until the next one starts, or 0 while nobody has voted. */
  left: number
  monster: string | null
  /** Which of them it turned into: whatever that player had picked */
  beast: Beast
  /** Between matches: who wants to go where. One each, the last one they made. */
  votes: Vote[]
  /** Everybody in it, and where they start, as a place in `spawnsOf` where it is being held */
  roster: [id: string, spawn: number][]
  dead: string[]
  gone: string[]
  winner: Winner | null
  /** How many matches have been finished in this room. One of the stands changes over every time that goes up. */
  rounds: number
  /** Only one of them is left, and the clock has been wound on to suit */
  overtime?: boolean
}
export type Vote = readonly [id: string, venue: Venue]
export const NO_MATCH: Match = { n: 0, phase: 'waiting', venue: 'mall', left: 0, monster: null, beast: 'peanut', votes: [], roster: [], dead: [], gone: [], winner: null, rounds: 0 }

/** How many want to go to each place */
export const tally = (votes: readonly Vote[]) => Object.fromEntries(VENUE_IDS.map(venue => [venue, votes.filter(v => v[1] === venue).length])) as Record<Venue, number>
/** Wherever the most people want to go. Between two that are level, it is the toss of a coin. */
export function outcome(votes: readonly Vote[], random: () => number = Math.random): Venue {
  const count = tally(votes), most = Math.max(...VENUE_IDS.map(v => count[v])), level = VENUE_IDS.filter(v => count[v] === most)
  return votes.length ? level[Math.min(level.length - 1, Math.floor(random() * level.length))] : 'mall'
}

export const inMatch = (m: Match, id: string) => m.roster.some(([who]) => who === id)
/** Still on their feet in there */
export const isUp = (m: Match, id: string) => m.phase === 'hunt' && inMatch(m, id) && !m.dead.includes(id) && !m.gone.includes(id)
export const survivors = (m: Match) => m.roster.map(([id]) => id).filter(id => id !== m.monster)
export const standing = (m: Match) => survivors(m).filter(id => !m.dead.includes(id) && !m.gone.includes(id))
/** One player alone may look round, but there is nobody to beat, so it never pays */
export const isSolo = (m: Match) => m.roster.length < 2

/** Places with a monster of their own: whoever it is there, they are him */
export const KEEPERS: Partial<Record<Venue, Beast>> = { manor: 'guard' }
/** Draws the Monster and puts everybody as far from everybody else, or from it, as the place allows. */
export function startMatch(ids: readonly string[], n: number, random: () => number = Math.random, venue: Venue = 'mall', beastOf: (id: string) => Beast = () => 'peanut', rounds = 0): Match {
  const people = ids.slice(0, MOST)
  // On their own, somebody has an even chance of seeing it from either side
  const picked = people.length > 1 ? Math.min(people.length - 1, Math.floor(random() * people.length)) : random() < 0.5 && people.length ? 0 : null, places = startingPlaces(people.length, picked, venue, random)
  return { ...NO_MATCH, n, rounds, phase: 'hunt', venue, left: HUNT_SECONDS, monster: picked === null ? null : people[picked], beast: picked === null ? 'peanut' : KEEPERS[venue] ?? beastOf(people[picked]), roster: people.map((id, i) => [id, places[i]]) }
}
/** Which ping it is, counting from 1, and whether it is still on screen */
export function pingAt(left: number): { n: number; showing: boolean; next: number } {
  const spent = HUNT_SECONDS - left, n = Math.floor(spent / PING_EVERY)
  return { n, showing: n > 0 && left > 0 && spent - n * PING_EVERY < PING_SHOWS, next: Math.max(0, Math.ceil(PING_EVERY - (spent - n * PING_EVERY))) }
}
/** What somebody on the winning side is owed */
export function owed(m: Match, id: string): number {
  if (m.phase !== 'over' || isSolo(m) || !inMatch(m, id)) return 0
  if (m.winner === 'monster') return id === m.monster ? BTM_REWARD : 0
  return m.winner === 'survivors' && standing(m).includes(id) ? BTM_REWARD : 0
}

/** Runs the match. `present` is everybody on the map right now and whether their own game says they are dead in this one. */
export class Referee {
  private missing = new Map<string, number>()
  match: Match
  constructor(match: Match = NO_MATCH) { this.match = match }
  start(ids: readonly string[], now: number, random?: () => number, venue?: Venue, beastOf?: (id: string) => Beast) {
    if (this.match.phase === 'hunt' || !ids.length) return false
    this.missing.clear()
    this.match = startMatch(ids, Math.max(now, this.match.n + 1), random, venue, beastOf, this.match.rounds)
    return true
  }
  /** Counts somebody's vote, or moves it. The first one starts the clock, and nothing after that stops it but everybody leaving. */
  vote(id: string, venue: Venue) {
    const m = this.match
    // Whoever asks for somewhere that is not on a stand just now is a round behind
    if (!onOffer(venue, m.rounds)) return false
    if (m.phase !== 'waiting' || m.votes.length >= MOST && !m.votes.some(v => v[0] === id)) return false
    if (m.votes.some(v => v[0] === id && v[1] === venue)) return false
    this.match = { ...m, votes: [...m.votes.filter(v => v[0] !== id), [id, venue]], left: m.votes.length ? m.left : COUNTDOWN }
    return true
  }
  update(dt: number, present: ReadonlyMap<string, boolean>, { now = Date.now(), random = Math.random, beastOf }: { now?: number; random?: () => number; beastOf?: (id: string) => Beast } = {}) {
    const m = this.match
    if (m.phase === 'waiting') {
      if (!m.votes.length) return
      // Somebody who has walked out does not get a say in where the rest go
      const votes = m.votes.filter(([id]) => present.has(id)), left = votes.length ? Math.max(0, m.left - dt) : 0
      if (votes.length && left <= 0) { this.start([...present.keys()].sort(), now, random, outcome(votes, random), beastOf); return }
      this.match = { ...m, votes: votes.length === m.votes.length ? m.votes : votes, left }
      return
    }
    if (m.phase === 'over') { const left = m.left - dt; this.match = left > 0 ? { ...m, left } : { ...NO_MATCH, n: m.n, rounds: m.rounds }; return }
    const dead = [...m.dead], gone = [...m.gone]
    for (const [id] of m.roster) {
      if (gone.includes(id)) continue
      if (!present.has(id)) {
        const away = (this.missing.get(id) ?? 0) + dt
        this.missing.set(id, away)
        // Somebody already dead has nothing left to walk out on
        if (away > GONE_AFTER && !dead.includes(id)) gone.push(id)
      } else {
        this.missing.delete(id)
        // Nothing in there can kill the Monster but the button on its own wrist, or its own arm on somebody else
        if (present.get(id) && !dead.includes(id)) dead.push(id)
      }
    }
    const left = Math.max(0, m.left - dt), next: Match = { ...m, left, dead: dead.length === m.dead.length ? m.dead : dead, gone: gone.length === m.gone.length ? m.gone : gone }
    const end = (winner: Winner) => { this.match = { ...next, phase: 'over', left: RESULT_SECONDS, winner, rounds: m.rounds + 1 } }
    if (isSolo(m)) { if (left <= 0 || gone.length || dead.includes(m.monster!)) end('nobody'); else this.match = next; return }
    if (gone.includes(m.monster!)) return end('nobody')
    // It pressed it. Whoever is still about has won.
    if (dead.includes(m.monster!)) return end(standing(next).length ? 'survivors' : 'nobody')
    // Wiping everybody out counts. Everybody getting bored and leaving does not.
    if (!standing(next).length) return end(next.dead.length ? 'monster' : 'nobody')
    if (left <= 0) return end('survivors')
    // Down to one, and it was more: everything goes red, and there is half a minute left whatever the clock said
    this.match = !next.overtime && survivors(m).length > 1 && standing(next).length === 1 ? { ...next, overtime: true, left: OVERTIME } : next
  }
}

// ---- Being pulled apart ------------------------------------------------------------------------
/** Everything that can come off, or open. New ones go on the end: other games count on the order. */
export const LIMBS = ['left-arm', 'right-arm', 'head', 'torso', 'left-eye', 'right-eye', 'belly', 'mouth'] as const
export type Limb = typeof LIMBS[number]
/** What has been torn off somebody, one bit each, in the order of LIMBS */
export type Torn = number
export const tear = (now: Torn, limb: Limb): Torn => now | 1 << LIMBS.indexOf(limb)
export const isTorn = (now: Torn | undefined, limb: Limb) => !!((now ?? 0) & 1 << LIMBS.indexOf(limb))
/** Health each one takes with it. Everything but the head and the middle can go and leave somebody just about alive. */
export const TEAR_DAMAGE: Record<Limb, number> = { 'left-arm': 22, 'right-arm': 22, head: 100, torso: 100, 'left-eye': 10, 'right-eye': 10, belly: 26, mouth: 0 }
/** Seconds each one takes to pull off with one hand. It stretches first. Two hands on the same person are twice as quick. */
export const PULL: Record<Exclude<Limb, 'mouth'>, number> = { 'left-arm': 1.6, 'right-arm': 1.6, head: 6.5, torso: 7, 'left-eye': 2.4, 'right-eye': 2.4, belly: 2.8 }
export const EYES = ['left-eye', 'right-eye'] as const
/** Which eyes somebody can still see out of, their left one first */
export const sees = (torn: Torn | undefined): [boolean, boolean] => [!isTorn(torn, 'left-eye'), !isTorn(torn, 'right-eye')]
/** How much of the usual push somebody has left: all of it, half, or none at all */
export const armsLeft = (torn: Torn) => 2 - Number(isTorn(torn, 'left-arm')) - Number(isTorn(torn, 'right-arm'))

/** What the Monster's game tells the player it has hold of. Only the mouth is ever punched, and it is never held. Anywhere else, they are beaten. */
export interface Maul { n: number; match: number; /** On a beating: which bit of them, and where on it */ part?: Part; at?: Triple; act: 'hold' | 'punch' | 'beat' | 'tear' | /** Dredge's anchor, through the lot of them */ 'crush' | /** Molten's iron hand, while it is hot */ 'melt' | /** One of Coil's claws has shut on them, a long way from the rest of him */ 'snatch' | /** And now they are where he is */ 'snap' | /** The Gantry's wires are on them, and staying on */ 'wire' | /** Gunner, once */ 'blast' | /** Subject-09's saw, which only has to touch them */ 'saw' | /** The Enforcer has them by the head, and has just pulled */ 'rip' | /** The Outlaw's bullet, on whichever wall it has got to by now. `limb` is what was in the way. */ 'slug' | /** Along a wall, by something that has hold of them. `strain` is how far, and 1 is as far as anybody goes at once. */ 'grind'; limb: Limb; /** 0 is its left */ hand: 0 | 1; /** How close it is to coming off, 0 to 1 */ strain: number }
/** What that player's game then tells everybody */
export interface TornOff { n: number; limb: Limb | null; at: [number, number, number]; aim: [number, number, number]; dead: boolean; hand: 0 | 1; /** Not torn: all of them at once, in every direction */ blown?: boolean; /** Not torn either. Runnier, and then bones. */ melted?: boolean; /** Cooked on the end of the Gantry's wires */ fried?: boolean; /** Full of Gunner's buckshot */ shot?: boolean; /** In two, by Subject-09 */ sawn?: boolean; /** By the head, on a tow-hook. The rest of them fell over, and the head is lying about. */ ripped?: boolean; /** They pressed the red button on their own watch */ pressed?: boolean; /** Went under a heap of the Royal Guard's things */ smothered?: boolean; /** Nothing left of them but what was holding them up. The wall has the rest. */ ground?: boolean }
/** What each player says about themselves during a hunt */
export interface HuntState { /** On the Monster: which of its arms somebody has had off it, one bit each, its left first */ lacks?: 1 | 2 | 3; /** On the Royal Knight: he is on the wing */ aloft?: true; /** In Colossal, thrown: 1 on the way, 2 in a heap */ flop?: 1 | 2; match: number; health: number; torn: Torn; dead: boolean; /** Lying in pieces, and not back in the waiting room yet */ burst: boolean; /** On the Monster: how far out each hand is, 0 to 1 */ reach: [number, number]; /** On whoever is held: what each of the Monster's hands has, as a place in LIMBS, and how close that is to coming off */ held: [Held, Held]; /** On the Monster: how far down each hand's thumb, front two fingers and back two fingers are */ curl: [Curl, Curl]; /** Whoever this was went everywhere */ blown?: boolean; /** On Dredge: where the anchor is, while it is off his arm, and which way it is going */ anchor?: Flung; /** Whoever this was has run off their own bones */ melted?: boolean; /** How much of them has been left on a wall, 0 to 1 */ raw?: number; /** On Molten: how hot the iron hand is, 0 to 1 */ hot?: number; /** On Gunner: how far back the pump is, 0 to 1 */ pump?: number; /** On Subject-09: how far out the saw is, 0 to 1, and whether it is on all fours, or on its way up a wall, or over a ceiling. Not there at all while it is only standing up. */ saw?: number; crawl?: 0 | 1 | 2 | 3; /** On Coil: how tight each arm is wound, 0 to 1, and where each claw is while it is off on its own */ wound?: [number, number]; claws?: [Flung | null, Flung | null]; /** Walking about as one of them when nobody drew it: dressed up in a lobby, or changed in the sandbox. And how many times a player's size. */ as?: Beast; tall?: number }
/** Something on the end of a chain or a spring: where, and which way it points */
export interface Flung { at: Triple; aim: Triple }
export type Triple = [number, number, number]
export type Held = [limb: number, strain: number] | null
export type Curl = [thumb: number, front: number, back: number]
/** How far one digit of a hand is curled. The thumb is number 4; the fingers count up from the little one. */
export const curlOf = (curl: Curl, digit: number) => digit === 4 ? curl[0] : digit >= 2 ? curl[1] : curl[2]
/** How stretched a part of somebody is right now and which hand has it, or null when nobody has hold of it */
export function pullOn(hunt: Pick<HuntState, 'held'> | undefined, limb: Limb): { hand: 0 | 1; strain: number } | null {
  const which = LIMBS.indexOf(limb)
  for (const hand of [0, 1] as const) { const h = hunt?.held[hand]; if (h && h[0] === which) return { hand, strain: h[1] } }
  return null
}

const isTriple = (value: unknown): value is [number, number, number] => Array.isArray(value) && value.length === 3 && value.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1000)
const whole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0
const names = (value: unknown, most: number): string[] | null => Array.isArray(value) && value.length <= most && value.every(v => typeof v === 'string' && v.length <= 64) ? value as string[] : null
const share = (n: unknown) => Math.min(1, Math.max(0, Number(n) || 0))
const limbOf = (value: unknown) => LIMBS.find(l => l === value)
export function readMatch(value: unknown): Match | null {
  const v = value as Partial<Match> | null | undefined
  if (!v || !whole(v.n) || !['waiting', 'hunt', 'over'].includes(v.phase as string) || typeof v.left !== 'number' || !(v.left >= 0 && v.left <= HUNT_SECONDS)) return null
  // Somebody whose game is older than the other maps only ever means the mall
  const venue: Venue = isVenue(v.venue) ? v.venue : 'mall', spots = spawnsOf(venue).length, dead = names(v.dead, spots), gone = names(v.gone, spots)
  if (!dead || !gone || !Array.isArray(v.roster) || v.roster.length > spots || !v.roster.every(r => Array.isArray(r) && r.length === 2 && typeof r[0] === 'string' && r[0].length <= 64 && whole(r[1]) && r[1] < spots)) return null
  const votes = Array.isArray(v.votes) ? v.votes.slice(0, MOST).filter((o): o is Vote => Array.isArray(o) && typeof o[0] === 'string' && o[0].length <= 64 && isVenue(o[1])).map(([id, to]): Vote => [id, to]) : []
  const monster = typeof v.monster === 'string' && v.roster.some(([id]) => id === v.monster) ? v.monster : null
  return { n: v.n, phase: v.phase!, venue, left: v.left, monster, beast: readBeast(v.beast), votes, roster: v.roster, dead, gone, winner: (['survivors', 'monster', 'nobody'] as const).find(w => w === v.winner) ?? null, rounds: whole(v.rounds) ? v.rounds : 0, ...(v.overtime === true && { overtime: true }) }
}
export function readMaul(value: unknown): Maul | null {
  const v = value as Partial<Maul> | null | undefined, limb = limbOf(v?.limb)
  return v && limb && whole(v.n) && whole(v.match) && (v.act === 'beat' ? limb === 'torso' && isPart(v.part) && isTriple(v.at) && v.at.every(n => Math.abs(n) < 1) : v.act === 'crush' || v.act === 'melt' || v.act === 'snatch' || v.act === 'snap' || v.act === 'wire' || v.act === 'blast' || v.act === 'saw' || v.act === 'grind' ? limb === 'torso' : v.act === 'rip' ? limb === 'head' : v.act === 'slug' ? limb === 'torso' || limb === 'head' || limb === 'left-arm' || limb === 'right-arm' : v.act === 'punch' ? limb === 'mouth' : (v.act === 'hold' || v.act === 'tear') && limb !== 'mouth') && (v.hand === 0 || v.hand === 1) ? { n: v.n, match: v.match, act: v.act!, limb, hand: v.hand, strain: share(v.strain), ...(v.act === 'beat' && { part: v.part, at: v.at }) } : null
}
export function readTornOff(value: unknown): TornOff | null {
  const v = value as Partial<TornOff> | null | undefined, limb = v?.limb === null ? null : limbOf(v?.limb)
  return v && limb !== undefined && whole(v.n) && isTriple(v.at) && isTriple(v.aim) && (v.hand === 0 || v.hand === 1) ? { n: v.n, limb, at: v.at, aim: v.aim, dead: v.dead === true, hand: v.hand, ...(v.blown === true && { blown: true }), ...(v.melted === true && { melted: true }), ...(v.fried === true && { fried: true }), ...(v.shot === true && { shot: true }), ...(v.sawn === true && { sawn: true }), ...(v.ripped === true && { ripped: true }), ...(v.pressed === true && { pressed: true }), ...(v.smothered === true && { smothered: true }), ...(v.ground === true && { ground: true }) } : null
}
export function readHunt(value: unknown): HuntState | undefined {
  const v = value as Partial<HuntState> | null | undefined
  if (!v || !whole(v.match)) return undefined
  const held = (h: unknown): Held => Array.isArray(h) && whole(h[0]) && h[0] < LIMBS.length ? [h[0], share(h[1])] : null, curl = (c: unknown): Curl => { const at = Array.isArray(c) ? c : []; return [share(at[0]), share(at[1]), share(at[2])] }
  const flung = (f: unknown): Flung | null => { const at = f as Partial<Flung> | null | undefined; return at && isTriple(at.at) && isTriple(at.aim) ? { at: at.at, aim: at.aim } : null }, anchor = flung(v.anchor), claws: [Flung | null, Flung | null] = Array.isArray(v.claws) ? [flung(v.claws[0]), flung(v.claws[1])] : [null, null]
  return { match: v.match, health: Math.min(100, Math.max(0, Number(v.health) || 0)), torn: whole(v.torn) && v.torn < 1 << LIMBS.length ? v.torn : 0, dead: v.dead === true, burst: v.burst === true, reach: [share(v.reach?.[0]), share(v.reach?.[1])], held: [held(v.held?.[0]), held(v.held?.[1])], curl: [curl(v.curl?.[0]), curl(v.curl?.[1])], ...(v.blown === true && { blown: true }), ...(anchor && { anchor }), ...(v.melted === true && { melted: true }), ...(share(v.raw) > 0 && { raw: share(v.raw) }), ...(share(v.hot) > 0 && { hot: share(v.hot) }), ...(share(v.pump) > 0 && { pump: share(v.pump) }), ...(share(v.saw) > 0 && { saw: share(v.saw) }), ...((v.crawl === 1 || v.crawl === 2 || v.crawl === 3) && { crawl: v.crawl }), ...(Array.isArray(v.wound) && { wound: [share(v.wound[0]), share(v.wound[1])] as [number, number] }), ...((claws[0] || claws[1]) && { claws }), ...((v.lacks === 1 || v.lacks === 2 || v.lacks === 3) && { lacks: v.lacks }), ...(v.aloft === true && { aloft: true as const }), ...((v.flop === 1 || v.flop === 2) && { flop: v.flop }), ...(typeof v.as === 'string' && readBeast(v.as) === v.as && { as: v.as as Beast, tall: Math.min(4, Math.max(0.5, Number(v.tall) || 1)) }) }
}

/** Decides whether what the Monster says it did can be believed. One of these belongs to each survivor. */
export class Victim {
  health = 100
  torn: Torn = 0
  dead = false
  /** By an anchor, into pieces */
  blown = false
  /** By an iron hand */
  melted = false
  /** By a lot of volts, or by a lot of lead */
  fried = false
  shot = false
  /** By the Outlaw, off however many walls */
  drilled = false
  /** By a saw */
  sawn = false
  /** By the head */
  ripped = false
  /** By their own finger */
  pressed = false
  /** Under too many of the Guard's things at once */
  smothered = false
  /** Down to the bone, and how far down they have got: 0 to 1 */
  ground = false; raw = 0; private scraped = -Infinity
  /** When the Gantry's wires first took, and until when unless he says so again */
  private latched: { since: number; until: number } | null = null
  /** Until then no claw can get hold of them again */
  private slippery = 0
  /** Which of Coil's claws has them, since when, and until when unless he says so again */
  private caught: { hand: 0 | 1; since: number; until: number } | null = null
  /** Milliseconds: safe from being grabbed until then */
  graceUntil = 0
  /** What each of its hands has, since when, and until when unless it says so again */
  private grips: [Grip | null, Grip | null] = [null, null]
  private last = -1; private punched = -Infinity; private beaten = -Infinity; private slugged = -Infinity
  get up() { return !this.dead }
  /** How far through being cooked they are, 0 to 1 */
  frying(now: number) { return !this.dead && this.latched && now < this.latched.until ? Math.min(1, (now - this.latched.since) / FRIES_IN) : 0 }
  held(now: number) { return !this.dead && (this.snatched(now) !== null || this.grips.some(g => g && now < g.until)) }
  /** The claw they are on the end of */
  snatched(now: number): 0 | 1 | null { return !this.dead && this.caught && now < this.caught.until ? this.caught.hand : null }
  /** What each hand has hold of right now */
  holding(now: number): [Held, Held] {
    const [a, b] = this.grips.map((g): Held => g && !this.dead && now < g.until ? [LIMBS.indexOf(g.limb), g.strain] : null)
    return [a, b]
  }
  /** Somebody has put that back on */
  mend(limb: Limb) { this.torn &= ~(1 << LIMBS.indexOf(limb)) }
  /** Everything of theirs that is being pulled on, one bit each */
  pulled(now: number): Torn { return this.holding(now).reduce<Torn>((bits, h) => h ? bits | 1 << h[0] : bits, 0) }
  /** The red button. There is no arguing with it, and no doing it twice. */
  selfDestruct() { if (this.dead) return false; this.dead = this.blown = this.pressed = true; this.health = 0; this.grips = [null, null]; this.caught = this.latched = null; return true }
  /** Gives back what happened: nothing, being held, a smack in the mouth, or a piece coming off */
  take({ n, act, limb, hand, strain, part = 'chest' }: Maul, now: number, metres: number, { strength = 1, anchor = Infinity, clock = false }: { /** A head that comes off is six seconds, and not the end of them. Somebody else is counting. */ clock?: boolean; /** How much quicker than usual this one pulls */ strength?: number; /** Metres from them to where the anchor, or the claw, or the hot hand was last seen */ anchor?: number } = {}): 'nothing' | 'held' | 'hurt' | 'torn' | 'crushed' | 'melted' | 'live' | 'fried' | 'shot' | 'sawn' | 'ripped' | 'ground' {
    if (this.dead || n <= this.last || (act === 'crush' || act === 'snatch' ? anchor > CRUSH_REACH : act === 'melt' ? anchor > TOUCH : act === 'saw' ? anchor > SAW_REACH : act === 'slug' ? anchor > SLUG_REACH || now - this.slugged < 400 : act === 'wire' ? metres > WIRE_REACH + 1.6 : act === 'blast' ? metres > SHELL_REACH + 3 : metres > (act === 'rip' ? 8 : 5.5))) return 'nothing'
    this.last = n
    if (act === 'crush') { this.dead = this.blown = true; this.health = 0; this.grips = [null, null]; return 'crushed' }
    if (act === 'melt') { this.dead = this.melted = true; this.health = 0; this.grips = [null, null]; this.caught = null; return 'melted' }
    if (act === 'blast') { this.dead = this.shot = true; this.health = 0; this.grips = [null, null]; this.caught = this.latched = null; return 'shot' }
    if (act === 'saw') { this.dead = this.sawn = true; this.health = 0; this.torn = tear(this.torn, 'torso'); this.grips = [null, null]; this.caught = this.latched = null; return 'sawn' }
    if (act === 'slug') {
      // Said three times over, and it only went through them the once. What it did depends on how many walls ago it was new.
      this.slugged = now; const arm = limb === 'left-arm' || limb === 'right-arm', there = !isTorn(this.torn, limb)
      this.health = Math.max(0, this.health - SLUG_HURTS * (limb === 'head' ? 2 : arm ? 0.5 : 1) * Math.max(0.5, strain)); this.dead = this.health <= 0
      if (there && (arm || limb === 'head' && this.dead)) this.torn = tear(this.torn, limb)
      if (!this.dead) { if (arm) this.grips = this.grips.map(g => g?.limb === limb ? null : g) as [Grip | null, Grip | null]; return arm && there ? 'torn' : 'hurt' }
      this.shot = this.drilled = true; this.grips = [null, null]; this.caught = this.latched = null; return 'shot'
    }
    if (act === 'rip') {
      // Only somebody who was already on the end of that hook, and for long enough to have noticed
      const grip = this.grips[hand]; if (!grip || grip.limb !== 'head' || now > grip.until || now - grip.since < LEAST_HOOKED) return 'nothing'
      this.grips = [null, null]; this.caught = this.latched = null; if (clock) return 'ripped'
      this.dead = this.ripped = true; this.health = 0; this.torn = tear(this.torn, 'head'); return 'ripped'
    }
    if (act === 'wire') {
      const on = this.latched && now < this.latched.until ? this.latched : null
      this.latched = { since: on?.since ?? now, until: now + 420 }
      if (now - this.latched.since < FRIES_IN) return 'live'
      this.dead = this.fried = true; this.health = 0; this.grips = [null, null]; this.latched = null
      return 'fried'
    }
    if (act === 'snatch') {
      const same = this.caught && this.caught.hand === hand && now < this.caught.until ? this.caught : null
      // Nobody is reeled in for ever, whatever his game says about it
      if (same && now - same.since > MOST_REEL) { this.caught = null; this.slippery = now + 1500 }
      if (now < this.slippery) return 'nothing'
      this.caught = { hand, since: same?.since ?? now, until: now + 700 }; this.grips = [null, null]
      return 'held'
    }
    if (act === 'snap') {
      // Only somebody who was on the end of it to begin with
      if (this.snatched(now) === null) return 'nothing'
      this.torn = tear(this.torn, 'torso'); this.dead = true; this.health = 0; this.caught = null
      return 'torn'
    }
    if (act === 'grind') {
      // However fast it says it is going, there is only so much of anybody comes off at once
      if (now - this.scraped < 60) return 'nothing'
      this.scraped = now; this.raw = Math.min(1, this.raw + strain * SCRAPES.most / TO_BONE); this.health = Math.max(1, Math.min(this.health, 100 * (1 - this.raw)))
      if (this.raw < 1) return 'hurt'
      this.dead = this.ground = true; this.health = 0; this.grips = [null, null]; this.caught = this.latched = null; return 'ground'
    }
    if (act === 'beat') {
      if (now - this.beaten < 280) return 'nothing'
      this.beaten = now; this.health = Math.max(0, this.health - BLOW[part] * (0.6 + 0.4 * strain)); this.dead = this.health <= 0; if (this.dead) this.grips = [null, null]
      return 'hurt'
    }
    if (act === 'punch') {
      if (now - this.punched < 450) return 'nothing'
      this.punched = now
      // It hurts, and it is not pretty, but nobody dies of it
      if (isTorn(this.torn, 'mouth')) return 'hurt'
      this.torn = tear(this.torn, 'mouth')
      return 'torn'
    }
    if (limb === 'mouth' || now < this.graceUntil || isTorn(this.torn, limb)) return 'nothing'
    const grip = this.grips[hand], still = grip && grip.limb === limb && now < grip.until ? grip : null, least = PULL[limb] * 1000 / 2 / strength
    if (act === 'hold') {
      const since = still?.since ?? now
      // However hard it says it is pulling, nothing stretches faster than two hands could do it
      this.grips[hand] = { limb, since, until: now + 800, strain: Math.min(strain, (now - since) / least) }
      return 'held'
    }
    // It has to have been held, and stretched, for about as long as that takes. Packets do not always arrive evenly.
    if (!still || now - still.since < least * 0.85) return 'nothing'
    this.grips = [null, null]; if (clock && limb === 'head') return 'torn'
    this.torn = tear(this.torn, limb)
    this.health = Math.max(0, this.health - TEAR_DAMAGE[limb]); this.dead = this.health <= 0
    // Long enough to get away with what they have left
    this.graceUntil = now + 2200
    return 'torn'
  }
}
/** Milliseconds of contact the Gantry needs, and how far his wires go */
export const FRIES_IN = 1500, WIRE_REACH = 4.6
/** Metres Gunner's buckshot is worth anything over */
export const SHELL_REACH = 240
/** What one of the Outlaw's does to somebody in the middle, straight out of the barrel, and how near them it has to have gone, by everybody's account */
export const SLUG_HURTS = 110, SLUG_REACH = 2.6
/** How near the anchor has to have been. It is quick, and what everybody hears about it is always a moment old. */
const CRUSH_REACH = 4.5
/** Metres from somebody's eyes to an iron hand that is on them somewhere. Everybody's idea of where it is runs a little late. */
const TOUCH = 2.6
/** The same to the hand the saw is on the end of. It is a metre long, it runs at fourteen metres a second, and what anybody hears of that is a moment old. */
const SAW_REACH = 5.6
/** Milliseconds a hook has to have been in somebody before it can take anything with it. What is said gets here a moment late, but it is all as late as each other. */
export const LEAST_HOOKED = 120
/** Milliseconds a claw can have hold of somebody for before they come off it */
const MOST_REEL = 4500
interface Grip { limb: Limb; since: number; until: number; strain: number }
