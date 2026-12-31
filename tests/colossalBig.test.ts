import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Fog, PerspectiveCamera, PointLight, Scene, Vector3 } from 'three'
import { colossal, colossalContact, collideColossal, launch, MOST_HITS, readMini, THROW, type MiniPlay } from '../src/lib/colossal'
import { bots, cells, fight, game } from '../src/lib/colossalAll'
import { BOT } from '../src/lib/colossalBots'
import { BOARD, Bricks, HALF, KINDS, PITCH, PLANS, RISE, type BrickKind } from '../src/lib/colossalBricks'
import { CELL } from '../src/lib/colossalCells'
import { ARMS, HARM, HEALTH, trace, WOUND } from '../src/lib/colossalFight'
import type { Someone } from '../src/lib/colossalGame'
import { CUT, gut, ORGAN, ORGANS, stomach } from '../src/lib/colossalGut'
import { drive, GUNS, HOMES, parked, RIDE, RIDE_KINDS } from '../src/lib/colossalRides'
import { HOLE, RACKS, ROOM, ROOM_SOLIDS, TOYBOX } from '../src/lib/colossalRoom'
import { COSMETIC_NAMES, COSMETIC_PRICES, isGear } from '../src/lib/cosmetics'
import { readPlay } from '../src/lib/playNews'
import { bitOf, STATIONS, tuneOf, TUNES } from '../src/lib/radio'
import { LittleEyes, SMALL, fine, shrink } from '../src/lib/shrinkWatch'

const DT = 1 / 60, half = [ROOM.x, ROOM.z, ROOM.up] as const, world = () => new Bricks(ROOM_SOLIDS, half)
const someone = (id: string, more: Partial<Someone> = {}): Someone => ({ id, map: 'colossal', color: '#ff0000', head: { position: [0, 0.85, 1], rotation: [0, 0, 0, 1] }, leftHand: { position: [0, 0, 0] }, rightHand: { position: [0, 0, 0] }, ...more })

describe('all the bricks there are', () => {
  const ASKED: BrickKind[] = ['one-one', 'one-two', 'one-four', 'two-two', 'two-four', 'two-six', 'corner', 'curve', 'roof', 'stairs', 'fence', 'window', 'door', 'round']
  test('every one that was asked for is there, and clips onto the board', () => { for (const kind of ASKED) { expect(KINDS).toContain(kind); const b = world(), at = [20, 20, 0, 0] as [number, number, number, number]; expect(b.fits(kind, at)).toBe(true); expect(b.held(kind, at)).toBe(true); b.add({ id: 'a', kind, set: at }); expect(b.all.get('a')!.set).toEqual(at); expect(b.near(b.all.get('a')!.at.x, b.all.get('a')!.at.z).some(s => (s as { of?: string }).of === 'a')).toBe(true) } })
  test('and another goes on top of nearly all of them', () => { for (const kind of ASKED) { const b = world(), plan = PLANS[kind]; b.add({ id: 'a', kind, set: [20, 20, 0, 0] }); let on = 0; for (let x = 20; x < 20 + plan.wide; x++) for (let z = 20; z < 20 + plan.deep; z++) if (b.held('one-one', [x, z, plan.tall, 0])) on++; expect(on).toBeGreaterThan(0); for (let x = 20; x < 20 + plan.wide; x++) for (let z = 20; z < 20 + plan.deep; z++) if (!plan.stud(x - 20, z - 20)) expect(b.held('one-one', [x, z, plan.tall, 0])).toBe(false) } })
  test('two corners go round each other', () => { const b = world(); b.add({ id: 'a', kind: 'corner', set: [20, 20, 0, 0] }); expect(b.fits('one-one', [21, 21, 0, 0])).toBe(true); expect(b.fits('one-one', [20, 20, 0, 0])).toBe(false) })
  test('stairs can be walked up', () => { const b = world(), s = b.add({ id: 's', kind: 'stairs', set: [20, 20, 0, 0] }), tops = [...new Set(b.near(s.at.x, s.at.z).filter(o => (o as { of?: string }).of === 's').map(o => o.top))].sort((x, y) => x - y); let was = BOARD; for (const top of tops) { expect((top - was) * 10).toBeLessThan(0.36); was = Math.max(was, top) } expect(was).toBeGreaterThan(BOARD + RISE * 2.7) })
})

