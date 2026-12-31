import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { colossal, colossalContact, collideColossal, MOST_BRICKS, readMini, sizedVoice, SQUEEZE, Squeeze, toNews, type MiniPlay } from '../src/lib/colossal'
import { BOARD, Bricks, HALF, KINDS, PITCH, PLANS, RISE, seatAt, STUDS, type BrickKind, type Seat } from '../src/lib/colossalBricks'
import { game, minced, rideNews, type Someone } from '../src/lib/colossalGame'
import { drive, HOMES, parked, RIDE } from '../src/lib/colossalRides'
import { BIG_SPOTS, ROOM, ROOM_SOLIDS, TINY_SPOTS } from '../src/lib/colossalRoom'
import { readPlay } from '../src/lib/playNews'
import { BENDS } from '../src/lib/voice'

const DT = 1 / 60, flat = new Quaternion(), half = [ROOM.x, ROOM.z, ROOM.up] as const
const world = () => new Bricks(ROOM_SOLIDS, half), lay = (b: Bricks, id: string, kind: BrickKind, set: Seat) => b.add({ id, kind, set })
const settle = (b: Bricks, seconds = 6) => { for (let t = 0; t < seconds; t += DT) for (const one of b.all.values()) b.tumble(one, DT) }

describe('bricks', () => {
  test('click onto the nearest stud, and square up', () => {
    const b = world(), at = seatAt('two-four', [20, 18, 0, 0]); at.x += 0.02; at.z -= 0.025; at.y += 0.03
    expect(b.snap('two-four', at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.3))).toEqual([20, 18, 0, 0])
    expect(b.snap('two-four', at, new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 1.4))).toBeNull(); expect(b.snap('two-two', at.clone().setY(1.2), flat)).toBeNull()
  })
  test('go on top of each other, and not through each other, or off the edge', () => {
    const b = world(); lay(b, 'a', 'two-four', [20, 18, 0, 0]); expect(b.fits('two-two', [22, 18, 0, 0])).toBe(false); expect(b.held('two-two', [22, 18, 1, 0])).toBe(true); expect(b.held('two-two', [30, 18, 1, 0])).toBe(false); expect(b.fits('two-four', [STUDS - 3, 0, 0, 0])).toBe(false)
    expect(b.top('two-two', b.all.get('a')!.at.x, b.all.get('a')!.at.z, 0)?.[2]).toBe(1)
  })
  test('nothing clips onto the sloping half of a slope', () => { const b = world(); lay(b, 's', 'slope', [10, 10, 0, 0]); expect(b.held('two-two', [10, 9, 1, 0])).toBe(true); expect(b.held('two-two', [10, 11, 1, 0])).toBe(false) })
  test('become solid once they are on, with a way through a doorway', () => {
    const b = world(); lay(b, 'd', 'door', [22, 22, 0, 0]); lay(b, 'w', 'two-four', [26, 22, 0, 0]); const { at } = b.all.get('d')!, solid = (x: number, y: number) => b.near(x, at.z).some(s => s.bottom < y && s.top > y && y > BOARD + 0.01 && Math.abs(x - s.x) < s.hx && Math.abs(at.z - s.z) < s.hz)
    expect(solid(at.x, 0.12)).toBe(false); expect(solid(at.x - 0.14, 0.12)).toBe(true); expect(solid(at.x, BOARD + RISE * 3 - 0.01)).toBe(true); expect(solid(b.all.get('w')!.at.x, 0.1)).toBe(true)
  })
  test('a hit takes off what it hit, what that was clipped to, and everything they were holding up', () => {
    const b = world(); for (let l = 0; l < 10; l++) lay(b, `t${l}`, 'two-four', [20, 18, l, 0]); lay(b, 'far', 'two-two', [40, 40, 0, 0]); const at = b.all.get('t2')!.at.clone(), ids = b.broken(at, 0.05)
    expect(ids).toContain('t2'); expect(ids).toContain('t9'); expect(ids).not.toContain('far'); expect(b.all.get('t0')!.set).not.toBeNull()
    b.scatter(ids, at, new Vector3(3, 0, 0), 'me', () => 0.5); const nine = b.all.get('t9')!; expect(nine.set).toBeNull(); expect(b.all.get('t2')!.going.x).toBeGreaterThan(0.5); expect([...b.taken.values()]).not.toContain('t9')
    settle(b, 9); for (const one of b.all.values()) { expect(one.set !== null || one.rest).toBe(true); expect(one.at.y).toBeGreaterThan(0.02); expect(Math.abs(one.at.x)).toBeLessThan(ROOM.x); expect(Number.isFinite(one.at.length())).toBe(true) } expect(nine.at.y).toBeLessThan(0.6)
  })
  test('stop where they land, on the board or on the floor', () => { for (const [x, low] of [[0, BOARD], [2.4, 0]] as const) { const b = world(), one = b.add({ id: 'x', kind: 'two-four', at: new Vector3(x, 0.8, -1), spin: new Vector3(2, 1, 0) }); settle(b, 5); expect(one.rest).toBe(true); expect(one.at.y).toBeGreaterThan(low + 0.03); expect(one.at.y).toBeLessThan(low + 0.2) } })
})

