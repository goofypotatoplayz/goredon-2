import { AREAS, canSpot, centreOf, inFlesh, isSafe, SAFE_DOOR, type Spot } from './cargoLayout'
import { BULLET_DAMAGE, CHILL } from './guns'
import { BECKON_REACH, CLIPS, DEN, doorShut, DRESSED, FOLLOWING, GREET_REACH, GREETING, LAGGING, MIMIC_SHOTS, PATIENCE, pickLook, readLook, REGROW, REVEAL, SHED_AT, stranger, TRAPPED, type Look } from './mimic'
import type { NavGrid, Step } from './navGrid'
import { PACE } from './pace'

export const MONSTER_KINDS = ['robot', 'creature', 'mannequin', 'mimic'] as const
export type MonsterKind = typeof MONSTER_KINDS[number]

export interface MonsterSpec {
  name: string
  health: [number, number]
  /** DNA for whoever kills it */
  reward: [number, number]
  /** Metres per second while roaming, looking for someone, and running them down */
  patrol: number
  search: number
  chase: number
  /** Metres per second hauling itself up the side of something */
  climb: number
  /** How fast its body comes round at a run, in radians per second */
  turn: number
  /** Health a trapped player loses per second */
  drain: number
  /** Presses of A it takes to break free, before counting what slips back in between */
  presses: number
  /** Seconds it stands stunned, and its victim is left alone, after they break free */
  stun: number
  /** The killing: when the victim dies, and when it walks away */
  burst: number
  leaves: number
  /** Its health is counted in bullets, and any gun's will do */
  counted?: true
  /** There is no fighting free of it */
  final?: true
}
export const MONSTERS: Record<MonsterKind, MonsterSpec> = {
  robot: { name: 'The Robot', health: [500, 1300], reward: [50, 300], patrol: 0.85, search: 1.5, chase: 5.4, climb: 1.5, turn: 8, drain: 4, presses: 13, stun: 5, burst: 3, leaves: 5 },
  creature: { name: 'The Creature', health: [1200, 1500], reward: [30, 40], patrol: 1.15, search: 1.9, chase: 6.4, climb: 3, turn: 10, drain: 5, presses: 16, stun: 6, burst: 3.3, leaves: 5 },
  mannequin: { name: 'The Mannequin', health: [750, 950], reward: [20, 30], patrol: 0.75, search: 1.4, chase: 5.8, climb: 2, turn: 9, drain: 4, presses: 14, stun: 4, burst: 3.2, leaves: 4.8 },
  mimic: { name: 'The Mimic', health: [MIMIC_SHOTS, MIMIC_SHOTS], reward: [30, 60], patrol: 1.15, search: 2, chase: 5.7, climb: 2.4, turn: 9, drain: 100, presses: 99, stun: 4, burst: 5.3, leaves: 7.6, counted: true, final: true },
}
/** Struggling wears off this fast, so a slow tap never gets anyone out */
export const EFFORT_FADE = 0.1

/** What a monster is doing. One player's game decides; the rest follow. */
export const MONSTER_MODES = ['patrol', 'alert', 'chase', 'lunge', 'grapple', 'stunned', 'search', 'crush', 'dead', 'beckon', 'greet', 'lead', 'lure', 'reveal'] as const
export type MonsterMode = typeof MONSTER_MODES[number]

export interface MonsterState {
  kind: MonsterKind
  mode: MonsterMode
  /** Seconds in this mode */
  time: number
  x: number
  z: number
  /** How far its feet are off the deck */
  y: number
  yaw: number
  health: number
  max: number
  /** Counts respawns, so a kill is only paid once */
  life: number
  /** Who it is after, has in its hands, or was killed by */
  target: string | null
  /** What its head follows */
  look: Spot | null
  /** Counts the times it has caught someone, so each is acted on once */
  grabs: number
  /** DNA for whoever killed it */
  reward: number
  /** The Mimic only: whom it is dressed as, or nothing while it is out in its own skin, and which of its lines it says */
  skin?: Look | null
  says?: number
}
export interface Prey extends Spot {
  id: string
  /** Where their feet are, when that is not the deck */
  y?: number
  /** Shut in a locker. Nothing can get at them, not even something that watched them climb in. */
  hidden?: boolean
  /** Dying or not yet back on their feet */
  down?: boolean
  /** Their own game agrees that something has hold of them */
  held?: boolean
  /** Somebody else's catch, or only just got away: leave them be */
  spared?: boolean
}