describe('throwing', () => {
  test('a good throw sends somebody a long way, a drop does not, and nothing sends them into orbit', () => {
    expect(launch(new Vector3(0.2, 0, 0))).toBeNull(); const going = launch(new Vector3(0, 0.3, -3))!; expect(going.length()).toBeGreaterThan(3 * 10 * 1.5); expect(going.y).toBeGreaterThan(10); expect(launch(new Vector3(0, 0, -40))!.length()).toBeLessThanOrEqual(THROW.most + 1e-6)
    const land = (speed: Vector3, falls: number, drag: number) => { const p = new Vector3(0, 9, 0), v = speed.clone(); while (p.y > 0) { v.multiplyScalar(Math.exp(-drag * DT)); v.y -= 9.81 * falls * DT; p.addScaledVector(v, DT) } return Math.hypot(p.x, p.z) }; const hand = new Vector3(0, 0.2, -1.6); expect(land(launch(hand)!, THROW.falls, THROW.drag)).toBeGreaterThan(land(hand.clone().multiplyScalar(10), 1, 0) * 3)
  })
})

describe('everything with a motor in it', () => {
  test('all of them are there, on the board, with room to get in', () => { for (const kind of ['car', 'heli', 'truck', 'jet', 'bike', 'tank', 'fighter', 'plane'] as const) expect(HOMES.some(h => h.kind === kind)).toBe(true); expect(new Set(RIDE_KINDS).size).toBe(8); HOMES.filter(h => h.kind !== 'plane').forEach((h, i) => { expect(Math.abs(h.x)).toBeLessThan(HALF - 0.1); expect(Math.abs(h.z)).toBeLessThan(HALF - 0.1); for (const o of HOMES.slice(i + 1)) expect(Math.hypot(h.x - o.x, h.z - o.z)).toBeGreaterThan(0.2) }) })
  test('and all of them go, and stay in the room', () => { HOMES.forEach((h, i) => { const r = parked(i), b = world(), from = r.at.clone(), up = RIDE[h.kind].on !== 'wheels'; let far = 0; for (let t = 0; t < 14; t += DT) { drive(r, { go: 1, steer: 0.15, lift: up ? 0.6 : 0 }, DT, b.near(r.at.x, r.at.z), half); far = Math.max(far, r.at.distanceTo(from)); for (const n of [r.at.x, r.at.y, r.at.z, r.yaw]) expect(Number.isFinite(n)).toBe(true); expect(Math.abs(r.at.x)).toBeLessThan(ROOM.x); expect(Math.abs(r.at.z)).toBeLessThan(ROOM.z); expect(r.at.y).toBeLessThan(ROOM.up) } expect(far).toBeGreaterThan(0.6) }) })
  test('a jet needs a run up, and then it leaves the ground', () => { for (const kind of ['jet', 'fighter'] as const) { const r = parked(HOMES.findIndex(h => h.kind === kind)), b = world(); r.at.set(0, BOARD, 1.3); r.yaw = 0; drive(r, { go: 0, steer: 0, lift: 1 }, DT, [], half); expect(r.at.y).toBeCloseTo(BOARD, 2); let high = 0; for (let t = 0; t < 5; t += DT) { drive(r, { go: 1, steer: 0.4, lift: 1 }, DT, b.near(r.at.x, r.at.z), half); high = Math.max(high, r.at.y) } expect(high).toBeGreaterThan(0.6) } })
  test('the ones with guns on have guns on', () => { expect(GUNS.tank?.shell).toBe(true); expect(GUNS.fighter).toBeTruthy(); expect(GUNS.car).toBeFalsy(); expect(HARM.shell).toBeGreaterThan(HARM.jet) })
})

