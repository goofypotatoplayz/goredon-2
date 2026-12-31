import { CLOTHES_IDS, HEADWEAR, type Cosmetic, type GearId, type Outfit } from './cosmetics'

/**
 * BOB THE DUMMY. Every dummy in the sandbox is one of him. No two were painted out of the same tin, and each of them has been
 * dressed by somebody with the lights off. It all comes out of what the dummy is called, so everybody is looking at the same Bob.
 */
export interface BobLook { colour: string; hat: Cosmetic; outfit: Outfit; gear: readonly GearId[] }
/** Tins that were left over from painting other things */
export const TINS = ['#c8553c', '#d8a030', '#4f8f6a', '#3f7f9c', '#8a5a9c', '#c86f94', '#7a8f3a', '#d9d2c0', '#5a5f78', '#a8643c', '#2f6f78', '#b8323c', '#e0b8a0', '#6f9cc0', '#3c3a40', '#94b83c'] as const
const HATS = HEADWEAR.filter(h => h !== 'none' && h !== 'plushie' && h !== 'modhat' && h !== 'ownercrown'), CLOTHES = CLOTHES_IDS.filter(c => c !== 'skeleton'), BACKS = ['guitar', 'longboard', 'flowerboard', 'redboard'] as const

function rolls(name: string) {
  let h = 2166136261; for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619)
  return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}
/** The two on the lane are the same two all day, so they get changed on the hour */
export function bobLook(id: string, hour = Math.floor(Date.now() / 3_600_000)): BobLook {
  const roll = rolls(id.startsWith('lane.') ? `${id}/${hour}` : id), one = <T,>(of: readonly T[]) => of[Math.floor(roll() * of.length)]; roll()
  const colour = one(TINS), hat = roll() < 0.86 ? one(HATS) : 'none', outfit = roll() < 0.62 ? one(CLOTHES) : 'none', gear = roll() < 0.22 && outfit !== 'cape' && outfit !== 'wings' && outfit !== 'fallenangel' && outfit !== 'royalguard' && outfit !== 'astronaut' ? [one(BACKS)] : []
  return { colour, hat, outfit, gear }
}