/** It snatches this long into a lunge, which then takes until LUNGE to recover from if it missed */
export const SNATCH_AT = 0.36, LUNGE = 1.05
export const ALERT_SECONDS = 0.7
export const DEAD_SECONDS = 25
const SIGHT = 19, REACH = 2, SNATCH_REACH = 1.9
/** How far above and below its own feet it can take hold of someone */
const REACH_UP = 2.2, REACH_DOWN = 1.2
const GRAVITY = 9.81
/** It feels someone behind it from this far, and has to turn round to see them */
const SENSE = 7
/** Past this angle a player counts as behind it: the head cannot turn that far */
export const NECK_LIMIT = 1.75
export const SPAWN_DISTANCE = 45
/** A victim's game has this long to agree they were caught before they are let go */
const UNCONFIRMED = 2.5

const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
/** How far round from straight ahead something is, seen from the monster */
export const angleTo = (from: Spot & { yaw: number }, to: Spot) => wrap(Math.atan2(to.x - from.x, to.z - from.z) - from.yaw)
const between = ([low, high]: readonly [number, number], random: () => number) => low + Math.floor(random() * (high - low + 1))

/** Tougher ones are worth more: the DNA follows the health it started with, give or take a little */
export function worth({ kind, max }: Pick<MonsterState, 'kind' | 'max'>, random: () => number) {
  const { health: [weak, tough], reward: [least, most] } = MONSTERS[kind]
  const share = tough > weak ? (max - weak) / (tough - weak) : random()
  return Math.round(Math.min(most, Math.max(least, least + (most - least) * (share + (random() - 0.5) * 0.16))))
}

/** A fresh monster somewhere far from the safe zone, and out of everybody's way in `avoid` */
export function newMonster(kind: MonsterKind, nav: NavGrid, random: () => number, life = 1, avoid: readonly Spot[] = []): MonsterState {
  let spot = nav.snap(centreOf(AREAS[0])), best = -Infinity
  for (let i = 0; i < 80; i++) {
    const tried = nav.randomSpot(random)
    if (inFlesh(tried.x, tried.z)) continue
    const room = Math.min(20, ...avoid.map(p => gap(p, tried))), far = gap(tried, SAFE_DOOR)
    // On a crowded ship nowhere may do: then the roomiest far spot has to
    if (far <= SPAWN_DISTANCE || room <= best) continue
    spot = tried; best = room
    if (room >= 20) break
  }
  const max = between(MONSTERS[kind].health, random)
  return { kind, mode: 'patrol', time: 0, x: spot.x, z: spot.z, y: 0, yaw: random() * Math.PI * 2, health: max, max, life, target: null, look: null, grabs: 0, reward: 0, ...(kind === 'mimic' && { skin: stranger(random), says: 0 }) }
}

type Mood = 'drift' | 'away' | 'near'
export class MonsterBrain {
  private path: Step[] = []
  private replan = 0
  /** Seconds since it last had eyes on its target, and where that was */
  private unseen = 0
  private lastSeen: Step
  /** Metres per second it is dropping at */
  private falling = 0
  /** How long someone has been in plain view */
  private noticing = 0
  private pause = 0
  private hurry = false
  private snatched = false
  private stops = 0
  private goal: Step | null = null
  /** Which way it leans while wandering. See PACE. */
  private mood: Mood = 'drift'
  setMood(mood: Mood) {
    if (mood === this.mood) return
    this.mood = mood
    if (mood !== 'drift' && this.state.mode === 'patrol' && !this.hurry) this.goal = null
  }

  constructor(public state: MonsterState, private nav: NavGrid, private random: () => number = Math.random) { state.y ??= 0; this.lastSeen = { x: state.x, z: state.z } }
  get spec() { return MONSTERS[this.state.kind] }

  /** Take over a monster somebody else's game was running, wherever it had got to */
  adopt(state: MonsterState) {
    this.state = state; state.y ??= 0; this.falling = 0
    this.path = []; this.replan = 0; this.pause = 0; this.noticing = 0; this.unseen = 0; this.goal = null; this.hurry = false
    this.snatched = state.mode === 'lunge' && state.time >= SNATCH_AT
    this.lastSeen = state.look ? { ...state.look } : { x: state.x, z: state.z }
  }

