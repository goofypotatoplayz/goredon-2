import { describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { Anchor, FLAT_SWING, meantFor, throwReach } from '../src/lib/anchor'
import { linerBlocks, LINER } from '../src/lib/liner'
import { linerParts } from '../src/lib/linerKit'
import { mallBlocks, mallPlanes, RAILINGS, SMASHED } from '../src/lib/mall'
import { GALLERY, LAGOON, PARK, parkContact, parkFloor, parkPlanes, parkZone, poolAt, within } from '../src/lib/park'
import { Dangle } from '../src/lib/pendulum'
import { Tumble } from '../src/lib/tumble'

const FROM = new Vector3(0, 1.4, 0), AHEAD = new Vector3(0, 0, -1), at = (x: number, z: number, y = 1.3) => ({ chest: new Vector3(x, y, z) })
/** Throws it at somebody walking `way`, and says how near it got to them */
function thrown(swing: Vector3, them: Vector3, way = new Vector3(), helped = true) {
  const anchor = new Anchor(), prey = them.clone(); let least = Infinity
  anchor.launch(FROM, swing, helped ? prey : null)
  for (let t = 0; t < 3 && anchor.out; t += 1 / 72) { prey.addScaledVector(way, 1 / 72); anchor.step(1 / 72, FROM, () => false, at => { least = Math.min(least, at.distanceTo(prey)); return false }, helped ? prey : null) }
  return least
}

describe("Dredge's aim", () => {
  test('goes for whoever he was throwing at, even if his arm went wide', () => {
    const ahead = at(0.5, -8), beside = at(8, 0.5), behind = at(0, 8)
    expect(meantFor(FROM, new Vector3(0.45, 0.1, -1).setLength(5), AHEAD, [beside, ahead, behind])).toBe(ahead)
    expect(meantFor(FROM, new Vector3(1, 0, 0.1).setLength(5), new Vector3(1, 0, 0), [beside, ahead, behind])).toBe(beside)
  })
  test('leaves alone whoever is nowhere near it, or too far off', () => {
    expect(meantFor(FROM, new Vector3(0, 0, -5), AHEAD, [at(8, 0.5), at(0, 8)])).toBeNull(); expect(meantFor(FROM, new Vector3(0, 0, -5), AHEAD, [at(0, -throwReach(5) * 2)])).toBeNull()
  })
  test('gets there thirty degrees out, which it did not do by itself', () => {
    const swing = new Vector3(Math.sin(0.5), 0, -Math.cos(0.5)).multiplyScalar(FLAT_SWING), them = new Vector3(0, 1.2, -8)
    expect(thrown(swing, them, undefined, false)).toBeGreaterThan(2); expect(thrown(swing, them)).toBeLessThan(0.4); expect(thrown(swing, them, new Vector3(2.5, 0, 0))).toBeLessThan(0.62)
  })
})

describe('the anchor on a wrist', () => {
  const long = 0.4
  test('hangs still when nobody moves it, and stays on its string whatever they do', () => {
    const d = new Dangle(long), hand = new Vector3(0, 1.3, 0); d.drop(hand)
    for (let i = 0; i < 90; i++) d.step(hand, 1 / 72); expect(d.at.distanceTo(new Vector3(0, 1.3 - long, 0))).toBeLessThan(0.01)
    let round = 0; for (let i = 0; i < 300; i++) { const t = i / 72; hand.set(Math.sin(t * 9) * 0.16, 1.3 + Math.cos(t * 9) * 0.16, 0); d.step(hand, 1 / 72); expect(d.at.distanceTo(hand)).toBeCloseTo(long, 4); if (d.at.y > hand.y + long * 0.8) round++ }
    expect(round).toBeGreaterThan(5)
  })
  test('comes with them when they are put somewhere else', () => { const d = new Dangle(long); d.drop(new Vector3()); expect(d.step(new Vector3(0, 0, -640), 1 / 72)).toBe(0); expect(d.at.z).toBe(-640) })
})

describe('what is left of somebody', () => {
  test('comes down, stops, and is lying on its side on the floor when it does', () => {
    const bit = new Tumble({ at: new Vector3(0, 1.4, 0), speed: new Vector3(3, 4, 1), spin: new Vector3(5, 2, 7), turn: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.4), rest: 0.08, long: new Vector3(0, 1, 0) })
    for (let t = 0; t < 6 && !bit.still; t += 1 / 72) { bit.step(1 / 72, () => 0); expect(bit.at.y).toBeGreaterThan(0.079) }
    expect(bit.still).toBe(true); expect(bit.at.y).toBeCloseTo(0.08, 3); expect(Math.abs(new Vector3(0, 1, 0).applyQuaternion(bit.turn).y)).toBeLessThan(0.08)
  })
  test('does not go through a wall', () => { const bit = new Tumble({ at: new Vector3(0, 1, 0), speed: new Vector3(9, 1, 0), rest: 0.05 }); for (let t = 0; t < 3; t += 1 / 72) bit.step(1 / 72, () => 0, p => p.x > 1); expect(bit.at.x).toBeLessThanOrEqual(1) })
})

describe('nothing in the way that cannot be seen', () => {
  test('the shop windows in the mall are open, and its railings are drawn', () => { expect(mallBlocks.some(b => b.skin === 'glass')).toBe(false); expect(SMASHED.length).toBeGreaterThan(0); expect(RAILINGS.length).toBeGreaterThan(0) })
  test("the liner's masts and ropes are on the liner", () => { const wide = Math.max(...linerBlocks.map(b => Math.abs(b.x - LINER.x) + b.hx)); for (const { shape } of linerParts()) { shape.computeBoundingBox(); const box = shape.boundingBox!; expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(wide + 6) } })
})

describe('the waterpark, indoors', () => {
  test('has a roof over every part of it anybody walks on, and walls all the way round', () => {
    const lid = parkPlanes.filter(p => p.down && p.y === PARK.roof), covered = (x: number, z: number) => lid.some(p => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1)
    for (let x = PARK.west + 1; x < PARK.east; x += 6) for (let z = PARK.north + 5; z < PARK.south; z += 6) expect(covered(x + PARK.x, z + PARK.z)).toBe(true)
    for (const [x, z] of [[PARK.west - 0.05, 26], [PARK.east + 0.05, 2], [-30, PARK.south + 0.05], [32, PARK.north - 0.05]]) expect(parkContact(new Vector3(x + PARK.x, 1.5, z + PARK.z))).not.toBeNull()
  })
  test('has a lagoon to get wet in and a gallery to watch from', () => {
    expect(within(LAGOON.line, 49, 2)).toBe(true); expect(poolAt(PARK.x + 49, PARK.z + 2)?.bottom).toBe(-LAGOON.deep)
    expect(parkFloor(new Vector3(PARK.x + 60, GALLERY.y + 0.1, PARK.z + 12))).toBeCloseTo(GALLERY.y, 2); expect(parkFloor(new Vector3(PARK.x + 60, 0.4, PARK.z + 12))).toBeCloseTo(0, 2); expect(parkZone(PARK.x + 60, 1, PARK.z + 12)).toBe('yard')
  })
  test('has stairs up to it that can be walked up', () => { const p = new Vector3(PARK.x + 60.6, 0, PARK.z - 28); let y = 0; for (let z = -28; z < -19; z += 0.1) { p.set(PARK.x + 60.6, y + 0.35, PARK.z + z); const next = parkFloor(p); expect(next - y).toBeLessThan(0.35); y = next } expect(y).toBeCloseTo(GALLERY.y, 2) })
})
