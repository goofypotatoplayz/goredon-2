import { ALL_GUNS, GUN_STATS } from './guns'
import { MONSTER_KINDS, MONSTERS } from './monster'
import { PACE } from './pace'

/**
 * THE INSPECTOR. Every number that decides how the game feels is here, in guns.ts (GUN_STATS), monster.ts (MONSTERS)
 * or pace.ts (PACE). Change a value in the file to change it for everybody. To try values out while playing, open the
 * game with ?tune on the end of its address: the panel lists all of these with sliders, and copies what you changed.
 */
export const FEEL = {
  move: {
    /** Metres per second flat out on a keyboard */
    runSpeed: 5,
    /** How hard legs push: higher gets up to speed sooner */
    push: 16,
    /** How fast speed goes, each second: the way you are walking, any other way or with no keys down, and on hands in a headset */
    glide: 3.1, stop: 13, armGlide: 5.6,
    /** And with a hand flat on something that is not being pushed off */
    planted: 17,
    /** Sliding covers this many times the ground that momentum alone would */
    slideBoost: 2,
    /** Metres between footfalls at a crawl, and what each metre per second adds */
    stride: 0.62, strideGrowth: 0.15,
  },
  hands: {
    /** A gentle toss leaves a hand as fast as the hand was going. A proper throw goes this many times faster. */
    throwBoost: 2.4,
    /** Metres per second: slower than the first is putting something down, faster than the second is a proper throw */
    tossSpeed: 0.8, throwSpeed: 3.4,
    /** Seconds of a swing that count towards a throw, so one shaky frame at the end does not spoil it */
    throwMemory: 0.045,
    /** Seconds for something just picked up to settle into the hand */
    settle: 0.14,
  },
  /** Moderators only (src/lib/mod.ts) */
  mod: {
    flySpeed: 9,
    /** How quickly flying gets up to speed, and how quickly a hover drifts to a stop */
    flyEase: 5, hoverStop: 2.6,
    /** How much of their own hands somebody invisible can see */
    faintHands: 0.28,
  },
  /** Arms and heads that come off (src/lib/limbs.ts) */
  limbs: {
    /** Metres a hand has to get away with it before an arm, or a head, lets go */
    armPull: 0.24, headPull: 0.22,
    /** How quickly each of them gives once it is being pulled. Lower stretches for longer. */
    armGive: 3.8, headGive: 4.6,
    /** Metres from an arm, anywhere down it, that a hand can get hold of it from: one of your own, a spare one, and somebody else's */
    grabs: 0.19, grabsSpare: 0.18, grabsTheirs: 0.36,
    /** Seconds one takes to come away on a keyboard */
    keyPull: 0.55,
    /** And to be dragged from wherever it was into the hand that had it off */
    drags: 0.85,
    /** How quickly one goes home into a socket */
    seats: 6.5,
    /** How near a socket something has to be to go into it, and how far it has to have been first */
    snap: 0.24, clear: 0.46,
    /** Radians a head that is on backwards has to be twisted before it comes round */
    twist: 1.05,
    /** How much of a bounce a head keeps, and how much of its speed. The rest of them land like meat. */
    headBounce: 0.64, headRoll: 0.86,
    /** Metres a second a hand gets about at, along a floor and up a wall */
    crawlSpeed: 2.3, crawlClimb: 1.7,
    /** Seconds before an arm nobody can find grows back */
    growsBack: 20,
  },
  /** How much of a mess everything makes (src/lib/blood.ts). 1 all the way down is how it used to be. */
  gore: {
    /** How many times as much blood, how many times as many bits, how thick the drops are, and how much of it goes up the walls */
    blood: 1.6, bits: 1.7, thick: 1.12, paint: 1,
    /** How much of it gets on the inside of your eyes when somebody comes apart next to you. 0 is none. */
    visor: 1,
  },
  /** Subject-09, which has legs (src/lib/runner.ts) */
  subject: {
    /** Metres per second flat out, along a floor and up a wall. Crouching does not slow it down. */
    runSpeed: 14, climbSpeed: 14,
    /** How hard it jumps, in metres per second straight up: 10.5 is about five and a half metres */
    jump: 10.5,
    /** How quickly it gets up to speed, stops, and changes its mind in the air */
    grip: 13, stop: 16, airGrip: 3.4,
    /** How high its eyes are when it is down, on somebody a player's size, and how fast it gets there */
    lowEyes: 0.34, duckRate: 16,
    /** Metres between footfalls, flat out */
    stride: 1.35,
  },
  camera: {
    /** Flat screens only. A headset's view is never moved for effect. */
    bob: 0.018, sway: 0.006, landing: 0.05, shake: 0.045, recoil: 0.022,
    /** How dark the edges get while sliding or flying in a headset, which keeps motion sickness away */
    tunnel: 0.85,
    /** Seconds to open your eyes again after being moved somewhere */
    blink: 0.35,
  },
  /** Strength of each buzz, 0 to 1 */
  haptics: { footstep: 0.12, touch: 0.3, slide: 0.28, recoil: 0.75, grab: 0.45, locker: 0.6, caught: 1, squeeze: 0.35, struggle: 0.7, heartbeat: 0.3, monsterStep: 0.4, tap: 0.22 },
  health: {
    /** Health won back per second behind the gate */
    healing: 8,
    /** Red starts creeping in below this much health */
    redFrom: 70,
    /** Darkest the edges get from wounds alone, before the critical warning takes over */
    redMost: 0.5,
    /** Your own heart is heard below this much health, or whenever something is chasing you */
    heartFrom: 45,
  },
  /** While something has hold of you */
  grapple: {
    /** How red the edges are, how much they swell on top of that, and how many times a second */
    edge: 0.36, pulse: 0.26, pulseRate: 1.2,
    /** How far a flat screen trembles, in radians, and how much harder on each press. Headsets are never shaken. */
    tremble: 0.009, tremblePress: 0.016,
    /** How solid the plate behind the words is, 0 to 1 */
    plate: 0.82,
  },
  look: {
    /** How dark it is under each monster's feet, and under its body */
    footShadow: 0.85, bodyShadow: 0.5,
    /** How much of the lamps you see in wet blood, and how strongly the deck plates show through it */
    gloss: 4, treads: 2,
    /** How hard lamps glint off it. Above about 0.6 it bleaches white under them. */
    glare: 0.45,
    /** Height of BOB's name plate in metres above his middle, and how far it hangs out in front */
    bobPlateHeight: 0.07, bobPlateReach: 0.34,
  },
  sound: {
    ambience: 1, footsteps: 1, heartbeat: 1, echo: 0.5,
    /** Seconds between creaks, knocks and far-off footsteps */
    quietLeast: 5, quietMost: 16,
  },
}

