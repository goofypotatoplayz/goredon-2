import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { readHunt, Victim, type Maul } from '@/lib/btm'
import { targets, type PartShape } from '@/lib/duel'
import { groundOf } from '@/lib/ground'
import { HEAD_SECONDS, HeadClock } from '@/lib/headClock'
import { flies, glide, WINGS } from '@/lib/knightFlight'
import { limbBlood } from '@/lib/limbBlood'
import { along, ARM_OF, Assault, hurts, people, REACHES, touched } from '@/lib/limbFight'
import { limbs } from '@/lib/limbs'
import { headOff, plugIn, ripOff, robbed, sweep, takeOff, tidyUp } from '@/lib/limbWork'
import { loose } from '@/lib/loose'
import { pickUp } from '@/lib/looseWork'
import { mallRun } from '@/lib/mallRun'
import { pushed } from '@/lib/moved'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { readPlay } from '@/lib/playNews'

const EYES = new Vector3(0, 1.6, 0), AHEAD = new Quaternion(), SIDE = new Vector3(1, 0, 0), AWAY = new Vector3(0, 1, 2)
const tracker = (position: [number, number, number]) => ({ position, rotation: [0, 0, 0, 1] as [number, number, number, number], visible: true })
const somebody = (id: string, z: number, more: Partial<NetworkPlayer> = {}) => { const p = { id, username: id, map: 'ship', color: '#ffffff', head: tracker([0, 1.6, z]), leftHand: tracker([-0.3, 1.2, z]), rightHand: tracker([0.3, 1.2, z]), ...more } as NetworkPlayer; vrMultiplayer.players.set(id, p); targets.set(id, [{ part: 'head', a: new Vector3(0, 1.6, z), b: new Vector3(0, 1.6, z), r: 0.25 }, { part: 'chest', a: new Vector3(0, 1.1, z), b: new Vector3(0, 1.3, z), r: 0.24 }] satisfies PartShape[]); return p }
beforeEach(() => { loose.empty(); limbs.whole(); limbs.here = true; limbs.outUntil = 0; robbed.clear(); limbBlood.clear(); mallRun.gone = [0, 0] })
afterEach(() => { for (const id of ['zed', 'ann']) { vrMultiplayer.players.delete(id); targets.delete(id) } })

describe('six seconds without a head', () => {
  const run = (clock: HeadClock, seconds: number, off = true, dt = 1 / 90) => { const news: string[] = []; for (let t = 0; t < seconds - 1e-9; t += dt) { const n = clock.step(dt, off); if (n) news.push(n) } return news }
  test('is six seconds, and it only goes off once', () => {
    const clock = new HeadClock(); expect(HEAD_SECONDS).toBe(6); expect(run(clock, 5.9)).not.toContain('out'); expect(run(clock, 0.2)).toContain('out'); expect(run(clock, 5)).toEqual([])
  })
  test('it beats, and quicker as it goes', () => {
    const clock = new HeadClock(), at: number[] = []; for (let t = 0; t < 5.95; t += 1 / 90) if (clock.step(1 / 90, true) === 'beat') at.push(t)
    const gaps = at.slice(1).map((t, i) => t - at[i]); expect(at[0]).toBe(0); expect(at.length).toBeGreaterThan(7); expect(gaps[0]).toBeGreaterThan(0.85); expect(gaps[gaps.length - 1]).toBeLessThan(0.5); gaps.slice(1).forEach((g, i) => expect(g).toBeLessThan(gaps[i] + 0.02))
  })
  test('gets darker the whole way down', () => { const clock = new HeadClock(); let was = 0; expect(clock.dark).toBe(0); for (let i = 0; i < 59; i++) { run(clock, 0.1, true, 0.1); expect(clock.dark).toBeGreaterThan(was); was = clock.dark } expect(was).toBeGreaterThan(0.95) })
  test('back on in time stops it, and the next one starts from the top', () => { const clock = new HeadClock(); run(clock, 5.5); expect(run(clock, 3, false)).toEqual([]); expect(clock.dark).toBe(0); expect(run(clock, 5.8)).not.toContain('out') })
})

