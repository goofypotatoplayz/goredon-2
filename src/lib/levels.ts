import { COSMETIC_PRICES, InsufficientPoints, owns, SOLD_IDS, type SavedProfile } from './cosmetics'
import { BEASTS, beastOpen, readBeast, type Beast } from './beasts'

/**
 * LEVELS. They are bought, one at a time or ten at once, with the same DNA everything else is. The first one costs next to
 * nothing and each one after that costs a little more than the last.
 */
export const FIRST = 10, MORE = 3, TOP_LEVEL = 180
/** What it takes to get off a level and on to the next */
export const priceOf = (level: number) => level >= TOP_LEVEL ? 0 : FIRST + MORE * (Math.max(1, level) - 1)
/** What it takes to get from one level to another */
export const costTo = (from: number, to: number) => { let sum = 0; for (let level = from; level < Math.min(TOP_LEVEL, to); level++) sum += priceOf(level); return sum }

export interface Rank { level: number; /** DNA for the next one, or nothing at the top */ price: number; /** How many a ten at once would be, near the top, and what for */ many: number; manyPrice: number; /** In the bank */ coins: number; /** How much of the next one is in the bank already, 0 to 1 */ share: number }
export function rankOf(level: number, coins: number): Rank {
  const price = priceOf(level), many = Math.min(10, TOP_LEVEL - level)
  return { level, price, many, manyPrice: costTo(level, level + many), coins, share: price ? Math.min(1, Math.max(0, coins) / price) : 1 }
}

// ---- Before levels were bought ------------------------------------------------------------------
/** They used to come by themselves, for every bit of DNA somebody had ever won. Whatever anybody had got to by then is theirs. */
const STARTING_DNA = 550, OLD_FIRST = 40, OLD_MORE = 4, OLD_TOP = 100
const oldDnaFor = (level: number) => { const n = level - 1; return n * OLD_FIRST + OLD_MORE * n * (n - 1) / 2 }
export function oldLevelAt(earned: number): number {
  let level = 1
  while (level < OLD_TOP && earned >= oldDnaFor(level + 1)) level++
  return level
}
/** For saves from before anybody was counting: what is in the bank and what is on the pegs must have come from somewhere */
export function earnedBy(save: SavedProfile | undefined): number {
  if (!save) return 0
  const worth = SOLD_IDS.reduce((sum, id) => sum + (owns(save, id) ? COSMETIC_PRICES[id] : 0), 0), least = Math.max(0, Math.floor(Number(save.coins) + worth - STARTING_DNA) || 0), counted = Number(save.earned)
  return Math.max(least, Number.isFinite(counted) && counted > 0 ? Math.floor(counted) : 0)
}

/** What level a save is on */
export function levelOf(save: SavedProfile | undefined): number {
  const paid = Math.floor(Number(save?.level))
  return save && Number.isFinite(paid) && paid >= 1 ? Math.min(TOP_LEVEL, paid) : oldLevelAt(earnedBy(save))
}
/** Pays for some levels. Returns the new save and never changes the old one. */
export function buyLevels(save: SavedProfile, many: number): SavedProfile {
  const from = levelOf(save), to = Math.min(TOP_LEVEL, from + Math.max(1, Math.floor(many) || 1)), price = costTo(from, to), coins = Number(save.coins)
  if (to === from) throw new Error('There is nothing above that.')
  if (coins < price) throw new InsufficientPoints(`You need ${price - coins} more DNA for ${to - from === 1 ? `level ${to}` : `${to - from} levels`}.`)
  return { ...save, coins: coins - price, level: to }
}
/** Which Monster somebody turns into. One they have not reached yet does not count, whatever their save says. */
export function beastOf(save: SavedProfile | undefined): Beast {
  const picked = readBeast(save?.monster)
  return beastOpen(picked, levelOf(save)) ? picked : 'peanut'
}
/** What opens between two levels, for saying so */
export const opensBetween = (from: number, to: number) => Object.values(BEASTS).filter(b => b.level > from && b.level <= to)
