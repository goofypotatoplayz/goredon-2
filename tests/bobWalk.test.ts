import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { BOB_STANDS, SPLAT, Walker, type Around, type Company } from '../src/lib/bobWalk'
import { mallContact, mallFloor } from '../src/lib/mall'
import { Thing } from '../src/lib/loose'
import { readPlay } from '../src/lib/playNews'
import { makeThing, PAD, SANDBOX } from '../src/lib/sandbox'

/** A floor with a kerb, a drop and a wall in it */
const floor = (at: Vector3) => at.x > 6 ? -3 : at.x > 3 && at.y > 0.2 ? 0.3 : 0, contact = (at: Vector3) => at.z < -5 ? new Vector3(0, 0, 1) : null
const room = (people: Company[] = []): Around => ({ ground: { floor, contact }, people, others: [] }), dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const run = (w: Walker, seconds: number, around: Around, each?: (t: number) => void) => { let hard = 0; for (let t = 0; t < seconds; t += 1 / 60) { hard = Math.max(hard, w.step(1 / 60, around)); each?.(t) } return hard }

describe('Walking Bob', () => {
  test('falls, lands on the floor, and stays on it', () => { const w = new Walker(new Vector3(0, 2 + BOB_STANDS, 0), 0, dice(3)), hard = run(w, 2, room()); expect(hard).toBeGreaterThan(5); expect(hard).toBeLessThan(SPLAT); expect(Math.abs(w.feet.y)).toBeLessThan(0.01) })
  test('comes down hard enough from high up that he does not stay standing', () => expect(run(new Walker(new Vector3(0, 6, 0), 0, dice(3)), 2, room())).toBeGreaterThan(SPLAT))
  test('gets about, without going through a wall or walking off an edge that would hurt', () => { for (let s = 1; s < 9; s++) { const w = new Walker(new Vector3(0, BOB_STANDS, 0), 0, dice(s * 977)), from = w.feet.clone(); let far = 0; run(w, 90, room(), () => { far = Math.max(far, w.feet.distanceTo(from)); expect(w.feet.z).toBeGreaterThan(-5.05); expect(w.feet.y).toBeGreaterThan(-0.05) }); expect(far).toBeGreaterThan(1.5) } })
  test('steps up a kerb', () => { const w = new Walker(new Vector3(2, BOB_STANDS, 0), -Math.PI / 2, dice(5)); w.frighten(new Vector3(-4, 0, 0), 0.9); run(w, 0.8, room()); expect(w.feet.x).toBeGreaterThan(3); expect(w.feet.y).toBeCloseTo(0.3, 1) })
  test('runs away from anything with claws, and towards nobody else', () => { const beast = { id: 'm', at: new Vector3(0, 1.8, 2), beast: true, size: 2.5 }, w = new Walker(new Vector3(0, BOB_STANDS, 0), 0, dice(8)); run(w, 0.7, room([beast])); expect(w.mood).toBe('flee'); expect(w.feet.z).toBeLessThan(-0.8) })
  test('takes to somebody, follows them, and does not stand on them', () => { const them = { id: 'p', at: new Vector3(5, 0.85, 4), beast: false, size: 1 }; let near = 99, followed = false; const w = new Walker(new Vector3(0, BOB_STANDS, 0), 0, dice(31)); run(w, 60, { ...room([them]), ground: { floor: () => 0, contact: () => null } }, () => { if (w.mood === 'follow') { followed = true; near = Math.min(near, Math.hypot(w.feet.x - 5, w.feet.z - 4)) } }); expect(followed).toBe(true); expect(near).toBeGreaterThan(1) })
  test('gets about in the real sandbox and never leaves it', () => { const news = makeThing('x', 'gordon', 'about', dice(4)), t = new Thing(news); expect(t.up).toBe(true); const w = t.walker!; let far = 0; run(w, 60, { ground: { floor: mallFloor, contact: mallContact }, people: [], others: [] }, () => { far = Math.max(far, Math.hypot(w.feet.x - SANDBOX.x - PAD.x, w.feet.z - SANDBOX.z - PAD.z)); expect(Math.abs(w.feet.x)).toBeLessThan(SANDBOX.half); expect(w.feet.y).toBeGreaterThan(-0.05) }); expect(far).toBeGreaterThan(1) })
  test('gets up where he fell, and not where he was made', () => { const t = new Thing(makeThing('y', 'gordon', 'about', dice(9))); t.fling({ at: [3, 1, 3], turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0] }); expect(t.up).toBe(false); for (let i = 0; i < 120; i++) t.step(1 / 60, { floor: () => 0, contact: () => null }, null); t.getUp(); expect(t.up).toBe(true); expect(Math.hypot(t.walker!.feet.x - 3, t.walker!.feet.z - 3)).toBeLessThan(1); expect(t.walker!.rising).toBe(1) })
  test('says where he is in as few words as possible, and nonsense is not believed', () => { const good = { kind: 'walk', bobs: [['a', 1, 0, 2, 0.5, 1.2, 'walk']] } as const; expect(readPlay(good)).toEqual(good as never); expect(readPlay({ kind: 'walk', bobs: [['a', 1, NaN, 2, 0.5, 1, 'walk'], ['b', 1, 0, 2, 0, 99, 'walk'], ['c', 0, 0, 0, 0, 0, 'fly']] })).toBeNull(); const w = new Walker(new Vector3(0, BOB_STANDS, 0)); w.hear([2, 0, 1], 0.3, 0, 'idle'); for (let i = 0; i < 90; i++) w.follow(1 / 60, { floor: () => 0, contact: () => null }); expect(w.feet.distanceTo(new Vector3(2, 0, 1))).toBeLessThan(0.05) })
})

