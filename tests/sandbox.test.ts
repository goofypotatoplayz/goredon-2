import { afterEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { BEAST_IDS, BEASTS } from '../src/lib/beasts'
import { NO_MATCH } from '../src/lib/btm'
import { BREAKS } from '../src/lib/breaks'
import { carry, FORGET, hangsAt, landing } from '../src/lib/carry'
import { groundOf } from '../src/lib/ground'
import { BLAST, LooseBox, MOST, SORTS, thrown } from '../src/lib/loose'
import { collideMall, mallContact, mallFloor, MALL } from '../src/lib/mall'
import { lookOut, newView, propSeen } from '../src/lib/mallView'
import { briefTurn, readPlay, readThing, type ThingNews } from '../src/lib/playNews'
import { CHUTES, HALL, roofAt } from '../src/lib/sandHall'
import { canDie, CANNON, cannonKick, FAN, GRINDER, inCannon, inPen, incoming, LANE, LANE_GORDONS, levers, LINE_Z, makeThing, MORPHS, MUZZLE, PAD, PANELS, postYaw, PRESS, PRESS_FALLS, pressAt, resetLevers, SANDBOX, sandboxContact, sandboxFloor, SANDBOX_SPAWNS, sawAt, SAWS, throwLever, trapAt, windAt, type Panel } from '../src/lib/sandbox'
import { sandboxMatch, together } from '../src/lib/sandboxPlay'

const yard = (x: number, y: number, z: number) => ({ x: SANDBOX.x + x, y, z: SANDBOX.z + z }), flat = { contact: () => null, floor: () => 0 }
const news = (more: Partial<ThingNews>): ThingNews => ({ id: 'a.1', kind: 'crate', at: [0, 1, 0], turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0], ...more })
afterEach(() => { resetLevers(); carry.reset() })

describe('the sandbox', () => {
  test('there is room to stand everywhere anybody starts', () => { for (const s of SANDBOX_SPAWNS) { expect(sandboxFloor(new Vector3(s.x, 0.4, s.z))).toBeCloseTo(0, 1); for (const up of [0.4, 1, 1.7]) expect(sandboxContact(new Vector3(s.x, up, s.z))).toBe(null) } })
  test('whoever is dressed as one is the Monster, for ever, and only of the people in here', () => {
    const here = [{ id: 'b', map: 'sandbox' }, { id: 'c', map: 'ship' }], one = sandboxMatch(NO_MATCH, 'a', 'gunner', here)
    expect(one.phase).toBe('hunt'); expect(one.monster).toBe('a'); expect(one.beast).toBe('gunner'); expect(one.roster.map(r => r[0])).toEqual(['a', 'b']); expect(sandboxMatch(one, 'a', 'gunner', here)).toBe(one); expect(sandboxMatch(one, 'a', null, here).monster).toBe(null)
  })
  test('the cannon puts people down where it says it will, and inside the walls', () => {
    const at = new Vector3(...MUZZLE), going = new Vector3(...cannonKick()); let t = 0
    for (; at.y > 0.5 && t < 10; t += 1 / 240) { at.addScaledVector(going, 1 / 240); going.y -= 9.81 / 240; expect(at.y + 1).toBeLessThan(roofAt(at.x)) }
    expect(Math.hypot(at.x - CANNON.lands[0], at.z - CANNON.lands[1])).toBeLessThan(1); expect(Math.hypot(CANNON.x - at.x, CANNON.z - at.z)).toBeGreaterThan(40); expect(t).toBeGreaterThan(1.5)
    const c = yard(CANNON.x, 0.5, CANNON.z); expect(inCannon(c.x, c.y, c.z)).toBe(true); expect(inCannon(0, 0.5, SANDBOX.z)).toBe(false)
  })
  test('the press only hurts on its way down, and only who is under it', () => {
    const on = yard(PRESS.x, PRESS.bed, PRESS.z), off = yard(PRESS.x + 4, 0, PRESS.z), hit = (at: typeof on) => { for (let t = 0; t < 5000; t += 16) if (trapAt(at, 0.3, 1.7, 1000 + t) === 'press') return t; return -1 }
    expect(hit(on)).toBe(-1); throwLever('press', true, 1000); expect(hit(on)).toBeGreaterThanOrEqual(PRESS_FALLS[0]); expect(hit(on)).toBeLessThan(PRESS_FALLS[1]); expect(hit(off)).toBe(-1); expect(pressAt(1000)).toBe(0); expect(pressAt(9000)).toBeGreaterThan(3)
  })
  test('the saws and the grinder do nothing until somebody turns them on', () => {
    const under = () => yard(SAWS.blades[1].x, 0, sawAt(1, 5000)), pit = yard(GRINDER.x, 0.5, GRINDER.z); expect(trapAt(under(), 0.3, 1.7, 5000)).toBe(null); expect(trapAt(pit, 0.3, 1.7, 5000)).toBe(null)
    throwLever('saws', true, 4000); expect(trapAt(under(), 0.3, 1.7, 5000)).toBe('saw'); expect(trapAt(pit, 0.3, 1.7, 5000)).toBe('grinder'); expect(trapAt(yard(0, 0, 0), 0.3, 1.7, 5000)).toBe(null)
  })
  test('the fan blows hardest up close, and only in front', () => { const at = (out: number, side = 0) => windAt(SANDBOX.x + FAN.x + out, 1.4, SANDBOX.z + FAN.z + side); expect(at(3)).toBeGreaterThan(at(12)); expect(at(12)).toBeGreaterThan(0); expect(at(FAN.reach + 1)).toBe(0); expect(at(5, 7)).toBe(0) })
  test('both of them have to be past the line', () => { const mid = yard(0, 0, 0); expect(inPen(mid.x, mid.z)).toBe(true); expect(together(mid, [mid.x + 9, 0, mid.z - 9])).toBe(true); for (const s of SANDBOX_SPAWNS) { expect(together(mid, [s.x, 0, s.z])).toBe(false); expect(together(s, [mid.x, 0, mid.z])).toBe(false) } })
  test('the lever for no waiting is up to begin with, and the lane is running', () => { expect(levers.on.free).toBe(false); expect(levers.on.lane).toBe(true); expect(LANE_GORDONS.every(g => g.walks === 'lane')).toBe(true) })
  test('everything it makes is something the others will believe', () => { for (const kind of ['gordon', 'crate', 'barrel', 'shell', 'boomer'] as const) { const t = makeThing('me.1.x', kind, kind === 'gordon' ? 'about' : undefined); expect(readThing(JSON.parse(JSON.stringify(t)))).toEqual(t) } for (let i = 0; i < CHUTES.length; i++) { const { at: [x, y, z] } = incoming('me.2', () => (i + 0.5) / CHUTES.length); expect(y).toBeGreaterThan(10); expect(y).toBeLessThan(roofAt(x)); expect(canDie({ x, z })).toBe(true); expect(mallContact(new Vector3(x, y, z))).toBe(null) } })
})

