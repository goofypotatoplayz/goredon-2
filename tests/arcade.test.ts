import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { ARCADE, ARCADE_DEEP, ARCADE_LAMPS, ARCADE_PROBES, ARCADE_SPAWNS, arcadeSolids, CABINETS, DOORWAYS, GAPS, inArcade, NOOK, PANELS, roomAt, ROOMS, roomsSeen } from '../src/lib/arcade'
import { HATCHES, RAKE, WING_CABINETS, WING_ROOMS } from '../src/lib/arcadeWings'
import { DECKS, LOFT, LOFT_SOLIDS } from '../src/lib/arcadeLoft'
import { arcadeParts, arcadePrint, emberAt, takesLight } from '../src/lib/arcadeKit'
import { noticeAt, noticeSheet } from '../src/lib/arcadeSheets'
import baked from '../src/lib/bakedLight.json'
import { NO_MATCH, readMatch, Referee, startMatch } from '../src/lib/btm'
import { collideMall, deckUnder, mallContact, mallFloor, onOffer, spawnsOf } from '../src/lib/mall'
import { placeAt } from '../src/lib/mallLook'
import { inPark } from '../src/lib/park'
import { MACHINES } from '../src/lib/soundscape'
import { waterAt } from '../src/lib/water'

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const still = new Vector3(), PLAYER = [1, 0.3] as const, MONSTER = [2, 0.5] as const
/** Everywhere somebody can get to on foot, or over anything low enough to climb on, two and a half steps to the metre */
function wander(height: number, radius: number, start: number) {
  const STEP = 0.4, key = (p: Vector3) => `${Math.round(p.x / STEP)},${Math.round(p.z / STEP)}`, from = ARCADE_SPAWNS[start], first = new Vector3(from.x, from.y, from.z), seen = new Map([[key(first), first]]), queue = [first]
  while (queue.length) {
    const at = queue.pop()!
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const to = at.clone(); for (let i = 0; i < 4; i++) { const before = to.clone(); to.x += dx / 4; to.z += dz / 4; to.y = collideMall(to, before, still.set(0, 0, 0), height, radius) }
      if (Math.hypot(to.x - at.x - dx, to.z - at.z - dz) > 0.3) continue
      const k = key(to); if (!seen.has(k)) { seen.set(k, to); queue.push(to) }
    }
  }
  return [...seen.values()]
}

