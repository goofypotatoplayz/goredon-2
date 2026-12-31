import { beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { BRAZIERS, CASES, caseSolids, collideManor, cutOut, GAPS, GATES, gateSolids, HIDDEN, inManor, MANOR, MANOR_BREAK, MANOR_DEEP, MANOR_ROOMS, MANOR_SPAWNS, manorContact, manorFloor, manorRoomAt, MURAL, TOWER } from '../src/lib/manor'

const still = new Vector3(), { x: X, z: Z } = MANOR
const step = (at: Vector3, dx: number, dz: number, tall: number, wide: number) => { const before = at.clone(); at.x += dx; at.z += dz; at.y = collideManor(at, before, still.set(0, 0, 0), tall, wide); return at }
/** Everywhere somebody this size can walk to from a place, to the nearest third of a metre */
function reach(from: { x: number; y: number; z: number }, tall: number, wide: number) {
  const G = 0.3, seen = new Map<string, Vector3>(), key = (p: Vector3) => `${Math.round((p.x - X) / G)},${Math.round(p.y / 0.7)},${Math.round((p.z - Z) / G)}`, start = new Vector3(from.x, from.y, from.z), queue = [start]; seen.set(key(start), start)
  while (queue.length) { const p = queue.pop()!; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = p.clone(); for (let i = 0; i < 3; i++) step(q, dx * G / 3, dz * G / 3, tall, wide); const k = key(q); if (!seen.has(k)) { seen.set(k, q); queue.push(q) } } }
  return [...seen.values()]
}
const near = (all: Vector3[], x: number, y: number, z: number, d = 0.7) => all.some(p => Math.hypot(p.x - x, p.z - z) < d && Math.abs(p.y - y) < 0.4)
const open = (books: boolean) => { for (const s of caseSolids) s.gone = books; for (const s of gateSolids) s.gone = true }
beforeEach(() => open(false))

describe("Abaddon's Evil Manor Castle", () => {
  test('is where it says it is, and big enough to be lost in', () => { for (const s of MANOR_SPAWNS) expect(inManor(s.z)).toBe(true); expect(inManor(Z + MANOR.south)).toBe(true); expect(MANOR.east * MANOR.south * 4).toBeGreaterThan(6000); expect(MANOR_ROOMS.length).toBeGreaterThan(15) })
  test('cuts holes in things without losing any of them', () => {
    const area = (r: number[][]) => r.reduce((n, [a, b, c, d]) => n + (b - a) * (d - c), 0); expect(area(cutOut([0, 10], [0, 5], [[2, 4, 0, 2.5], [2.5, 3.5, 3, 4]]))).toBeCloseTo(50 - 5 - 1); expect(cutOut([0, 1], [0, 1], [[-1, 2, -1, 2]])).toEqual([])
  })
  test('nobody starts inside anything', () => {
    const bad: unknown[] = []; for (const [i, s] of MANOR_SPAWNS.entries()) { const floor = +(manorFloor(new Vector3(s.x, s.y + 0.3, s.z)) - s.y).toFixed(2); if (floor) bad.push({ i, floor }); for (const up of [0.4, 1, 1.7]) for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (manorContact(new Vector3(s.x + dx, s.y + up, s.z + dz))) bad.push({ i, up, dx, dz }) } expect(bad).toEqual([])
  })
  test('all of it can be walked to, by people and by what is after them, except for the bit behind the books', () => {
    for (const [tall, wide] of [[1, 0.3], [2, 0.5]] as const) {
      const all = reach(MANOR_SPAWNS[0], tall, wide), into = (r: typeof MANOR_ROOMS[number]) => all.some(p => p.x - X > r.x[0] + 0.4 && p.x - X < r.x[1] - 0.4 && p.z - Z > r.z[0] + 0.4 && p.z - Z < r.z[1] - 0.4 && Math.abs(p.y - r.y) < 0.5)
      expect(MANOR_ROOMS.filter(r => !into(r)).map(r => r.id)).toEqual([...HIDDEN]); expect(MANOR_SPAWNS.filter(s => manorRoomAt(s.x - X, s.y, s.z - Z)!.id !== HIDDEN[0] && !near(all, s.x, s.y, s.z)).map(s => [s.x - X, s.z - Z])).toEqual([])
      // Up into the roof, along behind the glass, and all the way up to the bell
      expect(near(all, X - 20.7, MANOR.rafters, Z - 10)).toBe(true); expect(near(all, MANOR_BREAK.at[0], MANOR.rafters, MANOR_BREAK.at[2] + 1.2, 0.9)).toBe(true); expect(near(all, X + 13, TOWER.belfry, Z + 18)).toBe(true)
    }
  }, 30_000)
  test('the books are the only way in there, and there is a way out the other side', () => {
    open(true); const all = reach(MANOR_SPAWNS[0], 2, 0.5), [r] = MANOR_ROOMS.filter(r => r.id === HIDDEN[0]); expect(near(all, X + (r.x[0] + r.x[1]) / 2, 0, Z + 22)).toBe(true); expect(CASES.length).toBeGreaterThanOrEqual(4); expect(CASES.filter(c => c.line === r.x[0] - 0.15 || c.line === r.x[1] + 0.15).length).toBe(2)
  })
  test('a gate across a way through is across all of it', () => {
    expect(GATES.length).toBeGreaterThanOrEqual(3); GATES.forEach((g, i) => { gateSolids[i].gone = false; const at = g.on === 'x' ? new Vector3(X + g.at, 0, Z + g.line - 1) : new Vector3(X + g.line - 1, 0, Z + g.at); for (let k = 0; k < 40; k++) step(at, g.on === 'x' ? 0 : 0.06, g.on === 'x' ? 0.06 : 0, 1, 0.3); expect(g.on === 'x' ? at.z < Z + g.line : at.x < X + g.line).toBe(true) })
  })
  test('gold is on a wall, at a height to be reached, with room to stand at it', () => {
    const all = reach(MANOR_SPAWNS[0], 1, 0.3); expect(BRAZIERS.length).toBeGreaterThanOrEqual(12)
    for (const b of BRAZIERS) { const [x, y, z] = b.at, s = Math.sin(b.yaw), c = Math.cos(b.yaw); expect({ b, wall: !!manorContact(new Vector3(X + x - s * 0.12, y, Z + z - c * 0.12)), clear: !manorContact(new Vector3(X + x + s * 0.5, y, Z + z + c * 0.5)), stood: near(all, X + x + s * 0.9, Math.floor(y / 4) * MANOR.up, Z + z + c * 0.9, 0.6) }).toEqual({ b, wall: true, clear: true, stood: true }) }
  })
  test('he is behind the picture, and cannot be got at through it', () => { const [x, y, z] = MANOR_BREAK.at; expect(Math.abs(x - X - MURAL.x)).toBeLessThan(MURAL.wide / 2); expect(z - Z).toBeLessThan(MURAL.z); expect(y).toBe(MANOR.rafters); expect(manorContact(new Vector3(X + MURAL.x, MURAL.y, Z + MURAL.z))).not.toBeNull() })
  test('the Monster has the front of the list, a long way from most of the rest', () => { expect(MANOR_DEEP).toBe(3); expect(MANOR_SPAWNS.length).toBeGreaterThan(MANOR_DEEP + 20); expect(GAPS.every(g => g.half > 0.6)).toBe(true) })
})
