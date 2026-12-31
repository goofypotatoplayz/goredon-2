import type { Bright } from './shades'
import { BRAZIERS, CASES, caseSolids, GATES, gateSolids, MANOR, manorSolids, TOWER } from './manor'
import type { Work } from './manorNews'

/** Everything in the manor that moves, and when. All of it goes by when it was last touched, so every game that heard about it agrees. */
export const HOLY = { /** Seconds it burns, and from being lit to being able to be lit again */ burns: 6, again: 20, /** Metres nothing off the floor will come within */ reach: 4.5 } as const
export const SWING = { opens: 0.6, stays: 4, shuts: 0.9, /** How far round it goes */ turn: 1.75 } as const
export const PORTCULLIS = { drops: 0.35, holds: 4, lifts: 1.3, again: 14 } as const
export const BELL = { /** Seconds they cannot think about anything else, and seconds before anybody can do it again */ calls: 6, again: 24 } as const
const NEVER = -1e9, last: Record<Work, number[]> = { case: CASES.map(() => NEVER), gate: GATES.map(() => NEVER), fire: BRAZIERS.map(() => NEVER), bell: [NEVER] }
const REST: Record<Work, number> = { case: SWING.opens + SWING.stays + SWING.shuts, gate: PORTCULLIS.again, fire: HOLY.again, bell: BELL.again }
const since = (what: Work, which: number, now: number) => (now - (last[what][which] ?? NEVER)) / 1000
export const rested = (what: Work, which: number, now: number) => Math.max(0, Math.min(1, since(what, which, now) / REST[what]))
export const ready = (what: Work, which: number, now: number) => which in last[what] && rested(what, which, now) >= 1
/** Touches one, if it has had its rest. Says whether anything happened. */
export function work(what: Work, which: number, now: number) { if (!ready(what, which, now)) return false; last[what][which] = now; return true }
export const settle = () => { for (const all of Object.values(last)) all.fill(NEVER); setWorks(0) }
const smooth = (t: number) => t * t * (3 - 2 * t)
/** How far open the books are, 0 to 1 */
export function caseOpen(which: number, now: number) { const t = since('case', which, now); return t < 0 ? 0 : t < SWING.opens ? smooth(t / SWING.opens) : t < SWING.opens + SWING.stays ? 1 : 1 - smooth(Math.min(1, (t - SWING.opens - SWING.stays) / SWING.shuts)) }
/** How far down a gate is, 0 to 1 */
export function gateDown(which: number, now: number) { const t = since('gate', which, now), { drops, holds, lifts } = PORTCULLIS; return t < 0 || t >= drops + holds + lifts ? 0 : t < drops ? (t / drops) ** 2 : t < drops + holds ? 1 : 1 - (t - drops - holds) / lifts }
/** How brightly one is burning, 0 to 1: up in a moment, and down in the last half second */
export function burning(which: number, now: number) { const t = since('fire', which, now); return t < 0 || t >= HOLY.burns ? 0 : Math.min(1, t / 0.25, (HOLY.burns - t) / 0.5) }
export const tolling = (now: number) => since('bell', 0, now) < BELL.calls
/** Seconds since anybody last pulled the rope */
export const rung = (now: number) => since('bell', 0, now)
/** Everywhere it is too bright, at the moment */
export const brightSpots = (now: number): Bright[] => BRAZIERS.flatMap((b, i) => burning(i, now) > 0.1 ? [{ x: MANOR.x + b.at[0], y: b.at[1] - 1.35, z: MANOR.z + b.at[2], r: HOLY.reach }] : [])
export const BELL_AT = { x: MANOR.x + TOWER.x, y: 0, z: MANOR.z + TOWER.z } as const
/** Puts everything where it is at this moment, for anybody about to walk into it */
export function setWorks(now: number) {
  caseSolids.forEach((s, i) => { s.gone = caseOpen(i, now) > 0.35 }); gateSolids.forEach((s, i) => { const g = GATES[i], down = gateDown(i, now); s.gone = down < 0.03; s.bottom = g.y + (g.high - g.y) * (1 - down) })
}
export { manorSolids }