describe('coming apart', () => {
  test('somebody else can have both arms, and it only ever makes one of each', () => {
    const a = takeOff(0, EYES, AHEAD, SIDE, null, AWAY)!, b = takeOff(1, EYES, AHEAD, SIDE, null, AWAY)!; expect(a && b).toBeTruthy(); expect(limbs.gone).toBe(3); expect(takeOff(1, EYES, AHEAD, SIDE, null, AWAY)).toBeNull(); expect(loose.things.size).toBe(2)
    expect(headOff(EYES, AHEAD, null, AWAY)).not.toBeNull(); expect(headOff(EYES, AHEAD, null, AWAY)).toBeNull(); expect([...loose.things.values()].filter(t => t.kind === 'noggin').length).toBe(1)
    tidyUp(true); expect(loose.things.size).toBe(0); expect(limbs.gone).toBe(0); expect(limbs.head).toBeNull()
  })
})

describe('what they do to people', () => {
  test('a wrist will not cut anybody twice in the same breath, nor say the same thing twice', () => { const a = new Assault(); expect(a.hit('zed', 'saw', 1, 0, 1)).toBe(true); expect(a.hit('zed', 'saw', 1, 500, 1)).toBe(false); expect(a.hit('zed', 'saw', 2, 40, 1)).toBe(false); expect(a.hit('zed', 'saw', 2, 140, 1)).toBe(true); expect(a.hit('zed', 'saw', 3, 900, REACHES.saw + 3)).toBe(false) })
  test('every one of them is the end of a player, sooner or later, and of a monster, later', () => {
    for (const kind of ['saw', 'claw', 'shotgun', 'hook', 'glove'] as const) { const near = hurts(kind, 1, false), big = hurts(kind, 1, true); expect(near).toBeGreaterThanOrEqual(25); expect(big).toBeGreaterThan(0); expect(big).toBeLessThan(near / 2) }
    expect(hurts('shotgun', 3, false)).toBeGreaterThanOrEqual(100); expect(hurts('shotgun', 22, false)).toBeLessThan(50); expect(hurts('claw', 4, false)).toBeGreaterThanOrEqual(100)
  })
  test('whoever is in the way, on this map, and not through a wall', () => {
    const open = { contact: () => null, floor: () => 0 }, wall = { contact: (at: Vector3) => at.z < -2 && at.z > -2.4 ? new Vector3(0, 0, 1) : null, floor: () => 0 }, aim = new Vector3(0, 0, -1), from = new Vector3(0, 1.2, 0)
    somebody('zed', -4); somebody('ann', -3, { map: 'cargo' }); expect(along('ship', open, from, aim, 11)?.them.id).toBe('zed'); expect(along('ship', wall, from, aim, 11)).toBeNull(); expect(along('ship', open, from, aim, 3)).toBeNull(); expect(along('ship', open, from, new Vector3(1, 0, 0), 11)).toBeNull()
    expect(touched('ship', new Vector3(0, 1.2, -3.7), 0.2).map(p => p.id)).toEqual(['zed'])
  })
  test('nobody who is already in bits', () => { somebody('zed', -2, { limbs: { arms: ['own', 'own', '', ''], out: true } }); expect(people('ship')).toEqual([]) })
  test('the ones it says come off are all something to wear', () => { expect(ARM_OF.subject09?.kind).toBe('saw'); expect(ARM_OF.gunner?.kind).toBe('shotgun'); expect(ARM_OF.gantry?.kind).toBe('claw'); expect(ARM_OF.enforcer?.kind).toBe('hook') })
  test('packets', () => {
    for (const old of [{ kind: 'yank', what: 'left-arm', hand: 1, off: true }, { kind: 'yours', id: 'a', hand: 1 }]) expect(readPlay(old)).toBeNull(); expect(readPlay({ kind: 'armed', with: 'saw', n: 4, at: [0, 1, 0], aim: [0, 0, -1] })).not.toBeNull(); expect(readPlay({ kind: 'undone', head: [0, 1, 0], aim: [0, 1, 0], by: 'Zed' })).not.toBeNull()
    for (const bad of [{ kind: 'yank', what: 'belly', hand: 1 }, /** Nobody can have anybody's head off them, even from an old copy of the game */ { kind: 'yank', what: 'head', hand: 1 }, { kind: 'armed', with: 'arm', n: 1, at: [0, 0, 0], aim: [0, 0, 0] }, { kind: 'armed', with: 'saw', n: 1, at: [0, NaN, 0], aim: [0, 0, 0] }, { kind: 'undone', aim: [0, 1, 0], by: 'x' }, { kind: 'robbed', what: 'goose', life: 1 }, { kind: 'yours', id: '<b>', hand: 0 }]) expect(readPlay(bad)).toBeNull()
  })
})

