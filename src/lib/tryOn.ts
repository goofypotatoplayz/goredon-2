import { isBoard, isClothes, isGear, SOLD_IDS, type Owned, type SoldId, type Worn } from './cosmetics'
import { BEAST_IDS, beastOpen, type Beast } from './beasts'

/** What the mirror upstairs lets anybody have on, for nothing, for as long as they stand still and no longer than this */
export const TRY_SECONDS = 15
export type Tried = { kind: 'worn'; id: SoldId } | { kind: 'beast'; id: Beast }
export interface TryingOn { what: Tried | null; /** Milliseconds, off the same clock as whoever is asking */ until: number; /** Why the last one went back */ over: 'time' | 'left' | null }

/**
 * One thing at a time, and it goes on over the top of whatever they are really wearing. Nothing here ever gets near a save, so there
 * is nothing to put back: forget it, and that is them as they were.
 */
export class TryOn {
  private now: TryingOn = { what: null, until: 0, over: null }
  private readonly heard = new Set<() => void>()
  readonly get = () => this.now
  readonly subscribe = (hear: () => void) => { this.heard.add(hear); return () => { this.heard.delete(hear) } }
  private set(next: TryingOn) { this.now = next; for (const hear of this.heard) hear() }
  start(what: Tried, at: number) { this.set({ what, until: at + TRY_SECONDS * 1000, over: null }) }
  stop(over: TryingOn['over'] = null) { if (this.now.what || this.now.over !== over) this.set({ what: null, until: 0, over }) }
  /** Asked every frame. Says so when it has just gone back. */
  step(at: number, stood: boolean): TryingOn['over'] {
    if (!this.now.what) return null
    const over = !stood ? 'left' : at >= this.now.until ? 'time' : null
    if (over) this.stop(over)
    return over
  }
  left(at: number) { return this.now.what ? Math.max(0, Math.min(TRY_SECONDS, (this.now.until - at) / 1000)) : 0 }
}
export const tryOn = new TryOn()

/** What they look like with it on. The same rules as a shop: one hat, one set of clothes, and one thing on a back. */
export function dressed(worn: Worn, what: Tried | null): Worn {
  if (what?.kind !== 'worn') return worn
  const { id } = what
  if (id === 'plushie') return worn.plushie ? worn : { ...worn, plushie: true }
  if (isClothes(id)) return { ...worn, clothes: id }
  if (!isGear(id)) return { ...worn, hat: id }
  if (worn.gear.includes(id)) return worn
  const slung = isBoard(id) || id === 'guitar'
  return { ...worn, gear: [...worn.gear.filter(other => !slung || !isBoard(other) && other !== 'guitar'), id] }
}

export const RAILS_OF = ['HATS', 'CLOTHES', 'THINGS', 'MONSTERS'] as const
export type RailOf = typeof RAILS_OF[number]
/** Whatever on that rail is not theirs yet, cheapest first. All of it, once they have the lot. */
export function onRail(rail: RailOf, owned: Owned, level: number): Tried[] {
  if (rail === 'MONSTERS') { const shut = BEAST_IDS.filter(id => !beastOpen(id, level)); return (shut.length ? shut : BEAST_IDS).map(id => ({ kind: 'beast' as const, id })) }
  const all = SOLD_IDS.filter(id => (isClothes(id) ? 'CLOTHES' : isGear(id) || id === 'plushie' ? 'THINGS' : 'HATS') === rail), dear = all.filter(id => !owned[id])
  return (dear.length ? dear : all).map(id => ({ kind: 'worn' as const, id }))
}
