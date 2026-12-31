import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { Climb, CLIMB, feelRound, wallInFront, type Hand } from '../src/lib/climb'
import { type Ground } from '../src/lib/ground'
import { mallContact, spawnsOf, VENUE_IDS } from '../src/lib/mall'

/** A wall across everything at z = -2, five metres high */
const wall: Ground = { contact: at => at.y < 0 ? new Vector3(0, 1, 0) : at.z < -2 && at.y < 5 ? new Vector3(0, 0, 1) : null, floor: () => 0 }
const hand = (x: number, y: number, z: number, shut: boolean, free = true): Hand => { const at = new Vector3(x, y, z); return { at, shut, free, touching: wall.contact(at), over: y } }

describe('climbing', () => {
  test('one hand on a wall is enough to go up it, a pull at a time, and over the top', () => {
    const c = new Climb(), body = new Vector3(), out = new Vector3(), dt = 1 / 72; let flung: Vector3 | null = null
    for (let pull = 0; pull < 8; pull++) { const mine = pull % 2; for (let i = 0; i <= 24; i++) { const low = 1.9 - i / 24 * 0.9, hands = [0, 1].map(h => h === mine ? hand(h ? 0.2 : -0.2, body.y + low, -2.05, i < 24) : hand(h ? 0.2 : -0.2, body.y + 1.4, -1.6, false)); const did = c.step(hands, dt, 1, out); body.add(out); if (did.flung && did.flung.y > (flung?.y ?? -1)) flung = did.flung } }
    expect(body.y).toBeGreaterThan(3.8); expect(body.y).toBeLessThan(5); expect(flung!.y).toBeGreaterThan(1.5); expect(flung!.length()).toBeLessThanOrEqual(CLIMB.fling + 1e-6); expect(c.hanging).toBe(false)
  })
  test('a hand with something in it holds on to nothing, and one that was shut before it got there sticks when it does', () => {
    const c = new Climb(), out = new Vector3(); c.step([hand(0, 1.4, -2.05, true, false), hand(0.4, 1.4, -1, false)], 0.02, 1, out); expect(c.hanging).toBe(false)
    for (let i = 0; i < 40; i++) c.step([hand(0, 1.4, -1, true), hand(0.4, 1.4, -1, false)], 0.02, 1, out); c.step([hand(0, 1.4, -2.05, true), hand(0.4, 1.4, -1, false)], 0.02, 1, out); expect(c.has(0)).toBe(true); expect(c.at(0)!.z).toBeCloseTo(-2.05, 5)
    // And stays exactly there, however long that is, until it is opened
    for (let i = 0; i < 400; i++) c.step([hand(0.2, 1.2, -1.8, true), hand(0.4, 1.4, -1, false)], 0.02, 1, out); expect(c.at(0)!.toArray()).toEqual([0, 1.4, -2.05]); c.step([hand(0.2, 1.2, -1.8, false), hand(0.4, 1.4, -1, false)], 0.02, 1, out); expect(c.hanging).toBe(false)
  })
  test('nobody gets stuck to the floor they are standing on, and an arm only goes so far', () => {
    const c = new Climb(), out = new Vector3(); c.step([hand(0, -0.02, 0, true), hand(0.4, 1, 0, false)], 0.02, 1, out); expect(c.hanging).toBe(false)
    c.step([hand(0, 1, 0, false), hand(0.4, 1, 0, false)], 0.02, 1, out); c.step([hand(0, 1, -2.05, true), hand(0.4, 1, 0, false)], 0.02, 1, out); expect(c.has(0)).toBe(true); c.step([hand(0, 1, 0, true), hand(0.4, 1, 0, false)], 0.02, 1, out); expect(c.hanging).toBe(false)
  })
  test('on a flat screen it is whatever is in front of them', () => { expect(wallInFront(wall.contact, new Vector3(0, 0, -1.7), 0, 1.6, 0.3)).toBe(2); expect(wallInFront(wall.contact, new Vector3(0, 0, -1.7), Math.PI, 1.6, 0.3)).toBe(-1); expect(wallInFront(wall.contact, new Vector3(0, 4.7, -1.7), 0, 1.6, 0.3)).toBe(0) })
})
describe('climbing anything', () => {
  for (const map of VENUE_IDS) test(`there is something to get hold of near everywhere anybody starts in ${map}`, () => {
    const at = new Vector3(), near = spawnsOf(map).filter(s => { const y = ('y' in s ? s.y as number : 0) ?? 0; for (let a = 0; a < 6.28; a += 0.4) for (let d = 0.4; d < 9; d += 0.3) for (const up of [0.6, 1.3]) { const n = mallContact(at.set(s.x + Math.sin(a) * d, y + up, s.z + Math.cos(a) * d)); if (n && Math.abs(n.y) < 0.5) return true } return false })
    expect(near.length / spawnsOf(map).length).toBeGreaterThan(0.8)
  })
  test('a closing hand finds a wall it is only just short of, from any side, and nothing where there is nothing', () => { expect(feelRound(wall.contact, new Vector3(0, 1, -1.92), 0.12)?.z).toBe(1); expect(feelRound(wall.contact, new Vector3(0, 1, -1.6), 0.12)).toBeNull() })
})
