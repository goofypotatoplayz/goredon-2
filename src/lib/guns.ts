import { either } from './fleshTone'

/** The three guns the safe zone's rack hands out. They live on the belt like any other item. */
export const GUNS = ['gun-carbine', 'gun-shotgrip', 'gun-rapid'] as const
/** The ones in the shop. Each does something none of the others do, and costs whatever was on the sticker when it fell off the bus. */
export const SHOP_GUNS = ['gun-scatter', 'gun-bounce', 'gun-frost', 'gun-arc', 'gun-thump', 'gun-leech'] as const
export const ALL_GUNS = [...GUNS, ...SHOP_GUNS] as const
export type ShopGun = typeof SHOP_GUNS[number]
export type GunItem = typeof ALL_GUNS[number]
export const isGun = (item: unknown): item is GunItem => ALL_GUNS.some(gun => gun === item)
export const isShopGun = (item: unknown): item is ShopGun => SHOP_GUNS.some(gun => gun === item)

export const GUN_PRICE = 50
export const SHOP_GUN_PRICES: Record<ShopGun, number> = { 'gun-scatter': 315, 'gun-bounce': 430, 'gun-frost': 565, 'gun-arc': 690, 'gun-thump': 845, 'gun-leech': 970 }
/** What one hit is worth when games tell each other about bullets. Each gun does its own share of it. */
export const BULLET_DAMAGE = 8
/** How far a bullet carries, in metres */
export const GUN_RANGE = 60

export interface GunStats { name: string; /** What it is good for, for whoever is about to pay for one */ use: string; /** Health per bullet */ damage: number; /** How hard it jumps in the hand, 1 being the carbine */ kick: number; /** Metres away that monsters hear it */ noise: number; /** Bullets per second */ rate: number; /** Seconds it can fire without a break */ fire: number; /** Seconds to cool down once it overheats */ cooldown: number; /** How many leave it at once */ pellets?: number; /** What it does that the others do not, for the shop */ trick?: string }
export const GUN_STATS: Record<GunItem, GunStats> = {
  // Steady: the longest burst, and the quietest
  'gun-carbine': { name: 'Dock carbine', use: 'steady', damage: 8, kick: 1, noise: 30, rate: 4, fire: 15, cooldown: 15 },
  // The same work done in fewer, heavier shots, for people who aim. Half the ship hears it.
  'gun-shotgrip': { name: 'Longbarrel', use: 'heavy', damage: 11, kick: 1.9, noise: 48, rate: 3, fire: 15, cooldown: 15 },
  // Twice the damage while it lasts, then nothing for ten seconds with whatever is left standing
  'gun-rapid': { name: 'Riveter', use: 'fast', damage: 5, kick: 0.5, noise: 38, rate: 13, fire: 5, cooldown: 10 },
  'gun-scatter': { name: 'Crowd pleaser', use: 'up close', damage: 4, kick: 2.6, noise: 52, rate: 1.25, fire: 12, cooldown: 8, pellets: 9, trick: 'Nine pellets at once. Whatever it hits goes backwards' },
  'gun-bounce': { name: 'Rubber match', use: 'round corners', damage: 7, kick: 0.8, noise: 26, rate: 5, fire: 10, cooldown: 9, trick: 'Bounces off three walls, and hurts more after each' },
  'gun-frost': { name: 'Cold shoulder', use: 'slows', damage: 6, kick: 0.6, noise: 18, rate: 3.2, fire: 12, cooldown: 10, trick: 'Freezes its joints. Half speed for four seconds' },
  'gun-arc': { name: 'Jump leads', use: 'crowds', damage: 7, kick: 0.9, noise: 34, rate: 3, fire: 9, cooldown: 9, trick: 'Jumps from whatever it hits to three more things nearby' },
  'gun-thump': { name: 'Bass drop', use: 'blows up', damage: 30, kick: 3.2, noise: 70, rate: 0.8, fire: 10, cooldown: 12, trick: 'Goes off where it lands, and takes the room with it' },
  'gun-leech': { name: 'Blood bank', use: 'heals', damage: 7, kick: 0.7, noise: 28, rate: 5, fire: 11, cooldown: 11, trick: 'Every hit puts some of their blood in you' },
}
/** What comes out of each one, and what it looks like on the way */
export const GUN_COLOURS: Record<GunItem, string> = { 'gun-carbine': '#ffe6a8', 'gun-shotgrip': '#ffe6a8', 'gun-rapid': '#ffc08a', 'gun-scatter': '#ffd27a', 'gun-bounce': '#8dff6a', 'gun-frost': '#a9ecff', 'gun-arc': '#9db4ff', 'gun-thump': '#ff9a3c', 'gun-leech': either('#ff3a4c', '#3f74ff') }
/** Health a leech gives back for each hit, seconds something stays cold, and how slow that makes it */
export const LEECHES = 1.6, CHILL = { seconds: 4, pace: 0.5 } as const

/** Keeps the trigger and the heat of every gun. A gun put away keeps cooling. */
export class GunHeat {
  private guns = new Map<GunItem, { heat: number; locked: boolean; next: number }>()
  private of(gun: GunItem) {
    let state = this.guns.get(gun)
    if (!state) this.guns.set(gun, state = { heat: 0, locked: false, next: 0 })
    return state
  }

  /** Runs time forward. `firing` is the gun whose trigger is held, if any. Returns how many bullets leave it. */
  update(dt: number, firing: GunItem | null): number {
    let shots = 0
    for (const gun of ALL_GUNS) {
      const state = this.of(gun), stats = GUN_STATS[gun]
      if (gun === firing && !state.locked) {
        const burning = Math.min(dt, stats.fire - state.heat)
        state.heat += burning; state.next -= burning
        while (state.next <= 0) { shots++; state.next += 1 / stats.rate }
        if (state.heat >= stats.fire - 1e-6) { state.heat = stats.fire; state.locked = true }
      } else {
        // Recovering takes the whole cooldown from empty, and less when it was only partly used
        state.heat = Math.max(0, state.heat - dt * stats.fire / stats.cooldown)
        state.next = Math.max(0, state.next - dt)
        if (state.heat <= 1e-6) { state.heat = 0; state.locked = false }
      }
    }
    return shots
  }
  /** `heat` runs from 0 to 1; `wait` is the seconds left until an overheated gun fires again */
  status(gun: GunItem) {
    const { heat, locked } = this.of(gun), stats = GUN_STATS[gun]
    return { heat: heat / stats.fire, locked, wait: locked ? heat / stats.fire * stats.cooldown : 0 }
  }
}
