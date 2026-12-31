import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { Anchor, LEAST_SWING, Swing, throwReach, throwSpeed } from '../src/lib/anchor'
import { BEAST_IDS, beastOpen, BEASTS, readBeast } from '../src/lib/beasts'
import { readShapes } from '../src/lib/beastShapes'
import { COUNTDOWN, NO_MATCH, outcome, readMatch, Referee, startMatch, tally, type Vote } from '../src/lib/btm'
import { COSMETIC_PRICES, type SavedProfile } from '../src/lib/cosmetics'
import { beastOf, buyLevels, costTo, earnedBy, levelOf, oldLevelAt, opensBetween, priceOf, rankOf, TOP_LEVEL } from '../src/lib/levels'
import { BEND, BENDS } from '../src/lib/voice'

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const STARTING_DNA = 550
const save = (more: Partial<SavedProfile>) => ({ coins: STARTING_DNA, ...more }) as SavedProfile

describe('levelling up', () => {
  test('is bought, and the first few cost next to nothing', () => {
    expect(priceOf(1)).toBe(10); expect(costTo(1, 5)).toBeLessThan(60); expect(levelOf(save({}))).toBe(1)
    const after = buyLevels(save({ coins: 100 }), 1); expect(after.level).toBe(2); expect(after.coins).toBe(90)
    let was = 0; for (let level = 1; level < TOP_LEVEL; level++) { expect(priceOf(level)).toBeGreaterThan(was); was = priceOf(level) }
  })
  test('ten at once costs what ten one at a time does', () => {
    let slow = save({ coins: 9000, level: 1 }); for (let i = 0; i < 10; i++) slow = buyLevels(slow, 1)
    expect(buyLevels(save({ coins: 9000, level: 1 }), 10)).toEqual(slow); expect(slow.level).toBe(11); expect(rankOf(1, 50)).toEqual({ level: 1, price: 10, many: 10, manyPrice: costTo(1, 11), coins: 50, share: 1 })
  })
  test('nobody goes into debt over it, and there is a top', () => {
    expect(() => buyLevels(save({ coins: 9 }), 1)).toThrow('1 more DNA'); expect(() => buyLevels(save({ coins: 1e6, level: TOP_LEVEL }), 1)).toThrow()
    const last = buyLevels(save({ coins: 1e6, level: TOP_LEVEL - 3 }), 10); expect(last.level).toBe(TOP_LEVEL); expect(1e6 - last.coins).toBe(costTo(TOP_LEVEL - 3, TOP_LEVEL)); expect(rankOf(TOP_LEVEL, 5).price).toBe(0)
    for (const bad of [Number.NaN, -4, 0.2]) expect(buyLevels(save({ coins: 500 }), bad).level).toBe(2)
  })
  test('whatever anybody had from before is still theirs', () => {
    expect(levelOf(save({ earned: 40 }))).toBe(2); expect(levelOf(save({ earned: 4000 }))).toBe(oldLevelAt(4000)); expect(levelOf(save({ earned: 4000, level: 3 }))).toBe(3)
    expect(buyLevels(save({ coins: 2000, earned: 4000 }), 1).level).toBe(oldLevelAt(4000) + 1)
    expect(earnedBy(save({}))).toBe(0); expect(earnedBy(save({ coins: STARTING_DNA + 300 }))).toBe(300); expect(earnedBy(save({ coins: 10, earned: 900 }))).toBe(900); expect(earnedBy(save({ earned: Number.NaN }))).toBe(0); expect(earnedBy(undefined)).toBe(0); expect(Object.values(COSMETIC_PRICES).every(Number.isFinite)).toBe(true)
  })
})

