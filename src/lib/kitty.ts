import type { BeltItem } from './knives'
import type { Solid } from './solids'

/** Kitty's corner of the ship. The sign stands on his left, clear of the path to him. */
export const KITTY = { x: 7.35, z: -16.55, yaw: -0.42, scale: 2.05 }
export const KITTY_SIGN = { x: 5.6, z: -16.95, yaw: -0.08 }
/** Middle of the observation window he likes to look out of */
export const KITTY_WINDOW = { x: 8.85, y: 3.5, z: -13 }

/** A player stands about this tall in the ship. */
export const PLAYER_HEIGHT = 1.2
const KITTY_MAX_SCALE = PLAYER_HEIGHT * 3
/** Cookies it takes to go from his first size to three players tall */
export const MEALS_TO_FULL_SIZE = 12
const STORAGE_MEALS = 'ap3x-kitty-meals'

/** His model is one unit tall, so this is also his height in metres. */
export const kittyScale = (meals: number) => KITTY.scale + (KITTY_MAX_SCALE - KITTY.scale) * Math.min(1, meals / MEALS_TO_FULL_SIZE)

export function getKittyMeals(): number {
  if (typeof window === 'undefined') return 0
  const saved = Math.floor(Number(localStorage.getItem(STORAGE_MEALS)))
  return Number.isFinite(saved) ? Math.min(MEALS_TO_FULL_SIZE, Math.max(0, saved)) : 0
}

export function saveKittyMeals(meals: number) {
  if (typeof window !== 'undefined') localStorage.setItem(STORAGE_MEALS, String(meals))
}

/** What players bump into. It grows with him. */
export const kittySolid: Solid = { x: KITTY.x, z: KITTY.z, hx: 0.36, hz: 0.36, bottom: 0, top: 1.8 }
export function growKittySolid(meals: number) {
  const size = kittyScale(meals) / KITTY.scale
  kittySolid.hx = kittySolid.hz = 0.36 * size
  kittySolid.top = 1.8 * size
}

export type KittyTrade =
  | { result: 'no-cookie' }
  | { result: 'full' }
  | { result: 'fed'; slot: number; items: BeltItem[]; gift: boolean }

/**
 * Kitty eats a cookie and grows. If the player has no slasher he swaps the cookie for one, using the
 * cookie's own belt slot so a full belt still works. A slasher lying on the floor still counts as owned.
 */
export function feedKittyCookie(items: BeltItem[], heldSlot: number, slasherOnFloor: boolean, meals: number): KittyTrade {
  const slot = items[heldSlot] === 'cookie' ? heldSlot : items.indexOf('cookie')
  if (slot < 0) return { result: 'no-cookie' }
  const gift = !slasherOnFloor && !items.includes('knife-kitty')
  if (!gift && meals >= MEALS_TO_FULL_SIZE) return { result: 'full' }
  const next = [...items]
  next[slot] = gift ? 'knife-kitty' : null
  return { result: 'fed', slot, items: next, gift }
}
