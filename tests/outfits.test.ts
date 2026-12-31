import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { bodyReach, cloth, FULL } from '../src/lib/cloth'
import { applyShopAction, CLOTHES_IDS, COSMETIC_NAMES, COSMETIC_PRICES, GEAR_IDS, HAT_IDS, InsufficientPoints, isBody, JERRYS_IDS, ownedBy, underGlass, wornClothes, wornGear, wornHat, type SavedProfile } from '../src/lib/cosmetics'
import { toyParts, TOY_TALL } from '../src/lib/jackpot'

const NEW = ['vintagecap', 'sunglasses', 'hawaiian', 'galaxy', 'astronaut', 'minijackpot', 'trafficcone', 'beanie'] as const
const save = (extra: Partial<SavedProfile> = {}): SavedProfile => ({
  id: 'guest', userId: 'guest', coins: 5000, bodyColor: '#ffffff', partyHatOwned: false, capOwned: false, crownOwned: false,
  plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[]', createdAt: '', updatedAt: '', ...extra,
})
describe('what came in with the arcade', () => {
  test('is all for sale, with a name, a price and a picture', () => {
    for (const id of NEW) {
      expect([...HAT_IDS, ...CLOTHES_IDS, ...GEAR_IDS] as string[]).toContain(id); expect(JERRYS_IDS as readonly string[]).toContain(id)
      expect(COSMETIC_NAMES[id].length).toBeGreaterThan(5); expect(COSMETIC_PRICES[id]).toBeGreaterThanOrEqual(300); expect(existsSync(`src/assets/shop/${id}.png`)).toBe(true)
    }
  })
  test('can be bought and worn, once it can be afforded', () => {
    for (const id of NEW) {
      const bought = applyShopAction(save(), `buy-${id}`, false)
      expect(bought.coins).toBe(5000 - COSMETIC_PRICES[id]); expect(ownedBy(bought, false)[id]).toBe(true); const on = applyShopAction(bought, id, false); expect([wornHat(on, false), wornClothes(on), ...wornGear(on)] as string[]).toContain(id)
      expect(() => applyShopAction(save(), id, false)).toThrow(); expect(() => applyShopAction(save({ coins: COSMETIC_PRICES[id] - 1 }), `buy-${id}`, false)).toThrow(InsufficientPoints)
    }
  })
  test('the sky is somebody and not something they have on', () => {
    expect(isBody('galaxy')).toBe(true); expect(isBody('astronaut')).toBe(false); expect(isBody('hawaiian')).toBe(false)
    expect(wornClothes(applyShopAction(applyShopAction(save(), 'buy-galaxy', false), 'galaxy', false))).toBe('galaxy')
  })
  test('a helmet only goes over what fits in it', () => {
    expect(underGlass('none')).toBe(true); expect(underGlass('sunglasses')).toBe(true); expect(underGlass('vintagecap')).toBe(false); expect(underGlass('cowboy')).toBe(false)
  })
})
describe('cloth', () => {
  test('is outside whoever is in it, all the way round, with a pattern to put on it', () => {
    const shape = cloth(0, FULL, 0.24, 1.28, () => 0.03, 48, 12), at = shape.getAttribute('position'), uv = shape.getAttribute('uv')
    expect(uv.count).toBe(at.count)
    for (let i = 0; i < at.count; i++) { expect(Number.isFinite(uv.getX(i) + uv.getY(i))).toBe(true); expect(Math.hypot(at.getX(i), at.getZ(i))).toBeGreaterThan(bodyReach(Math.atan2(at.getX(i), at.getZ(i)), at.getY(i)) + 0.02) }
  })
})
describe('the Pocket Jackpot', () => {
  test('is about as tall as a hand is long, and made of few enough triangles to give one to everybody', () => {
    const { parts, eyes } = toyParts(); let low = 9, high = -9, corners = 0
    for (const { shape } of parts) { shape.computeBoundingBox(); low = Math.min(low, shape.boundingBox!.min.y); high = Math.max(high, shape.boundingBox!.max.y); corners += (shape.index ?? shape.getAttribute('position')).count }
    expect(high - low).toBeGreaterThan(TOY_TALL * 0.8); expect(high - low).toBeLessThan(TOY_TALL * 1.6); expect(corners / 3).toBeLessThan(8000); expect(eyes).toHaveLength(2)
  })
})