describe('choosing a Monster', () => {
  test('one from the start, and another every twenty levels', () => {
    expect(BEAST_IDS.map(id => BEASTS[id].level).sort((a, b) => a - b)).toEqual([1, 20, 40, 60, 80, 100, 120, 140, 160, 180]); expect(BEASTS.gantry.level).toBe(80); expect(BEASTS.gunner.level).toBe(100); expect(beastOpen('gantry', 79)).toBe(false); expect(beastOpen('gunner', 99)).toBe(false); expect(beastOpen('gunner', TOP_LEVEL)).toBe(true); expect(readBeast('jackpot')).toBe('gantry')
    expect(BEAST_IDS.filter(id => beastOpen(id, 1))).toEqual(['peanut']); expect(beastOpen('subject09', 119)).toBe(false); expect(beastOpen('subject09', 120)).toBe(true); expect(beastOpen('enforcer', 139)).toBe(false); expect(beastOpen('enforcer', TOP_LEVEL)).toBe(true); expect(beastOpen('outlaw', 159)).toBe(false); expect(beastOpen('outlaw', 160)).toBe(true); expect(beastOpen('molten', 19)).toBe(false); expect(beastOpen('molten', 20)).toBe(true); expect(beastOpen('coil', 59)).toBe(false); expect(beastOpen('coil', 60)).toBe(true); expect(beastOpen('dredge', 39)).toBe(false); expect(beastOpen('dredge', 40)).toBe(true); expect(opensBetween(39, 40).map(b => b.name)).toEqual(['Dredge']); expect(opensBetween(40, 41)).toEqual([])
  })
  test('nobody gets Dredge by editing their save', () => {
    expect(beastOf(save({ monster: 'dredge' }))).toBe('peanut'); expect(beastOf(save({ monster: 'dredge', level: 40 }))).toBe('dredge'); expect(beastOf(save({ monster: 'molten' }))).toBe('peanut'); expect(beastOf(save({ monster: 'molten', level: 20 }))).toBe('molten'); expect(beastOf(save({ monster: 'coil', level: 59 }))).toBe('peanut'); expect(beastOf(save({ monster: 'coil', level: 60 }))).toBe('coil'); expect(readBeast('a horse')).toBe('peanut'); expect(readBeast(undefined)).toBe('peanut')
  })
  test('Dredge is bigger and faster than anybody', () => { for (const id of ['peanut', 'molten'] as const) { expect(BEASTS.dredge.size).toBeGreaterThan(BEASTS[id].size); expect(BEASTS.dredge.speed).toBeGreaterThan(BEASTS[id].speed) } })
  test('whoever is drawn turns into the one they had on', () => {
    const picked = { a: 'dredge', b: 'molten', c: 'peanut' } as const
    for (let seed = 1; seed < 40; seed++) { const m = startMatch(['a', 'b', 'c'], 1, dice(seed * 7919), 'liner', id => picked[id as 'a']); expect(m.beast).toBe(picked[m.monster as 'a']) }
  })
  for (const id of ['molten', 'dredge'] as const) test(`${BEASTS[id].name} is all there, and none of it is nonsense`, async () => {
    const parts = readShapes(await Bun.file(`public/models/btm/${id}.bin`).arrayBuffer()); let corners = 0
    for (const [name, pieces] of Object.entries(parts)) for (const { skin, shape } of pieces!) { const at = shape.getAttribute('position'), n = at.count; corners += n; expect({ name, skin, sound: (at.array as Float32Array).every(v => Number.isFinite(v) && Math.abs(v) < 3), inside: (shape.index!.array as Uint16Array).every(i => i < n) }).toEqual({ name, skin, sound: true, inside: true }) }
    expect(corners).toBeGreaterThan(8000); if (id === 'dredge') for (const part of ['anchor', 'link', 'winch', 'wrist'] as const) expect(parts[part]?.length).toBeGreaterThan(0)
  })
  test('each has a voice of its own, and none of them is louder than the speakers can take', () => {
    const speak = (kind: keyof typeof BENDS) => {
      const made: { process: (i: Float32Array[][], o: Float32Array[][]) => boolean }[] = []; class Bench { port = {} }
      new Function('AudioWorkletProcessor', 'sampleRate', 'registerProcessor', BEND)(Bench, 48000, (_: string, Kind: new (o: object) => typeof made[0]) => made.push(new Kind({ processorOptions: BENDS[kind] })))
      const out: number[] = []; for (let n = 0; n < 400; n++) { const to = new Float32Array(128); made[0].process([[Float32Array.from({ length: 128 }, (_, i) => 0.7 * Math.sin(2 * Math.PI * 170 * (n * 128 + i) / 48000))]], [[to]]); out.push(...to) } return out
    }
    const heard = (['deep', 'molten', 'drowned', 'sprung', 'torn'] as const).map(speak); for (const out of heard) { expect(Math.max(...out.map(Math.abs))).toBeLessThanOrEqual(1.001); expect(Math.hypot(...out.slice(20000, 30000)) / 100).toBeGreaterThan(0.02) }
    const apart = (a: number[], b: number[]) => a.slice(20000).reduce((sum, v, i) => sum + Math.abs(v - b[i + 20000]), 0) / (a.length - 20000); heard.forEach((a, i) => heard.slice(i + 1).forEach(b => expect(apart(a, b)).toBeGreaterThan(0.02)))
  })
})

