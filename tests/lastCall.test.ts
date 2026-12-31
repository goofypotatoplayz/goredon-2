import { describe, expect, test } from 'bun:test'
import { CHAIRS, CUPS, guestOf, Host, isGhost, laid, living, mayDrink, MOST_GUESTS, PACE, pointedAt, readCupNews, readSupper, seatRing, seatSpot, tableRadius, type Phase } from '../src/lib/lastCall'

/** The same numbers every time */
const dice = (seed: number) => () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646 }
const people = (many: number) => Array.from({ length: many }, (_, i) => `p${i}`)
function run(host: Host, who: readonly string[], until: (h: Host) => boolean, most = 400) { for (let t = 0; t < most; t += 0.05) { if (until(host)) return true; host.step(0.05, who) } return false }
const reach = (host: Host, who: readonly string[], phase: Phase) => { expect(run(host, who, h => h.supper.phase === phase)).toBe(true); return host.supper }
const secret = (host: Host) => (host as unknown as { isPoisoned: number }).isPoisoned

describe('sitting down', () => {
  test('two people sit opposite each other, near enough, and keep their chairs', () => {
    const h = new Host(dice(3)); h.step(0.05, ['a']); h.step(0.05, ['a', 'b'])
    const [a, b] = h.supper.guests, apart = Math.abs(a.seat - b.seat)
    expect(apart).toBeGreaterThanOrEqual(3); h.step(0.05, ['a', 'b']); expect(h.supper.guests.map(g => g.seat)).toEqual([a.seat, b.seat])
  })
  test('a full room all get a chair of their own, and nobody gets his place', () => {
    const h = new Host(dice(4)); h.step(0.05, people(MOST_GUESTS))
    expect(new Set(h.supper.guests.map(g => g.seat)).size).toBe(MOST_GUESTS); expect(h.supper.chairs).toBe(20)
    for (const g of h.supper.guests) { const { x, z } = seatSpot(g.seat, 20); expect(Math.hypot(x, z - seatRing(20))).toBeGreaterThan(0.5) }
  })
  test('the table gets smaller again without two people in one chair', () => {
    const h = new Host(dice(5)); h.step(0.05, people(12)); h.step(0.05, people(12).slice(5))
    expect(h.supper.chairs).toBe(10); expect(new Set(h.supper.guests.map(g => g.seat)).size).toBe(7); expect(Math.max(...h.supper.guests.map(g => g.seat))).toBeLessThan(10)
  })
  test('nobody is sat inside of the table, whatever size it is', () => { for (const c of CHAIRS) expect(seatRing(c) - tableRadius(c)).toBeGreaterThan(0.25) })
  test('whoever comes in late holds it up long enough to sit down', () => {
    const h = new Host(dice(6)); run(h, ['a'], x => x.supper.left < 1); h.step(0.05, ['a', 'b']); expect(h.supper.left).toBeGreaterThan(PACE.joined - 0.2)
  })
})

