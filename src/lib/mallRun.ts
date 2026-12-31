import type { Worn } from './grinding'
import { Quaternion, Vector3 } from 'three'
import { inMatch, LIMBS, NO_MATCH, standing, survivors, Victim, type Curl, type HuntState, type Limb, type Match, type Torn, type Winner } from './btm'
import type { Spot } from './blocks'
import { VENUE_IDS } from './mall'
import type { VoiceKind } from './voice'
import { BEASTS, hooks, latches, runs, slings, type Beast } from './beasts'
import { TrenchGun } from './shotgun'
import { SixGun } from './sixgun'
import { Anchor } from './anchor'
import { SpringArm } from './spring'
import { TowHook } from './towHook'
import { tally, type Vote } from './btm'
import { Runner, type Crawl } from './runner'

export type Role = 'monster' | 'survivor' | /** Dead, late, or between matches */ 'watching'
/** What screens show. Changing it redraws only them. */
export interface MallHud {
  phase: Match['phase']
  /** Which map this one is in, or the last one was */
  venue: Match['venue']
  role: Role
  /** Whole seconds */
  left: number
  health: number
  torn: Torn
  /** The Monster has hold of them */
  held: boolean
  /** What the Monster is pulling on, one bit each, like `torn` */
  pulled: Torn
  /** Between dying and waking up in the waiting room */
  dying: boolean
  /** Counts blows, to flash the screen */
  hurt: number
  alive: number
  prey: number
  pinging: boolean
  nextPing: number
  winner: Winner | null
  /** DNA this player just won, if any */
  won: number
  monster: string | null
  match: number
  /** Whatever the Monster has in its hands, on its own screen */
  grabbing: string | null
  /** How far that has stretched, in thirds */
  stretched: number
  /** Only somebody looking round on their own */
  solo: boolean
  /** Which Monster it is this time */
  beast: Beast
  /** Between matches: how many have voted for each place, in words that only change when they do, and which one this player did */
  votes: string
  mine: Match['venue'] | null
  /** Whole seconds until everybody goes, or 0 while nobody has voted */
  countdown: number
  /** How many matches have been finished here */
  rounds: number
  /** What this player is dressed as, or has been changed into in the sandbox */
  form: Beast | null
  /** What Gunner's gun has to say for itself, while he is being played */
  gun: string
  /** Not a match at all */
  sandbox: boolean
  /** One of them left, and half a minute */
  overtime: boolean
  /** How far down to the bone this player is */
  worn: Worn
}
/** How long somebody lies about in pieces before they wake up in the shop */
export const DYING_MS = 2600
const calm = (): MallHud => ({ phase: 'waiting', venue: 'mall', role: 'watching', left: 0, health: 100, torn: 0, held: false, pulled: 0, dying: false, hurt: 0, alive: 0, prey: 0, pinging: false, nextPing: 0, winner: null, won: 0, monster: null, match: 0, grabbing: null, stretched: 0, solo: false, beast: 'peanut', votes: '', mine: null, countdown: 0, rounds: 0, form: null, gun: '', sandbox: false, overtime: false, worn: 0 })
let hud = calm()
const listeners = new Set<() => void>()
export const mallHud = {
  get: () => hud,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  set(change: Partial<MallHud>) {
    if ((Object.keys(change) as (keyof MallHud)[]).every(key => hud[key] === change[key])) return
    hud = { ...hud, ...change }
    listeners.forEach(listener => listener())
  },
}

