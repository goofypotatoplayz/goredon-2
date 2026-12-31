import { beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { NO_MATCH, Referee } from '../src/lib/btm'
import { mallContact, onOffer, spawnsOf, standsNow, startingPlaces } from '../src/lib/mall'
import { readPlay } from '../src/lib/playNews'
import { BLAST, BLAST_DOORS, blastDown, blastReady, blastSolids, collideLaboratory, dropBlast, GAPS, inLaboratory, LAB, LAB_BREAK, LAB_DEEP, LAB_ROOMS, LAB_SPAWNS, laboratoryContact, laboratoryFloor, raiseAll, setBlast, TANKS, VENT } from '../src/lib/laboratory'

const still = new Vector3(), { x: X, z: Z } = LAB
const step = (at: Vector3, dx: number, dz: number, tall: number, wide: number) => { const before = at.clone(); at.x += dx; at.z += dz; at.y = collideLaboratory(at, before, still.set(0, 0, 0), tall, wide); return at }
function walk(from: Vector3, dx: number, dz: number, metres: number, tall = 1, wide = 0.3) { const at = from.clone(); for (let i = 0; i < metres / 0.06; i++) step(at, dx * 0.06, dz * 0.06, tall, wide); return at }
/** Everywhere somebody this size can walk to from a place, to the nearest third of a metre */
function reach(from: { x: number; y: number; z: number }, tall: number, wide: number) {
  const G = 0.3, seen = new Map<string, Vector3>(), key = (p: Vector3) => `${Math.round((p.x - X) / G)},${Math.round(p.y / 0.7)},${Math.round((p.z - Z) / G)}`, start = new Vector3(from.x, from.y, from.z), queue = [start]; seen.set(key(start), start)
  while (queue.length) { const p = queue.pop()!; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = p.clone(); for (let i = 0; i < 3; i++) step(q, dx * G / 3, dz * G / 3, tall, wide); const k = key(q); if (!seen.has(k)) { seen.set(k, q); queue.push(q) } } }
  return [...seen.values()]
}
const near = (all: Vector3[], x: number, y: number, z: number, d = 0.6) => all.some(p => Math.hypot(p.x - x, p.z - z) < d && Math.abs(p.y - y) < 0.4)
beforeEach(raiseAll)

