import { beforeEach, describe, expect, test } from 'bun:test'
import { Object3D, Vector3 } from 'three'
import { Backbone, BONE_GAP, BONE_R, BONES } from '../src/lib/backbone'
import { beating, BLOW, MOST_MARKS, ownerOf } from '../src/lib/beating'
import { readMaul, Victim, type Maul } from '../src/lib/btm'
import { newSoaking, soak } from '../src/components/Bleeding'
import { TORN_AT } from '../src/components/Gore'
import { bloodColour, gore } from '../src/lib/fleshTone'
import { loose } from '../src/lib/loose'
import { maimDummy } from '../src/lib/looseWork'
import { readPlay } from '../src/lib/playNews'

const blow = (n: number, more: Partial<Maul> = {}): Maul => ({ n, match: 1, act: 'beat', limb: 'torso', hand: 1, strain: 1, part: 'head', at: [0, 0, -0.26], ...more })
beforeEach(() => beating.clear())
describe('wherever they are hit', () => {
  test('is where it shows, however they are standing', () => {
    const head = new Object3D(); head.position.set(3, 1.8, -4); head.rotation.y = Math.PI / 2; head.updateMatrixWorld(true); beating.frames.set('a', { head })
    // Looking down -X now, so the left of it is towards +Z
    const at = beating.spotOf('a', 'head', new Vector3(3, 1.8, -3.6))!; expect(at[0]).toBeCloseTo(-0.26, 2); expect(at[2]).toBeCloseTo(0, 2); expect(beating.spotOf('a', 'chest', new Vector3())).toBeNull(); expect(beating.spotOf('b', 'head', new Vector3())).toBeNull(); beating.frames.clear()
  })
  test('it gets worse for being hit there again, and somewhere else is somewhere else', () => {
    const first = beating.hit('a', 'head', [0, 0, -0.26], 1, 0).deep; beating.hit('a', 'head', [0.03, 0, -0.26], 1, 10); expect(beating.of('a').length).toBe(1); expect(beating.of('a')[0].deep).toBeGreaterThan(first); beating.hit('a', 'head', [0, 0, 0.26], 1, 20); beating.hit('a', 'left-hand', [0, 0, 1], 1, 20); expect(beating.of('a').map(m => m.part)).toEqual(['head', 'head', 'left-forearm'])
    for (let i = 0; i < 40; i++) beating.hit('a', 'chest', [Math.sin(i * 1.3), Math.cos(i) * 0.2, Math.cos(i * 1.3)], 0.5, i); expect(beating.of('a').filter(m => m.part === 'chest').length).toBeLessThanOrEqual(MOST_MARKS); expect(beating.of('b').length).toBe(0)
  })
  test('is drawn there, without getting in the way of anything that has come off, and goes in the end', () => {
    beating.hit('a', 'chest', [0.2, 0.1, -0.1], 1, performance.now()); const on = newSoaking(); for (let i = 0; i < 30; i++) soak(on, { torn: 0, marks: beating.of('a') }, 0.03)
    expect(on.torso[TORN_AT].w).toBeCloseTo(beating.of('a')[0].deep, 2); expect(on.torso[TORN_AT].x).toBeCloseTo(beating.of('a')[0].at.x); expect(on.torso.slice(0, TORN_AT).every(w => w.w === 0)).toBe(true); expect(on.head.every(w => w.w === 0)).toBe(true); expect(on.bump[TORN_AT].w).toBeGreaterThan(0)
    expect(beating.showing(beating.of('a')[0], performance.now() + 90000)).toBe(0); beating.pass('a', 'a.4.x9'); expect(beating.of('a.4.x9').length).toBe(1); beating.mend('a'); for (let i = 0; i < 60; i++) soak(on, { torn: 0 }, 0.03); expect(on.torso[TORN_AT].w).toBe(0); expect(ownerOf('ab.c-1.4.x9')).toBe('ab.c-1')
  })
  test('it costs them, and enough of it is the end of them', () => {
    const v = new Victim(); expect(v.take(blow(1), 0, 1)).toBe('hurt'); expect(v.health).toBe(100 - BLOW.head); expect(v.take(blow(2), 100, 1)).toBe('nothing'); expect(v.take(blow(3), 900, 20)).toBe('nothing'); expect(v.take(blow(4, { part: 'left-hand' }), 900, 1)).toBe('hurt'); expect(v.health).toBe(100 - BLOW.head - BLOW['left-hand'])
    let n = 0; while (!v.dead && n < 50) v.take(blow(10 + n), 2000 + n++ * 500, 1); expect(n).toBeGreaterThan(8); expect(v.dead).toBe(true); expect(v.torn).toBe(0)
  })
  test('nobody is told about a blow that makes no sense', () => {
    expect(readMaul(blow(1))).toEqual(blow(1)); expect(readMaul(blow(1, { part: 'elbow' as never }))).toBeNull(); expect(readMaul(blow(1, { at: [0, 9, 0] }))).toBeNull(); expect(readMaul({ ...blow(1), at: undefined })).toBeNull()
    expect(readPlay({ kind: 'beaten', id: 'a', part: 'head', at: [0, 0, -0.2], hard: 0.5 })).not.toBeNull(); expect(readPlay({ kind: 'beaten', id: 'a', part: 'head', at: [0, 4, 0], hard: 0.5 })).toBeNull(); expect(readPlay({ kind: 'maim', id: 'a', torn: 1, limb: 'torso', at: [0, 0, 0], aim: [0, 1, 0], hand: 0 })).toBeNull()
  })
})
describe('what comes off', () => {
  test('an arm comes off a Bob and he stays in the other hand', () => {
    loose.empty(); const t = loose.add({ id: 'g', kind: 'gordon', at: [0, 1, 0], turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0] }); loose.hear('me', { kind: 'grab', id: 'g', hand: 1 }); expect(t.held?.hand).toBe(1)
    expect(maimDummy('g', 'left-arm', new Vector3(), new Vector3(0, 1, 0), 0)).not.toBeNull(); expect(t.torn).toBe(1); expect(t.held?.hand).toBe(1); expect(maimDummy('g', 'left-arm', new Vector3(), new Vector3(), 0)).toBeNull(); expect(maimDummy('g', 'head', new Vector3(), new Vector3(0, 1, 0), 0)?.torn).toBe(5); loose.empty()
  })
  test('a backbone hangs from the head it came out with, and lies down when there is a floor', () => {
    const b = new Backbone(), neck = new Vector3(0, 2, 0), down = new Vector3(1, 0, 0); for (let i = 0; i < 300; i++) b.step(1 / 60, neck, down, () => 0)
    expect(b.at[0].distanceTo(neck)).toBeLessThan(1e-6); expect(b.at[BONES - 1].y).toBeLessThan(2 - BONE_GAP * 4); for (let i = 1; i < BONES; i++) expect(b.at[i].distanceTo(b.at[i - 1])).toBeCloseTo(BONE_GAP, 1)
    neck.set(0, 0.2, 0); down.set(0, -1, 0); for (let i = 0; i < 300; i++) b.step(1 / 60, neck, down, () => 0); for (const p of b.at) { expect(p.y).toBeGreaterThanOrEqual(BONE_R - 1e-6); expect(Number.isFinite(p.x)).toBe(true) } expect(b.at[BONES - 1].distanceTo(neck)).toBeGreaterThan(0.15)
  })
  test('all of it is blue', () => { expect(bloodColour).toBe('blue'); const [r, , b] = [1, 3, 5].map(i => parseInt(gore('#16349c').slice(i, i + 2), 16)); expect(b).toBeGreaterThan(r) })
})
