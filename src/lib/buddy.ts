import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Ground } from './ground'

/**
 * THE BUDDY. Baby Apex: about as tall as a mug, and he thinks he is one of you. He has no legs either. He sits on a shoulder until somebody lifts him
 * off it by an arm. Then he swings, and if he is thrown he flies, and wherever he is put down he gets up and comes after
 * whoever he belongs to on his own two hands. Everything in here is what he does. What he looks like is in Buddy.tsx.
 */
export const MOODS = ['calm', 'happy', 'wow', 'scared', 'dizzy', 'sleepy', 'cheeky', 'proud', 'worried', 'sad', 'curious', 'excited'] as const
export type Mood = typeof MOODS[number]
export type BuddyMode = 'shoulder' | 'held' | 'air' | 'down' | 'walk' | /** Stood on somebody's open hand, or on his way up onto it */ 'hand'
export type BuddyNews = 'lifted' | 'seated' | 'thrown' | 'bump' | 'landed' | 'up' | 'touch' | 'five' | 'poked' | 'step' | 'gasp' | 'lost' | 'petted' | 'aboard'
/** What two of them get up to when they meet, five seconds of each. Both games go by the clock on the wall, so both of them are playing the same thing. */
export const GAMES = ['five', 'chase', 'dance', 'chat'] as const
const GAME = 5
/** How far off he notices another one of him, and how far from his owner he is allowed to go about it */
export const PALS = 5.5, LEASH = 5
/** Seconds of nobody taking any notice before it gets him down, how long being petted cheers him up for, and how long he has had enough of hands for once he has had one */
export const LONELY = 48, CHEERED = 26, FED_UP = 11
/** How he is put together, before he is made as small as he is. `reach` is how long an arm is before anybody stretches it, and `face` how big a ball his head is: a bit wider than he is, the same as everybody else's, and a bit more because he is small. */
export const BUILD = { tall: 0.27, shoulder: 0.136, wide: 0.07, neck: 0.156, head: 0.209, face: 0.064, reach: 0.105 } as const
/** How much of that there really is of him */
export const TINY = 0.7
/** Metres, from the floor under his knuckles */
export const BUDDY = { tall: BUILD.tall * TINY, shoulder: BUILD.shoulder * TINY, wide: BUILD.wide * TINY, head: BUILD.head * TINY, face: BUILD.face * TINY, reach: BUILD.reach * TINY, stretch: 1.6 } as const
/** How close somebody's hand has to be to an arm to have hold of it, and to a shoulder to put him back on it */
export const GRABS = 0.17, SEATS = 0.3
/** A hand laid flat for him: how far he will come for it, how near he has to be to climb on, how long that takes him, and how far above the middle of it he stands. The other way up it only counts down by his feet, or he would be on everybody's hands all day. */
export const PERCH = { across: 1.5, near: 0.2, climbs: 0.85, on: 0.034, high: 0.5, low: 0.17, waits: 0.35, slips: 0.3 } as const
/** Whether a hand is laid flat, from which way its back is facing: 1 is straight up */
export const laidFlat = (backUp: number): BuddyHand['flat'] => backUp < -0.78 ? 'up' : backUp > 0.86 ? 'down' : undefined
/** Metres a second, and how near he likes to stand */
export const WALKS = { stroll: 1.1, run: 3.6, near: 0.85, lost: 11 } as const

export interface BuddyHand { at: Vector3; /** Shut on something, or about to be */ grip: boolean; /** Metres a second */ going: Vector3; /** Somebody else's, which he will touch but nobody can pick him up with */ theirs?: boolean; /** Held out to him on purpose, and not just in the way */ called?: boolean; /** Open and level: palm up, or palm down */ flat?: 'up' | 'down' }
/** Another one of him */
export interface Pal { id: string; at: Vector3; /** On a shoulder, where there is not much to be done with him but wave */ up: boolean; /** Which of the two goes first: they cannot both be chasing */ first: boolean }
export interface BuddyWorld {
  ground: Ground
  /** His owner's eyes, which way they are facing, and the top of the shoulder he sits on */
  eye: Vector3; yaw: number; seat: Vector3; /** How far in he turns to face them while he is up there */ inward?: number
  hands: readonly BuddyHand[]
  /** Things he does not like the look of */
  frights: readonly Vector3[]
  /** Other people, to wave at */
  others: readonly Vector3[]
  /** Other people's */
  pals?: readonly Pal[]
  /** Seconds, by the same clock as everybody else's */
  when?: number
  /** Something lying about that he could have a poke at, and which way it is */
  things: readonly { id: string; at: Vector3 }[]
}
const UP = new Vector3(0, 1, 0), DOWN = 9.8, random2 = (r: () => number) => r() * Math.PI * 2
const a = new Vector3(), b = new Vector3(), c = new Vector3(), m = new Matrix4(), q = new Quaternion(), flat = (v: Vector3) => Math.hypot(v.x, v.z)
const turnTo = (yaw: number, want: number, most: number) => { const off = MathUtils.euclideanModulo(want - yaw + Math.PI, Math.PI * 2) - Math.PI; return yaw + MathUtils.clamp(off, -most, most) }

