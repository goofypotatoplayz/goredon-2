import { BEASTS, BEAST_IDS, type Beast } from './beasts'
import { MONSTERS, MONSTER_KINDS, type MonsterKind } from './monster'
import { NUT_FACTS } from './nutCrewAI'
import { NUTS, type NutKind } from './nutNews'

/**
 * Whose arm that is. Anything pulled off something goes on being the very one that was pulled off it: in a hand, on the floor, or
 * on somebody else. This is the label tied round the wrist, and it is all anybody has to be told to draw the same one.
 */
/** Anything that can have one had off it by hand */
export type Victim = MonsterKind | NutKind
export type Cut =
  | { of: 'hold'; kind: MonsterKind; /** Left arm, right arm, left leg, right leg */ limb: number }
  | { of: 'staff'; kind: NutKind; limb: number }
  /** A player, who was one of the big ones at the time */
  | { of: 'beast'; kind: Beast; limb: number }
const oneOf = <T extends string>(all: readonly T[], v: string): v is T => (all as readonly string[]).includes(v)
export const isNut = (v: string): v is NutKind => oneOf(NUTS, v)
export const cutOf = (kind: Victim, limb: number) => `${isNut(kind) ? 'n-' : ''}${kind}.${limb}`
export const beastCut = (beast: Beast, side: 0 | 1) => `b-${beast}.${side}`
const read = new Map<string, Cut | null>()
/** Says no to anything nobody could have pulled off */
export function whose(code: unknown): Cut | null {
  if (typeof code !== 'string' || code.length > 24) return null
  const had = read.get(code); if (had !== undefined) return had
  const [, tag, kind, n] = /^(?:([nb])-)?([a-z0-9]+)\.([0-3])$/.exec(code) ?? [], limb = Number(n)
  const cut: Cut | null = !kind ? null : tag === 'n' ? oneOf(NUTS, kind) && limb < 2 ? { of: 'staff', kind, limb } : null : tag === 'b' ? oneOf(BEAST_IDS, kind) && limb < 2 ? { of: 'beast', kind, limb } : null : oneOf(MONSTER_KINDS, kind) ? { of: 'hold', kind, limb } : null
  // Only what there really is gets remembered: anybody could send any amount of the rest
  if (cut) read.set(code, cut); return cut
}
export const isLeg = (cut: Cut) => cut.limb > 1
/** What it says on the label */
export const labelOf = (cut: Cut) => { const name = cut.of === 'hold' ? MONSTERS[cut.kind].name : cut.of === 'staff' ? NUT_FACTS[cut.kind].name : BEASTS[cut.kind].name; return `${name}${name.endsWith('s') ? '’' : '’s'} ${cut.limb % 2 ? 'right' : 'left'} ${isLeg(cut) ? 'leg' : 'arm'}` }
/** Metres from the shoulder to the middle of the palm with nothing bent, of each: an arm, and a leg. Measured off the real ones, and tests/cutLimbs.test.ts measures them again. */
const SPANS: Record<MonsterKind, readonly [number, number]> = { robot: [0.717, 1.104], creature: [1.047, 1.25], mannequin: [0.64, 1.045], mimic: [0.882, 1.185] }
const STAFF: Record<NutKind, number> = { peanut: 0.795, wally: 0.6, sammy: 0.757, pip: 0.485 }
export const spanOf = (cut: Cut) => cut.of === 'hold' ? SPANS[cut.kind][isLeg(cut) ? 1 : 0] : cut.of === 'staff' ? STAFF[cut.kind] : 1.05
/** How thick each is where it is joined on: an arm, and a leg */
const THICK: Record<MonsterKind, readonly [number, number]> = { robot: [0.12, 0.135], creature: [0.09, 0.095], mannequin: [0.052, 0.095], mimic: [0.095, 0.13] }
export const thickOf = (kind: Victim, limb: number) => isNut(kind) ? 0.048 : THICK[kind][limb >> 1]
/** How far down one of them, from the middle of whatever is lying about, its palm is. Its shoulder is behind it, and a hand that picks it up has it by that. */
export const PALM = 0.48
export const shoulderAt = (cut: Cut) => PALM - spanOf(cut) * 0.97
