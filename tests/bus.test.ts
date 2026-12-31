import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { collidePlayer, shipSolids } from '../src/components/ShipCollision'
import { BUS, nearBus, STALLS } from '../src/lib/bus'
import { COUGH_SECONDS, GOOSE_SCALE, GooseBrain, newGoose } from '../src/lib/goose'
import { NavGrid } from '../src/lib/navGrid'
import { applyShopAction, BOARD_IDS, CLOTHES_IDS, GEAR_IDS, COSMETIC_NAMES, COSMETIC_PRICES, HAT_IDS, InsufficientPoints, isWorn, JERRYS_IDS, ownedBy, SOLD_IDS, wornClothes, wornHat, type SavedProfile } from '../src/lib/cosmetics'

const save = (extra: Partial<SavedProfile> = {}): SavedProfile => ({
  id: 'guest', userId: 'guest', coins: 5000, bodyColor: '#ffffff', partyHatOwned: false, capOwned: false, crownOwned: false,
  plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[]', createdAt: '', updatedAt: '', ...extra,
})

/** Walks a body in one direction for a while with the game's own collision and gravity. */
function walk(from: [number, number, number], direction: [number, number], seconds = 4) {
  const p = new Vector3(...from), v = new Vector3(), dt = 1 / 60
  for (let t = 0; t < seconds; t += dt) {
    const before = p.clone()
    v.x = direction[0] * 4; v.z = direction[1] * 4; v.y -= 9.81 * dt
    p.addScaledVector(v, dt)
    const floor = collidePlayer(p, before, v, 1)
    if (p.y <= floor) { p.y = floor; v.y = 0 }
  }
  return p
}
const REACH = 0.29 // Just under the body's radius, for rounding

describe("Jerry's bus", () => {
  test('is walked into through the open back, up to Jerry', () => {
    const p = walk([BUS.x - 1, 0, 6.5], [0, -1])
    expect(nearBus(p.x, p.z)).toBe(true)
    expect(p.y).toBeCloseTo(BUS.floor)
    expect(p.z).toBeLessThan(BUS.z - 2)
    expect(p.z).toBeGreaterThan(BUS.z - 2.8)
  })
  test('can be walked out of again', () => { expect(walk([BUS.x - 0.8, BUS.floor, -2], [0, 1]).z).toBeGreaterThan(5) })
  test('has solid walls, outside and in', () => {
    for (const z of [-5.5, -3, -1, 1, 4]) expect(walk([3, 0, z], [1, 0]).x).toBeLessThanOrEqual(BUS.x - BUS.halfWidth - REACH)
    for (const side of [-1, 1]) for (const z of [-2, 0, 3]) expect(Math.abs(walk([BUS.x, BUS.floor, z], [side, 0]).x - BUS.x)).toBeLessThan(1.2)
    expect(walk([BUS.x, 0, -9.5], [0, 1]).z).toBeLessThanOrEqual(BUS.z + BUS.nose - REACH)
  })
  test('keeps Puppy out, but hiding inside only buys time', () => {
    const nav = new NavGrid({ minX: -7.6, maxX: 7.6, minZ: -16.6, maxZ: 14.6 }, shipSolids, 0.85, 1.9 * GOOSE_SCALE)
    for (const z of [2, -1, -3.9]) {
      const brain = new GooseBrain(newGoose(), () => 0.5), world = { people: [{ id: 'me', x: BUS.x, z, yaw: 0 }], corpses: [], nav }
      brain.feedCookie('me')
      let time = 0
      for (; time < 40 && brain.state.mode !== 'swallow'; time += 1 / 60) {
        brain.update(1 / 60, world)
        expect(nearBus(brain.state.x, brain.state.z)).toBe(false)
      }
      expect(brain.state.mode).toBe('swallow')
      expect(time).toBeGreaterThan(COUGH_SECONDS)
    }
  })
  test('shows everything Jerry sells once, within reach of the aisle', () => {
    expect(STALLS.map(stall => stall.id).sort()).toEqual([...JERRYS_IDS].sort())
    expect([...JERRYS_IDS, ...BOARD_IDS].sort()).toEqual([...SOLD_IDS].sort())
    for (const stall of STALLS) { expect(stall.z).toBeLessThan(BUS.back); expect(stall.z).toBeGreaterThan(-2.3) }
  })
})

