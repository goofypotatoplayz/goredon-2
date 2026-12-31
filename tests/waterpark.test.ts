import { existsSync } from 'node:fs'
import { beforeAll, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { collidePark, PARK, PARK_DEEP, PARK_PROBES, PARK_SPAWNS, parkBlocks, parkContact, parkFloor, parkPlanes, poolAt, rideSlide } from '../src/lib/park'
import { DOORS, RESORT, roomAt, ROOMS, roomsSeen, type RoomId } from '../src/lib/parkPlan'
import { WINGS } from '../src/lib/parkWings'
import { waterAt } from '../src/lib/water'

/** Somebody with no legs: how wide they are, how tall, and how far up they can get without jumping */
const PLAYER = { radius: 0.3, height: 1, step: 0.36 }, MONSTER = { radius: 0.5, height: 2, step: 0.7 }, CELL = 0.6
interface Spot { x: number; y: number; z: number; to: number[] }
/** Everywhere somebody can get to on foot, and where they can get to from each of those. In deep water they float, and have to find some steps. */
function walk({ radius, height, step }: typeof PLAYER, from: { x: number; y: number; z: number }) {
  const spots: Spot[] = [], seen = new Map<string, number>(), key = (x: number, y: number, z: number) => `${Math.round(x / CELL)},${Math.round(z / CELL)},${Math.round(y / 0.4)}`
  const add = (x: number, y: number, z: number) => { const k = key(x, y, z), has = seen.get(k); if (has !== undefined) return has; spots.push({ x, y, z, to: [] }); seen.set(k, spots.length - 1); return spots.length - 1 }
  const at = new Vector3(), was = new Vector3(), still = new Vector3(), land = () => collidePark(at, was, still.set(0, 0, 0), height, radius)
  add(from.x - PARK.x, from.y, from.z - PARK.z)
  for (let n = 0; n < spots.length; n++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = spots[n], tx = (Math.round(a.x / CELL) + dx) * CELL + PARK.x, tz = (Math.round(a.z / CELL) + dz) * CELL + PARK.z; let blocked = false
    at.set(a.x + PARK.x, a.y, a.z + PARK.z)
    for (let k = 0; k < 6 && !blocked; k++) {
      was.copy(at); const far = Math.hypot(tx - at.x, tz - at.z); if (far < 0.02) break
      const go = Math.min(far, 0.22) / far; at.x += (tx - at.x) * go; at.z += (tz - at.z) * go; const floor = land()
      if (floor > at.y + step) blocked = true
      else if (floor < at.y - 0.6) for (let fall = 0; fall < 160; fall++) { was.copy(at); at.y -= 0.25; const under = land(); if (under >= at.y) { at.y = under; break } }
      else at.y = floor
      at.y = Math.max(at.y, Math.min(at.y + 9, waterAt(at.x, at.y, at.z) - 0.62 * height))
    }
    if (blocked || key(at.x - PARK.x, at.y, at.z - PARK.z) === key(a.x, a.y, a.z)) continue
    const to = add(at.x - PARK.x, at.y, at.z - PARK.z); if (!a.to.includes(to)) a.to.push(to)
  }
  return spots
}
/** Which of those have a way back to the first of them */
function home(spots: readonly Spot[]) {
  const back: number[][] = spots.map(() => []), can = new Uint8Array(spots.length), next = [0]; spots.forEach((s, i) => s.to.forEach(j => back[j].push(i))); can[0] = 1
  while (next.length) for (const j of back[next.pop()!]) if (!can[j]) { can[j] = 1; next.push(j) }
  return can
}
const wing = (id: RoomId) => id !== 'old' && id !== 'hall'

test('everything it is built of has a picture to go on it', () => {
  const skins = new Set([...parkBlocks, ...parkPlanes].map(b => b.skin))
  for (const skin of skins) for (const file of [`${skin}.webp`, `${skin}-d.webp`]) expect([file, existsSync(`public/textures/btm/${file}`)]).toEqual([file, true])
})

describe('the waterpark, all of it', () => {
  let spots: Spot[] = [], can = new Uint8Array(0)
  beforeAll(() => { spots = walk(PLAYER, PARK_SPAWNS[PARK_DEEP]); can = home(spots) }, 60_000)
  test('has nearly four times the floor it used to', () => {
    const area = (ids: RoomId[]) => ids.reduce((n, id) => n + (ROOMS[id].x1 - ROOMS[id].x0) * (ROOMS[id].z1 - ROOMS[id].z0), 0), all = Object.keys(ROOMS) as RoomId[]
    expect(area(all)).toBeCloseTo((RESORT.east - RESORT.west) * (RESORT.south - RESORT.north), 0); expect(area(all) / area(['old', 'hall'])).toBeGreaterThan(3.7); expect(area(all) / ((PARK.east - PARK.west) * (PARK.south - PARK.north))).toBeGreaterThan(4)
    const cells = new Set(spots.map(s => `${Math.round(s.x / CELL)},${Math.round(s.z / CELL)}`)); expect(cells.size * CELL * CELL).toBeGreaterThan(35_000)
  })
  test('can be got round on foot, every room of it', () => { const got = new Map<string, number>(); for (const s of spots) got.set(roomAt(s.x, s.z), (got.get(roomAt(s.x, s.z)) ?? 0) + 1); for (const [id, r] of Object.entries(ROOMS)) expect({ id, enough: (got.get(id) ?? 0) * CELL * CELL > (r.x1 - r.x0) * (r.z1 - r.z0) * 0.7 }).toEqual({ id, enough: true }) })
  test('never keeps anybody: out of every new room, pool and pit there is a way back', () => { const stuck = spots.filter((s, i) => !can[i] && wing(roomAt(s.x, s.z))).map(s => `${roomAt(s.x, s.z)} ${s.x.toFixed(1)} ${s.y.toFixed(1)} ${s.z.toFixed(1)}`); expect(stuck.slice(0, 5)).toEqual([]) })
  test('has no way out of it, and nothing to fall through', () => {
    for (const s of spots) if (s.x < RESORT.west || s.x > RESORT.east || s.z < RESORT.north || s.z > RESORT.south || s.y < -5.1 || s.y > PARK.roof + 9 || !Number.isFinite(s.y)) throw new Error(`Got out at ${s.x} ${s.y} ${s.z}`)
    // Straight at each of the last walls, at every height
    for (const y of [0, 3, 8, 15, 25]) for (let i = 0; i < 40; i++) for (const [x, z, dx, dz] of [[RESORT.west + 1, RESORT.north + 2 + i * 4.7, -1, 0], [RESORT.east - 1, RESORT.north + 2 + i * 4.7, 1, 0], [RESORT.west + 2 + i * 5.2, RESORT.north + 1, 0, -1], [RESORT.west + 2 + i * 5.2, RESORT.south - 1, 0, 1]]) {
      const at = new Vector3(x + PARK.x, y, z + PARK.z), was = at.clone(); for (let k = 0; k < 8; k++) { was.copy(at); at.x += dx * 0.3; at.z += dz * 0.3; collidePark(at, was, new Vector3(dx, 0, dz), 1, 0.3) }
      expect(at.x > PARK.x + RESORT.west && at.x < PARK.x + RESORT.east && at.z > PARK.z + RESORT.north && at.z < PARK.z + RESORT.south).toBe(true)
    }
  })
  test('lets a Monster into every room as well', () => { const spots = walk(MONSTER, PARK_SPAWNS[PARK_DEEP + 24]), got = new Set(spots.map(s => roomAt(s.x, s.z))); expect(Object.keys(ROOMS).filter(id => !got.has(id as RoomId))).toEqual([]) }, 60_000)
  test('has at least two ways out of everywhere, all of them wide enough', () => {
    const ways = new Map<string, number>(); for (const d of DOORS) { const m = (d.from + d.to) / 2; for (const e of [-0.6, 0.6]) { const id = d.way === 'x' ? roomAt(m, d.at + e) : roomAt(d.at + e, m); ways.set(id, (ways.get(id) ?? 0) + 1) } expect(d.to - d.from).toBeGreaterThanOrEqual(2); expect(d.high - d.low).toBeGreaterThanOrEqual(2.35) }
    for (const id of Object.keys(ROOMS)) expect({ id, two: ways.get(id)! >= 2 }).toEqual({ id, two: true })
  })
  test('starts people all over it, on dry floor with nothing in the way', () => {
    expect(PARK_SPAWNS.length - PARK_DEEP).toBeGreaterThan(48); expect(new Set(PARK_SPAWNS.map(s => roomAt(s.x - PARK.x, s.z - PARK.z))).size).toBeGreaterThan(15)
    for (const s of PARK_SPAWNS) { const at = new Vector3(s.x, s.y, s.z), was = at.clone(), floor = collidePark(at, was, new Vector3(), 1, 0.3), here = `${s.x} ${s.z + 640}`; expect({ here, moved: at.distanceTo(was) > 0.02, off: Math.abs(floor - s.y) > 0.06, wet: !!poolAt(s.x, s.z) && s.y < 0 }).toEqual({ here, moved: false, off: false, wet: false }); expect({ here, near: spots.some(p => Math.abs(p.x + PARK.x - s.x) < 0.7 && Math.abs(p.z + PARK.z - s.z) < 0.7 && Math.abs(p.y - s.y) < 0.4) }).toEqual({ here, near: true }) }
  })
  test('has new slides that run all the way, and set people down somewhere they can leave', () => {
    const rides = WINGS.slides.filter(s => !s.lying); expect(rides.length).toBeGreaterThanOrEqual(8)
    for (const s of rides) {
      const at = s.at[0].clone().add(new Vector3(PARK.x, 0.02 - s.r, PARK.z)).addScaledVector(s.way[0], 0.6), v = s.way[0].clone().setY(0).setLength(1.6), end = s.at[s.at.length - 1], was = at.clone()
      let near = Infinity; for (let t = 0; t < 60; t += 1 / 72) { was.copy(at); if (rideSlide(at, v, 1 / 72) < 0) v.y -= 9.81 / 72; at.addScaledVector(v, 1 / 72); const floor = collidePark(at, was, v, 1, 0.3); if (at.y < floor) { at.y = floor; v.y = Math.max(0, v.y) } near = Math.min(near, Math.hypot(at.x - PARK.x - end.x, at.z - PARK.z - end.z)); if (near < 1) break }
      expect({ id: s.id, near: near < 1 }).toEqual({ id: s.id, near: true })
      const i = spots.findIndex(p => Math.hypot(p.x - end.x, p.z - end.z) < 1.4 && p.y < 0.5); expect({ id: s.id, out: i >= 0 && !!can[i] }).toEqual({ id: s.id, out: true })
    }
  })
  test('leaves out only what nobody could see', () => {
    // From the middle of each doorway, both sides of it are there; and never all of it at once
    for (const d of DOORS) { const m = (d.from + d.to) / 2, [x, z] = d.way === 'x' ? [m, d.at] : [d.at, m], seen = roomsSeen(x, z); for (const e of [-0.6, 0.6]) expect(seen.has(d.way === 'x' ? roomAt(x, z + e) : roomAt(x + e, z))).toBe(true) }
    let sum = 0, looks = 0
    for (const s of PARK_SPAWNS) {
      const x = s.x - PARK.x, z = s.z - PARK.z, round = roomsSeen(x, z), all = new Set<RoomId>()
      for (let a = 0; a < 8; a++) { const seen = roomsSeen(x, z, new Set(), a * Math.PI / 4); expect(seen.has(roomAt(x, z))).toBe(true); for (const id of seen) all.add(id); sum += seen.size; looks++ }
      expect([...all].sort()).toEqual([...round].sort())
    }
    console.log('rooms drawn, on average', (sum / looks).toFixed(1)); expect(sum / looks).toBeLessThan(9)
  })
  test('has its light measured in every room, and walls that stop a hand', () => {
    const rooms = new Set(PARK_PROBES.map(p => roomAt(p.x - PARK.x, p.z - PARK.z))); expect(rooms.size).toBe(Object.keys(ROOMS).length)
    for (const [x, z] of [[RESORT.west + 0.1, 0], [RESORT.east - 0.1, 60], [-60, RESORT.north + 0.1], [30, RESORT.south - 0.1]]) expect(parkContact(new Vector3(x + PARK.x, 1.4, z + PARK.z))).not.toBeNull()
    expect(parkFloor(new Vector3(PARK.x + 84, 0, PARK.z + 78))).toBeLessThan(-3)
  })
})
