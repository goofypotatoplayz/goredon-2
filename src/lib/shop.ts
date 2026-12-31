import cookieImage from '@/assets/shop/cookie.png'
import treatImage from '@/assets/shop/treat.png'
import knifeImage from '@/assets/shop/random-knife.png'
import { GUN_STATS, SHOP_GUN_PRICES, SHOP_GUNS, type ShopGun } from './guns'
import type { Snack } from './knives'
import { BOARD_IDS, COSMETIC_NAMES, COSMETIC_PRICES, JERRYS_IDS, type SoldId } from './cosmetics'

/** One picture per cosmetic, named after its id */
const PICTURES = import.meta.glob<string>('@/assets/shop/*.png', { eager: true, import: 'default' })
const picture = (id: string) => PICTURES[`/src/assets/shop/${id}.png`]

export const COOKIE_PRICE = 5
export const TREAT_PRICE = 5
export const RANDOM_KNIFE_PRICE = 10

export type ShopType = 'Cosmetic' | 'Item' | 'Weapon' | 'Gun'
export type ShopCosmeticId = SoldId | 'antenna'
export type ShopEntry = { name: string; price: number; image: string } & (
  | { type: 'Cosmetic'; id: ShopCosmeticId }
  | { type: 'Item'; id: Snack }
  | { type: 'Weapon'; id: 'random-knife' }
  | { type: 'Gun'; id: ShopGun; /** What it does that no other gun does */ trick: string }
)

const worn = (id: SoldId) => ({ id, type: 'Cosmetic' as const, name: COSMETIC_NAMES[id], price: COSMETIC_PRICES[id], image: picture(id) })
/** Everything sold for DNA on a watch or a phone. Boards have to be fetched from the beach. The antenna is free and the demon horns are won, so neither is here. */
export const SHOP: ShopEntry[] = [
  { id: 'cookie', type: 'Item', name: 'Cookie', price: COOKIE_PRICE, image: cookieImage },
  { id: 'treat', type: 'Item', name: 'Dog treat', price: TREAT_PRICE, image: treatImage },
  { id: 'random-knife', type: 'Weapon', name: 'Random knife', price: RANDOM_KNIFE_PRICE, image: knifeImage },
  ...SHOP_GUNS.map(id => ({ id, type: 'Gun' as const, name: GUN_STATS[id].name, price: SHOP_GUN_PRICES[id], image: picture(id), trick: GUN_STATS[id].trick! })),
  ...JERRYS_IDS.map(worn),
]
export type CosmeticEntry = Extract<ShopEntry, { type: 'Cosmetic' }>
/** Everything the Cosmetics tab can show. A bought one stays in it for good; the demon horns are added as a trophy. */
export const COSMETICS: CosmeticEntry[] = [
  { id: 'antenna', type: 'Cosmetic', name: 'Antenna', price: 0, image: picture('antenna') },
  ...SHOP.filter((entry): entry is CosmeticEntry => entry.type === 'Cosmetic'),
  ...BOARD_IDS.map(worn),
]