  private enter(mode: MonsterMode, target = this.state.target) {
    this.state.mode = mode; this.state.time = 0; this.state.target = target
    this.path = []; this.replan = 0; this.pause = 0; this.noticing = 0; this.snatched = false
  }
  private calmDown() { this.enter('patrol', null); this.goal = null; this.state.look = null }
  private seek(stops: number) { this.stops = stops; this.enter('search', null) }

  /** Bullets as other games count them: one is worth BULLET_DAMAGE, unless this is something that counts them itself */
  hit(by: string, hits: number, from: Spot) { return this.shot(by, hits * (this.spec.counted ? 1 : BULLET_DAMAGE), from) }
  /** Damage done to it. Returns true when they finished it off. */
  shot(by: string, damage: number, from: Spot): boolean {
    const s = this.state
    if (s.mode === 'dead') return false
    // At home, with the walls holding it together, nothing hurts it
    if (s.kind === 'mimic' && inFlesh(s.x, s.z)) return false
    s.health = Math.max(0, s.health - damage)
    if (!s.health) {
      s.reward = worth(s, this.random)
      this.enter('dead', by); s.look = null; if (s.skin) s.skin = null
      return true
    }
    if (s.skin) {
      // The first one takes the skin off, and it comes out angry
      this.lastSeen = { x: from.x, z: from.z }; this.unseen = 0
      if (s.mode !== 'reveal') { this.enter('reveal', by); s.time = SHED_AT - 0.1; s.look = { x: from.x, z: from.z } }
      return false
    }
    if (!['patrol', 'alert', 'search'].includes(s.mode)) return false
    // Somebody it can never reach is shooting: get out of the way
    if (isSafe(from.x, from.z)) { if (!this.hurry) { this.enter('patrol', null); this.goal = null; this.hurry = true } return false }
    this.lastSeen = { x: from.x, z: from.z }; this.unseen = 0
    this.enter('chase', by)
    return false
  }
  /** Gunfire or a slammed locker somewhere on the ship */
  hear(at: Spot, carries = 38) {
    const s = this.state
    if (s.skin || !['patrol', 'search'].includes(s.mode) || this.hurry || gap(s, at) > carries || isSafe(at.x, at.z)) return
    if (s.mode === 'search' && gap(this.lastSeen, at) < 3) return
    this.lastSeen = { x: at.x, z: at.z }
    this.seek(2)
  }
  /** Whoever it was holding ran out of health */
  finish(victim: string) {
    if (this.state.mode === 'grapple' && this.state.target === victim) this.enter('crush', victim)
  }
  /** Whoever it was holding fought their way out */
  shakenOff(victim: string) {
    if (this.state.mode === 'grapple' && this.state.target === victim) { this.enter('stunned', victim); this.state.look = null }
  }