describe('the hole in the wall', () => {
  test('somebody small goes through it, and nobody else does, or anywhere either side of it', () => {
    const push = (K: number, z: number) => { colossal.K = K; const at = new Vector3((HOLE.x + 0.4) * K, 0, z * K), was = at.clone(), going = new Vector3(); for (let i = 0; i < 400; i++) { was.copy(at); going.set(-0.3 * K, 0, 0); at.addScaledVector(going, DT); collideColossal(at, was, going, K > 1 ? 1 : 1.6) } colossal.K = 1; return at.x / K }
    expect(push(10, HOLE.z)).toBeLessThan(HOLE.x - HOLE.deep - 0.3); expect(push(10, HOLE.z)).toBeGreaterThan(HOLE.den.x0); expect(push(10, HOLE.z + HOLE.half * 2.5)).toBeGreaterThan(HOLE.x); expect(push(1, HOLE.z)).toBeGreaterThan(HOLE.x)
  })
  test('the walls in there are walls, to hands', () => { colossal.K = 10; const p = new Vector3(-8 * 10, 2, HOLE.den.z1 * 10 - 0.05); expect(colossalContact(p)?.z).toBeLessThan(-0.9); expect(colossalContact(new Vector3(-80, 2, HOLE.den.z0 * 10 + 4))).toBeNull(); colossal.K = 1 })
})

