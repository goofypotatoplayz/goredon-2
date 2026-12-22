export const KNIVES = ['knife', 'knife-big', 'knife-long', 'knife-double'] as const
export const PARK_ITEMS = ['rock', 'twig', 'apple'] as const
export const INVENTORY_ITEMS = [...KNIVES, ...PARK_ITEMS] as const

export type KnifeItem = typeof KNIVES[number]
export type ParkItem = typeof PARK_ITEMS[number]
export type InventoryItem = typeof INVENTORY_ITEMS[number]
export type BeltItem = InventoryItem | null

export function isKnife(value: unknown): value is KnifeItem {
  return KNIVES.some(item => item === value)
}

export function isInventoryItem(value: unknown): value is InventoryItem {
  return INVENTORY_ITEMS.some(item => item === value)
}

export const KNIFE_DESK = { x: 7.8, z: 14.7 }

export function knifeSize(item: InventoryItem) {
  return {
    width: item === 'knife-big' ? 1.8 : 1,
    length: item === 'knife-long' ? 1.85 : item === 'knife-big' ? 1.35 : 1,
    double: item === 'knife-double',
  }
}
