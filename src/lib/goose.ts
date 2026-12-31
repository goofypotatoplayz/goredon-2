import type { NavGrid, Spot } from './navGrid'

/**
 * Players know him as Puppy; the code and the messages between games keep his first name, the goose.
 *
 * roam/idle: his own business · visit: walking up to someone · greet: sniffing them, panting, then a
 * wiggle, all four feet on the floor · feast: heading for a dead dummy · eat: eating it · cough: just had a cookie ·
 * chase: hunting whoever fed him · swallow: eating them · treat: enjoying a dog treat ·
 * snuggle: off to see Kitty · nap: lying down next to Kitty
 */
export const GOOSE_MODES = ['idle', 'roam', 'visit', 'greet', 'feast', 'eat', 'cough', 'chase', 'swallow', 'treat', 'snuggle', 'nap'] as const
export type GooseMode = typeof GOOSE_MODES[number]

export interface GooseState extends Spot {
  mode: GooseMode
  /** Seconds spent in this mode */
  time: number
  yaw: number
  /** Player he is dealing with: visited, chased, swallowed, or the owner of the dummy he is eating */
  target: string | null
  /** What he is looking at */
  focus: Spot
}
export interface GoosePerson extends Spot { id: string; /** Direction they face, as a yaw looking down -Z */ yaw: number; /** Scenery he may visit but never hunts */ statue?: boolean }
export interface Corpse extends Spot { owner: string }
export interface GooseWorld { people: GoosePerson[]; corpses: Corpse[]; nav: NavGrid }

/** He towers over players, who stand about 1.2 m tall: this makes him just over 3 m */
export const GOOSE_SCALE = 1.6
export const COUGH_SECONDS = 4.2
export const SWALLOW_SECONDS = 6
/** Greeting: sniffing and panting first, then an excited wiggle */
export const WIGGLE_FROM = 2.8
export const GREET_SECONDS = 7.5
export const BITE_SECONDS = 0.85
/** A dog treat: munching first, then a happy spin and a pant */
export const TREAT_SECONDS = 6
export const TREAT_EATEN = 1.7
export const SPIN_SECONDS = 1.3
export const NAP_SECONDS = 5
/** Beside Kitty, clear of his feet even when he is full-grown, facing out into the ship */
export const NAP_SPOT = { x: 5.85, z: -15, yaw: -0.75 }
/** Nothing distracts him in these, least of all another snack */
export const GOOSE_BUSY: readonly GooseMode[] = ['cough', 'chase', 'swallow', 'treat']
export const GOOSE_START: Spot = { x: -4.5, z: -9 }
const EAT_RANGE = 1.05 * GOOSE_SCALE
const CATCH_RANGE = 1.05 * GOOSE_SCALE

export const newGoose = (): GooseState => ({ mode: 'idle', time: 0, ...GOOSE_START, yaw: 0, target: null, focus: { x: 0, z: 0 } })

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)
/** Slow enough to give a head start, then faster than anyone can run. */
export const chaseSpeed = (time: number) => Math.min(6.2, 2.6 + time * 0.45)

/** Decides what the goose does. Only one player's game runs this; everyone else follows its state. */
export class GooseBrain {
  private route: Spot[] = []
  private routeFor: Spot | null = null
  private routeAge = 0
  private rest = 2.5
  private untilVisit = 9
  private untilNap = 30
  private lastVisited: string | null = null

  constructor(public state: GooseState = newGoose(), private random: () => number = Math.random) {}

  private enter(mode: GooseMode, target: string | null = null) {
    this.state.mode = mode; this.state.time = 0; this.state.target = target
    this.route = []; this.routeFor = null
    if (mode === 'idle') this.rest = 1.5 + this.random() * 2.5
  }

  /** Someone gave him a cookie. Returns false while he is too busy to take it. */
  feedCookie(id: string): boolean {
    if (GOOSE_BUSY.includes(this.state.mode)) return false
    this.enter('cough', id)
    return true
  }

  /** Someone gave him a dog treat. He loves those. Returns false while he is too busy to take it. */
  feedTreat(id: string): boolean {
    if (GOOSE_BUSY.includes(this.state.mode)) return false
    this.enter('treat', id)
    return true
  }