describe('small people with knives', () => {
  let players: Map<string, Someone>, sent: MiniPlay[], said: string[], told: string[], stop = () => {}, now = 10_000; const HEAD = new Vector3(0, 0.14, 0.4), FEET = new Vector3(0, BOARD, 0.4)
  const step = (seconds: number, me = { head: HEAD, feet: FEET }) => { for (let t = 0; t < seconds; t += DT) { now += DT * 1000; game.step(DT, now, me, null) } }, small = () => { colossal.resize(true, now); now += 5000; step(0.1) }, kinds = () => sent.map(p => p.kind)
  const show = { click() {}, clack() {}, land() {}, burst() {}, piece() {}, boom() {}, motor() {}, creak() {}, gulp() {}, sore() {}, out() {}, dissolve() { told.push('dissolve') }, felled() { told.push('felled') }, say: (how: string) => { said.push(how) } }
  /** Just off the front of the giant, at about where a heart is */
  const front = () => { const trunk = colossal.moving.parts.get('big:trunk')!; const hit = trace(new Vector3(trunk.at.x, trunk.at.y, trunk.at.z - 1), new Vector3(0, 0, 1), 3); expect(hit.who).toBe('big'); return hit.at.clone().setZ(hit.at.z - 0.005) }
  beforeEach(() => { players = new Map([['me', someone('me')], ['big', someone('big')]]); sent = []; said = []; told = []; now = 10_000; colossal.safe = 0; stop = game.start('me', players, play => { sent.push(play) }, show as never); bots.luck = cells.luck = () => 0.5 })
  afterEach(() => { stop(); bots.luck = cells.luck = Math.random })

  test('a little gun does one, no faster than it can', () => { small(); const at = front(), from = at.clone().setZ(at.z - 0.6), way = new Vector3(0, 0, 1); expect(fight.shoot(from, way, 1, now)).toBe(true); expect(fight.shoot(from, way, 1, now + 100)).toBe(false); expect(fight.shoot(from, way, 1, now + ARMS.gun.every + 1)).toBe(true); const shots = sent.filter(p => p.kind === 'mini-shot'); expect(shots.length).toBe(2); expect(shots[0].kind === 'mini-shot' && shots[0].who).toBe('big'); expect(HARM.gun).toBe(1); expect(HARM.knife).toBe(1) })
  test('a wall in the way is in the way', () => { small(); const at = front(); for (let l = 0; l < 3; l++) colossal.bricks.add({ id: `w${l}`, kind: 'two-four', set: [Math.round((at.x + HALF) / PITCH) - 2, Math.round((at.z - 0.3 + HALF) / PITCH), l, 0] }); const low = at.clone().setY(BOARD + 0.1).setZ(at.z - 0.7), hit = trace(low, new Vector3(0, 0, 1), 5); expect(hit.who).toBeUndefined() })
  test('being shot takes it off a giant, one at a time, and a hundred of those is the end of them', () => {
    now += 5000; players.set('wee', someone('wee', { tiny: true })); const shot = (): MiniPlay => ({ kind: 'mini-shot', what: 'gun', from: [0, 0.1, 0], to: [0, 0.5, 0.9], who: 'me' }); game.hear('wee', shot(), now, HEAD); expect(colossal.health).toBe(HEALTH - 1); game.hear('big', shot(), now, HEAD); expect(colossal.health).toBe(HEALTH - 1); for (let i = 0; i < HEALTH - 1; i++) game.hear('wee', shot(), now, HEAD); expect(said).toEqual(['felled']); expect(kinds()).toContain('mini-felled'); expect(colossal.health).toBe(HEALTH)
  })
  test('and it comes back, if they are left alone', () => { now += 5000; fight.harm(20, now); step(5); expect(colossal.health).toBe(80); step(9); expect(colossal.health).toBeGreaterThan(85) })
  test('a knife in the same place goes all the way through, and then there is a way in', () => {
    small(); const at = front(); for (let i = 0; i < WOUND.stabs - 1; i++) { expect(fight.stab(at, 0, now)).toBe(true); now += 300 } expect(fight.wayIn(at, WOUND.reach)).toBeNull(); expect(fight.stab(at, 0, now)).toBe(true); expect(fight.wayIn(at, WOUND.reach)?.who).toBe('big'); expect(sent.filter(p => p.kind === 'mini-carve').length).toBe(WOUND.stabs)
    // Moves about with them
    const big = players.get('big')!; big.head = { ...big.head, position: [0.4, 0.85, 1] }; step(1); const moved = fight.holeIn('big', new Vector3())!; expect(moved.x - at.x).toBeCloseTo(0.4, 1); game.climbIn('big'); expect(colossal.gut?.chest).toBe(true); expect(colossal.gut?.who).toBe('big'); expect(gut.now).not.toBe(stomach)
  })
  test('everywhere at once does not', () => { small(); const at = front(); for (let i = 0; i < WOUND.stabs; i++) { fight.stab(at.clone().add(new Vector3((i % 2 ? 1 : -1) * 0.055, i * 0.008, 0)), 0, now, 0.06); now += 300 } expect(fight.wayIn(at, 1)).toBeNull() })
  const inside = () => { small(); game.climbIn('big') }
  test('organs can be cut up, one of them at a time, and that is all of it off whoever they belong to', () => {
    inside(); const { at, r, stands } = ORGAN.heart, tip = at.clone().add(new Vector3(0, 0, r)); for (let i = 0; i < stands; i++) { expect(fight.poke(tip, 1, 0, now)).toBe(true); now += 300 } expect(fight.organsOf('big')[ORGANS.indexOf('heart')]).toBe(0); expect(sent.filter(p => p.kind === 'mini-organ').length).toBe(stands); expect(fight.poke(tip, 0.5, 0, now)).toBe(false)
    stop(); stop = game.start('me', players, play => { sent.push(play) }, show as never); now += 5000; players.set('wee', someone('wee', { tiny: true, gut: 'me', chest: true })); players.set('liar', someone('liar', { tiny: true })); const cut: MiniPlay = { kind: 'mini-organ', in: 'me', organ: 'heart', hard: 1 }; game.hear('liar', cut, now, HEAD); expect(colossal.health).toBe(HEALTH); game.hear('wee', cut, now, HEAD); expect(colossal.health).toBe(HEALTH - ORGAN.heart.takes)
    for (let i = 1; i < stands; i++) game.hear('wee', cut, now, HEAD); expect(colossal.health).toBe(HEALTH - ORGAN.heart.takes * stands - ORGAN.heart.bursts); const most = ORGANS.reduce((n, o) => n + ORGAN[o].takes * ORGAN[o].stands + ORGAN[o].bursts, 0); expect(most).toBeGreaterThan(HEALTH)
  })
  test('when the giant goes, whoever is in there gets out of it', () => { inside(); game.hear('big', { kind: 'mini-felled', at: [0, 0.6, 1], colour: '#ff0000' }, now, HEAD); step(0.1); expect(said).toEqual(['freed']); expect(colossal.gut).toBeNull(); expect(colossal.tiny).toBe(true); expect(colossal.out?.at).toBeTruthy() })
  test('white ones turn up, and come for whoever is in there, and that is that if nobody does anything', () => {
    inside(); const me = { head: new Vector3(0, 3.5, 421).divideScalar(10), feet: new Vector3(0, 2.4, 421).divideScalar(10) }; step(CELL.chest.first - 1, me); expect(cells.mine.length).toBe(0); step(2, me); expect(cells.mine.length).toBeGreaterThan(0); step(60, me); expect(said).toEqual(['cells']); expect(told).toContain('dissolve'); expect(colossal.tiny).toBe(false); expect(cells.mine.length).toBe(0)
  })
  test('they can be popped, and never more than so many at once', () => { inside(); const me = { head: CUT.clone().setY(CUT.y + 0.4).divideScalar(10), feet: CUT.clone().divideScalar(10) }; let most = 0; for (let i = 0; i < 40 && colossal.gut; i++) { step(0.3, me); most = Math.max(most, cells.mine.length) } expect(most).toBeLessThanOrEqual(CELL.chest.most); expect(most).toBeGreaterThan(0); const one = cells.mine[0]; if (one) { const many = cells.mine.length; for (let i = 0; i < CELL.left; i++) cells.strike('me', one.n, 1, now); expect(cells.mine.length).toBe(many - 1) } })

  // ---- Robots
  test('only somebody big can wind one up, and there is a limit', () => { small(); expect(bots.wind(now)).toBeNull(); colossal.resize(false, now); for (let i = 0; i < BOT.most + 3; i++) bots.wind(now); expect(bots.mine.length).toBe(BOT.most) })
  test('one goes and finds somebody small, and shoots at them', () => { now += 5000; const b = bots.wind(now)!; players.set('wee', someone('wee', { tiny: true, head: { position: [6, 1.35, -6], rotation: [0, 0, 0, 1] } })); const far = Math.hypot(b.at.x - 0.6, b.at.z + 0.6); step(14); expect(Math.hypot(b.at.x - 0.6, b.at.z + 0.6)).toBeLessThan(Math.min(far, BOT.shoots)); expect(kinds()).toContain('mini-dart'); expect(kinds()).toContain('mini-bots'); expect(b.at.y).toBeLessThan(0.4); expect(Math.abs(TOYBOX.x)).toBeLessThan(ROOM.x) })
  test('darts hurt, and enough of them is the end of somebody', () => { small(); const dart = () => { game.hear('big', { kind: 'mini-dart', n: 1, from: [0, 0.09, 0], to: [0, 0.09, 0.6] }, now, HEAD); step(0.5) }; dart(); expect(colossal.hits).toBeCloseTo(MOST_HITS - 1, 1); for (let i = 1; i < MOST_HITS + 1 && colossal.tiny; i++) dart(); expect(said).toEqual(['shot']); expect(colossal.tiny).toBe(false) })
  test('they come to bits, in whichever way they come to bits, and everybody is told which', () => { const b = bots.wind(now)!; players.set('wee', someone('wee', { tiny: true })); for (let i = 0; i < BOT.left; i++) game.hear('wee', { kind: 'mini-shot', what: 'gun', from: [0, 0.1, 0], to: [2, 0.1, 0], bot: ['me', b.n] }, now, HEAD); expect(bots.mine.length).toBe(0); expect(bots.falls.length).toBe(1); expect(kinds()).toContain('mini-bot-down'); step(5); expect(bots.falls.length).toBe(0) })
  test('the racks are where they look like they are', () => { expect(RACKS.length).toBe(3); expect(RACKS.some(r => r.x < HOLE.x)).toBe(true) })
})

