import { describe, expect, test } from 'bun:test'
import { PlaneGeometry, Vector3 } from 'three'
import { collidePark, inLake, lakes, parkHeight, terrainVertexHeight, WATER } from '../src/lib/parkWorld'

describe('Park collision terrain', () => {
  test('safe dry spawn and carved lake beds', () => {
    expect(parkHeight(0, 7)).toBe(0)
    expect(inLake(0, 7)).toBe(false)
    for (const l of lakes) { expect(inLake(l.x, l.z)).toBe(true); expect(parkHeight(l.x, l.z)).toBeLessThan(WATER - 1.5) }
  })
  test('collision interpolates the same triangles as rendered terrain', () => {
    const g = new PlaneGeometry(120, 120, 120, 120); g.rotateX(-Math.PI / 2)
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    for (let i = 0; i < g.index!.count; i += 129) {
      a.fromBufferAttribute(g.attributes.position, g.index!.getX(i)); b.fromBufferAttribute(g.attributes.position, g.index!.getX(i + 1)); c.fromBufferAttribute(g.attributes.position, g.index!.getX(i + 2))
      const expected = (terrainVertexHeight(a.x, a.z) + terrainVertexHeight(b.x, b.z) + terrainVertexHeight(c.x, c.z)) / 3
      expect(parkHeight((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3)).toBeCloseTo(expected, 5)
    }
    g.dispose()
  })
  test('house doorway stays open but wall and roof block body', () => {
    const v = new Vector3(0, 0, -3), previous = new Vector3(-10, 0, -4.4), throughDoor = new Vector3(-10, 0, -5.2)
    collidePark(throughDoor, previous, v, 1.6); expect(throughDoor.z).toBe(-5.2)
    const throughWall = new Vector3(-12, 0, -5.2), beforeWall = new Vector3(-12, 0, -4.4)
    collidePark(throughWall, beforeWall, v, 1.6); expect(throughWall.z).toBe(beforeWall.z)
    const head = new Vector3(-10, 1.5, -8)
    collidePark(head, new Vector3(-10, 1.3, -8), new Vector3(0, 4, 0), 1.6); expect(head.y).toBeCloseTo(1.4)
  })
})