  update(dt: number, world: GooseWorld) {
    const s = this.state
    s.time += dt
    this.untilVisit -= dt
    this.untilNap -= dt
    const target = world.people.find(p => p.id === s.target && !p.statue)
    const meal = world.corpses[0]
    if (meal && ['idle', 'roam', 'visit', 'greet', 'snuggle'].includes(s.mode)) this.enter('feast', meal.owner)

    switch (s.mode) {
      case 'idle':
        if (s.time > this.rest) {
          if (this.untilNap <= 0) { this.enter('snuggle'); break }
          const next = this.untilVisit <= 0 ? this.pickPerson(world) : null
          if (next) { this.enter('visit', next.id); this.lastVisited = next.id } else this.enter('roam')
        }
        break
      case 'roam': {
        this.routeFor ??= world.nav.randomSpot(this.random)
        if (this.walk(dt, world.nav, this.routeFor, 1.15) || s.time > 20) this.enter('idle')
        break
      }
      case 'visit': {
        const person = world.people.find(p => p.id === s.target)
        if (!person || s.time > 25) { this.untilVisit = 8; this.enter('idle'); break }
        s.focus = { x: person.x, z: person.z }
        // Come round to the front, where they can see him, passing beside them rather than through them
        const ahead = { x: -Math.sin(person.yaw), z: -Math.cos(person.yaw) }
        const inFront = (s.x - person.x) * ahead.x + (s.z - person.z) * ahead.z > 0.4
        const side = (s.x - person.x) * -ahead.z + (s.z - person.z) * ahead.x < 0 ? -2.2 : 2.2
        const goal = inFront ? { x: person.x + ahead.x * 2.7, z: person.z + ahead.z * 2.7 } : { x: person.x + ahead.x * 0.9 - ahead.z * side, z: person.z + ahead.z * 0.9 + ahead.x * side }
        const arrived = this.walk(dt, world.nav, goal, 1.5, true)
        // Someone facing a wall leaves no room in front, so beside them has to do
        if (arrived && (inFront || distance(s, person) < 3.5)) this.enter('greet', person.id)
        break
      }
      case 'greet': {
        const person = world.people.find(p => p.id === s.target)
        if (person) { s.focus = { x: person.x, z: person.z }; this.face(dt, person, 4) }
        if (!person || s.time > GREET_SECONDS || distance(s, person) > 5.5) { this.untilVisit = 14 + this.random() * 12; this.enter('idle') }
        break
      }
      case 'feast': {
        const body = world.corpses.find(c => c.owner === s.target)
        if (!body) { this.enter('idle'); break }
        s.focus = { x: body.x, z: body.z }
        const near = distance(s, body)
        if (near < EAT_RANGE) this.enter('eat', body.owner)
        // The last stretch is walked straight at the body, which may lie against something solid
        else if (near < 2.8) this.advance(dt, body, 2.4)
        else this.walk(dt, world.nav, body, 2.6)
        break
      }
      case 'eat': {
        const body = world.corpses.find(c => c.owner === s.target)
        if (!body || s.time > 20) { this.untilVisit = Math.max(this.untilVisit, 5); this.enter('idle'); break }
        s.focus = { x: body.x, z: body.z }
        this.face(dt, body, 5)
        if (distance(s, body) > EAT_RANGE + 0.6) this.enter('feast', body.owner)
        break
      }
      case 'treat': {
        const giver = world.people.find(p => p.id === s.target)
        if (giver) s.focus = { x: giver.x, z: giver.z }
        if (s.time > TREAT_EATEN && s.time < TREAT_EATEN + SPIN_SECONDS) s.yaw += dt * Math.PI * 2 / SPIN_SECONDS
        else if (giver) this.face(dt, giver, 4)
        if (s.time > TREAT_SECONDS) { this.untilVisit = Math.max(this.untilVisit, 6); this.enter('idle') }
        break
      }
      case 'snuggle':
        if (s.time > 40) { this.untilNap = 15; this.enter('idle'); break }
        if (this.walk(dt, world.nav, NAP_SPOT, 1.3)) this.enter('nap')
        break
      case 'nap': {
        const ahead = { x: s.x + Math.sin(NAP_SPOT.yaw) * 2, z: s.z + Math.cos(NAP_SPOT.yaw) * 2 }
        s.focus = ahead
        this.face(dt, ahead, 3)
        if (s.time > NAP_SECONDS) { this.untilNap = 40 + this.random() * 30; this.enter('idle') }
        break
      }
      case 'cough':
        if (!target) { this.enter('idle'); break }
        s.focus = { x: target.x, z: target.z }
        this.face(dt, target, 2.5)
        if (s.time > COUGH_SECONDS) this.enter('chase', target.id)
        break
      case 'chase': {
        if (!target) { this.enter('idle'); break }
        s.focus = { x: target.x, z: target.z }
        const near = distance(s, target)
        // His reach grows, so hiding somewhere he does not fit only buys time
        if (near < CATCH_RANGE + Math.max(0, s.time - 9) * 0.35) { this.enter('swallow', target.id); break }
        if (near < 3) this.advance(dt, target, chaseSpeed(s.time), world.nav)
        else this.walk(dt, world.nav, target, chaseSpeed(s.time))
        break
      }
      case 'swallow':
        if (!target && s.time > 0.5) { this.untilVisit = 12; this.enter('idle'); break }
        if (s.time > SWALLOW_SECONDS) { this.untilVisit = 16; this.enter('idle') }
        break
    }
  }

