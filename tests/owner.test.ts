import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { collidePlayer } from '../src/components/ShipCollision'
import { BEAST_IDS, beastOpen } from '../src/lib/beasts'
import { applyShopAction, HEADWEAR, ownedBy, wornHat, type SavedProfile } from '../src/lib/cosmetics'
import { rankOf, TOP_LEVEL } from '../src/lib/levels'
import { mod } from '../src/lib/mod'
import { MOD_STAND, OWNER_STAND } from '../src/lib/modStand'
import { dnaText, isOwning, newKey, onTheHouse, owner, spaced } from '../src/lib/owner'

/** A server with one chair in it, and whatever it has been told to do instead */
let seat: string | null = null, broken: 'before' | 'after' | null = null, asked = 0
const real = { fetch: globalThis.fetch, storage: (globalThis as { localStorage?: Storage }).localStorage }, kept = new Map<string, string>()
beforeEach(() => {
  seat = null; broken = null; asked = 0; kept.clear()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } })
  globalThis.fetch = (async (_: unknown, init: RequestInit) => {
    asked++; if (broken === 'before') throw new Error('no'); const { key, code } = JSON.parse(init.body as string) as { key: string; code?: string }
    const reply = (says: string, status: number) => { if (broken === 'after') throw new Error('no'); return Response.json({ says }, { status }) }
    if (code && code !== '0042') return reply('wrong', 403); if (code) seat ??= key
    return seat === key ? reply('owner', 200) : reply(code ? 'taken' : 'wrong', code ? 409 : 403)
  }) as unknown as typeof fetch
})
afterEach(() => { owner.forget(); mod.lock(); globalThis.fetch = real.fetch; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: real.storage }) })
const save = (more: Partial<SavedProfile> = {}) => ({ userId: 'x', coins: 40, ...more }) as SavedProfile

describe('getting it', () => {
  test('the right digits, first, and everything comes with it', async () => {
    expect(await owner.enter('0041')).toBe('wrong'); expect(isOwning()).toBe(false); expect(mod.get().unlocked).toBe(false)
    expect(await owner.enter('0042')).toBe('owner'); expect(isOwning()).toBe(true); expect(mod.get()).toMatchObject({ unlocked: true, on: true })
    expect(owner.get().key).toMatch(/^\d{12}$/)
  })
  test('second is nowhere', async () => { seat = '999999999999'; expect(await owner.enter('0042')).toBe('taken'); expect(owner.get().yes).toBe(false) })
  test('a claim that was heard but never answered is still theirs', async () => {
    broken = 'after'; expect(await owner.enter('0042')).toBe('lost'); expect(owner.get().yes).toBe(false); expect(seat).not.toBeNull()
    broken = null; expect(await owner.enter('0042')).toBe('owner')
  })
  test('the key gets them in somewhere else, and only the key', async () => {
    seat = '123456789012'; expect(await owner.enter('123456789013')).toBe('wrong'); expect(await owner.enter('12345678')).toBe('wrong'); expect(await owner.enter('123456789012')).toBe('owner')
  })
  test('a browser saying so is not enough', async () => {
    seat = '123456789012'; kept.set('ap3x-owner', JSON.stringify({ key: '999999999999', on: true }))
    const going = owner.remember(async () => {}); expect(isOwning()).toBe(false); await going; expect(owner.get().yes).toBe(false); expect(kept.has('ap3x-owner')).toBe(false)
  })
  test('it comes back next time, switched however it was left, and waits for a server that is down', async () => {
    seat = '123456789012'; kept.set('ap3x-owner', JSON.stringify({ key: seat, on: false })); broken = 'before'
    await owner.remember(async () => { if (asked === 2) broken = null }); expect(asked).toBe(3); expect(owner.get()).toMatchObject({ yes: true, on: false }); expect(mod.get().on).toBe(false)
  })
  test('keys are twelve digits, and not the same twelve', () => { const all = new Set(Array.from({ length: 200 }, newKey)); expect(all.size).toBe(200); for (const k of all) expect(k).toMatch(/^\d{12}$/); expect(spaced('123456789012')).toBe('1234 5678 9012') })
})

describe('what it comes with', () => {
  test('off puts all of it away, and on brings it back', async () => {
    await owner.enter('0042'); owner.use(false); expect(isOwning()).toBe(false); expect(mod.get()).toMatchObject({ unlocked: false, on: false }); owner.use(true); expect(isOwning() && mod.get().on).toBe(true)
  })
  test('somebody who knew the moderator code anyway keeps that', async () => { mod.unlock(); await owner.enter('0042'); owner.use(false); expect(mod.get().unlocked).toBe(true) })
  test('all the DNA there is, and none of it out of the bank', async () => {
    const buy = (s: SavedProfile) => applyShopAction(s, 'buy-crown', false)
    expect(() => onTheHouse(save(), buy)).toThrow(); await owner.enter('0042')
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

test('the stand is solid, and beside the other one rather than in it', () => {
  expect(Math.abs(OWNER_STAND.z - MOD_STAND.z)).toBeGreaterThan(OWNER_STAND.width)
  const front = (off: number) => new Vector3(OWNER_STAND.x + Math.sin(OWNER_STAND.yaw) * off, OWNER_STAND.y, OWNER_STAND.z + Math.cos(OWNER_STAND.yaw) * off), at = front(0.1)
  collidePlayer(at, front(0.8), new Vector3(), 0.9); expect(at.distanceTo(front(0))).toBeGreaterThan(0.3)
})