describe('the console that changes people', () => {
  const { wide, tall } = PANELS.morph
  test('has everybody on it once, and a way back', () => { expect(MORPHS.map(m => m.id)).toEqual([...BEAST_IDS, null]); expect(BEAST_IDS.every(id => BEASTS[id].name && BEASTS[id].hint)).toBe(true) })
  test('every button is on the panel, big enough for a finger, and clear of the next', () => {
    for (const [i, a] of MORPHS.entries()) {
      expect(Math.abs(a.x) + a.wide / 2).toBeLessThan(wide / 2); expect(Math.abs(a.y) + a.tall / 2).toBeLessThan(tall / 2); expect(Math.min(a.wide, a.tall)).toBeGreaterThan(0.3)
      for (const b of MORPHS.slice(i + 1)) expect(Math.abs(a.x - b.x) >= (a.wide + b.wide) / 2 || Math.abs(a.y - b.y) >= (a.tall + b.tall) / 2).toBe(true)
    }
  })
  test('whichever it is, that is who they are', () => { for (const id of BEAST_IDS) { const m = sandboxMatch(NO_MATCH, 'a', id, []); expect(m.beast).toBe(id); expect(m.monster).toBe('a'); expect(sandboxMatch(m, 'a', null, []).monster).toBe(null) } })
})

