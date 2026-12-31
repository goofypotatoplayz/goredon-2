import { ARM_NAMES, limbs } from './limbs'
import { colossal } from './colossal'
import { isTorn, type Torn } from './btm'
import { mallRun } from './mallRun'

/**
 * HOW RED IT IS ROUND THE EDGES. An arm that ought to be there and is not is worth some of it, both are worth more, and a head is worth
 * the most. Whatever is or is not plugged in where legs would go is nobody's injury, so none of that counts.
 */
export const HUE = { /** For one arm, for two, and for a head */ arm: 0.55, both: 0.8, head: 0.95, /** On top of it, as it happens, and how quickly that goes */ fresh: 0.7, fades: 1.5 } as const
export const hueFor = (torn: Torn, head: boolean) => { const arms = ARM_NAMES.filter(name => isTorn(torn, name)).length; return head ? HUE.head : arms > 1 ? HUE.both : arms ? HUE.arm : 0 }
/** What this player has got missing at the moment, wherever they are and whatever had it off them. `lacked` is for whoever is a monster. */
export const missing = (map: string): number => limbs.outUntil ? 0 : Math.max(hueFor(limbs.gone, !!limbs.head), map === 'mall' ? Math.max(hueFor(mallRun.torn, false), mallRun.isMonster ? [0, HUE.arm, HUE.arm, HUE.both][mallRun.lacked as number] ?? 0 : 0) : map === 'colossal' ? hueFor(colossal.torn, false) : 0)
