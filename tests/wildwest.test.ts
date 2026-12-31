import { beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { NO_MATCH, Referee } from '../src/lib/btm'
import { deckUnder, mallContact, mallFloor, onOffer, spawnsOf, startingPlaces } from '../src/lib/mall'
import { placeAt } from '../src/lib/mallLook'
import { MOST_FALLEN, readPlay } from '../src/lib/playNews'
import { breakable, GONE, Ruin, STUMP, UP, type Part } from '../src/lib/westRuin'
import { HOLES } from '../src/lib/westCanyon'
import { MOVERS } from '../src/lib/westKit'
import { BRIDGES, collideWildwest, hoist, hoists, inWest, lift, mendWest, moving, ruin, settle, WEST, WEST_BREAK, WEST_DEEP, WEST_SPAWNS, westTown, wildwestContact, wildwestFloor, wildwestSolids } from '../src/lib/wildwest'

const { x: X, z: Z } = WEST, still = new Vector3(), before = new Vector3(), at = new Vector3()
const step = (p: Vector3, dx: number, dz: number, tall: number, wide: number) => { before.copy(p); p.x += dx; p.z += dz; p.y = collideWildwest(p, before, still.set(0, 0, 0), tall, wide); return p }
/** Everywhere somebody this size can walk to from a place: along, up, down and off the edge of things */
function reach(from: { x: number; y: number; z: number }, tall: number, wide: number) {
  const G = 0.4, seen = new Map<number, Vector3>(), key = (p: Vector3) => Math.round((p.x - X + 140) / G) * 4e6 + Math.round((p.y + 8) / 0.7) * 4000 + Math.round((p.z - Z + 120) / G), start = new Vector3(from.x, from.y, from.z), queue = [start], q = new Vector3(); seen.set(key(start), start)
  while (queue.length) { const p = queue.pop()!; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { q.copy(p); for (let i = 0; i < 4; i++) step(q, dx * G / 4, dz * G / 4, tall, wide); const k = key(q); if (!seen.has(k)) { const c = q.clone(); seen.set(k, c); queue.push(c) } } }
  return [...seen.values()]
}
const near = (all: readonly Vector3[], x: number, y: number, z: number, d = 1.3) => all.some(p => Math.hypot(p.x - X - x, p.z - Z - z) < d && Math.abs(p.y - y) < 0.5)
const settleAll = (now: number) => BRIDGES.forEach((_, i) => settle(i, lift(i, now)))
const centre = (p: Part) => new Vector3(X + (p.box.x0 + p.box.x1) / 2, (p.box.y0 + p.box.y1) / 2, Z + (p.box.z0 + p.box.z1) / 2)
beforeEach(mendWest)

/** One place to stand in every room, on every floor and at the top of everything there is a way up */
const PLACES: Record<string, readonly [number, number, number]> = {
  jail: [-65, 0.3, -14], 'the Dry Throat': [-44, 0.3, -14], 'its front rooms': [-50, 4.1, -14], 'its back rooms': [-44, 4.1, -25], 'its landing': [-39, 4.1, -14], 'the store': [-24, 0.3, -14], 'over the store': [-24, 4.1, -18], 'the bank': [-10, 0.3, -13], 'the vault': [-8.6, 0.3, -20.5], 'over the bank': [-10, 4.1, -15], 'the hotel': [16, 0.3, -14], 'the first floor': [16, 4.1, -14], 'the second floor': [16, 7.9, -14], 'the undertaker': [32, 0.3, -15], 'the livery': [50.5, 0, -20], 'the hayloft': [50, 4.6, -28],
  'the newspaper': [-63, 0.3, 14], 'the Lucky Stiff': [-38, 0.3, 14], 'its gallery': [-38, 4.1, 12.5], 'one side of it': [-46, 4.1, 13], 'the other': [-30, 4.1, 13], 'the stage': [-38, 1.6, 28], 'the barber': [-17, 0.3, 14], 'the forge': [-2, 0, 16], 'the dentist': [18, 0.3, 14], 'over the dentist': [18, 4.1, 16], 'the cantina': [37, 0.22, 16], 'its roof': [36, 4, 16],
  'the station': [0, 1.02, 46], 'the platform': [0, 1.02, 55], 'first class': [0.2, 1.26, 60], 'the other class': [-12.6, 1.26, 60], 'the boxcar': [-24.4, 1.26, 60], 'the trestle': [78, 0, 60],
  'Fort Regret': [-2, 0, -75], 'its west wall': [-28.9, 3.1, -80], 'its east wall': [24.9, 3.1, -80], 'its south-west tower': [-28.4, 5.6, -59.6], 'its north-east tower': [24.4, 5.6, -95.4], 'its south-east tower': [24.4, 5.6, -59.6], 'its north-west tower': [-28.4, 5.6, -95.4], 'Fort Parting': [100, 0, 0], 'the top of its wall': [84, 5, 10],
  church: [-92, 0.9, 0], 'the mine': [-116.7, 0, -51], 'the Anvil': [50, 6.2, -84], 'the wash, up': [70, WEST.wash, -90], 'the wash, down': [78, WEST.wash, 60], 'the rope bridge': [78, 0, 34], 'the homestead': [-63, 0.25, -44], 'Boot Hill': [-94, 0, 22], 'the far side': [104, 0, 56],
}

describe('Small Mercy', () => {
  test('is a place of its own, a long way past the strip mall', () => { for (const s of WEST_SPAWNS) { expect(inWest(s.z)).toBe(true); expect(placeAt(s.z)).toBe('wildwest') } expect(placeAt(Z + WEST.south)).toBe('wildwest'); expect(placeAt(-1500)).toBe('stripmall') })
  test('has somewhere to stand for everybody, on something, with nothing in the way of their heads', () => {
    const bad: unknown[] = []; for (const [i, s] of WEST_SPAWNS.entries()) { const floor = +(wildwestFloor(new Vector3(s.x, s.y + 0.3, s.z)) - s.y).toFixed(2); if (floor) bad.push({ i, floor }); for (const up of [0.4, 1, 1.7]) for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (wildwestContact(new Vector3(s.x + a, s.y + up, s.z + b))) bad.push({ i, up, a, b }) }
    expect(bad).toEqual([]); expect(WEST_SPAWNS.length).toBeGreaterThanOrEqual(20 + WEST_DEEP - 1)
  })
  for (const [tall, wide] of [[1, 0.3], [2, 0.5]] as const) test(`every room, every floor, every wall and both ends of the wash can be walked to by something ${tall === 1 ? 'the size of a player' : 'two metres tall'}, and there is no way out`, () => {
    const all = reach(WEST_SPAWNS[0], tall, wide)
    expect(Object.entries(PLACES).filter(([, p]) => !near(all, ...p)).map(([name]) => name)).toEqual([]); expect(WEST_SPAWNS.filter(s => !near(all, s.x - X, s.y, s.z - Z)).map(s => [s.x - X, s.y, s.z - Z])).toEqual([])
    const hole = (p: Vector3) => HOLES.some(([a, b, c, d]) => p.x - X > a - 0.7 && p.x - X < b + 0.7 && p.z - Z > c - 0.7 && p.z - Z < d + 0.7)
    expect(all.filter(p => Math.abs(p.x - X) > WEST.east || Math.abs(p.z - Z) > WEST.south || p.y < WEST.wash - 0.01 || p.y < -0.3 && !hole(p)).map(p => [p.x - X, p.y, p.z - Z])).toEqual([])
  }, 30_000)
  test('says how far down it is, from anywhere, and not only from close by', () => { expect(wildwestFloor(at.set(X - 38, 9, Z))).toBe(0); expect(wildwestFloor(at.set(X + 70, 12, Z - 70))).toBe(WEST.wash); expect(mallFloor(at.set(X - 2, 4, Z - 75))).toBeCloseTo(0, 5); expect(deckUnder(X, 9, Z)).toBeCloseTo(0, 5) })
  test('he is having one where nobody would look, behind bars, on a floor', () => { const [x, y, z] = WEST_BREAK.at; expect(Math.abs(wildwestFloor(at.set(x, y + 0.4, z)) - y)).toBeLessThan(0.08); expect(wildwestContact(at.set(x, y + 1, z))).toBeNull(); expect(near(reach(WEST_SPAWNS[4], 1, 0.3), x - X, y, z - Z, 4)).toBe(true) }, 20_000)
  test('is bigger than anywhere else, and not so big that a headset minds', () => { expect(westTown.parts.length).toBeGreaterThan(3000); expect(wildwestSolids.length).toBeLessThan(6500); expect(westTown.lamps.length).toBeLessThan(120); expect(westTown.parts.length).toBeLessThan(8192) })
})

describe('the bridges', () => {
  /** Tries to walk all the way across, from the far bank to inside, or back */
  const cross = (which: number, inwards: boolean) => {
    const { hinge: [x, , z], way: [wx, wz], long } = BRIDGES[which], from = inwards ? long + 1.6 : -1.4, to = inwards ? -1.2 : long + 1.4, p = new Vector3(X + x + wx * from, 0, Z + z + wz * from); let low = 0
    for (let i = 0; i < 260; i++) { step(p, wx * Math.sign(to - from) * 0.06, wz * Math.sign(to - from) * 0.06, 1, 0.3); low = Math.min(low, p.y) } const got = (p.x - X - x) * wx + (p.z - Z - z) * wz
    return { over: inwards ? got <= to : got >= to, low }
  }
  test('there are two, each with a lever at both ends that somebody can get to, and a drum that goes round', () => { expect(BRIDGES.length).toBe(2); const all = reach(WEST_SPAWNS[0], 1, 0.3); for (const [i, b] of BRIDGES.entries()) { expect(b.levers.length).toBe(2); for (const { at: [x, y, z] } of b.levers) expect(near(all, x, y, z, 1.2)).toBe(true); const [p, q] = b.levers.map(l => (l.at[0] - b.hinge[0]) * b.way[0] + (l.at[2] - b.hinge[2]) * b.way[1]); expect(p).toBeLessThan(0); expect(q).toBeGreaterThan(b.long * 0.8); expect(MOVERS.filter(m => m.rate === i && ['deck', 'drum', 'hand'].includes(m.kind)).length).toBe(4) } }, 20_000)
  test('can be walked over both ways when they are down, and not either way when they are up', () => {
    for (const which of BRIDGES.keys()) for (const inwards of [true, false]) { mendWest(); const down = cross(which, inwards); expect({ which, inwards, over: down.over, dry: down.low > -0.4 }).toEqual({ which, inwards, over: true, dry: true }); expect(hoist(which, 1, 0)).toBe(true); settleAll(60_000); const up = cross(which, inwards); expect({ which, inwards, over: up.over }).toEqual({ which, inwards, over: false }) }
  })
  test('take as long as they take, can be sent back half way, and are where they say they are while they do it', () => {
    for (const [which, b] of BRIDGES.entries()) {
      expect(lift(which, 0)).toBe(0); expect(hoist(which, 0, 0)).toBe(false); expect(hoist(which, 1, 1000)).toBe(true); expect(hoist(which, 1, 1100)).toBe(false); expect(moving(which, 1200)).toBe(true)
      const half = 1000 + b.takes * 500; expect(lift(which, half)).toBeCloseTo(0.5, 5); expect(hoist(which, 0, half)).toBe(true); expect(lift(which, half + b.takes * 250)).toBeCloseTo(0.25, 5); expect(lift(which, half + b.takes * 500 + 1)).toBe(0); expect(moving(which, half + b.takes * 500 + 1)).toBe(false)
      const far = wildwestSolids[b.first + b.slices - 1], tops = [0, 0.25, 0.5, 0.75, 1].map(up => { settle(which, up); return far.top }); for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1]); expect(tops[0]).toBeLessThan(0.1); expect(tops[4]).toBeGreaterThan(b.long * 0.9)
    }
  })
  test('carry anybody stood on the end of one, and do not work once they are kindling', () => {
    const b = BRIDGES[0], x = X + b.hinge[0] + b.way[0] * 3, z = Z + b.hinge[2] + b.way[1] * 3; settle(0, 0); const flat = wildwestFloor(at.set(x, 1, z)); expect(flat).toBeGreaterThan(-0.1); settle(0, 0.12); expect(wildwestFloor(at.set(x, 1.4, z))).toBeGreaterThan(flat + 0.3); settle(0, 0)
    ruin.take([b.part]); expect(wildwestFloor(at.set(x, 1, z))).toBeLessThan(-1.5); expect(hoist(0, 1, 5000)).toBe(false); mendWest(); expect(wildwestFloor(at.set(x, 1, z))).toBeCloseTo(flat, 5); expect(hoist(0, 1, 5000)).toBe(true)
  })
})

