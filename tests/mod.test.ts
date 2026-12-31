import { afterEach, describe, expect, test } from 'bun:test'
import { Euler, Group, Mesh, MeshStandardMaterial, BoxGeometry, Vector3 } from 'three'
import { applyShopAction, ownedBy, wornHat } from '../src/lib/cosmetics'
import { Faint } from '../src/lib/faint'
import { fades } from '../src/lib/gameSounds'
import { groundOf } from '../src/lib/ground'
import { CODE_LENGTH, codeFits, drift, FloorOnly, mod, POWERS, steerBy, typed, wayOut } from '../src/lib/mod'
import { MOD_STAND } from '../src/lib/modStand'
import { collidePlayer } from '../src/components/ShipCollision'
import { FEEL } from '../src/lib/tuning'

afterEach(() => mod.lock())

describe('the keypad', () => {
  test('takes fourteen digits, zeros at the front and all, and not one more', () => {
    let code = ''
    for (const key of '00123456789012345') code = typed(code, key)
    expect(code).toBe('00123456789012'); expect(code).toHaveLength(CODE_LENGTH)
    expect(typed(code, 'clear')).toBe('')
    expect(typed('12', 'x')).toBe('12')
  })
  test('says no to the wrong code, a short one, and nothing at all', async () => {
    for (const code of ['', '1234', '11111111111111', '00000000000000']) expect(await codeFits(code)).toBe(false)
  })
})

describe('a moderator', () => {
  test('has no powers until the code goes in', () => {
    mod.toggle('fly'); mod.showMenu(true); mod.preview(false)
    expect(mod.get()).toMatchObject({ unlocked: false, on: false, menu: false, fly: false })
  })
  test('looks at the game as anybody else, and goes back to work without the code', () => {
    mod.unlock(); POWERS.forEach(mod.toggle)
    expect(POWERS.every(p => mod.get()[p])).toBe(true)
    mod.preview(true)
    expect(mod.get()).toEqual({ unlocked: true, on: false, menu: false, fly: false, hover: false, noclip: false, unseen: false })
    mod.toggle('fly'); mod.showMenu(true)
    expect(mod.get().fly || mod.get().menu).toBe(false)
    mod.preview(false)
    expect(mod.get()).toMatchObject({ unlocked: true, on: true, menu: true, fly: false })
  })
  test('needs it again once it is locked', () => {
    mod.unlock(); mod.lock(); mod.preview(false)
    expect(mod.get().on).toBe(false)
  })
  test('stops flying at the title screen and is still a moderator', () => {
    mod.unlock(); mod.toggle('noclip'); mod.land()
    expect(mod.get()).toMatchObject({ on: true, noclip: false, menu: false })
  })
})

describe('the hat', () => {
  const save = { userId: 'x', equippedCosmetic: 'modhat' } as Parameters<typeof applyShopAction>[0]
  test('is only on moderators, and waits for them through normal view', () => {
    expect(wornHat(save, false, true)).toBe('modhat')
    expect(wornHat(save, false)).toBe('none')
    expect(ownedBy(save, false, true).modhat).toBe(true)
    expect(ownedBy(save, false).modhat).toBe(false)
  })
  test('goes on and comes off, and nobody else can put it on', () => {
    const bare = { ...save, equippedCosmetic: 'none' }
    expect(applyShopAction(bare, 'modhat', false, true).equippedCosmetic).toBe('modhat')
    expect(applyShopAction(save, 'modhat', false, true).equippedCosmetic).toBe('none')
    expect(() => applyShopAction(bare, 'modhat', false)).toThrow()
  })
})

describe('getting about', () => {
  test('flying gets up to speed the same at any frame rate, and hovering stops', () => {
    const going = new Vector3(0, 0, -FEEL.mod.flySpeed), at = (fps: number) => { const v = new Vector3(); for (let i = 0; i < fps / 2; i++) drift(v, going, 1 / fps); return v.z }
    expect(at(144)).toBeCloseTo(at(36), 6)
    const v = new Vector3(3, 2, 1); for (let i = 0; i < 400; i++) drift(v, null, 1 / 72)
    expect(v.length()).toBe(0)
  })
  test('W goes where the camera looks, unless it is only hovering', () => {
    const down = new Euler(-Math.PI / 4, 0, 0, 'YXZ'), out = new Vector3()
    expect(steerBy(out, new Set(['w']), down, true).y).toBeCloseTo(-Math.SQRT1_2)
    expect(steerBy(out, new Set(['w']), down, false).y).toBeCloseTo(0)
    expect(steerBy(out, new Set(['w', ' ']), down, false).length()).toBeCloseTo(1)
    expect(steerBy(out, new Set(), down, true).length()).toBe(0)
  })
  test('noclip hands feel the floor, no wall, and nothing in the air', () => {
    const hands = new FloorOnly()
    expect(hands.contact(new Vector3(0, 0.05, 0))?.y).toBe(1)
    expect(hands.contact(new Vector3(-8.9, 1, 0))).toBeNull()
    hands.floating = true
    expect(hands.contact(new Vector3(0, 0.05, 0))).toBeNull()
  })
  test('coming out of noclip inside something puts them beside it', () => {
    const ship = groundOf('ship'), crate = new Vector3(6.8, 0, -12), out = wayOut(crate, 0.8, ship)
    expect(out).toBeInstanceOf(Vector3)
    expect(wayOut(out as Vector3, 0.8, ship)).toBeNull()
    expect(wayOut(new Vector3(0, 0, 5), 0.8, ship)).toBeNull()
    expect(wayOut(new Vector3(500, 1, 0), 0.8, ship)).toBe('lost')
  })
})

test('the stand is solid to walk into', () => {
  const front = (off: number) => new Vector3(MOD_STAND.x + Math.sin(MOD_STAND.yaw) * off, MOD_STAND.y, MOD_STAND.z + Math.cos(MOD_STAND.yaw) * off)
  const at = front(0.1); collidePlayer(at, front(0.8), new Vector3(), 0.9)
  expect(at.distanceTo(front(0))).toBeGreaterThan(0.3)
})

test('faint hands follow their paint, and come back exactly as they were', () => {
  const paint = new MeshStandardMaterial({ color: '#ff0000' }), hand = new Mesh(new BoxGeometry(), paint), watch = new Group(), dial = new Mesh(new BoxGeometry(), paint), arm = new Group(), faint = new Faint()
  watch.name = 'wrist-watch'; watch.add(dial); arm.add(hand, watch)
  faint.fade(arm, 0.3, ['wrist-watch'])
  const copy = hand.material as MeshStandardMaterial
  expect(copy).not.toBe(paint); expect(copy.opacity).toBeCloseTo(0.3); expect(dial.material).toBe(paint); expect(paint.transparent).toBe(false)
  paint.color.set('#00ff00'); faint.fade(arm, 0.3, ['wrist-watch'])
  expect(hand.material).toBe(copy); expect(copy.color.g).toBe(1); expect(copy.opacity).toBeCloseTo(0.3)
  faint.clear()
  expect(hand.material).toBe(paint)
})

test('sounds fade out with distance and are gone at their reach', () => {
  expect(fades(0, 40)).toBe(1); expect(fades(40, 40)).toBe(0); expect(fades(90, 40)).toBe(0)
  expect(fades(10, 40)).toBeGreaterThan(fades(20, 40))
})
