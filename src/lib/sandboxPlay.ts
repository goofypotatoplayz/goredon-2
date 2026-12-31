import type { Vector3 } from 'three'
import type { Beast } from './beasts'
import { HUNT_SECONDS, NO_MATCH, type Match } from './btm'
import { inPen } from './sandbox'

/** Both of them past the line, where it counts */
export const together = (a: Pick<Vector3, 'x' | 'z'>, b: readonly [number, number, number]) => inPen(a.x, a.z) && inPen(b[0], b[2])
/**
 * There is no match in here, but everything a monster can do is written in terms of one, so this is what it is told: a hunt
 * that never ends, with everybody in it, and this player the Monster of it for as long as they are dressed as one.
 */
export function sandboxMatch(before: Match, me: string, form: Beast | null, players: Iterable<{ id: string; map: string }>): Match {
  const roster = [...new Set([me, ...[...players].filter(p => p.map === 'sandbox').map(p => p.id)])].sort(), beast = form ?? 'peanut', monster = form ? me : null
  if (before.phase === 'hunt' && before.beast === beast && before.monster === monster && before.roster.length === roster.length && before.roster.every(([id], i) => id === roster[i])) return before
  return { ...NO_MATCH, phase: 'hunt', n: 1, left: HUNT_SECONDS, monster, beast, roster: roster.map(id => [id, 0]), gone: [], dead: [] }
}
