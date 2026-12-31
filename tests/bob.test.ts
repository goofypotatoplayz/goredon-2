import { describe, expect, test } from 'bun:test'
import { callAt, EVERY, MUTTERS, ROARS } from '../src/lib/beastCalls'
import { BEAST_IDS } from '../src/lib/beasts'
import { bobLook, TINS } from '../src/lib/bob'
import { isClothes, isGear, isHat } from '../src/lib/cosmetics'

describe('BOB the dummy', () => {
  const many = Array.from({ length: 200 }, (_, i) => bobLook(`someone.${i}`))
  test('is the same one to everybody, and changes on the hour if he works on the lane', () => { expect(bobLook('a.1.b')).toEqual(bobLook('a.1.b')); expect(bobLook('lane.0', 5)).toEqual(bobLook('lane.0', 5)); expect([1, 2, 3, 4].some(h => JSON.stringify(bobLook('lane.0', h)) !== JSON.stringify(bobLook('lane.0', 0)))).toBe(true) })
  test('comes in every colour there is a tin of, and mostly in a hat', () => { expect(new Set(many.map(b => b.colour)).size).toBe(TINS.length); const hats = many.filter(b => b.hat !== 'none').length, clothes = many.filter(b => b.outfit !== 'none').length; expect(hats).toBeGreaterThan(140); expect(clothes).toBeGreaterThan(90); expect(new Set(many.map(b => b.hat)).size).toBeGreaterThan(12); expect(new Set(many.map(b => b.outfit)).size).toBeGreaterThan(6) })
  test('only ever wears things that are really in the shop', () => { for (const b of many) { expect(b.hat === 'none' || b.hat === 'antenna' || b.hat === 'horns' || isHat(b.hat)).toBe(true); expect(b.outfit === 'none' || isClothes(b.outfit)).toBe(true); expect(b.gear.every(isGear)).toBe(true) } })
})
describe('the noises Monsters make in the sandbox', () => {
  test('are two each, and nobody has anybody else\'s', () => { for (const id of BEAST_IDS) { expect(typeof MUTTERS[id]).toBe('function'); expect(typeof ROARS[id]).toBe('function') } expect(new Set([...Object.values(MUTTERS), ...Object.values(ROARS)].map(String)).size).toBe(BEAST_IDS.length * 2) })
  test('come round every few seconds, some of them loud, and at the same time for everybody', () => { let roars = 0; const seen = new Set<number>(); for (let t = 0; t < 100; t++) { const c = callAt(3.7, t * EVERY * 1000); seen.add(c.n); roars += c.roar ? 1 : 0; expect(callAt(3.7, t * EVERY * 1000)).toEqual(c) } expect(seen.size).toBe(100); expect(roars).toBeGreaterThan(20); expect(roars).toBeLessThan(65) })
})
