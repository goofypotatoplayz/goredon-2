import { describe, expect, test } from 'bun:test'
import { guestOf, Host, isMoving, lastTwo, mayRing, maySwap, PACE, readCupNews, readSupper, type Phase, type Supper } from '../src/lib/lastCall'

const dice = (seed: number) => () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646 }
const people = (many: number) => Array.from({ length: many }, (_, i) => `p${i}`)
const reach = (host: Host, who: readonly string[], phase: Phase) => { for (let t = 0; t < 400 && host.supper.phase !== phase; t += 0.05) host.step(0.05, who); expect(host.supper.phase).toBe(phase); return host.supper }
const wait = (host: Host, who: readonly string[], seconds: number) => { for (let t = 0; t < seconds; t += 0.05) host.step(0.05, who) }
const secret = (host: Host) => (host as unknown as { isPoisoned: number }).isPoisoned
const at = (seed: number, many: number, phase: Phase) => { const h = new Host(dice(seed)), who = people(many); return { h, who, s: reach(h, who, phase) } }

describe('the bell', () => {
  test('leaves three seconds, whoever hits it, and they run out like any others', () => {
    const { h, who, s } = at(3, 5, 'drinking'), idle = who.find(p => !s.drinkers.includes(p))!
    expect(h.ring(idle)).toBe(true); expect(s.left).toBe(PACE.rush); expect(s.rung).toBe(idle)
    wait(h, who, PACE.rush + 0.1); expect(h.supper.phase).toBe('snapping'); expect(h.supper.doomed).toEqual(s.drinkers)
  })
  test('never gives anybody longer', () => { const { h, who, s } = at(4, 4, 'drinking'); wait(h, who, PACE.clock - 2); const left = s.left; expect(h.ring('p0')).toBe(false); expect(s.left).toBe(left); expect(s.rung).toBeUndefined() })
  test('works once a round, and again in the next', () => {
    const { h, who, s } = at(5, 6, 'drinking'); expect(h.ring('p0')).toBe(true); wait(h, who, 1); const left = s.left
    expect(h.ring('p1')).toBe(false); expect(s.left).toBe(left); reach(h, who, 'dealing'); expect(h.supper.rung).toBeUndefined()
    reach(h, who, 'drinking'); expect(h.ring(h.supper.guests.find(g => !g.fate)!.id)).toBe(true)
  })
  test('is only a bell the rest of the time, and to anybody who is dead or never sat down', () => {
    for (const phase of ['dealing', 'pointing'] as const) { const { h, s } = at(6, 4, phase), left = s.left; expect(h.ring('p0')).toBe(false); expect(s.left).toBe(left) }
    const { h, s } = at(6, 4, 'drinking'); expect(h.ring('nobody')).toBe(false)
    const [a, b] = s.drinkers; h.drink(a, secret(h)); expect(guestOf(s, a)?.fate).toBe('poison'); expect(mayRing(s, a)).toBe(false); expect(h.ring(a)).toBe(false); expect(h.ring(b)).toBe(true)
  })
})

describe('the token', () => {
  test('the poison goes wherever its cup goes, and only ever there', () => {
    let moved = 0
    for (let seed = 1; seed < 80; seed++) {
      const { h, who, s } = at(seed * 71, 4, 'pointing'), bad = secret(h); expect(h.swap('p1')).toBe(true); const { a, b } = s.swap!
      expect(a).not.toBe(b); expect(secret(h)).toBe(bad); wait(h, who, PACE.swap + 0.1); expect(s.swap).toBeUndefined()
      expect(secret(h)).toBe(bad === a ? b : bad === b ? a : bad); if (secret(h) !== bad) moved++
    }
    expect(moved).toBeGreaterThan(30)
  })
  test('one each, for the whole match, and everybody has one again next time', () => {
    const { h, who, s } = at(8, 5, 'pointing'); expect(h.swap('p0')).toBe(true); expect(h.swap('p1')).toBe(false); wait(h, who, PACE.swap + 0.1)
    expect(h.swap('p0')).toBe(false); expect(h.swap('p1')).toBe(true); expect(s.spent).toEqual(['p0', 'p1']); wait(h, who, PACE.swap + 0.1)
    reach(h, who, 'dealing'); expect(maySwap(reach(h, who, 'pointing'), 'p0')).toBe(false)
    reach(h, who, 'over'); reach(h, who, 'dealing'); expect(h.supper.spent).toBeUndefined(); expect(maySwap(reach(h, who, 'pointing'), 'p0')).toBe(true)
  })
  test('nobody loses any time to it, and nobody can drink out of one while it is in the air', () => {
    const { h, who, s } = at(9, 5, 'drinking'), left = s.left; expect(h.swap('p2')).toBe(true); const { a, b } = s.swap!, [one] = s.drinkers
    expect(isMoving(s, a)).toBe(true); for (const cup of [a, b]) { expect(h.take(one, cup, 0)).toBe(false); expect(h.drink(one, cup)).toBe(null) }
    expect(h.take(one, 3 - a - b, 0)).toBe(true); wait(h, who, PACE.swap - 0.1); expect(s.left).toBe(left)
    wait(h, who, 0.5); expect(s.left).toBeLessThan(left); expect(h.take(one, a, 0)).toBe(true)
  })
  test('he leaves alone whatever somebody has hold of, or has finished', () => {
    for (let seed = 1; seed < 40; seed++) {
      const { h, s } = at(seed * 13, 5, 'drinking'), [one, two] = s.drinkers, good = (secret(h) + 1) % 3
      h.take(one, 0, 1); expect(h.swap('p0')).toBe(true); expect(isMoving(s, 0)).toBe(false)
      const { h: h2, s: s2 } = at(seed * 13, 5, 'drinking'); h2.drink(one, (secret(h2) + 1) % 3); h2.take(two, secret(h2), 0); expect(good).toBeGreaterThanOrEqual(0); expect(h2.swap('p0')).toBe(false); expect(s2.spent).toBeUndefined()
    }
  })
  test('not while he is serving, not for the dead, and not for anybody who has just walked in', () => {
    expect(at(10, 4, 'dealing').h.swap('p0')).toBe(false); const { h, s } = at(10, 5, 'drinking'), [a] = s.drinkers; expect(h.swap('nobody')).toBe(false); h.drink(a, secret(h)); expect(h.swap(a)).toBe(false)
  })
  test('everybody walking out halfway through it does not leave him holding them', () => { const { h, s } = at(11, 4, 'drinking'); h.swap('p0'); h.step(0.05, ['p3']); expect(h.supper.swap).toBeUndefined(); expect(s.phase).not.toBe('drinking') })
})

