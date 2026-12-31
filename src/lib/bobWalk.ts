import { Vector3 } from 'three'
import type { Ground } from './ground'

/**
 * WHAT GOES ON IN WALKING BOB'S HEAD, and under his feet. He has weight now: he stands on whatever is under him, goes up a
 * kerb, comes down off one, and goes over an edge like anybody else. He wanders about, stops to look at things, takes to people
 * and follows them round, and runs away from anything with claws. One game does his thinking and tells the others where he is.
 */
export const MOODS = ['idle', 'walk', 'follow', 'wave', 'flee'] as const
export type Mood = typeof MOODS[number]
/** Metres from the floor to the middle of his chest. He is the same height as everybody else, and has as many legs. */
export const BOB_STANDS = 0.46
/** What he can step up without thinking, and how far he will drop on purpose: calm, and not */
export const STEP = 0.46, DROP = { calm: 0.7, scared: 2.6 } as const
/** How fast he has to land for his knees to go, if he had any */
export const SPLAT = 7.2
export interface Company { id: string; at: Vector3; /** Got up as a monster, or being one */ beast: boolean; size: number }
export interface Around { ground: Ground; people: readonly Company[]; /** Every other Bob there is */ others: readonly Vector3[]; /** Somewhere that will take his arm off, as things stand */ deadly?: (feet: Vector3) => boolean }
const PACE: Record<Mood, number> = { idle: 0, walk: 1.15, follow: 1.9, wave: 0, flee: 4.4 }, TRIES = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI] as const
const probe = new Vector3(), ahead = new Vector3(), turned = (by: number) => Math.atan2(Math.sin(by), Math.cos(by))
const between = (random: () => number, a: number, b: number) => a + random() * (b - a)