describe('the line', () => {
  test('is safe one side of it, and not the other, all the way across', () => { for (let x = -HALL.half; x <= HALL.half; x += 4) { expect(canDie({ x: SANDBOX.x + x, z: LINE_Z + 0.01 })).toBe(false); expect(canDie({ x: SANDBOX.x + x, z: LINE_Z - 0.01 })).toBe(true) } })
  test('everywhere anybody starts, reads or waits is on the safe side of it', () => { for (const s of SANDBOX_SPAWNS) expect(canDie(s)).toBe(false); for (const p of Object.values(PANELS)) expect(canDie(yard(p.x, 0, p.z - p.wide / 2))).toBe(false); expect(canDie(yard(PAD.x, 0, PAD.z - PAD.r))).toBe(false) })
  test('everything with a moving part is past it, and so is the lever for it', () => {
    const past: [number, number][] = [[PRESS.x, PRESS.z + PRESS.half + 0.5], [GRINDER.x, GRINDER.z + GRINDER.half + 0.5], ...SAWS.blades.map(b => [b.x, SAWS.z + SAWS.reach + SAWS.r] as [number, number]), [CANNON.x, CANNON.z + 2], [MUZZLE[0], MUZZLE[2]], [CANNON.lands[0], CANNON.lands[1] + 5], [FAN.x, FAN.z + 3], [LANE.x, -19], ...LANE.z.map(z => [LANE.x, z] as [number, number]), PRESS.lever, SAWS.lever, FAN.lever, LANE.lever].map(([x, z]) => [x, z])
    for (const [x, z] of past) expect({ x, z, past: canDie(yard(x, 0, z)) }).toEqual({ x, z, past: true })
  })
  test('nothing in here can get hold of anybody who has not crossed it', () => {
    throwLever('saws', true, 0); throwLever('press', true, 0); throwLever('fan', true, 0)
    for (let x = -33; x <= 33; x += 1.5) for (let z = HALL.line + 0.05; z < 33; z += 2) for (let t = 0; t < 5000; t += 400) { const at = yard(x, 0, z); expect(trapAt(at, 0.5, 2.4, t)).toBe(null); expect(windAt(at.x, FAN.y, at.z)).toBe(0) }
  })
})

describe('getting about in here', () => {
  /** Walks something along the floor of it, and says how far short it was stopped */
  const walk = (from: [number, number], to: [number, number], height: number, radius: number) => {
    const at = new Vector3(SANDBOX.x + from[0], 0, SANDBOX.z + from[1]), end = new Vector3(SANDBOX.x + to[0], 0, SANDBOX.z + to[1]), before = new Vector3(), going = new Vector3()
    for (let i = 0; i < 900 && Math.hypot(end.x - at.x, end.z - at.z) > 0.12; i++) { before.copy(at); going.set(end.x - at.x, 0, end.z - at.z).setLength(0.1); at.add(going); at.y -= 0.02; going.multiplyScalar(60); collideMall(at, before, going, height, radius) } return Math.hypot(end.x - at.x, end.z - at.z)
  }
  const front = ({ x, z, yaw }: Panel): [number, number] => [x + Math.sin(yaw) * 1.4, z + Math.cos(yaw) * 1.4], lever = ([x, z]: readonly [number, number]): [number, number] => [x + Math.sin(postYaw(x)) * 1.1, z + Math.cos(postYaw(x)) * 1.1]
  const still = new Vector3()
  test('nobody starts inside anything, monsters included', () => { for (const { x, z } of SANDBOX_SPAWNS) for (const [height, radius] of [[1.7, 0.3], [2, 0.5]]) { const at = new Vector3(x, 0, z), was = at.clone(); collideMall(at, was, still, height, radius); expect(at.distanceTo(was)).toBeLessThan(0.02) } })
  test('from where they start, both of them can get to the consoles, over the line and to every lever', () => {
    for (const [height, radius] of [[1.7, 0.3], [2, 0.5]]) for (const [name, ...way] of [
      ['change', [0, 28], front(PANELS.morph)], ['make', [0, 28], front(PANELS.make)], ['over', [0, 28], [0, 18], [0, 8], [0, 2]], ['press', [0, 8], [-19, 7], lever(PRESS.lever)], ['saws', [0, 8], [-17.6, 4], lever(SAWS.lever)], ['fan', [-10, 4], [-10, -15], lever(FAN.lever)], ['lane', [0, 2], [2, -14], lever(LANE.lever)], ['cannon', [0, 8], [30.6, 7], [30.6, 3.2]]
    ] as [string, ...[number, number][]][]) for (let i = 1; i < way.length; i++) expect({ name, i, height, there: walk(way[i - 1], way[i], height, radius) < 0.2 }).toEqual({ name, i, height, there: true })
  })
  test('the roof is where it looks as if it is', () => { for (const x of [-30, -20, 0, 20, 30]) { const at = yard(x, roofAt(x) + 0.2, -5); expect(sandboxContact(new Vector3(at.x, at.y, at.z))).not.toBe(null); const up = new Vector3(at.x, roofAt(x), at.z), going = new Vector3(0, 5, 0); collideMall(up, up.clone(), going, 2, 0.5); expect(up.y + 2).toBeLessThan(roofAt(x)); expect(going.y).toBeLessThanOrEqual(0) } })
})