export class BuddyLife {
  mode: BuddyMode = 'shoulder'
  mood: Mood = 'calm'
  /** Between his knuckles, on the floor */
  readonly at = new Vector3()
  readonly turn = new Quaternion()
  readonly going = new Vector3()
  /** Where each of his hands is going, his own left one first, for as long as it is going anywhere */
  readonly reach: [Vector3 | null, Vector3 | null] = [null, null]
  /** What he has his eyes on */
  readonly look = new Vector3()
  /** Which of `hands` has him, and by which of his arms */
  holds: { hand: number; arm: 0 | 1 }[] = []
  /** Metres walked, for his arms */
  stride = 0
  /** 0 to 1: how much of a run it is */
  pace = 0
  /** Something in his hand worth touching found nothing, or found somebody: seconds since */
  touching = 0
  yaw = 0
  thing: string | null = null
  private readonly body = new Vector3(); private readonly swing = new Vector3(); private readonly spin = new Vector3(); private readonly held = [false, false, false, false]
  private clock = 0; private since = 0; private stuck = 0; private fall = 0; private bored = 2; private doing: 'look' | 'wave' | 'sit' | 'hop' | 'poke' | 'spin' | 'peer' = 'look'; private doneAt = 0; private feeling = 0; private five = 0; private bumped = 0; private stepped = 0; private pats = 0; private far = 0
  private readonly from = new Vector3(); private seatedAt = 0; private wasHand = new Vector3(); private lonely = 0; private cheer = 0; private enough = 0; private waited = 0; private keen = 0; private pal: string | null = null; private pally = 0; private clapped = -1; private flatFor = 0; private perch = -1; private slip = 0; private climbed = 0; private readonly bye = new Vector3(); private readonly peers = new Vector3()
  constructor(private readonly random: () => number = Math.random) {}

  feel(mood: Mood, seconds: number) { this.mood = mood; this.feeling = seconds }
  /** Off the shoulder and on the floor, for anybody with no hand to do it with */
  putDown(world: BuddyWorld) { this.at.set(world.eye.x - Math.sin(world.yaw) * 0.7, world.eye.y - 0.4, world.eye.z - Math.cos(world.yaw) * 0.7); if (world.ground.contact(a.copy(this.at))) this.at.copy(world.seat); this.going.set(0, 0, 0); this.yaw = world.yaw + Math.PI; this.enter('air'); this.lonely = 0; this.feel('happy', 2) }
  sit() { this.lonely = 0; if (this.mode === 'shoulder') return; this.from.copy(this.at); this.seatedAt = this.clock; this.enter('shoulder'); this.feel('proud', 1.6) }
  /** Straight back where he lives, with nothing to show for it */
  home() { this.mode = 'shoulder'; this.holds = []; this.seatedAt = -9; this.reach[0] = this.reach[1] = null; this.mood = 'calm'; this.thing = null }
  /** By the arm, on the end of whichever hand that is */
  lift(hand: number, arm: 0 | 1, at: Vector3) { this.holds = [...this.holds, { hand, arm }]; if (this.mode === 'held') return; this.body.copy(this.at).addScaledVector(UP, BUDDY.shoulder); if (this.body.distanceTo(at) > BUDDY.reach * 2) this.body.copy(at).addScaledVector(UP, -BUDDY.reach); this.swing.copy(this.going); this.enter('held'); this.lonely = 0; this.feel('wow', 0.7) }
  let(hand: number, world: BuddyWorld, going: Vector3): BuddyNews | null {
    this.holds = this.holds.filter(h => h.hand !== hand); if (this.holds.length || this.mode !== 'held') return null
    const speed = going.length()
    if (speed < 1.6 && this.body.distanceTo(world.seat) < SEATS) { this.sit(); return 'seated' }
    // What he was doing on the end of the arm counts for something
    this.going.copy(going).multiplyScalar(1.15).addScaledVector(this.swing, 0.25).clampLength(0, 15); this.spin.set(-(going.z || 0.3), 0, going.x).multiplyScalar(1.6); this.enter('air'); this.feel(speed > 2 ? 'wow' : 'calm', speed > 2 ? 9 : 0.5)
    return speed > 2 ? 'thrown' : null
  }
  private enter(mode: BuddyMode) { this.mode = mode; this.since = this.clock; this.stuck = this.far = 0; this.reach[0] = this.reach[1] = null; this.fall = 0; this.thing = null }
  /** Where one of his shoulders is */
  shoulder(arm: 0 | 1, out: Vector3) { return out.set((arm ? -1 : 1) * BUDDY.wide, BUDDY.shoulder, 0).applyQuaternion(this.turn).add(this.at) }

