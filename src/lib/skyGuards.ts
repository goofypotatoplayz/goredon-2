import { MathUtils, Vector3 } from 'three'
import { CHESTS, isle, CHEST_ISLES, type ChestId, type ChestSpot } from './clouds'
import { dice } from './cargoTextures'
import { MONSTER_KINDS, type MonsterKind } from './monster'

/**
 * WHAT IS STOOD OVER THE CHESTS. Something out of the hold of the cargo ship, and there is no telling which. It went down the same hole everybody else does. It will not
 * leave the cloud its chest is on, and it does not need to: it only has to get one good swing in. Whoever has been in the clouds longest does the thinking.
 */
export const GUARD = { /** Good thumps, before it goes to bits */ hits: 7, /** Metres from the chest that sets it off, and that it gives up at */ wakes: 15, leaves: 34, speed: 3.5, /** From this far it swings, and that far is what it hits */ reach: 1.6, hits_at: 2.15, /** Seconds: arms up, and then a rest */ winds: 0.55, rest: 1.35, hurt: 0.42,
  /** How hard it knocks somebody, along and up */ shove: [8.2, 4.6], /** Somebody gliding this fast goes straight into it */ rams: 8.5, tall: 1.95 } as const
export const GUARD_MOODS = ['still', 'chase', 'swing', 'hurt', 'down'] as const
export type GuardMood = typeof GUARD_MOODS[number]
export type GuardNews = [kind: number, x: number, y: number, z: number, yaw: number, hits: number, mood: number]
export interface Company { id: string; at: Vector3 }
const v = new Vector3(), turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export class Guard {
  kind: MonsterKind = 'robot'; readonly at = new Vector3(); yaw = 0; hits = 0; mood: GuardMood = 'still'
  /** Seconds in that mood, and how long until it can swing again */
  time = 0; rest = 0
  /** Somebody has been near enough for there to be one */
  there = false
  /** The chest is open, and when that was, in milliseconds, so that it can be moved on */
  open = false; since = 0
  readonly spot: ChestSpot
  private readonly heading = new Vector3(); private swung = false
  constructor(readonly id: ChestId) { this.spot = CHESTS.find(c => c.id === id)! }
  get awake() { return this.there && this.hits > 0 }
  /** Which one it is comes out of the same number that put the chest there */
  pick() { const r = dice(this.spot.seed * 7 + CHESTS.indexOf(this.spot) * 31 + 1); r(); return MONSTER_KINDS[Math.floor(r() * MONSTER_KINDS.length)] }
  wake(kind = this.pick()) { this.kind = kind; this.there = true; this.hits = GUARD.hits; this.mood = 'still'; this.time = 0; this.rest = 0.6; this.yaw = this.spot.yaw; this.at.set(this.spot.x + Math.sin(this.yaw) * 0.95, this.spot.y, this.spot.z + Math.cos(this.yaw) * 0.95); this.at.y = this.floor(this.at.x, this.at.z) ?? this.spot.y; this.heading.copy(this.at) }
  sleep() { this.there = false; this.hits = 0 }
  /** Somewhere else, with something else on it */
  moved() { this.sleep(); this.open = false }
  /** How high its own cloud is there, or nothing at all if that is off the edge of it */
  private floor(x: number, z: number) {
    const i = isle(CHEST_ISLES[this.spot.isle]); let top: number | null = null
    for (const p of i.pads) { const dx = x - i.x - p.x, dz = z - i.z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw); if (Math.abs(dx * c - dz * s) < p.hx - 0.25 && Math.abs(dx * s + dz * c) < p.hz - 0.25) top = Math.max(top ?? -Infinity, i.top + p.up) }
    return top
  }
  /** It has been hit. Says whether that was the end of it. */
  hit(hard: number, way: Vector3) {
    if (!this.awake) return false; this.hits -= hard; const x = this.at.x + way.x * 0.3, z = this.at.z + way.z * 0.3, y = this.floor(x, z); if (y !== null) this.at.set(x, y, z)
    if (this.hits <= 0) { this.mood = 'down'; this.time = 0; this.open = true; return true } if (this.mood !== 'swing' || hard > 1.5) { this.mood = 'hurt'; this.time = 0 } return false
  }
  hear([kind, x, y, z, yaw, hits, mood]: GuardNews) {
    const was = MONSTER_KINDS[kind]; if (!this.there || this.kind !== was) { this.wake(was); this.at.set(x, y, z) }
    this.heading.set(x, y, z); if (this.heading.distanceTo(this.at) > 4) this.at.copy(this.heading); this.yaw = yaw; if (hits < this.hits) this.hits = hits; const next = GUARD_MOODS[mood]; if (next !== this.mood) { this.mood = next; this.time = 0 } if (this.hits <= 0) this.open = true
  }
  told(): GuardNews { const r = (n: number) => Math.round(n * 100) / 100; return [MONSTER_KINDS.indexOf(this.kind), r(this.at.x), r(this.at.y), r(this.at.z), r(turn(this.yaw)), r(this.hits), GUARD_MOODS.indexOf(this.mood)] }
  /** `thinks` is whether this is the game that decides. `struck` is told who it got, and which way they are about to go. */
  step(dt: number, people: readonly Company[], thinks: boolean, struck: (who: string, way: Vector3) => void) {
    const { spot } = this; let prey: Company | null = null, far = Infinity
    for (const p of people) { const d = Math.hypot(p.at.x - spot.x, p.at.z - spot.z) + Math.max(0, Math.abs(p.at.y - 1.5 - spot.y) - 6); if (d < far) { far = d; prey = p } }
    if (thinks && spot.lock === 'guard' && !this.open) { if (!this.there && far < GUARD.wakes) this.wake(); else if (this.awake && far > GUARD.leaves) this.sleep() }
    if (!this.there) return; this.time += dt; this.rest = Math.max(0, this.rest - dt)
    if (this.hits <= 0) { if (this.mood !== 'down') { this.mood = 'down'; this.time = 0 } return }
    if (!thinks) { this.at.lerp(this.heading, 1 - Math.exp(-9 * dt)); return }
    if (this.mood === 'hurt') { if (this.time < GUARD.hurt) return; this.mood = 'chase'; this.time = 0 }
    if (this.mood === 'swing') {
      if (!this.swung && this.time >= GUARD.winds) { this.swung = true; for (const p of people) { v.copy(p.at).sub(this.at); const high = v.y; v.y = 0; const d = v.length(); if (d < GUARD.hits_at && high > -0.6 && high < 3.2) struck(p.id, v.divideScalar(d || 1).clone()) } }
      if (this.time > GUARD.winds + 0.5) { this.mood = 'chase'; this.time = 0; this.rest = GUARD.rest } return
    }
    if (!prey || far > GUARD.wakes + 4) { this.mood = 'still'; return }
    const dx = prey.at.x - this.at.x, dz = prey.at.z - this.at.z, gap = Math.hypot(dx, dz), high = prey.at.y - this.at.y; this.yaw += turn(Math.atan2(dx, dz) - this.yaw) * (1 - Math.exp(-7 * dt))
    if (gap < GUARD.reach && high < 3 && high > -0.5) { if (!this.rest) { this.mood = 'swing'; this.time = 0; this.swung = false } return }
    // Straight at them, or along the edge if that is as near as it can get
    const go = Math.min(gap - 0.9, GUARD.speed * dt), ways = [0, 0.7, -0.7, 1.3, -1.3]; let went = false
    if (go > 0) for (const off of ways) { const a = Math.atan2(dx, dz) + off, x = this.at.x + Math.sin(a) * go, z = this.at.z + Math.cos(a) * go, y = this.floor(x, z); if (y === null || Math.hypot(x - spot.x, z - spot.z) < 0.75 && Math.hypot(this.at.x - spot.x, this.at.z - spot.z) >= Math.hypot(x - spot.x, z - spot.z)) continue; if (off && Math.hypot(prey.at.x - x, prey.at.z - z) > gap - go * 0.2) continue; this.at.x = x; this.at.z = z; this.at.y = MathUtils.damp(this.at.y, y, 14, dt); went = true; break }
    const mood: GuardMood = went ? 'chase' : 'still'; if (mood !== this.mood) { this.mood = mood; this.time = 0 }
  }
  /** How far somewhere is from the middle of it, all the way up */
  from(at: Vector3) { return this.awake ? Math.hypot(at.x - this.at.x, at.z - this.at.z, at.y - MathUtils.clamp(at.y, this.at.y + 0.2, this.at.y + GUARD.tall)) : Infinity }
  /** How far along a line it is, or nothing if the line goes past it */
  ahead(from: Vector3, aim: Vector3, most: number, wide: number) {
    if (!this.awake) return null; let best: number | null = null
    for (const up of [0.5, 1.1, 1.7]) { v.copy(this.at); v.y += up; v.sub(from); const k = MathUtils.clamp(v.dot(aim), 0, most); if (k > 0 && v.addScaledVector(aim, -k).length() < wide + 0.25 + k * 0.01 && (best === null || k < best)) best = k } return best
  }
}
export const guards: readonly Guard[] = CHESTS.map(c => new Guard(c.id))
export const guardOf = (id: ChestId) => guards.find(f => f.id === id)!
/** For anything with an edge on it, or a trigger: says whether there was one there. components/CloudsPlay.tsx does the telling. */
export const swat: { at: ((at: Vector3, reach: number, hard: number, way: Vector3) => boolean) | null; along: ((from: Vector3, aim: Vector3, most: number, wide: number) => { at: Vector3; hit: (hard: number) => void } | null) | null } = { at: null, along: null }