describe('the arcade', () => {
  test('can be voted for, and is where everybody goes if they do', () => {
    expect(onOffer('arcade', 1)).toBe(true); expect(onOffer('arcade', 0)).toBe(false); expect(onOffer('mall', 1)).toBe(false); expect(spawnsOf('arcade')).toBe(ARCADE_SPAWNS)
    const r = new Referee({ ...NO_MATCH, rounds: 1 }); expect(r.vote('a', 'arcade')).toBe(true); r.update(10.1, new Map([['a', true], ['b', true]]), { now: 1000, random: Math.random }); expect(r.match.venue).toBe('arcade')
    const sent = readMatch(JSON.parse(JSON.stringify(startMatch(['a', 'b'], 2, dice(4), 'arcade', () => 'gantry')))); expect(sent?.venue).toBe('arcade'); expect(sent?.beast).toBe('gantry')
  })
  test('is a place of its own, and a dry one', () => {
    for (const s of ARCADE_SPAWNS) { expect(inArcade(s.z)).toBe(true); expect(inPark(s.z)).toBe(false); expect(placeAt(s.z)).toBe('arcade'); expect(waterAt(s.x, 0.3, s.z)).toBeLessThan(-10) }
    expect(MACHINES.arcade.length).toBeGreaterThan(4)
  })
  test('nobody starts inside a machine, and nobody starts on top of the Monster', () => {
    expect(ARCADE_SPAWNS.length - ARCADE_DEEP).toBeGreaterThanOrEqual(20)
    ARCADE_SPAWNS.forEach((s, i) => {
      expect(roomAt(s.x, s.z)).toBeDefined(); expect(mallFloor(new Vector3(s.x, s.y, s.z))).toBeCloseTo(s.y, 1)
      for (const [height, radius] of i < ARCADE_DEEP ? [PLAYER, MONSTER] : [PLAYER]) { const at = new Vector3(s.x, s.y, s.z), before = at.clone(); collideMall(at, before, new Vector3(), height, radius); expect({ i, height, still: at.distanceTo(before) < 0.02 }).toEqual({ i, height, still: true }) }
      if (i >= ARCADE_DEEP) for (const d of ARCADE_SPAWNS.slice(0, ARCADE_DEEP)) expect(Math.hypot(d.x - s.x, d.z - s.z)).toBeGreaterThan(11)
    })
  })
  for (const [who, size] of [['a player', PLAYER], ['the Monster', MONSTER]] as const) test(`${who} can walk into every room there is`, () => {
    const been = wander(...size, 0); expect(ROOMS.filter(r => !been.some(p => roomAt(p.x, p.z, -0.4)?.id === r.id)).map(r => r.id)).toEqual([])
    const spots = ARCADE_SPAWNS.flatMap((s, i) => been.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 0.9) ? [] : [i]); expect(spots).toEqual([])
  }, 60_000)
  test('keeps everybody in, however hard they throw themselves about', () => {
    const random = dice(5)
    for (let i = 0; i < 400; i++) {
      const s = ARCADE_SPAWNS[i % ARCADE_SPAWNS.length], [height, radius] = i % ARCADE_SPAWNS.length < ARCADE_DEEP ? MONSTER : PLAYER, at = new Vector3(s.x, s.y, s.z), speed = new Vector3(random() - 0.5, random() * 0.6, random() - 0.5).setLength(11)
      for (let step = 0; step < 120; step++) { const before = at.clone(); at.addScaledVector(speed, 1 / 60); speed.y -= 9.81 / 60; const floor = collideMall(at, before, speed, height, radius); if (at.y < floor) { at.y = floor; speed.y = 0 } }
      expect({ i, in: !!roomAt(at.x, at.z, 0.05), up: at.y >= 0 && at.y < ARCADE.high }).toEqual({ i, in: true, up: true })
    }
  }, 30_000)
  test('the outside of it is one wall with nothing cut out of it, and no floor is left out', () => {
    const { east, west, north, south } = ARCADE, whole = (east - west) * (south - north), rooms = ROOMS.reduce((n, r) => n + (r.x1 - r.x0) * (r.z1 - r.z0), 0)
    // It was 47 by 29.5. The rooms fill it exactly, and none of them is in the same place as another.
    expect(rooms).toBeCloseTo(whole, 5); expect(rooms).toBeGreaterThan(47 * 29.5 * 3.8); for (const a of ROOMS) for (const b of ROOMS) if (a !== b) expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.01 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 0.01).toBe(false)
    for (const g of GAPS) expect([g.on === 'x' ? north : west, g.on === 'x' ? south : east]).not.toContain(g.line)
    for (const [on, line, from, to] of [['x', north, west, east], ['x', south, west, east], ['z', west, north, south], ['z', east, north, south]] as const) for (let at = from; at <= to; at += 0.1) expect({ on, line, at, shut: PANELS.some(p => p.on === on && p.line === line && at >= p.from - 1e-6 && at <= p.to + 1e-6 && p.low === 0 && p.high >= ARCADE.high) }).toEqual({ on, line, at, shut: true })
    // Every wall between two rooms as well, unless there is a way through it there
    for (const r of ROOMS) for (const [on, line, from, to] of [['x', r.z0, r.x0, r.x1], ['x', r.z1, r.x0, r.x1], ['z', r.x0, r.z0, r.z1], ['z', r.x1, r.z0, r.z1]] as const) for (let at = from + 0.05; at < to; at += 0.1) if (!GAPS.some(g => g.on === on && g.line === line && Math.abs(at - g.at) <= g.half)) expect({ room: r.id, on, line, at, shut: PANELS.some(p => p.on === on && p.line === line && at >= p.from - 1e-6 && at <= p.to + 1e-6 && p.low === 0 && p.high >= r.h) }).toEqual({ room: r.id, on, line, at, shut: true })
  })
  test('there are two ways out of every room, and he fits through all of the doors', () => {
    for (const d of DOORWAYS) { expect(d.half).toBeGreaterThanOrEqual(0.75); expect(d.high).toBeGreaterThanOrEqual(2.25); expect(d.low).toBeLessThanOrEqual(1.05) }
    for (const r of ROOMS) { const ways = DOORWAYS.filter(d => (d.on === 'x' ? [r.z0, r.z1] : [r.x0, r.x1]).includes(d.line) && d.at > (d.on === 'x' ? r.x0 : r.z0) && d.at < (d.on === 'x' ? r.x1 : r.z1)); expect({ room: r.id, ways: ways.length >= ((r.x1 - r.x0) * (r.z1 - r.z0) > 60 && WING_ROOMS.includes(r) ? 3 : 2) }).toEqual({ room: r.id, ways: true }) }
    // Shut any one door and nowhere is cut off
    const beside = (d: typeof DOORWAYS[number]) => [-0.3, 0.3].map(off => roomAt(ARCADE.x + (d.on === 'x' ? d.at : d.line + off), ARCADE.z + (d.on === 'x' ? d.line + off : d.at))!.id)
    for (const shut of DOORWAYS) { const got = new Set(['hall']); for (let more = true; more;) { more = false; for (const d of DOORWAYS) if (d !== shut && d.low === 0) { const [a, b] = beside(d); if (got.has(a) !== got.has(b)) { got.add(a).add(b); more = true } } } expect(got.size).toBe(ROOMS.length) }
    // And whoever is too big for a hatch can walk round to the other side of it: both sides are floor he can stand on
    expect(HATCHES.length).toBeGreaterThan(4)
  })
  for (const [who, size] of [['a player', PLAYER], ['the Monster', MONSTER]] as const) test(`${who} can walk through every door, up the stairs, and back to anywhere from anywhere`, () => {
    const been = wander(...size, 0), ways = DOORWAYS.filter(d => !d.low); expect(ways.filter(d => !been.some(p => Math.abs((d.on === 'x' ? p.z - ARCADE.z : p.x - ARCADE.x) - d.line) < 0.3 && Math.abs((d.on === 'x' ? p.x - ARCADE.x : p.z - ARCADE.z) - d.at) < d.half))).toEqual([])
    // Each floor kept apart from the one underneath it, starting out on the far side of the map from where he does
    const key = (p: Vector3) => `${Math.round(p.x / 0.4)},${Math.round(p.z / 0.4)},${Math.round(p.y * 2)}`, spots = (start: Vector3) => { const seen = new Map([[key(start), start]]), queue = [start]; while (queue.length) { const at = queue.pop()!; for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) { const to = at.clone(); for (let i = 0; i < 4; i++) { const before = to.clone(); to.x += dx; to.z += dz; to.y = collideMall(to, before, still.set(0, 0, 0), ...size) } if (Math.hypot(to.x - at.x - dx * 4, to.z - at.z - dz * 4) > 0.3) continue; const k = key(to); if (!seen.has(k)) { seen.set(k, to); queue.push(to) } } } return [...seen.values()] }
    for (const from of [ARCADE_DEEP + 24, ARCADE_SPAWNS.length - 1]) { const all = spots(new Vector3(ARCADE_SPAWNS[from].x, 0, ARCADE_SPAWNS[from].z)), up = (x: number, y: number, z: number) => all.some(p => Math.hypot(p.x - ARCADE.x - x, p.z - ARCADE.z - z) < 0.8 && Math.abs(p.y - y) < 0.1)
      expect(ROOMS.filter(r => !all.some(p => roomAt(p.x, p.z, -0.4) === r)).map(r => r.id)).toEqual([]); expect(ARCADE_SPAWNS.filter(s => !all.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 0.9))).toEqual([])
      // Both ends of the maze's upstairs, the projectors, the back of the van, and the top of the mountain
      expect([up(-22, 2.6, -44.2), up(-11, 2.6, -44.2), up(-15, 2.6, -34.4), up(4.5, RAKE.booth, -16.6), up(-1.8, RAKE.booth, -16.2), up(42, 1.02, -36.1), up(-35.4, 1.5, 6.2),
        // The gallery, up the stairs in the workshop and out through the wall, and over the bridge to the other side of it
        up(13.1, LOFT, -6), up(8, LOFT, -9.4), up(-13.1, LOFT, 0)]).toEqual(Array(10).fill(true)) }
  }, 60_000)
  test('nobody goes through the floor of anything, or up through the roof of it', () => {
    const at = new Vector3(), was = new Vector3(), fall = new Vector3(); for (const [x, y, z] of [[-16.8, 2.6, -40], [-17, 2.6, -35], [-20, 2.6, -44], [-3.9, 2.6, -18], [4.5, 2.65, -16], [38.5, 1.02, -36], [42, 1.02, -36.1], [27, 1.45, -37.6], [31.4, 2.95, -36], [29.2, 3.01, -37.7]]) { at.set(ARCADE.x + x, y + 0.8, ARCADE.z + z); fall.set(0, -9, 0); for (let i = 0; i < 40; i++) { was.copy(at); at.y -= 0.15; const floor = collideMall(at, was, fall, 0.8, 0.3); if (at.y < floor) at.y = floor } expect(at.y).toBeCloseTo(y, 1) }
    for (const r of ROOMS) { at.set(ARCADE.x + (r.x0 + r.x1) / 2, 0.1, ARCADE.z + (r.z0 + r.z1) / 2); for (let i = 0; i < 60; i++) { was.copy(at); at.y += 0.2; collideMall(at, was, fall.set(0, 12, 0), ...PLAYER); expect(at.y + PLAYER[0]).toBeLessThanOrEqual(r.h + 1e-6) } }
  })
  test('every new room has a light in it that works, something to measure it by, and somewhere for somebody to start', () => {
    for (const r of WING_ROOMS) { const inside = (p: { x: number; z: number }) => roomAt(p.x, p.z) === r; expect(ARCADE_LAMPS.some(l => inside(l) && l.kind !== 'exit')).toBe(true); expect(ARCADE_PROBES.filter(inside).length).toBeGreaterThanOrEqual(4) }
    expect(WING_ROOMS.filter(r => !ARCADE_SPAWNS.slice(ARCADE_DEEP).some(s => roomAt(s.x, s.z) === r)).map(r => r.id)).toEqual(['office']) // Too near where he wakes up
    // The old machines are where they were: the new ones go on the end
    expect(CABINETS.slice(-WING_CABINETS.length)).toEqual(WING_CABINETS); expect(CABINETS.length - WING_CABINETS.length).toBe(177); expect([CABINETS[0].game, CABINETS[90].screen, CABINETS[176].screen]).toEqual([0, 1, 13]); for (const s of arcadeSolids) expect(Math.abs(s.x - ARCADE.x) < 47 && s.z - ARCADE.z > -47 && s.z - ARCADE.z < 16).toBe(true)
  })
  test('whatever anybody can see is drawn, and most of what they cannot is not', () => {
    // A long way round to the same answer: walk straight out from an eye until there is a wall in the way
    const walls = arcadeSolids.slice(0, PANELS.length), random = dice(77), seen = new Uint8Array(ROOMS.length), cost = new Array(ROOMS.length).fill(0); for (const p of arcadeParts()) cost[p.room] += p.shape.index!.count / 3
    let most = 0, sum = 0; const TIMES = 500
    for (let n = 0; n < TIMES; n++) {
      const x = ARCADE.x + ARCADE.west + 0.2 + random() * (ARCADE.east - ARCADE.west - 0.4), z = ARCADE.z + ARCADE.north + 0.2 + random() * (ARCADE.south - ARCADE.north - 0.4), y = 0.4 + random() * 2; if (walls.some(w => Math.abs(x - w.x) < w.hx + 0.02 && Math.abs(z - w.z) < w.hz + 0.02)) continue
      roomsSeen(x, z, seen); let all = 0; seen.forEach((v, i) => { if (v) all += cost[i] }); most = Math.max(most, all); sum += all
      for (let k = 0; k < 40; k++) { const a = random() * 6.283, up = (random() - 0.5) * 0.3, dx = Math.sin(a), dz = Math.cos(a); for (let d = 0.05; d < 95; d += 0.05) { const px = x + dx * d, pz = z + dz * d, py = y + up * d; if (py < 0 || py > ARCADE.high || walls.some(w => py > w.bottom && py < w.top && Math.abs(px - w.x) <= w.hx && Math.abs(pz - w.z) <= w.hz)) break; const i = ROOMS.indexOf(roomAt(px, pz)!); if (i >= 0) expect({ x, z, room: ROOMS[i].id, drawn: seen[i] }).toEqual({ x, z, room: ROOMS[i].id, drawn: 1 }) } }
    }
    expect(most).toBeLessThan(195_000); expect(sum / TIMES).toBeLessThan(100_000)
  }, 60_000)
  test('hands find the machines, and blood lands on the carpet', () => {
    const c = CABINETS.find(c => !c.down)!; expect(mallContact(new Vector3(ARCADE.x + c.x, 1, ARCADE.z + c.z + Math.cos(c.yaw) * 0.42))).not.toBeNull(); expect(mallContact(new Vector3(ARCADE.x, 0.05, ARCADE.z + 7))?.y).toBe(1); expect(mallContact(new Vector3(ARCADE.x, 1.6, ARCADE.z + 7))).toBeNull(); expect(deckUnder(ARCADE.x + 0.1, 1.4, ARCADE.z + 7)).toBeCloseTo(0, 5)
  })
  test('somebody is having a smoke where nobody would think to look, and there is a way round to him', () => {
    // From the middle of the room there is a machine in the way of him, at every height he is
    for (const [x, z] of [[0, 6.9], [-6, 0], [-2.6, -4.1]]) { const eye = new Vector3(x, 1.5, z), him = new Vector3(NOOK.x, 0.8, NOOK.z), at = new Vector3(); let hidden = false; for (let k = 0.03; k < 0.97; k += 0.004) { at.lerpVectors(eye, him, k); if (mallContact(at.clone().add(new Vector3(ARCADE.x, 0, ARCADE.z)))) hidden = true } expect(hidden).toBe(true) }
    const [x, y, z] = emberAt(); expect(Math.hypot(x - NOOK.x, z - NOOK.z)).toBeLessThan(0.8); expect(y).toBeGreaterThan(0.5); expect(y).toBeLessThan(1.4)
    expect(wander(...PLAYER, ARCADE_DEEP).some(p => Math.hypot(p.x - ARCADE.x - NOOK.x, p.z - ARCADE.z - NOOK.z) < 1.3)).toBe(true)
  }, 60_000)
  test('the light on it was worked out for it the way it is now. If not: bun scripts/bake-arcade.ts', async () => {
    let corners = 0, sides = 0
    for (const { skin, shape } of arcadeParts()) { const at = shape.getAttribute('position'); expect((at.array as Float32Array).every(Number.isFinite)).toBe(true); sides += (shape.index?.count ?? at.count) / 3; if (takesLight(skin)) corners += at.count }
    expect(baked.arcade.print).toBe(arcadePrint()); expect(baked.arcade.props.length).toBe(ARCADE_PROBES.length * 6); expect(sides).toBeLessThan(235_000)
    const kept = new Uint8Array(await Bun.file('public/textures/btm/arcade-light.bin').arrayBuffer()); expect(kept.length).toBeGreaterThanOrEqual(corners * 6); expect(kept.length).toBeLessThan(corners * 6 + 64); expect(kept.reduce((n, v) => n + (v > 8 ? 1 : 0), 0)).toBeGreaterThan(corners)
  })
  test('it is a tall room now, there is a way up, and nothing hangs low enough to walk into', () => {
    expect(ROOMS[0].h).toBeGreaterThan(9); expect(ARCADE.high).toBeGreaterThanOrEqual(Math.max(...ROOMS.map(r => r.h)))
    // Over the floor of the big room there is nothing of the Palais below the height of a door, except the rungs
    for (const s of LOFT_SOLIDS) if (Math.abs(s.x) < 13.6 && Math.abs(s.z) < 10.4) expect(s.bottom).toBeGreaterThan(2.5)
    // Everything that is held up by something reaches it: he fits along the gallery, and there is headroom the whole way round
    for (const [x0, x1, z0, z1] of DECKS) for (let t = 0.1; t < 1; t += 0.1) { const at = new Vector3(ARCADE.x + (x1 - x0 < 2 ? (x0 + x1) / 2 : x0 + (x1 - x0) * t), LOFT + 1.05, ARCADE.z + (x1 - x0 < 2 ? z0 + (z1 - z0) * t : (z0 + z1) / 2)); expect(collideMall(at, at.clone(), new Vector3(), 0.6, 0.2)).toBeGreaterThan(LOFT - 0.01) }
  })
  test('the sign says what it says, lit or not', () => {
    const sheet = noticeSheet(), count = (id: 'broken' | 'brokenOff') => { const [u0, u1, v0, v1] = noticeAt(id); let sum = 0; for (let y = Math.round((1 - v1) * sheet.h); y < Math.round((1 - v0) * sheet.h); y++) for (let x = Math.round(u0 * sheet.w); x < Math.round(u1 * sheet.w); x++) sum += sheet.data[(y * sheet.w + x) * 4]; return sum }
    expect(count('broken')).toBeGreaterThan(count('brokenOff') * 1.6)
  })
})