  /** On its way up or down something. Changing its mind now would leave it hanging in the air. */
  private get midway() { const next = this.path[0]; return !!next && gap(this.state, next) < 0.06 && Math.abs((next.y ?? 0) - this.state.y) > 0.02 }
  private walk(to: Step, speed: number, dt: number) {
    const s = this.state
    this.replan -= dt
    const goal = this.path[this.path.length - 1]
    if (this.replan <= 0 && !this.midway && (!goal || gap(goal, to) > 0.7)) { this.path = this.nav.path(s, to); this.replan = 0.35 }
    let left = speed * dt
    while (this.path.length && left > 0) {
      const next = this.path[0], far = gap(s, next)
      if (far < 0.05) {
        const up = (next.y ?? 0) - s.y
        if (up > 0.02) {
          // Hand over hand, facing whatever it is climbing. Slower when it has no reason to hurry.
          const on = this.path.find(p => gap(p, s) > 0.1)
          if (on && !this.turn(on, dt, this.spec.turn)) break
          s.y = Math.min(next.y!, s.y + this.spec.climb * (speed > this.spec.search ? 1 : 0.55) * dt); break
        }
        if (up < -0.02) break // Over the side: `settle` does the rest
        this.path.shift(); continue
      }
      // It cannot walk sideways: the body comes round first
      const facing = Math.max(0.15, Math.cos(angleTo(s, next)))
      const step = Math.min(far, left * facing)
      s.x += (next.x - s.x) / far * step; s.z += (next.z - s.z) / far * step
      this.turn(next, dt, speed > 2 ? this.spec.turn : 3)
      left = far <= step + 1e-6 ? left - step : 0
      if (gap(s, next) < 0.05 && Math.abs((next.y ?? 0) - s.y) < 0.02) this.path.shift()
    }
    return !this.path.length && gap(s, to.y ? to : this.nav.snap(to)) < 0.8
  }
  /** Nothing holds it up but the floor, or whatever it has climbed onto */
  private settle(dt: number) {
    const s = this.state, next = this.path[0]
    if (next && (next.y ?? 0) >= s.y - 0.02 && s.y > 0 && ['patrol', 'search', 'chase', 'lunge', 'lead'].includes(s.mode)) { this.falling = 0; return } // Climbing, or stepping over the top
    const floor = this.nav.ground(s, s.y)
    if (s.y <= floor + 0.005) { s.y = floor; this.falling = 0; return }
    this.falling += GRAVITY * dt
    s.y = Math.max(floor, s.y - this.falling * dt)
  }
  /** Somewhere its hands could get to from here */
  private inReach(target: Prey) { const up = (target.y ?? 0) - this.state.y; return up < REACH_UP && up > -REACH_DOWN }
  private turn(to: Spot, dt: number, speed: number) {
    const turn = angleTo(this.state, to), most = speed * dt
    this.state.yaw = wrap(this.state.yaw + Math.min(most, Math.max(-most, turn)))
    return Math.abs(turn) < 0.15
  }

  private wander(prey: Prey[]): Step {
    const s = this.state, near = prey.filter(p => !p.down && !p.spared && !isSafe(p.x, p.z)).sort((a, b) => gap(a, s) - gap(b, s))[0]
    // Now and then it would rather be up on something, looking down
    if (!this.hurry && this.random() < 0.34) for (let i = 0; i < 6; i++) {
      const perch = this.nav.perch(this.random)
      if (perch && gap(perch, s) > 4 && gap(perch, s) < 34 && !(near && this.mood === 'away' && gap(perch, near) < PACE.berth)) return perch
    }
    for (let i = 0; i < 12; i++) {
      const spot = this.nav.randomSpot(this.random)
      if (inFlesh(spot.x, spot.z)) continue
      if (this.hurry && gap(spot, SAFE_DOOR) < 30) continue
      if (gap(spot, s) < 12) continue
      if (near && this.mood === 'away') { if (gap(spot, near) < PACE.berth) continue; return spot }
      // Patrols lean towards wherever somebody is, without homing in on them
      if (near && !this.hurry && i < (this.mood === 'near' ? 11 : 8) && gap(near, s) > (this.mood === 'near' ? 9 : 14) && gap(spot, near) > (this.mood === 'near' ? 11 : 16)) continue
      return spot
    }
    return this.nav.randomSpot(this.random)
  }