describe('a round', () => {
  test.each([[1, 1], [2, 2], [3, 3], [4, 3], [20, 3]])('with %i alive, %i are asked, out of three cups with one bad one', (many, asked) => {
    for (let seed = 1; seed < 30; seed++) {
      const h = new Host(dice(seed * 991)), s = reach(h, people(many), 'dealing')
      expect(new Set(s.drinkers).size).toBe(asked); expect(s.cups).toHaveLength(CUPS); expect(secret(h)).toBeGreaterThanOrEqual(0); expect(secret(h)).toBeLessThan(CUPS)
    }
  })
  test('any of the cups can be the one, about as often as each other', () => {
    const many = [0, 0, 0], roll = dice(77); for (let i = 0; i < 600; i++) { const h = new Host(roll); reach(h, people(2), 'dealing'); many[secret(h)]++ }
    for (const n of many) expect(n).toBeGreaterThan(150)
  })
  test('he points at each of them in turn, then everybody has ten seconds', () => {
    const h = new Host(dice(9)), s = reach(h, people(5), 'pointing'), seen: string[] = []
    run(h, people(5), x => { const at = pointedAt(x.supper); if (at && seen.at(-1) !== at) seen.push(at); return x.supper.phase === 'drinking' })
    expect(seen).toEqual(s.drinkers); expect(h.supper.left).toBe(PACE.clock)
  })
  test('nobody touches a cup until they are told to, and nobody else touches one at all', () => {
    const h = new Host(dice(11)), who = people(5), s = reach(h, who, 'pointing'), asked = s.drinkers[0], other = who.find(p => !s.drinkers.includes(p))!
    expect(h.take(asked, 0, 1)).toBe(false); reach(h, who, 'drinking')
    expect(h.take(other, 0, 1)).toBe(false); expect(h.drink(other, 0)).toBe(null); expect(h.take(asked, 0, 1)).toBe(true)
    expect(h.take(h.supper.drinkers[1], 0, 1)).toBe(false); expect(h.drink(h.supper.drinkers[1], 0)).toBe(null)
    // Changing their mind puts the first one down
    expect(h.take(asked, 1, 0)).toBe(true); expect(h.supper.cups[0].by).toBeUndefined()
  })
  test('a good cup is a good cup, a bad one is not, and each only goes down once', () => {
    const h = new Host(dice(13)), who = people(4); reach(h, who, 'drinking')
    const bad = secret(h), [a, b] = h.supper.drinkers, good = (bad + 1) % 3
    expect(h.drink(a, good)).toBe('safe'); expect(h.drink(a, bad)).toBe(null); expect(mayDrink(h.supper, a)).toBe(false); expect(h.drink(b, good)).toBe(null)
    expect(h.drink(b, bad)).toBe('poison'); expect(guestOf(h.supper, b)?.fate).toBe('poison'); expect(living(h.supper)).toHaveLength(3)
  })
  test('it does not go on until whoever was poisoned has finished', () => {
    const h = new Host(dice(15)), who = people(2); reach(h, who, 'drinking'); h.drink(h.supper.drinkers[0], secret(h)); h.step(0.05, who)
    expect(h.supper.phase).toBe('settling'); expect(h.supper.left).toBeGreaterThan(PACE.poison - 0.2)
  })
})

describe('not drinking it', () => {
  test('everybody who did not is seen to, one at a time, and the noise is where it should be', () => {
    const h = new Host(dice(17)), who = people(5), s = reach(h, who, 'snapping'), doomed = [...s.doomed]
    expect(doomed).toHaveLength(3); expect(living(s)).toHaveLength(5)
    run(h, who, x => PACE.snap - x.supper.left >= PACE.crack - 0.1); expect(living(h.supper)).toHaveLength(5)
    run(h, who, x => PACE.snap - x.supper.left >= PACE.crack + 0.1); expect(guestOf(h.supper, doomed[0])?.fate).toBe('neck'); expect(living(h.supper)).toHaveLength(4)
    reach(h, who, 'settling'); expect(doomed.every(id => guestOf(h.supper, id)?.fate === 'neck')).toBe(true)
  })
  test('there is always somebody left. He stops at one', () => {
    for (let seed = 1; seed < 20; seed++) for (const many of [2, 3]) { const h = new Host(dice(seed * 71)), s = reach(h, people(many), 'over'); expect(living(s)).toHaveLength(1); expect(s.winner).toBe(living(s)[0].id) }
  })
})

describe('from start to finish', () => {
  test('any number of people, drinking or not as they like, ends with exactly one of them', () => {
    for (let seed = 1; seed < 40; seed++) {
      const roll = dice(seed * 4099), who = people(2 + seed % 19), h = new Host(roll)
      const done = run(h, who, x => { const s = x.supper; if (s.phase === 'drinking' && roll() < 0.03) { const id = s.drinkers.find(d => mayDrink(s, d)), cup = s.cups.findIndex(c => !c.empty); if (id && cup >= 0) x.drink(id, cup) } return s.phase === 'over' }, 3000)
      expect(done).toBe(true); expect(living(h.supper)).toHaveLength(1); expect(h.supper.winner).toBe(living(h.supper)[0].id)
    }
  })
  test('and then everybody is back in their chairs, alive, for another', () => {
    const h = new Host(dice(21)), who = people(3); reach(h, who, 'over'); const { n } = h.supper; reach(h, who, 'waiting')
    expect(living(h.supper)).toHaveLength(3); expect(h.supper.winner).toBeUndefined(); reach(h, who, 'dealing'); expect(h.supper.n).toBe(n + 1)
  })
  test('on their own, it goes on until it does not, and nobody wins', () => {
    const h = new Host(dice(23)); reach(h, ['a'], 'over'); expect(h.supper.winner).toBeUndefined(); expect(h.supper.alone).toBe(true)
  })
  test('somebody turning up in the middle of that starts it over with both of them', () => {
    const h = new Host(dice(25)); reach(h, ['a'], 'drinking'); h.step(0.05, ['a', 'b']); expect(h.supper.phase).toBe('waiting'); expect(living(h.supper)).toHaveLength(2); expect(h.supper.alone).toBeUndefined()
  })
})

