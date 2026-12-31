import { afterEach, describe, expect, test } from 'bun:test'
import { COSTS, DRAIN, GalleySecurityOffice, LURE, OUTAGE, readOffice, shutDoors } from '../src/lib/galleySecurityOffice'
import { bounty, filmed, NUT, NUT_FACTS, NutCrew, NUTS, readNight, watched, type NutKind, type Patron } from '../src/lib/nutCrewAI'
import { AT_WINDOW, DOORS, POSTS, roomUp, UP } from '../src/lib/nuthouse'
import { dice } from '../src/lib/cargoTextures'

const DT = 1 / 30, at = (x: number, z: number, ax = 0, az = -1): Patron => ({ id: 'me', x, z, y: UP, ax, ay: 0, az })
/** In the office, looking out of the window */
const desk = () => at(-1.6, 21.6, 1, 0)
const only = (crew: NutCrew, kind: NutKind) => { for (const n of crew.states) if (n.kind !== kind) { n.mode = 'dead'; n.time = -1e6 } return crew.of(kind) }
const until = (crew: NutCrew, people: () => Patron[], done: () => boolean, most = 120) => { let t = 0; while (t < most && !done()) { crew.step(DT, people()); t += DT } return t }
afterEach(() => shutDoors({ doors: [false, false] }))

describe('the office', () => {
  test('everything that is on costs more than it did', () => {
    const o = new GalleySecurityOffice(); expect(o.draw).toBeCloseTo(DRAIN.idle)
    for (const b of ['door-0', 'door-1', 'light-0', 'light-1', 'cam-2'] as const) { const was = o.draw; expect(o.press(b)).toBe(true); expect(o.draw).toBeGreaterThan(was) }
    o.step(10, true); expect(o.state.power).toBeCloseTo(100 - 10 * (DRAIN.idle + 2 * DRAIN.door + 2 * DRAIN.light + DRAIN.monitor))
  })
  test('at nothing the doors open, the lights go, and no button does anything', () => {
    const o = new GalleySecurityOffice(); o.press('door-0'); o.press('door-1'); o.press('cam-4'); o.spend(99.9); o.step(1, true)
    expect(o.state).toMatchObject({ power: 0, doors: [false, false], lights: [false, false], cam: 0 }); expect(o.lit).toBe(false); expect(o.press('door-0')).toBe(false)
  })
  test('the same camera twice is off, and the tape needs a camera and a rest', () => {
    const o = new GalleySecurityOffice(); expect(o.press('lure')).toBe(false); o.press('cam-3'); expect(o.press('lure')).toBe(true); expect(o.state.power).toBe(100 - COSTS.lure); expect(o.press('lure')).toBe(false)
    for (let t = 0; t < LURE.lasts + LURE.wait + 0.1; t += DT) o.step(DT, true); expect(o.press('lure')).toBe(true); o.press('cam-3'); expect(o.state.cam).toBe(0)
  })
  test('an empty office gets its battery changed', () => { const o = new GalleySecurityOffice(); o.press('door-0'); o.spend(60); for (let i = 0; i < 200; i++) o.step(DT, false); expect(o.state).toMatchObject({ power: 100, doors: [false, false] }) })
  test('nobody else can say it is something it cannot be', () => { const o = new GalleySecurityOffice(); expect(readOffice(JSON.parse(JSON.stringify(o.state)))).toEqual(o.state); for (const bad of [{ power: 101 }, { cam: 5 }, { doors: [1, 0] }, { dark: NaN }, { lure: null }]) expect(readOffice({ ...o.state, ...bad })).toBeNull() })
})