  // ---- The Mimic ------------------------------------------------------------------------------------
  /** Everybody in the room, for it to choose from */
  looks: readonly Look[] = []
  /** Seconds with nobody looking, and seconds until it can be bothered with people again */
  private alone = 0
  private bored = 0
  private waiting = false
  private late = 0
  private dress(prey: readonly Prey[]) {
    const s = this.state, near = [...prey].sort((a, b) => gap(a, s) - gap(b, s))[0]
    s.skin = pickLook(this.looks, near?.id ?? null, this.random); this.alone = 0
  }
  private loseInterest(seconds: number) { this.calmDown(); this.bored = seconds; this.waiting = false; this.late = 0 }
  /** Somewhere a person might wander off to: not far, not up on anything, and rather towards company */
  private stroll(prey: readonly Prey[]): Step {
    const s = this.state, near = prey.filter(p => !p.down && !isSafe(p.x, p.z)).sort((a, b) => gap(a, s) - gap(b, s))[0]
    for (let i = 0; i < 24; i++) {
      const spot = this.nav.randomSpot(this.random), far = gap(spot, s)
      if (inFlesh(spot.x, spot.z) || far < 5 || far > 26 || gap(spot, DEN) > 34 && gap(spot, DEN) > gap(s, DEN)) continue
      if (near && i < 14 && this.bored <= 0 && gap(spot, near) > Math.max(7, gap(s, near))) continue
      return spot
    }
    return this.nav.randomSpot(this.random)
  }
  /** Being somebody. Returns false while it is being itself, which is much like any other monster. */
  private pretend(dt: number, prey: Prey[], open: Prey[], seen: { p: Prey; far: number }[]): boolean {
    const s = this.state, target = prey.find(p => p.id === s.target), there = target && open.includes(target) ? target : undefined
    if (s.mode === 'reveal') {
      if (s.time >= SHED_AT) s.skin = null
      if (target) { s.look = { x: target.x, z: target.z }; this.turn(target, dt, 2.5) }
      if (s.time < REVEAL) return true
      if (!inFlesh(s.x, s.z)) { if (there) this.lastSeen = { x: there.x, z: there.z }; this.unseen = 0; if (target) this.enter('chase'); else this.calmDown(); return true }
      // The door is shut, so there is no hurry. Whoever is nearest.
      const meal = there && inFlesh(there.x, there.z) ? there : open.filter(p => inFlesh(p.x, p.z)).sort((a, b) => gap(a, s) - gap(b, s))[0]
      if (meal) { s.grabs++; s.y = 0; this.enter('grapple', meal.id) } else this.loseInterest(8)
      return true
    }
    this.alone = seen.length ? 0 : this.alone + dt
    if (!s.skin) { if (s.mode === 'patrol' && this.alone > REGROW) this.dress(prey); return false }
    this.bored = Math.max(0, this.bored - dt)
    if (s.mode === 'patrol') {
      // Nobody is looking: a good moment to stop being someone who left, or no one at all when there are real people to be
      const { id } = s.skin
      if (this.alone > 4 && (id === null ? this.looks.length > 1 : !this.looks.some(look => look.id === id))) this.dress(prey)
      const company = seen.find(o => o.far < BECKON_REACH && !inFlesh(o.p.x, o.p.z))
      if (company && !this.bored && !inFlesh(s.x, s.z)) { this.enter('beckon', company.p.id); s.look = { x: company.p.x, z: company.p.z }; return true }
      if (this.pause > 0) { this.pause -= dt; const about = s.yaw + Math.sin(s.time * 1.3) * 0.9; s.look = { x: s.x + Math.sin(about) * 5, z: s.z + Math.cos(about) * 5 }; return true }
      s.look = null; this.goal ??= this.stroll(prey)
      if (this.walk(this.goal, this.spec.patrol, dt) || !this.path.length && s.time > 3) { this.pause = 0.8 + this.random() * 2.4; this.goal = null; s.time = 0 }
      return true
    }
    if (!there) { this.loseInterest(5); return true }
    const far = gap(there, s)
    s.look = { x: there.x, z: there.z }
    if (s.mode === 'beckon') {
      this.turn(there, dt, 3.2)
      if (far < GREET_REACH) { s.says = Math.min(CLIPS - 1, Math.floor(this.random() * CLIPS)); this.enter('greet', there.id) }
      else if (s.time > PATIENCE || far > BECKON_REACH * 1.4) this.loseInterest(9)
      return true
    }
    if (s.mode === 'greet') { this.turn(there, dt, 4); if (s.time > GREETING) { this.enter('lead', there.id); this.waiting = false; this.late = 0 } return true }
    if (s.mode === 'lead') {
      this.waiting = this.waiting ? far > FOLLOWING : far > LAGGING && gap(there, DEN) > gap(s, DEN) - 1
      if (this.waiting) { this.turn(there, dt, 3.2); if ((this.late += dt) > PATIENCE) this.loseInterest(14); return true }
      this.late = Math.max(0, this.late - dt * 0.5)
      if (this.walk(DEN, this.spec.search, dt)) this.enter('lure', there.id)
      return true
    }
    // At the back of the room, waving them in
    this.turn(there, dt, 3.2)
    const guest = open.filter(p => inFlesh(p.x, p.z, TRAPPED)).sort((a, b) => gap(a, s) - gap(b, s))[0]
    if (guest) this.enter('reveal', guest.id); else if (s.time > PATIENCE * 1.4) this.loseInterest(14)
    return true
  }