  step(dt: number, world: BuddyWorld): BuddyNews | null {
    this.clock += dt; this.feeling = Math.max(0, this.feeling - dt); this.five = Math.max(0, this.five - dt); this.lonely += dt; this.cheer = Math.max(0, this.cheer - dt); this.enough = Math.max(0, this.enough - dt); this.keen = Math.max(0, this.keen - dt); this.pally = Math.max(0, this.pally - dt); this.bumped = Math.max(0, this.bumped - dt)
    const { hands } = world; let news: BuddyNews | null = null
    // Anybody's hand that has just shut near one of his arms has him by it
    hands.forEach((hand, i) => {
      const fresh = hand.grip && !this.held[i]; this.held[i] = hand.grip
      if (hand.theirs) return
      const mine = this.holds.some(h => h.hand === i)
      if (mine && !hand.grip) news = this.let(i, world, hand.going) ?? news
      else if (fresh && !mine && this.holds.length < 2) { const [near, arm] = this.nearest(hand.at); if (near < GRABS && !this.holds.some(h => h.arm === arm)) { const first = this.mode !== 'held'; this.lift(i, arm, hand.at); if (first) news = 'lifted' } }
    })
    this.look.copy(world.eye)
    this.flatFor = this.laid(world) >= 0 ? this.flatFor + dt : 0
    const patted = this.mode === 'hand' || this.mode === 'air' || this.mode === 'down' ? null : this.pat(world, dt)
    const more = this.mode === 'held' ? this.dangle(dt, world) : this.mode === 'air' ? this.fly(dt, world) : this.mode === 'down' ? this.lie(dt) : this.mode === 'walk' ? this.walk(dt, world) : this.mode === 'hand' ? this.stand(dt, world) : this.ride(dt, world)
    if (!this.feeling && this.mode !== 'down') this.mood = this.frightened(world, 9) ? 'scared' : this.cheer > 0 ? 'happy' : 'calm'
    return news ?? patted ?? more
  }
  private nearest(at: Vector3): [number, 0 | 1] { let best = Infinity, arm: 0 | 1 = 0; for (const i of [0, 1] as const) { this.shoulder(i, a); b.set((i ? -1 : 1) * 0.035, -BUDDY.reach * 0.6, 0).applyQuaternion(this.turn).add(a); const d = Math.min(at.distanceTo(a), at.distanceTo(b)); if (d < best) { best = d; arm = i } } return [best, arm] }
  private frightened({ frights }: BuddyWorld, within: number) { let best: Vector3 | null = null, close = within; for (const f of frights) { const d = f.distanceTo(this.at); if (d < close) { close = d; best = f } } return best }
  /** The middle of his head, which there is a good deal of */
  crown(out: Vector3) { return out.set(0, BUDDY.head, 0).applyQuaternion(this.turn).add(this.at) }
  /** A hand on his head, going backwards and forwards. Nothing cheers him up like it. Anybody can do it. */
  private pat({ hands }: BuddyWorld, dt: number): BuddyNews | null {
    this.crown(a); let on = false
    for (const h of hands) { const speed = h.going.length(); if (h.grip || h.at.distanceTo(a) > BUDDY.face + 0.12 || h.at.y < a.y - 0.02) continue; on = true; if (speed > 0.12 && speed < 1.4 || h.called) this.pats += (h.called ? 0.085 : speed) * dt }
    if (!on) { this.pats = Math.max(0, this.pats - dt * 0.05); return null }
    if (this.pats < 0.13) return null
    this.pats = 0; this.lonely = 0; this.cheer = CHEERED; this.feel('happy', 3); return 'petted'
  }
  /** Whether that hand is anything to do with him. They are always going past. It has to be held out, close to and still, or be called out for, and he has had enough of it before long. */
  private wants(i: number, { hands }: BuddyWorld, dt: number, reach: number) {
    if (i < 0) { this.waited = Math.max(0, this.waited - dt * 3); return false }
    const h = hands[i]; if (h.called) return true
    if (this.keen > 0) return true
    if (this.enough > 0) return false
    a.copy(h.at).sub(this.at); const quick = h.going.length(), across = flat(a)
    if (quick > 1.1 && across < 0.3) { this.keen = 0.9; return true }
    this.waited = quick < 0.45 && across < reach ? this.waited + dt : Math.max(0, this.waited - dt * 2)
    if (this.waited < 0.55) return false
    this.waited = 0; this.keen = 3.2; return true
  }
  /** A hand held out: open, not going anywhere in a hurry, and not miles above his head */
  private offered({ hands }: BuddyWorld, across: number, up: number) { let best = -1, close = Infinity; hands.forEach((h, i) => { if (h.grip) return; a.copy(h.at).sub(this.at); const d = flat(a); if (d < across && a.y > -0.12 && a.y < up && h.going.length() < 3.4 && d < close) { close = d; best = i } }); return best }
  /** Puts whichever hand is nearer on it. True once it is. */
  private touch(i: number, { hands, eye }: BuddyWorld, dt: number): BuddyNews | null {
    const hand = hands[i], lean = this.reach[0] ? -0.03 : this.reach[1] ? 0.03 : 0, arm: 0 | 1 = this.shoulder(0, a).distanceTo(hand.at) + lean < this.shoulder(1, b).distanceTo(hand.at) ? 0 : 1, away = this.shoulder(arm, a).distanceTo(hand.at)
    this.reach[arm] = (this.reach[arm] ?? b.copy(a).clone()).lerp(hand.at, 1 - Math.exp(-14 * dt)); this.reach[arm ? 0 : 1] = null; this.look.copy(hand.at)
    if (away > BUDDY.reach * BUDDY.stretch + 0.045) { this.touching = 0; if (!this.feeling || this.mood === 'calm') this.feel('worried', 0.2); return null }
    this.lonely = 0; if (!hand.called) this.enough = FED_UP
    const fresh = !this.touching; this.touching += dt; if (this.touching > 0.6) this.look.copy(eye) // Then up at you, to see if you saw
    if (!fresh) return null
    if (hand.going.length() > 1.1 && !this.five) { this.five = 0.8; this.feel('excited', 1.4); return 'five' }
    this.feel('happy', 2.2); return 'touch'
  }

