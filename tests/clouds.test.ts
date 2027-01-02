import { describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { overShaft, SHAFT, cargoFloor, ceilingAt } from '../src/lib/cargoLayout'
import { CEILING, CHESTS, CLOUD_SPAWNS, cloudFloor, COUNTER_AT, Course, FALLS, HATCH_AT, HOOPS, HOOP_TIME, ISLES, isle, pegAt, RACK_AT, RESET_AT } from '../src/lib/clouds'
import { GLIDE, Glider, holdOf } from '../src/lib/cloudWings'
import { Flock, CROW } from '../src/lib/skyFlock'
import { ALL_GEMS, backUnder, BOLTS, GEMS, gemAt, looseAt, newPose, poseAt, STORM, Storm, tiredAt } from '../src/lib/skyDragon'
import { readSkyNews } from '../src/lib/skyNews'

const on = (x: number, z: number, from = 60) => cloudFloor(new Vector3(x, from, z))
describe('the clouds', () => {
  test('everybody turns up on top of the first one, and everything on it is on it', () => {
    for (const s of CLOUD_SPAWNS) expect(on(s.x, s.z)).toBeGreaterThan(-1)
    for (const s of [RACK_AT, RESET_AT, COUNTER_AT, HATCH_AT]) expect(Math.abs(on(s.x, s.z, s.y + 0.4) - s.y)).toBeLessThan(0.35)
    // The top of a chest is something to stand on as well
    for (const s of CHESTS) expect(on(s.x, s.z, s.y + 0.9) - s.y).toBeCloseTo(0.62, 2)
    expect(pegAt(0, new Vector3()).distanceTo(pegAt(1, new Vector3()))).toBeCloseTo(1.24, 1)
  })
  test('between them there is nothing at all', () => { expect(on(70, 70)).toBeLessThan(FALLS); expect(CEILING).toBeGreaterThan(Math.max(...ISLES.map(i => i.top)) + 30) })
  test('no two of them are made the same', () => { const shapes = ISLES.map(i => JSON.stringify(i.pads.map(p => [p.x, p.z, p.hx, p.hz, p.yaw]))); expect(new Set(shapes).size).toBe(ISLES.length); for (const i of ISLES) expect(i.pads.some(p => p.yaw !== 0)).toBe(true) })
  test('the hoops can be jumped one to the next, with somewhere to land after each', () => {
    for (let i = 1; i < HOOPS.length; i++) { const a = HOOPS[i - 1].at, b = HOOPS[i].at; expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(16); expect(on(b.x, b.z, b.y)).toBeGreaterThan(b.y - 3) }
  })
  test('going through all of them in time opens it, and being slow does not', () => {
    const run = (wait: number) => { const c = new Course(), said: unknown[] = []; for (const h of HOOPS) { c.step(0.01, h.at.clone().addScaledVector(h.way, -1)); said.push(c.step(wait, h.at.clone().addScaledVector(h.way, 1))) } return said }
    expect(run(1)).toEqual(['start', ...HOOPS.slice(2).map(() => 'pass'), 'won']); expect(run(HOOP_TIME / 3)).not.toContain('won')
  })
  test('the shaft in the hold has no bottom, and a roof over it', () => { expect(overShaft(SHAFT.x, SHAFT.z)).toBe(true); expect(cargoFloor(new Vector3(SHAFT.x, 1, SHAFT.z))).toBeLessThan(SHAFT.gone); expect(cargoFloor(new Vector3(SHAFT.x + 3, 1, SHAFT.z))).toBe(0); expect(ceilingAt(SHAFT.x, SHAFT.z)).toBeGreaterThan(3) })
})

describe('wings', () => {
  const fly = (pitch: number, bank: number, seconds: number) => { const g = new Glider(), v = new Vector3(0, 0, -GLIDE.cruise), at = new Vector3(); g.start(v, 0); for (let t = 0; t < seconds; t += 1 / 72) { g.step(1 / 72, v, { pitch, bank, look: g.heading }); at.addScaledVector(v, 1 / 72) } return { g, v, at } }
  test('down is faster, and up is higher until it is not', () => { const dive = fly(-0.8, 0, 2.5), up = fly(0.6, 0, 1.2); expect(dive.g.speed).toBeGreaterThan(GLIDE.cruise * 1.4); expect(dive.at.y).toBeLessThan(-5); expect(up.at.y).toBeGreaterThan(1); expect(up.g.speed).toBeLessThan(GLIDE.cruise) })
  test('level, it comes down a good deal slower than it goes along', () => { const { at } = fly(0, 0, 6); expect(at.y).toBeLessThan(0); expect(Math.hypot(at.x, at.z) / -at.y).toBeGreaterThan(4) })
  test('one hand down goes round, that way', () => { expect(fly(0, 0.8, 2).at.x).toBeGreaterThan(2); expect(fly(0, -0.8, 2).at.x).toBeLessThan(-2) })
  test('nobody can hold it up for ever', () => { expect(fly(1, 0, 25).at.y).toBeLessThan(12) })
  test('hands are read off the backs of them', () => {
    const out = { pitch: 0, bank: 0, look: 0 }, down = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.6), flat = new Quaternion(), l = new Vector3(-0.5, 1, 0), r = new Vector3(0.5, 1, 0)
    expect(holdOf(l, down, r, down, 0, out).pitch).toBeLessThan(-0.3); expect(holdOf(l, down.clone().invert(), r, down.clone().invert(), 0, out).pitch).toBeGreaterThan(0.3); expect(holdOf(l, flat, r, flat, 0, out)).toEqual({ pitch: 0, bank: 0, look: 0 })
    expect(holdOf(l, flat, r.clone().setY(0.7), flat, 0, out).bank).toBeGreaterThan(0.2)
  })
})