describe('the Monster, and what it can still do about it', () => {
  const maul = (act: Maul['act'], limb: Maul['limb'], n: number, strain = 1): Maul => ({ n, match: 1, act, limb, hand: 0, strain })
  test('with somebody counting, a head off is not the end of anybody', () => {
    const v = new Victim(); v.take(maul('hold', 'head', 1), 0, 1); expect(v.take(maul('rip', 'head', 2), 400, 1, { clock: true })).toBe('ripped'); expect(v.dead).toBe(false); expect(v.torn).toBe(0)
    const w = new Victim(); w.take(maul('hold', 'head', 1), 0, 1); expect(w.take(maul('rip', 'head', 2), 400, 1)).toBe('ripped'); expect(w.dead).toBe(true)
  })
  test('an arm that has been put back can be had off again', () => { const v = new Victim(); let n = 0; const pull = (from: number) => { let got = 'nothing'; for (let t = from; t < from + 2500 && got !== 'torn'; t += 100) got = v.take(maul(t - from > 2000 ? 'tear' : 'hold', 'left-arm', ++n), t, 1); return got }; expect(pull(0)).toBe('torn'); v.mend('left-arm'); expect(v.torn).toBe(0); expect(pull(6000)).toBe('torn') })
  test('everybody hears which arms it has not got', () => { expect(readHunt({ match: 1, lacks: 2, aloft: true })).toMatchObject({ lacks: 2, aloft: true }); expect(readHunt({ match: 1, lacks: 9 })).not.toHaveProperty('lacks') })
})

describe('keeping it tidy', () => {
  test('somebody who has gone takes their bits with them, and leaves everybody else\'s', () => {
    const at = [0, 1, 0] as [number, number, number], turn = [0, 0, 0, 1] as [number, number, number, number]; loose.add({ id: 'a', kind: 'arm', at, turn, going: at, spin: at, who: 'zed' }); loose.add({ id: 'b', kind: 'noggin', at, turn, going: at, spin: at, who: 'zed' }); loose.add({ id: 'c', kind: 'arm', at, turn, going: at, spin: at, who: 'ann' }); loose.add({ id: 'd', kind: 'saw', at, turn, going: at, spin: at })
    sweep(id => id === 'ann'); expect([...loose.things.keys()].sort()).toEqual(['c', 'd']); sweep(id => id === 'ann'); expect(loose.things.size).toBe(2)
  })
  test('two arms and two legs to a life, each of them once, out of anything in the hold', () => {
    const turn = new Quaternion(); for (const limb of [0, 1, 2, 3]) { const t = ripOff('robot', 3, limb, EYES, turn, 0)!; expect(t.kind).toBe(limb > 1 ? 'longleg' : 'longarm'); expect(ripOff('robot', 3, limb, EYES, turn, 0)).toBeNull() }
    expect(robbed.of('robot', 3)).toBe(15); expect(robbed.of('robot', 4)).toBe(0); expect(robbed.of('mimic', 3)).toBe(0); expect(ripOff('robot', 4, 1, EYES, turn, 0)).not.toBeNull()
    expect(readPlay({ kind: 'robbed', what: 'robot', life: 2, limb: 3 })).not.toBeNull(); expect(readPlay({ kind: 'robbed', what: 'robot', life: 2, limb: 4 })).toBeNull()
  })
  test('somebody\'s own arm, plugged back in, never pushes them about', () => {
    pushed.by.set(0, 0, 0); pushed.launch = null; const arm = takeOff(0, EYES, AHEAD, SIDE, 1)!, hand = { at: EYES.clone(), turn: AHEAD }
    for (let i = 0; i < 120; i++) { hand.at.set(Math.sin(i) * 0.3, 1.2 + Math.cos(i * 1.7) * 0.4, 0); loose.step(1 / 90, groundOf('ship'), () => hand, () => {}) }
    expect(pushed.by.lengthSq()).toBe(0); expect(pushed.launch).toBeNull(); pickUp(arm, 1); expect(plugIn(arm, 0, EYES, SIDE)).toBe(true); expect(loose.things.size).toBe(0)
  })
})