describe('what comes down', () => {
  test('nearly all of it: every part is somewhere, and stood on things that were put up first', () => {
    const { parts } = westTown; for (const p of parts.slice(1)) { expect(p.strength).toBeGreaterThan(0); for (const under of p.on) expect(under).toBeLessThan(p.id); expect(p.box.x1).toBeGreaterThanOrEqual(p.box.x0); expect(p.box.y1).toBeGreaterThanOrEqual(p.box.y0); expect(Math.abs(p.box.x0)).toBeLessThan(WEST.east + 2) }
    const kinds = new Set(parts.map(p => p.what)); for (const what of ['board', 'log', 'post', 'glass', 'adobe', 'stone', 'iron', 'cloth', 'barrel', 'crate', 'water', 'powder', 'roof', 'cactus'] as const) expect(kinds.has(what)).toBe(true)
  })
  test('a wall takes more than one fist, then has a hole in it that somebody can walk through', () => {
    const wall = westTown.parts.find(p => p.what === 'board' && p.box.y0 < 0.4 && p.box.y1 > 3.5 && p.box.z1 - p.box.z0 < 0.6 && p.box.x1 - p.box.x0 > 1.6 && p.solids.length === 1)!, c = centre(wall), { x: wx, z: wz } = c, blows: number[] = []
    c.y = wall.box.y0 + 1; expect(wildwestContact(c)).not.toBeNull(); const hits: number[][] = [], b = breakable(ruin, WEST, ids => hits.push(ids), (_a, _w, power) => blows.push(power)); let n = 0; while (ruin.stands(wall.id) && n++ < 9) { if (b.strike(c, new Vector3(0, 0, -1), 1)) ruin.take(hits[hits.length - 1]) }
    expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(5); expect(blows.length).toBeGreaterThan(0); expect(ruin.state[wall.id]).not.toBe(UP); for (const s of wall.solids) expect(wildwestSolids[s].gone).toBe(true)
    const p = new Vector3(wx, wall.box.y0, wz + 1.2); for (let i = 0; i < 40; i++) step(p, 0, -0.06, 1, 0.3); expect(p.z).toBeLessThan(wz - 0.8)
  })
  test('a slug goes through what a fist only annoys, and a small person can still do a window', () => {
    const pane = westTown.parts.find(p => p.what === 'glass' && p.solids.length)!; expect(ruin.hit(...centre(pane).sub(new Vector3(X, 0, Z)).toArray(), 0.3)).toContain(pane.id)
    const log = westTown.parts.find(p => p.what === 'log' && p.solids.length && ruin.near(...centre(p).sub(new Vector3(X, 0, Z)).toArray(), 0.4)[0] === p)!, c = centre(log).sub(new Vector3(X, 0, Z)); expect(ruin.hit(...c.toArray(), 1)).not.toContain(log.id); mendWest(); const fists = () => { mendWest(); let n = 0; while (!ruin.hit(...c.toArray(), 1).includes(log.id) && n++ < 40); return n }, slugs = () => { mendWest(); let n = 0; while (!ruin.hit(...c.toArray(), 2.4).includes(log.id) && n++ < 40); return n }; expect(slugs()).toBeLessThan(fists())
  })
  test('the water tower comes down when two of its legs have gone, and not when one has', () => {
    const tanks = westTown.parts.filter(p => p.what === 'water'); expect(tanks.length).toBe(2)
    for (const tank of tanks) {
      mendWest(); const under = new Set<number>(), dig = (id: number) => { for (const u of westTown.parts[id].on) if (!under.has(u)) { under.add(u); dig(u) } }; dig(tank.id); const legs = [...under].filter(id => westTown.parts[id].box.y0 < 0.2 && westTown.parts[id].box.y1 > 4); expect(legs.length).toBeGreaterThanOrEqual(4)
      ruin.take([legs[0]]); expect(ruin.stands(tank.id)).toBe(true); ruin.take([legs[1]]); expect(ruin.stands(tank.id)).toBe(false); for (const s of tank.solids) expect(wildwestSolids[s].gone).toBe(true)
    }
  })
  test('whatever was stood on something goes with it, later the further off it was, and nothing is left up in the air', () => {
    const fronts = westTown.parts.filter(p => p.box.x0 > -56 && p.box.x1 < -32 && p.box.z0 > -28 && p.box.z1 < -9 && p.box.y0 < 0.5 && p.box.y1 > 3); expect(fronts.length).toBeGreaterThan(10); const falls = ruin.take(fronts.map(p => p.id), { x: -44, y: 1, z: -10 })
    expect(falls.length).toBeGreaterThan(fronts.length * 2); expect(falls.filter(f => !f.hit).every(f => f.after > 0)).toBe(true); expect(new Set(falls.map(f => f.part.id)).size).toBe(falls.length)
    for (const p of westTown.parts) if (p.id && p.on.length && ruin.stands(p.id)) expect(p.on.some(ruin.stands)).toBe(true); for (const p of westTown.parts) if (ruin.state[p.id] === STUMP && p.on.length) expect(p.on.some(ruin.stands)).toBe(true)
    const upstairs = wildwestFloor(at.set(X - 44, 5, Z - 14)); expect(upstairs).toBeLessThan(1)
  })
  test('powder sees to everything around it, and to any more of it', () => { const keg = westTown.parts.find(p => p.what === 'powder')!, gave = ruin.hit(...centre(keg).sub(new Vector3(X, 0, Z)).toArray(), 1); expect(gave).toContain(keg.id); expect(gave.length).toBeGreaterThan(2) })
  test('every single part of it can go at once, twice, and all of it gets put back for the next match', () => {
    const was = wildwestSolids.map(s => !!s.gone), all = westTown.parts.slice(1).map(p => p.id); ruin.take(all); expect(ruin.broken).toBe(all.length); expect(ruin.take(all)).toEqual([]); for (const p of westTown.parts.slice(1)) for (const s of p.solids) if (!wildwestSolids[s].gone) throw new Error(`${p.id} is still there`)
    // The ground is not one of the parts
    expect(wildwestFloor(at.set(X, 1, Z))).toBe(0); hoist(1, 1, 0); mendWest(); expect(ruin.broken).toBe(0); expect(hoists.every(h => !h.to)).toBe(true); expect(wildwestSolids.map(s => !!s.gone)).toEqual(was)
  })
})

