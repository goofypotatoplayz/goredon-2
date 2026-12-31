import { beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { Rigs, seatOf, SEATED, type Yard } from '../src/lib/brickRigs'
import { assemble, circles, drive, getConnectedBricks, heft, lifts, madeOf, MOST_PARTS, onRig, PACE, readRig, rolls, settle, trouble, turnedSeats, type Ground, type Make, type RigNews, type Rolling, type Stick } from '../src/lib/brickVehicle'
import { BOARD, Bricks, drives, footprint, HALF, PITCH, PLANS, RISE, STUDS, VEHICLE, type BrickKind, type Seat } from '../src/lib/colossalBricks'
import { Moving } from '../src/lib/colossalMoving'
import type { MiniPlay } from '../src/lib/colossal'
import { readPlay } from '../src/lib/playNews'
import { MODELS, sand, sandRigs, SPOT } from '../src/lib/sandBricks'
import { BRICK_PANEL, BRICK_YARD, canDie, collideSandbox, SANDBOX, sandboxFloor, sandboxSolids } from '../src/lib/sandbox'
import type { Solid } from '../src/lib/solids'

const DT = 1 / 60, FLOOR: Solid = { x: 0, z: 0, hx: HALF, hz: HALF, bottom: 0, top: BOARD }, half = [7, 6, 4.2] as const
const world = () => new Bricks([FLOOR], half), lay = (b: Bricks, id: string, kind: BrickKind, set: Seat) => b.add({ id, kind, set })
/** Four wheels, a plank across them, and somewhere to sit. The seat looks along -z. */
function car(b: Bricks, i = 20, j = 20, name = '') {
  for (const [n, [a, c]] of [[0, 0], [3, 0], [0, 4], [3, 4]].entries()) lay(b, `${name}w${n}`, 'wheel', [i + a, j + c, 0, 0]); lay(b, `${name}p0`, 'two-four', [i, j, 2, 0]); lay(b, `${name}p1`, 'two-four', [i, j + 4, 2, 0]); lay(b, `${name}deck`, 'two-four', [i + 1, j + 1, 3, 1]); lay(b, `${name}key`, 'driver', [i + 1, j + 2, 4, 0]); return `${name}key`
}
const S = 10, ground = (b: Bricks): Ground => ({ scale: S, near: (x, z) => b.near(x / S, z / S).map(s => ({ ...s, x: s.x * S, z: s.z * S, hx: s.hx * S, hz: s.hz * S, bottom: s.bottom * S, top: s.top * S })), bounds: { x0: -70, x1: 70, z0: -60, z1: 60, up: 42 } })
const rolling = (at: Vector3, yaw = 0): Rolling => ({ at: at.clone(), yaw, speed: 0, climb: 0, pitch: 0, roll: 0, steer: 0, power: 0, rolled: 0, burn: 0 }), stick = (more: Partial<Stick> = {}): Stick => ({ go: 0, steer: 0, lift: 0, boost: false, ...more })
const run = (r: Rolling, m: Make, s: Stick | null, seconds: number, g: Ground) => { let hit = 0; for (let t = 0; t < seconds; t += DT) hit = Math.max(hit, drive(r, m, s, DT, g).hit); return hit }
const make = (more: Partial<Make>): Make => ({ weight: 30, wheels: 0, sideways: 0, rotors: 0, jets: 0, guns: 0, tnt: 0, seats: 1, hx: 0.16, hz: 0.24, tall: 0.5, ...more })

describe('what is joined to what', () => {
  test('every brick there is a stud between, and nothing that is only next to it', () => {
    const b = world(), key = car(b); lay(b, 'beside', 'two-four', [24, 20, 0, 0]); lay(b, 'far', 'two-two', [2, 2, 0, 0]); const all = getConnectedBricks(b, key)
    expect(all.sort()).toEqual(['deck', 'key', 'p0', 'p1', 'w0', 'w1', 'w2', 'w3']); expect(getConnectedBricks(b, 'beside')).toEqual(['beside'])
  })
  test('the same from whichever of them it starts at', () => { const b = world(), key = car(b), all = getConnectedBricks(b, key).sort(); for (const id of all) expect(getConnectedBricks(b, id).sort()).toEqual(all) })
  test('one more brick joins two lots together, and taking it off again parts them', () => { const b = world(); lay(b, 'a', 'two-two', [4, 4, 0, 0]); lay(b, 'b', 'two-two', [8, 4, 0, 0]); expect(getConnectedBricks(b, 'a')).toHaveLength(1); const bridge = lay(b, 'c', 'two-six', [4, 4, 1, 0]); expect(getConnectedBricks(b, 'a')).toHaveLength(3); b.pull(bridge); expect(getConnectedBricks(b, 'a')).toHaveLength(1) })
  test('nothing at all, from a loose one or one that is not there', () => { const b = world(); b.add({ id: 'loose', kind: 'driver', at: new Vector3(0, 1, 0) }); expect(getConnectedBricks(b, 'loose')).toEqual([]); expect(getConnectedBricks(b, 'nobody')).toEqual([]) })
})

describe('what somebody has made', () => {
  const made = (b: Bricks, key: string) => { const ids = getConnectedBricks(b, key), it = assemble(ids.map(i => b.all.get(i)!), key)!; return { ...it, make: madeOf(it.pieces) } }
  test('all seven of them are bricks, and all of them say how big they are', () => { expect(VEHICLE).toHaveLength(7); for (const kind of VEHICLE) { expect(drives(kind)).toBe(true); expect(PLANS[kind].boxes.length).toBeGreaterThan(0); expect(heft(kind)).toBeGreaterThan(0) } expect(drives('two-four')).toBe(false) })
  test('a car is a car', () => { const b = world(), { make, pieces, at } = made(b, car(b)); expect(make).toMatchObject({ wheels: 4, seats: 1, rotors: 0, sideways: 0 }); expect(rolls(make)).toBeGreaterThan(0.5); expect(trouble(make)).toBeNull(); expect(at.y).toBeCloseTo(BOARD, 5); expect(pieces).toHaveLength(8) })
  test('the front is wherever the seat looks, whichever way it was built', () => {
    for (let t = 0 as 0 | 1 | 2 | 3; t < 4; t++) { const b = world(), [w, d] = footprint('driver', t); lay(b, 'base', 'two-two', [20, 20, 0, 0]); lay(b, 'key', 'driver', [20, 20, 1, t]); expect(w * d).toBe(6); const { pieces, yaw, at } = made(b, 'key'), key = pieces.find(p => p.id === 'key')!; expect(key.quarter).toBe(0); const back = onRig({ at, yaw, pitch: 0, roll: 0 }, key.off, new Vector3()); expect(back.distanceTo(b.all.get('key')!.at)).toBeLessThan(1e-6) }
  })
  test('wheels on sideways do not count, and nor does one on its own', () => { expect(rolls(make({ wheels: 1 }))).toBe(0); expect(trouble(make({ wheels: 1 }))).toContain('One wheel'); const b = world(); lay(b, 'x', 'wheel', [20, 20, 0, 1]); lay(b, 'y', 'wheel', [20, 22, 0, 1]); lay(b, 'key', 'driver', [20, 20, 2, 0]); const it = made(b, 'key'); expect(it.make.sideways).toBe(2); expect(trouble(it.make)).toContain('sideways') })
  test('weight matters', () => { expect(rolls(make({ wheels: 4, weight: 30 }))).toBeGreaterThan(rolls(make({ wheels: 4, weight: 80 }))); expect(rolls(make({ wheels: 2, weight: 200 }))).toBe(0); expect(lifts(make({ rotors: 1, weight: 20 }))).toBeGreaterThan(0); expect(lifts(make({ rotors: 1, weight: 60 }))).toBeLessThan(0); expect(lifts(make({ rotors: 2, weight: 60 }))).toBeGreaterThan(0); expect(trouble(make({ rotors: 1, weight: 60 }))).toContain('too heavy') })
  test('a chair is a chair', () => expect(trouble(make({}))).toContain('chair'))
})

describe('driving it', () => {
  test('forward is forward, and it turns', () => { const g = ground(world()), r = rolling(new Vector3(0, BOARD, 1)), m = make({ wheels: 4 }); run(r, m, stick({ go: 1 }), 1.2, g); expect(r.at.z).toBeLessThan(0.7); expect(r.at.y).toBeCloseTo(BOARD, 2); expect(r.rolled).toBeGreaterThan(0.3); const was = r.yaw; run(r, m, stick({ go: 1, steer: 1 }), 0.5, g); expect(r.yaw).toBeLessThan(was - 0.2) })
  test('without wheels it does not go anywhere, and without a rotor it does not go up', () => { const g = ground(world()), r = rolling(new Vector3(0, BOARD, 1)); run(r, make({}), stick({ go: 1, lift: 1 }), 2, g); expect(r.at.distanceTo(new Vector3(0, BOARD, 1))).toBeLessThan(0.01); run(r, make({ wheels: 4 }), stick({ lift: 1 }), 2, g); expect(r.at.y).toBeCloseTo(BOARD, 2) })
  test('with one it goes up, once it is going round, and stays there', () => { const g = ground(world()), r = rolling(new Vector3(0, BOARD, 1)), m = make({ rotors: 1, weight: 20 }); run(r, m, stick({ lift: 1 }), 0.4, g); expect(r.at.y).toBeCloseTo(BOARD, 2); run(r, m, stick({ lift: 1 }), 3, g); const up = r.at.y; expect(up).toBeGreaterThan(0.5); run(r, m, stick(), 2, g); expect(Math.abs(r.at.y - up)).toBeLessThan(0.15); run(r, m, null, 12, g); expect(r.at.y).toBeCloseTo(BOARD, 1) })
  test('too heavy for its rotor, it only makes a noise', () => { const g = ground(world()), r = rolling(new Vector3(0, BOARD, 1)); run(r, make({ rotors: 1, weight: 70 }), stick({ lift: 1 }), 3, g); expect(r.at.y).toBeCloseTo(BOARD, 2) })
  test('a jet is faster than wheels are, and backwards is backwards', () => { const g = ground(world()), slow = rolling(new Vector3(0, BOARD, 1.7)), fast = rolling(new Vector3(0, BOARD, 1.7)), back = rolling(new Vector3(0, BOARD, 0)); run(slow, make({ wheels: 4 }), stick({ go: 1 }), 1.5, g); run(fast, make({ wheels: 4, jets: 2 }), stick({ go: 1, boost: true }), 1.5, g); expect(fast.at.z).toBeLessThan(slow.at.z - 0.2); run(back, make({ wheels: 4, jets: -2 }), stick({ boost: true }), 1.5, g); expect(back.at.z).toBeGreaterThan(0.2) })
  test('a wall stops it, and says how hard', () => { const b = world(); for (let i = 0; i < 6; i++) for (let l = 0; l < 3; l++) lay(b, `${i}${l}`, 'two-four', [12 + i * 4, 18, l, 0]); const r = rolling(new Vector3(0, BOARD, 1.2)), hit = run(r, make({ wheels: 4 }), stick({ go: 1 }), 3, ground(b)); expect(hit).toBeGreaterThan(PACE.bang); expect(r.at.z - 0.24).toBeGreaterThan(20 * PITCH - HALF - 0.05) })
  test('nor does it leave the room', () => { const r = rolling(new Vector3(0, BOARD, 0)); run(r, make({ rotors: 3, jets: 2 }), stick({ go: 1, lift: 1, boost: true }), 20, ground(world())); expect(r.at.z).toBeGreaterThan(-6); expect(r.at.y).toBeLessThan(4.2) })
  test('something long is made of more than one circle, and all of it is inside of it', () => { const { along, r } = circles(0.16, 0.6); expect(along.length).toBeGreaterThan(2); expect(Math.max(...along) + r).toBeCloseTo(0.6, 5); expect(circles(0.2, 0.2).along).toEqual([0]) })
})

describe('putting it back', () => {
  test('four quarters is no quarters', () => { const b = world(), key = car(b), { pieces } = assemble(getConnectedBricks(b, key).map(i => b.all.get(i)!), key)!, n = pieces.findIndex(p => p.id === key), corner = pieces[n].seat; expect(turnedSeats(pieces, n, 4, [corner[0], corner[1], corner[2]])).toEqual(pieces.map(p => p.seat)) })
  test('wherever it stops and however it is turned, it is all on studs and none of it is in anything else', () => {
    let n = 77; const luck = () => (n = n * 16807 % 2147483647) / 2147483647; for (let go = 0; go < 60; go++) {
      const b = world(); for (let i = 0; i < 24; i++) { const seat: Seat = [Math.floor(luck() * 44), Math.floor(luck() * 44), 0, Math.floor(luck() * 2) as 0 | 1]; if (b.fits('two-four', seat)) lay(b, `x${i}`, 'two-four', seat) } const other = world(), key = car(other), { pieces } = assemble(getConnectedBricks(other, key).map(i => other.all.get(i)!), key)!
      const at = new Vector3((luck() - 0.5) * 3, BOARD + luck() * 0.1, (luck() - 0.5) * 3), yaw = (luck() - 0.5) * 6.2, seats = settle(b, pieces, key, { at, yaw }); if (!seats) continue; let held = false; pieces.forEach((p, i) => { expect(b.fits(p.kind, seats[i])).toBe(true); held ||= b.held(p.kind, seats[i]) }); expect(held).toBe(true); pieces.forEach((p, i) => { expect(b.fits(p.kind, seats[i])).toBe(true); lay(b, p.id, p.kind, seats[i]) }); expect(getConnectedBricks(b, key).length).toBeGreaterThanOrEqual(8)
    }
  })
  test('off the edge of the board there is nothing to put it on', () => { const b = world(), key = car(b), { pieces } = assemble(getConnectedBricks(b, key).map(i => b.all.get(i)!), key)!; expect(settle(world(), pieces, key, { at: new Vector3(4, 0, 0), yaw: 0 })).toBeNull() })
})

describe('news of one', () => {
  const pose = { at: [0, 0.05, 0], yaw: 0, lean: [0, 0], speed: 0, power: 0, burn: 0, aim: [0, 0], on: true }
  test('goes out and comes back', () => { const news = { kind: 'rig', id: 'k', pieces: [['k', 0, 0, 1, 1, 0, 0]], pose }; expect(readRig(news)).toBeNull(); const { KINDS } = require('../src/lib/colossalBricks'); news.pieces[0][1] = KINDS.indexOf('driver'); expect(readRig(news)?.kind).toBe('rig'); expect(readPlay(JSON.parse(JSON.stringify(news)))?.kind).toBe('rig') })
  test('rubbish does not', () => { for (const bad of [{ kind: 'rig-at', id: 'k', pose: { ...pose, at: [NaN, 0, 0] } }, { kind: 'rig-at', id: 'k k', pose }, { kind: 'rig-at', id: 'k', pose: { ...pose, yaw: 1e9 } }, { kind: 'rig-key' }, { kind: 'rig-park', id: 'k', seats: [['k', 99, 0, 0, 0]] }, { kind: 'rig-break', id: 'k', at: [0, 0, 0], push: [99, 0, 0] }, { kind: 'rig-dart', from: [0, 0], to: [0, 0, 0] }, { kind: 'rig', id: 'k', pieces: Array.from({ length: MOST_PARTS + 1 }, () => ['k', 0, 0, 0, 0, 0, 0]), pose }]) expect(readRig(bad as Record<string, unknown>)).toBeNull() })
})

// ---- A few games at once, all of them being told what the others say
interface Game { id: string; rigs: Rigs; bricks: Bricks; log: string[]; cart?: { id: string; seat: number }; fit: boolean; at: Vector3 | null }
let games: Game[], now = 0
function join(id: string): Game {
  const bricks = world(), g = { id, bricks, log: [], fit: true, at: null } as unknown as Game, yard: Yard = {
    ground: ground(bricks), bricks, me: () => id, others: () => games.filter(o => o.id !== id).map(o => ({ id: o.id, cart: o.rigs.mine ? { id: SEATED + o.rigs.mine, seat: 0 } : undefined })), send: (play: RigNews, to?: string) => { const said = JSON.parse(JSON.stringify(play)) as Record<string, unknown>; for (const o of games) if (o.id !== id && (!to || to === o.id)) { const heard = readRig(said); expect(heard).not.toBeNull(); o.rigs.hear(id, heard!, now) } },
    fits: () => g.fit, put: at => { g.at = at.clone(); g.log.push('put') }, kill: () => { g.log.push('dead') }, blast: () => { g.log.push('blast') }, trace: (from, way, far) => ({ at: from.clone().addScaledVector(way, far), who: 'b' }), stung: () => { g.log.push('stung') },
  }; g.rigs = new Rigs(yard); games.push(g); return g
}
const leave = (g: Game) => { games = games.filter(o => o !== g) }, tick = (seconds: number, driving?: Game, s: Stick = stick()) => { for (let t = 0; t < seconds; t += DT) { now += DT * 1000; for (const g of games) g.rigs.step(DT, now, g === driving ? s : null, new Vector3(0, 0, -1)) } }
/** However many of a thing there are, on the board or in something */
const count = (g: Game) => g.bricks.all.size + [...g.rigs.all.values()].reduce((n, r) => n + r.pieces.length, 0)

describe('more than one person', () => {
  let a: Game, b: Game, key: string
  beforeEach(() => { games = []; now = 10_000; a = join('a'); b = join('b'); for (const g of games) key = car(g.bricks) })
  test('one of them turns the key and everybody has it', () => { expect(a.rigs.sit(key)).toBe(true); expect(b.rigs.sitting(key)).toBe('a'); expect(b.rigs.sit(key)).toBe(false); expect(a.rigs.key(key, now)).toBe(true); for (const g of games) { expect(g.rigs.all.size).toBe(1); expect(g.bricks.all.size).toBe(0); expect(count(g)).toBe(8) } })
  test('and it goes wherever the driver goes, for both of them', () => { a.rigs.sit(key); a.rigs.key(key, now); tick(1.5, a, stick({ go: 1 })); const [mine] = a.rigs.all.values(), [theirs] = b.rigs.all.values(); expect(mine.at.z).toBeLessThan(-0.6); tick(0.5, a); expect(mine.at.distanceTo(theirs.at)).toBeLessThan(0.03) })
  test('off again, and it is bricks, on the same studs for everybody', () => { a.rigs.sit(key); a.rigs.key(key, now); tick(0.5, a, stick({ go: 1, steer: 0.4 })); tick(0.6, a); a.rigs.key(key, now); tick(1.5, a); const where = (g: Game) => [...g.bricks.all.values()].map(x => `${x.id}:${x.set}`).sort(); expect(a.rigs.all.size).toBe(0); expect(where(a)).toHaveLength(8); expect(where(a).some(s => s.endsWith('null'))).toBe(false); expect(where(b)).toEqual(where(a)); expect(a.rigs.mine).toBe(key) })
  test('somebody arriving halfway through is told all of it', () => { a.rigs.sit(key); a.rigs.key(key, now); tick(1, a, stick({ go: 1 })); const c = join('c'); for (const g of [a]) g.rigs.greet('c'); expect(count(c)).toBe(8); tick(0.5, a); expect([...c.rigs.all.values()][0].at.distanceTo([...a.rigs.all.values()][0].at)).toBeLessThan(0.05) })
  test('the driver goes home in the middle of it: it stops, and turns itself off, and is still there', () => { a.rigs.sit(key); a.rigs.key(key, now); tick(0.8, a, stick({ go: 1 })); leave(a); tick(12); expect(b.rigs.all.size).toBe(0); expect(b.bricks.all.size).toBe(8); expect([...b.bricks.all.values()].every(x => x.set)).toBe(true) })
  test('in the air it comes down first', () => { for (const g of games) { lay(g.bricks, 'r', 'rotor', [21, 26, 2, 0]); lay(g.bricks, 'r2', 'rotor', [21, 18, 4, 0]) } const copter = [...getConnectedBricks(a.bricks, key)]; expect(copter.length).toBeGreaterThanOrEqual(8); a.rigs.sit(key); a.rigs.key(key, now); const [mine] = a.rigs.all.values(); mine.make = b.rigs.all.get(key)!.make = { ...mine.make, rotors: 3 }; tick(4, a, stick({ lift: 1 })); expect(mine.at.y).toBeGreaterThan(0.6); leave(a); tick(30); const left = [...b.rigs.all.values()]; expect(left.every(r => r.at.y < 0.3)).toBe(true) })
  test('a passenger comes too, and has no say in it', () => { for (const g of games) lay(g.bricks, 'back', 'seat', [21, 25, 3, 0]); a.rigs.sit(key); expect(getConnectedBricks(a.bricks, key)).toContain('back'); a.rigs.key(key, now); expect(b.rigs.sit('back')).toBe(true); const was = new Vector3(), is = new Vector3(); b.rigs.eyes('back', was); tick(1, a, stick({ go: 1 })); expect(b.rigs.eyes('back', is)).toBe(true); expect(is.distanceTo(was)).toBeGreaterThan(0.2); expect(b.rigs.boss([...b.rigs.all.values()][0])).toBe('a') })
  test('a slap from somebody big, and it is bits, and everybody in it finds out', () => { for (const g of games) lay(g.bricks, 'back', 'seat', [21, 25, 3, 0]); const big = join('big'); car(big.bricks); lay(big.bricks, 'back', 'seat', [21, 25, 3, 0]); big.fit = false; a.rigs.sit(key); a.rigs.key(key, now); b.rigs.sit('back'); tick(0.4, a, stick({ go: 1 })); const [rig] = big.rigs.all.values(); expect(big.rigs.slap(rig.at.clone().add(new Vector3(0, 3, 0)), new Vector3(2, 0, 0), now)).toBe(false); expect(big.rigs.slap(onRig(rig, rig.pieces[0].off, new Vector3()), new Vector3(2, 0, 0), now)).toBe(true); for (const g of games) { expect(g.rigs.all.size).toBe(0); expect(g.bricks.all.size).toBe(9); expect([...g.bricks.all.values()].every(x => !x.set && x.going.length() > 0.2)).toBe(true) } expect(a.log).toContain('dead'); expect(b.log).toContain('dead'); expect(big.log).toEqual(['blast']); expect(a.rigs.mine).toBeNull() })
  test('dynamite on the front, and a wall', () => { for (const g of games) { lay(g.bricks, 'tnt', 'tnt', [20, 20, 3, 0]); for (let i = 0; i < 8; i++) for (let l = 0; l < 4; l++) lay(g.bricks, `wall${i}${l}`, 'two-four', [i * 4 + 8, 2, l, 0]) } a.rigs.sit(key); a.rigs.key(key, now); expect([...a.rigs.all.values()][0].make.tnt).toBe(1); tick(4, a, stick({ go: 1 })); for (const g of games) { expect(g.rigs.all.size).toBe(0); expect([...g.bricks.all.values()].some(x => x.id.startsWith('wall') && !x.set)).toBe(true) } expect(a.log).toEqual(['dead']); expect(b.log).toEqual(['blast']) })
  test('without any, a wall is only a wall', () => { for (const g of games) for (let i = 0; i < 8; i++) for (let l = 0; l < 4; l++) lay(g.bricks, `wall${i}${l}`, 'two-four', [i * 4 + 8, 2, l, 0]); a.rigs.sit(key); a.rigs.key(key, now); tick(4, a, stick({ go: 1 })); expect(a.rigs.all.size).toBe(1); expect(a.log).toEqual([]) })
  test('somebody else can press the button, and it is the driver\'s game that does it', () => { a.rigs.sit(key); a.rigs.key(key, now); now += 1000; b.rigs.key(key, now); expect([...a.rigs.all.values()][0].on).toBe(false); tick(1.5); expect(a.rigs.all.size + b.rigs.all.size).toBe(0) })
  test('a button is not a drum', () => { a.rigs.sit(key); expect(a.rigs.key(key, now)).toBe(true); expect(a.rigs.key(key, now + 50)).toBe(false); expect([...a.rigs.all.values()][0].on).toBe(true) })
  test('darts come out of the front, no faster than they can, and only with the engine on', () => { for (const g of games) lay(g.bricks, 'gun', 'turret', [21, 25, 3, 0]); a.rigs.sit(key); a.rigs.key(key, now); const [rig] = a.rigs.all.values(), way = new Vector3(0, 0, -1); expect(rig.make.guns).toBe(1); expect(a.rigs.shoot(rig, way, now)).toBe(true); expect(a.rigs.shoot(rig, way, now + 30)).toBe(false); expect(b.log).toEqual(['stung']); rig.on = false; expect(a.rigs.shoot(rig, way, now + 3000)).toBe(false) })
  test('getting out puts them next to it, not in it', () => { a.rigs.sit(key); a.rigs.key(key, now); tick(0.3, a); a.rigs.leave(); expect(a.log).toEqual(['put']); const [rig] = a.rigs.all.values(); expect(a.rigs.gap(rig, a.at!.clone().setY(a.at!.y + 0.05))).toBeGreaterThan(0.02); expect(a.rigs.mine).toBeNull() })
  test('grabbed out of it, or anything else like that, and they are not in it', () => { a.rigs.sit(key); a.fit = false; tick(0.1); expect(a.rigs.mine).toBeNull() })
  test('two of them sit down at once and one of them has it', () => { a.rigs.mine = key; b.rigs.mine = key; tick(0.1); expect(a.rigs.mine).toBe(key); expect(b.rigs.mine).toBeNull() })
  test('a brick that is in one is not on the board as well, whatever anybody else thinks', () => { a.rigs.sit(key); a.rigs.key(key, now); b.bricks.add({ id: 'w0', kind: 'wheel', at: new Vector3() }); b.rigs.keep('b', ['w0']); expect(count(b)).toBe(8) })
  test('it is there to be stood on', () => { a.rigs.sit(key); a.rigs.key(key, now); const m = new Moving(); m.begin(); a.rigs.solid(m); expect(m.parts.size).toBeGreaterThan(8); expect(a.rigs.boxes()).toHaveLength(m.parts.size) })
  test('what they say they are sat in is not mistaken for a cart', () => { expect(seatOf({ cart: { id: 'seat-a:1:x' } })).toBe('a:1:x'); expect(seatOf({ cart: { id: 'mini-3' } })).toBeNull(); expect(seatOf({})).toBeNull() })
  test('left on the floor with nobody in it, it goes eventually', () => { a.rigs.sit(key); a.rigs.key(key, now); const [rig] = a.rigs.all.values(); rig.at.set(3, 0, 3); a.rigs.leave(); tick(8); expect(rig.on).toBe(false); expect(a.rigs.all.size).toBe(1); rig.left = 200; tick(0.2); expect(a.rigs.all.size).toBe(0); expect(b.rigs.all.size).toBe(0) })
})
test('RISE and PITCH are what the seats were drawn for', () => { expect(PLANS.driver.tall * RISE).toBeCloseTo(0.192, 5); expect(PLANS.driver.wide * PITCH).toBeCloseTo(0.16, 5) })

describe('the same thing, five times the size, in the sandbox', () => {
  const said: MiniPlay[] = [], fate = { launched: 0, hurt: 0 }, at = (x: number, z: number) => new Vector3(SANDBOX.x + x, 1.2, SANDBOX.z + z)
  const start = (others: { id: string; map: 'sandbox'; cart?: { id: string; seat: number } }[] = []) => { said.length = 0; fate.launched = fate.hurt = 0; const stop = sand.start('b', new Map(others.map(o => [o.id, { ...o, head: { position: [SANDBOX.x + 19, 1.2, SANDBOX.z + 4], rotation: [0, 0, 0, 1] } } as never])), play => said.push(play), { fits: () => true, launch() { fate.launched++ }, hurt() { fate.hurt++ }, dummy: () => null }); sand.head.copy(at(20, -4)); return stop }
  const go = (seconds: number, s: Stick | null = null, t0 = 1000) => { for (let t = 0; t < seconds; t += DT) sand.step(DT, t0 + t * 1000, s, null) }

  test('there is nothing in the way of the board, the machine, or anybody walking up to it', () => {
    const over = sandboxSolids.filter(s => !s.handsPass && s.hx < 25 && s.hz < 25 && Math.abs(s.x - SANDBOX.x - BRICK_YARD.x) < s.hx + BRICK_YARD.half + 0.2 && Math.abs(s.z - SANDBOX.z - BRICK_YARD.z) < s.hz + BRICK_YARD.half + 0.2); expect(over).toHaveLength(1)
    const p = at(BRICK_PANEL.x - 1.2, BRICK_PANEL.z), was = p.clone(); sandboxFloor(p); collideSandbox(p, was, new Vector3(), 1.7, 0.3); expect(p.distanceTo(was)).toBeLessThan(0.01); expect(canDie(p)).toBe(true)
  })
  test('studs only go as far as the board does', () => { const stop = start(), edge = (STUDS - BRICK_YARD.studs) / 2; expect(sand.bricks.fits('two-two', [edge, edge, 0, 0])).toBe(true); expect(sand.bricks.fits('two-two', [edge - 1, edge, 0, 0])).toBe(false); expect(sand.bricks.fits('two-four', [STUDS - edge - 4, STUDS - edge - 2, 0, 0])).toBe(true); expect(sand.bricks.fits('two-four', [STUDS - edge - 3, STUDS - edge - 2, 0, 0])).toBe(false); expect(sand.bricks.fits('two-four', [STUDS - edge - 2, STUDS - edge - 4, 0, 1])).toBe(true); stop() })
  test('both of the ready made ones are one thing, and both of them go', () => {
    const stop = start(); for (const which of ['car', 'copter'] as const) { const seat = sand.model(which, 1000)!; expect(seat).toBeTruthy(); const ids = getConnectedBricks(sand.bricks, seat); expect({ which, many: ids.length }).toEqual({ which, many: MODELS[which].length }); const { pieces } = assemble(ids.map(i => sand.bricks.all.get(i)!), seat)!, made = madeOf(pieces); expect(trouble(made)).toBeNull(); expect(which === 'car' ? rolls(made) : lifts(made)).toBeGreaterThan(0.2) }
    expect(sand.bricks.all.size).toBe(MODELS.car.length + MODELS.copter.length); stop()
  })
  test('there is somewhere to stand on it, and not in it', () => {
    const stop = start(); expect(sandboxFloor(at(BRICK_YARD.x, BRICK_YARD.z))).toBeCloseTo(0.25, 5); const brick = sand.bricks.add({ id: 'x', kind: 'two-four', set: [24, 24, 0, 0] }), top = SPOT.out(brick.at.clone()); expect(sandboxFloor(top.clone().setY(1.2))).toBeCloseTo(0.25 + 0.48, 4)
    const was = top.clone().add(new Vector3(0, -top.y + 0.25, 1.4)), p = was.clone().setZ(top.z + 0.5); collideSandbox(p, was, new Vector3(0, 0, -4), 1.7, 0.3); expect(p.z).toBeGreaterThan(top.z + 0.65); stop(); expect(sandboxFloor(top.clone().setY(1.2))).toBeCloseTo(0.25, 5)
  })
  test('it starts, it drives off the board and across the floor, and it can be stood on the whole way', () => {
    const stop = start(), seat = sand.model('car', 1000)!; expect(sandRigs.sit(seat)).toBe(true); expect(sandRigs.key(seat, 2000)).toBe(true); const rig = sandRigs.all.get(seat)!, from = rig.at.clone(); go(3.5, stick({ go: -1 })); expect(rig.at.distanceTo(from) * 5).toBeGreaterThan(5); expect(rig.at.y).toBeLessThan(0.051)
    const deck = SPOT.out(rig.at.clone()); expect(sandboxFloor(deck.clone().setY(4))).toBeGreaterThan(1); expect(said.some(p => p.kind === 'rig')).toBe(true); expect(said.filter(p => p.kind === 'rig-at').length).toBeGreaterThan(10); stop()
  })
  test('off again over the board, and it clicks back on', () => { const stop = start(), seat = sand.model('car', 1000)!; sandRigs.sit(seat); sandRigs.key(seat, 2000); go(0.3, stick({ go: 1, steer: 0.6 })); go(1); sandRigs.key(seat, 4000); go(2, null, 5000); expect(sandRigs.all.size).toBe(0); expect([...sand.bricks.all.values()].filter(b => b.set)).toHaveLength(MODELS.car.length); expect(said.at(-1)?.kind).not.toBe('rig-break'); stop() })
  test('a hand through it is the end of it, and of whoever was in it, but not on the sofa\'s side of the line', () => {
    const stop = start(), seat = sand.model('car', 1000)!; sandRigs.sit(seat); sandRigs.key(seat, 2000); const rig = sandRigs.all.get(seat)!, old = rig.at.clone(); rig.at.copy(SPOT.into(at(10, 16).setY(0))); expect(sand.slap(rig.at.clone().setY(rig.at.y + 0.3), new Vector3(2, 0, 0), 3000, 0.1)).toBe(false); expect(sandRigs.all.size).toBe(1)
    rig.at.copy(old); expect(sand.slap(old.clone().setY(old.y + 0.3), new Vector3(2, 0, 0), 3000, 0.1)).toBe(true); expect(sandRigs.all.size).toBe(0); expect(sandRigs.mine).toBeNull(); expect(fate.hurt).toBe(1); expect([...sand.bricks.all.values()].every(b => !b.set)).toBe(true); expect(said.some(p => p.kind === 'rig-break')).toBe(true); stop()
  })
  test('somebody who turns up late is told about all of it, by whoever has been here longest', () => {
    const stop = start([{ id: 'c', map: 'sandbox' }]), seat = sand.model('car', 1000)!; sand.model('copter', 1001); sandRigs.key(seat, 2000); said.length = 0; sand.hear('c', { kind: 'bricks-please' }, 3000); expect(said.some(p => p.kind === 'rig' && p.pieces.length === MODELS.car.length)).toBe(true); expect(said.flatMap(p => p.kind === 'bricks' ? p.list : [])).toHaveLength(MODELS.copter.length); stop()
  })
  test('somebody arriving asks more than once, in case nobody has noticed them yet', () => { const stop = start([{ id: 'a', map: 'sandbox' }]), asked = () => said.filter(p => p.kind === 'bricks-please').length; go(0.5); expect(asked()).toBe(1); go(6, null, 1500); expect(asked()).toBe(3); stop(); const alone = start(); go(5); expect(asked()).toBe(0); alone() })
  test('whoever was driving has gone home, and it is not left with the engine running', () => {
    const others = new Map([['a', { id: 'a', map: 'sandbox' as const, head: { position: [0, 1, 0], rotation: [0, 0, 0, 1] }, cart: { id: '', seat: 0 } }]]), stop = sand.start('b', others as never, play => said.push(play), { fits: () => true, launch() {}, hurt() {}, dummy: () => null }), seat = sand.model('car', 1000)!; others.get('a')!.cart = { id: `seat-${seat}`, seat: 0 }; sandRigs.key(seat, 2000); const rig = sandRigs.all.get(seat)!; expect(sandRigs.boss(rig)).toBe('a'); others.clear(); go(9, null, 3000); expect(sandRigs.all.size).toBe(0); expect([...sand.bricks.all.values()].filter(b => b.set)).toHaveLength(MODELS.car.length); stop()
  })
  test('a brick out of the machine lands on the floor in front of it, and goes on the board', () => { const stop = start(), b = sand.make('two-four', 1000)!; go(3); expect(b.rest).toBe(true); const where = SPOT.out(b.at.clone()); expect(where.x - SANDBOX.x).toBeLessThan(BRICK_PANEL.x); expect(where.y).toBeLessThan(0.6); sand.take(b, 1); expect(sand.held(1)).toBe(b); expect(sand.put(b, [24, 24, 0, 0])).toBe(true); expect(sand.held(1)).toBeNull(); expect(b.set).toEqual([24, 24, 0, 0]); stop() })
})
