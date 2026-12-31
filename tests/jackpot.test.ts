import { describe, expect, test } from 'bun:test'
import { Box3, Vector3, type BufferAttribute } from 'three'
import { BEAST_IDS, isBeast, readBeast, slings } from '../src/lib/beasts'
import { bulbAt, LEDS, lit, toyParts, TOY_TALL } from '../src/lib/jackpot'

describe('Jackpot', () => {
  test('is not a Monster any more, and whoever had him picked has the Gantry', () => { expect(BEAST_IDS.some(id => (id as string) === 'jackpot')).toBe(false); expect(readBeast('jackpot')).toBe('gantry'); expect(BEAST_IDS.filter(slings)).toEqual(['coil']) })
  test('its eyes are red, dim and not very well, and so is its sign', () => {
    expect(LEDS.length).toBe(14); expect(LEDS.some(l => l.dead)).toBe(true); let most = 0, least = 1, on = 0
    for (let t = 0; t < 60; t += 0.01) { const b = bulbAt(t, 0.4); most = Math.max(most, b); least = Math.min(least, b); on += lit(t) ? 1 : 0 }
    expect(most).toBeLessThan(0.8); expect(least).toBeLessThan(0.1); expect(least).toBeGreaterThan(0); expect(on / 6000).toBeGreaterThan(0.5); expect(on / 6000).toBeLessThan(0.98)
  })
  test('the one in the shop is still for sale, and still small', () => {
    const { parts, eyes } = toyParts(), box = new Box3(); for (const { shape } of parts) box.union(new Box3().setFromBufferAttribute(shape.getAttribute('position') as BufferAttribute)); const size = box.getSize(new Vector3())
    expect(size.y).toBeGreaterThan(TOY_TALL * 0.8); expect(size.y).toBeLessThan(TOY_TALL * 1.5); expect(size.x).toBeLessThan(0.3); expect(eyes.length).toBe(2)
  })
})