describe('things to pick up', () => {
  test('nonsense from another game is not believed', () => {
    for (const bad of [null, 7, {}, { kind: 'add', things: [{}] }, { kind: 'grab', id: 'a b', hand: 0 }, { kind: 'grab', id: 'a', hand: 6 }, { kind: 'drop', id: 'a', at: [0, 0, 0], turn: [0, 0, 0, 1], going: [900, 0, 0], spin: [0, 0, 0] }, { kind: 'switch', which: 'lights', on: true }, { kind: 'hit', hard: NaN, at: [0, 0, 0], aim: [0, 0, 1], how: 'fist' }]) expect(readPlay(bad)).toBe(null)
    expect(readPlay({ kind: 'add', things: Array.from({ length: 900 }, (_, i) => news({ id: `a.${i}` })) })).toMatchObject({ kind: 'add', things: { length: 60 } })
  })
  test('a crate falls, lands, and stays where it was put', () => { const box = new LooseBox(), t = box.add(news({ going: [1, 0, 0] })); for (let i = 0; i < 400; i++) box.step(1 / 60, flat, () => null, () => {}); expect(t.still).toBe(true); expect(t.at.y).toBeCloseTo(SORTS.crate.rest, 1); expect(t.at.x).toBeGreaterThan(0.2) })
  test('it goes where the hand holding it goes, and carries on when that lets go', () => {
    const box = new LooseBox(), t = box.add(news({ kind: 'cup' })), hand = { at: new Vector3(0, 1, 0), turn: new Quaternion() }; box.hear('b', { kind: 'grab', id: 'a.1', hand: 0 }); expect(box.nearest(new Vector3(0, 1, 0))).toBe(null)
    for (let i = 0; i < 40; i++) { hand.at.x += 0.05; box.step(1 / 60, flat, () => hand, () => {}) } expect(Math.abs(t.at.x - hand.at.x)).toBeLessThan(0.3)
    box.hear('c', { kind: 'drop', id: 'a.1', at: [9, 9, 9], turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0], rest: false }); expect(t.held?.who).toBe('b')
    box.hear('b', { kind: 'drop', id: 'a.1', at: [2, 1, 0], turn: briefTurn(t.turn), going: [3, 1, 0], spin: [0, 0, 0], rest: false }); for (let i = 0; i < 300; i++) box.step(1 / 60, flat, () => null, () => {}); expect(t.at.x).toBeGreaterThan(2.5)
  })
  test('a body can be picked up by the chest and thrown, and comes down in one piece', () => {
    const box = new LooseBox(), t = box.add(news({ id: 'b.1', kind: 'body' })), hand = { at: new Vector3(0, 1.4, 0), turn: new Quaternion() }
    for (let i = 0; i < 200; i++) box.step(1 / 60, flat, () => null, () => {}); expect(t.at.y).toBeLessThan(0.5)
    t.held = { who: 'a', hand: 1 }; for (let i = 0; i < 60; i++) box.step(1 / 60, flat, () => hand, () => {}); expect(t.at.distanceTo(hand.at)).toBeLessThan(0.4)
    t.fling({ at: [0, 1.4, 0], turn: briefTurn(t.turn), going: [6, 3, 0], spin: [0, 0, 0] }); for (let i = 0; i < 400; i++) box.step(1 / 60, flat, () => null, () => {}); expect(t.at.x).toBeGreaterThan(2)
    const p = t.doll!.at; for (const a of p) for (const b of p) expect(a.distanceTo(b)).toBeLessThan(1.6)
  })
  test('shells and red barrels go off when they hit something hard, and only in the game that threw them', () => {
    for (const kind of ['shell', 'boomer', 'crate'] as const) for (const mine of [true, false]) { const box = new LooseBox(), t = box.add(news({ kind, at: [0, 6, 0], live: true })); t.mine = mine; let booms = 0; for (let i = 0; i < 200 && !booms; i++) box.step(1 / 60, flat, () => null, h => { if (h.what === 'boom') booms++ }); expect({ kind, mine, booms }).toEqual({ kind, mine, booms: mine && kind !== 'crate' ? 1 : 0 }) }
    expect(thrown(new Vector3(2, 0, 0), new Vector3()).x).toBeGreaterThan(0); expect(BLAST.shoves).toBeGreaterThan(BLAST.kills)
  })
  test('clearing up leaves the rubbish and the moving targets, and there are never too many bodies', () => {
    const box = new LooseBox(); box.add(news({ id: 'c:mall:1', kind: 'cup' })); LANE_GORDONS.forEach(g => box.add(g)); for (let i = 0; i < 20; i++) box.add(news({ id: `x.${i}`, kind: 'body' })); expect([...box.things.values()].filter(t => t.kind === 'body').length).toBe(MOST.body); box.clear(); expect([...box.things.keys()].sort()).toEqual(['c:mall:1', 'lane.0', 'lane.1'])
  })
})

