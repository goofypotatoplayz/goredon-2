import { afterEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { ARCADE } from '../src/lib/arcade'
import { blood, boundTo } from '../src/lib/blood'
import { dryness, faceOf, flyAt, lieOn, MIRRORED, Palm, Ring, runOf, skid, Stain, Strand, TILE, Trail } from '../src/lib/gore'
import { litterOf, litterShape, LITTER, MANNERS, MIX, trisOf } from '../src/lib/goreShapes'
import { goreDots } from '../src/lib/goreSheet'
import { mallContact } from '../src/lib/mall'
import { FEEL } from '../src/lib/tuning'

const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 1 / 60) { blood.update(1 / 60); each?.() } }
afterEach(() => { blood.clear(); blood.near.clear(); boundTo('ship') })

describe('drying', () => {
  test('starts wet, only ever gets drier, and a speck goes before a pool', () => {
    let last = -1
    for (let age = 0; age < 200; age += 2) { const d = dryness(age, 0.5); expect(d).toBeGreaterThanOrEqual(last); expect(d).toBeLessThanOrEqual(1); last = d }
    expect(dryness(0, 1)).toBe(0); expect(dryness(140, 1)).toBe(1); expect(dryness(16, 0.03)).toBeGreaterThan(dryness(16, 0.9) + 0.4)
  })
  test('hands stay red for a while, so to speak, and then come clean', () => {
    const s = new Stain(); s.add(0.7); expect(s.dry).toBe(0)
    for (let t = 0; t < 40; t++) s.step(1); expect(s.dry).toBe(1); expect(s.much).toBeGreaterThan(0.2)
    s.add(0.5); expect(s.dry).toBeLessThan(0.5)
    for (let t = 0; t < 120; t++) s.step(1); expect(s.much).toBe(0)
  })
})

describe('where it lands', () => {
  test('straight on is round, and a glancing one is long and points the way it was going', () => {
    const along = new Vector3(), wall = new Vector3(1, 0, 0)
    expect(skid(new Vector3(-6, 0, 0), wall, along)).toBe(1)
    expect(skid(new Vector3(-1, 0, 6), wall, along)).toBeGreaterThan(2.5); expect(along.z).toBeCloseTo(1); expect(along.x).toBeCloseTo(0)
  })
  test('marks lie flat on whatever they are on, pointing the way they were told', () => {
    const q = new Quaternion(), up = new Vector3(), out = new Vector3()
    for (const n of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, -1], [0.6, 0.8, 0]]) for (const a of [[0, 0, 1], [1, 0.2, 0], [0, 1, 0], [0, 0, 0]]) {
      const normal = new Vector3(...n), way = new Vector3(...a); lieOn(normal, way, q); expect(q.length()).toBeCloseTo(1, 4)
      expect(out.set(0, 0, 1).applyQuaternion(q).dot(normal)).toBeCloseTo(1, 4)
      way.addScaledVector(normal, -way.dot(normal)); if (way.lengthSq() > 0.01) expect(up.set(0, 1, 0).applyQuaternion(q).dot(way.normalize())).toBeCloseTo(1, 4)
    }
  })
  test('finds the front of a wall to within a few millimetres', () => {
    const wall = (p: Vector3) => p.x > 5 - 0.12 ? new Vector3(-1, 0, 0) : null
    expect(faceOf(wall, new Vector3(4.6, 1, 0), new Vector3(4.95, 1, 0.1), new Vector3(-1, 0, 0), new Vector3()).x).toBeCloseTo(5, 1.9)
  })
  test('the real thing: walls, floor and ceiling in the arcade all get some, and it runs', () => {
    boundTo('mall')
    // Next to a wall in the hall, thrown at it and at the ceiling of the passage
    const at = new Vector3(ARCADE.x + 6, 1.4, ARCADE.z + 4); let wall: Vector3 | null = null
    for (let a = 0; a < 6.3 && !wall; a += 0.2) for (let far = 0.4; far < 9; far += 0.1) { const p = at.clone().add(new Vector3(Math.sin(a) * far, 0, Math.cos(a) * far)), n = mallContact(p); if (n && Math.abs(n.y) < 0.1) { wall = n; at.copy(p).addScaledVector(n, 0.8); break } }
    expect(wall).not.toBeNull()
    for (let i = 0; i < 4; i++) blood.spray(at, wall!.clone().negate(), { count: 60, speed: 7, spread: 0.4, size: 0.03 })
    run(2)
    const live = blood.splats.filter(s => s.alive), facing = (s: typeof live[number]) => new Vector3(0, 0, 1).applyQuaternion(s.turn)
    expect(live.filter(s => Math.abs(facing(s).y) < 0.1).length).toBeGreaterThan(20)
    const runs = live.filter(s => s.tile === TILE.run); expect(runs.length).toBeGreaterThan(3)
    for (const r of runs) { expect(facing(r).y).toBeCloseTo(0, 1); expect(r.top.y - r.far).toBeGreaterThan(-0.01) }
    // None of it is hanging in the air
    for (const s of live) { const f = facing(s), into = s.position.clone().addScaledVector(f, -0.05); if (s.tile !== TILE.run && f.y < 0.7) expect(mallContact(into)).not.toBeNull() }
  })
  test('what is on a ceiling comes down again a drop at a time', () => {
    boundTo('mall'); const at = new Vector3(ARCADE.x + 2, 2.6, ARCADE.z + 4)
    let lid = 2.6; while (!mallContact(at.clone().setY(lid)) && lid < 12) lid += 0.1
    at.y = lid - 0.9
    for (let i = 0; i < 4; i++) blood.spray(at, new Vector3(0, 1, 0), { count: 60, speed: 8, spread: 0.3, size: 0.035 })
    run(1.5); expect(blood.drips.some(d => d.left > 0)).toBe(true)
    let fell = 0; run(2, () => { fell += blood.drops.filter(d => d.life > 3.98 && d.drip).length }); expect(fell).toBeGreaterThan(3)
    // And in the end it stops, instead of starting itself off again
    run(90); expect(blood.drips.some(d => d.left > 0)).toBe(false); expect(blood.splats.filter(s => s.alive && s.age < 10).length).toBe(0)
  })
  test('a pool spreads, takes in what lands on it, and says how wet it is', () => {
    boundTo('mall'); const x = ARCADE.x + 2, z = ARCADE.z + 4, at = new Vector3(x, 0.4, z)
    blood.pool(at, 0.8); const pool = blood.splats.find(s => s.alive)!, small = pool.size; run(6)
    expect(pool.size).toBeGreaterThan(small * 1.8); expect(blood.wetAt(pool.position.x, 0.03, pool.position.z)).toBeGreaterThan(0.9); expect(blood.wetAt(x + 3, 0.03, z)).toBe(0)
    for (let i = 0; i < 40; i++) blood.pool(at, 0.3); expect(blood.splats.filter(s => s.alive).length).toBeLessThan(6); expect(pool.full).toBeLessThanOrEqual(1.9)
  })
})

