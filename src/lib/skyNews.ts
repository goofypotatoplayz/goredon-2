import type { Triple } from './btm'
import { GEMS, STORM } from './skyDragon'
import type { CrowNews } from './skyFlock'
import { CHESTS, type ChestId } from './clouds'

/** What goes on in the Clouds that everybody in them has to agree about */
export type SkyNews =
  /** It has started, or it was already going when somebody got here: how long ago, which one it is, and what is out of it */
  | { kind: 'sky'; what: 'storm'; age: number; seed: number; got: number }
  | { kind: 'sky'; what: 'gem'; which: number }
  /** Where every crow over one chest has got to */
  | { kind: 'sky'; what: 'crows'; chest: ChestId; crows: CrowNews[] }
  | { kind: 'sky'; what: 'swat'; chest: ChestId; which: number; hard: number; way: Triple }
  | { kind: 'sky'; what: 'peck' }
const num = (v: unknown, low: number, high: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high
const int = (v: unknown, low: number, high: number): v is number => num(v, low, high) && Number.isInteger(v)
const chest = (v: unknown): v is ChestId => CHESTS.some(c => c.id === v && c.lock === 'birds')
export function readSkyNews(v: Record<string, unknown>): SkyNews | null {
  switch (v.what) {
    case 'storm': return num(v.age, 0, STORM.gathers + STORM.fight + STORM.leaves) && int(v.seed, 1, 1e6) && int(v.got, 0, (1 << GEMS.length) - 1) ? { kind: 'sky', what: 'storm', age: v.age, seed: v.seed, got: v.got } : null
    case 'gem': return int(v.which, 0, GEMS.length - 1) ? { kind: 'sky', what: 'gem', which: v.which } : null
    case 'crows': return chest(v.chest) && Array.isArray(v.crows) && v.crows.length > 0 && v.crows.length <= CHESTS.find(c => c.id === v.chest)!.birds && v.crows.every(c => Array.isArray(c) && c.length === 5 && c.slice(0, 3).every(n => num(n, -400, 400)) && num(c[3], -20, 9) && int(c[4], 0, 1)) ? { kind: 'sky', what: 'crows', chest: v.chest, crows: v.crows as CrowNews[] } : null
    case 'swat': return chest(v.chest) && int(v.which, 0, 11) && num(v.hard, 0, 9) && Array.isArray(v.way) && v.way.length === 3 && v.way.every(n => num(n, -2, 2)) ? { kind: 'sky', what: 'swat', chest: v.chest, which: v.which, hard: v.hard, way: v.way as Triple } : null
    case 'peck': return { kind: 'sky', what: 'peck' }
    default: return null
  }
}