  /** The nearest hand laid flat for him, that he could get to and get up on */
  private laid({ hands }: BuddyWorld, across: number = PERCH.across) {
    let best = -1, close = across
    hands.forEach((h, i) => { if (h.grip || h.theirs || !h.flat || h.going.length() > 1.2) return; a.copy(h.at).sub(this.at); const d = flat(a); if (d < close && a.y > -0.3 && a.y < (h.flat === 'up' ? PERCH.high : PERCH.low)) { close = d; best = i } })
    return best
  }
  /** Which hand he is stood on, or on his way up onto, if there is one */
  get aboard() { return this.mode === 'hand' ? this.perch : -1 }
  private climbOn(i: number) { this.enter('hand'); this.perch = i; this.from.copy(this.at); this.slip = this.climbed = 0; this.lonely = 0; this.going.set(0, 0, 0); this.feel('curious', 1.4) }
  /** Up over the edge of somebody's hand on his own two, round to face them, and then he sits down as if he owns it */
  private stand(dt: number, world: BuddyWorld): BuddyNews | null {
    const hand = world.hands[this.perch]; if (!hand || hand.at.y < -900) { this.enter('air'); return null }
    // Over it goes, and so does he. A wobble is only a wobble.
    this.slip = hand.flat && !hand.grip ? 0 : this.slip + dt
    if (hand.going.length() > 4.5 || this.slip > PERCH.slips) {
      this.going.copy(hand.going).clampLength(0, 12); const fast = this.going.length() > 2.4; if (fast) this.spin.set(-(this.going.z || 0.3), 0, this.going.x).multiplyScalar(1.4)
      if (!fast && this.at.distanceTo(world.seat) < SEATS * 1.4) { this.sit(); return 'seated' }
      this.enter('air'); this.feel(fast ? 'wow' : 'worried', fast ? 9 : 0.6); return fast ? 'thrown' : 'gasp'
    }
    const was = this.climbed; this.climbed = Math.min(1, this.climbed + dt / PERCH.climbs); this.lonely = 0
    const top = c.copy(hand.at); top.y += PERCH.on; const k = this.climbed, along = MathUtils.smoothstep(k, 0.25, 1), up = MathUtils.smoothstep(k, 0, 0.72)
    b.copy(this.at); this.at.set(MathUtils.lerp(this.from.x, top.x, along), MathUtils.lerp(this.from.y, top.y, up), MathUtils.lerp(this.from.z, top.z, along))
    if (k < 1) { this.stride += Math.max(b.distanceTo(this.at), dt * 0.28); this.pace = 0.32; this.yaw = turnTo(this.yaw, Math.atan2(top.x - this.from.x, top.z - this.from.z), 9 * dt); for (const i of [0, 1] as const) this.reach[i] = Math.sin(k * 19 + i * Math.PI) > -0.2 ? (this.reach[i] ?? new Vector3()).copy(top).add(a.set((i ? -1 : 1) * 0.03, -0.012, 0.03).applyQuaternion(this.turn)) : null; this.look.copy(top) }
    else { this.pace = 0; this.reach[0] = this.reach[1] = null; this.yaw = turnTo(this.yaw, Math.atan2(world.eye.x - this.at.x, world.eye.z - this.at.z), 5 * dt) }
    this.turn.setFromAxisAngle(UP, this.yaw)
    const fright = this.frightened(world, 8.5); if (fright && k >= 1) { this.look.copy(fright); const fresh = this.mood !== 'scared'; this.feel('scared', 0.5); if (fresh) return 'gasp'; return null }
    if (was < 1 && k >= 1) { this.feel('proud', 2.2); this.cheer = CHEERED; return 'aboard' }
    if (k >= 1 && world.others.some(o => o.distanceTo(this.at) < 2.5) && Math.sin(this.clock * 0.8) > 0.4) this.wave()
    if (k >= 1 && hand.going.length() > 1.6) this.feel('wow', 0.4)
    return null
  }