describe('cosmetics', () => {
  test('cost between 300 and 4000 DNA', () => {
    expect([...SOLD_IDS].sort()).toEqual([...HAT_IDS, ...CLOTHES_IDS, ...GEAR_IDS, 'plushie'].sort())
    const prices = SOLD_IDS.map(id => COSMETIC_PRICES[id])
    expect(Math.min(...prices)).toBe(300)
    expect(Math.max(...prices)).toBe(4000)
    for (const id of SOLD_IDS) expect(COSMETIC_NAMES[id].length).toBeGreaterThan(0)
  })
  test('cost what was asked for them', () => {
    expect(COSMETIC_PRICES).toMatchObject({ peanuthat: 2000, moltenglove: 2500, anchorfidget: 3000, peanutplush: 600, skeleton: 4000 })
  })
  test('include one nobody can buy, only live through a match for', () => {
    expect(SOLD_IDS as readonly string[]).not.toContain('survivor'); expect(() => applyShopAction(save(), 'survivor', false)).toThrow('Live to the end')
    const lived = applyShopAction(save({ survived: true }), 'survivor', false); expect(lived.coins).toBe(5000); expect(wornClothes(lived)).toBe('survivor'); expect(wornClothes({ ...lived, survived: false })).toBe('none')
  })
  test('are paid for once and then stay owned', () => {
    for (const id of SOLD_IDS) {
      const before = save(), after = applyShopAction(before, `buy-${id}`, false)
      expect(after.coins).toBe(5000 - COSMETIC_PRICES[id])
      expect(ownedBy(before, false)[id]).toBe(false)
      expect(ownedBy(JSON.parse(JSON.stringify(after)), false)[id]).toBe(true)
      expect(() => applyShopAction(after, `buy-${id}`, false)).toThrow('already own')
      expect(ownedBy(applyShopAction(applyShopAction(after, id, false), id, false), false)[id]).toBe(true)
    }
  })
  test('cannot be bought without enough DNA', () => {
    expect(() => applyShopAction(save({ coins: 749 }), 'buy-propeller', false)).toThrow(InsufficientPoints)
    expect(applyShopAction(save({ coins: 750 }), 'buy-propeller', false).coins).toBe(0)
  })
  test('go on and come off, with a hat, clothes and the plushie all worn together', () => {
    let s = save({ wardrobe: ['tophat', 'cape', 'vest'], plushieOwned: true })
    for (const id of ['tophat', 'cape', 'plushie'] as const) s = applyShopAction(s, id, false)
    const worn = { hat: wornHat(s, false), clothes: wornClothes(s), plushie: s.plushieEquipped, gear: [] }
    expect(['tophat', 'cape', 'plushie'].every(id => isWorn(id as 'cape', worn))).toBe(true)
    expect(wornClothes(applyShopAction(s, 'vest', false))).toBe('vest')
    expect(wornClothes(applyShopAction(s, 'cape', false))).toBe('none')
  })
  test('must be owned to be worn, whatever a save claims', () => {
    expect(() => applyShopAction(save(), 'halo', false)).toThrow('Buy this')
    expect(() => applyShopAction(save(), 'horns', false)).toThrow('Impossible')
    expect(wornHat(save({ equippedCosmetic: 'halo' }), false)).toBe('none')
    expect(wornClothes(save({ equippedClothes: 'wings' }))).toBe('none')
  })
  test('older saves keep what they had', () => {
    const old = save({ capOwned: true, crownOwned: true, equippedCosmetic: 'crown' })
    expect(ownedBy(old, false)).toMatchObject({ cap: true, crown: true, party: false, antenna: true })
    expect(wornHat(old, false)).toBe('crown')
  })
})