describe('the staff', () => {
  test('pay between fifty and a hundred, and either can happen', () => { const r = dice(4), all = Array.from({ length: 4000 }, () => bounty(r)); expect(Math.min(...all)).toBe(50); expect(Math.max(...all)).toBe(100); expect(all.every(Number.isInteger)).toBe(true); expect(bounty(() => 0.999999999)).toBe(100) })
  test('Mr. Peanut stands still for anybody looking at him, and only for them', () => {
    const crew = new NutCrew(dice(1)), n = only(crew, 'peanut'), me = at(9, 20); until(crew, () => [me], () => crew.states[0].mode === 'still', 20)
    const { x, z } = n; for (let i = 0; i < 300; i++) crew.step(DT, [me]); expect([n.x, n.z]).toEqual([x, z]); expect(n.mode).toBe('still')
    me.az = 1; for (let i = 0; i < 45; i++) crew.step(DT, [me]); expect(n.z).toBeGreaterThan(z + 1.5)
    until(crew, () => [me], () => n.mode === 'attack', 20); expect(n.target).toBe('me')
  })
  test('a wall is not looking, and neither is the back of your head', () => { expect(watched(at(9, 20), POSTS.peanut)).toBe(true); expect(watched(at(9, 20, 0, 1), POSTS.peanut)).toBe(false); expect(watched(at(14.4, 27), { x: 14.4, z: 20 })).toBe(false); /* the hatch */ expect(watched(at(7, 26), { x: 7, z: 19 })).toBe(true); expect(filmed(1, POSTS.peanut)).toBe(true); expect(filmed(3, POSTS.peanut)).toBe(false); expect(filmed(0, POSTS.peanut)).toBe(false) })
  test('he waits at a shut door, gives up, and comes in at an open one', () => {
    const crew = new NutCrew(dice(2)), n = only(crew, 'peanut'); crew.office.press('door-0'); crew.office.press('door-1')
    until(crew, () => [desk()], () => n.mode === 'wait', 60); expect(n.mode).toBe('wait'); until(crew, () => [desk()], () => n.mode !== 'wait', 20); expect(n.mode).toBe('flee')
    for (let i = 0; i < 1500; i++) { crew.step(DT, [desk()]); expect(roomUp(n.x, n.z)?.id).not.toBe('office') }
    const asleep = { ...desk(), ax: 0, ay: -1 }; crew.office.press('door-0'); crew.office.press('door-1'); until(crew, () => [asleep], () => n.mode === 'attack', 90); expect(n.mode).toBe('attack')
  })
  test('Wally drums before he runs, is stopped by the left door, and it costs you', () => {
    const crew = new NutCrew(dice(3)), n = only(crew, 'wally'); crew.office.press('door-0')
    until(crew, () => [desk()], () => n.mode === 'drum', 60); expect(until(crew, () => [desk()], () => n.mode === 'charge')).toBeGreaterThan(NUT.drums - 0.1); const power = crew.office.state.power
    expect(until(crew, () => [desk()], () => n.mode === 'bang')).toBeLessThan(2.5); expect(Math.abs(n.x - DOORS[0].x)).toBeLessThan(0.6); expect(crew.office.state.power).toBeLessThan(power - COSTS.bang + 0.01)
    until(crew, () => [desk()], () => n.mode === 'idle', 30); crew.office.press('door-0'); until(crew, () => [desk()], () => n.mode === 'attack', 60); expect(n.mode).toBe('attack')
  })
  test('Sammy does not use doors, and cannot leave the tape alone', () => {
    const crew = new NutCrew(dice(5)), n = only(crew, 'sammy'); crew.office.press('door-0'); crew.office.press('door-1'); until(crew, () => [desk()], () => n.mode === 'duct', 60)
    crew.office.press('cam-3'); crew.office.press('lure'); crew.step(DT, [desk()]); expect(roomUp(n.x, n.z)?.id).toBe('kitchen'); for (let i = 0; i < 250; i++) crew.step(DT, [desk()]); expect(Math.hypot(n.x - 11, n.z - 28.7)).toBeLessThan(1)
    until(crew, () => [desk()], () => n.mode === 'attack', 60); expect(n.mode).toBe('attack'); expect(roomUp(n.x, n.z)?.id).toBe('office')
  })
  test('Pip comes to the window, and a torch sends him off', () => {
    const crew = new NutCrew(dice(6)), n = only(crew, 'pip'); until(crew, () => [desk()], () => n.mode === 'window', 60); expect(Math.hypot(n.x - AT_WINDOW.x, n.z - AT_WINDOW.z)).toBeLessThan(0.8)
    crew.flash(0.2); crew.step(DT, [desk()]); expect(n.mode).toBe('window'); crew.flash(0.2); crew.step(DT, [desk()]); expect(n.mode).toBe('flee'); until(crew, () => [desk()], () => n.mode === 'window', 60)
    crew.office.press('door-1'); until(crew, () => [desk()], () => n.mode === 'bang', 30); expect(n.mode).toBe('bang'); until(crew, () => [desk()], () => n.mode === 'window', 60); crew.office.press('door-1'); until(crew, () => [desk()], () => n.mode === 'attack', 40); expect(n.mode).toBe('attack')
  })
  test('when the power goes he plays his tune at the left door, and then looking does not help', () => {
    const crew = new NutCrew(dice(7)), n = only(crew, 'peanut'); for (let i = 0; i < 320; i++) crew.step(DT, [desk()]); crew.office.spend(100); until(crew, () => [desk()], () => n.mode === 'gloat', 10)
    expect(Math.abs(n.x - DOORS[0].x)).toBeLessThan(0.1); const me = () => ({ ...at(-3.2, 21.2), ax: 0, az: -1 }); expect(until(crew, () => [me()], () => n.mode === 'attack', 40)).toBeGreaterThan(OUTAGE.tune - 1); expect(n.mode).toBe('attack')
    until(crew, () => [me()], () => crew.office.lit, 20); expect(crew.office.state.power).toBeGreaterThan(99)
  })
  test('taken apart, they pay whoever did it once, and are back in a minute', () => {
    for (const kind of NUTS) {
      const crew = new NutCrew(dice(8)), n = crew.of(kind); expect(crew.hit(kind, NUT_FACTS[kind].health - 1, 'me')).toBe(false); expect(crew.hit(kind, 1, 'you')).toBe(true); expect(crew.hit(kind, 50, 'me')).toBe(false)
      expect([n.mode, n.by, n.life]).toEqual(['dead', 'you', 1]); expect(n.pay).toBeGreaterThanOrEqual(50); expect(n.pay).toBeLessThanOrEqual(100)
      for (let t = 0; t < NUT.respawn - 1; t += DT) crew.step(DT, []); expect(n.mode).toBe('dead'); for (let t = 0; t < 1.5; t += DT) crew.step(DT, []); expect([n.mode, n.health, n.pay]).toEqual(['idle', NUT_FACTS[kind].health, undefined])
    }
  })
  test('nobody clocks on until somebody has been up there a while, or bothers anybody on the stairs down', () => { const crew = new NutCrew(dice(9)); for (let t = 0; t < 60; t += DT) crew.step(DT, [{ ...at(16.5, 12), y: 0 }]); expect(crew.states.every(n => n.mode === 'idle')).toBe(true); expect(crew.office.state.power).toBe(100); for (let t = 0; t < NUT.grace - 0.2; t += DT) crew.step(DT, [desk()]); expect(crew.states.every(n => n.mode === 'idle')).toBe(true) })
  test('a whole night of it: nobody ends up inside a wall, and everybody else hears the same thing', () => {
    const crew = new NutCrew(dice(10)), r = dice(11), me = desk()
    for (let i = 0; i < 30 * 240; i++) {
      if (r() < 0.01) crew.office.press((['door-0', 'door-1', 'light-0', 'cam-1', 'cam-3', 'cam-4', 'lure'] as const)[Math.floor(r() * 7)]); if (r() < 0.02) { const a = r() * 6.3; me.ax = Math.sin(a); me.az = Math.cos(a) }
      crew.step(DT, [me]); for (const n of crew.states) if (!roomUp(n.x, n.z) && !doorway(n)) throw new Error(`${n.kind} ${n.mode} at ${n.x}, ${n.z}`)
      if (i % 90 === 0) expect(readNight(JSON.parse(JSON.stringify(crew.told)))).toEqual(JSON.parse(JSON.stringify(crew.told)))
    }
  })
})
/** On the line between two rooms, and so in neither */
const doorway = (n: { x: number; z: number }) => !!roomUp(n.x + 0.05, n.z + 0.05) || !!roomUp(n.x - 0.05, n.z - 0.05)
