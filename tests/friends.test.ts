import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { jerrysLook } from '../src/lib/bus'
import { cargoFloor, isSafe, LOBBY_STATUE, LOCKERS, monsterNav } from '../src/lib/cargoLayout'
import { applyShopAction, CLOTHES_IDS, HAT_IDS, wornGear, type SavedProfile } from '../src/lib/cosmetics'
import { BURST, counts, damageOf, isRuined, PARTS, readBurst, readRuin, readWound, ruin, ShotLog, strike, type PartShape, type Standoff } from '../src/lib/duel'
import { FACE_SIZE, faceId, frameFor, isFrame, pour, readFrames } from '../src/lib/facePaint'
import { FaceBook } from '../src/lib/faceBook'
import { noteOf, pluck } from '../src/lib/toys'
import { shipFloor } from '../src/components/ShipCollision'
import { DECK_STATUE, PEDESTAL } from '../src/lib/statue'

describe('shooting friends', () => {
  const shape = (part: PartShape['part'], x: number, y: number, r: number, to = y): PartShape => ({ part, r, a: new Vector3(x, y, -5), b: new Vector3(x, to, -5) })
  const friend: [string, PartShape[]] = ['them', [shape('head', 0, 1.1, 0.27), shape('chest', 0, 0.4, 0.25, 0.6), shape('left-hand', -0.5, 0.3, 0.1)]]
  const from = new Vector3(0, 0.9, 0), at = (x: number, y: number) => new Vector3(x, y, -5).sub(from).normalize()
  test('costs more the more somebody needs what was hit', () => {
    const cost = (part: PartShape['part']) => damageOf(part, 'gun-carbine')
    expect(cost('head')).toBeGreaterThan(cost('chest')); expect(cost('chest')).toBeGreaterThan(cost('left-arm'))
    expect(cost('left-arm')).toBeGreaterThan(cost('left-forearm')); expect(cost('left-forearm')).toBeGreaterThan(cost('left-hand'))
    for (const side of ['arm', 'forearm', 'hand'] as const) expect(cost(`left-${side}`)).toBe(cost(`right-${side}`))
  })
  test('hits the part that was aimed at, and nobody through a wall', () => {
    expect(strike(from, at(0, 1.1), 60, [friend])?.part).toBe('head')
    expect(strike(from, at(0, 0.5), 60, [friend])?.part).toBe('chest')
    expect(strike(from, at(-0.5, 0.3), 60, [friend])?.part).toBe('left-hand')
    expect(strike(from, at(2, 1), 60, [friend])).toBeNull()
    expect(strike(from, at(0, 1.1), 3, [friend])).toBeNull()
    expect(strike(from, at(0, 1.1).negate(), 60, [friend])).toBeNull()
    const closer: [string, PartShape[]] = ['closer', [{ part: 'chest', r: 0.3, a: new Vector3(0, 0.9, -2), b: new Vector3(0, 1.2, -2) }]]
    expect(strike(from, at(0, 1.1), 60, [friend, closer])?.id).toBe('closer')
  })
  test('only counts outside the safe zone', () => {
    const fair: Standoff = { sameMap: true, blocked: false, shooterSafe: false, victimSafe: false, outOfReach: false, metres: 10 }
    expect(counts(fair)).toBe(true)
    for (const unfair of [{ sameMap: false }, { blocked: true }, { shooterSafe: true }, { victimSafe: true }, { outOfReach: true }, { metres: 500 }]) expect(counts({ ...fair, ...unfair })).toBe(false)
  })
  test('counts each bullet once, and no more of them than the gun can fire', () => {
    const log = new ShotLog(), shot = (n: number) => ({ n, gun: 'gun-carbine' as const })
    expect(log.accept('a', shot(1), 0)).toBe(true); expect(log.accept('a', shot(1), 10)).toBe(false); expect(log.accept('b', shot(1), 10)).toBe(true)
    let through = 0
    for (let n = 2; n < 400; n++) if (log.accept('a', shot(n), n * 5)) through++
    expect(through).toBeLessThan(16)
    // Held down for ten seconds, honestly
    const fair = new ShotLog()
    for (let n = 1; n <= 40; n++) expect(fair.accept('a', shot(n), n * 250)).toBe(true)
  })
  test('remembers every part that is gone', () => {
    let left = 0
    PARTS.forEach((part, i) => { expect(isRuined(left, part)).toBe(false); left = ruin(left, part); expect(isRuined(left, part)).toBe(true); expect(PARTS.filter(p => isRuined(left, p)).length).toBe(i + 1) })
    expect(readRuin(left | BURST)).toBe(left | BURST)
    for (const nonsense of [-1, 1.5, 1e9, '3', null, NaN]) expect(readRuin(nonsense)).toBe(0)
  })
  test('ignores nonsense from other games', () => {
    const wound = { n: 1, part: 'head', gun: 'gun-rapid', aim: [0, 0, 1] }, burst = { n: 1, part: 'head', at: [0, 1, 0], aim: [0, 0, 1], dead: true, by: 'a' }
    expect(readWound(wound)).not.toBeNull(); expect(readBurst(burst)).not.toBeNull()
    for (const bad of [{ part: 'soul' }, { gun: 'cookie' }, { aim: [0, 0] }, { aim: [NaN, 0, 0] }, { n: 'x' }]) expect(readWound({ ...wound, ...bad })).toBeNull()
    for (const bad of [{ part: 7 }, { at: [1e9, 0, 0] }, { by: 4 }]) expect(readBurst({ ...burst, ...bad })).toBeNull()
  })
})