describe('vehicles', () => {
  test('every one of them starts on the board, but for the one that needs an airport, and a car stays on it', () => { for (const h of HOMES.filter(h => h.kind !== 'plane')) { expect(Math.abs(h.x)).toBeLessThan(HALF - 0.1); expect(Math.abs(h.z)).toBeLessThan(HALF - 0.1) } const r = parked(1), b = world(); for (let i = 0; i < 90; i++) drive(r, { go: 1, steer: 0, lift: 0 }, DT, b.near(r.at.x, r.at.z), half); expect(r.at.z).toBeLessThan(HOMES[1].z - 0.4); expect(r.at.y).toBeCloseTo(BOARD, 2); expect(r.speed).toBeLessThanOrEqual(RIDE.car.fast + 1e-6) })
  test('a car stops at a wall', () => { const r = parked(1), b = world(); for (let i = 0; i < 6; i++) for (let l = 0; l < 2; l++) lay(b, `${i}${l}`, 'two-four', [i * 4, 28, l, 0]); for (let i = 0; i < 260; i++) drive(r, { go: 1, steer: 0, lift: 0 }, DT, b.near(r.at.x, r.at.z), half); expect(r.at.z).toBeGreaterThan(30 * PITCH - HALF) })
  test('a helicopter goes up once it is turning, stays indoors, and comes down when it is left', () => {
    const r = parked(2), b = world(); drive(r, { go: 0, steer: 0, lift: 1 }, DT, [], half); expect(r.at.y).toBeCloseTo(BOARD, 2); for (let i = 0; i < 1500; i++) drive(r, { go: 1, steer: 0, lift: 1 }, DT, b.near(r.at.x, r.at.z), half); expect(r.at.y).toBeGreaterThan(2); expect(r.at.y).toBeLessThan(ROOM.up); expect(Math.abs(r.at.x)).toBeLessThan(ROOM.x)
    for (let i = 0; i < 1200; i++) drive(r, null, DT, b.near(r.at.x, r.at.z), half); expect(r.climb).toBe(0); expect(r.rotor).toBe(0)
  })
})

