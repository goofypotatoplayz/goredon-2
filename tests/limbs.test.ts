import { beforeEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { groundOf } from '@/lib/ground'
import { Crawler } from '@/lib/crawler'
import { limbBlood } from '@/lib/limbBlood'
import { extraHand, goneIn, limbs, Pull, readLimbs, seatOf, slotOf, swapsIn, wrongWay, type Slot } from '@/lib/limbs'
import { dropSpoils, headOff, headOn, plugIn, shoulderOf, socketNear, takeOff, tidyUp } from '@/lib/limbWork'
import { loose } from '@/lib/loose'
import { holding, letGo, pickUp } from '@/lib/looseWork'
import { HOOK_COUNT, readPlay, readThing } from '@/lib/playNews'
import { Tumble } from '@/lib/tumble'
import { FEEL } from '@/lib/tuning'
import { BOARD, canHang, HOOKS, trophies } from '@/lib/trophies'
import { cargoContact, cargoFloor, LOCKERS, PROPS } from '@/lib/cargoLayout'

const EYES = new Vector3(0, 0.85, 0), AHEAD = new Quaternion(), out = new Vector3(), SIDE = new Vector3(1, 0, 0)
const fits = (code: string) => slotOf(code) as Exclude<Slot, 'own' | null>
beforeEach(() => { loose.empty(); limbs.whole(); limbs.here = true; trophies.clear() })

describe('pulling something off', () => {
  test('it holds against a tug and gives to a pull', () => {
    const seat = new Vector3(-0.23, 0.6, 0), grip = new Vector3(-0.3, 0.45, -0.1), pull = new Pull(0, 1, grip, seat)
    for (let i = 0; i < 90; i++) expect(pull.step(1 / 90, pull.far(grip.clone().add(new Vector3(-0.12, 0, 0)), seat, 0))).toBe(false)
    expect(pull.strain).toBeGreaterThan(0.2); expect(pull.off(grip.clone().add(new Vector3(-0.12, 0, 0)), seat, out).x).toBeLessThan(-0.04) // It shows
    let frames = 0; while (!pull.step(1 / 90, pull.far(grip.clone().add(new Vector3(-0.52, 0, 0)), seat, 0))) if (++frames > 300) throw new Error('never came off')
    expect(frames).toBeGreaterThan(20); expect(frames).toBeLessThan(60) // It is seen to stretch, however hard, and nobody has to work at it
  })
  test('pushing it in does nothing, and nor does walking about with hold of it', () => {
    const seat = new Vector3(-0.23, 0.6, 0), grip = new Vector3(-0.3, 0.45, 0), pull = new Pull(0, 1, grip, seat)
    expect(pull.far(grip.clone().add(new Vector3(0.05, 0.05, 0)), seat, 0)).toBeLessThan(0.01)
    const walk = new Vector3(4, 0, -9); expect(pull.far(grip.clone().add(walk), seat.clone().add(walk), 0)).toBeCloseTo(0)
  })
  test('a head only comes off upwards', () => {
    const pull = new Pull('head', 0, new Vector3(0.1, 0.9, 0), EYES)
    expect(pull.far(new Vector3(0.6, 0.9, 0), EYES, 0)).toBeCloseTo(0); expect(pull.far(new Vector3(0.1, 1.2, 0), EYES, 0)).toBeCloseTo(0.3)
  })
  test('there has to be another hand to do it with', () => {
    expect(takeOff(0, EYES, AHEAD, SIDE, 1)).not.toBeNull(); expect(limbs.gone).toBe(1)
    expect(limbs.canLose(1)).toBe(false); expect(takeOff(1, EYES, AHEAD, SIDE, 0)).toBeNull(); expect(limbs.arms[1]).toBe('own')
  })
})

describe('putting one back on', () => {
  test('own arm goes into the hand, and back into the shoulder as their own', () => {
    const t = takeOff(0, EYES, AHEAD, SIDE, 1)!; expect(holding(1)).toBe(t); expect(limbs.lost[0]).toBe(t.id); expect(limbs.fresh.has(t.id)).toBe(true)
    expect(plugIn(t, 0, EYES, SIDE)).toBe(true); expect(limbs.arms[0]).toBe('own'); expect(limbs.gone | limbs.hidden).toBe(0); expect(loose.things.size).toBe(0)
  })
  test('a monster arm works on a shoulder and brings its own trigger', () => {
    takeOff(1, EYES, AHEAD, SIDE, 0); letGo(0); dropSpoils('mimic', 0, new Vector3(0, 1, 0)); const gun = [...loose.things.values()].find(t => t.kind === 'shotgun')!
    expect(plugIn(gun, 1, EYES, SIDE)).toBe(true); expect(limbs.gone).toBe(0); expect(limbs.hidden).toBe(2); expect((limbs.arms[1] as { kind: string }).kind).toBe('shotgun')
  })
  test('two more go on the back, and then there is no more room', () => {
    for (let i = 0; i < 3; i++) dropSpoils('peanut', i, EYES); const [a, b, c] = [...loose.things.values()]
    expect(limbs.open()).toBe(2); plugIn(a, 2, EYES, SIDE); expect(limbs.open()).toBe(3); plugIn(b, 3, EYES, SIDE); expect(limbs.open()).toBeNull(); expect(plugIn(c, 3, EYES, SIDE)).toBe(false)
    // Spare arms never stop anybody pulling a real one off
    expect(limbs.canLose(2) && limbs.canLose(0)).toBe(true)
  })
  test('only the socket the wet end is at, and only an open one', () => {
    const at = seatOf(0, EYES, AHEAD, 0, new Vector3()); expect(socketNear(at, 0.24, EYES, AHEAD, 0)).toBeNull(); limbs.arms[0] = null; expect(socketNear(at, 0.24, EYES, AHEAD, 0)).toBe(0); expect(socketNear(new Vector3(0, 2, 0), 0.24, EYES, AHEAD, 0)).toBeNull()
  })
  test('the shoulder end is the end that is not in the hand', () => {
    dropSpoils('peanut', 0, EYES); const [t] = loose.things.values(); t.at.set(0, 1, 0); t.turn.identity(); expect(shoulderOf(t, out).z).toBeCloseTo(-0.3)
  })
  test('tidying up brings back what was theirs and leaves what they found', () => {
    takeOff(0, EYES, AHEAD, SIDE, 1); headOff(EYES, AHEAD, null); limbs.arms[2] = fits('saw#6d6a62'); tidyUp()
    expect(limbs.arms).toEqual(['own', 'own', { kind: 'saw', colour: '#6d6a62' }, null]); expect(limbs.head).toBeNull(); expect(loose.things.size).toBe(0); tidyUp(true); expect(limbs.arms[2]).toBeNull()
  })
})

describe('heads', () => {
  test('comes off once, belongs to somebody, and can go on backwards', () => {
    const t = headOff(EYES, AHEAD, 1)!; expect(t.kind).toBe('noggin'); expect(t.who).toBeTruthy(); expect(headOff(EYES, AHEAD, 1)).toBeNull()
    headOn(EYES, true); expect(limbs.back).toBe(true); expect(limbs.head).toBeNull(); expect(loose.things.size).toBe(0)
  })
  test('which way round is a dot product and nothing cleverer', () => {
    const fwd = new Vector3(0, 0, -1); expect(wrongWay(new Vector3(0, 0, 1), fwd)).toBe(true); expect(wrongWay(new Vector3(0.9, 0.3, -0.2), fwd)).toBe(false); expect(wrongWay(new Vector3(0, 1, 0), fwd)).toBe(false); expect(wrongWay(new Vector3(0.6, -0.9, 0.1), fwd)).toBe(true)
  })
  const bowl = (speed: Vector3, solid?: (at: Vector3) => boolean, roll: number | undefined = FEEL.limbs.headRoll) => { const t = new Tumble({ at: new Vector3(0, 0.6, 0), speed, rest: 0.24, bounce: FEEL.limbs.headBounce, ...(roll && { roll }) }); let i = 0; while (!t.still && i++ < 6000) t.step(1 / 60, () => 0, solid); return { t, seconds: i / 60 } }
  test('a bowled head goes down the corridor and stops', () => {
    const { t, seconds } = bowl(new Vector3(0, 0, -7)), meat = bowl(new Vector3(0, 0, -7), undefined, 0); expect(t.still).toBe(true); expect(-t.at.z).toBeGreaterThan(8); expect(-t.at.z).toBeGreaterThan(-meat.t.at.z * 2.5); expect(seconds).toBeLessThan(20); expect(t.at.y).toBeCloseTo(0.24)
  })
  test('it turns as fast as the floor goes by, comes back off a wall, and can be dribbled', () => {
    const t = new Tumble({ at: new Vector3(0, 0.24, 0), speed: new Vector3(3, 0, 0), rest: 0.24, bounce: 0.64, roll: 0.86 }); for (let i = 0; i < 40; i++) t.step(1 / 60, () => 0); expect(-t.spin.z).toBeCloseTo(t.speed.x / 0.24, 0)
    expect(bowl(new Vector3(6, 0, 0), at => at.x > 3).t.at.x).toBeLessThan(2.9)
    const b = new Tumble({ at: new Vector3(0, 1.2, 0), rest: 0.24, bounce: FEEL.limbs.headBounce, roll: 0.86 }); let top = 0, up = false; for (let i = 0; i < 80; i++) { b.step(1 / 60, () => 0); if (b.speed.y > 0) up = true; if (up) top = Math.max(top, b.at.y) } expect(top).toBeGreaterThan(0.55)
  })
  test('it falls off the edge of things', () => { const t = new Tumble({ at: new Vector3(0, 1.24, 0), speed: new Vector3(2, 0, 0), rest: 0.24, bounce: 0.5, roll: 0.86 }); for (let i = 0; i < 600; i++) t.step(1 / 60, at => at.x < 1 ? 1 : 0); expect(t.at.y).toBeCloseTo(0.24); expect(t.at.x).toBeGreaterThan(1) })
})

describe('a hand on its own', () => {
  const deck = groundOf('ship'), walk = (c: Crawler, seconds: number, x = 0, y = 1, yaw = 0) => { for (let i = 0; i < seconds * 60; i++) c.step(1 / 60, x, y, yaw, deck) }
  test('goes wherever the stick says, by where its owner is looking', () => {
    const c = new Crawler(new Vector3(0, 0.05, 0), 0); walk(c, 1); expect(c.at.z).toBeCloseTo(-FEEL.limbs.crawlSpeed, 1); expect(c.at.y).toBeLessThan(0.12)
    const d = new Crawler(new Vector3(0, 0.05, 0), 0); walk(d, 1, 1, 0); expect(d.at.x).toBeGreaterThan(1.8); expect(Math.abs(d.at.z)).toBeLessThan(0.05)
  })
  test('up a wall, along it, and back down on to the floor', () => {
    const c = new Crawler(new Vector3(-8, 0.05, 3), Math.PI / 2); walk(c, 2, 0, 1, Math.PI / 2)
    expect(c.climbing).toBe(true); expect(c.normal.x).toBeCloseTo(1); expect(c.at.y).toBeGreaterThan(1); expect(c.at.x).toBeLessThan(-8.7)
    const high = c.at.y, z = c.at.z; walk(c, 0.5, 1, 0, Math.PI / 2); expect(c.at.y).toBeCloseTo(high, 1); expect(Math.abs(c.at.z - z)).toBeGreaterThan(0.5)
    walk(c, 3, 0, -1, Math.PI / 2); expect(c.climbing).toBe(false); expect(c.at.y).toBeLessThan(0.12); expect(c.at.x).toBeGreaterThan(-8.7)
  })
  test('up a crate and over the top of it', () => {
    const c = new Crawler(new Vector3(6.8, 0.05, -10.4), 0); let highest = 0, on = false; for (let i = 0; i < 180; i++) { c.step(1 / 60, 0, 1, 0, deck); highest = Math.max(highest, c.at.y); if (!c.climbing && !c.falling && c.at.y > 1) on = true } expect(highest).toBeGreaterThan(1); expect(on).toBe(true)
  })
  test('falls when there is nothing under it, and lands', () => { const c = new Crawler(new Vector3(0, 2.5, 0), 0); walk(c, 1.5, 0, 0); expect(c.at.y).toBeLessThan(0.1); expect(c.falling).toBe(0) })
  test('fingers go first, knuckles go outwards', () => {
    const c = new Crawler(new Vector3(-8, 0.05, 3), Math.PI / 2); walk(c, 2, 0, 1, Math.PI / 2); const q = c.turn(new Quaternion()); expect(new Vector3(0, 0, 1).applyQuaternion(q).y).toBeCloseTo(1); expect(new Vector3(0, 1, 0).applyQuaternion(q).x).toBeCloseTo(1); expect(q.length()).toBeCloseTo(1)
  })
  test('carries things about on the end of itself', () => { dropSpoils('peanut', 0, EYES); const [t] = loose.things.values(); pickUp(t, 4); const at = new Vector3(3, 0.1, 2); for (let i = 0; i < 60; i++) loose.step(1 / 60, deck, (_, hand) => hand === 4 ? { at, turn: AHEAD, bare: true } : null, () => {}); expect(t.at.distanceTo(at)).toBeLessThan(0.01) })
})

describe('what everybody else is told', () => {
  test('nothing, until there is something to tell', () => { expect(limbs.told(AHEAD)).toBeUndefined(); limbs.arms[2] = fits('claw#b98a2c'); expect(readLimbs(JSON.parse(JSON.stringify(limbs.told(AHEAD))))).toEqual({ arms: ['own', 'own', 'claw#b98a2c', ''] }); limbs.here = false; expect(limbs.told(AHEAD)).toBeUndefined() })
  test('reads back what is missing and what is swapped', () => { limbs.arms = [null, fits('arm#ff8800'), null, fits('saw#6d6a62')]; const news = limbs.told(AHEAD); expect(goneIn(news)).toBe(1); expect(swapsIn(news).map(f => f?.kind ?? null)).toEqual([null, 'arm', null, 'saw']) })
  test('and does not believe everything it hears', () => {
    for (const bad of [null, {}, { arms: ['own', 'own'] }, { arms: ['own', 'own', 'own', ''] }, { arms: ['tail#ffffff', 'own', '', ''] }, { arms: ['saw<b>', 'own', '', ''] }, { arms: [1, 2, 3, 4] }]) expect(readLimbs(bad)).toBeUndefined()
    // Somebody else can have both of them off anybody
    expect(readLimbs({ arms: ['', '', '', ''] })).toEqual({ arms: ['', '', '', ''] }); expect(readLimbs({ arms: ['own', 'own', '', ''], out: true })?.out).toBe(true)
    expect(readLimbs({ arms: ['own', 'own', '', ''], head: '<b>', crawl: { id: 'a', at: [1, NaN, 0], turn: [0, 0, 0, 1] }, on: 99 })).toEqual({ arms: ['own', 'own', '', ''] })
    const at = [0, 1, 0]; expect(readPlay({ kind: 'limb', what: 'off', at, aim: [0, 1, 0] })).not.toBeNull(); expect(readPlay({ kind: 'limb', what: 'eaten', at, aim: at })).toBeNull(); expect(readPlay({ kind: 'slap', going: [99, 0, 0] })).toBeNull(); expect(readPlay({ kind: 'grab', id: 'a', hand: 5 })).not.toBeNull(); expect(readPlay({ kind: 'grab', id: 'a', hand: 6 })).toBeNull()
    expect(readPlay({ kind: 'trophies', hung: [{ hook: 9, limb: 'saw', by: '' }] })).toBeNull(); expect(readPlay({ kind: 'trophies', hung: [{ hook: 1, limb: 'saw', by: 'Dave', extra: 1 }, { hook: 2, limb: 'arm', by: '' }] })).toEqual({ kind: 'trophies', hung: [{ hook: 1, limb: 'saw', by: 'Dave' }] })
    expect(readThing({ id: 'a', kind: 'noggin', at, turn: [0, 0, 0, 1], going: at, spin: at, who: 'x y' })).not.toHaveProperty('who')
  })
})

describe('the wall in the lobby', () => {
  test('a hook takes one thing, and keeps it', () => { expect(HOOKS.length).toBe(HOOK_COUNT); expect(trophies.hang({ hook: 2, limb: 'saw', by: 'Dave' })).toBe(true); expect(trophies.hang({ hook: 2, limb: 'glove', by: 'Eve' })).toBe(false); expect(trophies.nearest(HOOKS[2], 0.36)).toBe(-1); expect(trophies.nearest(HOOKS[3], 0.36)).toBe(3); expect(trophies.hang({ hook: 77, limb: 'saw', by: '' })).toBe(false) })
  test('monsters only', () => { expect(canHang('hook')).toBe(true); expect(canHang('arm')).toBe(false); expect(canHang('brick')).toBe(false) })
  test('is on a wall, with nothing stood in front of it, and can be reached', () => {
    for (const h of HOOKS) { expect(cargoContact(new Vector3(h.x, h.y, h.z + 0.08))).not.toBeNull(); const stand = new Vector3(h.x, 0.5, h.z - 0.8); expect(cargoContact(stand)).toBeNull(); expect(cargoFloor(stand)).toBe(0); expect(h.y).toBeLessThan(1.7) }
    for (const l of LOCKERS) expect(Math.abs(l.x - BOARD.x) > BOARD.wide / 2 + 0.3 || Math.abs(l.z - BOARD.z) > 1.4).toBe(true)
    for (const p of PROPS) expect(Math.abs(p.x - BOARD.x) > BOARD.wide / 2 + p.w / 2 || Math.abs(p.z - BOARD.z) > 1.4).toBe(true)
  })
})
test('spare hands follow the real ones, lower down and further out', () => { const hand = new Vector3(0.3, 0.9, -0.5); extraHand(3, hand, EYES, 0, out); expect(out.x).toBeGreaterThan(hand.x); expect(out.y).toBeLessThan(hand.y); extraHand(2, null, EYES, 0, out); expect(out.x).toBeLessThan(-0.3) })
test('what comes out lands, dries, and is gone', () => { limbBlood.ground = { contact: () => null, floor: () => 0 }; limbBlood.snap(new Vector3(0, 0.6, 0), SIDE); expect(limbBlood.drops.length).toBeGreaterThan(30); for (let i = 0; i < 180; i++) limbBlood.step(1 / 60); expect(limbBlood.drops.length).toBe(0); expect(limbBlood.marks.length).toBeGreaterThan(2); for (let i = 0; i < 60 * 75; i++) limbBlood.step(1 / 60); expect(limbBlood.marks.length).toBe(0) })
