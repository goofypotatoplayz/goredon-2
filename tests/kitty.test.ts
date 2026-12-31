import { describe, expect, test } from 'bun:test'
import { feedKittyCookie, KITTY, kittyScale, MEALS_TO_FULL_SIZE, PLAYER_HEIGHT } from '../src/lib/kitty'
import { DISPENSER_KNIVES, INVENTORY_ITEMS, isInventoryItem, isKnife, itemLabel, type BeltItem } from '../src/lib/knives'

const belt = (...items: BeltItem[]): BeltItem[] => [...items, ...Array(6 - items.length).fill(null)]

describe('Kitty', () => {
  test('swaps a cookie for the slasher in the same slot, even with a full belt', () => {
    const full: BeltItem[] = ['knife-long', 'knife', 'cookie', 'knife-double', 'knife-big', 'cookie']
    expect(feedKittyCookie(full, -1, false, 0)).toEqual({ result: 'fed', gift: true, slot: 2, items: ['knife-long', 'knife', 'knife-kitty', 'knife-double', 'knife-big', 'cookie'] })
    expect(full[2]).toBe('cookie')
  })
  test('takes the cookie in your hand first', () => {
    expect(feedKittyCookie(belt('cookie', 'cookie'), 1, false, 0)).toMatchObject({ slot: 1 })
  })
  test('wants a cookie', () => { expect(feedKittyCookie(belt('knife'), 0, false, 0).result).toBe('no-cookie') })
  test('keeps eating without handing out a second slasher, but replaces a lost one', () => {
    expect(feedKittyCookie(belt('knife-kitty', 'cookie'), -1, false, 3)).toMatchObject({ result: 'fed', gift: false, items: belt('knife-kitty') })
    expect(feedKittyCookie(belt('cookie'), -1, true, 3)).toMatchObject({ result: 'fed', gift: false })
    expect(feedKittyCookie(belt('cookie'), -1, false, 3)).toMatchObject({ gift: true })
  })
  test('grows a little per cookie and stops at three players tall', () => {
    expect(kittyScale(0)).toBe(KITTY.scale)
    for (let meals = 1; meals <= MEALS_TO_FULL_SIZE; meals++) expect(kittyScale(meals)).toBeGreaterThan(kittyScale(meals - 1))
    expect(kittyScale(MEALS_TO_FULL_SIZE)).toBeCloseTo(PLAYER_HEIGHT * 3)
    expect(kittyScale(99)).toBeCloseTo(PLAYER_HEIGHT * 3)
  })
  test('a full-grown Kitty only takes a cookie to replace a slasher', () => {
    expect(feedKittyCookie(belt('knife-kitty', 'cookie'), -1, false, MEALS_TO_FULL_SIZE).result).toBe('full')
    expect(feedKittyCookie(belt('cookie'), -1, false, MEALS_TO_FULL_SIZE)).toMatchObject({ gift: true })
  })
  test('the slasher is a knife the dispenser never sells', () => {
    expect(isKnife('knife-kitty')).toBe(true)
    expect(DISPENSER_KNIVES as readonly string[]).not.toContain('knife-kitty')
    expect(isKnife('cookie')).toBe(false)
    expect(isInventoryItem('cookie')).toBe(true)
    INVENTORY_ITEMS.forEach(item => expect(itemLabel(item)).toBeTruthy())
  })
})