  private ride(dt: number, world: BuddyWorld): BuddyNews | null {
    const back = MathUtils.clamp((this.clock - this.seatedAt) / 0.32, 0, 1)
    this.going.copy(world.seat).sub(this.at).divideScalar(Math.max(dt, 0.001)).clampLength(0, 8)
    this.at.lerpVectors(this.from, world.seat, back); if (back < 1) this.at.y += Math.sin(back * Math.PI) * 0.14
    this.yaw = turnTo(this.yaw, world.yaw + Math.PI - (world.inward ?? 0.75), 14 * dt); this.turn.setFromAxisAngle(UP, this.yaw); this.pace = 0
    const laid = back < 1 ? -1 : this.laid(world, 0.4); if (laid >= 0 && world.hands[laid].flat === 'up' && this.flatFor > PERCH.waits) { this.climbOn(laid); return 'touch' }
    const i = back < 1 ? -1 : this.offered(world, 0.34, 0.5); if (this.wants(i, world, dt, 0.34) && !world.hands[i].grip) return this.touch(i, world, dt)
    this.reach[0] = this.reach[1] = null; this.touching = 0
    const fright = this.frightened(world, 12); if (fright) { this.look.copy(fright); if (this.mood !== 'scared') { this.feel('scared', 0.6); return 'gasp' } this.feel('scared', 0.6); return null }
    // Another one of him, going past on somebody else
    const pal = this.nearestPal(world, 4.5)
    if (pal) { this.lonely = 0; this.look.copy(pal.at); if (this.pal !== pal.id) { this.pal = pal.id; this.pally = 3; this.feel('excited', 3) } if (this.pally > 0) this.wave(); return null } else this.pal = null
    if (this.lonely > LONELY * 2 && !this.feeling && Math.sin(this.clock * 0.21) > 0.2) this.feel('sad', 2)
    // Mostly it is you he looks at. He does have a look round.
    if (Math.sin(this.clock * 0.37) > 0.78) this.look.set(world.eye.x - Math.sin(world.yaw + Math.sin(this.clock * 0.9) * 0.9) * 5, world.eye.y - 0.2, world.eye.z - Math.cos(world.yaw + Math.sin(this.clock * 0.9) * 0.9) * 5)
    return null
  }
  private nearestPal({ pals = [] }: BuddyWorld, within: number) { let best: Pal | null = null, close = within; for (const p of pals) { const d = p.at.distanceTo(this.at); if (d < close) { close = d; best = p } } return best }
  private wave() { this.reach[1] = this.shoulder(1, new Vector3()).add(b.set(-0.1 + Math.sin(this.clock * 13) * 0.05, 0.09, 0.05).applyQuaternion(this.turn)) }
  /** The two of them. What they are playing goes by the clock, so nobody has to be told. */
  private play(dt: number, { when = this.clock, eye }: BuddyWorld, pal: Pal, air: boolean): { to: Vector3 | null; speed: number; near: number; news: BuddyNews | null } {
    const game = GAMES[Math.floor(when / GAME) % GAMES.length], turn = Math.floor(when / GAME), t = when % GAME, away = flat(b.copy(pal.at).sub(this.at)); let news: BuddyNews | null = null
    this.look.copy(pal.at).setY(pal.at.y + BUDDY.head); this.lonely = 0; this.doing = 'look'; this.reach[0] = this.reach[1] = null
    if (this.pal !== pal.id) { this.pal = pal.id; this.feel('excited', 2.5); news = 'touch' }
    if (pal.up) { if (this.bored > 1) this.wave(); if (!this.feeling || this.mood === 'calm') this.feel('curious', 0.5); return { to: away > 1.3 ? pal.at.clone().setY(this.at.y) : null, speed: WALKS.stroll, near: 1.1, news } }
    if (game === 'chase') {
      this.feel('excited', 0.4)
      // One runs round and round whoever is nearest, the other runs after, and halfway through they swap
      const runs = pal.first === t > GAME / 2, round = Math.atan2(this.at.z - eye.z, this.at.x - eye.x) + 0.9
      return runs ? { to: new Vector3(eye.x + Math.cos(round) * 1.15, this.at.y, eye.z + Math.sin(round) * 1.15), speed: WALKS.run * 0.62, near: 0.05, news } : { to: pal.at.clone(), speed: WALKS.run * 0.58, near: 0.24, news }
    }
    const close = { to: away > 0.34 || away < 0.17 ? pal.at.clone().addScaledVector(b.copy(this.at).sub(pal.at).setY(0).normalize(), away < 0.17 ? 0.6 : 0) : null, speed: WALKS.stroll * 1.5, near: away < 0.17 ? 0.05 : 0.27, news: news as BuddyNews | null }
    if (away > 0.5) { if (!this.feeling || this.mood === 'calm') this.feel('excited', 0.4); return close }
    if (game === 'five') { this.feel('excited', 0.4); if (t > 0.8 && t < 3.6 && Math.sin(t * 7) > -0.2) { this.reach[1] = pal.at.clone().add(this.at).multiplyScalar(0.5).setY(Math.max(pal.at.y, this.at.y) + BUDDY.shoulder + 0.05); if (this.clapped !== turn) { this.clapped = turn; close.news = 'five' } } }
    else if (game === 'dance') { this.feel('happy', 0.4); if (!air && Math.sin(t * 8) > 0.6) this.going.y = 1.35; if (t > 1.6 && t < 2.8) this.yaw += dt * 5.3; for (const i of [0, 1] as const) this.reach[i] = this.shoulder(i, new Vector3()).add(b.set((i ? -1 : 1) * (0.07 + Math.sin(t * 8 + i) * 0.03), 0.07, 0.03).applyQuaternion(this.turn)) }
    else { this.feel('curious', 0.4); if (pal.first === t < GAME / 2) this.wave() }
    return close
  }
  private dangle(dt: number, { hands, eye, seat }: BuddyWorld): BuddyNews | null {
    const [one, two] = this.holds, first = hands[one?.hand]; if (!first) { this.enter('air'); return null }
    const pivot = c.copy(first.at), both = two && hands[two.hand]; if (both) pivot.add(both.at).multiplyScalar(0.5)
    // A weight on the end of an arm, in steps small enough that it never comes off
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, long = BUDDY.reach * (both ? 0.8 : 1.12)
    for (let i = 0; i < n; i++) {
      this.swing.y -= DOWN * h; this.swing.multiplyScalar(Math.exp(-0.75 * h)); this.body.addScaledVector(this.swing, h)
      a.copy(this.body).sub(pivot); const d = a.length() || 1; if (d > long) { b.copy(pivot).addScaledVector(a, long / d); this.swing.addScaledVector(b.clone().sub(this.body), 1 / h * 0.92).clampLength(0, 14); this.body.copy(b) }
    }
    const up = a.copy(pivot).sub(this.body); if (up.lengthSq() < 1e-6) up.copy(UP); up.normalize()
    // By one arm he hangs crooked, and turns round to see who it is
    const side = both ? 0 : one.arm ? -1 : 1
    this.yaw = turnTo(this.yaw, Math.atan2(eye.x - this.body.x, eye.z - this.body.z) + Math.sin(this.clock * 1.9) * 0.3, 5 * dt)
    b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); b.addScaledVector(up, -b.dot(up)).normalize(); const right = new Vector3().crossVectors(up, b).normalize()
    m.makeBasis(right, up, b); q.setFromRotationMatrix(m).multiply(new Quaternion().setFromAxisAngle(b.set(0, 0, 1), side * -0.42)); this.turn.slerp(q, 1 - Math.exp(-22 * dt))
    this.at.copy(this.body).addScaledVector(up, -BUDDY.shoulder * 0.94); this.going.copy(this.swing)
    this.reach[0] = this.reach[1] = null; for (const h of this.holds) if (hands[h.hand]) this.reach[h.arm] = (this.reach[h.arm] ?? new Vector3()).copy(hands[h.hand].at)
    const wild = this.swing.length(); if (wild > 2.2) this.feel('wow', 0.5); else if (this.body.distanceTo(seat) < SEATS) { this.feel('cheeky', 0.3); this.look.copy(seat) } else if (!this.feeling || this.mood === 'calm') this.feel('happy', 0.4)
    return null
  }
  private fly(dt: number, { ground }: BuddyWorld): BuddyNews | null {
    this.going.y -= DOWN * dt; const mid = a.copy(this.at).addScaledVector(b.set(0, 0.1, 0).applyQuaternion(this.turn), 1), speed = this.going.length(), n = Math.max(1, Math.ceil(speed * dt / 0.12)); let hit = false
    for (let i = 0; i < n; i++) {
      mid.addScaledVector(this.going, dt / n); const face = ground.contact(mid)
      if (face && this.going.dot(face) < 0 && face.y < 0.7) { const into = this.going.dot(face); this.going.addScaledVector(face, -1.45 * into); mid.addScaledVector(face, 0.03); this.spin.multiplyScalar(-0.6); hit = into < -1.5 }
    }
    const turning = this.spin.length(); if (turning > 0.05) { q.setFromAxisAngle(b.copy(this.spin).divideScalar(turning), turning * dt); this.turn.premultiply(q) }
    const floor = ground.floor(b.copy(mid).setY(mid.y + 0.12)); this.at.copy(mid).addScaledVector(b.set(0, -0.1, 0).applyQuaternion(this.turn), 1)
    if (mid.y - 0.065 < floor && this.going.y <= 0) {
      mid.y = floor + 0.065; const hard = -this.going.y
      if (hard > 2.4) { this.going.y = hard * 0.42; this.going.x *= 0.72; this.going.z *= 0.72; this.spin.multiplyScalar(0.7); this.at.copy(mid).addScaledVector(b.set(0, -0.1, 0).applyQuaternion(this.turn), 1); return 'landed' }
      const thrown = this.mood === 'wow'; this.yaw = Math.atan2(this.going.x, this.going.z) + Math.PI; this.at.set(mid.x, floor, mid.z); this.going.set(0, 0, 0)
      if (thrown) { this.enter('down'); this.feel('dizzy', 2.2) } else { this.enter('walk'); this.turn.setFromAxisAngle(UP, this.yaw) }
      return 'landed'
    }
    if (this.clock - this.since > 9 || this.at.y < -400) { this.home(); return 'lost' }
    if (hit && !this.bumped) { this.bumped = 0.25; return 'bump' }
    return null
  }
  /** On his back, having a think */
  private lie(dt: number): BuddyNews | null {
    const t = this.clock - this.since, up = MathUtils.smoothstep(t, 1.1, 1.7); 
    q.setFromAxisAngle(UP, this.yaw).multiply(new Quaternion().setFromAxisAngle(b.set(1, 0, 0), -(1 - up) * 1.35)); this.turn.slerp(q, 1 - Math.exp(-16 * dt)); this.look.set(this.at.x + Math.cos(this.clock * 7), this.at.y + 1, this.at.z + Math.sin(this.clock * 7))
    if (t < 1.8) return null
    this.enter('walk'); this.turn.setFromAxisAngle(UP, this.yaw); this.feel('cheeky', 1.5); return 'up'
  }
  private walk(dt: number, world: BuddyWorld): BuddyNews | null {
    const { ground, eye, yaw, others, things } = world, home = a.copy(eye).sub(this.at), apart = flat(home); let news: BuddyNews | null = null
    const floor = ground.floor(b.copy(this.at).setY(this.at.y + 0.32)), air = this.at.y > floor + 0.02 || this.going.y > 0.1
    if (air) { this.going.y -= DOWN * dt; this.at.y += this.going.y * dt; if (this.at.y <= floor) { this.at.y = floor; if (this.going.y < -5) { this.feel('dizzy', 1.2); news = 'landed' } this.going.y = 0 } } else { this.at.y = floor; this.going.y = 0 }
    // Whoever he belongs to has gone a long way off, or somewhere he cannot follow. He turns up again. Nobody has seen how.
    this.far = apart > WALKS.lost || Math.abs(home.y) > 9 ? this.far + dt * 4 : this.stuck > 3.5 ? this.far + dt : 0
    if (this.far > 1) { this.far = this.stuck = 0; for (const s of [1.1, 0.7, -0.7]) { b.set(eye.x + Math.sin(yaw) * s, eye.y - 0.3, eye.z + Math.cos(yaw) * s); if (!ground.contact(b)) { this.at.copy(b); this.at.y = Math.max(ground.floor(b), eye.y - 4); this.going.set(0, 0, 0); this.feel('cheeky', 1.6); return 'lost' } } this.home(); return 'seated' }
    let to: Vector3 | null = null, speed = 0, near = 0.1, face: Vector3 | null = null
    const laid = this.flatFor > PERCH.waits ? this.laid(world) : -1, fright = this.frightened(world, 8.5), near1 = this.offered(world, fright ? 0.5 : world.hands.some(h => h.called) ? 1.7 : 0.75, fright ? 0.7 : 1.05), hand = this.wants(near1, world, dt, 0.72) ? near1 : -1, pal = !fright && apart < LEASH ? this.nearestPal(world, PALS) : null
    if (hand < 0 || laid >= 0) this.reach[0] = this.reach[1] = null
    if (laid >= 0) {
      // Laid flat, which only ever means one thing
      const at = world.hands[laid].at; b.copy(at).sub(this.at); const across = flat(b); face = at; this.look.copy(at); this.touching = 0; this.stuck = 0; this.doing = 'look'; this.bored = 2; if (!this.feeling || this.mood === 'calm') this.feel('excited', 0.4)
      if (across < PERCH.near && !air) { this.climbOn(laid); return 'touch' }
      to = at.clone(); near = PERCH.near * 0.7; speed = across > 0.6 ? WALKS.stroll * 1.8 : WALKS.stroll
    } else if (hand >= 0) {
      // A hand. He goes to it, and puts his in it.
      const at = world.hands[hand].at; b.copy(at).sub(this.at); const across = flat(b), high = at.y - this.at.y > BUDDY.shoulder + BUDDY.reach * BUDDY.stretch
      face = at; if (across > 0.055) { to = at.clone(); near = 0.045; speed = across > 0.6 ? WALKS.stroll * 1.6 : WALKS.stroll * 0.8 }
      news = this.touch(hand, world, dt) ?? news
      if (high && across < 0.2 && !air && !this.touching && this.random() < dt * 2.2) this.going.y = 1.9
    } else if (fright) {
      this.touching = 0; if (this.mood !== 'scared') news = 'gasp'; this.feel('scared', 0.5); this.look.copy(fright)
      // Behind you, whichever way that is from it
      b.copy(eye).sub(fright).setY(0).normalize(); to = new Vector3(eye.x + b.x * 0.55, this.at.y, eye.z + b.z * 0.55); speed = WALKS.run; near = 0.12; face = fright
    } else if (pal) {
      this.touching = 0; this.bye.copy(pal.at); this.pally = 1.5; const does = this.play(dt, world, pal, air); to = does.to; speed = does.speed; near = does.near; news = does.news ?? news; face = pal.at
    } else {
      // Off it went. He watches where.
      if (this.pal) { if (this.pally > 0) { this.pal = null; this.feel('sad', 3); this.doing = 'look'; this.bored = 3.2 } else this.pal = null }
      if (this.mood === 'sad' && this.pally > 0) this.look.copy(this.bye)
      this.touching = 0
      if (apart > (this.doing === 'poke' ? 3 : this.pace > 0.05 ? WALKS.near : WALKS.near + 0.75)) { to = new Vector3(eye.x + Math.cos(yaw) * 0.4, this.at.y, eye.z - Math.sin(yaw) * 0.4); speed = MathUtils.clamp((apart - 0.5) * 1.35, WALKS.stroll, WALKS.run); near = 0.5; this.bored = 1.5 + this.random() * 2; this.doing = 'look' }
      else news = this.idle(dt, world, others, things) ?? news
      face ??= this.thing && this.doing === 'poke' ? things.find(t => t.id === this.thing)?.at ?? eye : eye
      if (this.doing === 'poke' && this.thing && !to) { const thing = things.find(t => t.id === this.thing); if (thing) { b.copy(thing.at).sub(this.at); if (flat(b) > 0.2) { to = thing.at.clone(); speed = WALKS.stroll; near = 0.17 } } }
    }
    let want = 0
    if (to) { b.copy(to).sub(this.at).setY(0); const d = b.length(); if (d > near) { want = Math.min(speed, (d - near) * 6 + 0.25); b.divideScalar(d); face = d > 0.6 ? to : face ?? to } }
    const was = c.copy(this.at)
    if (want > 0) {
      const move = want * dt; this.at.addScaledVector(b, move)
      // As wide as he is, at about the height of his middle. He goes round things, and hops up on anything he can.
      const wall = ground.contact(a.copy(this.at).addScaledVector(b, 0.06).setY(this.at.y + 0.17)) ?? ground.contact(a.setY(this.at.y + 0.27))
      if (wall && Math.abs(wall.y) < 0.7) { const into = b.dot(wall); this.at.copy(was); if (into < 0) { b.addScaledVector(wall, -into); if (b.lengthSq() < 0.02) b.set(-wall.z, 0, wall.x).multiplyScalar(this.yaw > 0 ? 1 : -1); a.copy(this.at).addScaledVector(b.normalize(), move * 1.2); if (!ground.contact(b.copy(a).setY(a.y + 0.17))) { a.y = this.at.y; this.at.copy(a) } } this.stuck += dt; if (!air && this.random() < dt * 3) this.going.y = 3.1 } else this.stuck = Math.max(0, this.stuck - dt * 2)
    } else this.stuck = 0
    const went = Math.hypot(this.at.x - was.x, this.at.z - was.z); this.stride += went; this.pace = MathUtils.damp(this.pace, MathUtils.clamp(went / Math.max(dt, 1e-3) / WALKS.run, 0, 1), 12, dt)
    if (went > 0 && !air && this.stride - this.stepped > 0.17) { this.stepped = this.stride; news ??= 'step' }
    if (face && this.doing !== 'spin') this.yaw = turnTo(this.yaw, Math.atan2(face.x - this.at.x, face.z - this.at.z), (want > 0 ? 9 : 5) * dt)
    this.turn.setFromAxisAngle(UP, this.yaw)
    return news
  }
  /** What he does with himself when nobody wants anything */
  private idle(dt: number, { eye }: BuddyWorld, others: readonly Vector3[], things: BuddyWorld['things']): BuddyNews | null {
    this.bored -= dt; const t = this.clock - this.doneAt
    if (this.bored < 0) {
      this.bored = 3 + this.random() * 4; this.doneAt = this.clock; const close = things.find(x => x.at.distanceTo(this.at) < 2.6 && Math.abs(x.at.y - this.at.y) < 0.4), roll = this.random()
      this.doing = close && roll < 0.45 ? 'poke' : others.some(o => o.distanceTo(this.at) < 5) && roll < 0.7 ? 'wave' : this.lonely > LONELY || roll < 0.6 ? 'peer' : roll < 0.78 ? 'sit' : roll < 0.9 ? 'hop' : 'spin'; this.thing = this.doing === 'poke' ? close!.id : null; if (this.thing) { this.bored = 7; this.feel('curious', 3) }
      if (this.doing === 'peer') { const way = random2(this.random); this.peers.set(this.at.x + Math.cos(way) * 2, this.at.y + this.random() * 1.2, this.at.z + Math.sin(way) * 2); if (this.lonely > LONELY) this.feel('sad', 3.4); else this.feel('curious', 2.6) }
      if (this.doing === 'hop') { this.going.y = 2.4; this.feel('happy', 1.4) } else if (this.doing === 'wave') this.feel('happy', 2); else if (this.doing === 'spin') this.feel('cheeky', 1.6); else if (this.doing === 'sit') this.feel('sleepy', 2.6)
      return null
    }
    if (this.doing === 'wave') { const who = others.reduce<Vector3 | null>((n, o) => !n || o.distanceTo(this.at) < n.distanceTo(this.at) ? o : n, null) ?? eye; this.look.copy(who); if (t < 2) this.reach[1] = this.shoulder(1, new Vector3()).add(b.set(-0.05 + Math.sin(this.clock * 13) * 0.05, 0.11, 0.02).applyQuaternion(this.turn)) }
    // Sat on his own with his head down, if nobody has been near him. Otherwise he has heard something.
    if (this.doing === 'peer' && t < 3) { if (this.mood === 'sad') this.look.set(this.at.x + Math.sin(this.yaw) * 0.4, this.at.y - 0.05, this.at.z + Math.cos(this.yaw) * 0.4); else this.look.copy(this.peers) }
    if (this.doing === 'spin' && t < 1) this.yaw += dt * 6.283
    if (this.doing === 'poke') {
      const thing = things.find(x => x.id === this.thing); if (!thing) { this.doing = 'look'; this.thing = null; return null }
      this.look.copy(thing.at); b.copy(thing.at).sub(this.at)
      if (flat(b) < 0.24) { const jab = Math.sin(this.clock * 9) > 0.2; this.reach[1] = jab ? thing.at.clone() : null; if (t > 1 && jab && this.bored > 0.2) { this.bored = Math.min(this.bored, 0.9); this.doneAt = this.clock + 9; this.feel('wow', 0.8); return 'poked' } }
    }
    return null
  }
  /** Sitting down, for whoever is drawing him */
  get resting() { return this.mode === 'walk' && this.pace < 0.05 && (this.doing === 'sit' || this.doing === 'peer' && this.mood === 'sad') && this.clock - this.doneAt < 2.8 }
}