describe('people leaving', () => {
  test('is the end of them, and a cup they had is anybody\'s', () => {
    const h = new Host(dice(27)), who = people(4), s = reach(h, who, 'drinking'), gone = s.drinkers[0]; h.take(gone, 1, 0); h.step(0.05, who.filter(p => p !== gone))
    expect(guestOf(h.supper, gone)?.fate).toBe('left'); expect(h.supper.cups[1].by).toBeUndefined()
  })
  test('at any moment never leaves the rest of them stuck', () => {
    for (const phase of ['dealing', 'pointing', 'drinking', 'snapping', 'settling'] as const) for (const stay of [0, 1, 2]) {
      const h = new Host(dice(29)), who = people(4); reach(h, who, phase); const left = who.slice(0, stay), fit = living(h.supper).filter(g => left.includes(g.id))
      expect(run(h, left, x => x.supper.phase === 'over', 300)).toBe(true); if (fit.length) expect(fit.map(g => g.id)).toContain(h.supper.winner!)
    }
  })
  test('with the secret: whoever takes over picks out of the cups that are still full', () => {
    const h = new Host(dice(31)), who = people(4); reach(h, who, 'drinking'); const good = (secret(h) + 1) % 3; h.drink(h.supper.drinkers[0], good)
    for (let seed = 1; seed < 20; seed++) { const next = new Host(dice(seed * 313)); next.adopt(h.supper); expect(secret(next)).toBeGreaterThanOrEqual(0); expect(secret(next)).not.toBe(good) }
    h.drink(h.supper.drinkers[1], secret(h)); const after = new Host(dice(5)); after.adopt(h.supper); expect(secret(after)).toBe(-1)
  })
})

describe('ghosts', () => {
  test('are whoever is out, and whoever came in late, until it is over', () => {
    const h = new Host(dice(33)), who = people(4); reach(h, who, 'drinking'); const dead = h.supper.drinkers[0]; h.drink(dead, secret(h))
    expect(isGhost(h.supper, dead)).toBe(true); expect(isGhost(h.supper, 'late')).toBe(true); expect(isGhost(h.supper, h.supper.drinkers[1])).toBe(false)
    reach(h, who, 'over'); expect(isGhost(h.supper, dead)).toBe(false); expect(isGhost(laid(), 'late')).toBe(false)
  })
})

describe('what is sent', () => {
  test('says everything except which cup it is, and reads back the same', () => {
    const h = new Host(dice(35)), who = people(5); reach(h, who, 'drinking'); h.take(h.supper.drinkers[0], 2, 0); h.drink(h.supper.drinkers[1], secret(h) === 2 ? 0 : secret(h))
    const sent = JSON.parse(JSON.stringify(h.supper)); expect(JSON.stringify(sent)).not.toMatch(/oison(ed|er)/); expect(readSupper(sent)).toEqual(sent)
  })
  test('rubbish goes no further', () => {
    const good = JSON.parse(JSON.stringify(new Host().supper))
    for (const bad of [null, 4, {}, { ...good, phase: 'lunch' }, { ...good, left: Infinity }, { ...good, left: 'x' }, { ...good, chairs: 7 }, { ...good, guests: [{ id: 'a', seat: 99 }] }, { ...good, guests: [{ id: 'a', seat: 1 }, { id: 'b', seat: 1 }] }, { ...good, drinkers: ['a', 'b', 'c', 'd'] }, { ...good, cups: [1, 2, 3, 4] }, { ...good, guests: Array(21).fill({ id: 'a', seat: 0 }) }]) expect(readSupper(bad)).toBe(null)
    expect(readCupNews({ what: 'take', cup: 3, hand: 0 })).toBe(null); expect(readCupNews({ what: 'eat', cup: 1, hand: 0 })).toBe(null); expect(readCupNews({ what: 'drink', cup: 2, hand: 1 })).toEqual({ kind: 'cup', what: 'drink', cup: 2, hand: 1 })
  })
})