export interface Knob { id: string; group: string; label: string; min: number; max: number; step: number; get: () => number; set: (value: number) => void; standard: number }

const words = (key: string) => key.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase())
function knob(group: string, id: string, label: string, holder: Record<string, number> | number[], key: string | number, range?: [number, number, number]): Knob {
  const box = holder as Record<string | number, number>, standard = box[key], top = standard <= 1 ? Math.max(1, standard) : standard * 3
  if (!range && standard < 0) range = [-1, 1, 0.01]
  const [min, max, step] = range ?? [0, Math.round(top * 100) / 100, standard < 0.1 ? 0.001 : top <= 3 ? 0.01 : top < 60 ? 0.1 : 1]
  return { id, group, label, min, max: !range && standard < 0.1 ? standard * 5 : max, step, standard, get: () => box[key], set: value => { box[key] = value } }
}
const GROUPS: Record<keyof typeof FEEL, string> = { move: 'Movement', hands: 'Hands and throwing', mod: 'Moderators', limbs: 'Loose arms and heads', gore: 'Gore', subject: 'Subject-09', camera: 'Camera', haptics: 'Haptics', health: 'Health', grapple: 'When you are grabbed', look: 'Shadows, blood and plates', sound: 'Sound' }

export const KNOBS: Knob[] = [
  ...(Object.keys(FEEL) as (keyof typeof FEEL)[]).flatMap(group => Object.keys(FEEL[group]).map(key => knob(GROUPS[group], `FEEL.${group}.${key}`, words(key), FEEL[group] as unknown as Record<string, number>, key))),
  ...MONSTER_KINDS.flatMap(kind => {
    const spec = MONSTERS[kind], one = (key: 'patrol' | 'search' | 'chase' | 'turn' | 'drain' | 'presses' | 'stun', label: string, range?: [number, number, number]) => knob(spec.name, `MONSTERS.${kind}.${key}`, label, spec as unknown as Record<string, number>, key, range)
    return [
      knob(spec.name, `MONSTERS.${kind}.health[0]`, 'Health, least', spec.health, 0, [20, 2000, 10]), knob(spec.name, `MONSTERS.${kind}.health[1]`, 'Health, most', spec.health, 1, [20, 2000, 10]),
      knob(spec.name, `MONSTERS.${kind}.reward[0]`, 'DNA, least', spec.reward, 0, [0, 1000, 5]), knob(spec.name, `MONSTERS.${kind}.reward[1]`, 'DNA, most', spec.reward, 1, [0, 1000, 5]),
      one('patrol', 'Walking speed'), one('search', 'Searching speed'), one('chase', 'Chasing speed'), one('turn', 'Turning speed'),
      ...(spec.final ? [] : [one('drain', 'Health lost per second when held'), one('presses', 'Presses to break free', [1, 60, 1])]), one('stun', 'Seconds stunned after'),
    ]
  }),
  ...ALL_GUNS.flatMap(gun => (['damage', 'rate', 'fire', 'cooldown', 'kick', 'noise'] as const).map(key => knob(`Gun: ${GUN_STATS[gun].name}`, `GUN_STATS['${gun}'].${key}`, { damage: 'Damage per bullet', rate: 'Bullets per second', fire: 'Seconds before it overheats', cooldown: 'Seconds to cool down', kick: 'Kick', noise: 'Metres it is heard from' }[key], GUN_STATS[gun] as unknown as Record<string, number>, key))),
  ...Object.keys(PACE).map(key => knob('Pacing', `PACE.${key}`, words(key), PACE as unknown as Record<string, number>, key)),
]

const SAVED = 'ap3x-tuning'
export const changedKnobs = () => KNOBS.filter(k => Math.abs(k.get() - k.standard) > 1e-9)
/** Whether this visit is for tuning. Ordinary players always get the numbers written in the files, so nobody brings home-made ones into a shared room by accident. */
export const isTuning = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('tune')
export function saveTuning() { try { localStorage.setItem(SAVED, JSON.stringify(Object.fromEntries(changedKnobs().map(k => [k.id, k.get()])))) } catch { /* Kept for this visit only */ } }
export function loadTuning(text: string | null) {
  let saved: Record<string, unknown> = {}
  try { saved = JSON.parse(text ?? '{}') ?? {} } catch { /* Unreadable: use the standard ones */ }
  for (const k of KNOBS) { const value = saved[k.id]; if (typeof value === 'number' && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value))) }
}
export function resetTuning() { KNOBS.forEach(k => k.set(k.standard)); saveTuning() }
/** What to paste into the files, or into a message */
export const tuningText = () => changedKnobs().map(k => `${k.id} = ${Number(k.get().toFixed(4))} // was ${k.standard}`).join('\n')
if (isTuning()) try { loadTuning(localStorage.getItem(SAVED)) } catch { /* No storage */ }