  /** Seconds it is still too cold to move properly */
  cold = 0
  chill() { if (this.state.mode !== 'dead') this.cold = CHILL.seconds }
  /** Blown back a bit, as far as there is floor. Not while it has hold of somebody. */
  shove(from: Spot, metres: number) {
    const s = this.state, far = Math.hypot(s.x - from.x, s.z - from.z); if (far < 1e-3 || s.y > 0.05 || !['patrol', 'alert', 'chase', 'lunge', 'search', 'beckon', 'lead'].includes(s.mode)) return
    const x = (s.x - from.x) / far, z = (s.z - from.z) / far
    for (let gone = 0; gone < Math.min(1.5, metres); gone += 0.1) { const to = { x: s.x + x * 0.1, z: s.z + z * 0.1 }; if (!this.nav.isFree(to)) break; s.x = to.x; s.z = to.z }
  }
  update(dt: number, prey: Prey[], others: readonly Spot[] = []) {
    if (this.cold > 0) { this.cold -= dt; dt *= CHILL.pace }
    this.decide(dt, prey, others)
    this.settle(dt)
  }
  private decide(dt: number, prey: Prey[], others: readonly Spot[]) {
    const s = this.state, { spec } = this
    s.time += dt
    if (s.mode === 'dead') {
      if (s.time > DEAD_SECONDS) { const { grabs } = s; this.adopt({ ...newMonster(s.kind, this.nav, this.random, s.life + 1, [...prey, ...others]), grabs }) }
      return
    }
    const target = prey.find(p => p.id === s.target)
    if (s.mode === 'crush') {
      // Waste not, want not
      if (s.kind === 'mimic' && !s.skin && s.time > spec.burst + DRESSED) s.skin = { ...this.looks.find(look => look.id === s.target) ?? stranger(this.random) }
      if (s.time > spec.leaves) { if (s.kind === 'mimic') this.loseInterest(12); else this.calmDown() }
      return
    }
    if (s.mode === 'grapple') {
      // Left the ship, went quiet, or was somewhere it could not take them
      if (!target || s.time > UNCONFIRMED && !target.held && !target.down) this.calmDown()
      else if (target.down && s.time > UNCONFIRMED) this.enter('crush')
      return
    }
    if (s.mode === 'stunned') {
      if (s.time <= spec.stun) return
      if (target && !target.hidden && !isSafe(target.x, target.z)) this.lastSeen = { x: target.x, z: target.z }
      this.seek(3)
      return
    }

    const open = prey.filter(p => !p.down && !p.hidden && !p.held && !p.spared && !isSafe(p.x, p.z))
    const seen = open.map(p => ({ p, far: gap(p, s), angle: Math.abs(angleTo(s, p)) })).filter(o => o.far < SIGHT && canSpot(s, o.p)).sort((a, b) => a.far - b.far)

    if (s.kind === 'mimic' && this.pretend(dt, prey, open, seen)) return
    if (s.mode === 'chase' || s.mode === 'lunge') {
      if (!target || target.down || target.held || target.spared || isSafe(target.x, target.z)) {
        const safe = !!target && !target.down && !target.held && !target.spared
        this.calmDown(); this.hurry = safe
        return
      }
      const view = seen.find(o => o.p.id === target.id)
      // A shut locker is a shut locker. All it can do is hang about outside.
      if (target.hidden) { this.seek(3); return }
      if (view) { this.unseen = 0; this.lastSeen = { x: target.x, z: target.z, y: target.y } } else this.unseen += dt
      s.look = { x: this.lastSeen.x, z: this.lastSeen.z }

      if (s.mode === 'lunge') {
        if (!this.snatched) {
          // Throws itself forward, so backing away is not enough
          if (gap(target, s) > 1) this.walk(target, spec.chase * 1.15, dt); else this.turn(target, dt, 8)
          if (s.time >= SNATCH_AT) {
            this.snatched = true
            if (gap(target, s) < SNATCH_REACH && Math.abs(angleTo(s, target)) < 1 && this.inReach(target) && canSpot(s, target)) { s.grabs++; s.y = 0; this.enter('grapple', target.id); return }
          }
        }
        if (s.time >= LUNGE) this.enter('chase')
        return
      }
      // A closer player in plain sight is a better meal
      const closer = seen[0]
      if (closer && closer.p.id !== target.id && closer.far < gap(target, s) * 0.5 && closer.angle < NECK_LIMIT) { this.enter('chase', closer.p.id); return }
      if (gap(target, s) < REACH && this.unseen === 0 && this.inReach(target) && !this.midway) {
        if (this.turn(target, dt, spec.turn) || Math.abs(angleTo(s, target)) < 0.5) this.enter('lunge')
        return
      }
      // Out of sight, it slows down and starts to listen
      const arrived = this.walk(this.lastSeen, this.unseen > 1.2 ? spec.search * 1.3 : spec.chase, dt)
      if (this.unseen > 0.4 && this.unseen < 1.2) this.lastSeen = { x: target.x, z: target.z, y: target.y } // It hears which way they ran
      if (this.unseen > 4 || arrived && this.unseen > 1.2) this.seek(3)
      return
    }

    // ---- Nobody in its hands yet: look, listen, turn round
    const ahead = seen.find(o => o.angle < NECK_LIMIT), behind = seen.find(o => o.angle >= NECK_LIMIT && o.far < SENSE)
    const noticed = this.hurry && !(ahead && ahead.far < 8) ? undefined : ahead ?? behind
    if (noticed) s.look = { x: noticed.p.x, z: noticed.p.z }
    if (s.mode === 'alert') {
      if (noticed) { this.unseen = 0; this.lastSeen = { x: noticed.p.x, z: noticed.p.z }; s.target = noticed.p.id } else this.unseen += dt
      const facing = this.turn(this.lastSeen, dt, 2.9)
      // Someone right behind it buys themselves the time it takes to come round
      if (noticed && (facing || noticed.angle < 0.5) && s.time > ALERT_SECONDS) this.enter('chase', noticed.p.id)
      else if (this.unseen > 1.4) this.seek(2)
      return
    }
    if (noticed) {
      this.noticing += dt * (noticed.far < 6 ? 3 : 1)
      if (this.noticing > 0.35) { this.hurry = false; this.lastSeen = { x: noticed.p.x, z: noticed.p.z }; this.unseen = 0; this.enter('alert', noticed.p.id); return }
    } else this.noticing = Math.max(0, this.noticing - dt)

    if (this.pause > 0) {
      this.pause -= dt
      if (!noticed) { const sweep = s.yaw + Math.sin(s.time * 1.7) * 1.1; s.look = { x: s.x + Math.sin(sweep) * 6, z: s.z + Math.cos(sweep) * 6 } }
      return
    }
    if (!noticed) s.look = null
    if (s.mode === 'search') {
      if (this.walk(this.lastSeen, spec.search, dt) || s.time > 14) {
        if (--this.stops <= 0) { this.calmDown(); return }
        // Pokes around near where it lost them
        const from = this.lastSeen
        for (let i = 0; i < 20; i++) { const spot = this.nav.snap({ x: from.x + (this.random() - 0.5) * 12, z: from.z + (this.random() - 0.5) * 12 }); if (canSpot(s, spot) && gap(spot, s) > 2) { this.lastSeen = spot; break } }
        this.pause = 1.1; s.time = 0
      }
      return
    }
    this.goal ??= this.wander(prey)
    if (this.walk(this.goal, this.hurry ? spec.search : spec.patrol, dt) || !this.path.length && s.time > 3) { this.pause = this.goal.y ? 2.5 + this.random() * 2.5 : 0.6 + this.random() * 1.6; this.goal = null; this.hurry = false; s.time = 0 }
  }
}

