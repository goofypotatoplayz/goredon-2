import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { existsSync } from 'node:fs'
import { ALL_GUNS, GUN_STATS, GunHeat, GUNS, isGun, isShopGun, SHOP_GUN_PRICES, SHOP_GUNS, type GunItem } from '../src/lib/guns'
import { BOOM, BOUNCES, ends, fly, JUMPS, legsOf, type Range } from '../src/lib/gunWork'
import { ShotLog } from '../src/lib/duel'
import { isInventoryItem, itemLabel } from '../src/lib/knives'
import { readMonsterNews, readShot } from '../src/lib/multiplayer'

/** A room ten metres across with people standing about in it */
const room = (people: Record<string, [number, number, number]> = {}): Range => {
  const all = Object.entries(people).map(([id, at]) => ({ id, at: new Vector3(...at) }))
  return {
    wall: (from, aim, most) => { let far = most; for (const k of ['x', 'y', 'z'] as const) { if (aim[k] > 1e-9) far = Math.min(far, (5 - from[k]) / aim[k]); if (aim[k] < -1e-9) far = Math.min(far, (-5 - from[k]) / aim[k]) } return Math.max(0, far) },
    body: (from, aim, most) => { let best: { id: string; at: number } | null = null; for (const p of all) { const along = p.at.clone().sub(from).dot(aim), off = from.clone().addScaledVector(aim, along).distanceTo(p.at); if (along > 0 && along < (best?.at ?? most) && off < 0.4) best = { id: p.id, at: along } } return best },
    all: () => all,
  }
}
const still = () => 0.5, from = new Vector3(), ahead = new Vector3(0, 0, -1)