// ---- What everybody else is told ------------------------------------------------------------------
type Triple = [number, number, number]
export interface BuddyNow { at: Triple; turn: [number, number, number, number]; mood: number; mode: number; look: Triple; reach?: [Triple | null, Triple | null]; stride: number; pace: number }
const short = (v: Vector3): Triple => [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000], MODES: readonly BuddyMode[] = ['shoulder', 'held', 'air', 'down', 'walk', 'hand']
export const modeOf = (n: number): BuddyMode => MODES[n] ?? 'walk'
/** Nothing at all while he is on a shoulder, where everybody can work out for themselves */
export const tellBuddy = (l: BuddyLife): BuddyNow | undefined => l.mode === 'shoulder' ? undefined : { at: short(l.at), turn: [l.turn.x, l.turn.y, l.turn.z, l.turn.w].map(n => Math.round(n * 1000) / 1000) as BuddyNow['turn'], mood: MOODS.indexOf(l.mood), mode: MODES.indexOf(l.mode), look: short(l.look), ...((l.reach[0] || l.reach[1]) && { reach: [l.reach[0] && short(l.reach[0]), l.reach[1] && short(l.reach[1])] as [Triple | null, Triple | null] }), stride: Math.round(l.stride * 100) / 100 % 1000, pace: Math.round((l.resting ? -1 : l.pace) * 100) / 100 }
const nums = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 5000)
/** Out of somebody else's game, so none of it is taken on trust */
export function readBuddy(value: unknown): BuddyNow | undefined {
  const v = value as Partial<BuddyNow> | null | undefined
  if (!v || !nums(v.at, 3) || !nums(v.turn, 4) || !nums(v.look, 3)) return undefined
  const long = Math.hypot(...v.turn); if (long < 0.5) return undefined
  const hand = (h: unknown): Triple | null => nums(h, 3) ? h as Triple : null
  return { at: v.at as Triple, turn: v.turn.map(n => n / long) as BuddyNow['turn'], look: v.look as Triple, mood: MOODS[Number(v.mood)] ? Number(v.mood) : 0, mode: MODES[Number(v.mode)] ? Number(v.mode) : 4, stride: Number.isFinite(v.stride) ? Number(v.stride) : 0, pace: MathUtils.clamp(Number(v.pace) || 0, -1, 1), ...(Array.isArray(v.reach) && { reach: [hand(v.reach[0]), hand(v.reach[1])] as [Triple | null, Triple | null] }) }
}

