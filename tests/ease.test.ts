import { describe, expect, test } from 'bun:test'
import { Ease } from '../src/lib/ease'

const play = (e: Ease, seconds: number, each: number, from = 1) => { let t = from; for (; t < from + seconds * 1000; t += each) e.step(t); return t }
describe('how well it is keeping up', () => {
  test('a headset with nothing wrong with it gets all of the blood', () => { const e = new Ease(); play(e, 20, 1000 / 72); expect(e.level).toBe(1) })
  test('one that is dropping frames gets less, but never none', () => { const e = new Ease(); play(e, 5, 28); expect(e.level).toBeLessThan(0.6); play(e, 60, 40, 1e5); expect(e.level).toBe(e.least) })
  test('and it comes back slowly once things have calmed down', () => { const e = new Ease(); const t = play(e, 5, 30), low = e.level; play(e, 1, 13.9, t); expect(e.level).toBeLessThan(low + 0.1); play(e, 20, 13.9, t + 1000); expect(e.level).toBe(1) })
  test('coming back to a tab is not a slow computer', () => { const e = new Ease(); const t = play(e, 1, 14); e.step(t + 60_000); expect(e.level).toBe(1) })
})