describe('bits', () => {
  test('there is one of everything, cheap enough to have a floor full of', () => {
    expect(MIX.reduce((sum, [, n]) => sum + n, 0)).toBe(100); expect(litterOf(0)).toBe('meat'); expect(litterOf(0.999)).toBe('tooth')
    let sum = 0; for (const kind of LITTER) { const shape = litterShape(kind), tris = trisOf(shape), at = shape.getAttribute('position'); expect(tris).toBeLessThan(900); expect(shape.getAttribute('color').count).toBe(at.count); for (const n of at.array) if (!Number.isFinite(n)) throw new Error(kind); if (MIX.some(([k]) => k === kind)) sum += tris * MIX.find(([k]) => k === kind)![1] / 100 }
    // On average, for all of them at once
    expect(sum * blood.chunks.length).toBeLessThan(40000); expect(MANNERS.tooth.bounce).toBeGreaterThan(MANNERS.meat.bounce)
  })
  test('they all lie down in the end, on the floor and not in it', () => {
    boundTo('mall'); const at = new Vector3(ARCADE.x + 2, 1.4, ARCADE.z + 4)
    blood.gibs(at, 80, 5); blood.organ(at, 'liver', 4); const all = Math.round(80 * FEEL.gore.bits) + 1; run(8)
    const bits = [...blood.chunks, ...blood.organs].filter(c => c.alive); expect(bits.length).toBe(all)
    const lying = () => bits.filter(c => c.resting).length, stuck = () => bits.filter(c => c.stuck > 0).length
    expect(lying() + stuck()).toBeGreaterThan(all - 8); expect(lying()).toBeGreaterThan(25); expect(stuck()).toBeGreaterThan(2)
    run(50); expect(lying()).toBe(all); for (const c of bits) expect(c.position.y).toBeGreaterThan(-0.01)
  })
  test('a string sticks to a wall, hangs off it, and does not get much longer', () => {
    const s = new Strand(), wall = (p: Vector3) => { if (p.x < 1) return false; p.x = 1; return true }
    s.fling(new Vector3(0, 2, 0), new Vector3(5, 1, 0), 0.6, 0.01, () => 0.5)
    for (let i = 0; i < 90; i++) s.step(1 / 60, () => 0, wall)
    expect(s.stuck.includes(true)).toBe(true); const top = Math.max(...s.at.map(p => p.y)), low = Math.min(...s.at.map(p => p.y)); expect(top - low).toBeGreaterThan(0.1); expect(top - low).toBeLessThan(0.9)
    for (let i = 0; i < 60 * 60; i++) s.step(1 / 60, () => 0, () => false)
    expect(Math.max(...s.at.map(p => p.y))).toBeLessThan(0.1)
  })
  test('nothing gets out of its pool, however bad it gets', () => {
    boundTo('mall'); const at = new Vector3(ARCADE.x + 2, 1.4, ARCADE.z + 4)
    for (let i = 0; i < 12; i++) { blood.burst(at, 420, 7.4, 0.03); blood.gibs(at, 80, 6); run(0.4) }
    expect(blood.splats.length).toBe(1000); expect(blood.splats.filter(s => s.alive).every(s => Number.isFinite(s.position.x) && Number.isFinite(s.turn.w) && s.size < 2)).toBe(true)
  })
})