describe('the laboratory', () => {
  test('is a great deal bigger than it was, and has rooms in it that are too', () => { expect(LAB.east * LAB.south * 4).toBeGreaterThan(48 * 60 * 4); expect(LAB_ROOMS.filter(r => r.h > 9 && (r.x[1] - r.x[0]) * (r.z[1] - r.z[0]) > 1500).length).toBeGreaterThanOrEqual(4) })
  test('is where it says it is', () => { for (const s of LAB_SPAWNS) expect(inLaboratory(s.z)).toBe(true); expect(inLaboratory(LAB.z - LAB.south - 1) && inLaboratory(LAB.z + LAB.south + 1)).toBe(true) })
  test('has somewhere to stand for everybody, with nothing in the way of their heads', () => {
    expect(LAB_SPAWNS.length).toBeGreaterThanOrEqual(20 + LAB_DEEP - 1)
    const bad: unknown[] = []; for (const [i, s] of LAB_SPAWNS.entries()) { const floor = +(laboratoryFloor(new Vector3(s.x, s.y + 0.3, s.z)) - s.y).toFixed(2); if (floor) bad.push({ i, floor }); for (const up of [0.4, 1, 1.7]) for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (laboratoryContact(new Vector3(s.x + a, s.y + up, s.z + b))) bad.push({ i, up, a, b }) }
    expect(bad).toEqual([])
  })
  test('every room, the gallery and every start can be walked to, by a player and by something two metres tall', () => {
    for (const [tall, wide] of [[1, 0.3], [2, 0.5]] as const) {
      const all = reach(LAB_SPAWNS[1], tall, wide), missed = LAB_SPAWNS.filter(s => !near(all, s.x, s.y, s.z)).map(s => [s.x - X, s.z - Z]), rooms = LAB_ROOMS.filter(r => !all.some(p => p.x - X > r.x[0] && p.x - X < r.x[1] && p.z - Z > r.z[0] && p.z - Z < r.z[1])).map(r => r.id)
      expect({ tall, missed, rooms, up: near(all, X - 11, LAB.gallery, Z), over: near(all, X, LAB.gallery, Z + 7), other: near(all, X + 11, LAB.gallery, Z - 8) }).toEqual({ tall, missed: [], rooms: [], up: true, over: true, other: true })
      for (const p of all) expect(Math.abs(p.x - X) <= LAB.east && Math.abs(p.z - Z) <= LAB.south).toBe(true)
    }
  })
  test('every door down at once still leaves a way to everybody', () => {
    for (let i = 0; i < BLAST_DOORS.length; i++) dropBlast(i, 0); setBlast(1000)
    const all = reach(LAB_SPAWNS[1], 2, 0.5); expect(LAB_SPAWNS.filter(s => !near(all, s.x, s.y, s.z)).map(s => [s.x - X, s.z - Z])).toEqual([])
  })
  test('the vents let through somebody with no legs, and nothing that has to stand up', () => {
    const vents = GAPS.filter(g => g.high === VENT.high); expect(vents.length).toBeGreaterThan(3)
    for (const v of vents) for (const [tall, wide, through] of [[1, 0.3, true], [2, 0.5, false], [0.94, 0.5, true]] as const) { const from = v.on === 'x' ? new Vector3(X + v.at, 0, Z + v.line - 0.75) : new Vector3(X + v.line - 0.75, 0, Z + v.at), to = walk(from, v.on === 'x' ? 0 : 1, v.on === 'x' ? 1 : 0, 1.6, tall, wide), past = v.on === 'x' ? to.z > Z + v.line + 0.2 : to.x > X + v.line + 0.2; expect({ line: v.line, tall, wide, past }).toEqual({ line: v.line, tall, wide, past: through }) }
  })
  test('both long corridors can be run from one end to the other without stopping', () => { for (const x of [-14.4, 14.4]) for (const s of [-1, 1]) { const end = walk(new Vector3(X + x, 0, Z - 29 * s), 0, s, 57.5, 2, 0.5); expect(Math.abs(end.z - Z - 28.4 * s)).toBeLessThan(0.6) } })
})