describe('out of an open shoulder', () => {
  test('it never stops, it comes with the heart, and it slows down', () => {
    const many = (open: number, seconds: number) => { let owed = 0, n = 0; for (let t = 0; t < seconds; t += 1 / 72) { const was = limbBlood.drops.length; owed = limbBlood.stream(EYES, SIDE, 1 / 72, open + t, owed); n += limbBlood.drops.length - was; limbBlood.drops.length = 0 } return n }
    const early = many(0, 3), late = many(60, 3); expect(early).toBeGreaterThan(80); expect(late).toBeGreaterThan(40); expect(late).toBeLessThan(early)
  })
  test('up the walls as well as over the floor', () => {
    limbBlood.ground = { contact: at => at.x > 0.8 ? new Vector3(-1, 0, 0) : null, floor: () => 0 }
    for (let i = 0; i < 240; i++) { limbBlood.stream(new Vector3(0, 1.4, 0), SIDE, 1 / 72, i / 72, 0.5); limbBlood.step(1 / 72) }
    const up = new Vector3(), walls = limbBlood.marks.filter(m => Math.abs(up.set(0, 1, 0).applyQuaternion(m.turn).x) > 0.9), floors = limbBlood.marks.filter(m => up.set(0, 1, 0).applyQuaternion(m.turn).y > 0.9)
    expect(walls.length).toBeGreaterThan(0); expect(floors.length).toBeGreaterThan(0); for (const m of walls) { expect(m.at.x).toBeLessThan(0.82); expect(m.at.x).toBeGreaterThan(0.6) } limbBlood.ground = null
  })
})

describe('the Royal Knight, on the wing', () => {
  const fly = (look: Vector3, seconds: number, going = new Vector3(), up = 4) => { for (let t = 0; t < seconds; t += 1 / 90) glide(going, look, 1 / 90, up); return going }
  test('only him', () => { expect(flies('guard')).toBe(true); expect(flies('peanut')).toBe(false); expect(flies(null)).toBe(false) })
  test('goes exactly where he is looking, at a steady pace', () => { for (const look of [new Vector3(0, 0, -1), new Vector3(1, 1, 0).normalize(), new Vector3(0.2, -0.7, 0.4).normalize()]) { const going = fly(look, 3); expect(going.length()).toBeCloseTo(WINGS.speed, 1); expect(going.clone().normalize().distanceTo(look)).toBeLessThan(0.01) } })
  test('gets there gently, and catches himself out of a fall', () => { const look = new Vector3(0, 0, -1); expect(fly(look, 1 / 90).length()).toBeLessThan(1); const caught = fly(look, 0.8, new Vector3(0, -14, 0)); expect(caught.y).toBeGreaterThan(-0.4) })
  test('there is a top to it', () => { expect(fly(new Vector3(0, 1, 0), 3, new Vector3(), WINGS.most).y).toBeCloseTo(0, 1) })
})
