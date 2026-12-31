import { createContext, useContext } from 'react'
import type { Vector3 } from 'three'
import type { ShopGun } from '@/lib/guns'
import type { BeltItem, InventoryItem, Snack } from '@/lib/knives'

export type WorldKnife = { id: string; item: InventoryItem; position: Vector3; velocity: Vector3; map: string }
type BeltState = {
  items: BeltItem[]; held: number | null; heldItem: InventoryItem | null
  take: (hand?: number) => void; store: (slot?: number) => void
  retrieve: (slot: number, hand?: number) => void; drop: (slot: number) => void
  pickup: (id: string, hand?: number) => void; drops: WorldKnife[]
  setDropOrigin: (position: Vector3) => void
  updateDropPosition: (id: string, position: Vector3) => void
  findNearbyDrop: (position: Vector3, radius: number) => string | undefined
  busy: boolean
  /** Buy an item with DNA straight into an empty belt slot */
  buy: (item: InventoryItem, price: number) => void
  /** Pay for one of the rack's guns, picked at random from those the player does not own, and put it in their hand if it is free */
  buyGun: (hand?: number) => void
  /** Pay for one of the shop's, or fetch one back that has been paid for already */
  buyShopGun: (gun: ShopGun) => void
  /** Every one of the shop's guns this player has ever paid for */
  guns: ReadonlySet<string>
  /** Offer Kitty a cookie: he grows, and hands over his slasher if the player has none */
  feedKitty: (hand?: number) => void
  /** Cookies Kitty has eaten, up to his full size */
  kittyMeals: number
  /** Use up one snack, the held one first. False when there is none to give. */
  spendSnack: (snack: Snack) => Promise<boolean>
}
export const BeltContext = createContext<BeltState | null>(null)
export function useBelt() {
  const value = useContext(BeltContext)
  if (!value) throw new Error('Missing belt provider')
  return value
}
