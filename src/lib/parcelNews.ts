import type { Triple } from './btm'

/** The most that goes in one box, and how many of anybody's can be lying about unopened */
export const PARCEL = { most: 100_000, out: 5 } as const
/** What everybody has to agree about when somebody puts DNA in a box for somebody else */
export type ParcelNews =
  /** A machine has been started: which one, and it is the same few seconds for everybody */
  | { kind: 'dna'; what: 'packing'; stand: number }
  /** Out it comes. `to` is the only player who can open it. `old` is for somebody who was not here when it came out. */
  | { kind: 'dna'; what: 'made'; id: string; to: string; dna: number; out: Triple; lands: Triple; old: boolean }
  /** Whoever it is for has pulled the tag off */
  | { kind: 'dna'; what: 'pull'; id: string }
  /** From whoever sent it, to whoever opened it, once: it is yours. Nobody gets anything until this. */
  | { kind: 'dna'; what: 'paid'; id: string }
  /** Whoever sent it has taken it back */
  | { kind: 'dna'; what: 'gone'; id: string }
const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w:.-]{1,90}$/.test(v), int = (v: unknown, low: number, high: number): v is number => Number.isInteger(v) && (v as number) >= low && (v as number) <= high
const three = (v: unknown): v is Triple => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 5000)
export function readParcelNews(v: Record<string, unknown>): ParcelNews | null {
  switch (v.what) {
    case 'packing': return int(v.stand, 0, 63) ? { kind: 'dna', what: 'packing', stand: v.stand } : null
    case 'made': return isId(v.id) && isId(v.to) && int(v.dna, 1, PARCEL.most) && three(v.out) && three(v.lands) ? { kind: 'dna', what: 'made', id: v.id, to: v.to, dna: v.dna, out: v.out, lands: v.lands, old: v.old === true } : null
    case 'pull': case 'paid': case 'gone': return isId(v.id) ? { kind: 'dna', what: v.what, id: v.id } : null
    default: return null
  }
}