describe('face paint', () => {
  /** The first bytes of a real PNG, claiming to be so big */
  const png = (wide = FACE_SIZE, tall = FACE_SIZE, extra = '') => {
    const bytes = [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...[wide, tall].flatMap(n => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255]), 8, 6, 0, 0, 0, 0]
    return `data:image/png;base64,${btoa(String.fromCharCode(...bytes) + extra)}`
  }
  test('has a face for quiet, talking and screaming', () => { expect([0, 0.2, 0.9].map(frameFor)).toEqual([0, 1, 2]) })
  test('only takes small pictures of the right size', () => {
    expect(isFrame(png())).toBe(true)
    for (const bad of [png(30000, 30000), png(FACE_SIZE, 1), 'data:image/svg+xml;base64,AAAA', 'https://example.com/a.png', `${png()}"><script>`, png(FACE_SIZE, FACE_SIZE, 'x'.repeat(200_000)), 5, null]) expect(isFrame(bad)).toBe(false)
    expect(readFrames([png(), png(), png()])).not.toBeNull(); expect(readFrames([png(), png()])).toBeNull()
  })
  test('fills up to the lines and no further', () => {
    const wide = 9, data = new Uint8ClampedArray(wide * wide * 4)
    for (let y = 0; y < wide; y++) data[(y * wide + 4) * 4 + 3] = 255 // A black line down the middle
    expect(pour(data, wide, wide, 1, 1, [255, 0, 0, 255])).toBe(4 * wide)
    expect(data[(3 * wide + 3) * 4]).toBe(255); expect(data[(3 * wide + 6) * 4 + 3]).toBe(0)
    expect(pour(data, wide, wide, -4, 90, [0, 0, 0, 255])).toBe(0)
  })
  test('is asked for once, and only shown while it is being worn', () => {
    let wearing: string | undefined
    const book = new FaceBook('me', () => wearing), frames = readFrames([png(), png(), png()])!, id = faceId(frames), look = { eyes: 'og', mouth: 'drawn', frames } as const
    wearing = id
    expect(book.wants('them', id, 5000)).toBe(true); expect(book.wants('them', id, 5100)).toBe(false); expect(book.wants('them', undefined, 9000)).toBe(false)
    book.receive('them', { id, frames: ['nonsense'] }); expect(book.of('them')).toBeNull()
    book.receive('them', { id, frames }); expect(book.of('them')).toEqual(look); expect(book.wants('them', id, 99999)).toBe(false)
    wearing = undefined; expect(book.of('them')).toBeNull()
  })
})

