import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { AREAS, areaAt, GROWN, canSee, cargoContact, castRay, ceilingAt, centreOf, collideCargo, inFront, isSafe, LOCKERS, monsterNav, PLASMA, PROPS, SPAWN, WALLS } from '../src/lib/cargoLayout'
import { BODY_RADIUS } from '../src/lib/solids'

const nav = monsterNav()
const start = { x: 0, z: 0 }

describe('the cargo ship', () => {
  test('every room and hallway outside the safe zone can be walked to', () => {
    for (const a of AREAS) {
      if (a.id === 'spawn') continue
      const goal = nav.snap(a.id === 'plasma' ? { x: PLASMA.x, z: PLASMA.z + 6 } : centreOf(a)), path = nav.path(start, goal)
      expect([a.id, Math.hypot((path.at(-1) ?? start).x - goal.x, (path.at(-1) ?? start).z - goal.z) < 0.6]).toEqual([a.id, true])
      expect([a.id, areaAt(goal.x, goal.z) !== undefined]).toEqual([a.id, true])
    }
  })
  test('the monster can never stand in the safe zone', () => {
    for (let x = -4; x < 6; x += 0.25) for (let z = 28; z < 42; z += 0.25) if (isSafe(x, z)) expect(nav.isFree({ x, z })).toBe(false)
    expect(isSafe(SPAWN.x, SPAWN.z)).toBe(true)
  })
  test('there is a locker in every room and hallway but the plasma room and the one that grew', () => {
    for (const a of AREAS) expect([a.id, LOCKERS.some(l => l.area === a.id)]).toEqual([a.id, a.id !== 'plasma' && !GROWN.includes(a.id)])
    for (const l of LOCKERS) { const out = inFront(l); expect(ceilingAt(out.x, out.z)).toBeGreaterThan(2) }
  })
  test('someone running into walls never gets out of the ship', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let run = 0; run < 60; run++) {
      const a = AREAS[run % AREAS.length], c = a.id === 'plasma' ? { x: PLASMA.x, z: PLASMA.z + 6 } : GROWN.includes(a.id) ? centreOf(a) : inFront(LOCKERS.find(l => l.area === a.id)!)
      const body = new Vector3(c.x, 0, c.z), velocity = new Vector3(), before = new Vector3()
      let heading = random() * 6.3
      for (let i = 0; i < 1500; i++) {
        if (i % 60 === 0) heading = random() * 6.3
        velocity.set(Math.cos(heading) * 7, velocity.y - 9.81 / 60, Math.sin(heading) * 7)
        before.copy(body); body.addScaledVector(velocity, 0.05)
        const floor = collideCargo(body, before, velocity, 1)
        if (body.y < floor) { body.y = floor; velocity.y = random() < 0.1 ? 4.8 : 0 }
        if (!ceilingAt(body.x, body.z, body.y)) throw new Error(`${a.id}: out at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}`)
      }
    }
  })
  test('a walking player fits through every doorway', () => {
    // The monster is wider than a player, so its own paths prove it for all but the safe zone
    const body = new Vector3(SPAWN.x, 0, SPAWN.z), before = new Vector3(), velocity = new Vector3()
    for (let i = 0; i < 400; i++) { before.copy(body); velocity.set((0.95 - body.x) * 2, 0, -4); body.addScaledVector(velocity, 1 / 60); collideCargo(body, before, velocity, 1) }
    expect(body.z).toBeLessThan(28)
    expect(BODY_RADIUS).toBeLessThan(0.5)
  })
  test('walls and lockers block the view, open floor does not', () => {
    expect(canSee({ x: 0, z: -5 }, { x: 0, z: 8 })).toBe(true)
    expect(canSee({ x: 0, z: 0 }, { x: 0, z: -40 })).toBe(false) // The plasma tank
    expect(canSee({ x: 0, z: 0 }, { x: -20, z: 20 })).toBe(false)
  })
  test('bullets stop at walls and the floor', () => {
    expect(castRay(new Vector3(0, 1, 9.5), new Vector3(1, 0, 0), 50)).toBeLessThan(1.6)
    expect(castRay(new Vector3(0, 1, 5), new Vector3(0, -1, 0), 50)).toBeCloseTo(1)
    expect(castRay(new Vector3(0, 1, 5), new Vector3(0, 0, -1), 50)).toBeGreaterThan(10)
  })
  test('hands feel the floor, walls and ceiling', () => {
    expect(cargoContact(new Vector3(0, 0.05, 5))?.y).toBe(1)
    expect(cargoContact(new Vector3(0, 3.15, 5))?.y).toBe(-1)
    expect(cargoContact(new Vector3(-1.55, 1, 3))?.x).toBeCloseTo(1)
    expect(cargoContact(new Vector3(0, 1, 5))).toBeNull()
  })
  test('no prop stands in a hallway', () => {
    for (const p of PROPS) expect(areaAt(p.x, p.z)?.id.startsWith('hall')).toBe(false)
    expect(WALLS.length).toBeGreaterThan(100)
  })
})
