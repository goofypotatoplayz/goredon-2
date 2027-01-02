/**
 * How well whatever this is being played on is keeping up. 1 is no trouble at all. It comes down when frames start turning up late,
 * and goes back up again a good deal more slowly, so that nobody sees it change its mind. Anything that can be done with less of asks here first.
 */
export class Ease {
  level = 1
  private slow = 0
  private last = 0
  /** Lowest it goes: still a mess, just not as much of one */
  constructor(readonly least = 0.35) {}
  /** Once a frame. `late` is a frame nobody would put up with: a 72Hz headset has 14ms, and is dropping every other one by 20. */
  step(now: number, late = 0.0195) {
    const dt = (now - this.last) / 1000; this.last = now
    // A tab somebody has come back to is not a slow computer
    if (!(dt > 0) || dt > 0.25) return this.level
    this.slow += ((dt > late ? 1 : 0) - this.slow) * Math.min(1, dt * 3.5)
    if (this.slow > 0.35) this.level = Math.max(this.least, this.level - dt * 0.9 * this.slow)
    else if (this.slow < 0.08) this.level = Math.min(1, this.level + dt * 0.07)
    return this.level
  }
}
export const ease = new Ease()
