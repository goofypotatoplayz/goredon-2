import { afterEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { GARAGE, GARAGE_DOOR, isSafe, cargoContact } from '@/lib/cargoLayout'
import { CART, fromCart, LULL, MOST_CARTS, offCart, PARKED, readRide, roll, SEATS, stepOut, type Rolling } from '@/lib/cartMath'
import { carts } from '@/lib/carts'
import { groundOf, type Ground } from '@/lib/ground'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { readPlay } from '@/lib/playNews'
import { CART_PAD } from '@/lib/sandbox'

const open: Ground = { contact: () => null, floor: () => 0 }, wall: Ground = { contact: at => at.z < -5 ? new Vector3(0, 0, 1) : null, floor: () => 0 }
const cart = (x = 0, z = 0, yaw = 0): Rolling => ({ at: new Vector3(x, 0, z), yaw, speed: 0, steer: 0 })
const drive = (c: Rolling, seconds: number, how: Partial<{ go: number; steer: number; stop: boolean }>, ground = open) => { for (let i = 0; i < seconds * 60; i++) roll(c, { go: 0, steer: 0, stop: false, ...how }, 1 / 60, ground) }
const them = (id: string, more: Partial<NetworkPlayer> = {}) => { const hand = { position: [0, 1, 0], rotation: [0, 0, 0, 1], visible: true }, p = { id, username: id, map: 'cargo', head: { position: [0, 1.6, 0], rotation: [0, 0, 0, 1] }, leftHand: { ...hand }, rightHand: { ...hand }, lastSeen: 0, ...more } as unknown as NetworkPlayer; vrMultiplayer.players.set(id, p); return p }
afterEach(() => { vrMultiplayer.players.clear(); carts.arrive('') })

describe('how one goes', () => {
  test('forwards is the way it is facing, and there is a limit', () => { const c = cart(); drive(c, 4, { go: 1 }); expect(c.at.z).toBeLessThan(-15); expect(Math.abs(c.at.x)).toBeLessThan(1e-6); expect(c.speed).toBeCloseTo(CART.fast, 3) })
  test('slower backwards, and it stops when it is told to', () => { const c = cart(); drive(c, 3, { go: -1 }); expect(c.speed).toBeCloseTo(-CART.back, 3); drive(c, 0.6, { stop: true }); expect(c.speed).toBe(0) })
  test('right is right', () => { const c = cart(); drive(c, 1.2, { go: 1, steer: 1 }); expect(c.at.x).toBeGreaterThan(0.5); const l = cart(); drive(l, 1.2, { go: 1, steer: -1 }); expect(l.at.x).toBeCloseTo(-c.at.x, 6) })
  test('it does not turn on the spot, and nonsense does nothing', () => { const c = cart(); drive(c, 1, { steer: 1 }); expect(c.yaw).toBeCloseTo(0, 9); drive(c, 1, { go: NaN, steer: Infinity }); expect(c.at.length()).toBe(0) })
  test('a wall is a wall', () => { const c = cart(); let hit = 0; for (let i = 0; i < 240; i++) hit = Math.max(hit, roll(c, { go: 1, steer: 0, stop: false }, 1 / 60, wall)); expect(hit).toBeGreaterThan(3); expect(c.at.z - CART.long / 2).toBeGreaterThan(-5.3); expect(c.at.z).toBeLessThan(-3) })
})

describe('the garage', () => {
  const ship = groundOf('cargo')
  test('is in the safe zone, and so is the button', () => { expect(isSafe(GARAGE.pad.x, GARAGE.pad.z)).toBe(true); expect(isSafe(GARAGE.button.x, GARAGE.button.z)).toBe(true); expect(isSafe(GARAGE_DOOR.x, GARAGE_DOOR.z - 0.5)).toBe(false) })
  test('there is room for a cart on the pad, and round it', () => { for (let a = 0; a < 12; a++) for (const y of [0.4, 1.2]) expect(cargoContact(new Vector3(GARAGE.pad.x + Math.sin(a) * 1.7, y, GARAGE.pad.z + Math.cos(a) * 1.7))).toBeNull() })
  test('straight ahead is out of it, and the hallways are wide enough to turn into', () => {
    const c = cart(GARAGE.pad.x, GARAGE.pad.z, GARAGE.yaw); drive(c, 1.3, { go: 1 }, ship); expect(c.at.z).toBeLessThan(GARAGE_DOOR.z + 1.4)
    // Every way it could be driven from there, nearest first, until one of them is well off round the corner
    const seen = new Set<string>(); let front = [{ x: GARAGE.pad.x, z: GARAGE.pad.z, yaw: 0 }], most = 0
    for (let i = 0; i < front.length && i < 6000 && most < 6; i++) for (const go of [1, -1]) for (const steer of [-1, 0, 1]) {
      const from = front[i], c: Rolling = { at: new Vector3(from.x, 0, from.z), yaw: from.yaw, speed: go * 3, steer }; for (let k = 0; k < 8; k++) roll(c, { go: go * 0.6, steer, stop: false }, 1 / 30, ship)
      const id = [c.at.x / 0.5, c.at.z / 0.5, c.yaw / 0.4].map(Math.round).join(); if (seen.has(id)) continue
      seen.add(id); front.push({ x: c.at.x, z: c.at.z, yaw: c.yaw }); if (!isSafe(c.at.x, c.at.z)) most = Math.max(most, Math.abs(c.at.x - GARAGE.pad.x))
    }
    expect(most).toBeGreaterThan(5)
  }, 20_000)
  test('the sandbox has room for one as well', () => { const g = groundOf('sandbox'); for (let a = 0; a < 12; a++) expect(g.contact(new Vector3(CART_PAD.pad.x + Math.sin(a) * 1.9, 0.6, CART_PAD.pad.z + Math.cos(a) * 1.9))).toBeNull(); const c = cart(CART_PAD.pad.x, CART_PAD.pad.z); drive(c, 2, { go: 1 }, g); expect(c.at.z).toBeLessThan(CART_PAD.pad.z - 6) })
})

describe('getting in and out', () => {
  test('four seats, all of them inside it, the driver front left', () => { expect(SEATS).toHaveLength(4); const c = cart(3, 4, 1); for (const s of SEATS) { const at = fromCart(c, s, new Vector3()); expect(offCart(c, at.x, at.z)).toBeLessThan(0) } expect(SEATS[0][0]).toBeLessThan(0); expect(SEATS[0][2]).toBeLessThan(SEATS[2][2]) })
  test('they are put down beside it, on the floor', () => { const c = cart(2, 3, 0.7), at = stepOut(c, 1, open, new Vector3()); expect(offCart(c, at.x, at.z)).toBeGreaterThan(0.2); expect(at.y).toBe(0) })
  test('the nearest free seat is the one they get, and a moving one takes nobody', () => {
    carts.arrive('cargo'); const c = carts.put('a', new Vector3(), 0, 0, false), now = 10_000
    carts.welcome = 'yes'; carts.step(0.016, now, open, new Vector3(-1, 1.6, -0.1)); expect(carts.near).toEqual({ id: 'a', seat: 0 })
    them('zed', { cart: { id: 'a', seat: 0 } }); carts.step(0.016, now, open, new Vector3(-1, 1.6, -0.1)); expect(carts.near?.seat).not.toBe(0)
    c.speed = 5; c.heard = now; carts.step(0.016, now, open, new Vector3(-1, 1.6, -0.1)); expect(carts.near).toBeNull()
  })
  test('a monster gets no seat', () => { carts.arrive('sandbox'); carts.put('a', new Vector3(), 0, 0, false); carts.welcome = 'monster'; carts.step(0.016, 9999, open, new Vector3(-1, 2.5, 0)); expect(carts.near).toEqual({ id: 'a', seat: null }) })
  test('two in one seat: the first name keeps it and the other moves over', () => { carts.arrive('cargo'); carts.put('a', new Vector3(), 0, 0, false); carts.sit('a', 0); them('!first', { cart: { id: 'a', seat: 0 } }); carts.step(0.016, 9999, open, new Vector3()); expect(carts.mine?.seat).toBeGreaterThan(0) })
  test('everybody else in it goes with it, hands and all', () => { carts.arrive('cargo'); carts.put('a', new Vector3(1, 0, 2), 0, 0, false); const p = them('p', { cart: { id: 'a', seat: 3 } }); carts.step(0.016, 9999, open, new Vector3(9, 9, 9)); expect(p.head.position[0]).toBeCloseTo(1 + SEATS[3][0], 5); expect(p.head.position[2]).toBeCloseTo(2 + SEATS[3][2], 5); const before = p.leftHand.position[2] - p.head.position[2]; carts.all.get('a')!.at.z -= 1; carts.all.get('a')!.to.z -= 1; carts.step(0.016, 9999, open, new Vector3(9, 9, 9)); expect(p.leftHand.position[2] - p.head.position[2]).toBeCloseTo(before, 5) })
})

describe('what a monster can do about it', () => {
  test('nothing, until it stops', () => {
    carts.arrive('cargo'); const c = carts.put('a', new Vector3(), 0, 0, false), p = them('p', { cart: { id: 'a', seat: 1 } }); expect(carts.safe(p, 5000)).toBe(false)
    c.speed = PARKED + 0.5; c.heard = 5000; carts.step(0.016, 5000, open, new Vector3(9, 9, 9)); expect(carts.safe(p, 5000)).toBe(true); expect(carts.safe(them('walker'), 5000)).toBe(false)
    // A bump is only a bump. Any longer than that is stopping.
    c.speed = 0; expect(carts.safe(p, 5000 + LULL - 50)).toBe(true); expect(carts.safe(p, 5000 + LULL + 50)).toBe(false); carts.sit('a', 0); expect(carts.outrun(undefined, 9000)).toBe(false); c.speed = 4; expect(carts.outrun(undefined, 9000)).toBe(true)
  })
  test('pick the whole thing up, in the sandbox, and throw it, with everybody in it', () => {
    carts.arrive('sandbox'); const c = carts.put('a', new Vector3(), 0, 0, false), said: string[] = [], real = vrMultiplayer.play; vrMultiplayer.play = p => { said.push(p.kind) }; carts.handOf = (_, __, at, eyes) => { at.set(0, 2.4, 1); eyes.set(0, 2.8, 2.4); return true }; let crashed = 0; carts.onCrash = hard => { crashed = Math.max(crashed, hard) }
    const far = new Vector3(30, 1.6, 30), rider = them('p', { map: 'sandbox', cart: { id: 'a', seat: 1 } }); expect(carts.lift('a', 1, 0, 1000)).toBe(true); expect(carts.lift('a', 0, 0, 1000)).toBe(false); expect(carts.lifting(1)?.id).toBe('a')
    c.speed = 5; expect(carts.outrun('a', 1000)).toBe(false); for (let i = 0; i < 90; i++) carts.step(1 / 60, 1000 + i * 16, open, far); expect(c.at.y).toBeGreaterThan(1); expect(rider.head.position[1]).toBeCloseTo(c.at.y + SEATS[1][1], 1)
    expect(carts.toss(1, new Vector3(0, 4, -9), 3000)).toBe(true); expect(carts.lifting(1)).toBeNull(); let high = 0; for (let i = 0; i < 400; i++) { carts.step(1 / 60, 3000 + i * 16, open, far); high = Math.max(high, c.at.y) }
    expect(high).toBeGreaterThan(1.5); expect(c.at.y).toBe(0); expect(c.at.z).toBeLessThan(-6); expect(c.tip).toEqual({ x: 0, z: 0 }); expect(c.boss).toBeNull(); expect(c.flying).toBe(false); expect(said).toEqual(['cart-lift', 'cart-toss', 'cart']); expect(crashed).toBe(0); vrMultiplayer.play = real; carts.onCrash = () => {}; carts.handOf = () => false
  })
  test('a thrown one hurts whoever is in it and whoever is under it', () => {
    carts.arrive('sandbox'); const c = carts.put('a', new Vector3(0, 3, 0), 0, 0, false), felt: boolean[] = []; carts.onCrash = (_, __, under) => { felt.push(under) }; them('m', { map: 'sandbox', hunt: { as: 'peanut' } as never }); carts.sit('a', 2)
    carts.handOf = () => true; carts.hear('m', { kind: 'cart-lift', id: 'a', hand: 1, turn: 0 }, 0); expect(c.boss).toBe('m'); carts.hear('m', { kind: 'cart-toss', id: 'a', at: [0, 3, 0], yaw: 0, going: [0, 0, -8], spin: [0, 0] }, 0); for (let i = 0; i < 120; i++) carts.step(1 / 60, i * 16, open, new Vector3(0, 9, 0)); expect(felt).toContain(false)
    felt.length = 0; carts.mine = null; carts.hear('m', { kind: 'cart', id: 'a', at: [0, 0, 0], yaw: 0, speed: 0, steer: 0 }, 9000); expect(c.boss).toBeNull(); carts.hear('m', { kind: 'cart-lift', id: 'a', hand: 1, turn: 0 }, 9000); carts.hear('m', { kind: 'cart-toss', id: 'a', at: [0, 0.4, 0], yaw: 0, going: [0, 2, -9], spin: [0, 0] }, 9000); for (let i = 0; i < 60; i++) carts.step(1 / 60, 9000 + i * 16, open, new Vector3(0, 1.6, -3)); expect(felt).toContain(true); carts.onCrash = () => {}; carts.handOf = () => false
  })
  test('nobody who is not a monster picks one up, and not on the cargo ship at all', () => { for (const [map, hunt] of [['sandbox', undefined], ['cargo', { as: 'peanut' }]] as const) { carts.arrive(map); const c = carts.put('a', new Vector3(), 0, 0, false); them('m', { map, hunt: hunt as never }); carts.hear('m', { kind: 'cart-lift', id: 'a', hand: 0, turn: 0 }, 0); expect(c.held).toBeNull() } expect(readPlay({ kind: 'cart-toss', id: 'a', at: [0, 0, 0], yaw: 0, going: [0, 0, 900], spin: [0, 0] })).toBeNull(); expect(readPlay({ kind: 'cart-lift', id: 'a', hand: 2, turn: 0 })).toBeNull() })
  test('a kill goes round everybody in the same cart, and nobody in the next one', () => {
    carts.arrive('cargo'); carts.put('a', new Vector3(), 0, 0, false); carts.put('b', new Vector3(9, 0, 0), 0, 0, false); let died = ''
    carts.onWreck = who => { died = who }; carts.sit('a', 2); carts.hear('p', { kind: 'wreck', id: 'b' }, 0); expect(died).toBe(''); expect(carts.mine).not.toBeNull()
    carts.hear('p', { kind: 'wreck', id: 'a' }, 0); expect(died).toBe('p'); expect(carts.mine).toBeNull(); carts.onWreck = () => {}
  })
  test('being pulled out of it first makes no difference to the others', () => {
    carts.arrive('cargo'); carts.put('a', new Vector3(), 0, 0, false); carts.sit('a', 0); const said: unknown[] = [], real = vrMultiplayer.play; vrMultiplayer.play = p => { said.push(p) }
    carts.snatched(); expect(carts.mine).toBeNull(); carts.wreck(); carts.wreck(); vrMultiplayer.play = real; expect(said.filter(p => (p as { kind: string }).kind === 'wreck')).toEqual([{ kind: 'wreck', id: 'a' }])
  })
})

describe('what is said about them', () => {
  test('sense gets through and nonsense does not', () => {
    const good = { kind: 'cart', id: 'cart-a-1', at: [1, 0, 2], yaw: 3, speed: 4, steer: -1 }; expect(readPlay(good)).toEqual(good as never)
    for (const bad of [{ ...good, speed: 90 }, { ...good, id: '<b>' }, { ...good, at: [1, NaN, 2] }, { ...good, yaw: 'x' }, { kind: 'wreck' }, { kind: 'cart-gone', id: 4 }]) expect(readPlay(bad)).toBeNull()
    expect(readRide({ id: 'a', seat: 3 })).toEqual({ id: 'a', seat: 3 }); for (const bad of [{ id: 'a', seat: 4 }, { id: 'a' }, null, 'a', { id: 'a b', seat: 0 }]) expect(readRide(bad)).toBeUndefined()
  })
  test('only whoever is driving gets to say where it is', () => { carts.arrive('cargo'); const c = carts.put('a', new Vector3(), 0, 0, false); them('p', { cart: { id: 'a', seat: 0 } }); const say = (who: string) => carts.hear(who, { kind: 'cart', id: 'a', at: [3, 0, 0], yaw: 0, speed: 1, steer: 0 }, 5); say('q'); expect(c.to.x).toBe(0); say('p'); expect(c.to.x).toBe(3) })
  test('three to a map. The oldest empty one makes way, and nobody is turned out of theirs', () => {
    carts.arrive('cargo'); for (let i = 0; i < MOST_CARTS; i++) expect(carts.make(new Vector3(i * 6, 0, 0), 0, i)).toBe('made')
    expect(carts.make(new Vector3(0, 0, 0), 0, 9)).toBe('blocked'); const first = [...carts.all.keys()][0]; expect(carts.make(new Vector3(30, 0, 0), 0, 9)).toBe('made'); expect(carts.all.has(first)).toBe(false)
    ;[...carts.all.keys()].forEach((id, i) => them(`p${i}`, { cart: { id, seat: 1 } })); expect(carts.make(new Vector3(50, 0, 0), 0, 10)).toBe('full')
  })
})
