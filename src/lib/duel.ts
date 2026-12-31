import { Vector3 } from 'three'
import { GUN_RANGE, GUN_STATS, isGun, type GunItem } from './guns'

/**
 * Players shooting players. Whoever pulls the trigger says what they hit; the game of whoever was hit decides whether it
 * counts and what is left of them, and tells everybody. So a lost packet can never leave two games disagreeing about who is dead.
 */
export const PARTS = ['head', 'chest', 'left-arm', 'right-arm', 'left-forearm', 'right-forearm', 'left-hand', 'right-hand'] as const
export type Part = typeof PARTS[number]
export const isPart = (value: unknown): value is Part => PARTS.some(part => part === value)

/** How much somebody needs each part, as a multiple of what the bullet does. A head is worth nearly seven hands. */
const WORTH: Record<Part, number> = {
  head: 5, chest: 2.5, 'left-arm': 1.5, 'right-arm': 1.5, 'left-forearm': 1.1, 'right-forearm': 1.1, 'left-hand': 0.75, 'right-hand': 0.75,
}
export const damageOf = (part: Part, gun: GunItem) => WORTH[part] * GUN_STATS[gun].damage
export const PART_NAMES: Record<Part, string> = { head: 'head', chest: 'chest', 'left-arm': 'arm', 'right-arm': 'arm', 'left-forearm': 'forearm', 'right-forearm': 'forearm', 'left-hand': 'hand', 'right-hand': 'hand' }

// ---- What is left of somebody ------------------------------------------------------------------
/** Which parts have been shot to pieces, one bit each, in the order of PARTS */
export type Ruin = number
/** Nothing left standing: their body is on the floor and they are about to wake up behind the gate */
export const BURST = 1 << PARTS.length
export const ruin = (now: Ruin, part: Part): Ruin => now | 1 << PARTS.indexOf(part)
export const isRuined = (now: Ruin | undefined, part: Part) => !!((now ?? 0) & 1 << PARTS.indexOf(part))
export const readRuin = (value: unknown): Ruin => typeof value === 'number' && Number.isInteger(value) && value > 0 && value < BURST * 2 ? value : 0

// ---- Aiming ------------------------------------------------------------------------------------
/** One part of a player as a thick line: everything within `r` of the way from `a` to `b` */
export interface PartShape { part: Part; a: Vector3; b: Vector3; r: number }
/** Where every player on screen really is, filled in by whatever draws them, so bullets land on what can be seen */
export const targets = new Map<string, PartShape[]>()

const ab = new Vector3(), away = new Vector3(), near = new Vector3()
/** How far along a ray (of length 1) it goes into a shape, or Infinity. */
export function enters(from: Vector3, aim: Vector3, { a, b, r }: PartShape): number {
  ab.copy(b).sub(a); away.copy(from).sub(a)
  const long = ab.lengthSq(), along = ab.dot(aim), start = ab.dot(away), ahead = away.dot(aim)
  let best = Infinity
  const consider = (t: number) => { if (t >= 0 && t < best) best = t }
  if (long > 1e-8) {
    const A = long - along * along, B = long * ahead - start * along, C = long * away.lengthSq() - start * start - r * r * long, D = B * B - A * C
    if (A > 1e-9 && D >= 0) { const t = (-B - Math.sqrt(D)) / A, on = start + t * along; if (on > 0 && on < long) consider(t) }
  }
  for (const end of [a, b]) {
    near.copy(from).sub(end)
    const B = near.dot(aim), D = B * B - near.lengthSq() + r * r
    if (D >= 0) consider(-B - Math.sqrt(D))
  }
  return best
}
/** The first part of anybody a bullet goes into, if that is before `reach`. */
export function strike(from: Vector3, aim: Vector3, reach: number, people: Iterable<readonly [string, readonly PartShape[]]>): { id: string; part: Part; at: number } | null {
  let hit: { id: string; part: Part; at: number } | null = null
  for (const [id, shapes] of people) for (const shape of shapes) {
    const at = enters(from, aim, shape)
    if (at < (hit?.at ?? reach)) hit = { id, part: shape.part, at }
  }
  return hit
}

// ---- What games tell each other ----------------------------------------------------------------
/** "I shot you there." Only for the player it hit. */
export interface Wound { /** Counts up, so one that arrives twice only hurts once */ n: number; part: Part; gun: GunItem; aim: [number, number, number] }
/** "That was my head." For everybody. */
export interface Burst { n: number; part: Part; at: [number, number, number]; aim: [number, number, number]; /** It was the last thing keeping them up */ dead: boolean; by: string }

const isTriple = (value: unknown): value is [number, number, number] => Array.isArray(value) && value.length === 3 && value.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1000)
export function readWound(value: unknown): Wound | null {
  const v = value as Partial<Wound> | null | undefined
  return v && Number.isInteger(v.n) && isPart(v.part) && isGun(v.gun) && isTriple(v.aim) ? { n: v.n!, part: v.part, gun: v.gun, aim: v.aim } : null
}
export function readBurst(value: unknown): Burst | null {
  const v = value as Partial<Burst> | null | undefined
  return v && Number.isInteger(v.n) && isPart(v.part) && isTriple(v.at) && isTriple(v.aim) && typeof v.by === 'string' ? { n: v.n!, part: v.part, at: v.at, aim: v.aim, dead: v.dead === true, by: v.by.slice(0, 64) } : null
}

/** Everything that has to be true for a shot to count */
export interface Standoff { sameMap: boolean; blocked: boolean; shooterSafe: boolean; victimSafe: boolean; /** In a locker, in something's hands, or already dead */ outOfReach: boolean; metres: number }
export const counts = (s: Standoff) => s.sameMap && !s.blocked && !s.shooterSafe && !s.victimSafe && !s.outOfReach && s.metres <= GUN_RANGE + 3

/** Refuses shots seen before, and more of them than the gun can fire. */
export class ShotLog {
  private people = new Map<string, { n: number; owed: number; at: number }>()
  accept(from: string, { n, gun }: Pick<Wound, 'n' | 'gun'>, now: number): boolean {
    const rate = GUN_STATS[gun].rate * (GUN_STATS[gun].pellets ?? 1), most = rate * 0.6 + 2, last = this.people.get(from) ?? { n: 0, owed: most, at: now }
    if (n <= last.n) return false
    const owed = Math.min(most, last.owed + (now - last.at) / 1000 * rate * 1.25)
    this.people.set(from, { n, owed: Math.max(0, owed - 1), at: now })
    return owed >= 1
  }
}