describe('the guns in the shop', () => {
  test('there are six, from 300 to 1000 DNA, and no two cost the same or do the same', () => {
    const prices = SHOP_GUNS.map(g => SHOP_GUN_PRICES[g]); expect(prices).toHaveLength(6)
    for (const p of prices) { expect(p).toBeGreaterThanOrEqual(300); expect(p).toBeLessThanOrEqual(1000) }
    expect(new Set(prices).size).toBe(6); expect(new Set(SHOP_GUNS.map(g => GUN_STATS[g].trick)).size).toBe(6)
  })
  test('all of them go on a belt, have a name and a picture, and the rack never hands one out', () => {
    for (const g of ALL_GUNS) { expect(isGun(g)).toBe(true); expect(isInventoryItem(g)).toBe(true); expect(itemLabel(g)).toBe(GUN_STATS[g].name) }
    for (const g of SHOP_GUNS) { expect(isShopGun(g)).toBe(true); expect((GUNS as readonly string[]).includes(g)).toBe(false); expect(existsSync(`src/assets/shop/${g}.png`)).toBe(true) }
  })
  test('each one fires, gets hot, and cools down again', () => {
    for (const g of SHOP_GUNS) { const heat = new GunHeat(); let shots = 0; for (let t = 0; t < GUN_STATS[g].fire + 1; t += 0.02) shots += heat.update(0.02, g); expect(shots).toBeGreaterThan(5); expect(heat.status(g).locked).toBe(true); for (let t = 0; t < GUN_STATS[g].cooldown + 1; t += 0.05) heat.update(0.05, null); expect(heat.status(g).locked).toBe(false) }
  })
})
describe('what each of them does', () => {
  test('Crowd pleaser: nine pellets, worth less from further off', () => {
    const near = fly('gun-scatter', from, ahead, room({ a: [0, 0, -2] }), still), far = fly('gun-scatter', new Vector3(0, 0, 4.9), ahead, room({ a: [0, 0, -4.9] }), still)
    expect(near.hits).toHaveLength(9); expect(near.hits[0].worth).toBe(1); expect(far.hits[0].worth).toBeLessThan(0.8)
  })
  test('Rubber match: three walls, and it gets to somebody behind whoever is firing', () => {
    const none = fly('gun-bounce', from, new Vector3(1, 0, -1).normalize(), room(), still); expect(none.walls).toHaveLength(BOUNCES + 1); for (const w of none.walls) expect(Math.max(...w.toArray().map(Math.abs))).toBeCloseTo(5, 1)
    const back = fly('gun-bounce', from, ahead, room({ behind: [0, 0, 3] }), still); expect(back.hits[0]?.id).toBe('behind'); expect(back.hits[0].worth).toBeCloseTo(1.5)
    expect(fly('gun-carbine', from, ahead, room({ behind: [0, 0, 3] }), still).hits).toHaveLength(0)
  })
  test('Jump leads: on to three more, nearest first, and never the same one twice', () => {
    const { hits } = fly('gun-arc', from, ahead, room({ a: [0, 0, -3], b: [2, 0, -3], c: [4, 0, -3], d: [4, 2, -3], e: [4, 4, -3], }), still)
    expect(hits.map(h => h.id)).toEqual(['a', 'b', 'c', 'd']); expect(hits).toHaveLength(1 + JUMPS.most); expect(fly('gun-arc', from, ahead, room({ b: [3, 0, -3] }), still).hits).toHaveLength(0)
  })
  test('Bass drop: goes off where it lands, and hurts whoever is near it by how near', () => {
    const { boom, hits } = fly('gun-thump', from, ahead, room({ near: [1, 0, -4.5], further: [3.4, 0, -4.5], out: [0, 0, 4.8] }), still), of = (id: string) => hits.find(h => h.id === id)
    expect(boom!.z).toBeCloseTo(-4.85, 1); expect(of('near')!.worth).toBeGreaterThan(of('further')!.worth); expect(of('out')).toBeUndefined(); expect(BOOM.reach).toBeLessThan(5)
  })
  test('everything else goes in a straight line and stops', () => { for (const g of ['gun-carbine', 'gun-shotgrip', 'gun-rapid', 'gun-frost', 'gun-leech'] as GunItem[]) { const f = fly(g, from, ahead, room({ a: [0, 0, -2], b: [0, 0, -4] }), still); expect(f.hits.map(h => h.id)).toEqual(['a']); expect(f.legs).toHaveLength(1); expect(f.boom).toBeNull() } })
})
describe('telling everybody else', () => {
  test('a shot arrives in the shape it left in', () => {
    for (const g of ['gun-scatter', 'gun-bounce', 'gun-arc'] as GunItem[]) {
      const f = fly(g, from, ahead, room({ a: [0.1, 0, -3], b: [2, 0, -3] }), still), shot = readShot(JSON.parse(JSON.stringify({ from: [0, 0, 0], to: f.legs[0][1].toArray(), gun: g, also: ends(f) })))!, back = legsOf(shot)
      expect(back).toHaveLength(f.legs.length); back.forEach(([a, b], i) => { expect(b.distanceTo(f.legs[i][1])).toBeLessThan(0.02); expect(a.distanceTo(f.legs[i][0])).toBeLessThan(0.05) })
    }
  })
  test('nonsense is thrown away', () => {
    expect(readShot({ from: [0, 0], to: [0, 0, 0] })).toBeNull(); expect(readShot({ from: [0, 0, 0], to: [0, 0, 1], gun: 'gun-scatter', also: ['x', [1, 2, 3], ...Array(40).fill([0, 0, 0])] })!.also!.length).toBeLessThanOrEqual(12)
    expect(readMonsterNews({ kind: 'robot', hits: 99, x: 0, z: 0, cold: 'yes', shove: 50 })).toEqual({ kind: 'robot', hits: 14, x: 0, z: 0, shove: 1.5 })
  })
  test('nine pellets at once count as nine, and ninety do not', () => {
    const log = new ShotLog(); let n = 0, took = 0; for (let i = 0; i < 9; i++) if (log.accept('a', { n: ++n, gun: 'gun-scatter' }, 1000)) took++
    expect(took).toBeGreaterThanOrEqual(8); for (let i = 0; i < 90; i++) if (log.accept('a', { n: ++n, gun: 'gun-scatter' }, 1001)) took++; expect(took).toBeLessThan(12)
  })
})
