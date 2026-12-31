import { beforeEach, expect, test } from 'bun:test'
import { limbs } from '@/lib/limbs'
import { missing } from '@/lib/lostHue'

beforeEach(() => { limbs.whole(); limbs.here = true })
test('red for an arm, redder for two, and reddest for a head, and gone again once it is all back', () => {
  expect(missing('ship')).toBe(0); limbs.arms[0] = null; const one = missing('ship'); expect(one).toBeGreaterThan(0.3); limbs.arms[1] = null; const two = missing('cargo'); expect(two).toBeGreaterThan(one)
  limbs.head = { kind: 'head' } as never; expect(missing('sandbox')).toBeGreaterThan(two); limbs.whole(); expect(missing('ship')).toBe(0)
})
test('nothing below the middle has anything to do with it', () => { limbs.arms[2] = { kind: 'arm', colour: '#fff' }; expect(missing('ship')).toBe(0); limbs.arms[2] = null; limbs.arms[3] = null; expect(missing('ship')).toBe(0) })
test("somebody else's arm is as good as their own", () => { limbs.arms[1] = { kind: 'longarm', colour: '#fff' }; expect(missing('cargo')).toBe(0) })
