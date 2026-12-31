import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { readHunt } from '@/lib/btm'
import { colossal, launch, THROW } from '@/lib/colossal'
import { impact } from '@/lib/colossalBody'
import { LAND, landing, Limp } from '@/lib/colossalLimp'
import { Flop } from '@/lib/flop'

const DT = 1 / 60, UP = new Vector3(0, 1, 0)
describe('somebody who has been thrown', () => {
  test('goes over and over with their arms out, and ends up lying down', () => {
    const f = new Flop(), at = new Vector3(0, 12, 0), v = new Vector3(0, 9, -45); let over = 0, wide = 0
    expect(f.step(DT, 0, at, 0)).toBe(false)
    for (let i = 0; i < 90; i++) { v.y -= 4 * DT; at.addScaledVector(v, DT); expect(f.step(DT, 1, at, 0)).toBe(true); const up = UP.clone().applyQuaternion(f.turn).y; over = Math.min(over, up); for (const h of f.hands) { wide = Math.max(wide, h.distanceTo(f.chest)); expect(Number.isFinite(h.lengthSq())).toBe(true); expect(h.distanceTo(f.chest)).toBeLessThan(1.2) } expect(f.head.distanceTo(at)).toBeLessThan(1.1) }
    expect(over).toBeLessThan(-0.8); expect(wide).toBeGreaterThan(0.45)
    at.y = 0.16; for (let i = 0; i < 80; i++) f.step(DT, 2, at, 0)
    expect(Math.abs(UP.clone().applyQuaternion(f.turn).y)).toBeLessThan(0.2); expect(f.chest.y).toBeGreaterThan(0.2); expect(f.chest.y).toBeLessThan(0.5); for (const h of f.hands) expect(h.y).toBeGreaterThan(0.05)
    expect(f.step(DT, 0, at, 0)).toBe(false)
  })
  test('goes across most of a bedroom, and is still in one piece for it', () => {
    const far = (hand: number) => { const v = launch(new Vector3(0, 0.2, -hand))!, p = new Vector3(0, 11, 0); while (p.y > 0) { v.multiplyScalar(Math.exp(-THROW.drag * DT)); v.y -= 9.81 * THROW.falls * DT; p.addScaledVector(v, DT) } return Math.hypot(p.x, p.z) / 10 }
    expect(far(1.2)).toBeGreaterThan(9); expect(landing(THROW.most * LAND.loose)).not.toBe('torn')
  })
  test('comes off a wall, and off the floor, until there is not much left of it', () => {
    colossal.resize(true, -5000); colossal.aloft = true; colossal.limp = new Limp(new Vector3(0, 0, -30)); const wall = new Vector3(); impact(new Vector3(0, 1, -30), wall, false, 0); expect(wall.z).toBeGreaterThan(8)
    const floor = new Vector3(); impact(new Vector3(20, -20, 0), floor, true, 0); expect(floor.y).toBeGreaterThan(4); expect(floor.x).toBeGreaterThan(10); expect(colossal.limp.down).toBeLessThan(0)
    const last = new Vector3(); impact(new Vector3(6, -4, 0), last, true, 0); expect(last.y).toBe(0); expect(colossal.limp.down).toBeGreaterThanOrEqual(0); colossal.aloft = false; colossal.limp = null; colossal.resize(false, 0)
  })
  test('everybody else is told', () => { expect(readHunt({ match: 0, flop: 1 })).toMatchObject({ flop: 1 }); expect(readHunt({ match: 0, flop: 7 })).not.toHaveProperty('flop') })
})
