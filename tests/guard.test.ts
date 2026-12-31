import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { BEASTS, summons } from '../src/lib/beasts'
import { PLANS, readShapes } from '../src/lib/beastShapes'
import { HUNT_SECONDS, OVERTIME, readMatch, readTornOff, Referee, standing, startMatch } from '../src/lib/btm'
import { guardParts } from '../src/lib/guard'
import { aloft, flap, swept, trailing, WING_SPAN, wingShape } from '../src/lib/knightWings'
import { TOP_LEVEL } from '../src/lib/levels'

const everybody = (dead: readonly string[], ids: readonly string[]) => new Map(ids.map(id => [id, dead.includes(id)] as const))

describe('his wings', () => {
  const over = (from: number, to: number, fly: number) => { let low = 9, high = -9; for (let t = from; t < to; t += 0.005) { const a = flap(t, fly); low = Math.min(low, a); high = Math.max(high, a) } return { low, high, wide: high - low } }
  test('breathe on the ground, and beat in the air', () => {
    const still = over(0, 12, 0), air = over(0, 12, 1); expect(still.wide).toBeGreaterThan(0.08); expect(still.wide).toBeLessThan(0.3); expect(air.wide).toBeGreaterThan(1.1); expect(air.high).toBeLessThan(1); expect(air.low).toBeGreaterThan(-0.8)
    expect(over(0, 12, 0.5).wide).toBeGreaterThan(still.wide * 2); expect(flap(3, 7)).toBe(flap(3, 1)); expect(flap(3, -2)).toBe(flap(3, 0)); expect(swept(0)).toBeGreaterThan(swept(1))
  })
  test('never jump, taking off or coming down', () => { let was = flap(0, 0); for (let i = 1; i < 720; i++) { const t = i / 72, a = flap(t, Math.min(1, Math.max(0, Math.sin(t * 1.3)))); expect(Math.abs(a - was)).toBeLessThan(0.2); was = a } })
  test('are late at the tips, and later the harder they are going', () => { const most = (fly: number) => { let m = 0; for (let t = 0; t < 4; t += 0.01) m = Math.max(m, Math.abs(trailing(t, fly))); return m }; expect(most(1)).toBeGreaterThan(most(0) * 8); expect(most(1)).toBeLessThan(0.6) })
  test('know he is up from where his head is, and nobody has to say', () => {
    expect(aloft(2.08, 2.08, 0)).toBe(0); expect(aloft(2.08, 1.2, 0.3)).toBe(0); expect(aloft(2.08, 2.3, 0)).toBe(0); expect(aloft(2.08, 5, 0)).toBe(1); expect(aloft(2.08, 2.1, 4)).toBe(1); expect(aloft(2.08, 2.1, -4)).toBe(1); expect(aloft(2.08, 2.9, 0)).toBeGreaterThan(0); expect(aloft(2.08, 2.9, 0)).toBeLessThan(1)
  })
  test('are bigger than he is, blue, and lit all the way out', () => {
    const shape = wingShape(), at = shape.getAttribute('position'), c = shape.getAttribute('color'); let far = 0; for (let i = 0; i < at.count; i++) { far = Math.max(far, at.getX(i)); if (!(c.getZ(i) >= c.getX(i) && c.getZ(i) > 0.2)) throw new Error(`corner ${i} is not blue`) }
    expect(far).toBeGreaterThan(1.5); expect(far).toBeLessThan(WING_SPAN + 0.1); expect(shape.index!.count / 3).toBeLessThan(12_000)
  })
})

