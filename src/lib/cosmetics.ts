import type { PlayerCosmeticsRow } from './db-types'

/** Worn on the head, one at a time */
export const HAT_IDS = ['cap', 'party', 'headphones', 'propeller', 'cowboy', 'tophat', 'viking', 'wizard', 'crown', 'halo', 'peanuthat', 'peanutplush', 'coilmask', 'sunglasses', 'vintagecap', 'trafficcone', 'beanie', 'brickhead', 'toycrown', 'buscap', 'cloudhat'] as const
/** Worn on the body, one at a time, together with any hat */
export const CLOTHES_IDS = ['scarf', 'vest', 'jacket', 'cape', 'wings', 'skeleton', 'hawaiian', 'galaxy', 'astronaut', 'boxarmor', 'waitersuit', 'fallenangel', 'royalguard', 'raincoat', 'dragonoutfit'] as const
/** Each of these is the whole of somebody and not something worn over them */
export const isBody = (outfit: unknown): outfit is 'skeleton' | 'survivor' | 'galaxy' => outfit === 'skeleton' || outfit === 'survivor' || outfit === 'galaxy'
/** A space helmet goes over anything that lies flat. Anybody in a taller hat is carrying theirs somewhere else. */
export const underGlass = (hat: Cosmetic) => hat === 'none' || hat === 'plushie' || hat === 'sunglasses'

/** A cracked halo floats over whatever else is up there, except for another halo */
export const cracked = (outfit: Outfit | undefined, hat: Cosmetic) => outfit === 'fallenangel' && hat !== 'halo'
/** The Guard's helmet is a helmet, so it is this or the hat */
export const visored = (outfit: Outfit | undefined, hat: Cosmetic) => outfit === 'royalguard' && underGlass(hat)

/** Both of these have a hood, which is up unless there is a hat in the way of it */
export const hooded = (outfit: Outfit | undefined, hat: Cosmetic): 'raincoat' | 'dragonoutfit' | null => (outfit === 'raincoat' || outfit === 'dragonoutfit') && (hat === 'none' || hat === 'plushie' || outfit === 'raincoat' && hat === 'sunglasses') ? outfit : null

/** Beach Boy comes with his own shades, and wears them with anything that does not already cover his eyes */
export const beachShades = (outfit: Outfit | undefined, hat: Cosmetic) => outfit === 'hawaiian' && hat !== 'sunglasses' && hat !== 'coilmask'

/** Surfboards, from the shop on the beach. Worn on the back. There is no sea. */
export const BOARD_IDS = ['longboard', 'flowerboard', 'redboard'] as const
/** Things that do something, or get in the way. Each goes with anything else, except that there is only one back to put them on. */
export const GEAR_IDS = ['bubblegun', 'guitar', ...BOARD_IDS, 'moltenglove', 'anchorfidget', 'minijackpot', 'babyap3x', 'shrinkwatch', 'poisonbottle', 'shadowpet', 'toybus'] as const

export type HatId = typeof HAT_IDS[number]
export type ClothesId = typeof CLOTHES_IDS[number]
export type GearId = typeof GEAR_IDS[number]
export type BoardId = typeof BOARD_IDS[number]
/** Everything there is to buy */
export type SoldId = HatId | ClothesId | GearId | 'plushie'
/** What is on someone's head. The antenna comes free, the horns are won, the MOD hat comes with the job and there is only the one of the owner's crown, so none of them is sold. */
export type Cosmetic = 'none' | 'antenna' | 'horns' | 'modhat' | 'ownercrown' | 'plushie' | HatId
/** What is left of somebody who got out of BTM alive comes free, and only to them. So does what five minutes on the cargo ship does to anybody (lib/rot.ts). */
export type WonClothes = 'survivor' | 'rot'
export const isWonClothes = (id: unknown): id is WonClothes => id === 'survivor' || id === 'rot'
export type Outfit = 'none' | ClothesId | WonClothes
export type WearableId = SoldId | 'antenna' | 'horns' | 'modhat' | 'ownercrown' | WonClothes
export type ShopAction = WearableId | `buy-${SoldId}`

export const HEADWEAR: readonly Cosmetic[] = ['none', 'antenna', 'horns', 'modhat', 'ownercrown', 'plushie', ...HAT_IDS]
export const OUTFITS: readonly Outfit[] = ['none', ...CLOTHES_IDS, 'survivor', 'rot']

