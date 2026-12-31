import { Glob } from 'bun'
import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { cornerLight } from '../src/lib/cornerLight'
import { parkParts } from '../src/lib/parkKit'
import { layFaces, layoutPrint, SHEETS } from '../src/lib/mallFaces'
import baked from '../src/lib/bakedLight.json'
import { deckUnder } from '../src/lib/mall'
import { FLOOD, LINER } from '../src/lib/liner'
import { BASINS, collidePark, PARK, PARK_PROBES, PARK_SPAWNS, parkBlocks, parkFloor, parkPlanes, parkProps, rideSlide, SLIDES, WATER } from '../src/lib/park'
import { HARDEST, pushOff } from '../src/lib/push'
import { SILO } from '../src/lib/silo'
import { swim, waterAt, type Swimmer } from '../src/lib/water'

/** Puts somebody in two metres of water over nothing at all, and lets time go by */
function bathe(seconds: number, how: (t: number, feet: Vector3) => Partial<Swimmer>, { speed = new Vector3(), from = 0, level = 2 } = {}) {
  const feet = new Vector3(0, from, 0), v = speed.clone(); let low = from
  for (let t = 0; t < seconds; t += 1 / 72) { v.y -= 9.81 / 72; swim(v, { feet, tall: 1.6, size: 1, quick: 1, level, look: new Vector3(0, 0, -1), hands: [], stroke: null, ...how(t, feet) }, 1 / 72); feet.addScaledVector(v, 1 / 72); low = Math.min(low, feet.y) }
  return { feet, v, low }
}
/** Both arms going round, `hz` times a second, pulling back against the way they are looking */
const crawl = (hz: number, amp: number, way: Vector3) => (t: number, feet: Vector3) => ({ hands: [0, 1].map(i => ({ at: new Vector3(0, feet.y + 1, 0), going: way.clone().multiplyScalar(Math.cos(t * hz * 6.28 + i * Math.PI) * amp * 6.28 * hz) })) })

describe('water', () => {
  test('is in the pit under the missile, in the liner, and all over the waterpark', () => {
    expect(waterAt(SILO.x, 1, SILO.z)).toBeCloseTo(SILO.water, 2); expect(waterAt(LINER.x, FLOOD.hall - 0.5, LINER.z)).toBeCloseTo(FLOOD.hall, 1); for (const b of BASINS) expect(waterAt(PARK.x + b.x, WATER - 0.4, PARK.z + b.z)).toBeCloseTo(WATER, 2)
    expect(Number.isFinite(waterAt(0, 1, 0))).toBe(false); expect(Number.isFinite(waterAt(PARK.x + 34, 0.2, PARK.z + 20))).toBe(false)
  })
  test('holds somebody up with their head out', () => { const { feet, v } = bathe(10, () => ({})); expect(2 - feet.y).toBeGreaterThan(0.7); expect(2 - feet.y).toBeLessThan(1.45); expect(v.length()).toBeLessThan(0.15) })
  test('catches somebody who falls into it off the top', () => { expect(bathe(5, () => ({}), { speed: new Vector3(0, -26, 0), from: 1.5 }).low).toBeGreaterThan(-4.5) })
  test('is swum through with the arms: harder goes further, and it goes forwards', () => {
    const lazy = bathe(6, crawl(0.7, 0.35, new Vector3(0, 0, 1))).feet.z, hard = bathe(6, crawl(1.4, 0.4, new Vector3(0, 0, 1))).feet.z
    expect(lazy).toBeLessThan(-1); expect(hard).toBeLessThan(lazy * 1.5)
  })
  test('can be dived into, and come up out of', () => { const down = (y: number) => () => ({ stroke: new Vector3(0, y, 0) }); expect(bathe(4, down(-1)).feet.y).toBeLessThan(-2); expect(bathe(4, down(1), { from: -5 }).feet.y).toBeGreaterThan(-0.5) })
})

