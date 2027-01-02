/**
 * HOW LONG THE SHIP TAKES TO GET INTO SOMEBODY. Five minutes outside the safe zone, in one life, and they keep what it did to them.
 * Nipping back through the door stops the clock and does not start it again from nothing. Dying does.
 */
export const ROT_AFTER = 300
/** Says something at each of these, so that nobody is left wondering whether it is counting */
export const ROT_SIGNS = [60, 150, 240] as const
export type RotNews = { done: true } | { done: false; left: number } | null

export class RotClock {
  out = 0
  private told = 0
  /** Asked every frame. `out` is alive, on their feet and not behind the safe door. */
  step(dt: number, { out, dead }: { out: boolean; dead: boolean }): RotNews {
    if (dead) { this.out = 0; this.told = 0; return null }
    if (!out || this.out >= ROT_AFTER) return null
    this.out += Math.min(dt, 0.25)
    if (this.out >= ROT_AFTER) return { done: true }
    if (this.told < ROT_SIGNS.length && this.out >= ROT_SIGNS[this.told]) return { done: false, left: ROT_AFTER - ROT_SIGNS[this.told++] }
    return null
  }
}