describe('telling everybody else', () => {
  test('somebody who walks in late sees exactly what everybody else does, however it was broken', () => {
    const { parts } = westTown, theirs = new Ruin(parts, wildwestSolids.map(s => ({ ...s }))); let seed = 7; const k = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 60; i++) { const p = parts[1 + Math.floor(k() * (parts.length - 1))], c = centre(p); ruin.take(ruin.hit(c.x - X, c.y, c.z - Z, 3), { x: c.x - X, y: c.y, z: c.z - Z }) }
    const said = ruin.tell(), heard = readPlay({ kind: 'ruins', n: 4, all: said, up: [true, false] }); expect(ruin.broken).toBeGreaterThan(60); if (heard?.kind !== 'ruins') throw new Error('nobody heard'); theirs.learn(heard.all); expect([...theirs.state]).toEqual([...ruin.state]); expect(theirs.tell()).toBe(said); expect(theirs.learn(said)).toEqual([])
  })
  test('the same hits give the same mess in everybody\'s game, whatever order they turn up in', () => {
    const { parts } = westTown, a = new Ruin(parts, wildwestSolids.map(s => ({ ...s }))), b = new Ruin(parts, wildwestSolids.map(s => ({ ...s }))), hits = [40, 300, 301, 700, 1200, 1201, 1202, 1900, 2600, 3300].map(id => [id]); for (const h of hits) a.take(h); for (const h of [...hits].reverse()) b.take(h); expect([...b.state].map(s => s === UP)).toEqual([...a.state].map(s => s === UP)); expect([...a.state].some(s => s === GONE || s === STUMP)).toBe(true)
  })
  test('only sensible news about it is believed', () => {
    const good = { kind: 'ruin', n: 3, parts: [4, 9], at: [X, 1, Z], way: [0, 0, -1], power: 1.4 }; expect(readPlay(good)).toEqual(good as never)
    for (const bad of [{ parts: [] }, { parts: [0] }, { parts: [-1] }, { parts: [1.5] }, { parts: ['4'] }, { parts: [9000] }, { parts: Array.from({ length: MOST_FALLEN + 1 }, (_, i) => i + 1) }, { parts: 4 }, { n: -1 }, { n: 0.5 }, { at: [0, 1] }, { at: [0, NaN, 0] }, { way: [90, 0, 0] }, { way: null }, { power: 0 }, { power: -2 }, { power: 900 }, { power: '3' }]) expect(readPlay({ ...good, ...bad })).toBeNull()
    expect(readPlay({ kind: 'ruins-please' })).toEqual({ kind: 'ruins-please' }); for (const bad of [{ all: 'xyz' }, { all: 'f'.repeat(5000) }, { all: 7 }, { up: [true] }, { up: [1, 0] }, { n: 'a' }]) expect(readPlay({ kind: 'ruins', n: 1, all: '0f', up: [false, false], ...bad })).toBeNull()
    expect(readPlay({ kind: 'hoist', which: 1, up: true })).toEqual({ kind: 'hoist', which: 1, up: true }); for (const which of [-1, 2, 0.5, '0', null]) expect(readPlay({ kind: 'hoist', which, up: true })).toBeNull(); expect(readPlay({ kind: 'hoist', which: 0, up: 1 })).toBeNull()
  })
})

