import { describe, expect, test } from 'bun:test'
import { CRAWL, HAND, handAt, HEAD_AT, PART, PULL, shadeShape } from '../src/lib/shadeShape'
import { WAVE } from '../src/lib/shades'

const reach = CRAWL.upper + CRAWL.fore, SIDES = [-1, 1] as const
describe('how they get about', () => {
  test('a hand that is down stays down: it is the rest of it that moves', () => {
    for (const side of SIDES) { let was: { floor: number; down: boolean } | null = null, held = 0; for (let gone = 0; gone < PULL * 3; gone += 0.004) { const [x, y, z] = handAt(gone, side), now = { floor: z + gone, down: y === 0 && x === side * CRAWL.out }; if (was?.down && now.down && Math.abs(was.floor - now.floor) < 0.3) { expect(now.floor).toBeCloseTo(was.floor, 6); held++ } was = now } expect(held).toBeGreaterThan(400) }
  })
  test('one of them is always down, and never both of them up', () => { for (let gone = 0; gone < PULL * 2; gone += 0.003) expect(SIDES.some(side => handAt(gone, side)[1] === 0)).toBe(true) })
  test('one over the other: each does what the other did half a pull ago', () => { for (let gone = 0; gone < PULL; gone += 0.05) { const a = handAt(gone, -1), b = handAt(gone + PULL / 2, 1); expect(a[0]).toBeCloseTo(-b[0], 6); expect(a[1]).toBeCloseTo(b[1], 6); expect(a[2]).toBeCloseTo(b[2], 6) } })
  test('never further off than an arm is long, by more than a shoulder gives', () => { for (const side of SIDES) for (let gone = 0; gone < PULL; gone += 0.01) { const [x, y, z] = handAt(gone, side); expect(Math.hypot(x - side * CRAWL.shoulder.x, y - CRAWL.shoulder.y, z - CRAWL.shoulder.z)).toBeLessThan(reach + 0.02) } })
  test('and frantic: a good three or four pulls a second, flat out', () => { const beats = WAVE.pace / 1.15 / PULL; expect(beats).toBeGreaterThan(3); expect(beats).toBeLessThan(6) })
  test('the graphics card is told the same numbers', () => { for (const n of [PULL.toFixed(4), CRAWL.grip.toFixed(3), CRAWL.front.toFixed(3), CRAWL.back.toFixed(3), CRAWL.lift.toFixed(3)]) expect(HAND).toContain(n) })
})
describe('what is left of them', () => {
  const shape = shadeShape(), at = shape.getAttribute('position'), part = shape.getAttribute('aPart'), of = (want: number) => { const out: number[][] = []; for (let i = 0; i < at.count; i++) if (part.getX(i) === want) out.push([at.getX(i), at.getY(i), at.getZ(i)]); return out }
  test('two arms, two hands, a head, a chest, two eyes and a shirt, and that is all', () => { const known = new Set<number>([PART.body, PART.head, PART.cloth, ...[PART.upper, PART.fore, PART.hand, PART.eye].flatMap(p => [p, -p])]), seen = new Set<number>(); for (let i = 0; i < part.count; i++) seen.add(part.getX(i)); expect(seen).toEqual(known) })
  test('no legs: the body of it stops at the waist, and only cloth goes on from there', () => { const back = Math.min(...of(PART.body).map(p => p[2])); expect(back).toBeGreaterThan(-0.36); expect(Math.min(...of(PART.cloth).map(p => p[2]))).toBeLessThan(back - 0.15) })
  test('nothing in it is nonsense, and eight of them are not a lot to draw', () => { for (const name of ['position', 'normal', 'color', 'aPart']) for (const n of shape.getAttribute(name).array) if (!Number.isFinite(n)) throw new Error(name); expect(at.count / 3 * WAVE.many).toBeLessThan(60_000); expect(HEAD_AT.z).toBeGreaterThan(CRAWL.shoulder.z) })
})
