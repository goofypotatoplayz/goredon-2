import { describe, expect, test } from 'bun:test'
import { Quaternion, Vector3 } from 'three'
import { Ragdoll } from '../src/lib/ragdoll'

const UP = new Vector3(0, 1, 0)
function held() {
  const doll = new Ragdoll(0.14)
  doll.grab(new Vector3(0, 1.2, 0), new Quaternion())
  return { doll, hand: new Vector3(0, 1.2 + 1.04 * 0.14, 0), still: new Quaternion() }
}
const bend = (q: Quaternion, rest = UP) => rest.angleTo(rest.clone().applyQuaternion(q))

describe('the toy in a hand', () => {
  test('its head lolls while its body hangs down', () => {
    const { doll, hand, still } = held()
    for (let i = 0; i < 300; i++) doll.update(1 / 72, hand.clone().setX(i < 20 ? i * 0.004 : 0.08), still)
    expect(bend(doll.body)).toBeLessThan(0.5)
    expect(bend(doll.head)).toBeGreaterThan(0.7)
    expect(bend(doll.head)).toBeLessThan(2)
  })
  test('shaking throws its arms, head and body around', () => {
    const { doll, hand, still } = held()
    const most = { body: 0, arm: 0, elbow: 0 }
    const heads: number[] = []
    for (let i = 0; i < 300; i++) {
      doll.update(1 / 72, hand.clone().add(new Vector3(Math.sin(i / 5) * 0.12, 0, Math.cos(i / 7) * 0.08)), still)
      most.body = Math.max(most.body, bend(doll.body)); most.arm = Math.max(most.arm, bend(doll.arms[0])); most.elbow = Math.max(most.elbow, bend(doll.forearms[1]))
      if (i > 60) heads.push(UP.clone().applyQuaternion(doll.head).x)
    }
    expect(most.body).toBeGreaterThan(0.4); expect(most.arm).toBeGreaterThan(0.5); expect(most.elbow).toBeGreaterThan(0.4)
    expect(Math.max(...heads) - Math.min(...heads)).toBeGreaterThan(0.4)
  })
  test('it never stretches, breaks or lets go, whatever the hand and frame rate do', () => {
    const { doll, hand } = held(), turn = new Quaternion()
    for (let i = 0; i < 600; i++) {
      hand.set(Math.sin(i * 0.9) * 0.3 + (i > 300 ? 5 : 0), 1.3 + Math.cos(i * 0.7) * 0.3, Math.sin(i * 0.4) * 0.3)
      doll.update([1 / 120, 1 / 72, 1 / 20, 0.4, 0][i % 5], hand, turn.setFromAxisAngle(UP, i * 0.3))
      for (const q of [doll.body, doll.head, ...doll.arms, ...doll.forearms]) expect(q.length()).toBeCloseTo(1, 3)
      const arm = doll.points[1].at.distanceTo(doll.points[5].at)
      expect(arm).toBeGreaterThan(0.03); expect(arm).toBeLessThan(0.13)
    }
  })
  test('it comes to rest when the hand does', () => {
    const { doll, hand, still } = held()
    for (let i = 0; i < 1000; i++) doll.update(1 / 72, i < 100 ? hand.clone().setX(Math.sin(i) * 0.1) : hand, still)
    const before = doll.points.map(p => p.at.clone())
    for (let i = 0; i < 20; i++) doll.update(1 / 72, hand, still)
    expect(Math.max(...doll.points.map((p, i) => p.at.distanceTo(before[i])))).toBeLessThan(0.004)
  })
})