export interface Peek { id: string; eye: 0 | 1 }
/** How far out each of somebody's eyes is, their left one first */
export const bulgeOf = (id: string): readonly [number, number] => { const out = (eye: 0 | 1) => mallRun.peek.some(p => p?.id === id && p.eye === eye) ? 1 : 0; return [out(0), out(1)] }
/** This player's part in a match, read every frame by whatever moves them, draws them or tells other games about them. */
export const mallRun = {
  match: NO_MATCH as Match,
  me: '',
  victim: new Victim(),
  /** Milliseconds: they died then, and are still lying there */
  burstUntil: 0,
  /** Where the Monster's hands are, wherever it is being played, for anything hanging out of them */
  hands: [new Vector3(), new Vector3()] as [Vector3, Vector3],
  /** The same for every other monster on this screen, by player, since in the sandbox there can be any number of them */
  grips: new Map<string, [Vector3, Vector3]>(),
  /** Which of those has hold of this player, or had it last */
  holder: null as string | null,
  /** How far out each of this player's own claws is */
  reach: [0, 0] as [number, number],
  /** How far down the thumb, front two fingers and back two fingers of each of this player's own claws are */
  curl: [[0, 0, 0], [0, 0, 0]] as [Curl, Curl],
  /** How close whatever each hand has is to coming off */
  strain: [0, 0] as [number, number],
  /** Where everybody's eyes and mouths are, filled in by whatever draws them, for a hand that wants one */
  faces: new Map<string, Face>(),
  /** On the Monster's own game: the eye each hand would take if it shut now, which bulges to say so */
  peek: [null, null] as [Peek | null, Peek | null],
  /** Where this player's own hands belong, and which way they point, which is not always where what was on the end of them is */
  fists: [new Vector3(), new Vector3()] as [Vector3, Vector3],
  aims: [new Quaternion(), new Quaternion()] as [Quaternion, Quaternion],
  /** Coil's arms, on the game of whoever he is, or The Gantry's wires */
  coil: [new SpringArm(), new SpringArm()] as [SpringArm, SpringArm],
  /** The Enforcer's hooks, on the game of whoever he is, and whatever chain is out behind them */
  tow: [new TowHook(), new TowHook()] as [TowHook, TowHook],
  /** Gunner's, on the game of whoever he is, and how much of the last kick is left in it */
  gun: new TrenchGun(),
  kick: 0,
  /** The Outlaw's, on the game of whoever he is */
  six: new SixGun(),
  /** Subject-09's, on the game of whoever that is: how far out the saw is, what the legs are up to, and where the floor under them is */
  saw: 0,
  legs: new Runner(),
  feet: new Vector3(),
  /** What this player is walking about as when nobody has made them the Monster: dressed up in a lobby, or changed at the console in the sandbox */
  form: null as Beast | null,
  /** How many times a player's size that is */
  formSize: 1,
  /** In the sandbox, where there is no match, everybody is in it, and nobody stays dead */
  sandbox: false,
  /** The lever there: nothing has to be waited for */
  free: false,
  /** Hands with a monster's grip on somebody, which are no good for picking anything else up */
  busy: [false, false] as [boolean, boolean],
  /** Milliseconds: when each of this player's own monster arms will have grown back, after somebody has had it off them */
  gone: [0, 0] as [number, number],
  lacks(hand: 0 | 1) { return performance.now() < mallRun.gone[hand] },
  /** The same, in the bits everything else already understands */
  get lacked(): Torn { return Number(mallRun.lacks(0)) | Number(mallRun.lacks(1)) << 1 },
  /** The Royal Knight is off the ground, on this player's own game */
  aloft: false,
  /** The end of this player, by somebody else's hand or their own missing head. False if this is not somewhere that keeps score, and somebody else had better see to it. */
  slay: (_how: 'burst' | 'shot' | 'sawn' | 'fried', _aim: Vector3, _head: Vector3 | null): boolean => false,
  /** Some of it. Says whether that was the last of it. */
  wound: (_hard: number, _aim: Vector3): boolean | null => null,
  /** How much slower his arms are while they are busy: 1 is not at all */
  drag: 1,
  /** And how much of anybody's stride the things hanging off them have left: 1 is all of it */
  slowed: 1,
  /** So much health gone to whatever has hold of their legs */
  smother: (_hard: number) => {},
  /** How hot Molten's iron hand is, whoever he is, for whatever draws it */
  hot: 0,
  /** Dredge's, on the game of whoever he is */
  anchor: new Anchor(),
  /** Where the anchor is to be drawn from, wherever he is being played: on the end of whichever chain this screen can see */
  thrown: { out: false, at: new Vector3(), aim: new Vector3(0, 0, -1) },
  /** Metres a second: something has the whole of this player and is taking them somewhere. Nothing at all the rest of the time. */
  haul: new Vector3(),
  /** Which one this player turns into, if they do */
  picked: 'peanut' as Beast,
  /** Something in the sandbox has got them that is not a monster: how badly, what, and which way it sent what is left */
  hurt: (_hard: number, _how: 'fist' | 'boom' | 'press' | 'grinder' | 'saw', _going: Vector3) => {},
  /** The Enforcer's hooks that are in part of the building, by which hand. Those are not for people. */
  hung: [false, false] as [boolean, boolean],
  /** The red button on this player's watch, during a hunt. Says whether it did anything. */
  selfDestruct: () => false as boolean,
  /** Puts this player somewhere else, facing a given way */
  place: (_spot: Spot) => {},
  get role(): Role {
    const { match, me } = mallRun
    if (match.phase === 'waiting' || !inMatch(match, me)) return 'watching'
    return match.monster === me ? 'monster' : !match.gone.includes(me) && !match.dead.includes(me) && !mallRun.victim.dead ? 'survivor' : 'watching'
  },
  get isMonster() { return mallRun.role === 'monster' },
  /** Which monster this player has the body of, for whatever reason */
  get shape(): Beast | null { return mallRun.isMonster ? mallRun.match.beast : mallRun.match.phase === 'waiting' || !inMatch(mallRun.match, mallRun.me) ? mallRun.form : null },
  /** How many times a player's size they are */
  get size(): number { return mallRun.isMonster && !mallRun.sandbox ? mallRun.beast.size : mallRun.shape ? mallRun.formSize : 1 },
  /** Puts one of them on, or takes it off */
  become(form: Beast | null, size = 1) { if (mallRun.form === form && mallRun.formSize === size) return; mallRun.still(); mallRun.form = form; mallRun.formSize = size; mallRun.curl = [[0, 0, 0], [0, 0, 0]]; mallHud.set({ form }) },
  /** The hands that have hold of this player */
  get claws(): [Vector3, Vector3] { return mallRun.sandbox && mallRun.holder && mallRun.grips.get(mallRun.holder) || mallRun.hands },
  /** Whichever monster's hand is nearest to somewhere. In a match there is only the one monster. */
  clawNear(hand: 0 | 1, at: Vector3): Vector3 {
    if (!mallRun.sandbox) return mallRun.hands[hand]
    let best = mallRun.hands[hand], close = mallRun.form ? best.distanceToSquared(at) : Infinity
    for (const pair of mallRun.grips.values()) { const d = pair[hand].distanceToSquared(at); if (d < close) { close = d; best = pair[hand] } }
    return best
  },
  /** What there is to know about whichever Monster it is this time */
  get beast() { return BEASTS[mallRun.match.beast] },
  /** Everything a Monster was in the middle of, stopped */
  still() { mallRun.gone = [0, 0]; mallRun.aloft = false; mallRun.reach = [0, 0]; mallRun.strain = [0, 0]; mallRun.anchor.reset(); mallRun.thrown.out = false; for (const arm of mallRun.coil) arm.reset(); for (const hook of mallRun.tow) hook.reset(); mallRun.hot = 0; mallRun.gun.reset(); mallRun.kick = 0; mallRun.six.reset(); mallRun.saw = 0; mallRun.legs.reset(); mallRun.drag = 1; mallRun.slowed = 1; mallRun.haul.set(0, 0, 0); mallRun.hung = [false, false] },
  reset() { mallRun.match = NO_MATCH; mallRun.victim = new Victim(); mallRun.burstUntil = 0; mallRun.still(); mallRun.faces.clear(); mallRun.holder = null; mallRun.busy = [false, false]; hud = { ...calm(), form: mallRun.form }; listeners.forEach(listener => listener()) },
  /** What is missing off this player, while it still is */
  get torn(): Torn { return mallRun.role === 'survivor' || mallRun.burstUntil ? mallRun.victim.torn : 0 },
  /** What the Monster is pulling on */
  get pulled(): Torn { return mallRun.role === 'survivor' ? mallRun.victim.pulled(performance.now()) : 0 },
  /** What everybody else is told about this player */
  told(): HuntState | undefined {
    const { match, me, victim, reach, curl } = mallRun
    if (match.phase === 'waiting' || !inMatch(match, me)) return mallRun.form ? mallRun.dressed() : undefined
    return { match: match.n, health: Math.ceil(victim.health), torn: mallRun.torn, dead: victim.dead, burst: mallRun.burstUntil > 0, ...(victim.raw && !mallRun.shape && { raw: Math.round(victim.raw * 100) / 100 }), reach: [reach[0], reach[1]], held: victim.holding(performance.now()), curl: [[...curl[0]], [...curl[1]]], ...(mallRun.shape && spoiled()), ...(victim.blown && { blown: true }), ...(victim.melted && { melted: true }), ...(mallRun.isMonster && match.beast === 'molten' && mallRun.hot > 0.01 && { hot: Math.round(mallRun.hot * 100) / 100 }), ...(mallRun.isMonster && (slings(match.beast) || latches(match.beast)) && springs()), ...(mallRun.isMonster && hooks(match.beast) && towed()), ...(mallRun.isMonster && match.beast === 'gunner' && { pump: Math.round(mallRun.gun.slide * 100) / 100 }), ...(mallRun.isMonster && runs(match.beast) && prowling()), ...(mallRun.isMonster && mallRun.anchor.out && { anchor: { at: near(mallRun.anchor.at), aim: near(mallRun.anchor.aim) } }), ...(mallRun.sandbox && mallRun.form && { as: mallRun.form, tall: mallRun.formSize }) }
  },
  /** What there is to say about somebody who is only dressed as one */
  dressed(): HuntState {
    const { form, reach, curl } = mallRun
    return { match: 0, health: 100, torn: 0, dead: false, burst: mallRun.burstUntil > 0, reach: [reach[0], reach[1]], held: [null, null], curl: [[...curl[0]], [...curl[1]]], ...(form && { as: form, tall: mallRun.formSize }), ...spoiled(), ...(form && (slings(form) || latches(form)) && springs()), ...(hooks(form) && towed()), ...(form === 'molten' && mallRun.hot > 0.01 && { hot: Math.round(mallRun.hot * 100) / 100 }), ...(form === 'gunner' && { pump: Math.round(mallRun.gun.slide * 100) / 100 }), ...(runs(form) && prowling()), ...(form === 'dredge' && mallRun.anchor.out && { anchor: { at: near(mallRun.anchor.at), aim: near(mallRun.anchor.aim) } }) }
  },
  counts() { const { match } = mallRun; return { alive: standing(match).length, prey: survivors(match).length } },
}