describe('The Royal Knight', () => {
  test('goes by that name', () => { expect(BEASTS.guard.name).toBe('The Royal Knight'); expect(BEASTS.guard.loud).toBe('THE ROYAL KNIGHT') })
  test('has every piece the others have, faces the right way, and is not made of nothing', () => {
    const parts = guardParts()
    for (const [name, pieces] of Object.entries(parts)) { expect(pieces.length, name).toBeGreaterThan(0); for (const { shape } of pieces) for (const v of shape.getAttribute('position').array) expect(Number.isFinite(v), name).toBe(true) }
    // His robes stop, and there is nothing under them
    const low = Math.min(...parts.tail.map(({ shape }) => { shape.computeBoundingBox(); return shape.boundingBox!.min.y })); expect(low).toBeLessThan(-1); expect(low).toBeGreaterThan(-1.7)
    expect(PLANS.guard.fingers).toHaveLength(4)
  })
  test('is what was sculpted, and has his picture taken', () => {
    const file = readFileSync('public/models/btm/guard.bin'), parts = readShapes(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
    for (const name of Object.keys(guardParts())) expect(parts[name as keyof typeof parts]?.length, name).toBeGreaterThan(0)
    expect(existsSync('public/textures/btm/portrait-guard.webp')).toBe(true); expect(existsSync('public/models/btm/guard-far.bin')).toBe(true)
  })
  test('comes at the top level, and in his own house he comes whoever is picked', () => {
    expect(BEASTS.guard.level).toBe(180); expect(TOP_LEVEL).toBeGreaterThanOrEqual(BEASTS.guard.level); expect(summons('guard')).toBe(true); expect(summons('outlaw')).toBe(false); expect(summons(null)).toBe(false)
    expect(startMatch(['a', 'b'], 1, () => 0.2, 'manor', () => 'coil').beast).toBe('guard'); expect(startMatch(['a', 'b'], 1, () => 0.2, 'mall', () => 'coil').beast).toBe('coil')
  })
})

describe('overtime', () => {
  const ids = ['a', 'b', 'c', 'd']
  const begun = (people: readonly string[]) => { const r = new Referee(); r.start(people, 1, () => 0.01, 'mall'); return r }
  test('starts when there is one of them left, once, with half a minute on it', () => {
    const r = begun(ids), prey = standing(r.match); expect(prey).toHaveLength(3)
    r.update(1, everybody([prey[0]], ids)); expect(r.match.overtime).toBeUndefined(); expect(r.match.left).toBeCloseTo(HUNT_SECONDS - 1)
    r.update(1, everybody(prey.slice(0, 2), ids)); expect(r.match.overtime).toBe(true); expect(r.match.left).toBe(OVERTIME)
    r.update(10, everybody(prey.slice(0, 2), ids)); expect(r.match.left).toBe(OVERTIME - 10); expect(r.match.phase).toBe('hunt')
    r.update(21, everybody(prey.slice(0, 2), ids)); expect(r.match.phase).toBe('over'); expect(r.match.winner).toBe('survivors')
  })
  test('is wound up to half a minute if there was less than that to go', () => {
    const r = begun(ids), prey = standing(r.match); for (let i = 0; i < 170; i++) r.update(1, everybody([], ids)); expect(r.match.left).toBeCloseTo(10)
    r.update(1, everybody(prey.slice(0, 2), ids)); expect(r.match.left).toBe(OVERTIME)
  })
  test('is over the moment he gets the last one', () => { const r = begun(ids), prey = standing(r.match); r.update(1, everybody(prey.slice(0, 2), ids)); r.update(1, everybody(prey, ids)); expect(r.match.phase).toBe('over'); expect(r.match.winner).toBe('monster') })
  test('never happens to two people, who start out like that', () => { const r = begun(['a', 'b']); r.update(5, everybody([], ['a', 'b'])); expect(r.match.overtime).toBeUndefined(); expect(r.match.left).toBeCloseTo(HUNT_SECONDS - 5) })
  test('gets as far as everybody else', () => {
    const r = begun(ids), prey = standing(r.match); r.update(1, everybody(prey.slice(0, 2), ids)); expect(readMatch(JSON.parse(JSON.stringify(r.match)))?.overtime).toBe(true); expect(readMatch({ ...r.match, overtime: 'yes' })?.overtime).toBeUndefined()
    expect(readTornOff({ n: 1, limb: null, at: [0, 0, 0], aim: [0, 1, 0], dead: true, hand: 1, smothered: true })?.smothered).toBe(true)
  })
})
