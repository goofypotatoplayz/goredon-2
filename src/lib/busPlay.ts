import { STATIONS } from './radio'
import type { Play } from './playNews'

/** Station two. Somebody at the factory glued the dial. */
export const EIGHTIES = 2
/** Seconds: it takes the horn that long to get its breath back, whoever is pulling */
export const HORN_REST = 1.1
/** Metres, for the horn and for the music */
export const HORN_CARRIES = 46, MUSIC_CARRIES = 19
export type BusNews = Extract<Play, { kind: 'bus-horn' | 'boombox' }>

/** What is going on up on the roof, the same for everybody in the room */
export class BusRoof {
  /** Which station, or 0 for off */
  on = 0
  /** The last one it was on, so that off and on again is the same song */
  dial = EIGHTIES
  /** Goes up with every blast of the horn */
  blasts = 0
  private rang = -Infinity
  private readonly heard = new Set<() => void>()
  readonly subscribe = (hear: () => void) => { this.heard.add(hear); return () => { this.heard.delete(hear) } }
  readonly playing = () => this.on
  private tell() { for (const hear of this.heard) hear() }
  tune(on: number) { if (!Number.isInteger(on) || on < 0 || on > STATIONS || on === this.on) return; this.on = on; if (on) this.dial = on; this.tell() }
  /** The big button, and the little one */
  power() { this.tune(this.on ? 0 : this.dial); return this.on }
  skip() { this.tune((this.on || this.dial) % STATIONS + 1); return this.on }
  /** False if it is still getting over the last one */
  horn(at: number) { if (at - this.rang < HORN_REST * 1000) return false; this.rang = at; this.blasts++; return true }
  reset() { this.on = 0; this.dial = EIGHTIES; this.rang = -Infinity; this.tell() }
}
export const busRoof = new BusRoof()
