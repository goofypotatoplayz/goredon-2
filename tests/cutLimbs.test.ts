import { beforeEach, describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { bend, bonesFor, limbOf, Pose, reach, setBones } from '@/lib/cutLimb'
import { limbs, readLimbs, swapsIn } from '@/lib/limbs'
import { plugIn, ripOff, robbed, shoulderOf, spareArm, takeOff } from '@/lib/limbWork'
import { loose, Thing } from '@/lib/loose'
import { dress } from '@/lib/holdModels'
import { MONSTER_KINDS } from '@/lib/monster'
import { nutBody } from '@/lib/nutShapes'
import { NUTS } from '@/lib/nutNews'
import { readPlay, readThing } from '@/lib/playNews'
import { beastCut, cutOf, isLeg, labelOf, PALM, spanOf, whose, type Cut } from '@/lib/whose'
import { modelOf } from './helpers.cut'

const AT = new Vector3(0, 1.4, 0), turn = new Quaternion(), models = MONSTER_KINDS.map(kind => { const { model, mesh } = modelOf(kind); dress(kind, model); return { kind, model, mesh } })
beforeEach(() => { loose.empty(); limbs.whole(); limbs.here = true; limbs.outUntil = 0; robbed.clear() })

describe('whose it was', () => {
  test('there is a label for everything that comes off by hand, and for nothing else', () => {
    expect(whose('robot.3')).toEqual({ of: 'hold', kind: 'robot', limb: 3 }); expect(whose('n-wally.1')).toEqual({ of: 'staff', kind: 'wally', limb: 1 }); expect(whose(beastCut('molten', 0))).toEqual({ of: 'beast', kind: 'molten', limb: 0 })
    for (const bad of ['robot.4', 'n-wally.2', 'b-molten.3', 'wally.0', 'n-robot.0', 'b-robot.0', 'constructor.0', '', 'robot', 7, null, { kind: 'robot' }, 'robot.0 ']) expect(whose(bad)).toBeNull()
    expect(labelOf(whose('mimic.0')!)).toBe('The Mimic’s left arm'); expect(labelOf(whose('creature.3')!)).toBe('The Creature’s right leg')
  })
  test('what comes off is that one, in a hand, on somebody, and off them again', () => {
    const t = ripOff('creature', 2, 1, AT, turn, 0)!; expect(t.kind).toBe('longarm'); expect(t.cut).toBe('creature.1')
    limbs.arms[1] = null; expect(plugIn(t, 1, AT, AT)).toBe(true); expect(limbs.arms[1]).toMatchObject({ kind: 'longarm', cut: 'creature.1' })
    limbs.slack.fill(null); const off = takeOff(1, AT, turn, AT, null)!; expect(off.cut).toBe('creature.1')
  })
  test('everybody else is told which one it is, and an old copy of the game can still read the rest', () => {
    limbs.arms[1] = { kind: 'longleg', colour: '#8b9296', cut: 'robot.2' }; limbs.arms[2] = { kind: 'longarm', colour: '#8b9296' }
    const news = readLimbs(JSON.parse(JSON.stringify(limbs.told(turn))))!; expect(news.arms).toEqual(['own', 'longleg#8b9296', 'longarm#8b9296', '']); expect(news.cuts).toEqual(['', 'robot.2', '', ''])
    expect(swapsIn(news)[1]?.cut).toBe('robot.2'); expect(swapsIn(news)[2]?.cut).toBeUndefined()
    expect(readLimbs({ ...news, cuts: ['x', 'robot.9', {}, 4] })!.cuts).toBeUndefined(); expect(readLimbs({ ...news, cuts: undefined })!.arms).toEqual(news.arms)
  })
  test('a loose one keeps its label from one game to the next', () => {
    const t = ripOff('mimic', 0, 2, AT, turn, 0)!, sent = readThing(JSON.parse(JSON.stringify(t.news())))!; expect(new Thing(sent).cut).toBe('mimic.2'); expect(readThing({ ...sent, cut: 'mimic.7' })!.cut).toBeUndefined()
  })
  test('the kitchen staff have two arms each to lose, and no legs', () => {
    expect(ripOff('sammy', 0, 1, AT, turn, 0)!.cut).toBe('n-sammy.1'); expect(ripOff('sammy', 0, 1, AT, turn, 0)).toBeNull(); expect(ripOff('sammy', 1, 1, AT, turn, 0)).not.toBeNull()
    expect(readPlay({ kind: 'robbed', what: 'pip', life: 0, limb: 1 })).not.toBeNull(); expect(readPlay({ kind: 'robbed', what: 'pip', life: 0, limb: 2 })).toBeNull(); expect(readPlay({ kind: 'robbed', what: 'toString', life: 0, limb: 0 })).toBeNull()
  })
  test('a monster that is somebody leaves its own arm behind', () => { expect(spareArm('longarm', AT, turn, AT, '#8f8a86', beastCut('molten', 1)).cut).toBe('b-molten.1') })
})

describe('the arm itself', () => {
  test('it is the same skin, the same shape, and only the arm', () => {
    for (const { kind, model, mesh } of models) for (let i = 0; i < 4; i++) {
      const limb = limbOf(model, i)!, all = mesh.geometry.getIndex()!.count, some = limb.shape.getIndex()!.count
      expect(limb.skin).toBe(mesh.material); expect(limb.shape.getAttribute('position')).toBe(mesh.geometry.getAttribute('position')); expect(some).toBeGreaterThan(900); expect(some).toBeLessThan(all * 0.4)
      // Nothing of it is on the wrong side of the shoulder
      const at = limb.shape.getAttribute('position'), index = limb.shape.getIndex()!; let least = Infinity; for (let n = 0; n < some; n++) least = Math.min(least, at.getX(index.getX(n)) * (i % 2 ? -1 : 1)); expect(least, `${kind} ${i}`).toBeGreaterThan(-0.04)
    }
  })
  test('there is no seeing down the inside of one', () => {
    for (const { kind, model } of models) for (let i = 0; i < 4; i++) {
      const { root } = limbOf(model, i)!, at = root.wound.getAttribute('position'), index = root.wound.getIndex()!; expect(index.count, `${kind} ${i}`).toBeGreaterThan(90)
      // Nobody's hole is a metre across, or half way down their arm
      for (let n = 0; n < at.count; n++) expect(Math.hypot(at.getX(n), at.getY(n), at.getZ(n))).toBeLessThan(0.32); expect(root.r).toBeGreaterThan(0.03); expect(root.bone.length()).toBeLessThan(0.15)
    }
  })
  test('they are as long as it says they are', () => {
    for (const { kind, model } of models) for (let i = 0; i < 4; i++) { const limb = limbOf(model, i)!; expect(limb.upper + limb.fore + limb.palm.length(), `${kind} ${i}`).toBeCloseTo(spanOf(whose(cutOf(kind, i))!), 1) }
    for (const kind of NUTS) { const { joint, lower } = nutBody(kind).arm[0]; lower.computeBoundingBox(); expect(spanOf(whose(cutOf(kind, 0))!)).toBeGreaterThan(joint); expect(spanOf(whose(cutOf(kind, 0))!) - joint).toBeLessThan(-lower.boundingBox!.min.y) }
  })
  test('a shoulder is where it is drawn, for putting it on by', () => { const t = ripOff('robot', 0, 0, AT, turn, 0)!; expect(shoulderOf(t, new Vector3()).z).toBeCloseTo(PALM - spanOf(whose('robot.0')!) * 0.97) })
  test('it bends when it is near, and stretches when it is far, and always gets there', () => {
    const elbow = new Vector3(), seat = new Vector3(), out = new Vector3(0, -1, 0)
    for (const far of [0.05, 0.3, 0.6, 0.9, 2]) { const hand = new Vector3(0, 0, -far), long = bend(seat, hand, 0.4, 0.4, out, elbow); expect(Number.isFinite(elbow.length())).toBe(true); if (far < 0.79) { expect(long).toBe(1); expect(elbow.y).toBeLessThan(-0.05); expect(elbow.length()).toBeCloseTo(0.4); expect(elbow.distanceTo(hand)).toBeCloseTo(0.4) } else expect(long).toBeCloseTo(far / 0.8 / 0.992) }
  })
  test('the palm ends up in the hand it was asked for in, whichever way that is held', () => {
    const pose = new Pose(), held = new Quaternion().setFromAxisAngle(new Vector3(0.3, 0.8, -0.2).normalize(), 0.7), hand = new Vector3(0.2, 1.1, -0.7), v = new Vector3()
    for (const { model } of models) for (let i = 0; i < 4; i++) {
      const limb = limbOf(model, i)!, bones = bonesFor(limb).bones; reach(limb, AT, hand, held, new Vector3(0, -1, 0), pose); setBones(limb, bones, pose)
      expect(v.copy(limb.palm).applyQuaternion(pose.turn[2]).add(pose.at[2]).distanceTo(hand)).toBeLessThan(1e-4)
      // Fingers the way it points, and the back of it uppermost
      if (!limb.leg) expect(v.copy(limb.palm).normalize().applyQuaternion(pose.turn[2]).dot(new Vector3(0, 0, -1).applyQuaternion(held))).toBeGreaterThan(0.99)
      // Every joint meets the one below it: the end of one piece is the start of the next
      for (const n of [0, 1] as const) { const b = bones[limb.part.indexOf(n)], tip = v.copy(limb.joint[n + 1]).sub(limb.joint[n]).applyMatrix4(b.matrixWorld); expect(tip.distanceTo(pose.at[n + 1])).toBeLessThan(1e-4) }
    }
  })
  test('legs are legs', () => { expect([0, 1, 2, 3].map(i => isLeg(whose(`robot.${i}`) as Cut))).toEqual([false, false, true, true]) })
})
