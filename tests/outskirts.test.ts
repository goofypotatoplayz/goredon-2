import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { CAR_KINDS, carShape } from '../src/lib/carShape'
import { BEYOND, CLOSED, EXITS, FAR_CARS, FAR_LAMPS, farYard } from '../src/lib/outskirts'
import { CAR, collideStripmall, STREET } from '../src/lib/stripmall'

describe('the end of the road', () => {
  test('is closed: nobody can walk, jump or squeeze past the roadworks', () => {
    const at = new Vector3(), was = new Vector3(), still = new Vector3(); expect(EXITS.length).toBe(10); expect(CLOSED.length).toBe(EXITS.length)
    for (const { along, end, mid, wide, edge } of EXITS) for (let off = -wide / 2 + 0.4; off <= wide / 2 - 0.4; off += 0.7) for (const jump of [0, 1]) {
      const from = edge - end * 6; at.set(STREET.x + (along === 'x' ? from : mid + off), 1.7 + jump, STREET.z + (along === 'x' ? mid + off : from))
      for (let i = 0; i < 120; i++) { was.copy(at); at[along] += end * 0.1; at.y = collideStripmall(at, was, still.set(0, 0, 0), 1.7, 0.25) || at.y }
      const far = (at[along] - (along === 'x' ? STREET.x : STREET.z)) * end; expect(far).toBeLessThan(Math.abs(edge) + 0.01)
    }
  })
  test('is not the end of what can be seen', () => {
    for (const { along, end, mid, edge } of EXITS) { const out = FAR_CARS.filter(c => { const a = along === 'x' ? c.x : c.z, b = along === 'x' ? c.z : c.x; return (a - edge) * end > 0 && Math.abs(b - mid) < 6 }); expect(out.length).toBeGreaterThan(2) }
    for (const [x, , z] of FAR_LAMPS) expect(Math.abs(x) > STREET.east || Math.abs(z) > STREET.south).toBe(true); expect(FAR_LAMPS.length).toBe(EXITS.length * 4); expect(BEYOND).toBeGreaterThan(60); expect(farYard).toBeDefined()
  })
})
describe('parked cars', () => {
  for (const kind of CAR_KINDS) test(`a ${kind} is about the size of what people bump into, near or far`, () => {
    for (const rough of [false, true]) { const shape = carShape(kind, rough); shape.computeBoundingBox(); const { min, max } = shape.boundingBox!; for (const n of shape.getAttribute('position').array) if (!Number.isFinite(n)) throw new Error('a hole in it')
      expect(max.z).toBeLessThan(CAR.long + 0.12); expect(min.z).toBeGreaterThan(-CAR.long - 0.12); expect(max.z - min.z).toBeGreaterThan(4.3); expect(min.y).toBeGreaterThan(-0.02); const roof = (kind === 'van' ? CAR.van : CAR.roof) + 0.06, at = shape.getAttribute('position'); let over = 0; for (let i = 0; i < at.count; i++) if (at.getY(i) > roof) { over++; /* The aerial, and nothing else */ expect(at.getY(i)).toBeLessThan(roof + 0.45) } expect(over / at.count).toBeLessThan(0.03); expect(max.x).toBeLessThan(CAR.wide + 0.2); expect(max.x + min.x).toBeCloseTo(0, 0) }
    expect(carShape(kind, true).getAttribute('position').count).toBeLessThan(carShape(kind).getAttribute('position').count)
  })
})