describe('what people do to it', () => {
  test('goes through a pool and leaves a trail, which runs out', () => {
    const t = new Trail(), laid: number[] = [], at = new Vector3()
    for (let x = 0; x < 14; x += 0.1) t.step(at.set(x, 0, 0), x > 1 && x < 2 ? 1 : 0, true, 0.26, (_a, _b, strength) => laid.push(strength))
    expect(laid.length).toBeGreaterThan(12); expect(laid.length).toBeLessThan(45); expect(laid[0]).toBeGreaterThan(laid.at(-1)!); expect(t.wet).toBe(0)
  })
  test('being thrown over the top of it does not count', () => { const t = new Trail(); let n = 0; for (let x = 0; x < 6; x += 0.1) t.step(new Vector3(x, 0, 0), 0.9, false, 0.26, () => n++); expect(n).toBe(0); expect(t.wet).toBe(0) })
  test('one print for each time a wet hand goes down, fainter every time, and a smear if it is dragged', () => {
    const p = new Palm(), wall = new Vector3(1, 0, 0), prints: number[] = []; let drags = 0
    const go = (y: number, on: boolean, under = 0) => p.step(new Vector3(0, y, 0), on ? wall : null, under, s => prints.push(s), () => drags++)
    go(0, true, 1); go(0, false); for (let i = 1; i < 5; i++) { go(i, true); go(i, true); go(i, false) }
    expect(prints.length).toBe(4); expect(prints[3]).toBeLessThan(prints[0]); expect(drags).toBe(0)
    go(9, true); for (let y = 9; y > 8.4; y -= 0.1) go(y, true); expect(drags).toBeGreaterThan(2)
  })
  test('runs get down a wall, but never past where they were going', () => { for (let n = 0; n < 40; n++) for (let t = 0; t < 30; t += 0.5) { const far = runOf(t, 1.2, n); expect(far).toBeGreaterThan(0); expect(far).toBeLessThanOrEqual(1.2) } expect(runOf(20, 1, 3)).toBeGreaterThan(0.9) })
  test('the oldest goes first', () => { const r = new Ring(10, 4); expect([r.take(), r.take(), r.take(), r.take(), r.take()]).toEqual([10, 11, 12, 13, 10]); expect(r.left(11)).toBe(0); expect(r.left(10)).toBe(3) })
  test('flies stay near what they came for', () => { for (let t = 0; t < 60; t += 0.7) for (let i = 0; i < 22; i++) { const p = flyAt(t, i, 1, new Vector3()); expect(p.length()).toBeLessThan(1.6) } })
})

test('every square of the sheet has something on it, and nothing at its edges', () => {
  const dots = 32, wide = dots * 4, data = goreDots(dots); expect(MIRRORED).toBe(16)
  for (let n = 0; n < 16; n++) {
    let full = 0
    for (let j = 0; j < dots; j++) for (let i = 0; i < dots; i++) { const a = data[((Math.floor(n / 4) * dots + j) * wide + n % 4 * dots + i) * 4 + 3]; if (a > 128) full++; if (!i || !j || i === dots - 1 || j === dots - 1) expect(a).toBe(0) }
    expect(full / dots ** 2).toBeGreaterThan(0.015); expect(full / dots ** 2).toBeLessThan(0.75)
  }
})
