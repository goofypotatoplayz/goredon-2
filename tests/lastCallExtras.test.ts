import { describe, expect, spyOn, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { Vector3 } from 'three'
import { applyShopAction, COSMETIC_NAMES, COSMETIC_PRICES, InsufficientPoints, JERRYS_IDS, wornClothes, wornGear, type SavedProfile } from '../src/lib/cosmetics'
import { bulging, DEADLY, eyeless, Goo, heaving, PRANK } from '../src/lib/poison'
import { readPlay } from '../src/lib/playNews'
import { lands, leaving, POURS, spilt, tipped } from '../src/lib/tipple'
import { VoiceChat } from '../src/lib/voice'

const save = (coins: number): SavedProfile => ({ id: 'guest', userId: 'guest', coins, bodyColor: '#ffffff', partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[]', createdAt: '', updatedAt: '' })
const leaning = (degrees: number) => new Vector3(Math.sin(degrees * Math.PI / 180), Math.cos(degrees * Math.PI / 180), 0)
const over = (c: typeof DEADLY, test: (t: number) => boolean) => { const at = []; for (let t = 0; t < 12; t += 0.01) if (test(t)) at.push(t); return [at[0], at[at.length - 1]] }

describe('off the Waiter', () => {
  test('two things, two thousand each, with a name and a picture', () => {
    expect(COSMETIC_NAMES.waitersuit).toBe("Waiter's Suit"); expect(COSMETIC_NAMES.poisonbottle).toBe('Poison Bottle & Cup')
    for (const id of ['waitersuit', 'poisonbottle'] as const) {
      expect(COSMETIC_PRICES[id]).toBe(2000); expect(JERRYS_IDS).toContain(id); expect(existsSync(`src/assets/shop/${id}.png`)).toBe(true)
      expect(() => applyShopAction(save(1999), `buy-${id}`, false)).toThrow(InsufficientPoints)
      const bought = applyShopAction(save(2000), `buy-${id}`, false), on = applyShopAction(bought, id, false)
      expect(bought.coins).toBe(0); expect([wornClothes(on), ...wornGear(on)] as string[]).toContain(id)
    }
  })
})
describe('pouring', () => {
  test('starts within 55 degrees of straight down and not before', () => {
    expect(POURS).toBe(55); expect(tipped(leaning(0))).toBe(false); expect(tipped(leaning(90))).toBe(false); expect(tipped(leaning(124))).toBe(false); expect(tipped(leaning(126))).toBe(true); expect(tipped(leaning(180))).toBe(true)
  })
  test('goes in the cup under it, and not in one off to the side, on its side, or up in the air', () => {
    const up = leaning(135), going = leaving(up, new Vector3()), rim = new Vector3(0, 1, 0), stood = new Vector3(0, 1, 0), mouth = new Vector3(-0.04, 1.12, 0)
    expect(lands(mouth, going, rim, stood)).toBe(true)
    expect(lands(mouth.clone().setX(0.3), going, rim, stood)).toBe(false); expect(lands(mouth, going, rim, leaning(80))).toBe(false); expect(lands(mouth.clone().setY(0.8), going, rim, stood)).toBe(false)
  })
  test('an upside down cup is an empty one', () => { expect(spilt(leaning(20))).toBe(false); expect(spilt(leaning(170))).toBe(true) })
  test('what goes in a cup never gets to the floor, and what misses makes a puddle', () => {
    for (const into of [0.9, undefined]) { const goo = new Goo(); for (let i = 0; i < 20; i++) goo.pour(new Vector3(0, 1.1, 0), new Vector3(), 1 / 60, into); for (let i = 0; i < 120; i++) goo.step(1 / 60); expect(goo.drops.length).toBe(0); expect(goo.puddles.length > 0).toBe(into === undefined) }
  })
})
describe('what it does to people', () => {
  test('coughing, then blue, then both eyes, in that order', () => {
    for (const c of [DEADLY, PRANK]) { const sick = over(c, t => heaving(c, t) > 0); expect(c.coughs[0]).toBeLessThan(sick[0]); expect(sick[0]).toBeLessThan(c.pop); expect(bulging(c, c.pop - 0.1)).toBeGreaterThan(0.9); expect(eyeless(c, c.pop - 0.01)).toBe(false); expect(eyeless(c, c.pop)).toBe(true) }
  })
  test('a prank gives them back after three seconds, and dinner does not', () => {
    const [out, back] = over(PRANK, t => eyeless(PRANK, t)); expect(back - out).toBeCloseTo(3, 1); expect(eyeless(PRANK, 6.01)).toBe(false); expect(eyeless(DEADLY, 500)).toBe(true); expect(PRANK.down).toBeUndefined()
  })
  test('an eye for each eye, and a mess that stays for the rest of a match', () => {
    const goo = new Goo(); goo.lasts = undefined; goo.pop([new Vector3(-0.1, 1, 0), new Vector3(0.1, 1, 0)], new Vector3(0, 0, -1)); expect(goo.eyes.length).toBe(2)
    for (let i = 0; i < 60; i++) { goo.spew(new Vector3(0, 1, 0), new Vector3(0, -0.4, -0.9), 1, 1 / 60); goo.step(1 / 60) }
    for (let i = 0; i < 3000; i++) goo.step(1 / 30)
    expect(goo.puddles.length).toBeGreaterThan(2); expect(goo.eyes.length).toBe(2); expect(goo.puddles.every(p => p.hue === 'blue')).toBe(true); goo.clear(); expect(goo.puddles.length).toBe(0)
  })
  test('nothing about whoever it is happening to can be said by whoever sent it', () => { expect(readPlay({ kind: 'prank', id: 'somebody else', damage: 50 })).toEqual({ kind: 'prank' }) })
})
describe('a ghost', () => {
  const rig = () => {
    const rang: string[] = [], hung: string[] = [], player = (id: string) => ({ id, map: 'lastcall', voice: `line-${id}` })
    const v = new VoiceChat(() => {}) as unknown as { mic: object | null; peer: object | null; update: (room: unknown) => void; unreached: () => string[]; loudness: (id: string) => number; distance: Map<string, number> }
    v.mic = {}; v.peer = { open: true, call: (line: string) => { rang.push(line); return { on: () => {}, close: () => hung.push(line), peerConnection: { connectionState: 'connected' } } } }
    const room = (ghosts: string[]) => ({ players: new Map(['me', 'ann', 'bob'].map(id => [id, player(id)])), localId: 'me', blocked: new Set(), muted: new Set(), silent: (id: string) => ghosts.includes(id) })
    return { v, rang, hung, room }
  }
  test('is hung up on the moment they die, and rung again when it is over', () => {
    const { v, rang, hung, room } = rig(); v.update(room([])); expect(rang.sort()).toEqual(['line-ann', 'line-bob']); expect(hung).toEqual([])
    v.update(room(['me'])); expect(hung.sort()).toEqual(['line-ann', 'line-bob']); expect(v.unreached()).toEqual([])
    rang.length = 0; v.update(room(['me'])); expect(rang).toEqual([])
    const later = spyOn(Date, 'now').mockReturnValue(Date.now() + 60000); v.update(room([])); expect(rang.sort()).toEqual(['line-ann', 'line-bob']); later.mockRestore()
  })
  test('is turned all the way down by everybody else as well', () => { const { v, room } = rig(); v.distance.set('ann', 1); v.distance.set('bob', 1); v.update(room(['ann'])); expect(v.loudness('ann')).toBe(0); expect(v.loudness('bob')).toBeGreaterThan(0) })
})
