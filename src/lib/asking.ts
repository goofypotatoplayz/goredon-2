/**
 * WHAT IS THERE ALREADY, asked by somebody who has just arrived. Once is not enough. Whoever they ask may not have heard yet that anybody has come
 * in, and nobody listens to somebody who is not there. Being told the same thing three times does no harm.
 */
export const ASKS = [0, 1200, 3600] as const
export class Asking {
  private times = 0; private first = 0
  /** Whether to ask again now. `company` is whether there is anybody to ask. */
  due(now: number, company: boolean): boolean { if (!company || this.times >= ASKS.length) return false; if (!this.times) this.first = now; if (now - this.first < ASKS[this.times]) return false; this.times++; return true }
  reset() { this.times = this.first = 0 }
}
