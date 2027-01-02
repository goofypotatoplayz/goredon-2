import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { Quaternion, Vector3 } from 'three'
import { colossal } from '../src/lib/colossal'
import { groundOf } from '../src/lib/ground'
import { TABLE } from '../src/lib/lastCall'
import { fights } from '../src/lib/limbFight'
import { limbs } from '../src/lib/limbs'
import { headOff, headOn, plugIn, takeOff, tidyUp } from '../src/lib/limbWork'
import { loose } from '../src/lib/loose'
import { readPlay, type Play } from '../src/lib/playNews'
import { scaled } from '../src/lib/roomMetres'

const EYES = new Vector3(0, 1.6, 0), AHEAD = new Quaternion(), GOING = new Vector3(0, 1, 2)
const MAPS = ['ship', 'cargo', 'mall', 'sandbox', 'lastcall', 'colossal', 'clouds', 'challenge-easy', 'challenge-hard', 'challenge-impossible'] as const
const settle = (map: typeof MAPS[number], seconds = 8) => { for (let t = 0; t < seconds; t += 1 / 60) loose.step(1 / 60, groundOf(map), () => null, () => {}) }
beforeEach(() => { colossal.resize(false, 0); loose.empty(); limbs.whole(); limbs.here = true; limbs.outUntil = 0; limbs.bare = 0 })
afterEach(() => { colossal.resize(false, 0); colossal.grew = () => {}; colossal.off = 0; limbs.whole(); limbs.bare = 0; loose.empty() })

describe('their own, on any map', () => {
  for (const map of MAPS) test(`${map}: an arm and a head come off, land somewhere, and go back on`, () => {
    const arm = takeOff(0, EYES, AHEAD, GOING, null)!; expect(arm).not.toBeNull(); expect(limbs.arms[0]).toBeFalsy(); const head = headOff(EYES, AHEAD, null, GOING)!; expect(limbs.head).not.toBeNull()
    settle(map, 3); for (const one of [arm, head]) expect(Number.isFinite(one.at.length())).toBe(true)
    expect(plugIn(arm, 0, EYES, GOING)).toBe(true); expect(limbs.arms[0]).toBe('own'); headOn(EYES, false); expect(limbs.head).toBeNull(); tidyUp()
  })
  test('only the maps with something on them that fights back have anybody to use a monster arm on', () => { expect(MAPS.filter(fights)).toEqual(['ship', 'cargo', 'mall', 'sandbox', 'clouds']) })
  test('nobody pulls off the only arm they have got, even if something else had the other', () => { expect(limbs.canLose(0)).toBe(true); limbs.bare = 1; expect(limbs.has(0)).toBe(false); expect(limbs.has(1)).toBe(true); expect(limbs.canLose(0)).toBe(false); expect(limbs.canLose(1)).toBe(false); expect(limbs.flat).toBe(1); limbs.bare = 2; expect(limbs.flat).toBe(0) })
  test('what lands on the table stays on the table', () => { const floor = groundOf('lastcall').floor; expect(floor(new Vector3(0, TABLE.top + 0.3, 0))).toBe(TABLE.top); expect(floor(new Vector3(0, 0.2, 0))).toBe(0); expect(floor(new Vector3(9, 1.4, 0))).toBe(0) })
})

describe('nobody else\'s', () => {
  test('no key, grip or weapon of a player\'s says it is having a piece off another player', () => {
    // The only thing left that asks for a piece of anybody is for monsters' arms, and it never asks for a head
    expect(readPlay({ kind: 'yank', what: 'head', hand: 0, off: true })).toBeNull(); const code = readFileSync('src/components/LimbFights.tsx', 'utf8')
    expect(code).not.toContain("what: 'head'"); expect(readFileSync('src/components/ColossalPlay.tsx', 'utf8')).not.toContain('mini-rip')
  })
})

describe('giants, and people who are not', () => {
  test('what is said about it goes through the room and comes out the right size', () => {
    const play: Play = { kind: 'limb', what: 'arm-off', at: [1, 13, -4], aim: [0, 1, 0] } as Play; const room = scaled(play, 0.1), back = scaled(room, 10)
    expect((room as { at: number[] }).at).toEqual([0.1, 1.3, -0.4]); expect((room as { aim: number[] }).aim).toEqual([0, 1, 0]); expect(back).toEqual(play); expect(scaled(play, 1)).toBe(play)
    const drop = scaled({ kind: 'drop', id: 'a', at: [10, 0, 0], turn: [0, 0, 0, 1], going: [0, 5, 0], spin: [1, 2, 3] } as Play, 0.1); expect(drop).toMatchObject({ at: [1, 0, 0], going: [0, 0.5, 0], spin: [1, 2, 3], turn: [0, 0, 0, 1] })
  })
  test('one off somebody small is a tenth of the size to a giant, and a giant\'s is ten times it to them', () => {
    const big = takeOff(0, EYES, AHEAD, GOING, null)!; expect(big.wee).toBe(false); expect(big.size).toBe(1); tidyUp()
    colossal.resize(true, 0); const wee = takeOff(0, EYES, AHEAD, GOING, null)!; expect(wee.wee).toBe(true); expect(wee.size).toBeCloseTo(1); expect(readPlay({ kind: 'add', things: [wee.news()] })).toMatchObject({ things: [{ wee: true }] })
    colossal.resize(false, 0); expect(wee.size).toBeCloseTo(0.1)
  })
  test('one that small still lies on the floor when it stops, and not over it or in it', () => {
    const at: [number, number, number] = [0, 0.6, 2.6]; const make = (id: string, wee: boolean) => loose.add({ id, kind: 'arm', at, turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0], ...(wee && { wee: true }) } as Parameters<typeof loose.add>[0])
    const one = make('w', true), two = make('b', false); for (const t of [one, two]) t.fling({ at, turn: [0, 0, 0, 1], going: [0.1, 0, 0], spin: [0, 0, 0] }); settle('colossal'); const floor = groundOf('colossal').floor(one.at)
    expect(one.still).toBe(true); expect(one.at.y - floor).toBeGreaterThan(0); expect(one.at.y - floor).toBeLessThan(0.02); expect(two.at.y - floor).toBeGreaterThan(0.04); expect(two.at.y - floor).toBeLessThan(0.15)
  })
  test('getting bigger or smaller is heard about, once each time', () => { const said: number[] = []; colossal.grew = by => { said.push(by) }; colossal.resize(true, 0); colossal.resize(true, 1); colossal.resize(false, 2); expect(said.length).toBe(2); expect(said[0]).toBeCloseTo(10); expect(said[1]).toBeCloseTo(0.1) })
  test('everything lying about is in the same place in the room afterwards', () => { const arm = takeOff(0, EYES, AHEAD, GOING, null)!; const was = arm.at.clone(); loose.grow(10); expect(arm.at.distanceTo(was.multiplyScalar(10))).toBeLessThan(1e-6) })
})