describe('news of the new things', () => {
  const good: MiniPlay[] = [{ kind: 'mini-shot', what: 'jet', from: [0, 1, 0], to: [1, 1, 1], who: 'x' }, { kind: 'mini-stab', at: [0, 1, 0], bot: ['x', 3] }, { kind: 'mini-carve', who: 'x', at: [0.1, 0.1, -0.2], deep: 0.5 }, { kind: 'mini-organ', in: 'x', organ: 'liver', hard: 1 }, { kind: 'mini-felled', at: [0, 1, 0], colour: '#05cdff' }, { kind: 'mini-cells', in: 'x', chest: true, list: [[1, 2, 3, 420, 2]] }, { kind: 'mini-cell-hit', of: 'x', n: 4, hard: 1 }, { kind: 'mini-bots', list: [[1, 0, 0, 0, 1, 3, 1]] }, { kind: 'mini-bot-hit', of: 'x', n: 1, hard: 9, push: [1, 2, 3] }, { kind: 'mini-bot-down', n: 1, how: 'salute', at: [0, 0, 0], yaw: 1, push: [0, 0, 1] }, { kind: 'mini-dart', n: 1, from: [0, 0, 0], to: [1, 0, 1] }, { kind: 'mini-radio', which: 2, on: 3 }]
  test('gets there', () => { for (const play of good) expect(readPlay(JSON.parse(JSON.stringify(play)))).toEqual(play); expect(readPlay({ kind: 'cart-radio', id: 'cart-a-1-2', on: 2 })).toEqual({ kind: 'cart-radio', id: 'cart-a-1-2', on: 2 }) })
  test('and nothing made up does', () => { for (const bad of [{ kind: 'mini-shot', what: 'nuke', from: [0, 0, 0], to: [0, 0, 0] }, { kind: 'mini-shot', what: 'gun', from: [0, NaN, 0], to: [0, 0, 0] }, { kind: 'mini-carve', who: 'x', at: [9, 0, 0], deep: 1 }, { kind: 'mini-carve', who: 'x', at: [0, 0, 0], deep: 7 }, { kind: 'mini-organ', in: 'x', organ: 'soul', hard: 1 }, { kind: 'mini-organ', in: 'x', organ: 'heart', hard: 50 }, { kind: 'mini-felled', at: [0, 0, 0], colour: 'red;' }, { kind: 'mini-cell-hit', of: 'x', n: -1, hard: 1 }, { kind: 'mini-bot-down', n: 1, how: 'nicely', at: [0, 0, 0], yaw: 0, push: [0, 0, 0] }, { kind: 'mini-dart', n: 1, from: [0, 0], to: [0, 0, 0] }, { kind: 'mini-radio', which: 99, on: 1 }]) expect(readMini(bad)).toBeNull(); expect(readPlay({ kind: 'cart-radio', id: 'cart-a', on: STATIONS + 1 })).toBeNull(); expect(readPlay({ kind: 'cart-radio', id: 'cart-a', on: 0.5 })).toBeNull() })
})

