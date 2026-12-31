import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { handContact, shipSolids } from '../src/components/ShipCollision'
import { cargoHud, cargoRun, MOST_SCRATCHES } from '../src/lib/cargoRun'
import { CHIN, handLift, lieBack, missingLegs } from '../src/lib/lowBody'
import { figure } from '../src/lib/mannequinLook'

const sink = (contact: (p: Vector3) => Vector3 | null, hand: Vector3) => { for (let frame = 0; frame < 20; frame++) hand.y += handLift(contact, hand); return hand.y }

describe('nothing holds a headset player up but their hands', () => {
  test('standing at the usual height there is nothing between them and the deck', () => {
    expect(missingLegs(0.85)).toBeCloseTo(0.45)
    expect(missingLegs(CHIN)).toBe(0)
    expect(missingLegs(0.2)).toBe(0) // Ducking further never pushes them under it
  })
  test('hands in the air hold nothing up', () => {
    expect(handLift(handContact, new Vector3(0, 0.6, 5))).toBe(0)
    expect(handLift(handContact, new Vector3(0, 0.13, 5))).toBe(0)
  })
  test('a hand pressed into the deck comes to rest on top of it and stays there', () => {
    for (const deep of [0, -0.05, -0.2, -0.4]) {
      const y = sink(handContact, new Vector3(0, deep, 5))
      expect(y).toBeGreaterThan(0.015); expect(y).toBeLessThan(0.06)
      expect(handLift(handContact, new Vector3(0, y, 5))).toBeLessThan(0.011)
    }
  })
  test('it never throws them', () => { expect(handLift(handContact, new Vector3(0, -0.4, 5))).toBeLessThanOrEqual(0.12) })
  test('a crate is as good as the floor', () => {
    const crate = shipSolids.find(s => s.x === 6.8)!
    const y = sink(handContact, new Vector3(crate.x, crate.top - 0.08, crate.z))
    expect(y).toBeGreaterThan(crate.top); expect(y).toBeLessThan(crate.top + 0.06)
  })
  test('walls and ceilings do not lift anybody', () => {
    expect(handLift(handContact, new Vector3(-8.9, 1.5, -6))).toBe(0)
    expect(handLift(handContact, new Vector3(0, 7.8, 5))).toBe(0)
  })
  test('the body everyone else sees hangs straight when high and trails behind when low, never through the deck', () => {
    expect(lieBack(0.85)).toEqual({ down: 1, out: 0, rest: 0.13 })
    const low = lieBack(CHIN)
    expect(low.out).toBeGreaterThan(0.85); expect(low.rest).toBeGreaterThan(0.18)
    expect(low.down ** 2 + low.out ** 2).toBeCloseTo(1)
  })
})

describe('scratches', () => {
  test('one set for each escape, up to three, gone with the next life', () => {
    cargoRun.begin(); expect(cargoHud.get().scratches).toBe(0)
    for (let i = 0; i < 5; i++) cargoRun.scratch()
    expect(cargoHud.get().scratches).toBe(MOST_SCRATCHES)
    cargoRun.begin(); expect(cargoHud.get().scratches).toBe(0)
  })
})

describe('the mannequin', () => {
  test('is drawn in at the waist and fuller at the hip, evenly on both sides', () => {
    expect(figure(0.12, 1.2, 0, 1.38)[0]).toBeLessThan(0.12)
    expect(figure(0.15, 0.97, 0, 1.38)[0]).toBeGreaterThan(0.15)
    for (const [x, y, z] of [[0.12, 1.2, 0.05], [0.4, 1.4, 0], [0.12, 0.3, 0.02]]) expect(figure(-x, y, z, 1.38)[0]).toBeCloseTo(-figure(x, y, z, 1.38)[0])
  })
  test('keeps her arms as long as they were', () => { expect(figure(0.8, 1.38, 0, 1.38)[0]).toBeCloseTo(0.8) })
})
