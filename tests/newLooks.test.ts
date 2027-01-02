import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { applyShopAction, COSMETIC_NAMES, COSMETIC_PRICES, InsufficientPoints, isWonClothes, ownedBy, wornClothes, wornHat, type SavedProfile } from '../src/lib/cosmetics'
import { even, FACE_IDS, FACES, gaze, Jaw, LIP, lipsAt, newLips } from '../src/lib/faces'
import { dealt, lookCode, readLook } from '../src/lib/facePaint'
import { ROT_AFTER, ROT_SIGNS, RotClock } from '../src/lib/rot'

const save = (extra: Partial<SavedProfile> = {}): SavedProfile => ({ id: 'guest', userId: 'guest', coins: 5000, bodyColor: '#ffffff', partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[]', createdAt: '', updatedAt: '', ...extra })
describe('the four new things to wear', () => {
  test('cost what they were asked to, and can be worn', () => {
    expect([COSMETIC_PRICES.cloudhat, COSMETIC_PRICES.raincoat, COSMETIC_PRICES.dragonoutfit]).toEqual([500, 800, 2000])
    for (const [id, price] of [['cloudhat', 500], ['raincoat', 800], ['dragonoutfit', 2000]] as const) { const got = applyShopAction(save(), `buy-${id}`, false); expect(got.coins).toBe(5000 - price); expect(ownedBy(got)[id]).toBe(true); const on = applyShopAction(got, id, false); expect(id === 'cloudhat' ? wornHat(on) : wornClothes(on)).toBe(id); expect(() => applyShopAction(save({ coins: price - 1 }), `buy-${id}`, false)).toThrow(InsufficientPoints); expect(COSMETIC_NAMES[id].length).toBeGreaterThan(3); expect(existsSync(`src/assets/shop/${id}.png`)).toBe(true) }
  })
  test('rot is not for sale, and is theirs once the ship has been at them', () => {
    expect(isWonClothes('rot')).toBe(true); expect(ownedBy(save()).rot).toBe(false); expect(ownedBy(save({ rotted: true })).rot).toBe(true); expect(applyShopAction(save({ rotted: true }), 'rot', false).coins).toBe(5000)
  })
  test('rot takes five minutes out of the safe zone, in one life', () => {
    const c = new RotClock(), run = (s: number, out = true) => { const said = []; for (let t = 0; t < s; t += 0.1) { const n = c.step(0.1, { out, dead: false }); if (n) said.push(n) } return said }
    expect(run(200).length).toBe(ROT_SIGNS.filter(t => t < 199).length); const was = c.out; expect(run(100, false)).toEqual([]); expect(c.out).toBe(was); expect(run(ROT_AFTER - 205).some(n => n.done)).toBe(false); expect(run(8)).toEqual([{ done: true }]); expect(run(60)).toEqual([])
    const d = new RotClock(); for (let i = 0; i < 2990; i++) d.step(0.1, { out: true, dead: false }); d.step(0.1, { out: false, dead: true }); expect(d.out).toBe(0)
  })
})
describe('the faces everybody starts with', () => {
  test('are four, and a new player is dealt any one of them', () => { expect(FACE_IDS).toHaveLength(4); expect(new Set([0, 0.3, 0.6, 0.9999].map(dealt)).size).toBe(4); expect(FACE_IDS).toContain(dealt(1)) })
  test('have a mouth that is the line it was drawn as when shut, and open everywhere but the corners', () => {
    for (const id of FACE_IDS) { const { mouth } = FACES[id], drawn = even(mouth.line, LIP), shut = lipsAt(mouth, 0, newLips()), open = lipsAt(mouth, 1, newLips())
      shut.top.forEach((p, i) => { expect(p[1]).toBeCloseTo(drawn[i][1], 6); expect(shut.bottom[i][1]).toBe(p[1]) }); open.top.forEach((p, i) => { const gap = p[1] - open.bottom[i][1]; if (i && i < LIP - 1) expect(gap).toBeGreaterThan(0.02); else expect(Math.abs(gap)).toBeLessThan(1e-4) }); expect(open.top[LIP >> 1][1] - open.bottom[LIP >> 1][1]).toBeGreaterThan(0.25) }
  })
  test('look at whoever it is without the pupil leaving the eye, and not behind them', () => {
    const to = { x: 0, y: 0 }; for (const id of FACE_IDS) for (const eye of FACES[id].eyes) { for (const [x, y] of [[9, 0], [-9, 0], [0, 9], [5, -5], [0.1, 0.1]]) { gaze(eye, x, y, 1, to); expect(Math.sign(to.x)).toBe(Math.sign(x)); expect(Math.abs(to.x) + eye.px).toBeLessThanOrEqual(eye.rx + 1e-9); expect(Math.abs(to.y) + eye.py).toBeLessThanOrEqual(eye.ry + 1e-9) } expect(gaze(eye, 3, 0, -1, to)).toEqual({ x: eye.restX, y: eye.restY }) }
  })
  test('a jaw opens with the voice, and shuts after it', () => { const j = new Jaw(); let most = 0; for (let i = 0; i < 40; i++) most = Math.max(most, j.step(0.9, 1 / 60)); expect(most).toBeGreaterThan(0.7); const low = new Jaw(); let some = 0; for (let i = 0; i < 40; i++) some = Math.max(some, low.step(0.1, 1 / 60)); expect(some).toBeLessThan(most * 0.6); for (let i = 0; i < 90; i++) j.step(0, 1 / 60); expect(j.open).toBe(0) })
  test('two letters say which one, and rubbish does not', () => { for (const eyes of FACE_IDS) for (const mouth of [...FACE_IDS, 'drawn'] as const) expect(readLook(lookCode({ eyes, mouth }))).toEqual({ eyes, mouth }); for (const bad of ['', '9d', '0x', 'dd', 7, null, '00000']) expect(readLook(bad)).toBeNull() })
})