export const COSMETIC_PRICES: Record<SoldId, number> = {
  cap: 300, scarf: 350, party: 500, vest: 600, headphones: 650, propeller: 750, cowboy: 900, plushie: 1000,
  tophat: 1200, jacket: 1500, viking: 1800, cape: 2000, wizard: 2200, crown: 2500, wings: 2800, halo: 3000, bubblegun: 700, guitar: 3000,
  longboard: 800, flowerboard: 1300, redboard: 1900,
  peanutplush: 600, peanuthat: 2000, moltenglove: 2500, anchorfidget: 3000, coilmask: 3500, skeleton: 4000,
  sunglasses: 550, hawaiian: 1450, minijackpot: 1500, vintagecap: 2000, babyap3x: 1000, astronaut: 3200, galaxy: 3500,
  beanie: 1500, trafficcone: 2000,
  brickhead: 1800, toycrown: 2200, boxarmor: 2500, shrinkwatch: 3000,
  waitersuit: 2000, poisonbottle: 2000,
  fallenangel: 3200, royalguard: 2400, shadowpet: 2000, toybus: 1800, buscap: 1500,
  cloudhat: 500, raincoat: 800, dragonoutfit: 2000,
}
export const COSMETIC_NAMES: Record<SoldId, string> = {
  cap: 'Flight cap', scarf: 'Striped scarf', party: 'Party hat', vest: 'Hi-vis vest', headphones: 'Neon headphones',
  propeller: 'Propeller cap', cowboy: 'Cowboy hat', plushie: 'Plushie', tophat: 'Top hat', jacket: 'Leather jacket',
  viking: 'Viking helmet', cape: 'Hero cape', wizard: 'Wizard hat', crown: 'Crown', wings: 'Robo wings', halo: 'Halo',
  bubblegun: 'Bubble gun', guitar: 'Bass guitar',
  longboard: 'Longboard', flowerboard: 'Flower board', redboard: 'Red board',
  peanutplush: 'Peanut plush', peanuthat: 'Mr. Peanut hat', moltenglove: 'Molten glove', anchorfidget: 'Anchor fidget', coilmask: 'Coil mask', skeleton: 'Skeleton',
  vintagecap: 'OG Hat', sunglasses: 'Sunglasses', hawaiian: 'Beach Boy', minijackpot: 'Toy Monster', babyap3x: 'Baby Apex', galaxy: 'Galaxy', astronaut: 'Astronaut Outfit',
  beanie: 'Beanie + Cardboard Sign', trafficcone: 'Traffic Cone Hat',
  brickhead: 'Brick Head', toycrown: 'Toy Crown', boxarmor: 'Cardboard Robot Armor', shrinkwatch: 'Shrink Watch',
  waitersuit: 'Waiter\'s Suit', poisonbottle: 'Poison Bottle & Cup',
  fallenangel: 'Fallen Angel Wings & Cracked Halo', royalguard: 'Royal Guard Visor & Cape', shadowpet: 'Shadow Demon Shoulder Pet', toybus: 'Double-Decker Toy Bus', buscap: 'Bus Driver Cap & Ticket Puncher',
  cloudhat: 'Cloud Hat', raincoat: 'Rain Coat', dragonoutfit: 'Dragon Outfit',
}
/** Cheapest first */
export const SOLD_IDS = (Object.keys(COSMETIC_PRICES) as SoldId[]).sort((a, b) => COSMETIC_PRICES[a] - COSMETIC_PRICES[b])

export const isSold = (value: unknown): value is SoldId => typeof value === 'string' && Object.keys(COSMETIC_PRICES).includes(value)
export const isClothes = (value: unknown): value is ClothesId => CLOTHES_IDS.some(id => id === value)
export const isGear = (value: unknown): value is GearId => GEAR_IDS.some(id => id === value)
export const isBoard = (value: unknown): value is BoardId => BOARD_IDS.some(id => id === value)
const onBack = (id: GearId) => id === 'guitar' || isBoard(id)
export const isHat = (value: unknown): value is HatId => HAT_IDS.some(id => id === value)

/** What Jerry has. The boards are from somebody else. */
export const JERRYS_IDS = SOLD_IDS.filter(id => !isBoard(id))

/** The first four cosmetics have a column each in saves; everything newer is listed by name. */
const COLUMNS = { party: 'partyHatOwned', cap: 'capOwned', crown: 'crownOwned', plushie: 'plushieOwned' } as const
const hasColumn = (id: SoldId): id is keyof typeof COLUMNS => id in COLUMNS

