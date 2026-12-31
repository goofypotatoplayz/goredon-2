import { beforeEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { BENCH, isSafe } from '@/lib/cargoLayout'
import { Gait } from '@/lib/limbGait'
import { limbs, readLimbs, REACH, seatOf, type Fit } from '@/lib/limbs'
import { BENCHED, plugIn, restock, ripOff, robbed, takeOff } from '@/lib/limbWork'
import { loose } from '@/lib/loose'
import { idle, Runner } from '@/lib/runner'

const EYES = new Vector3(0, 0.85, 0), AHEAD = new Quaternion(), SIDE = new Vector3(1, 0, 0), arm = (kind: Fit['kind'] = 'arm'): Fit => ({ kind, colour: '#887766' })
const deck = (p: Vector3) => p.y < 0 ? new Vector3(0, 1, 0) : null, wall = (p: Vector3) => p.y < 0 ? new Vector3(0, 1, 0) : p.z < -2 && p.y < 9 ? new Vector3(0, 0, 1) : null
beforeEach(() => { loose.empty(); limbs.whole(); limbs.here = true; robbed.clear(); limbs.folded.fill(false) })

describe('two arms where the legs would be', () => {
  test('one is not enough, and nobody is on them until they say so', () => { limbs.arms[2] = arm(); limbs.up = true; expect(limbs.canStand).toBe(false); expect(limbs.walks).toBe(false); limbs.arms[3] = arm(); expect(limbs.walks).toBe(true); limbs.up = false; expect(limbs.walks).toBe(false); expect(limbs.stilts).toBe(0) })
  test('everybody is told, and only what makes sense', () => {
    limbs.arms[2] = arm(); limbs.arms[3] = arm(); limbs.up = true; expect(limbs.told(AHEAD)?.legs).toBe(1); expect(readLimbs(limbs.told(AHEAD))?.legs).toBe(1)
    const base = { arms: ['own', 'own', '', ''] }; expect(readLimbs({ ...base, legs: 5 })?.legs).toBeUndefined(); expect(readLimbs({ ...base, pull: [0, 0.1, 0.2, 0.3] })?.pull).toEqual([0, 0.1, 0.2, 0.3]); expect(readLimbs({ ...base, pull: [7, 0, 0, 0] })?.pull).toBeUndefined(); expect(readLimbs({ ...base, pull: [0, 99, 0, 0] })?.pull).toBeUndefined()
  })
  test('having one off sits them down again', () => { limbs.arms[2] = arm(); limbs.arms[3] = arm(); limbs.up = true; takeOff(3, EYES, AHEAD, SIDE, 0); expect(limbs.up).toBe(false); limbs.arms[3] = arm(); expect(limbs.walks).toBe(false) })
  test('what came off a monster is quicker, and taller, than what came off a friend', () => { limbs.arms[2] = arm(); limbs.arms[3] = arm(); limbs.up = true; const low = limbs.stilts, slow = limbs.pace; limbs.arms[2] = arm('longleg'); limbs.arms[3] = arm('longleg'); expect(limbs.stilts).toBeGreaterThan(low); expect(limbs.pace).toBeGreaterThan(slow + 0.4) })
  test('they run, and go up a wall, unless that would be cheating', () => {
    const go = (pace: number, walls: boolean) => { const r = new Runner(), speed = new Vector3(), feet = new Vector3(), stick = idle(); stick.way.set(0, 0, -1); let top = 0; for (let i = 0; i < 120; i++) { r.step(1 / 60, speed, { feet, stick, contact: wall, grounded: feet.y <= 0, wide: 0.3, tall: 1.4, pace, walls }); feet.addScaledVector(speed, 1 / 60); if (feet.z < -1.7) feet.z = -1.7; feet.y = Math.max(0, feet.y); top = Math.max(top, feet.y) } return top }
    expect(go(0.6, true)).toBeGreaterThan(3); expect(go(0.6, false)).toBeLessThan(0.7)
    const fast = (pace: number) => { const r = new Runner(), speed = new Vector3(), stick = idle(); stick.way.set(1, 0, 0); for (let i = 0; i < 90; i++) r.step(1 / 60, speed, { feet: new Vector3(), stick, contact: deck, grounded: true, wide: 0.3, tall: 1.4, pace }); return speed.x }
    expect(fast(1)).toBeGreaterThan(fast(0.58) * 1.5)
  })
  test('each foot comes down on the floor and not through it, one after the other', () => {
    const gait = new Gait(), body = new Vector3(0, 1.3, 0), at = [new Vector3(), new Vector3()]; let both = 0, apart = 0
    for (let i = 0; i < 240; i++) { body.z -= 0.06; gait.step(1 / 60, body, 0); for (const s of [0, 1] as const) { gait.foot(s, 0, new Vector3(s ? 0.24 : -0.24, 0.62, body.z), 0, 0, 0.7, i / 60, at[s]); expect(at[s].y).toBeGreaterThan(0.02); expect(at[s].distanceTo(new Vector3(s ? 0.24 : -0.24, 0.62, body.z))).toBeLessThan(1.15) } if (at[0].y > 0.1 && at[1].y > 0.1) both++; apart = Math.max(apart, Math.abs(at[0].z - at[1].z)) }
    expect(apart).toBeGreaterThan(0.3); expect(both).toBeLessThan(120)
  })
})
describe('a long arm', () => {
  test('puts the hand on the end of it nearly twice as far off, along the same line', () => {
    const hand = new Vector3(0.4, 0.6, -0.5), seat = new Vector3(0.23, 0.61, 0.04), was = hand.clone(); expect(limbs.longer(1, hand, EYES, 0).distanceTo(was)).toBe(0)
    limbs.arms[1] = arm('longarm'); limbs.longer(1, hand, EYES, 0); expect(hand.distanceTo(seat) / was.distanceTo(seat)).toBeCloseTo(REACH); limbs.folded[1] = true; expect(limbs.longer(1, was.clone(), EYES, 0).distanceTo(was)).toBe(0)
  })
  test('comes off one of them and goes on somebody, and starts from wherever it was held', () => {
    const t = ripOff('creature', 2, 0, new Vector3(0.6, 0.8, 0), AHEAD, 0)!; limbs.arms[1] = null; const seat = seatOf(1, EYES, AHEAD, 0, new Vector3()); expect(plugIn(t, 1, seat, SIDE)).toBe(true)
    expect(limbs.long(1)).toBe(true); expect(limbs.slack[1]!.off.length()).toBeGreaterThan(0.05); expect(limbs.told(AHEAD)?.pull?.[0]).toBe(1); expect(limbs.gone).toBe(0)
  })
})
describe('the bench in the cargo ship', () => {
  test('has one of each on it, behind the gate, and more where those came from', () => {
    expect(BENCHED.map(t => t.kind).sort()).toEqual(['claw', 'glove', 'hook', 'saw', 'shotgun']); for (const t of BENCHED) { expect(isSafe(t.at[0], t.at[2])).toBe(true); expect(Math.abs(t.at[0] - BENCH.x)).toBeLessThan(1.4); loose.add(t) }
    expect(restock()).toEqual([]); loose.remove('c:bench.saw'); expect(restock().map(t => t.kind)).toEqual(['saw'])
  })
})