describe('picking people up', () => {
  const on = { kind: 'carry', on: true, hand: 1, going: [0, 0, 0] } as const
  test('one at a time, and never each other', () => {
    expect(carry.hear('b', on, 0)).toBe('taken'); expect(carry.hear('c', on, 10)).toBe(null); expect(carry.by?.who).toBe('b'); expect(carry.hear('c', { ...on, on: false }, 20)).toBe(null); expect(carry.hear('b', { ...on, on: false }, 30)).toBe('dropped'); expect(carry.by).toBe(null)
    carry.mine = ['b', null]; expect(carry.hear('b', on, 40)).toBe(null)
  })
  test('if whoever has them vanishes, they are let go', () => { carry.hear('b', on, 0); expect(carry.lapsed(FORGET * 1000 - 10)).toBe(false); expect(carry.lapsed(FORGET * 1000 + 10)).toBe(true) })
  test('they hang above the hand, and a little beyond it', () => { const at = hangsAt(new Vector3(0, 1, -0.5), new Vector3(0, 1.6, 0), new Vector3()); expect(at.z).toBeLessThan(-0.6); expect(at.y).toBeGreaterThan(1.3) })
  test('nobody is put down inside a wall', () => { const wall = (p: Vector3) => p.x > 0 ? new Vector3(-1, 0, 0) : null, at = landing(new Vector3(0.6, 0, 0), 1.7, wall, () => 0)!; expect(at.x).toBeLessThan(-0.2); expect(landing(new Vector3(), 1.7, () => new Vector3(0, 0, 1), () => 0)).toBe(null) })
})

describe('what can be seen in the mall', () => {
  const see = (eye: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }, far = 40) => propSeen({ p, far, size: 1 }, lookOut(eye, { x: p.x - eye.x, y: 0, z: p.z - eye.z }, newView()))
  test('a monster twice the height of anybody still sees what is on its own floor', () => { for (const y of [0.6, 1.7, 2.6, 3.4]) expect({ y, seen: see({ x: 0, y, z: 20 }, { x: 0, y: 0, z: 58 }) }).toEqual({ y, seen: true }) })
  test('the same goes for upstairs', () => { const x = 6.5, z = 30; if (mallFloor(new Vector3(x, MALL.upper + 0.4, z)) > 1) for (const up of [0.6, 1.7, 3]) expect(see({ x, y: MALL.upper + up, z }, { x, y: MALL.upper, z: 60 })).toBe(true) })
  test('nothing within reach is ever left out, whichever way they look', () => { for (let a = 0; a < 6.28; a += 0.3) expect(propSeen({ p: { x: 1.5, y: 0, z: 20 }, far: 30, size: 0.3 }, lookOut({ x: 0, y: 1.6, z: 20 }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, newView()))).toBe(true) })
  test('looking straight down does not empty the room', () => expect(propSeen({ p: { x: 0, y: 0, z: 30 }, far: 40, size: 1 }, lookOut({ x: 0, y: 1.6, z: 20 }, { x: 0, y: -1, z: 0.01 }, newView()))).toBe(true))
})

describe('somebody having a cigarette', () => {
  for (const [place, { at }] of Object.entries(BREAKS)) test(`has a floor to sit on, ${place === 'ship' || place === 'cargo' ? `aboard the ${place}` : `in the ${place}`}`, () => {
    const ground = place === 'ship' || place === 'cargo' ? groundOf(place) : { floor: mallFloor, contact: mallContact }
    expect(Math.abs(ground.floor(new Vector3(at[0], at[1] + 0.3, at[2])) - at[1])).toBeLessThan(0.12)
  })
})
