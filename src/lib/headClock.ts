/** Somebody whose head has come off has this long to get it back on. Theirs, somebody else's, anybody's hands will do. */
export const HEAD_SECONDS = 6
export class HeadClock {
  left = HEAD_SECONDS
  running = false
  private beat = 0
  /** Goes on whatever is off, and stops when nothing is. A head that has been back on gets all six again. */
  step(dt: number, off: boolean): 'beat' | 'out' | null {
    if (!off) { this.stop(); return null }
    if (!this.running) { this.running = true; this.left = HEAD_SECONDS; this.beat = 0 }
    if (this.left <= 0) return null
    this.left = Math.max(0, this.left - dt)
    if (this.left <= 0) return 'out'
    if ((this.beat -= dt) > 0) return null
    this.beat += this.every; return 'beat'
  }
  /** Fades from 1 after each of them, for whatever is drawn round the edges */
  pulse = 0; /** Nothing to see, once they are in bits */ black = 0
  stop() { this.running = false; this.left = HEAD_SECONDS; this.beat = 0 }
  /** 0 when it comes off, 1 when that is that */
  get gone() { return this.running ? 1 - this.left / HEAD_SECONDS : 0 }
  /** Seconds between beats: a second to begin with, and nothing like it by the end */
  get every() { return 1 - 0.68 * this.gone }
  /** How far the dark has got in from the edges */
  get dark() { return this.running ? 0.34 + 0.66 * this.gone ** 1.4 : 0 }
}
export const headClock = new HeadClock()