describe('the waterpark', () => {
  test('gives everybody somewhere to stand', () => { for (const s of PARK_SPAWNS) { const at = new Vector3(s.x, s.y, s.z), was = at.clone(); expect(Math.abs(parkFloor(at) - s.y)).toBeLessThan(0.06); collidePark(at, was, new Vector3(), 1, 0.3); expect(at.distanceTo(was)).toBeLessThan(0.02) } })
  test('has five slides that go all the way down', () => {
    expect(SLIDES.length).toBe(5)
    for (const s of SLIDES) {
      const feet = s.at[0].clone().add(new Vector3(PARK.x, 0.02 - s.r, PARK.z)).addScaledVector(s.way[0], 0.6), v = s.way[0].clone().setY(0).setLength(1.6); let fastest = 0
      for (let t = 0; t < 40; t += 1 / 72) { if (rideSlide(feet, v, 1 / 72) < 0) v.y -= 9.81 / 72; fastest = Math.max(fastest, v.length()); feet.addScaledVector(v, 1 / 72); if (feet.y < 0) break }
      expect({ id: s.id, down: feet.y < s.at[0].y - 3 }).toEqual({ id: s.id, down: true }); expect(fastest).toBeGreaterThan(4); expect(fastest).toBeLessThan(20)
    }
  })
  test('looks the way its light was worked out', () => { expect(layoutPrint(layFaces(parkBlocks, parkPlanes, SHEETS.park, []))).toBe(baked.park.print); expect(baked.park.props.length % (parkProps.length + PARK_PROBES.length)).toBe(0) })
  test('keeps blood on whatever it was spilled on', () => { expect(deckUnder(PARK.x + 34, 1, PARK.z + 20)).toBeCloseTo(0, 1) })
})

describe('pushing off something', () => {
  const push = (speed: number, size = 1) => pushOff(new Vector3(), new Vector3(0, 0, speed * size), size, 7).length()
  test('a tap hardly moves anybody, and a shove does', () => { expect(push(0.5)).toBeLessThan(0.35); expect(push(3)).toBeGreaterThan(5); expect(push(3) / push(0.5)).toBeGreaterThan(10) })
  test('in the real thing, a tap barely bounces anybody and a real shove sends them flying', () => {
    const off = (speed: number) => pushOff(new Vector3(), new Vector3(0, -speed, 0), 1, HARDEST).y, high = (v: number) => v * v / 2 / 9.81
    expect(high(off(0.6))).toBeLessThan(0.02); expect(high(off(4.5))).toBeGreaterThan(5); let last = 0; for (let s = 0.2; s < 6; s += 0.2) { expect(off(s)).toBeGreaterThanOrEqual(last); last = off(s) } expect(last).toBeLessThanOrEqual(HARDEST)
  })
  test('goes the other way, never past the most it is allowed, and the same again adds nothing', () => { const v = pushOff(new Vector3(), new Vector3(0, -9, 0), 1, 7); expect(v.y).toBeCloseTo(7, 5); expect(pushOff(v.clone(), new Vector3(0, -9, 0), 1, 7).y).toBeCloseTo(7, 5) })
})

describe('files that are not writing', () => {
  // One with no zero near the start is taken for writing when it is saved, and comes back ruined
  test('all say so near the start', async () => {
    for (const name of new Glob('public/{models,textures}/**/*.bin').scanSync('.')) expect({ name, zero: new Uint8Array(await Bun.file(name).arrayBuffer()).subarray(0, 8000).includes(0) }).toEqual({ name, zero: true })
  })
  test('the light on the waterpark fits the waterpark', async () => {
    const corners = parkParts().reduce((n, part) => n + part.shape.getAttribute('position').count, 0)
    expect(cornerLight(new Uint8Array(await Bun.file('public/textures/btm/park-light.bin').arrayBuffer()), corners * 3)?.length).toBe(corners * 3)
  }, 20_000)
})
