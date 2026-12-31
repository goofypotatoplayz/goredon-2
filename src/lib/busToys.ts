import { Vector3 } from 'three'

/** The two things off the bus that go in a hand. Only ever one of them at once. */
export const TRICKS = ['toybus', 'puncher'] as const
export type TrickId = typeof TRICKS[number]
export interface Trick { what: TrickId; hand: 'left' | 'right'; /** Goes up with every honk or clack, and round again after 255 */ n: number; /** Where the bus has driven off to, and which way it is pointing, while it has */ at?: [number, number, number]; yaw?: number }
const near = (n: unknown, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < most
export function readTrick(value: unknown): Trick | undefined {
  const v = value as Partial<Trick> | null | undefined
  if (!v || typeof v !== 'object' || !TRICKS.includes(v.what as TrickId) || v.hand !== 'left' && v.hand !== 'right') return undefined
  const off = v.what === 'toybus' && Array.isArray(v.at) && v.at.length === 3 && v.at.every(n => near(n, 5000)) && near(v.yaw, 7)
  return { what: v.what!, hand: v.hand, n: Number.isInteger(v.n) ? v.n! & 255 : 0, ...(off && { at: [v.at![0], v.at![1], v.at![2]], yaw: v.yaw }) }
}
/** How soon a trigger is worth pulling again */
export const PUNCH_EVERY = 0.16

const turnTo = (from: number, to: number) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d }
export const TOY_BUS = { fast: 2.6, turns: 4.2, far: 12, home: 11, /** The biggest thing it can bounce up */ kerb: 0.13 } as const
/**
 * THE TOY BUS, off on its own. It drops out of the hand, and for as long as the trigger is held it drives wherever that hand is pointing.
 * Then it comes home, through anything in the way, because the alternative is losing it.
 */
export class ToyDrive {
  out = false
  yaw = 0; speed = 0
  readonly at = new Vector3()
  private fall = 0
  private readonly v = new Vector3(); private readonly probe = new Vector3()
  step(dt: number, { home, aim, held, contact, floor }: { home: Vector3; /** Which way to go, 0 for -Z */ aim: number; held: boolean; contact: (at: Vector3) => Vector3 | null; floor: (at: Vector3) => number }): 'off' | 'bump' | 'home' | null {
    if (!this.out) { if (!held) return null; this.out = true; this.at.copy(home); this.yaw = aim; this.speed = 1; this.fall = 0; return 'off' }
    const away = this.v.copy(home).sub(this.at), metres = away.length()
    if (!held || metres > TOY_BUS.far + 4) {
      if (metres > 40 || metres <= TOY_BUS.home * dt + 0.1) { this.back(); return 'home' }
      this.at.addScaledVector(away, TOY_BUS.home * dt / metres); this.yaw += turnTo(this.yaw, Math.atan2(-away.x, -away.z)) * Math.min(1, dt * 12); this.speed = 0
      return null
    }
    // On the end of a string nobody can see, it heads back towards whoever has hold of it
    const way = metres > TOY_BUS.far ? Math.atan2(-away.x, -away.z) : aim, turn = turnTo(this.yaw, way)
    this.yaw += Math.sign(turn) * Math.min(Math.abs(turn), TOY_BUS.turns * dt); this.speed += (TOY_BUS.fast - this.speed) * Math.min(1, dt * 4)
    const x = -Math.sin(this.yaw) * this.speed * dt, z = -Math.cos(this.yaw) * this.speed * dt
    const down = floor(this.probe.copy(this.at)), next = floor(this.probe.set(this.at.x + x, this.at.y, this.at.z + z))
    const wall = this.speed > 0 && (next > this.at.y + TOY_BUS.kerb || Math.abs(contact(this.probe.set(this.at.x + x * 2, Math.max(this.at.y, next) + 0.2, this.at.z + z * 2))?.y ?? 1) < 0.6)
    if (wall) { this.speed *= -0.55; this.fly(dt, down); return this.speed < -0.8 ? 'bump' : null }
    this.at.x += x; this.at.z += z; this.fly(dt, next)
    // Off the edge of the world
    if (this.at.y < home.y - 30) { this.back(); return 'home' }
    return null
  }
  private fly(dt: number, floor: number) { this.fall += 9.81 * dt; this.at.y -= this.fall * dt; if (this.at.y <= floor) { this.at.y = floor; this.fall = 0 } }
  back() { this.out = false; this.speed = 0; this.fall = 0 }
}