describe('what is said about it', () => {
  test('all of it gets there, and none of it is which cup', () => {
    const { h, s } = at(12, 4, 'drinking'); h.ring('p0'); h.swap('p1'); const sent = JSON.parse(JSON.stringify(s)) as Supper, read = readSupper(sent)!
    expect(read.rung).toBe('p0'); expect(read.spent).toEqual(['p1']); expect(read.swap).toEqual(s.swap!); expect(read.left).toBe(PACE.rush); expect(JSON.stringify(sent).toLowerCase()).not.toContain('poison')
    // Two tables with the bad one in different places say exactly the same thing
    const other = new Host(dice(12)); reach(other, people(4), 'drinking'); (other as unknown as { isPoisoned: number }).isPoisoned = (secret(h) + 1) % 3; other.ring('p0'); other.swap('p1'); expect(JSON.stringify(other.supper)).toBe(JSON.stringify(s))
  })
  test('nonsense is left out, and a game that has never heard of a bell still gets in', () => {
    const { s } = at(13, 4, 'drinking'), old = JSON.parse(JSON.stringify(s)); expect(readSupper(old)).toEqual(old)
    for (const swap of [{ a: 0, b: 0, left: 1 }, { a: 0, b: 7, left: 1 }, { a: 0, b: 1, left: 999 }, { a: 0, b: 1, left: NaN }, 'yes', 4]) expect(readSupper({ ...old, swap })!.swap).toBeUndefined()
    expect(readSupper({ ...old, spent: Array(500).fill('a'), rung: 7 })).toEqual(old)
    expect(readCupNews({ what: 'bell', cup: 0, hand: 0 })?.what).toBe('bell'); expect(readCupNews({ what: 'swap', cup: 0, hand: 0 })?.what).toBe('swap'); expect(readCupNews({ what: 'bell', cup: 9, hand: 0 })).toBe(null)
  })
  test('whoever takes over halfway through a swap finishes it', () => {
    const { h, who } = at(14, 4, 'pointing'); h.swap('p1'); wait(h, who, 0.5); const next = new Host(dice(15)); next.adopt(readSupper(JSON.parse(JSON.stringify(h.supper)))!)
    const bad = secret(next), { a, b } = next.supper.swap!; wait(next, who, PACE.swap); expect(next.supper.swap).toBeUndefined(); expect(secret(next)).toBe(bad === a ? b : bad === b ? a : bad); expect(maySwap(next.supper, 'p1')).toBe(false)
  })
})

describe('the last two', () => {
  test('are only the last two while there are two of them, and something is at stake', () => {
    expect(lastTwo(at(16, 3, 'drinking').s)).toBe(false); expect(lastTwo(at(16, 1, 'drinking').s)).toBe(false)
    const { h, s } = at(17, 2, 'drinking'); expect(lastTwo(s)).toBe(true); h.drink(s.drinkers[0], secret(h)); expect(lastTwo(s)).toBe(false)
    const { h: h3, s: s3 } = at(18, 3, 'drinking'); h3.drink(s3.drinkers[0], secret(h3)); expect(lastTwo(s3)).toBe(true)
  })
})