const someone = (id: string, more: Partial<Someone> = {}): Someone => ({ id, map: 'colossal', color: '#ff0000', head: { position: [0, 0.85, 1], rotation: [0, 0, 0, 1] }, leftHand: { position: [0, 0, 0] }, rightHand: { position: [0, 0, 0] }, ...more })
describe('people', () => {
  let players: Map<string, Someone>, sent: MiniPlay[], said: string[], stop = () => {}; const HEAD = new Vector3(0, 0.135, 0.4), FEET = new Vector3(0, BOARD, 0.4); let now = 10_000
  const step = (seconds: number, stick = null as Parameters<typeof game.step>[3]) => { for (let t = 0; t < seconds; t += DT) { now += DT * 1000; game.step(DT, now, { head: HEAD, feet: FEET }, stick) } }, kinds = () => sent.map(p => p.kind), small = () => { colossal.resize(true, now); now += 5000 }
  beforeEach(() => { players = new Map([['me', someone('me')], ['big', someone('big')]]); sent = []; said = []; now = 10_000; stop = game.start('me', players, play => { sent.push(play) }, { click() {}, clack() {}, land() {}, burst() {}, piece() {}, boom() {}, say: how => { said.push(how) } }) })
  afterEach(() => stop())
  test('being small makes the room ten times bigger, and nobody any smaller', () => {
    small(); expect(colossal.K).toBe(10); const at = new Vector3(0, 0.5, 0), was = at.clone(); at.z = -300; collideColossal(at, was, new Vector3(0, 0, -50), 1); expect(at.z).toBeGreaterThan(-ROOM.z * 10); expect(colossalContact(new Vector3(0, 0.45, 0))).not.toBeNull(); expect(colossalContact(new Vector3(0, 3, 0))).toBeNull()
  })
  test('starting places are clear of the furniture', () => { for (const [x, z] of BIG_SPOTS) expect(ROOM_SOLIDS.some(s => s.top > 0.1 && Math.abs(x - s.x) < s.hx + 0.2 && Math.abs(z - s.z) < s.hz + 0.2)).toBe(false); for (const [x, z] of TINY_SPOTS) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(HALF - 0.05) })
  test('a brick dropped on somebody small by their own game, or anybody else\'s, is the end of them', () => {
    small(); colossal.bricks.add({ id: 'mine', kind: 'two-four', at: new Vector3(0, 0.9, 0.4), by: 'me' }); step(1); expect(said).toEqual(['flat']); expect(colossal.tiny).toBe(false); expect(kinds()).toContain('mini-burst')
    small(); let y = 0.9, v = 0; const at = (): [number, number, number] => [0, y, 0.4]; game.hear('big', { kind: 'bricks', list: [{ id: 'theirs', kind: 'two-four', tint: 0, at: at(), turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0] }] }, now, HEAD)
    for (let i = 0; i < 10; i++) { v += 9.81 * 0.08; y = Math.max(BOARD + 0.048, y - v * 0.08); step(0.08); game.hear('big', { kind: 'brick-moves', list: [['theirs', ...at(), 0, 0, 0, 1, v]] }, now, HEAD) } step(0.1); expect(said).toEqual(['flat', 'flat'])
  })
  test('even when the news of it is late, and all turns up at once, on a machine that can barely draw', () => {
    small(); const news = (y: number, fast: number) => game.hear('big', { kind: 'brick-moves', list: [['slow', 0, y, 0.4, 0, 0, 0, 1, fast]] }, now, HEAD), rest = (y: number, rest: boolean) => game.hear('big', { kind: 'bricks', list: [{ id: 'slow', kind: 'two-four', tint: 0, at: [0, y, 0.4], turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0], ...(rest && { rest: true }) }] }, now, HEAD)
    rest(0.9, false); step(0.4); news(0.85, 0.9); step(0.5); expect(said).toEqual([]); news(BOARD + 0.05, 3.9); rest(BOARD + 0.048, true); step(DT); expect(said).toEqual(['flat'])
    small(); colossal.bricks.add({ id: 'own', kind: 'two-four', at: new Vector3(0, 0.9, 0.4), by: 'me' }); for (let i = 0; i < 12; i++) { now += 100; game.step(0.1, now, { head: HEAD, feet: FEET }, null) } expect(said).toEqual(['flat', 'flat'])
  })
  test('one lying still, or put down gently, is not; and nor is any of it to somebody big', () => { small(); colossal.bricks.add({ id: 'low', kind: 'two-two', at: new Vector3(0.05, 0.11, 0.4), by: 'me' }); step(1.5); expect(said).toEqual([]); colossal.resize(false, now); colossal.bricks.add({ id: 'high', kind: 'two-four', at: new Vector3(0, 0.9, 0.4), by: 'me' }); step(1); expect(said).toEqual([]) })
  test('only whoever has hold of them can squeeze them', () => {
    small(); players.set('other', someone('other')); game.hear('big', { kind: 'mini-crush', who: 'me' }, now, HEAD); expect(said).toEqual([]); game.hear('big', { kind: 'mini-grab', who: 'me', hand: 1, on: true }, now, HEAD); expect(colossal.by).toEqual({ who: 'big', hand: 1 })
    game.hear('big', { kind: 'mini-crush', who: 'me' }, now, HEAD); expect(said).toHaveLength(1)
  })
  test('nobody has anything off anybody they have got hold of, whatever their game says', () => {
    small(); game.hear('big', { kind: 'mini-grab', who: 'me', hand: 1, on: true }, now, HEAD)
    for (const limb of ['left-arm', 'right-arm', 'head']) { for (const kind of ['mini-pull', 'mini-rip']) { const play = readPlay({ kind, who: 'me', hand: 0, limb, strain: 1, at: [0, 0, 0], aim: [0, 1, 0] }); expect(play).toBeNull() } }
    step(2); expect(said).toEqual([]); expect(minced().torn).toBe(0); expect('pulling' in game).toBe(false)
  })
  test('somebody who is the same size cannot be picked up, or do any picking up', () => { game.hear('big', { kind: 'mini-grab', who: 'me', hand: 1, on: true }, now, HEAD); expect(colossal.by).toBeNull(); expect(sent.at(-1)).toEqual({ kind: 'mini-grab', who: 'me', hand: 1, on: false }); small(); players.set('big', someone('big', { tiny: true })); game.hear('big', { kind: 'mini-grab', who: 'me', hand: 1, on: true }, now, HEAD); expect(colossal.by).toBeNull() })
  test('let go of when whoever had them has gone', () => { small(); game.hear('big', { kind: 'mini-grab', who: 'me', hand: 0, on: true }, now, HEAD); players.delete('big'); step(0.1); expect(colossal.by).toBeNull(); expect(colossal.out).not.toBeNull() })
  test('three seconds of both grips, and not a moment less', () => { const s = new Squeeze(); let done = 0; for (let t = 0; t < SQUEEZE - 0.05; t += DT) if (s.step(true, DT)) done++; expect(done).toBe(0); s.step(false, DT); expect(s.share).toBe(0); for (let t = 0; t < SQUEEZE + 1; t += DT) if (s.step(true, DT)) done++; expect(done).toBe(1) })
  test('a giant squeezing hard enough says so once', () => {
    players.set('wee', someone('wee', { tiny: true, head: { position: [0, 1.35, 4], rotation: [0, 0, 0, 1] } })); expect(game.near(new Vector3(0.05, 0.12, 0.42), 0.13)?.id).toBe('wee'); game.grab('wee', 1); expect(game.near(new Vector3(0, 0.12, 0.4), 0.13)).toBeNull()
    let crushed = 0; for (let i = 0; i < 200; i++) if (game.crush(true, DT, now += 17)) crushed++; expect(crushed).toBe(1)
    players.get('wee')!.tiny = undefined; step(0.05); expect(colossal.has).toBeNull()
  })
  test('a hand through a vehicle does for everybody in it, and it comes back', () => {
    small(); expect(game.board(0, now)).toBe(true); players.set('wee', someone('wee', { tiny: true, cart: { id: 'mini-0', seat: 0 } })); game.hear('big', { kind: 'mini-boom', which: 0 }, now, HEAD); expect(said).toEqual(['boom']); expect(colossal.rides[0].gone).toBeGreaterThan(now); step(RIDE.back + 0.1); expect(colossal.rides[0].gone).toBe(0)
    small(); expect(game.board(0, now)).toBe(true); expect(colossal.ride).toEqual({ which: 0, seat: 1 }); colossal.resize(false, now); expect(game.swat(colossal.rides[1].at.clone().setY(0.1), 0.2, now, HEAD)).toBe(false); expect(game.swat(colossal.rides[1].at.clone().setY(0.1), 2, now, HEAD)).toBe(true)
  })
  test('two bricks in one place: both games keep the same one', () => {
    const news = (id: string): MiniPlay => ({ kind: 'bricks', list: [toNews(new Bricks().add({ id, kind: 'two-two', set: [8, 8, 0, 0] }))] }), kept = () => [...colossal.bricks.all.values()].filter(b => b.set).map(b => b.id)
    game.hear('big', news('b'), now, HEAD); game.hear('big', news('a'), now, HEAD); expect(kept()).toEqual(['a']); colossal.bricks.clear(); game.hear('big', news('a'), now, HEAD); game.hear('big', news('b'), now, HEAD); expect(kept()).toEqual(['a']); expect(colossal.bricks.all.size).toBe(2)
  })
  test('somebody new is told about all of it, by one person', () => { for (let i = 0; i < 30; i++) colossal.bricks.add({ id: `b${String(i).padStart(2, '0')}`, kind: 'two-two', set: [(i % 10) * 2, Math.floor(i / 10) * 2, 0, 0] }); game.hear('zed', { kind: 'bricks-please' }, now, HEAD); expect(sent).toEqual([]); players.delete('big'); game.hear('zed', { kind: 'bricks-please' }, now, HEAD); expect(sent.filter(p => p.kind === 'bricks').flatMap(p => p.kind === 'bricks' ? p.list : []).length).toBe(30); expect(kinds().filter(k => k === 'mini-ride').length).toBe(HOMES.length) })
  test('there is a limit', () => { for (let i = 0; i < MOST_BRICKS + 20; i++) game.make('two-two', i, now + i); expect(colossal.bricks.all.size).toBe(MOST_BRICKS) })
})

