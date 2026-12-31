import { DECK, HOUSE } from './liner'

/** The ship's fittings, cut up by where on her they are, so that nobody in the boiler room is ever drawing a mast */
export const PARTS = ['top', 'prom', 'side', 'hall', 'dining', 'fore', 'cabins', 'saloons', 'bath', 'boiler'] as const
export type Part = typeof PARTS[number]
export function partAt(x: number, y: number, z: number): Part {
  const wide = Math.abs(x)
  if (y > DECK.boat - 0.1 && !(wide < 5.8 && z > HOUSE.fore - 0.1 && z < -37.3) && !(wide < 2.9 && z > -37.3 && z < -29.2)) return 'top'
  if (z < HOUSE.fore - 0.2 || z > HOUSE.aft + 0.2 && y > DECK.a - 0.6) return y > DECK.a - 0.5 ? 'top' : 'side'
  if (wide > 9.98) return 'side'
  if (wide > 7.95 && y > DECK.a - 0.3) return 'prom'
  if (y < 11.9 && z > 13.7 || z > 42.3) return 'boiler'
  if (y < 12.2 && z < -8.25) return 'bath'
  if (z > -8.25 && z < 11.25) return 'hall'
  if (z < -8.25) return z > -29.25 ? 'dining' : 'fore'
  return y > DECK.a - 0.3 ? 'saloons' : 'cabins'
}
/** What can be seen from each part of her, through doors, windows and the hole in the roof */
const OUT: readonly Part[] = ['top', 'prom', 'side', 'hall', 'dining', 'fore', 'saloons']
export const SEEN: Record<Part, readonly Part[]> = {
  top: OUT, prom: OUT, side: OUT, hall: ['hall', 'dining', 'saloons', 'bath', 'cabins', 'prom', 'top'], dining: ['dining', 'hall', 'fore', 'bath', 'prom', 'top', 'saloons'],
  fore: ['fore', 'dining', 'prom', 'top', 'side'], cabins: ['cabins', 'hall', 'boiler'], saloons: ['saloons', 'hall', 'prom', 'top', 'dining'], bath: ['bath', 'hall', 'dining'], boiler: ['boiler', 'hall', 'cabins', 'top'],
}