/** Thousandths are plenty, and a good deal shorter to send */
const near = (v: Vector3): [number, number, number] => [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000]
const spoiled = (): Partial<HuntState> => ({ ...(mallRun.lacked && { lacks: mallRun.lacked as 1 | 2 | 3 }), ...(mallRun.aloft && { aloft: true as const }) })
/** Coil's arms, if there is anything going on with them */
const springs = (): Partial<HuntState> => { const [a, b] = mallRun.coil, claw = (arm: SpringArm) => arm.out ? { at: near(arm.at), aim: near(arm.aim) } : null, tight = (arm: SpringArm) => Math.round(arm.wound * 100) / 100; return { ...((a.wound || b.wound) && { wound: [tight(a), tight(b)] as [number, number] }), ...((a.out || b.out) && { claws: [claw(a), claw(b)] as [ReturnType<typeof claw>, ReturnType<typeof claw>] }) } }
/** Wherever The Enforcer's hooks have got to, if they are not on the ends of his arms */
const towed = (): Partial<HuntState> => { const [a, b] = mallRun.tow, hook = (h: TowHook) => h.out ? { at: near(h.at), aim: near(h.aim) } : null; return a.out || b.out ? { claws: [hook(a), hook(b)] } : {} }
/** What Subject-09 is doing with its legs, and with its arm, when it is doing anything */
const prowling = (): { crawl?: Crawl; saw?: number } => ({ ...(mallRun.legs.crawl && { crawl: mallRun.legs.crawl }), ...(mallRun.saw > 0.01 && { saw: Math.round(mallRun.saw * 100) / 100 }) })
/** The counts as one string, for a screen to compare */
export const countVotes = (votes: readonly Vote[]) => { const n = tally(votes); return VENUE_IDS.map(v => n[v]).join() }
export const votesFor = (votes: string, venue: Match['venue']) => Number(votes.split(',')[VENUE_IDS.indexOf(venue)]) || 0
export interface Face { /** Their left one first */ eyes: [Vector3, Vector3]; mouth: Vector3; /** Which way they are looking */ ahead: Vector3 }

