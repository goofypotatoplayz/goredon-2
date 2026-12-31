import { TEETH } from './colossalGut'

/**
 * EVERYBODY'S TEETH, and who has hold of them. Whoever is pulling says how hard, and every game in the room adds it up the same way, so
 * a mouth is as far open to the giant it belongs to, and to whoever is stood in front of them, as it is to the people behind it.
 */
interface Jaw { /** How far open: nothing is shut, one is far enough to get out of */ k: number; pulls: Map<string, { pull: number; when: number }> }
/** Thousandths of a second before somebody who has gone quiet is taken to have let go, and how often anybody says */
export const QUIET = 420, SAYS = 120
export const jaws = {
  all: new Map<string, Jaw>(), told: 0, said: false,
  reset() { jaws.all.clear(); jaws.told = 0; jaws.said = false },
  pull(whose: string, by: string, pull: number, now: number) { let one = jaws.all.get(whose); if (!one) { if (pull <= 0) return; jaws.all.set(whose, one = { k: 0, pulls: new Map() }) } if (pull > 0) one.pulls.set(by, { pull, when: now }); else one.pulls.delete(by) },
  /** How far open somebody's is, and how hard it is being pulled, by everybody */
  open: (whose: string) => jaws.all.get(whose)?.k ?? 0,
  strain(whose: string) { let sum = 0; for (const { pull } of jaws.all.get(whose)?.pulls.values() ?? []) sum += pull; return sum },
  step(dt: number, now: number) {
    for (const [who, one] of jaws.all) { for (const [by, { when }] of one.pulls) if (now - when > QUIET) one.pulls.delete(by); const sum = jaws.strain(who); one.k = Math.min(1, Math.max(0, one.k + (sum > 0.02 ? Math.min(2, sum) / TEETH.takes : -1 / TEETH.shuts) * dt)); if (!one.k && !one.pulls.size) jaws.all.delete(who) }
  },
}