// ---- His face --------------------------------------------------------------------------------------
/** Which of the eight mouths, how far his eyebrows are up and how they tip, how big his pupils are, how far each lid is down and up, and how pink he is */
export interface Look { mouth: number; brow: number; tip: number; pupil: number; lid: number; under: number; blush: number }
export const LOOKS: Record<Mood, Look> = {
  calm: { mouth: 0, brow: 0, tip: 0, pupil: 1, lid: 0, under: 0, blush: 0.25 },
  happy: { mouth: 1, brow: 0.07, tip: 0, pupil: 1.12, lid: 0, under: 0.2, blush: 0.9 },
  wow: { mouth: 2, brow: 0.14, tip: 0.05, pupil: 0.8, lid: 0, under: 0, blush: 0.4 },
  scared: { mouth: 7, brow: 0.1, tip: 0.32, pupil: 0.45, lid: 0, under: 0, blush: 0 },
  dizzy: { mouth: 3, brow: 0.02, tip: 0.24, pupil: 0.6, lid: 0.25, under: 0, blush: 0.2 },
  sleepy: { mouth: 5, brow: 0.04, tip: 0.04, pupil: 1, lid: 0.62, under: 0.1, blush: 0.7 },
  cheeky: { mouth: 6, brow: 0.05, tip: -0.14, pupil: 1.05, lid: 0.12, under: 0.14, blush: 0.6 },
  proud: { mouth: 0, brow: 0.1, tip: 0, pupil: 1.05, lid: 0.3, under: 0.24, blush: 0.8 },
  worried: { mouth: 4, brow: 0.05, tip: 0.26, pupil: 0.95, lid: 0, under: 0, blush: 0.1 },
  sad: { mouth: 4, brow: 0.01, tip: 0.42, pupil: 1.16, lid: 0.34, under: 0, blush: 0.05 },
  curious: { mouth: 5, brow: 0.15, tip: -0.06, pupil: 1.2, lid: 0, under: 0, blush: 0.35 },
  excited: { mouth: 1, brow: 0.17, tip: 0, pupil: 1.28, lid: 0, under: 0.08, blush: 1 },
}