describe('what comes up out of the storm', () => {
  test('every ten to twenty five minutes', () => { for (const v of [0, 0.5, 1]) { const s = new Storm(0, () => v); expect(s.next).toBeGreaterThanOrEqual(10 * 60_000); expect(s.next).toBeLessThanOrEqual(25 * 60_000) } expect(STORM.fight).toBe(50); expect(STORM.dna).toBe(400) })
  test('it throws, and then it is worn out, three times over', () => {
    const s = new Storm(0, () => 0.5), said: string[] = []; s.begin(0, 9); for (let t = 0; t < 70_000; t += 50) { s.place(t); const n = s.step(t); if (n) said.push(n) }
    expect(said).toEqual(['gathers', 'wakes', 'tires', 'warns', 'wakes', 'tires', 'warns', 'wakes', 'tires', 'warns', 'flees', 'over']); expect(s.on).toBe(false)
    for (const b of BOLTS) expect(tiredAt(b.t)).toBe(0)
  })
  test('all five of them out is the end of it, and no four of them are', () => { const s = new Storm(0); s.begin(0, 3); const out = GEMS.map((_, i) => s.pluck(i, 20_000)); expect(out).toEqual([false, false, false, false, true]); expect(s.got).toBe(ALL_GEMS); expect(s.on).toBe(false); expect(s.ended?.won).toBe(true); expect(s.pluck(1, 21_000)).toBe(false) })
  test('while it is worn out it can be stood on, near enough to the first cloud to get to, and every gem is at the feet of somebody up there', () => {
    const p = newPose(), at = new Vector3(), home = isle('home')
    for (const seed of [1, 7, 4242]) for (let t = STORM.gathers; t < STORM.gathers + STORM.fight; t += 0.5) { if (tiredAt(t) < 0.99) continue; poseAt(seed, t, p); expect(looseAt(t)).toBe(true); expect(Math.hypot(p.at.x - home.x, p.at.z - home.z)).toBeLessThan(21); for (let i = 0; i < GEMS.length; i++) { gemAt(p, i, at); const under = backUnder(p, at, at.y + 1); expect(Math.abs(under - at.y)).toBeLessThan(0.9) } }
  })
  test('somebody stood on it goes where it goes', () => {
    const s = new Storm(0); s.begin(0, 5); const t0 = (STORM.gathers + STORM.throws + 3) * 1000, feet = new Vector3(), by = new Vector3(); s.place(t0); gemAt(s.pose, 2, feet); feet.y = backUnder(s.pose, feet, feet.y + 1); s.riding = true
    for (let t = t0 + 14; t < t0 + 3000; t += 14) { s.place(t); expect(s.carry(feet, by)).toBe(true); feet.add(by) } const top = backUnder(s.pose, feet, feet.y + 0.6); expect(Number.isFinite(top)).toBe(true); expect(Math.abs(top - feet.y)).toBeLessThan(0.4)
  })
})

describe('the crows', () => {
  test('wake up when somebody comes near, go for them, and the last one down opens it', () => {
    const f = new Flock(CHESTS.find(c => c.lock === 'birds')!.id), who = [{ id: 'me', at: new Vector3(f.spot.x, f.spot.y + 1, f.spot.z) }]; let pecked = 0
    for (let t = 0; t < 30; t += 1 / 60) f.step(1 / 60, who, true, () => { pecked++ }); expect(f.awake).toBe(true); expect(pecked).toBeGreaterThan(0)
    const end = f.crows.map((_, i) => f.hit(i, CROW.hits, new Vector3(1, 0, 0))); expect(end.at(-1)).toBe(true); expect(end.slice(0, -1).some(Boolean)).toBe(false); expect(f.open).toBe(true)
  })
})

describe('what other people say about it', () => {
  test('good news gets through', () => { expect(readSkyNews({ what: 'storm', age: 3, seed: 8, got: 5 })).toBeTruthy(); expect(readSkyNews({ what: 'gem', which: 4 })).toBeTruthy(); const f = new Flock(CHESTS.find(c => c.lock === 'birds')!.id); f.wake(); expect(readSkyNews({ what: 'crows', chest: f.id, crows: f.told() })).toBeTruthy() })
  test('nonsense does not', () => { for (const bad of [{ what: 'gem', which: 5 }, { what: 'gem', which: 0.5 }, { what: 'storm', age: NaN, seed: 1, got: 0 }, { what: 'storm', age: 1, seed: 1, got: 32 }, { what: 'crows', chest: 'x', crows: [] }, { what: 'swat', chest: 'anvil', which: 0, hard: 1, way: [1, 2] }, {}]) expect(readSkyNews(bad)).toBeNull() })
})