export type SavedProfile = PlayerCosmeticsRow & {
  /** Bought cosmetics without a column of their own */
  wardrobe?: string[]
  equippedClothes?: string
  equippedGear?: string[]
  /** DNA won, all told, whatever became of it since: what levels go by */
  earned?: number
  /** The Monster they turn into in BTM */
  monster?: string
  /** What level they have paid for. Missing from saves made while levels still came by themselves. */
  level?: number
  /** Got to the end of a match in one piece, more or less, at least once */
  survived?: boolean
  /** Was out on the cargo ship for five minutes, and it got into them */
  rotted?: boolean
}

export const owns = (save: SavedProfile | undefined, id: SoldId): boolean =>
  !!save && (hasColumn(id) ? !!save[COLUMNS[id]] : !!save.wardrobe?.includes(id))

export type Owned = Record<WearableId, boolean>
export const ownedBy = (save: SavedProfile | undefined, hornsWon: boolean, moderating = false, owning = false): Owned => ({
  ...Object.fromEntries(SOLD_IDS.map(id => [id, owns(save, id)])) as Record<SoldId, boolean>,
  antenna: true,
  horns: hornsWon,
  modhat: moderating,
  ownercrown: owning,
  survivor: !!save?.survived,
  rot: !!save?.rotted,
})

/**
 * What a save says is on the head, ignoring anything the player does not own. A MOD hat stays in the save through normal view,
 * where nobody can see it, and is back on their head after.
 */
export function wornHat(save: SavedProfile | undefined, hornsWon: boolean, moderating = false, owning = false): Cosmetic {
  const id = save?.equippedCosmetic
  if (id === 'antenna' || (id === 'horns' && hornsWon) || (id === 'modhat' && moderating) || (id === 'ownercrown' && owning)) return id
  return isHat(id) && owns(save, id) ? id : 'none'
}
export function wornClothes(save: SavedProfile | undefined): Outfit {
  const id = save?.equippedClothes
  if (id === 'survivor') return save?.survived ? id : 'none'
  if (id === 'rot') return save?.rotted ? id : 'none'
  return isClothes(id) && owns(save, id) ? id : 'none'
}
export const wornGear = (save: SavedProfile | undefined): GearId[] => GEAR_IDS.filter(id => !!save?.equippedGear?.includes(id) && owns(save, id))
export interface Worn { hat: Cosmetic; clothes: Outfit; plushie: boolean; gear: readonly GearId[] }
export const isWorn = (id: WearableId, worn: Worn) =>
  id === 'plushie' ? worn.plushie : isGear(id) ? worn.gear.includes(id) : isClothes(id) || isWonClothes(id) ? worn.clothes === id : worn.hat === id

export class InsufficientPoints extends Error {}

/** Buys something, or puts it on and takes it off again. Returns the new save and never changes the old one. */
export function applyShopAction(save: SavedProfile, action: ShopAction, hornsWon: boolean, moderating = false, owning = false): SavedProfile {
  if (action.startsWith('buy-')) {
    const id = action.slice(4)
    if (!isSold(id)) throw new Error('Jerry does not sell that.')
    if (owns(save, id)) throw new Error('You already own this cosmetic.')
    const coins = Number(save.coins), price = COSMETIC_PRICES[id]
    if (coins < price) throw new InsufficientPoints(`You need ${price - coins} more DNA points for the ${COSMETIC_NAMES[id].toLowerCase()}.`)
    const paid = { ...save, coins: coins - price }
    return hasColumn(id) ? { ...paid, [COLUMNS[id]]: true } : { ...paid, wardrobe: [...(save.wardrobe ?? []), id] }
  }
  const id = action as WearableId
  if (id === 'horns' && !hornsWon) throw new Error('Beat the Impossible challenge to unlock the demon horns.')
  if (id === 'modhat' && !moderating) throw new Error('That one is for moderators.')
  if (id === 'ownercrown' && !owning) throw new Error('There is one of those, and it has an owner.')
  if (id === 'survivor' && !save.survived) throw new Error('Live to the end of a match of Be the Monster to get that one.')
  if (id === 'rot' && !save.rotted) throw new Error('Stay alive on the cargo ship for five minutes, outside the safe zone, to get that one.')
  if (isSold(id) && !owns(save, id)) throw new Error('Buy this cosmetic before equipping it.')
  if (id === 'plushie') return { ...save, plushieEquipped: !save.plushieEquipped }
  if (isGear(id)) { const on = wornGear(save); return { ...save, equippedGear: on.includes(id) ? on.filter(other => other !== id) : [...on.filter(other => !onBack(id) || !onBack(other)), id] } }
  if (isClothes(id) || isWonClothes(id)) return { ...save, equippedClothes: wornClothes(save) === id ? 'none' : id }
  return { ...save, equippedCosmetic: wornHat(save, hornsWon, moderating, owning) === id ? 'none' : id }
}
