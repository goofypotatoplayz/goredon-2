import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { grip } from '../src/lib/footing'
import { FEEL } from '../src/lib/tuning'

const DT = 1 / 72, AIR = 0.65 ** DT
/** Metres somebody goes before they are as good as standing still */
const coast = (way: Vector3 | null | undefined, sliding = false) => { const v = new Vector3(5, 0, 0); let far = 0; for (let t = 0; t < 6 && v.length() > 0.05; t += DT) { far += v.x * DT; v.x *= AIR; grip(v, way, sliding, DT) } return far }

describe('how slippery the floor is', () => {
  test('letting go of the keys stops you inside half a metre', () => { expect(coast(undefined)).toBeLessThan(0.5); expect(coast(undefined)).toBeGreaterThan(0.1) })
  test('arms still get you somewhere, but not across the room', () => { expect(coast(null)).toBeGreaterThan(0.6); expect(coast(null)).toBeLessThan(1) })
  test('sliding is still sliding', () => expect(coast(undefined, true)).toBeGreaterThan(5))
  test('turning a corner does not carry you on past it', () => {
    const v = new Vector3(4.5, 0, 0), way = new Vector3(0, 0, -1); let wide = 0
    for (let t = 0; t < 1; t += DT) { v.addScaledVector(way, FEEL.move.push * DT); wide += v.x * DT; grip(v, way, false, DT) }
    expect(wide).toBeLessThan(0.5); expect(-v.z).toBeGreaterThan(3.5)
  })
  test('running is as fast as it was', () => { const v = new Vector3(), way = new Vector3(0, 0, -1); for (let t = 0; t < 3; t += DT) { v.addScaledVector(way, FEEL.move.push * DT).clampLength(0, FEEL.move.runSpeed); v.multiplyScalar(AIR); grip(v, way, false, DT) } expect(-v.z).toBeGreaterThan(4.2) })
  test('jumping is nothing to do with it', () => { const v = new Vector3(3, 4, 0); grip(v, undefined, false, DT); expect(v.y).toBe(4) })
})