describe('the radio', () => {
  test('has all of the music in it, and off', () => { expect(tuneOf(0)).toBeNull(); expect(tuneOf(STATIONS + 1)).toBeNull(); expect(TUNES.map(t => t.src)).toEqual(expect.arrayContaining(['/audio/brain-empty.mp3', '/audio/synth-kobra.mp3', '/audio/ship-ambient.mp3', '/audio/challenge-easy.mp3', '/audio/challenge-hard.mp3', '/audio/challenge-impossible.mp3'])) })
  test('and everybody hears the same bit of it', () => { expect(bitOf(125_000, 60)).toBeCloseTo(5, 5); expect(bitOf(1000, Number.NaN)).toBe(0) })
})

describe('the shop', () => {
  test('sells all four, for what it was told to', () => { expect(COSMETIC_PRICES.shrinkwatch).toBe(3000); expect(COSMETIC_PRICES.brickhead).toBe(1800); expect(COSMETIC_PRICES.toycrown).toBe(2200); expect(COSMETIC_PRICES.boxarmor).toBe(2500); expect([COSMETIC_NAMES.shrinkwatch, COSMETIC_NAMES.brickhead, COSMETIC_NAMES.toycrown, COSMETIC_NAMES.boxarmor]).toEqual(['Shrink Watch', 'Brick Head', 'Toy Crown', 'Cardboard Robot Armor']); expect(isGear('shrinkwatch')).toBe(true) })
})
describe('the shrink watch', () => {
  beforeEach(() => { shrink.set(false); shrink.locked = false; shrink.last = -Infinity })
  test('one press each way, with a moment in between', () => { expect(shrink.press(5000, false, false)).toBe(true); expect(shrink.press(5100, true, false)).toBe('resting'); expect(shrink.press(7000, true, false)).toBe(false); expect(shrink.press(9000, false, true)).toBe('busy') })
  test('locks for a round, and puts whoever was small back', () => { shrink.set(true); expect(shrink.lock(true)).toBe(true); expect(shrink.small).toBe(false); expect(shrink.press(9000, false, false)).toBe('locked'); expect(shrink.lock(true)).toBe(false); shrink.lock(false); expect(shrink.press(9000, false, false)).toBe(true) })
  test('a small hand has to be a good deal nearer to touch anything', () => { const wall = (at: Vector3) => at.x < 0.12 ? new Vector3(1, 0, 0) : null; expect(fine(wall, new Vector3(0.1, 0, 0), SMALL)).toBeNull(); expect(fine(wall, new Vector3(0.008, 0, 0), SMALL)?.x).toBe(1); expect(PITCH).toBeGreaterThan(0) })
})

