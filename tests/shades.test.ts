import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { mallContact, mallFloor, SPAWNS, spawnsOf, VENUE_IDS } from '../src/lib/mall'
import { MANOR, MANOR_SPAWNS } from '../src/lib/manor'
import { readPlay } from '../src/lib/playNews'
import { Brood, Feelers, strideWith, WAVE, waveReady } from '../src/lib/shades'

const ground = { floor: (at: Vector3) => mallFloor(at), solid: (at: Vector3) => !!mallContact(at) }, flat = { floor: () => 0, solid: () => false }
const run = (b: Brood, seconds: number, meals: { id: string; feet: Vector3 }[], from = 0, each?: (now: number) => void) => { const all = { went: [] as string[], caught: [] as string[] }; for (let t = from; t < from + seconds * 1000; t += 33) { const told = b.update(0.033, t, meals, []); all.went.push(...told.went.map(w => w.how)); all.caught.push(...told.caught.map(c => c.who)); each?.(t) } return all }

describe('the Shadow Demon Wave', () => {
  test('comes up out of the floor, all of it, and is gone after fifteen seconds', () => {
    const b = new Brood(flat); b.open(new Vector3(), 0, 0); run(b, 0.3, []); expect(b.shades.length).toBe(0); run(b, 3, [], 300); expect(b.shades.length).toBe(WAVE.many); const end = run(b, 12.5, [], 3300); expect(b.up).toBe(false); expect(end.went).toEqual(Array(WAVE.many).fill('over')); expect(WAVE.lasts).toBe(15)
  })
  test('there is a rest between them, longer than one lasts', () => { expect(waveReady(0, 15_000)).toBe(false); expect(waveReady(0, WAVE.again * 1000)).toBe(true); expect(WAVE.again).toBeGreaterThan(WAVE.lasts) })
  test('runs somebody down, gets on them, and lets go in the end', () => { const b = new Brood(flat), feet = new Vector3(12, 0, 5); b.open(new Vector3(), 0, 0); const { caught, went } = run(b, 14, [{ id: 'a', feet }]); expect(caught.length).toBe(WAVE.many); expect(went.filter(w => w === 'full').length).toBe(WAVE.many) })
  test('takes most of somebody, and not quite all of their legs', () => { expect(strideWith(0)).toBe(1); expect(strideWith(1)).toBeLessThan(0.8); expect(strideWith(8)).toBe(WAVE.least); expect(WAVE.drains * WAVE.hangs).toBeLessThan(50); expect(WAVE.drains * WAVE.hangs * 3).toBeGreaterThan(99) })
  test('burns up in the light', () => { const b = new Brood(flat); b.open(new Vector3(), 0, 0); run(b, 3, []); const told = b.update(0.033, 3000, [], [{ x: 0, y: 1, z: 0, r: 4.5 }]); expect(told.went.length).toBe(WAVE.many); expect(told.went.every(w => w.how === 'burnt')).toBe(true) })
  test('goes to look at a bell, and leaves everybody alone until it stops', () => { const b = new Brood(flat), feet = new Vector3(3, 0, 0), bell = new Vector3(-14, 0, 0); b.open(new Vector3(), 0, 0); let caught = 0; for (let t = 0; t < 6000; t += 33) caught += b.update(0.033, t, [{ id: 'a', feet }], [], bell).caught.length; expect(caught).toBe(0); expect(b.shades.every(s => s.at.x < -11)).toBe(true) })
  test('never once goes through a wall, anywhere there is to be hunted', () => {
    for (const venue of VENUE_IDS) {
      const spots = venue === 'mall' ? SPAWNS : spawnsOf(venue), from = spots[0], near = [...spots].slice(1).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z, (a.y - from.y) * 4) - Math.hypot(b.x - from.x, b.z - from.z, (b.y - from.y) * 4))[0], b = new Brood(ground, () => 0.4), at = new Vector3(from.x, from.y, from.z), feet = new Vector3(near.x, near.y, near.z); let inside = 0, steps = 0
      b.open(at, 0, 0); run(b, 12, [{ id: 'a', feet }], 0, () => { for (const s of b.shades) if (!s.on) { steps++; if (mallContact(new Vector3(s.at.x, s.at.y + 0.6, s.at.z))) inside++ } }); expect({ venue, some: steps > 0, inside: inside / steps < 0.06 }).toEqual({ venue, some: true, inside: true })
    }
  })
  test('goes round corners in the manor, and up the stairs', () => {
    const feelers = new Feelers(ground), from = new Vector3(0, 0.6, MANOR.z - 33), hall = feelers.way(from, new Vector3(3, 0, MANOR.z + 9)); expect(hall.length).toBeGreaterThan(20); expect(hall.at(-1)!.distanceTo(new Vector3(3, 0, MANOR.z + 9))).toBeLessThan(1.5)
    const up = feelers.way(new Vector3(0, 0, MANOR.z + 5), new Vector3(-10.5, MANOR.up, MANOR.z + 6), 4000); expect(up.at(-1)!.y).toBeCloseTo(MANOR.up, 1)
    const b = new Brood(ground, () => 0.4), s = MANOR_SPAWNS[4]; b.open(new Vector3(0, 0, MANOR.z + 4), 0, 0); expect(run(b, 14, [{ id: 'a', feet: new Vector3(s.x + 14, 0, s.z) }]).caught.length).toBeGreaterThan(0)
  })
  test('does not take long to think', () => { const feelers = new Feelers(ground), t = performance.now(); for (let i = 0; i < 20; i++) { feelers.forget(i * 5000); feelers.way(new Vector3(0, 0.6, MANOR.z - 33), new Vector3(-30, 0, MANOR.z + 26)) } expect((performance.now() - t) / 20).toBeLessThan(40) })
  test('only listens to things that make sense', () => {
    expect(readPlay({ kind: 'wave', what: 'open', at: [1, 0, 2], yaw: 1 })).toEqual({ kind: 'wave', what: 'open', at: [1, 0, 2], yaw: 1 }); expect(readPlay({ kind: 'wave', what: 'run', all: [[1, 0, 0, 0, 1, 'a']] })).not.toBeNull()
    for (const bad of [{ what: 'open', at: [1, 0], yaw: 1 }, { what: 'open', at: [NaN, 0, 0], yaw: 1 }, { what: 'run', all: Array(20).fill([1, 0, 0, 0, 1, '']) }, { what: 'run', all: [[1, 0, 0, 0, 1]] }, { what: 'off', id: -1, of: 'a' }, { what: 'dance' }]) expect(readPlay({ kind: 'wave', ...bad })).toBeNull()
  })
})