const off = new Vector3(), away = new Vector3(), middle = new Vector3()
/** Where a survivor's shoulder is, from their eyes, before they turn */
export const SHOULDER_AT = { across: 0.29, down: 0.34 }
/**
 * Where whoever is being held ends up: `to` is filled in with where their eyes go. The further something has stretched, the
 * further they hang from the hand that has it. Gives back whether it lifts them off their feet.
 */
export function hangFrom(to: Vector3, yaw: number, monster: Vector3, now: number): boolean {
  let hands = 0, lifted = false
  to.set(0, 0, 0)
  // On the end of one of Coil's claws, by the chest, and wherever that goes
  const claw = mallRun.victim.snatched(now), { claws } = mallRun
  if (claw !== null) { away.copy(claws[claw]).sub(monster).setY(0); if (away.lengthSq() < 0.01) away.set(0, 0, -1); to.copy(claws[claw]).addScaledVector(away.normalize(), 0.3).y += 0.45; return true }
  mallRun.victim.holding(now).forEach((h, i) => {
    if (!h) return
    const limb: Limb = LIMBS[h[0]], strain = h[1], fist = claws[i]
    away.copy(fist).sub(monster).setY(0)
    if (away.lengthSq() < 0.01) away.set(0, 0, -1)
    away.normalize(); middle.copy(fist); hands++
    if (limb === 'left-arm' || limb === 'right-arm') {
      const long = 0.6 + strain * 0.9
      off.set(limb === 'left-arm' ? -SHOULDER_AT.across : SHOULDER_AT.across, -SHOULDER_AT.down, 0).applyAxisAngle(UP, yaw)
      middle.addScaledVector(away, long * 0.76).sub(off).y -= long * 0.65; lifted = true
    } else if (limb === 'head') { middle.addScaledVector(away, 0.22).y -= 0.2; lifted = true }
    else if (limb === 'torso') { middle.addScaledVector(away, 0.3).y += 0.5 + strain * 0.1; lifted = true }
    // An eye or a bellyful would never hold anybody's weight, so they stay on the floor and get dragged about by it
    else middle.addScaledVector(away, 0.55 + strain * 0.8)
    to.add(middle)
  })
  if (hands) to.divideScalar(hands)
  return lifted
}
const UP = new Vector3(0, 1, 0)