describe('what somebody that small can see', () => {
  const seen = (eye: number) => { const scene = new Scene(), lamp = new PointLight('#fff', 5, 8, 2), cam = new PerspectiveCamera(), eyes = new LittleEyes(); scene.add(lamp); scene.fog = new Fog('#000', 10, 40); cam.matrixWorldInverse.makeScale(eye, eye, eye); eyes.before(scene, 1e6, cam); const during = [lamp.intensity, lamp.distance, (scene.fog as Fog).far].map(n => Math.round(n)); eyes.after(scene); return { during, after: [lamp.intensity, lamp.distance, (scene.fog as Fog).far] } }
  test('on a screen the lamps are left alone', () => { expect(seen(1).during).toEqual([5, 8, 40]) })
  test('in a headset they are all ten times bigger, and only for the one picture', () => { const { during, after } = seen(10); expect(during).toEqual([500, 80, 400]); expect(after).toEqual([5, 8, 40]) })
})

describe('flat ones', () => {
  const FLATS: BrickKind[] = ['tile', 'sheet', 'plate', 'panel', 'wall']
  test('there are five, on the end, and all of them click onto the board either way round', () => { expect(KINDS.slice(-5) as BrickKind[]).toEqual(FLATS); for (const kind of FLATS) for (const turn of [0, 1]) { const b = world(); expect(b.fits(kind, [16, 16, 0, turn])).toBe(true); expect(b.held(kind, [16, 16, 0, turn])).toBe(true); b.add({ id: 'a', kind, set: [16, 16, 0, turn] }); expect(b.fits('one-one', [16, 16, 0, 0])).toBe(false) } })
  test('one lying down is thin enough to be a floor, and somebody can stand on it', () => { const b = world(), s = b.add({ id: 's', kind: 'sheet', set: [20, 20, 0, 0] }), tops = b.near(s.at.x, s.at.z).filter(o => (o as { of?: string }).of === 's').map(o => o.top); expect(tops).toHaveLength(1); expect((tops[0] - BOARD) * 10).toBeLessThan(0.36) })
  test('four that stand up and one on the top is a room', () => {
    const b = world(); b.add({ id: 'n', kind: 'wall', set: [16, 16, 0, 0] }); b.add({ id: 's', kind: 'wall', set: [16, 23, 0, 0] }); for (const [id, i] of [['w', 16], ['e', 23]] as const) { expect(b.fits('panel', [i, 18, 0, 1])).toBe(true); b.add({ id, kind: 'panel', set: [i, 18, 0, 1] }) }
    expect(b.held('sheet', [16, 16, 5, 0])).toBe(true); expect(b.held('sheet', [16, 16, 4, 0])).toBe(false); expect(PLANS.sheet.stud(0, 0)).toBe(false); expect(PLANS.wall.stud(3, 0)).toBe(true)
  })
})
