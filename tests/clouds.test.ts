import { describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { overShaft, SHAFT, cargoFloor, ceilingAt } from '../src/lib/cargoLayout'
import { CEILING, CHEST_ISLES, CHESTS, CLOUD_SPAWNS, cloudContact, cloudFloor, collideClouds, COUNTER_AT, Course, FALLS, HATCH_AT, HOOPS, HOOP_TIME, ISLES, isle, otherIsle, pegAt, placeChest, RACK_AT, RESET_AT } from '../src/lib/clouds'
import { GLIDE, Glider, holdOf } from '../src/lib/cloudWings'
import { puffSeed, puffsOf } from '../src/lib/cloudPuffs'
import { dust, dusted } from '../src/lib/cloudDust'
import { Guard, GUARD } from '../src/lib/skyGuards'
import { fallAt, jawsAt, MEAL, mealAt, mealPose, newMealPose, swallowed } from '../src/lib/skyMeal'
import { ALL_CRATES, CRATES, footAt, forceAt, fromHouse, HOUSE, HOUSES, TWIST, Twister } from '../src/lib/skyTwister'
import { cloudGoing } from '../src/lib/cloudPlay'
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
  test('with the jets lit it goes up and stays up', () => { const g = new Glider(), v = new Vector3(0, 0, -GLIDE.cruise), at = new Vector3(); g.start(v, 0); for (let t = 0; t < 6; t += 1 / 72) { g.step(1 / 72, v, { pitch: 0.7, bank: 0, look: 0 }, 0, true); at.addScaledVector(v, 1 / 72) } expect(at.y).toBeGreaterThan(25); expect(g.speed).toBeGreaterThan(GLIDE.cruise) })
  test('hands are read off the backs of them', () => {
    const out = { pitch: 0, bank: 0, look: 0 }, down = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.6), flat = new Quaternion(), l = new Vector3(-0.5, 1, 0), r = new Vector3(0.5, 1, 0)
    expect(holdOf(l, down, r, down, 0, out).pitch).toBeLessThan(-0.3); expect(holdOf(l, down.clone().invert(), r, down.clone().invert(), 0, out).pitch).toBeGreaterThan(0.3); expect(holdOf(l, flat, r, flat, 0, out)).toEqual({ pitch: 0, bank: 0, look: 0 })
    expect(holdOf(l, flat, r.clone().setY(0.7), flat, 0, out).bank).toBeGreaterThan(0.2)
  })
})

