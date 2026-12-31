import { Vector3 } from 'three'
import type { Outfit } from './cosmetics'

/**
 * Being held against a wall by something a good deal stronger than you are, and walked along it. It is the wall that does it.
 * Nothing in here knows who anybody is: it is told where the middle of them has got to, and says when some of them has come off.
 */
/** Metres of wall between somebody whole and somebody who is only their bones */
export const TO_BONE = 11
/** Metres from the middle of somebody that a wall can be and still be touching them, how fast they have to be going along it, and milliseconds between saying so */
export const SCRAPES = { near: 0.52, slowest: 0.45, every: 110, most: 1.4 } as const
/** Nothing to see, arms gone to bone, face and front gone, and all of it gone */
export type Worn = 0 | 1 | 2 | 3
export const wornBy = (raw: number): Worn => raw >= 1 ? 3 : raw >= 0.62 ? 2 : raw >= 0.28 ? 1 : 0
/** What that leaves their hands looking like, to whoever they belong to. There is already a costume for each. */
export const underneath = (outfit: Outfit, worn: Worn): Outfit => worn > 1 ? 'skeleton' : worn && outfit !== 'skeleton' ? 'survivor' : outfit

export interface Scrape { from: Vector3; to: Vector3; /** Out of the wall */ facing: Vector3; metres: number }
const probe = new Vector3(), along = new Vector3(), WAYS = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return new Vector3(Math.sin(a), 0, Math.cos(a)) })
/** The nearest wall to somewhere, if there is one near enough: fills in a place that is on it, and which way it faces */
export function wallBy(middle: Vector3, contact: (at: Vector3) => Vector3 | null, at: Vector3, facing: Vector3, reach: number = SCRAPES.near): boolean {
  for (let far = 0; far <= reach + 1e-6; far += reach / 4) for (const way of far ? WAYS : WAYS.slice(0, 1)) {
    const wall = contact(probe.copy(middle).addScaledVector(way, far)); if (!wall || Math.abs(wall.y) > 0.5) continue
    at.copy(probe); facing.copy(wall).setY(0).normalize(); return true
  }
  return false
}
/** One hand's worth of it. Ask every frame. */
export class Grinder {
  private id: string | null = null; private since = 0; private far = 0
  private readonly last = new Vector3(); private readonly from = new Vector3(); private readonly at = new Vector3(); private readonly facing = new Vector3()
  stop() { this.id = null }
  /** Gives back what has just been left on the wall, or nothing. `middle` is the middle of whoever that hand has. */
  step(now: number, id: string | null, middle: Vector3 | null, contact: (at: Vector3) => Vector3 | null): Scrape | null {
    if (!id || !middle || !wallBy(middle, contact, this.at, this.facing)) { this.id = null; return null }
    if (this.id !== id) { this.id = id; this.since = now; this.far = 0; this.last.copy(middle); this.from.copy(this.at); return null }
    // Only what they did along it. In and out of it is something else.
    along.copy(middle).sub(this.last); along.addScaledVector(this.facing, -along.dot(this.facing)); this.last.copy(middle)
    const went = along.length(); if (went > SCRAPES.most) { this.since = now; this.far = 0; this.from.copy(this.at); return null }
    this.far += went; const took = now - this.since; if (took < SCRAPES.every) return null
    const metres = this.far, from = this.from.clone(); this.since = now; this.far = 0; this.from.copy(this.at)
    return metres / (took / 1000) < SCRAPES.slowest ? null : { from, to: this.at.clone(), facing: this.facing.clone(), metres: Math.min(metres, SCRAPES.most) }
  }
}