// ---- Bits of ticket --------------------------------------------------------------------------------------
export const MOST_CONFETTI = 260
export interface Bit { at: Vector3; going: Vector3; age: number; life: number; colour: number; spin: number; turn: number }
export const PAPER = ['#ff5fb8', '#ffd45e', '#5ff0ff', '#a6ff4d', '#fff6e0', '#ff7a3c'] as const
export class Confetti {
  readonly all: Bit[] = []
  fire(at: Vector3, aim: Vector3, many = 26, random: () => number = Math.random) {
    for (let i = 0; i < many; i++) {
      if (this.all.length >= MOST_CONFETTI) this.all.shift()
      const loose = () => (random() - 0.5) * 2
      this.all.push({ at: at.clone(), going: aim.clone().multiplyScalar(1.4 + random() * 2.4).add(new Vector3(loose() * 0.9, 0.7 + random() * 1.1, loose() * 0.9)), age: 0, life: 1.6 + random() * 1.6, colour: Math.floor(random() * PAPER.length), spin: loose() * 14, turn: random() * 6.3 })
    }
  }
  step(dt: number, floor: (at: Vector3) => number) {
    let kept = 0
    for (const b of this.all) {
      if ((b.age += dt) >= b.life) continue
      // Paper: it stops dead in the air and then takes its time
      b.going.multiplyScalar(Math.exp(-3.4 * dt)); b.going.y -= 2.6 * dt; b.at.addScaledVector(b.going, dt)
      const low = b.going.y < 0 ? floor(b.at) + 0.008 : -Infinity
      if (b.at.y <= low) { b.at.y = low; b.going.set(0, 0, 0) } else b.turn += b.spin * dt
      this.all[kept++] = b
    }
    this.all.length = kept
  }
}
export const confetti = new Confetti()

// ---- What is on your shoulder ------------------------------------------------------------------------------
export const PET = { /** Metres: nobody else comes this close */ minds: 2.1, /** Seconds between one hiss and the next, while they stay there */ again: 5.5, /** and how long one goes on */ lasts: 1.1 } as const
export interface Near { id: string; x: number; y: number; z: number }
/** Whoever is nearest, if anybody is near enough to be hissed at. It has no quarrel with whoever is upstairs. */
export function tooClose(me: Near, people: Iterable<Near>): Near | null {
  let close: Near | null = null, least: number = PET.minds
  for (const p of people) { const d = p.id === me.id || Math.abs(p.y - me.y) > 1.3 ? Infinity : Math.hypot(p.x - me.x, p.z - me.z); if (d < least) { least = d; close = p } }
  return close
}
/** One pet's temper. `mood` is 0 for asleep and 1 for all of its teeth. */
export class Temper {
  mood = 0
  private wait = 0; private left = 0; private who: string | null = null
  /** True on the frame it starts */
  step(dt: number, close: string | null): boolean {
    this.wait = Math.max(0, this.wait - dt); this.left = Math.max(0, this.left - dt)
    // Somebody new gets one straight away, but not two people passing it between them
    const start = !!close && (this.wait <= 0 || close !== this.who && this.wait < PET.again - 2)
    if (start) { this.wait = PET.again; this.left = PET.lasts; this.who = close }
    this.mood += ((this.left > 0 ? 1 : close ? 0.35 : 0) - this.mood) * Math.min(1, dt * (this.left > 0 ? 16 : 5))
    return start
  }
}
