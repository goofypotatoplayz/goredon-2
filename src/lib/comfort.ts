/** What each player can turn down for themselves. Kept on this device. */
export interface Comfort { /** 0 to 1 */ shake: number; /** 0 to 1 */ haptics: number; tunnel: boolean }
const KEY = 'ap3x-comfort'
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
let now: Comfort = { shake: calm ? 0 : 1, haptics: 1, tunnel: true }
const share = (value: unknown, or: number) => typeof value === 'number' && value >= 0 && value <= 1 ? value : or
export function readComfort(text: string | null, or: Comfort): Comfort {
  try { const s = JSON.parse(text ?? '{}') as Partial<Comfort> | null; return { shake: share(s?.shake, or.shake), haptics: share(s?.haptics, or.haptics), tunnel: typeof s?.tunnel === 'boolean' ? s.tunnel : or.tunnel } } catch { return or }
}
try { now = readComfort(localStorage.getItem(KEY), now) } catch { /* No storage */ }
const listeners = new Set<() => void>()
export const comfort = {
  get: () => now,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  set(change: Partial<Comfort>) {
    now = { ...now, ...change }
    try { localStorage.setItem(KEY, JSON.stringify(now)) } catch { /* Kept for this visit only */ }
    listeners.forEach(listener => listener())
  },
}