describe('the doors in the ceiling', () => {
  const cross = (d: typeof BLAST_DOORS[number], from: number) => { const at = d.along === 'z' ? new Vector3(X + d.x, 0, Z + d.z + from * 1.2) : new Vector3(X + d.x + from * 1.2, 0, Z + d.z), to = walk(at, d.along === 'z' ? 0 : -from, d.along === 'z' ? -from : 0, 2.4), off = d.along === 'z' ? to.z - Z - d.z : to.x - X - d.x; return Math.sign(off) !== from }
  test('let anybody by until somebody hits a keypad, then nobody for four seconds, then anybody again', () => {
    for (const [i, d] of BLAST_DOORS.entries()) for (const from of [-1, 1] as const) {
      raiseAll(); expect(cross(d, from)).toBe(true); expect(dropBlast(i, 50_000)).toBe(true)
      for (const t of [0.3, 2, 3.95]) { setBlast(50_000 + t * 1000); expect({ i, t, by: cross(d, from) }).toEqual({ i, t, by: false }) }
      setBlast(50_000 + (BLAST.holds + BLAST.lift) * 1000 + 1); expect(cross(d, from)).toBe(true)
    }
    expect(BLAST.holds).toBe(4)
  })
  test('need a rest before they will do it again, and the others do not', () => {
    expect(dropBlast(0, 1000)).toBe(true); expect(dropBlast(0, 6000)).toBe(false); expect(blastReady(1, 6000)).toBe(true); expect(blastDown(0, 6000)).toBe(0); expect(dropBlast(0, 1000 + BLAST.again * 1000)).toBe(true); expect(dropBlast(99, 0)).toBe(false)
  })
  test('push somebody stood under one out of the way, and never into a wall', () => {
    for (const [i, d] of BLAST_DOORS.entries()) for (const off of [-0.2, 0, 0.2]) { raiseAll(); dropBlast(i, 0); const at = new Vector3(X + d.x + (d.along === 'x' ? off : 0.9), 0, Z + d.z + (d.along === 'z' ? off : 0.9)); for (let t = 0; t < 600; t += 16) { setBlast(t); step(at, 0, 0, 1, 0.3) } const away = Math.abs(d.along === 'z' ? at.z - Z - d.z : at.x - X - d.x); expect(away).toBeGreaterThanOrEqual(BLAST.thick / 2 + 0.29); expect(away).toBeLessThan(0.6); expect(at.y).toBe(0) }
  })
  test('have a keypad on each side, on a wall, at a height a hand gets to', () => {
    for (const d of BLAST_DOORS) { expect(d.pads.length).toBe(2); const sides = d.pads.map(({ at: [x, y, z], yaw }) => { expect(y).toBeGreaterThan(0.9); expect(y).toBeLessThan(1.6); expect(laboratoryContact(new Vector3(X + x - Math.sin(yaw) * 0.05, y, Z + z - Math.cos(yaw) * 0.05))).not.toBeNull(); expect(laboratoryContact(new Vector3(X + x + Math.sin(yaw) * 0.4, y, Z + z + Math.cos(yaw) * 0.4))).toBeNull(); return Math.sign(d.along === 'z' ? z - d.z : x - d.x) }); expect(sides.sort()).toEqual([-1, 1]) }
    expect(blastSolids.length).toBe(BLAST_DOORS.length); for (const s of blastSolids) expect(s.gone).toBe(true)
  })
})
describe('the one in the tank', () => {
  test('is sat inside it, out of sight of both doors of the room', () => {
    const [x, , z] = LAB_BREAK.at, tank = TANKS.find(t => Math.hypot(t.x + X - x, t.z + Z - z) < t.r)!; expect(tank).toBeDefined(); expect(tank.water).toBeUndefined(); expect(tank.open).toBeDefined()
    for (const [dx, dz] of [[-15.6, 4.5], [-15.6, 12.4]]) { let seen = true; for (let k = 0; k < 1; k += 0.01) { const p = new Vector3(X + dx + (x - X - dx) * k, 1.2, Z + dz + (z - Z - dz) * k); if (Math.hypot(p.x - x, p.z - z) < tank.r + 0.15) break; if (laboratoryContact(p)) seen = false } expect({ dz, seen }).toEqual({ dz, seen: false }) }
    const all = reach(LAB_SPAWNS[1], 1, 0.3); expect(near(all, X - 22.6, 0, Z + 12.2)).toBe(true)
  })
})
describe('getting there', () => {
  test('takes its turn on the stand the frontier, the silo and the war have', () => { expect([0, 1, 2, 3, 4, 5, 6, 7, 11].map(n => onOffer('laboratory', n))).toEqual([false, false, false, true, false, false, false, true, true]); for (const n of [0, 1, 2, 3]) expect(standsNow(n).length).toBe(4) })
  test('can be voted for, and starts with the Monster by the tanks and everybody else somewhere else', () => {
    const r = new Referee({ ...NO_MATCH, rounds: 3 }), here = new Map([['a', false], ['b', false], ['c', false]]); expect(r.vote('a', 'laboratory')).toBe(true); for (let t = 0; t < 12 && r.match.phase === 'waiting'; t++) r.update(1, here); expect(r.match.venue).toBe('laboratory')
    for (let i = 0; i < 40; i++) { const at = startingPlaces(6, 2, 'laboratory'); expect(new Set(at).size).toBe(6); at.forEach((n, who) => expect(n < LAB_DEEP).toBe(who === 2)); const him = spawnsOf('laboratory')[at[2]]; for (const [who, n] of at.entries()) if (who !== 2) expect(Math.hypot(spawnsOf('laboratory')[n].x - him.x, spawnsOf('laboratory')[n].z - him.z)).toBeGreaterThan(6) }
  })
  test('only a real door can be let go by somebody else', () => { expect(readPlay({ kind: 'lock', which: 3 })).toEqual({ kind: 'lock', which: 3 }); expect(readPlay({ kind: 'lock', which: BLAST_DOORS.length - 1 })).not.toBeNull(); for (const which of [-1, 8, 1.5, '2', null]) expect(readPlay({ kind: 'lock', which })).toBeNull() })
  test('is what the rest of the game bumps into there', () => { expect(mallContact(new Vector3(X, 0.05, Z + 4))?.y).toBe(1); expect(mallContact(new Vector3(X - 16.1, 1.5, Z))).not.toBeNull() })
})
