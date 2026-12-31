import { describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { readHunt, readMaul, readTornOff, Victim } from '../src/lib/btm'
import { Grinder, SCRAPES, TO_BONE, underneath, wallBy, wornBy } from '../src/lib/grinding'
import { groundOf } from '../src/lib/ground'
import { limbs, rootOf } from '../src/lib/limbs'
import { HIDES, ripOff, robbed, shoulderOf, spareArm, tornOff } from '../src/lib/limbWork'
import { loose } from '../src/lib/loose'
import { pickUp } from '../src/lib/looseWork'
import { MONSTERS, MONSTER_KINDS } from '../src/lib/monster'
import { TEARS } from '../src/lib/monsterGrip'
import { readPlay } from '../src/lib/playNews'
import { vrMultiplayer } from '../src/lib/multiplayer'

/** One long wall at x = 0, facing +x */
const wall = (at: Vector3) => at.x < 0.25 ? new Vector3(1, 0, 0) : null
const drag = (g: Grinder, x: number, speed: number, seconds: number, start = 0) => { let metres = 0, smears = 0; for (let t = 0; t <= seconds; t += 1 / 60) { const s = g.step(start + t * 1000, 'them', new Vector3(x, 1, t * speed), wall); if (s) { metres += s.metres; smears++; expect(s.facing.x).toBeCloseTo(1) } } return { metres, smears } }

describe('against a wall', () => {
  test('a wall has to be there, and they have to be going along it', () => {
    expect(drag(new Grinder(), 0.5, 2, 2).metres).toBeGreaterThan(3)
    expect(drag(new Grinder(), 2, 2, 2).smears).toBe(0)
    expect(drag(new Grinder(), 0.5, 0.2, 2).smears).toBe(0)
  })
  test('in and out of it is not along it', () => { const g = new Grinder(); let n = 0; for (let t = 0; t < 2; t += 1 / 60) if (g.step(t * 1000, 'them', new Vector3(0.4 + Math.sin(t * 20) * 0.1, 1, 0), wall)) n++; expect(n).toBe(0) })
  test('the floor is not a wall', () => expect(wallBy(new Vector3(0, 0, 0), () => new Vector3(0, 1, 0), new Vector3(), new Vector3())).toBe(false))
  test('it goes arms, then face, then all of it', () => { expect([0, 0.3, 0.7, 1].map(wornBy)).toEqual([0, 1, 2, 3]); expect(underneath('hawaiian', 0)).toBe('hawaiian'); expect(underneath('hawaiian', 1)).toBe('survivor'); expect(underneath('hawaiian', 2)).toBe('skeleton') })
})

describe('whoever it is being done to', () => {
  const act = (n: number, strain = 1) => ({ n, match: 1, act: 'grind' as const, limb: 'torso' as const, hand: 0 as const, strain, at: undefined })
  test('goes down to the bone in the end, and is hurt all the way there', () => {
    const them = new Victim(); let now = 1000, said: unknown = null, goes = 0, last = 100
    while (said !== 'ground' && goes < 100) { said = them.take(act(goes), now += SCRAPES.every, 0.5); goes++; if (said !== 'ground') { expect(them.health).toBeLessThanOrEqual(last); expect(them.health).toBeGreaterThan(0); last = them.health } }
    expect(them.dead && them.ground).toBe(true); expect(goes).toBe(Math.ceil(TO_BONE / SCRAPES.most))
  })
  test('the news of it survives the trip', () => {
    const them = act(4, 0.5); expect(readMaul({ ...them })).toMatchObject({ act: 'grind', limb: 'torso' }); expect(readMaul({ ...them, limb: 'head' })).toBeFalsy()
    expect(readTornOff({ n: 1, limb: null, at: [0, 0, 0], aim: [0, 1, 0], dead: true, hand: 0, ground: true })).toMatchObject({ ground: true })
    const play = { kind: 'grind', id: 'x', from: [0, 1, 0], to: [0, 1, 1], facing: [1, 0, 0], raw: 0.4 }
    expect(readPlay(play)).toEqual(play as never); expect(readPlay({ ...play, to: [0, 1, 40] })).toBeNull(); expect(readPlay({ ...play, raw: 4 })).toBeNull(); expect(readPlay({ ...play, facing: [9, 0, 0] })).toBeNull()
    expect(readHunt({ match: 1, health: 40, torn: 0, reach: [0, 0], held: [null, null], curl: [0, 0], raw: 0.5 })?.raw).toBeCloseTo(0.5)
  })
})

describe('arms, held and had', () => {
  const EYES = new Vector3(0, 1.6, 0), LEVEL = new Quaternion()
  test('every sort of arm sits in a hand by the end that was in a shoulder, and points away', () => {
    vrMultiplayer.localId = 'me'
    for (const make of [() => spareArm('saw', EYES, LEVEL, new Vector3()), () => spareArm('hook', EYES, LEVEL, new Vector3()), () => spareArm('longarm', EYES, LEVEL, new Vector3())]) {
      loose.things.clear(); const t = make(), hand = { at: new Vector3(1, 1.2, 0.5), turn: new Quaternion() }; pickUp(t, 0)
      for (let i = 0; i < 90; i++) loose.step(1 / 60, groundOf('ship'), () => hand, () => {})
      expect(shoulderOf(t, new Vector3()).distanceTo(hand.at)).toBeLessThan(0.08)
      const palm = new Vector3(0, 0, -rootOf(t.kind as 'saw', t.cut)).applyQuaternion(t.turn).add(t.at); expect(palm.z).toBeLessThan(hand.at.z - 0.2)
    }
    loose.things.clear()
  })
  test('a monster can have both of somebody\'s, and then there are none to have', () => {
    limbs.whole(); limbs.here = true; vrMultiplayer.localId = 'me'; const off = () => tornOff(EYES, LEVEL, new Vector3(0, 0, -1))
    expect(new Set([off(), off()])).toEqual(new Set([0, 1])); expect(off()).toBeNull(); expect(limbs.arms.slice(0, 2)).toEqual([null, null]); expect(loose.things.size).toBe(2); limbs.whole(); loose.things.clear()
  })
  test('every one of the ship\'s knows how, and does it before it is over', () => { for (const kind of MONSTER_KINDS) { expect(TEARS[kind].grapple.length).toBeGreaterThan(0); expect(TEARS[kind].crush.length).toBeGreaterThan(0); for (const t of TEARS[kind].crush) expect(t).toBeLessThan(MONSTERS[kind].burst) } void HIDES; void ripOff; void robbed })
})
