import { ALL_GUNS, GUN_STATS, type GunItem } from './guns'

/** Knives the random dispenser can hand out. Kitty's gift is deliberately not one of them. */
export const DISPENSER_KNIVES = ['knife', 'knife-big', 'knife-long', 'knife-double'] as const
export const KNIVES = [...DISPENSER_KNIVES, 'knife-kitty'] as const
export const INVENTORY_ITEMS = [...KNIVES, 'cookie', 'treat', ...ALL_GUNS] as const

export type KnifeItem = typeof KNIVES[number]
export type InventoryItem = typeof INVENTORY_ITEMS[number]
/** Food that can be handed to someone */
export type Snack = 'cookie' | 'treat'
export type BeltItem = InventoryItem | null

export function isKnife(value: unknown): value is KnifeItem {
  return KNIVES.some(item => item === value)
}

export function isInventoryItem(value: unknown): value is InventoryItem {
  return INVENTORY_ITEMS.some(item => item === value)
}

/**
 * What Puppy gets when a player offers him something: the snack in their hand, or else a treat before
 * a cookie, so nobody sets him off by accident while they still have a treat.
 */
export function snackForPuppy(items: BeltItem[], held: BeltItem): Snack | null {
  if (held === 'cookie' || held === 'treat') return held
  return items.includes('treat') ? 'treat' : items.includes('cookie') ? 'cookie' : null
}

const LABELS: Record<InventoryItem, string> = {
  knife: 'Galley knife',
  'knife-big': 'Cleaver',
  'knife-long': 'Boning knife',
  'knife-double': 'Double-ender',
  'knife-kitty': 'Kitties Slasher',
  cookie: 'Cookie',
  treat: 'Dog treat',
  ...Object.fromEntries(ALL_GUNS.map(gun => [gun, GUN_STATS[gun].name])) as Record<GunItem, string>,
}
export const itemLabel = (item: InventoryItem) => LABELS[item]

export const KNIFE_DESK = { x: 7.8, z: 14.7 }

export function knifeSize(item: InventoryItem) {
  return {
    width: item === 'knife-big' ? 1.8 : item === 'knife-kitty' ? 1.35 : 1,
    length: item === 'knife-long' ? 1.85 : item === 'knife-big' || item === 'knife-kitty' ? 1.35 : 1,
    double: item === 'knife-double',
  }
}
