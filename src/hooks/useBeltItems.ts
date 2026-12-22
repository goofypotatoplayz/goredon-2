import { createContext, useContext } from 'react'
import type { Vector3 } from 'three'
import type { BeltItem, InventoryItem } from '@/lib/knives'

export type WorldKnife = { id: string; item: InventoryItem; position: Vector3; velocity: Vector3 }
type BeltState = {
  items: BeltItem[]; held: number | null; heldItem: InventoryItem | null
  take: (hand?: number) => void; store: (slot?: number) => void
  retrieve: (slot: number, hand?: number) => void; drop: (slot: number) => void
  pickup: (id: string, hand?: number) => void; drops: WorldKnife[]
  setDropOrigin: (position: Vector3) => void
  updateDropPosition: (id: string, position: Vector3) => void
  findNearbyDrop: (position: Vector3, radius: number) => string | undefined
  busy: boolean
  addItem?: (item: InventoryItem) => boolean
}
export const BeltContext = createContext<BeltState | null>(null)
export function useBelt() {
  const value = useContext(BeltContext)
  if (!value) throw new Error('Missing belt provider')
  return value
}