describe('getting there', () => {
  test('can be voted for from the start, and the Monster starts a long way from everybody else', () => {
    const r = new Referee(NO_MATCH), here = new Map([['a', false], ['b', false], ['c', false]]); expect(r.vote('a', 'wildwest')).toBe(true); for (let t = 0; t < 12 && r.match.phase === 'waiting'; t++) r.update(1, here); expect(r.match.venue).toBe('wildwest'); expect([0, 1, 4, 8].map(n => onOffer('wildwest', n))).toEqual([true, false, true, true])
    for (let i = 0; i < 40; i++) { const at = startingPlaces(6, 2, 'wildwest'), him = spawnsOf('wildwest')[at[2]]; expect(new Set(at).size).toBe(6); for (const [who, n] of at.entries()) { expect(n < WEST_DEEP).toBe(who === 2); if (who !== 2) expect(Math.hypot(spawnsOf('wildwest')[n].x - him.x, spawnsOf('wildwest')[n].z - him.z)).toBeGreaterThan(9) } }
  })
  test('is what the rest of the game bumps into there', () => { expect(mallContact(new Vector3(X, 0.05, Z))?.y).toBe(1); const wall = westTown.parts.find(p => p.what === 'board' && p.solids.length && p.box.y0 < 0.4 && p.box.y1 > 3.5)!; expect(mallContact(centre(wall))).not.toBeNull(); ruin.take([wall.id]); for (const s of wall.solids) expect(wildwestSolids[s].gone).toBe(true) })
})
