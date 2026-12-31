import { beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, statSync } from 'node:fs'
import { Vector3 } from 'three'
import { NO_MATCH, Referee } from '../src/lib/btm'
import { mallContact, spawnsOf, startingPlaces } from '../src/lib/mall'
import { placeAt } from '../src/lib/mallLook'
import { readPlay } from '../src/lib/playNews'
import { ALARM, alarmed, bounceOff, CAR, carAt, CARS, collideStripmall, ESCAPES, flashing, GATE, gateDown, gateReady, GATES, gateSolids, inStreet, NEONS, PASTED, POSTERS, pullGate, resetStreet, ROOF_UNITS, setGates, SHOPS, startle, STREET, STREET_BREAK, STRIPMALL_DEEP, STRIPMALL_SPAWNS, stripmallContact, stripmallFloor } from '../src/lib/stripmall'

const { x: X, z: Z } = STREET, still = new Vector3(), before = new Vector3()
const step = (at: Vector3, dx: number, dz: number, tall: number, wide: number) => { before.copy(at); at.x += dx; at.z += dz; at.y = collideStripmall(at, before, still.set(0, 0, 0), tall, wide); return at }
/** Everywhere somebody this size can walk to from a place */
function reach(from: { x: number; y: number; z: number }, tall: number, wide: number) {
  const G = 0.35, seen = new Map<number, Vector3>(), key = (p: Vector3) => Math.round((p.x - X) / G) * 4e6 + Math.round(p.y / 0.7) * 2000 + Math.round((p.z - Z) / G), start = new Vector3(from.x, from.y, from.z), queue = [start], q = new Vector3(); seen.set(key(start), start)
  while (queue.length) { const p = queue.pop()!; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { q.copy(p); for (let i = 0; i < 3; i++) step(q, dx * G / 3, dz * G / 3, tall, wide); const k = key(q); if (!seen.has(k)) { const c = q.clone(); seen.set(k, c); queue.push(c) } } }
  return [...seen.values()]
}
const near = (all: Vector3[], x: number, y: number, z: number, d = 0.6) => all.some(p => Math.hypot(p.x - x, p.z - z) < d && Math.abs(p.y - y) < 0.4)
beforeEach(resetStreet)