/** Everything that hunts on the ship. They share: nobody is grabbed twice at once, and whoever just got away is left alone by all of them. */
export class MonsterPack {
  private wasHeld = false
  readonly brains: MonsterBrain[]
  constructor(states: readonly MonsterState[], nav: NavGrid, random: () => number = Math.random) { this.brains = states.map(state => new MonsterBrain(state, nav, random)) }
  static fresh(nav: NavGrid, random: () => number): MonsterState[] {
    return MONSTER_KINDS.reduce<MonsterState[]>((all, kind) => [...all, newMonster(kind, nav, random, 1, all)], [])
  }
  get states() { return this.brains.map(brain => brain.state) }
  of(kind: MonsterKind) { return this.brains.find(brain => brain.state.kind === kind) }
  /** Seconds left of a breather, how long this hunt has gone on, and how long nothing has happened */
  readonly pace = { rest: 0, hunt: 0, quiet: 0 }
  private setPace(dt: number, wasHeld: boolean) {
    const { pace } = this, modes = this.brains.map(brain => brain.state.mode)
    const held = modes.includes('grapple'), hunting = held || modes.includes('chase') || modes.includes('lunge')
    pace.rest = Math.max(0, pace.rest - dt)
    pace.hunt = hunting ? pace.hunt + dt : Math.max(0, pace.hunt - dt * 2)
    pace.quiet = hunting || modes.includes('alert') ? 0 : pace.quiet + dt
    if (wasHeld && !held || pace.hunt > PACE.longHunt) { pace.rest = PACE.breather; pace.hunt = 0 }
    const mood = pace.rest > 0 ? 'away' : pace.quiet > PACE.tooQuiet ? 'near' : 'drift'
    this.brains.forEach(brain => brain.setMood(mood))
  }
  /** Everybody in the room as they look today, for the one that dresses up as them */
  looks: readonly Look[] = []
  update(dt: number, prey: Prey[]) {
    this.setPace(dt, this.wasHeld)
    this.wasHeld = this.brains.some(brain => brain.state.mode === 'grapple')
    const mimic = this.of('mimic'), shut = doorShut(mimic?.state, MONSTERS.mimic.burst)
    if (mimic) mimic.looks = this.looks
    for (const brain of this.brains) {
      const others = this.brains.filter(other => other !== brain).map(other => other.state)
      const taken = new Set(others.filter(s => s.mode === 'grapple' || s.mode === 'stunned' || s.mode === 'crush').map(s => s.target))
      // Behind a locked door they are the Mimic's, and nobody else's
      const beyond = (p: Prey) => shut && brain !== mimic && inFlesh(p.x, p.z)
      brain.update(dt, taken.size || shut ? prey.map(p => taken.has(p.id) || beyond(p) ? { ...p, spared: true } : p) : prey, others)
    }
  }
}