describe('the anchor', () => {
  const arm = new Vector3(), open = () => false
  const fly = (swing: Vector3, solid: (at: Vector3) => boolean = open, each?: (at: Vector3) => boolean) => { const a = new Anchor(), news: string[] = []; expect(a.launch(arm, swing)).toBe(true); let far = 0, t = 0; const way = a.aim.clone(); while (a.out && t < 8) { const n = a.step(1 / 72, arm, solid, each); if (n) news.push(n); far = Math.max(far, a.at.length()); t += 1 / 72 } return { far, news, t, way } }
  test('goes the way the arm was going', () => { for (const v of [[0, 0, -3], [2, 1, -1], [-4, 0.5, 0]] as const) { const swing = new Vector3(...v); expect(fly(swing).way.dot(swing.clone().normalize())).toBeCloseTo(1, 5) } })
  test('harder is faster and further', () => { let was = 0; for (const s of [1.5, 3, 5, 8]) { const { far } = fly(new Vector3(0, 0.1, -1).setLength(s)); expect(far).toBeGreaterThan(was + 1); expect(far).toBeLessThanOrEqual(throwReach(s) + 0.01); was = far } expect(throwSpeed(6)).toBeGreaterThan(throwSpeed(3)); expect(throwSpeed(500)).toBe(throwSpeed(10)) })
  test('a wave does not throw it, and nor does a broken controller', () => { const a = new Anchor(); expect(a.launch(arm, new Vector3(0, 0, -LEAST_SWING * 0.9))).toBe(false); expect(a.launch(arm, new Vector3(Number.NaN, 0, 0))).toBe(false); expect(a.out).toBe(false) })
  test('always comes home: off the end of the chain, off a wall, or out of somebody', () => {
    expect(fly(new Vector3(0, 0, -5)).news).toEqual(['end-of-chain', 'home']); const wall = fly(new Vector3(0, 0, -5), at => at.z < -3); expect(wall.news).toEqual(['hit-wall', 'home']); expect(wall.far).toBeLessThan(3.1)
    let hit = 0; const body = fly(new Vector3(0, 0, -5), open, at => at.z < -4 && ++hit === 1); expect(body.news).toEqual(['home']); expect(body.far).toBeLessThan(4.4)
  })
  test('cannot be thrown twice at once', () => { const a = new Anchor(); a.launch(arm, new Vector3(0, 0, -5)); a.step(0.02, arm, open); expect(a.launch(arm, new Vector3(5, 0, 0))).toBe(false) })
  test('reads a swing by where the hand has just been', () => { const s = new Swing(), hand = new Vector3(); expect(s.speed.length()).toBe(0); for (let i = 0; i < 40; i++) { hand.x = i / 72 * 4; s.add(hand, i / 72) } expect(s.speed.x).toBeCloseTo(4, 1); for (let i = 40; i < 60; i++) s.add(hand, i / 72); expect(s.speed.length()).toBeLessThan(0.01) })
})

describe('voting for a map', () => {
  const here = (...ids: string[]) => new Map(ids.map(id => [id, true]))
  const tick = (r: Referee, ids: string[], dt: number, random = Math.random) => r.update(dt, here(...ids), { now: 1000, random })
  test('nothing happens until somebody votes, and then there are ten seconds', () => {
    const r = new Referee(); tick(r, ['a', 'b'], 30); expect(r.match.left).toBe(0); r.vote('a', 'stripmall'); expect(r.match.left).toBe(COUNTDOWN); expect(COUNTDOWN).toBe(10)
    tick(r, ['a', 'b'], 4); r.vote('b', 'mall'); expect(r.match.left).toBeCloseTo(6, 5); expect(tally(r.match.votes)).toMatchObject({ mall: 1, stripmall: 1, silo: 0 })
  })
  test('a vote can be moved, and is only ever counted once', () => { const r = new Referee(); r.vote('a', 'mall'); r.vote('a', 'stripmall'); expect(tally(r.match.votes)).toMatchObject({ mall: 0, stripmall: 1 }); expect(r.vote('a', 'stripmall')).toBe(false) })
  test('the place with the most votes is where everybody goes', () => { const r = new Referee(); for (const [id, to] of [['a', 'stripmall'], ['b', 'stripmall'], ['c', 'mall']] as const) r.vote(id, to); tick(r, ['a', 'b', 'c', 'd'], 10.1); expect(r.match.phase).toBe('hunt'); expect(r.match.venue).toBe('stripmall'); expect(r.match.roster.map(o => o[0]).sort()).toEqual(['a', 'b', 'c', 'd']) })
  test('a tie is an even toss between the ones that tied, and nowhere else', () => {
    const votes: Vote[] = [['a', 'mall'], ['b', 'stripmall']], random = dice(11), count = { mall: 0, stripmall: 0, silo: 0 }; for (let i = 0; i < 4000; i++) count[outcome(votes, random)]++
    expect(count.silo).toBe(0); expect(Math.abs(count.mall / 4000 - 0.5)).toBeLessThan(0.03)
  })
  test('somebody who leaves takes their vote with them, and an empty shop stops the clock', () => { const r = new Referee(); r.vote('a', 'stripmall'); r.vote('b', 'mall'); tick(r, ['b'], 1); expect(tally(r.match.votes)).toMatchObject({ stripmall: 0, mall: 1 }); expect(r.match.left).toBeCloseTo(9, 5); tick(r, ['z'], 1); expect(r.match.votes).toEqual([]); expect(r.match.left).toBe(0) })
  test('every game counts the same votes, and nonsense is thrown out', () => {
    const r = new Referee(); r.vote('a', 'stripmall'); expect(readMatch(JSON.parse(JSON.stringify(r.match)))).toEqual(r.match)
    expect(readMatch({ ...JSON.parse(JSON.stringify(r.match)), votes: [['a', 'stripmall'], ['b', 'the moon'], 7, [1, 'mall']] })?.votes).toEqual([['a', 'stripmall']]); expect(NO_MATCH.votes).toEqual([])
  })
})