describe('the strip mall', () => {
  test('is a place of its own, with five shops, four of them open', () => { for (const s of STRIPMALL_SPAWNS) { expect(inStreet(s.z)).toBe(true); expect(placeAt(s.z)).toBe('stripmall') } expect(SHOPS.length).toBe(5); expect(NEONS.filter(n => n.text === 'OPEN').length).toBe(4) })
  test('has somewhere to stand for everybody, with nothing in the way of their heads', () => {
    const bad: unknown[] = []; for (const [i, s] of STRIPMALL_SPAWNS.entries()) { const floor = +(stripmallFloor(new Vector3(s.x, s.y + 0.3, s.z)) - s.y).toFixed(2); if (floor) bad.push({ i, floor }); for (const up of [0.4, 1, 1.7]) for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (stripmallContact(new Vector3(s.x + a, s.y + up, s.z + b))) bad.push({ i, up, a, b }) }
    expect(bad).toEqual([]); expect(STRIPMALL_SPAWNS.length).toBeGreaterThanOrEqual(20 + STRIPMALL_DEEP - 1)
  })
  test('every shop, both roofs and all the way up both fire escapes can be walked to, by a player and by something two metres tall', () => {
    for (const [tall, wide] of [[1, 0.3], [2, 0.5]] as const) { const all = reach(STRIPMALL_SPAWNS[0], tall, wide); expect({ tall, missed: STRIPMALL_SPAWNS.filter(s => !near(all, s.x, s.y, s.z)).map(s => [s.x - X, s.y, s.z - Z]) }).toEqual({ tall, missed: [] }); for (const x of ESCAPES) expect(near(all, X + x + 1, STREET.flats * 2 / 3, Z + 24, 1)).toBe(true); for (const p of all) expect(Math.abs(p.x - X) <= STREET.east && Math.abs(p.z - Z) <= STREET.south).toBe(true) }
  })
  test('there is something to climb on the roof', () => { for (const [x, y, z] of ROOF_UNITS) { expect(stripmallContact(new Vector3(X + x + 0.9, y - 0.5, Z + z))).not.toBeNull(); expect(stripmallContact(new Vector3(X + x, y - 0.05, Z + z))?.y).toBe(1) } })
  test('he is behind the dumpster, on something, and somebody can get to him', () => { const [x, y, z] = STREET_BREAK.at; expect(y).toBeGreaterThan(STREET.kerb + 0.3); expect(near(reach(STRIPMALL_SPAWNS[1], 1, 0.3), x + 0.9, STREET.kerb, z + 0.4, 0.8)).toBe(true); let hidden = false; for (let t = 0; t < 1; t += 0.02) if (stripmallContact(new Vector3(x, 1, z + t * 4.4))) hidden = true; expect(hidden).toBe(true) })
})
describe('the cars', () => {
  test('are where they look like they are', () => { for (const [i, c] of CARS.entries()) { expect(carAt(X + c.x, 0.7, Z + c.z)).toBe(i); expect(stripmallContact(new Vector3(X + c.x, 0.7, Z + c.z))).not.toBeNull(); expect(stripmallFloor(new Vector3(X + c.x, 2.4, Z + c.z))).toBeCloseTo(c.van ? CAR.van : CAR.roof, 5); expect(carAt(X + c.x, 4, Z + c.z)).toBe(-1) } expect(carAt(X, 0.5, Z + 12)).toBe(-1) })
  test('go off for six seconds, once at a time, with their lights going on and off', () => {
    expect(startle(2, 1000)).toBe(true); expect(startle(2, 3000)).toBe(false); expect(alarmed(2, 1000 + ALARM.lasts * 1000 - 1)).toBe(true); expect(alarmed(2, 1000 + ALARM.lasts * 1000)).toBe(false); expect(alarmed(1, 2000)).toBe(false); expect(ALARM.lasts).toBe(6); expect(startle(99, 0)).toBe(false)
    let turns = 0, was = false; for (let t = 1000; t < 7000; t += 10) { const on = flashing(2, t); if (on !== was) turns++; was = on } expect(turns).toBeGreaterThan(12)
  })
  test('throw back anybody who comes down on them, the harder the higher, and never higher than they came from by much', () => { expect(bounceOff(1)).toBe(0); expect(bounceOff(6)).toBeGreaterThan(bounceOff(3)); expect(bounceOff(30)).toBeLessThanOrEqual(9.5) })
})
describe('the gates', () => {
  const cross = (which: number, from: number) => { const g = GATES[which], at = new Vector3(X + g.x - 0.4, STREET.kerb, Z + g.z + from * 0.9); for (let i = 0; i < 30; i++) step(at, 0, -from * 0.06, 1, 0.3); return Math.sign(at.z - Z - g.z) !== from }
  test('are on two of the shops and three places round the corner, and stop anybody for four seconds from either side', () => {
    expect(GATES.length).toBe(5); expect(GATE.holds).toBe(4); expect(gateSolids.length).toBe(5)
    for (const which of GATES.keys()) for (const from of [-1, 1] as const) { resetStreet(); expect(cross(which, from)).toBe(true); expect(pullGate(which, 50_000)).toBe(true); for (const t of [0.4, 2, 3.95]) { setGates(50_000 + t * 1000); expect({ which, t, by: cross(which, from) }).toEqual({ which, t, by: false }) } setGates(50_000 + (GATE.holds + GATE.lift) * 1000 + 1); expect(cross(which, from)).toBe(true) }
  })
  test('need a rest, and nobody is ever shut in: there is a back door', () => { expect(pullGate(0, 0)).toBe(true); expect(pullGate(0, 6000)).toBe(false); expect(gateReady(1, 6000)).toBe(true); expect(gateDown(0, 6000)).toBe(0); pullGate(1, 0); setGates(1000); const all = reach(STRIPMALL_SPAWNS[1], 1, 0.3); expect(STRIPMALL_SPAWNS.filter(s => !near(all, s.x, s.y, s.z))).toEqual([]) })
})
describe('what is on the walls', () => {
  test('every poster is up somewhere, flat against something, with nothing over the front of it, and is not worth zooming in on', () => {
    for (const id of POSTERS) { const file = `public/textures/stripmall/poster-${id}.webp`; expect(existsSync(file)).toBe(true); expect(statSync(file).size).toBeLessThan(9000); expect(PASTED.filter(p => p.id === id).length).toBeGreaterThan(1) }
    for (const p of PASTED) { const [x, y, z] = p.at, s = Math.sin(p.yaw), c = Math.cos(p.yaw); expect({ id: p.id, at: p.at, wall: !!stripmallContact(new Vector3(X + x - s * 0.1, y, Z + z - c * 0.1)), clear: !stripmallContact(new Vector3(X + x + s * 0.3, y, Z + z + c * 0.3)) }).toEqual({ id: p.id, at: p.at, wall: true, clear: true }) }
  })
})
describe('getting there', () => {
  test('can be voted for from the start, and the Monster starts a long way from everybody else', () => {
    const r = new Referee(NO_MATCH), here = new Map([['a', false], ['b', false], ['c', false]]); expect(r.vote('a', 'stripmall')).toBe(true); for (let t = 0; t < 12 && r.match.phase === 'waiting'; t++) r.update(1, here); expect(r.match.venue).toBe('stripmall')
    for (let i = 0; i < 40; i++) { const at = startingPlaces(6, 2, 'stripmall'), him = spawnsOf('stripmall')[at[2]]; expect(new Set(at).size).toBe(6); for (const [who, n] of at.entries()) { expect(n < STRIPMALL_DEEP).toBe(who === 2); if (who !== 2) expect(Math.hypot(spawnsOf('stripmall')[n].x - him.x, spawnsOf('stripmall')[n].z - him.z)).toBeGreaterThan(5) } }
  })
  test('only a real car or a real gate can be set off by somebody else', () => { expect(readPlay({ kind: 'alarm', which: CARS.length - 1 })).toEqual({ kind: 'alarm', which: CARS.length - 1 }); expect(readPlay({ kind: 'gate', which: GATES.length - 1 })).toEqual({ kind: 'gate', which: GATES.length - 1 }); for (const which of [-1, 99, 1.5, '1', null]) { expect(readPlay({ kind: 'alarm', which })).toBeNull(); expect(readPlay({ kind: 'gate', which })).toBeNull() } })
  test('is what the rest of the game bumps into there', () => { expect(mallContact(new Vector3(X - 20, 1.5, Z - 14))).not.toBeNull(); expect(mallContact(new Vector3(X, 0.05, Z + 12))?.y).toBe(1) })
})