function readMonster(value: unknown): MonsterState | null {
  const v = value as Partial<Record<keyof MonsterState, unknown>> | null | undefined
  const number = (n: unknown, low: number, high: number) => typeof n === 'number' && Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : null
  const mode = MONSTER_MODES.find(m => m === v?.mode), kind = MONSTER_KINDS.find(k => k === v?.kind)
  if (!v || !mode || !kind) return null
  const look = v.look as Partial<Spot> | null | undefined, most = MONSTERS[kind].health[1]
  const fields = {
    time: number(v.time, 0, 600), x: number(v.x, -60, 60), z: number(v.z, -70, 70), y: number(v.y ?? 0, 0, 8), yaw: number(v.yaw, -100, 100), health: number(v.health, 0, most), max: number(v.max, 1, most),
    life: number(v.life, 0, 1e6), grabs: number(v.grabs, 0, 1e9), reward: number(v.reward, 0, MONSTERS[kind].reward[1]),
  }
  if (Object.values(fields).some(n => n === null)) return null
  const x = number(look?.x, -60, 60), z = number(look?.z, -70, 70)
  return { ...fields as Record<keyof typeof fields, number>, kind, mode, target: typeof v.target === 'string' ? v.target.slice(0, 64) : null, look: x === null || z === null ? null : { x, z }, ...(kind === 'mimic' && { skin: v.skin ? readLook(v.skin) : null, says: Math.floor(number(v.says ?? 0, 0, CLIPS - 1) ?? 0) }) }
}
/** Other browsers send this, so nothing in it is trusted unchecked: it has to be exactly one of each. */
export function readMonsters(value: unknown): MonsterState[] | null {
  if (!Array.isArray(value) || value.length !== MONSTER_KINDS.length) return null
  const all = value.map(readMonster), sorted = MONSTER_KINDS.map(kind => all.find(m => m?.kind === kind))
  return sorted.every(m => !!m) ? sorted as MonsterState[] : null
}