describe('news', () => {
  test('everything that gets sent can be read at the other end', () => {
    const b = new Bricks().add({ id: 'me:1:x', kind: 'arch', set: [3, 4, 2, 1] }), all: MiniPlay[] = [{ kind: 'bricks', list: [toNews(b)] }, { kind: 'bricks-please' }, { kind: 'brick-moves', list: [['a', 0, 1, 2, 0, 0, 0, 1, 3.5]] }, { kind: 'brick-break', ids: ['a'], at: [0, 1, 0], push: [3, 0, 0] }, { kind: 'brick-gone', ids: ['a'] }, { kind: 'mini-grab', who: 'x', hand: 1, on: true, squeeze: 0.5 }, { kind: 'mini-crush', who: 'x' }, { kind: 'mini-burst', at: [0, 0, 0], colour: '#05cdff' }, rideNews(parked(2)), { kind: 'mini-boom', which: 3 }]
    for (const play of all) expect(readPlay(JSON.parse(JSON.stringify(play)))).toEqual(play); for (const kind of KINDS) expect(PLANS[kind].boxes.length).toBeGreaterThan(0)
  })
  test('and nothing else can', () => { for (const bad of [{ kind: 'bricks', list: [{ id: 'a', kind: 'anvil' }] }, { kind: 'bricks', list: 'all of them' }, { kind: 'brick-moves', list: [['a', NaN, 0, 0, 0, 0, 0, 1, 2]] }, { kind: 'brick-moves', list: [['a', 0, 0, 0, 0, 0, 0, 1, -2]] }, { kind: 'brick-break', ids: ['a'], at: [0, 0, 0], push: [900, 0, 0] }, { kind: 'mini-ride', which: HOMES.length, at: [0, 0, 0], yaw: 0, lean: [0, 0], speed: 0, rotor: 0 }, { kind: 'mini-rip', who: 'x', limb: 'left-arm', at: [0, 0, 0], aim: [1, 0, 0] }, { kind: 'mini-burst', at: [0, 0, 0], colour: 'url(x)' }, { kind: 'mini-boom', which: -1 }]) { expect(readMini(bad)).toBeNull(); expect(readPlay(bad)).toBeNull() } })
  test('giants are low, small people are high, and everybody else is themselves', () => { expect(sizedVoice(true, false)).toBe('giant'); expect(sizedVoice(false, true)).toBe('tiny'); expect(sizedVoice(true, true)).toBe('plain'); expect(sizedVoice(false, false)).toBe('plain'); expect(BENDS.giant.ratio).toBe(0.65); expect(BENDS.tiny.ratio).toBe(1.55) })
})
