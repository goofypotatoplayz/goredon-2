import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { BEAST_IDS, beastOpen } from '../src/lib/beasts'
import { applyShopAction, HEADWEAR, ownedBy, wornHat, type SavedProfile } from '../src/lib/cosmetics'
import { rankOf, TOP_LEVEL } from '../src/lib/levels'
import { mod } from '../src/lib/mod'
import { dnaText, isOwning, onTheHouse, owner, spaced } from '../src/lib/owner'

/** A server with one chair in it, which has somebody in it, and whatever it has been told to do instead */
const SEAT = '123456789012'
let broken = false, asked = 0
const real = { fetch: globalThis.fetch, storage: (globalThis as { localStorage?: Storage }).localStorage }, kept = new Map<string, string>()
beforeEach(() => {
  broken = false; asked = 0; kept.clear()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } })
  globalThis.fetch = (async (_: unknown, init: RequestInit) => {
    asked++; if (broken) throw new Error('no'); const said = JSON.parse(init.body as string) as { key: string }
    expect(Object.keys(said)).toEqual(['key']); return Response.json({ says: said.key === SEAT ? 'owner' : 'wrong' }, { status: said.key === SEAT ? 200 : 403 })
  }) as unknown as typeof fetch
})
afterEach(() => { owner.forget(); mod.lock(); globalThis.fetch = real.fetch; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: real.storage }) })
const save = (more: Partial<SavedProfile> = {}) => ({ userId: 'x', coins: 40, ...more }) as SavedProfile

describe('there is one, and there will not be another', () => {
  test('four digits get nobody anywhere, and are not even asked about', async () => { for (const code of ['0042', '0000', '9999', '']) expect(await owner.restore(code)).toBe('wrong'); expect(asked).toBe(0); expect(owner.get().yes).toBe(false); expect(mod.get().unlocked).toBe(false) })
  test('the key gets them in somewhere else, and only the key', async () => {
    expect(await owner.restore('123456789013')).toBe('wrong'); expect(isOwning()).toBe(false); expect(await owner.restore(SEAT)).toBe('owner'); expect(isOwning()).toBe(true); expect(mod.get()).toMatchObject({ unlocked: true, on: true })
    expect(JSON.parse(kept.get('ap3x-owner')!)).toEqual({ key: SEAT, on: true }); expect(spaced(SEAT)).toBe('1234 5678 9012')
  })
  test('whoever had it before the stand went still has it', async () => { kept.set('ap3x-owner', JSON.stringify({ key: SEAT, on: true })); await owner.remember(async () => {}); expect(isOwning()).toBe(true); expect(owner.get().key).toBe(SEAT) })
  test('and so do they if they were never told they had got it', async () => {
    kept.set('ap3x-owner-asked', SEAT); await owner.remember(async () => {}); expect(isOwning()).toBe(true); expect(kept.has('ap3x-owner')).toBe(true); expect(kept.has('ap3x-owner-asked')).toBe(false)
  })
  test('somebody else who asked and never heard is still nobody', async () => { kept.set('ap3x-owner-asked', '999999999999'); await owner.remember(async () => {}); expect(owner.get().yes).toBe(false); expect(kept.size).toBe(0) })
  test('a browser saying so is not enough', async () => {
    kept.set('ap3x-owner', JSON.stringify({ key: '999999999999', on: true }))
    const going = owner.remember(async () => {}); expect(isOwning()).toBe(false); await going; expect(owner.get().yes).toBe(false); expect(kept.has('ap3x-owner')).toBe(false)
  })
  test('it comes back next time, switched however it was left, and waits for a server that is down', async () => {
    kept.set('ap3x-owner', JSON.stringify({ key: SEAT, on: false })); broken = true
    await owner.remember(async () => { if (asked === 2) broken = false }); expect(asked).toBe(3); expect(owner.get()).toMatchObject({ yes: true, on: false }); expect(mod.get().on).toBe(false)
  })
})

describe('what it comes with', () => {
  test('off puts all of it away, and on brings it back', async () => {
    await owner.restore(SEAT); owner.use(false); expect(isOwning()).toBe(false); expect(mod.get()).toMatchObject({ unlocked: false, on: false }); owner.use(true); expect(isOwning() && mod.get().on).toBe(true)
  })
  test('somebody who knew the moderator code anyway keeps that', async () => { mod.unlock(); await owner.restore(SEAT); owner.use(false); expect(mod.get().unlocked).toBe(true) })
  test('all the DNA there is, and none of it out of the bank', async () => {
    const buy = (s: SavedProfile) => applyShopAction(s, 'buy-crown', false)
    expect(() => onTheHouse(save(), buy)).toThrow(); await owner.restore(SEAT)
    const after = onTheHouse(save(), buy); expect(after.crownOwned).toBe(true); expect(after.coins).toBe(40); expect(JSON.parse(JSON.stringify(after)).coins).toBe(40)
    expect(dnaText(Infinity)).toBe('∞'); expect(dnaText(1250)).toBe('1,250')
  })
  test('every Monster', () => { const rank = rankOf(TOP_LEVEL, Infinity); for (const id of BEAST_IDS) expect(beastOpen(id, rank.level)).toBe(true); expect(rank.share).toBe(1) })
  test('the crown is a hat for one person', () => {
    expect(HEADWEAR).toContain('ownercrown'); const on = save({ equippedCosmetic: 'ownercrown' } as Partial<SavedProfile>)
    expect(wornHat(on, true, true)).toBe('none'); expect(wornHat(on, false, false, true)).toBe('ownercrown'); expect(ownedBy(on, true, true).ownercrown).toBe(false)
    expect(() => applyShopAction(save(), 'ownercrown', true, true)).toThrow(); expect(applyShopAction(save(), 'ownercrown', false, false, true).equippedCosmetic).toBe('ownercrown')
  })
})

test('nothing on the server can fill the chair, or empty it', async () => {
  const code = await Bun.file(new URL('../netlify/functions/owner.mts', import.meta.url)).text(); expect(code).not.toMatch(/\.(insert|update|delete|execute)\(/)
})