describe('things to play with', () => {
  const save: SavedProfile = { id: 'guest', userId: 'guest', coins: 4000, bodyColor: '#ffffff', partyHatOwned: false, capOwned: false, crownOwned: false, plushieOwned: false, plushieEquipped: false, equippedCosmetic: 'none', beltItems: '[]', createdAt: '', updatedAt: '' }
  test('cost 3000 and 700, and are worn together', () => {
    const bass = applyShopAction(save, 'buy-guitar', false), both = applyShopAction(bass, 'buy-bubblegun', false)
    expect([bass.coins, both.coins]).toEqual([1000, 300])
    const on = (s: SavedProfile, id: 'guitar' | 'bubblegun') => wornGear(s).includes(id) ? s : applyShopAction(s, id, false)
    const worn = on(on(both, 'guitar'), 'bubblegun')
    expect([...wornGear(JSON.parse(JSON.stringify(worn)))].sort()).toEqual(['bubblegun', 'guitar'])
    expect(wornGear(applyShopAction(worn, 'guitar', false))).toEqual(['bubblegun'])
    expect(wornGear({ ...save, equippedGear: ['guitar'] })).toEqual([]) // Never paid for
    // One back, so one thing on it, and the bubble gun is not on it
    const boards = applyShopAction(applyShopAction({ ...worn, coins: 5000 }, 'buy-longboard', false), 'buy-redboard', false), surfing = applyShopAction(boards, 'longboard', false)
    expect(wornGear(surfing)).toEqual(['bubblegun', 'longboard']); expect(wornGear(applyShopAction(surfing, 'redboard', false))).toEqual(['bubblegun', 'redboard']); expect(wornGear(applyShopAction(surfing, 'guitar', false))).toEqual(['bubblegun', 'guitar'])
  })
  test('a plucked string is in tune, and dies away', () => {
    const rate = 44100, hertz = 41.2 * 2 ** (noteOf(0) / 12), out = pluck(hertz, 1.2, rate, (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647 })())
    const matches = (lag: number) => { let sum = 0; for (let i = 8000; i < 24000; i++) sum += out[i] * out[i + lag]; return sum }
    let best = 0, most = -Infinity
    for (let lag = 700; lag < 1500; lag++) { const m = matches(lag); if (m > most) { most = m; best = lag } }
    expect(Math.abs(12 * Math.log2(rate / best / hertz))).toBeLessThan(0.25)
    const loud = (from: number) => out.slice(from, from + 4000).reduce((sum, v) => sum + Math.abs(v), 0)
    expect(loud(40000)).toBeLessThan(loud(4000)); expect(out.every(v => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true)
  })
})

describe('Jerry', () => {
  test('wears something at random, the same for everybody in a room', () => {
    const now = 1_800_000_000_000, looks = Array.from({ length: 60 }, (_, i) => jerrysLook('room', now + i * 600_000))
    expect(jerrysLook('room', now)).toEqual(jerrysLook('room', now + 1))
    expect(new Set(looks.map(l => l.color)).size).toBeGreaterThan(6); expect(new Set(looks.map(l => l.hat)).size).toBeGreaterThan(6); expect(new Set(looks.map(l => l.clothes)).size).toBeGreaterThan(3)
    for (const { hat, clothes } of looks) { expect(HAT_IDS).toContain(hat as 'cap'); expect(CLOTHES_IDS).toContain(clothes as 'cape') }
  })
})

describe('Abaddon', () => {
  test('is solid, in a corner of the crew deck and out in the hold', () => {
    expect(shipFloor(new Vector3(DECK_STATUE.x, 9, DECK_STATUE.z))).toBeGreaterThan(PEDESTAL.height)
    expect(cargoFloor(new Vector3(LOBBY_STATUE.x, 9, LOBBY_STATUE.z))).toBeGreaterThan(PEDESTAL.height)
    expect(isSafe(LOBBY_STATUE.x, LOBBY_STATUE.z)).toBe(false)
  })
  test('stands clear of every locker, and leaves room to walk past', () => {
    for (const l of LOCKERS) expect(Math.hypot(l.x - LOBBY_STATUE.x, l.z - LOBBY_STATUE.z)).toBeGreaterThan(1.7)
    const nav = monsterNav(), front = { x: LOBBY_STATUE.x - 1, z: LOBBY_STATUE.z + 2 }, spot = nav.snap(front)
    expect(Math.hypot(spot.x - front.x, spot.z - front.z)).toBeLessThan(1)
  })
})