describe('what comes up out of the storm', () => {
  test('every three to seven minutes', () => { for (const v of [0, 0.5, 1]) { const s = new Storm(0, () => v); expect(s.next).toBeGreaterThanOrEqual(3 * 60_000); expect(s.next).toBeLessThanOrEqual(7 * 60_000) } expect(STORM.fight).toBe(50); expect(STORM.dna).toBe(400) })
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

describe('every bit of every cloud is solid', () => {
  test('a hand put on any ball of it that sticks out touches something', () => {
    let missed = 0, tried = 0
    ISLES.forEach((i, n) => { const all = puffsOf(i, puffSeed(n)); for (const p of all) for (const a of [0, 1.5, 3, 4.5]) { const x = i.x + p.x + Math.sin(a) * p.r * 0.9, z = i.z + p.z + Math.cos(a) * p.r * 0.9, at = new Vector3(x, i.top + p.y, z); tried++; if (!cloudContact(at)) missed++ } })
    expect(tried).toBeGreaterThan(400); expect(missed / tried).toBeLessThan(0.05)
  })
  test('nobody walks through the side of one, or up through the bottom of it', () => {
    const i = isle('lee'), deep = puffsOf(i, puffSeed(ISLES.indexOf(i))).filter(p => p.y < -1.5).sort((a, b) => b.r - a.r)[0], at = new Vector3(i.x + deep.x + 14, i.top + deep.y - 0.5, i.z + deep.z), v = new Vector3(-5, 0, 0), was = new Vector3()
    for (let t = 0; t < 4; t += 1 / 60) { was.copy(at); at.addScaledVector(v, 1 / 60); collideClouds(at, was, v, 1); v.x = -5 } expect(at.x - i.x - deep.x).toBeGreaterThan(deep.r * 0.5)
    const home = isle('home'); at.set(0, home.top - 12, 0); for (let t = 0; t < 4; t += 1 / 60) { was.copy(at); v.set(0, 6, 0); at.addScaledVector(v, 1 / 60); collideClouds(at, was, v, 1) } expect(at.y).toBeLessThan(home.top - 1)
  })
  test('coming down on one stops there, and nothing throws anybody back up', () => {
    for (const i of ISLES) { const at = new Vector3(i.x, i.top + 5, i.z), v = new Vector3(), was = new Vector3(); let top = -Infinity, down = false; for (let t = 0; t < 5; t += 1 / 60) { was.copy(at); v.y -= 9.81 / 60; at.addScaledVector(v, 1 / 60); const floor = collideClouds(at, was, v, 1); if (at.y <= floor) { at.y = floor; if (v.y < 0) v.y = 0; down = true } if (down) top = Math.max(top, v.y) } expect(down).toBe(true); expect(top).toBeLessThanOrEqual(0); expect(Math.abs(at.y - i.top)).toBeLessThan(0.7) }
  })
})

describe('the chests', () => {
  test('turn up somewhere else, in the same place for everybody, and there is always something to stand on to get at one', () => {
    const where = new Set<string>(), roll = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(77)
    for (let go = 0; go < 60; go++) for (const c of CHESTS) {
      const at = otherIsle(roll), seed = 1 + Math.floor(roll() * 9999); expect(CHESTS.some(o => o.isle === at)).toBe(false); placeChest(c.id, at, seed); const first = [c.x, c.y, c.z, c.yaw, c.dna]; placeChest(c.id, at, seed); expect([c.x, c.y, c.z, c.yaw, c.dna]).toEqual(first)
      where.add(CHEST_ISLES[at]); expect(c.dna).toBeGreaterThanOrEqual(100); expect(on(c.x, c.z, c.y + 0.9) - c.y).toBeCloseTo(0.62, 1); expect(cloudFloor(new Vector3(c.x + Math.sin(c.yaw) * 1.1, c.y + 0.5, c.z + Math.cos(c.yaw) * 1.1))).toBeGreaterThan(c.y - 1.5)
    }
    expect(where.size).toBe(CHEST_ISLES.length)
  })
  test('something off the cargo ship is stood over it, comes for anybody near, never leaves its cloud, and opens it when it is done for', () => {
    const kinds = new Set<string>(); for (let seed = 1; seed < 60; seed++) { placeChest('anvil', 0, seed); const g = new Guard('anvil'); kinds.add(g.pick()) } expect(kinds.size).toBe(4)
    const g = new Guard('anvil'), i = isle(CHEST_ISLES[0]), me = [{ id: 'me', at: new Vector3(g.spot.x + 3, g.spot.y + 1.5, g.spot.z) }]; let hit = 0
    for (let t = 0; t < 30; t += 1 / 60) { g.step(1 / 60, me, true, (who, way) => { expect(who).toBe('me'); expect(way.length()).toBeCloseTo(1, 3); hit++ }); expect(Math.hypot(g.at.x - i.x, g.at.z - i.z)).toBeLessThan(13); expect(g.at.y).toBeGreaterThan(i.top - 1) }
    expect(g.awake).toBe(true); expect(hit).toBeGreaterThan(2); for (let n = 1; n < GUARD.hits; n++) expect(g.hit(1, new Vector3(1, 0, 0))).toBe(false); expect(g.hit(1, new Vector3(1, 0, 0))).toBe(true); expect(g.open).toBe(true)
  })
})

describe('falling in', () => {
  test('it comes up under whoever it is, has them where they were, and takes them back down with it', () => {
    for (const a of [0, 1, 2.5, 4]) {
      const m = mealAt(new Vector3(Math.sin(a) * 30, -20, Math.cos(a) * 30)), jaw = new Vector3(), them = new Vector3(), pose = newMealPose(); expect(jawsAt(m, MEAL.snaps, jaw).distanceTo(fallAt(m, MEAL.snaps, them))).toBeLessThan(0.01)
      expect(jawsAt(m, MEAL.bursts - 0.5, jaw).y).toBeLessThan(-30); expect(jawsAt(m, MEAL.top, jaw).y).toBeGreaterThan(-10); expect(jawsAt(m, MEAL.dives, jaw).y).toBeLessThan(-30); expect(swallowed(MEAL.snaps)).toBe(false); expect(swallowed(MEAL.dives)).toBe(true)
      for (let t = MEAL.bursts; t < MEAL.gone; t += 0.05) { mealPose(m, t, pose); expect(Number.isFinite(pose.at.lengthSq())).toBe(true); expect(pose.at.y).toBeLessThan(0) }
    }
  })
})

describe('the big wind', () => {
  test('about every five minutes, in from one side and out at the other, and close to the first cloud on the way', () => {
    for (const k of [0, 1]) { const t = new Twister(0, () => k); expect(Math.abs(t.gap() / 60_000 - 5)).toBeLessThanOrEqual(0.5) }
    for (const seed of [1, 77, 4242]) { const at = new Vector3(); let near = Infinity; for (let t = 0; t < TWIST.lasts; t++) { footAt(seed, t, at); near = Math.min(near, Math.hypot(at.x, at.z)) } expect(near).toBeLessThan(33); expect(Math.hypot(footAt(seed, 0, at).x, at.z)).toBeGreaterThan(100) } expect(forceAt(0)).toBe(0); expect(forceAt(TWIST.lasts / 2)).toBe(1)
  })
  const ride = (seed: number, off: number, long = 25) => { const w = new Twister(0); w.begin(0, seed); const at = new Vector3(), v = new Vector3(), into = new Vector3(), by = new Vector3(), said: string[] = []; let now = 40_000; w.place(now); at.copy(w.foot).setY(2); at.x += off; for (let n = 0; n < 60 * long; n++) { now += 1000 / 60; w.place(now); if (w.carry(at, by)) at.add(by); const what = w.blow(1 / 60, at, v, now, into); if (what === 'house') at.copy(into); if (what && said.at(-1) !== what) said.push(what); if (what === 'throws') break; if (w.inside < 0) at.addScaledVector(v, 1 / 60) } return { w, at, v, said, now } }
  test('pulls anybody in who is near enough, puts them in a house on the way round, and throws the rest of them', () => {
    const { said, w, at, now } = ride(9, 24); expect(said.slice(0, 2)).toEqual(['pulls', 'has']); expect(said).toContain('house'); expect(w.inside).toBeGreaterThanOrEqual(0)
    // Perfectly calm in there, and the floor stays where it is
    const h = w.houses[w.inside]; expect(Math.hypot(at.x - h.at.x, at.z - h.at.z)).toBeLessThan(Math.hypot(HOUSE.hx, HOUSE.hz)); expect(w.floor(at, at.y)).toBeCloseTo(h.at.y, 4)
    // Out of the front door, and it has them again, and then it has finished with them
    const out = fromHouse(h, 0, 0, HOUSE.hz + 1, new Vector3()), v = new Vector3(), into = new Vector3(), by = new Vector3(); w.carry(out, by); expect(w.inside).toBe(-1); let what: string | null = null, t = now, went = 0; for (let n = 0; n < 60 * 14 && what !== 'throws'; n++) { t += 1000 / 60; w.place(t); if (w.carry(out, by)) { const door = fromHouse(w.houses[w.inside], 0, 0, HOUSE.hz + 1, new Vector3()); out.copy(door); w.carry(out, by); continue } what = w.blow(1 / 60, out, v, t, into); if (what === 'house') out.copy(into); else out.addScaledVector(v, 1 / 60); went = n }
    expect(what).toBe('throws'); expect(went).toBeGreaterThan(30); expect(v.length()).toBeGreaterThan(14); cloudGoing.swept = false
  })
  test('nobody out past the edge of it feels a thing', () => { expect(ride(9, TWIST.pulls + 30, 2).said).toEqual([]) })
  test('every crate is worth something, once', () => { const w = new Twister(0); w.begin(0, 5); for (let i = 0; i < HOUSES.length * CRATES.length; i++) { expect(w.take(i)).toBeGreaterThanOrEqual(25); expect(w.take(i)).toBe(0) } expect(w.got).toBe(ALL_CRATES) })
})

describe('what comes off on them', () => {
  test('the more anybody walks about, the whiter they are, and never all the way', () => {
    dust.fade(1000); expect(dust.step).toBe(0); expect(dusted('#336699', 0)).toBe('#336699'); let last = 0; for (let n = 0; n < 5; n++) { for (let i = 0; i < 30; i++) dust.add(); expect(dust.k).toBeGreaterThanOrEqual(last); last = dust.k } expect(dust.step).toBeGreaterThanOrEqual(11); const c = parseInt(dusted('#000000', 12).slice(1, 3), 16); expect(c).toBeGreaterThan(90); expect(c).toBeLessThan(170); dust.fade(1000); expect(dust.step).toBe(0)
  })
})

describe('what other people say about it', () => {
  test('good news gets through', () => { expect(readSkyNews({ what: 'storm', age: 3, seed: 8, got: 5 })).toBeTruthy(); expect(readSkyNews({ what: 'gem', which: 4 })).toBeTruthy(); const g = new Guard('anvil'); g.wake(); expect(readSkyNews({ what: 'guard', chest: 'anvil', guard: g.told() })).toBeTruthy(); expect(readSkyNews({ what: 'chest', chest: 'crown', isle: 3, seed: 88, open: 0 })).toBeTruthy(); expect(readSkyNews({ what: 'eaten', at: [1, -20, 3], yaw: 2 })).toBeTruthy(); expect(readSkyNews({ what: 'twister', age: 9, seed: 4, got: 3 })).toBeTruthy(); expect(readSkyNews({ what: 'swat', chest: 'lee', hard: 1, way: [1, 0, 0] })).toBeTruthy() })
  test('nonsense does not', () => { for (const bad of [{ what: 'gem', which: 5 }, { what: 'gem', which: 0.5 }, { what: 'storm', age: NaN, seed: 1, got: 0 }, { what: 'storm', age: 1, seed: 1, got: 32 }, { what: 'guard', chest: 'crown', guard: [0, 0, 0, 0, 0, 1, 0] }, { what: 'guard', chest: 'anvil', guard: [9, 0, 0, 0, 0, 1, 0] }, { what: 'chest', chest: 'anvil', isle: 99, seed: 1, open: 0 }, { what: 'eaten', at: [1, 2], yaw: 0 }, { what: 'twister', age: 999, seed: 1, got: 0 }, { what: 'crate', which: 9 }, { what: 'swat', chest: 'anvil', hard: 1, way: [1, 2] }, {}]) expect(readSkyNews(bad)).toBeNull() })
})
