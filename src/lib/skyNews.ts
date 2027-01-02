import type { Triple } from './btm'
import { GEMS, STORM } from './skyDragon'
import { GUARD, GUARD_MOODS, type GuardNews } from './skyGuards'
import { ALL_CRATES, CRATES, HOUSES, TWIST } from './skyTwister'
import { CHEST_ISLES, CHESTS, type ChestId } from './clouds'
import { MONSTER_KINDS } from './monster'

/** What goes on in the Clouds that everybody in them has to agree about */
export type SkyNews =
  /** It has started, or it was already going when somebody got here: how long ago, which one it is, and what is out of it */
  | { kind: 'sky'; what: 'storm'; age: number; seed: number; got: number }
  | { kind: 'sky'; what: 'gem'; which: number }
  /** A chest has gone somewhere else, or this is where it was when somebody got here */
  | { kind: 'sky'; what: 'chest'; chest: ChestId; isle: number; seed: number; open: 0 | 1 }
  /** Where whatever is stood over one of them has got to */
  | { kind: 'sky'; what: 'guard'; chest: ChestId; guard: GuardNews }
  | { kind: 'sky'; what: 'swat'; chest: ChestId; hard: number; way: Triple }
  /** It has got whoever this is for, and that is the way they went */
  | { kind: 'sky'; what: 'shove'; way: Triple }
  /** Somebody has fallen in */
  | { kind: 'sky'; what: 'eaten'; at: Triple; yaw: number }
  /** The big wind: how long ago, which one, and which of the crates in it have gone */
  | { kind: 'sky'; what: 'twister'; age: number; seed: number; got: number }
  | { kind: 'sky'; what: 'crate'; which: number }
const num = (v: unknown, low: number, high: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high
const int = (v: unknown, low: number, high: number): v is number => num(v, low, high) && Number.isInteger(v)
const chest = (v: unknown): v is ChestId => CHESTS.some(c => c.id === v), guarded = (v: unknown): v is ChestId => CHESTS.some(c => c.id === v && c.lock === 'guard'), three = (v: unknown, most: number): v is Triple => Array.isArray(v) && v.length === 3 && v.every(n => num(n, -most, most))
export function readSkyNews(v: Record<string, unknown>): SkyNews | null {
  switch (v.what) {
    case 'storm': return num(v.age, 0, STORM.gathers + STORM.fight + STORM.leaves) && int(v.seed, 1, 1e6) && int(v.got, 0, (1 << GEMS.length) - 1) ? { kind: 'sky', what: 'storm', age: v.age, seed: v.seed, got: v.got } : null
    case 'gem': return int(v.which, 0, GEMS.length - 1) ? { kind: 'sky', what: 'gem', which: v.which } : null
    case 'chest': return chest(v.chest) && int(v.isle, 0, CHEST_ISLES.length - 1) && int(v.seed, 1, 1e6) && int(v.open, 0, 1) ? { kind: 'sky', what: 'chest', chest: v.chest, isle: v.isle, seed: v.seed, open: v.open as 0 | 1 } : null
    case 'guard': { const g = v.guard; return guarded(v.chest) && Array.isArray(g) && g.length === 7 && int(g[0], 0, MONSTER_KINDS.length - 1) && g.slice(1, 4).every(n => num(n, -400, 400)) && num(g[4], -7, 7) && num(g[5], -20, GUARD.hits) && int(g[6], 0, GUARD_MOODS.length - 1) ? { kind: 'sky', what: 'guard', chest: v.chest, guard: g as unknown as GuardNews } : null }
    case 'swat': return guarded(v.chest) && num(v.hard, 0, 9) && three(v.way, 2) ? { kind: 'sky', what: 'swat', chest: v.chest, hard: v.hard, way: v.way } : null
    case 'shove': return three(v.way, 2) ? { kind: 'sky', what: 'shove', way: v.way } : null
    case 'eaten': return three(v.at, 400) && num(v.yaw, -13, 13) ? { kind: 'sky', what: 'eaten', at: v.at, yaw: v.yaw } : null
    case 'twister': return num(v.age, 0, TWIST.lasts) && int(v.seed, 1, 1e6) && int(v.got, 0, ALL_CRATES) ? { kind: 'sky', what: 'twister', age: v.age, seed: v.seed, got: v.got } : null
    case 'crate': return int(v.which, 0, HOUSES.length * CRATES.length - 1) ? { kind: 'sky', what: 'crate', which: v.which } : null
    default: return null
  }
}