  private pickPerson(world: GooseWorld): GoosePerson | null {
    if (!world.people.length) return null
    const others = world.people.filter(p => p.id !== this.lastVisited)
    const pool = others.length ? others : world.people
    return pool[Math.min(pool.length - 1, Math.floor(this.random() * pool.length))]
  }

  /** Follow a route towards a goal that may be moving. True once there. */
  private walk(dt: number, nav: NavGrid, goal: Spot, speed: number, watching = false): boolean {
    const s = this.state
    this.routeAge += dt
    if (!this.route.length || !this.routeFor || (this.routeAge > 0.35 && distance(this.routeFor, goal) > 0.4)) {
      this.route = nav.path(s, goal); this.routeFor = { x: goal.x, z: goal.z }; this.routeAge = 0
    }
    const next = this.route[0]
    if (!next) return true
    if (!watching) s.focus = next
    this.advance(dt, next, speed)
    if (distance(s, next) < 0.12) this.route.shift()
    return !this.route.length
  }

  private advance(dt: number, to: Spot, speed: number, nav?: NavGrid) {
    const s = this.state, left = distance(s, to)
    if (left < 1e-4) return
    const off = this.face(dt, to, 3 + speed)
    // Turn first, then go: he slows right down for sharp corners
    const step = Math.min(left, speed * dt * Math.max(0.12, Math.cos(Math.min(Math.PI / 2, off))))
    const x = s.x + (to.x - s.x) / left * step, z = s.z + (to.z - s.z) / left * step
    if (nav && !nav.isFree({ x, z }) && nav.isFree(s)) return
    s.x = x; s.z = z
  }

  /** Turn towards a spot. Returns how far off he still is. */
  private face(dt: number, to: Spot, rate: number): number {
    const s = this.state
    const off = Math.atan2(Math.sin(Math.atan2(to.x - s.x, to.z - s.z) - s.yaw), Math.cos(Math.atan2(to.x - s.x, to.z - s.z) - s.yaw))
    s.yaw += Math.sign(off) * Math.min(Math.abs(off), rate * dt)
    return Math.abs(off)
  }
}

/** The goose's state as sent by another player, or null when it makes no sense. */
export function readGoose(value: unknown): GooseState | null {
  const v = value as GooseState | null | undefined
  if (!v || !GOOSE_MODES.includes(v.mode)) return null
  if (![v.time, v.x, v.z, v.yaw, v.focus?.x, v.focus?.z].every(n => typeof n === 'number' && Number.isFinite(n))) return null
  const inside = (spot: Spot) => ({ x: Math.min(8.8, Math.max(-8.8, spot.x)), z: Math.min(15.8, Math.max(-17.8, spot.z)) })
  return { mode: v.mode, time: Math.max(0, v.time), ...inside(v), yaw: v.yaw, target: typeof v.target === 'string' ? v.target.slice(0, 64) : null, focus: inside(v.focus) }
}