export class Walker {
  /** His feet, or where they would be, and which way he is facing: 0 is down -Z */
  readonly feet = new Vector3(); yaw = 0
  mood: Mood = 'idle'
  /** Metres a second, and how far he has gone, for whoever is drawing it */
  pace = 0; stride = 0
  /** 1 is flat on his back. Goes down to nothing as he gets up. */
  rising = 0
  private fall = 0; private left = 1; private way = 0; private friend: string | null = null; private stuck = 0; private side = 1; private scare: Vector3 | null = null; private bored = new Map<string, number>()
  /** What the game doing his thinking last said, for everybody else's */
  private heard: { at: Vector3; yaw: number; pace: number } | null = null
  constructor(chest: Vector3, yaw = 0, private random: () => number = Math.random) { this.feet.set(chest.x, chest.y - BOB_STANDS, chest.z); this.yaw = this.way = yaw }
  /** The middle of his chest */
  chest(out: Vector3) { return out.copy(this.feet).setY(this.feet.y + BOB_STANDS * (1 - this.rising * 0.5)) }
  get falling() { return this.fall < -0.6 }
  /** Something went off, or somebody hit him */
  frighten(from: Vector3, seconds = 4) { this.scare = from.clone(); this.mood = 'flee'; this.left = seconds }
  /** Nothing in the way, and somewhere to put his feet */
  private clear(way: number, { ground, deadly }: Around, drop: number, far = 0.55) {
    ahead.set(-Math.sin(way), 0, -Math.cos(way))
    for (const up of [0.55, 0.95]) for (const out of [0.3, far]) { const wall = ground.contact(probe.copy(this.feet).addScaledVector(ahead, out).setY(this.feet.y + up)); if (wall && Math.abs(wall.y) < 0.6) return false }
    const floor = ground.floor(probe.copy(this.feet).addScaledVector(ahead, far).setY(this.feet.y + STEP)); if (floor - this.feet.y > STEP || this.feet.y - floor > drop) return false
    return !deadly?.(probe.copy(this.feet).addScaledVector(ahead, far + 0.75).setY(floor))
  }
  private choose({ people }: Around) {
    const near = people.filter(p => !p.beast && p.at.distanceTo(this.feet) < 9 && (this.bored.get(p.id) ?? 0) <= 0).sort((a, b) => a.at.distanceTo(this.feet) - b.at.distanceTo(this.feet))[0], roll = this.random()
    if (near && roll < 0.5) { this.friend = near.id; this.mood = roll < 0.18 ? 'wave' : 'follow'; this.left = roll < 0.18 ? 1.8 : between(this.random, 6, 14); return }
    this.friend = null
    if (roll < 0.72) { this.mood = 'walk'; this.way = this.random() * Math.PI * 2; this.left = between(this.random, 2.5, 7) } else { this.mood = 'idle'; this.way = this.yaw + between(this.random, -1.4, 1.4); this.left = between(this.random, 1.2, 3.5) }
  }
  /** One frame of him. Says how hard he has just landed, if he has: more than `SPLAT` and he will not be staying up. */
  step(dt: number, around: Around): number {
    const { ground, people, others } = around; let landed = 0
    // ---- Gravity, which he has only just been told about
    const floor = ground.floor(probe.copy(this.feet).setY(this.feet.y + STEP)), over = this.feet.y - floor
    if (over > 0.02 || this.fall > 0) { this.fall -= 9.81 * dt; this.feet.y += this.fall * dt; if (this.feet.y <= floor) { landed = -this.fall; this.feet.y = floor; this.fall = 0 } } else { this.fall = 0; this.feet.y += (floor - this.feet.y) * Math.min(1, dt * 14) }
    this.rising = Math.max(0, this.rising - dt / 0.9); for (const [id, s] of this.bored) if (s > 0) this.bored.set(id, s - dt)
    if (this.rising > 0) { this.pace = 0; return landed }
    // ---- What is worth worrying about comes first
    let worst: Vector3 | null = null, close = 1; for (const p of people) if (p.beast) { const far = p.at.distanceTo(this.feet) / (5 + p.size * 1.6); if (far < close) { close = far; worst = p.at } }
    if (worst) { this.scare = (this.scare ?? new Vector3()).copy(worst); this.mood = 'flee'; this.left = Math.max(this.left, 1.6) }
    if ((this.left -= dt) <= 0) { if (this.mood === 'follow' && this.friend) this.bored.set(this.friend, 12); if (this.mood === 'flee') this.scare = null; this.choose(around) }
    const friend = this.friend ? people.find(p => p.id === this.friend && !p.beast) : undefined; let want = PACE[this.mood]
    if (this.mood === 'flee' && this.scare) this.way = Math.atan2(this.scare.x - this.feet.x, this.scare.z - this.feet.z)
    else if (this.mood === 'follow' || this.mood === 'wave') {
      if (!friend || friend.at.distanceTo(this.feet) > 14) this.left = 0
      else { this.way = Math.atan2(this.feet.x - friend.at.x, this.feet.z - friend.at.z); const far = Math.hypot(friend.at.x - this.feet.x, friend.at.z - this.feet.z); if (this.mood === 'follow') want *= Math.max(0, Math.min(1, (far - 1.7) / 1.2)) }
    }
    // ---- And round whatever is in the way of it
    let way = this.way
    if (want > 0.05 && !this.falling) {
      const drop = this.mood === 'flee' ? DROP.scared : DROP.calm, by = TRIES.find(t => this.clear(this.way + t * this.side, around, drop))
      if (by === undefined) { want = 0; this.stuck += dt } else { way = this.way + by * this.side; if (Math.abs(by) > 0.9) { this.stuck += dt; if (this.mood === 'walk' && this.stuck > 0.3) { this.way = way; this.stuck = 0 } } else this.stuck = Math.max(0, this.stuck - dt) }
      if (this.stuck > 1.2) { this.stuck = 0; this.side *= -1; if (this.mood !== 'flee') this.left = 0 }
    }
    this.yaw += turned(way - this.yaw) * Math.min(1, dt * (this.mood === 'flee' ? 11 : 6)); const facing = Math.max(0, Math.cos(way - this.yaw))
    this.pace += (want * facing - this.pace) * Math.min(1, dt * 7)
    if (this.pace > 0.02) { const far = this.pace * dt; if (this.falling || this.clear(this.yaw, around, this.mood === 'flee' ? DROP.scared : DROP.calm, 0.4)) { this.feet.x -= Math.sin(this.yaw) * far; this.feet.z -= Math.cos(this.yaw) * far; this.stride += far } else this.pace *= 0.6 }
    // Two of him will not fit in the same place
    for (const o of others) { const x = this.feet.x - o.x, z = this.feet.z - o.z, far = Math.hypot(x, z); if (far < 0.75 && far > 1e-3 && Math.abs(o.y - this.feet.y) < 1.2) { const push = Math.min(0.03, (0.75 - far) * dt * 5) / far; this.feet.x += x * push; this.feet.z += z * push } }
    for (const up of [0.4, 0.9]) { const out = ground.contact(probe.copy(this.feet).setY(this.feet.y + up)); if (out && Math.abs(out.y) < 0.6) { this.feet.x += out.x * dt * 2.4; this.feet.z += out.z * dt * 2.4 } }
    return landed
  }
  /** Somebody else is doing his thinking, and this is what they said */
  hear(at: readonly [number, number, number], yaw: number, pace: number, mood: Mood) { this.heard = { at: new Vector3(...at), yaw, pace }; this.mood = mood }
  /** Goes to where he was last heard of, and a bit further, since that was a while ago */
  follow(dt: number, ground: Ground) {
    this.rising = Math.max(0, this.rising - dt / 0.9); const h = this.heard; if (!h) return
    h.at.x -= Math.sin(h.yaw) * h.pace * dt; h.at.z -= Math.cos(h.yaw) * h.pace * dt; if (this.feet.distanceTo(h.at) > 4) this.feet.copy(h.at)
    const k = Math.min(1, dt * 9); this.feet.lerp(h.at, k); const floor = ground.floor(probe.copy(this.feet).setY(this.feet.y + STEP)); if (Math.abs(floor - this.feet.y) < 0.3) this.feet.y = floor
    this.yaw += turned(h.yaw - this.yaw) * k; this.pace += (h.pace - this.pace) * k; this.stride += this.pace * dt
  }
}