/** Whether somebody else is the Monster right now, so they are drawn as it */
export const isMonsterNow = (id: string) => mallRun.match.phase !== 'waiting' && mallRun.match.monster === id
/** How somebody ought to sound from here: the Monster like something under the floor, and everybody else, to the Monster, like something small. */
export function voiceKind(match: Match, me: string, speaker: string, /** What they have on their head, and whether they are anywhere near BTM */ worn?: { hat?: string; btm: boolean; /** What they are dressed as */ as?: Beast; /** In a space suit with the lid on */ suited?: boolean }, /** What this player has the body of themselves */ mine: Beast | null = null): VoiceKind {
  // Two of them talking to each other are two people talking to each other
  if (worn?.as && (mine || me === match.monster) || mine && speaker === match.monster) return worn?.suited ? 'helmet' : 'plain'
  // The mask does its trick everywhere but in here, where it would only get somebody mistaken for him
  const own = worn?.as ? BEASTS[worn.as].voice : worn?.suited ? 'helmet' : 'plain'
  if (worn && !worn.btm) return own === 'plain' && worn.hat === 'coilmask' ? 'sprung' : own
  if (match.phase === 'waiting' || !match.monster) return own
  if (speaker === match.monster) return BEASTS[match.beast].voice
  return me === match.monster && inMatch(match, speaker) ? 'high' : own
}
