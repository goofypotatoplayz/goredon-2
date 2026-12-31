import { describe, expect, test } from 'bun:test'
import { Vector3, type BufferGeometry } from 'three'
import { readdirSync, readFileSync } from 'node:fs'
import { boneEnd, fringe, INSIDE, noodles, thickness, toothShape, tuft } from '../src/lib/noodle'

/** How much of a closed shape there is. Comes out negative if it has been built inside out. */
const volume = (shape: BufferGeometry) => {
  const at = shape.getAttribute('position'), index = shape.getIndex()!, [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  let sum = 0
  for (let i = 0; i < index.count; i += 3) sum += a.fromBufferAttribute(at, index.getX(i)).dot(b.fromBufferAttribute(at, index.getX(i + 1)).cross(c.fromBufferAttribute(at, index.getX(i + 2)))) / 6
  return sum
}

describe('what everybody is full of', () => {
  const edge = fringe({ seed: 5, count: 30, radius: 1, long: [0.1, 0.6], r: [0.03, 0.06] }), loose = tuft({ seed: 9, count: 12, spread: 0.6, long: [0.3, 0.9], r: [0.03, 0.05], pinched: 4 })
  test('nothing has a point on it: every end is as round as it is wide', () => {
    for (const n of [...edge, ...loose]) {
      const near = thickness(n, 1 - n.r * 0.3 / n.long)
      // A cone that long would be down to a sliver this close to its tip
      expect(near).toBeGreaterThan(n.r * 0.3); expect(thickness(n, 1)).toBeCloseTo(0, 6)
      for (let t = 0; t < 0.9; t += 0.05) expect(thickness(n, t)).toBeGreaterThan(n.r * 0.35)
    }
  })
  test('is built right side out, with numbers in it everywhere', () => {
    for (const shape of [noodles(edge), noodles(loose), boneEnd(0.2), boneEnd(0.15, 1.6), toothShape()]) {
      expect(volume(shape)).toBeGreaterThan(0)
      for (const name of ['position', 'normal']) expect([...shape.getAttribute(name).array].every(Number.isFinite)).toBe(true)
    }
  })
  test('is made of what is inside somebody, and the same every time', () => {
    expect(edge.every(n => (INSIDE as readonly string[]).includes(n.colour!))).toBe(true)
    expect(fringe({ seed: 5, count: 30, radius: 1, long: [0.1, 0.6], r: [0.03, 0.06] })).toEqual(edge)
  })
  test('there is not a cone left in any of the gore', () => {
    for (const file of readdirSync('src/components').filter(f => /^(Gore|Innards|Torn|Rope|Blood|OwnTorn|OwnWounds|SyntheticInterior)\.tsx$/.test(f))) expect(readFileSync(`src/components/${file}`, 'utf8')).not.toMatch(/coneGeometry|ConeGeometry|tetrahedron/i)
  })
})
