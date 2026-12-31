/** What people say to each other about the blueprints, the toaster, the PC and the drawing pins. On its own, so that whoever reads the news need not have any of those. */
export type ExtraNews =
  /** Somebody is about to build one of the three, with its corner there. It is spoken for. */
  | { kind: 'plan'; which: number; at: [i: number, j: number] }
  /** Down goes the bread: the left, the right, or the pair of them */
  | { kind: 'toast'; slot: 0 | 1 | 2 }
  | { kind: 'pc'; on: boolean; hue: number }
  /** A drawing pin, in somebody large */
  | { kind: 'prick'; who: string }
const count = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < most
export function readExtra(v: Record<string, unknown>): ExtraNews | null {
  switch (v.kind) {
    case 'plan': return count(v.which, 3) && Array.isArray(v.at) && v.at.length === 2 && v.at.every(n => count(n, 48)) ? { kind: 'plan', which: v.which, at: [v.at[0], v.at[1]] } : null
    case 'toast': return count(v.slot, 3) ? { kind: 'toast', slot: v.slot as 0 | 1 | 2 } : null
    case 'pc': return typeof v.on === 'boolean' && count(v.hue, 5) ? { kind: 'pc', on: v.on, hue: v.hue } : null
    case 'prick': return typeof v.who === 'string' && /^[\w:.-]{1,80}$/.test(v.who) ? { kind: 'prick', who: v.who } : null
    default: return null
  }
}
