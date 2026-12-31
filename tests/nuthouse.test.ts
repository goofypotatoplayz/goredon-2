import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { areaAt, cargoFloor, ceilingAt, collideCargo, monsterNav } from '../src/lib/cargoLayout'
import { AT_WINDOW, DOORS, DUCT, nutNav, POSTS, ROOMS, roomUp, RUN_UP, STAIRS, UP } from '../src/lib/nuthouse'
import { Tumble } from '../src/lib/tumble'

const walk = (body: Vector3, to: readonly [number, number], seconds = 6) => {
  const speed = new Vector3(), was = new Vector3(); let floor = body.y
  for (let i = 0; i < seconds * 60; i++) {
    was.copy(body); const dx = to[0] - body.x, dz = to[1] - body.z, d = Math.hypot(dx, dz); if (d < 0.06) break
    body.x += dx / d * Math.min(d, 3 / 60); body.z += dz / d * Math.min(d, 3 / 60); speed.y -= 9.8 / 60; body.y += speed.y / 60
    floor = Math.max(collideCargo(body, was, speed, 1), cargoFloor(new Vector3(body.x, was.y, body.z))); if (body.y <= floor) { body.y = floor; speed.y = 0 }
  }
  return body
}
describe('the restaurant', () => {
  test('is up the stairs from the lobby, and every room of it can be walked to', () => {
    const body = new Vector3(16.5, 0, 12); expect(areaAt(body.x, body.z)?.id).toBe('lobby')
    walk(body, [16.5, 23]); expect(body.y).toBeCloseTo(UP, 3)
    for (const [to, room] of [[[13.8, 23], 'dining'], [[13.8, 17.4], 'dining'], [[1, 17.2], 'left-hall'], [[-3.2, 17.4], 'left-hall'], [[-3.2, 21], 'office'], [[-3.2, 24.8], 'right-hall'], [[1.4, 25.2], 'right-hall'], [[1.4, 21], 'front-hall'], [[4, 21], 'dining'], [[4, 18.4], 'dining'], [[12.6, 18.4], 'dining'], [[12.6, 26], 'kitchen'], [[4, 28.5], 'kitchen'], [[1.4, 28.6], 'pantry'], [[0.4, 29.4], 'pantry']] as const) {
      walk(body, to); expect([roomUp(body.x, body.z)?.id, Math.round(body.y * 100) / 100, Math.hypot(body.x - to[0], body.z - to[1]) < 0.1]).toEqual([room, UP, true])
    }
  })
  test('and back down again', () => { const body = walk(new Vector3(16.5, UP, 23), [16.5, 11.6], 8); expect(body.y).toBeCloseTo(0, 3); expect(areaAt(body.x, body.z)?.id).toBe('lobby') })
  test('nobody downstairs has lost their ceiling', () => { for (const [x, z] of [[0, 18], [13, 20], [8, 28], [4, 7]] as const) { const a = areaAt(x, z); if (a) expect(ceilingAt(x, z)).toBe(a.height) } expect(ceilingAt(0, 21, UP)).toBeCloseTo(UP + 3.2) })
  test('it sits on top of everything under it', () => { for (const r of ROOMS) for (let x = r.x0 + 0.1; x < r.x1; x += 0.7) for (let z = r.z0 + 0.1; z < r.z1; z += 0.7) expect((areaAt(x, z)?.height ?? 0)).toBeLessThan(UP - 0.4) })
  test('nothing downstairs can use the stairs', () => { const nav = monsterNav(); for (let z = STAIRS.z0 + 0.6; z < STAIRS.z1; z += 0.5) expect(nav.isFree({ x: 16.5, z })).toBe(false) })
  test('the staff can get everywhere they go', () => {
    const nav = nutNav(), spots = [POSTS.peanut, POSTS.wally, POSTS.sammy, POSTS.pip, RUN_UP, AT_WINDOW, DUCT.in, DUCT.out, ...DOORS.flatMap(d => [d.out, d.in])]
    for (const a of spots) for (const b of spots) if (a !== b) { const way = nav.path(a, b), end = way[way.length - 1]; expect(end && Math.hypot(end.x - b.x, end.z - b.z)).toBeLessThan(0.75) }
  })
})

describe('cardboard', () => {
  test('goes over on to its face or its back, never on to an edge', () => {
    for (const lean of [[2, 0.3, 0], [-1.4, 0, 0.6], [0.4, 1, -2]] as const) {
      const card = new Tumble({ at: new Vector3(0, 1, 0), speed: new Vector3(1, 0.4, 0), spin: new Vector3(...lean), rest: 0.03, flat: new Vector3(0, 0, 1) })
      for (let i = 0; i < 400 && !card.still; i++) card.step(1 / 60, () => 0)
      expect(card.still).toBe(true); expect(card.at.y).toBeCloseTo(0.03, 3); expect(Math.abs(new Vector3(0, 0, 1).applyQuaternion(card.turn).y)).toBeGreaterThan(0.999)
    }
  })
})
