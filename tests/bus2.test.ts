import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { Vector3 } from 'three'
import { collidePlayer, handContact } from '../src/components/ShipCollision'
import { Climb, CLIMB, feelRound, wallInFront } from '../src/lib/climb'
import { BUS, deckOf, HATCH, LADDER, onPad, PAD, RACK, STAIRS, STALLS, TREADS } from '../src/lib/bus'
import { BEAST_IDS, beastOpen } from '../src/lib/beasts'
import { BusRoof, EIGHTIES, HORN_REST } from '../src/lib/busPlay'
import { Confetti, MOST_CONFETTI, PET, readTrick, Temper, tooClose, TOY_BUS, ToyDrive } from '../src/lib/busToys'
import { COSMETIC_PRICES, JERRYS_IDS, SOLD_IDS, type Owned, type Worn } from '../src/lib/cosmetics'
import { readPlay } from '../src/lib/playNews'
import { dressed, onRail, RAILS_OF, TRY_SECONDS, TryOn } from '../src/lib/tryOn'

const EYES = 0.85, DT = 1 / 60
/** Somebody on a keyboard, looking `heading`, with W held, and Space if `up`. The same sums the game does. */
function person(x: number, y: number, z: number) {
  const p = new Vector3(BUS.x + x, y, BUS.z + z), v = new Vector3(); let on = 0
  return {
    p, get x() { return p.x - BUS.x }, get z() { return p.z - BUS.z },
    step(heading: number, up = false, pace = 3) {
      const before = p.clone(); v.x = -Math.sin(heading) * pace; v.z = -Math.cos(heading) * pace; v.y -= 9.81 * DT
      if (up) {
        const wall = wallInFront(handContact, p, heading, EYES, 0.3)
        if (wall >= 0) { v.y = CLIMB.speed; on = 0.3; if (!wall) { v.x = -Math.sin(heading) * 1.6; v.z = -Math.cos(heading) * 1.6 } }
        else if (on > 0) { v.x = -Math.sin(heading) * 2.2; v.z = -Math.cos(heading) * 2.2 }
        on -= DT
      }
      p.addScaledVector(v, DT); const floor = collidePlayer(p, before, v, 1)
      if (p.y <= floor) { p.y = floor; v.y = Math.max(0, v.y) }
    },
  }
}
/** Which way to look to go round the pole, `round` of 1 to climb and -1 to come down, keeping `r` from the middle of it */
const spiral = (x: number, z: number, round: number, r: number) => {
  const a = Math.atan2(x - STAIRS.x, z - STAIRS.z) - round * 0.5
  return Math.atan2(-(STAIRS.x + Math.sin(a) * r - x), -(STAIRS.z + Math.cos(a) * r - z))
}

describe('the double-decker', () => {
  test('has room for its stairs, and no step on them is too much for anybody', () => {
    let before: number = BUS.floor
    for (const { top } of TREADS) { expect(top - before).toBeGreaterThan(0.05); expect(top - before).toBeLessThan(0.35); before = top }
    expect(before).toBe(BUS.deck)
  })
  for (const pace of [1.5, 3, 5]) test(`is walked up, and back down again, at ${pace} metres a second`, () => {
    const me = person(-0.4, BUS.floor, -1.3)
    let t = 0
    for (; t < 14 && !(me.p.y > BUS.deck - 0.01); t += DT) me.step(spiral(me.x, me.z, 1, 0.68), false, pace)
    expect(me.p.y).toBeCloseTo(BUS.deck)
    // Out onto the deck, facing the back
    for (t = 0; t < 1.6; t += DT) me.step(Math.PI, false, pace)
    expect(me.p.y).toBeCloseTo(BUS.deck); expect(me.z).toBeGreaterThan(STAIRS.z + STAIRS.r)
    const down = person(STAIRS.x, BUS.deck, STAIRS.z + 1.5)
    for (t = 0; t < 0.9 / pace; t += DT) down.step(0, false, pace)
    for (t = 0; t < 14 && down.p.y > BUS.floor + 0.3; t += DT) down.step(spiral(down.x, down.z, -1, 0.68), false, pace)
    for (t = 0; t < 1.5; t += DT) down.step(Math.PI * 0.75, false, pace)
    expect(down.p.y).toBeCloseTo(BUS.floor)
  })
  test('has a floor upstairs that holds, everywhere but the stairs', () => {
    for (let x = -1.6; x <= 1.6; x += 0.4) for (let z = -3.8; z <= 5.8; z += 0.4) {
      if (Math.hypot(x - STAIRS.x, z - STAIRS.z) < STAIRS.r) continue
      const me = person(x, BUS.deck + 0.2, z); for (let i = 0; i < 40; i++) me.step(0, false, 0)
      expect(me.p.y).toBeGreaterThanOrEqual(BUS.deck - 1e-6)
    }
  })
  test('has a ladder a keyboard can climb, with Space held the whole way, that ends on the roof', () => {
    for (const off of [0, 0.2, -0.2]) {
      const me = person(LADDER.x + off, BUS.deck, HATCH.z + 0.9)
      for (let t = 0; t < 4 && !(me.p.y > BUS.roof - 0.001 && me.z < LADDER.z - 0.4); t += DT) me.step(0, true)
      for (let i = 0; i < 30; i++) me.step(0, false, 0)
      expect(me.p.y).toBeCloseTo(BUS.roof); expect(me.z).toBeLessThan(LADDER.z)
    }
  })
  test('has a ladder two swinging arms can climb', () => {
    const me = new Vector3(BUS.x + LADDER.x, BUS.deck, BUS.z + LADDER.z + 0.4), climb = new Climb(), v = new Vector3(), out = new Vector3()
    let top = 0
    for (let t = 0; t < 14; t += DT) {
      // Hand over hand: one goes up and out to the rungs while the other hauls down
      const hands = [0, 1].map(i => {
        const beat = (t / 0.7 + i / 2) % 1, pulling = beat < 0.55, share = pulling ? beat / 0.55 : 1 - (beat - 0.55) / 0.45
        const at = new Vector3(me.x + (i ? 0.12 : -0.12), me.y + EYES + 0.25 - share * 0.6, me.z - 0.42), touching = feelRound(handContact, at, CLIMB.reach)
        return { at, shut: pulling, free: true, touching, over: at.y - (me.y > BUS.roof - 0.4 ? BUS.roof : BUS.deck) }
      })
      const before = me.clone(), { flung } = climb.step(hands, DT, 1, out)
      if (climb.hanging) { me.add(out); v.set(0, 0, 0) } else { if (flung) v.copy(flung); v.y -= 9.81 * DT; me.addScaledVector(v, DT) }
      const floor = collidePlayer(me, before, v, 1); if (me.y <= floor) { me.y = floor; v.y = 0 }
      top = Math.max(top, me.y)
      if (me.y > BUS.roof - 0.2) break
    }
    expect(top).toBeGreaterThan(BUS.roof - 0.35)
  })
  test('has rails on the roof that nobody walks through', () => {
    for (const [way, name] of [[0, 'z'], [Math.PI, 'z'], [Math.PI / 2, 'x'], [-Math.PI / 2, 'x']] as const) {
      const me = person(0.4, BUS.roof, 3.6); for (let t = 0; t < 5; t += DT) me.step(way)
      expect(me.p.y).toBeGreaterThanOrEqual(BUS.roof); expect(Math.abs(me[name])).toBeLessThan(name === 'x' ? BUS.halfWidth : BUS.back)
    }
  })
  test('lets nobody fall down the hatch without meaning to', () => {
    for (const [x, z, way] of [[0.6, HATCH.z, Math.PI / 2], [HATCH.x, 4, 0]] as const) { const me = person(x, BUS.roof, z); for (let t = 0; t < 2; t += DT) me.step(way); expect(me.p.y).toBeCloseTo(BUS.roof) }
  })
  test('keeps the middle of downstairs clear, two shelves up each wall', () => {
    for (const { x, y } of STALLS) { expect(Math.abs(x)).toBe(RACK.x); expect(RACK.shelves as readonly number[]).toContain(y) }
    expect((RACK.x - RACK.deep) * 2).toBeGreaterThan(2.6)
    const me = person(0, 0, 7.5); for (let t = 0; t < 2; t += DT) me.step(0); expect(me.p.y).toBeCloseTo(BUS.floor); expect(me.z).toBeLessThan(4)
  })
  test('knows which floor somebody is on', () => {
    expect([1.05, 3.45, 5.75].map(deckOf)).toEqual([0, 1, 2])
    expect(onPad(BUS.x + PAD.x, BUS.deck + EYES, BUS.z + PAD.z)).toBe(true)
    expect(onPad(BUS.x + PAD.x, BUS.floor + EYES, BUS.z + PAD.z)).toBe(false); expect(onPad(BUS.x + PAD.x + 1, BUS.deck + EYES, BUS.z + PAD.z)).toBe(false)
  })
})

const nobody: Worn = { hat: 'crown', clothes: 'jacket', plushie: false, gear: ['longboard'] }
describe('the mirror', () => {
  test('gives it back after fifteen seconds, or sooner if they get off', () => {
    const m = new TryOn(); m.start({ kind: 'worn', id: 'fallenangel' }, 1000)
    expect(TRY_SECONDS).toBe(15); expect(m.left(1000)).toBe(15); expect(m.step(15_999, true)).toBeNull(); expect(m.step(16_000, true)).toBe('time'); expect(m.get()).toMatchObject({ what: null, over: 'time' })
    m.start({ kind: 'beast', id: 'gantry' }, 0); expect(m.step(10, false)).toBe('left'); expect(m.get().what).toBeNull(); expect(m.step(20, true)).toBeNull(); expect(m.left(20)).toBe(0)
  })
  test('puts one thing on over the rest, and never touches what they really have on', () => {
    const was = structuredClone(nobody)
    expect(dressed(nobody, null)).toBe(nobody); expect(dressed(nobody, { kind: 'beast', id: 'gantry' })).toBe(nobody)
    expect(dressed(nobody, { kind: 'worn', id: 'buscap' })).toEqual({ ...nobody, hat: 'buscap' }); expect(dressed(nobody, { kind: 'worn', id: 'royalguard' })).toEqual({ ...nobody, clothes: 'royalguard' })
    expect(dressed(nobody, { kind: 'worn', id: 'shadowpet' }).gear).toEqual(['longboard', 'shadowpet']); expect(dressed(nobody, { kind: 'worn', id: 'guitar' }).gear).toEqual(['guitar'])
    expect(nobody).toEqual(was)
  })
  test('has everything they have not got on one rail or another, monsters and all', () => {
    const none = Object.fromEntries(SOLD_IDS.map(id => [id, false])) as Owned, all = RAILS_OF.flatMap(r => onRail(r, none, 1))
    for (const id of SOLD_IDS) expect(all.filter(t => t.id === id).length).toBe(1)
    expect(onRail('MONSTERS', none, 1).length).toBe(BEAST_IDS.filter(id => !beastOpen(id, 1)).length); expect(onRail('MONSTERS', none, 9999).length).toBe(BEAST_IDS.length)
  })
})

describe('five things off the bus', () => {
  test('cost what they are supposed to, and have had their pictures taken', () => {
    for (const [id, price] of [['fallenangel', 3200], ['royalguard', 2400], ['shadowpet', 2000], ['toybus', 1800], ['buscap', 1500]] as const) { expect(COSMETIC_PRICES[id]).toBe(price); expect(JERRYS_IDS).toContain(id); expect(STALLS.some(s => s.id === id)).toBe(true); expect(existsSync(`src/assets/shop/${id}.png`)).toBe(true) }
  })
  test('believes nothing odd about what is in a hand', () => {
    for (const bad of [null, 7, 'toybus', {}, { what: 'gun', hand: 'left' }, { what: 'puncher', hand: 'foot' }]) expect(readTrick(bad)).toBeUndefined()
    expect(readTrick({ what: 'toybus', hand: 'left', n: 259, at: [1, 2, 3], yaw: 1 })).toEqual({ what: 'toybus', hand: 'left', n: 3, at: [1, 2, 3], yaw: 1 })
    expect(readTrick({ what: 'toybus', hand: 'left', n: 'x', at: [1, NaN, 3], yaw: 1 })).toEqual({ what: 'toybus', hand: 'left', n: 0 }); expect(readTrick({ what: 'puncher', hand: 'right', n: 1, at: [1, 2, 3], yaw: 1 })?.at).toBeUndefined()
  })
  test('the toy bus drives while it is told to, bounces off things, and comes home', () => {
    const drive = new ToyDrive(), home = new Vector3(0, 0.7, 0), wall = (at: Vector3) => at.z < -3 ? new Vector3(0, 0, 1) : null, said: string[] = []
    const go = (held: boolean, seconds: number, aim = 0) => { for (let t = 0; t < seconds; t += DT) { const s = drive.step(DT, { home, aim, held, contact: wall, floor: () => 0 }); if (s) said.push(s) } }
    go(false, 1); expect(drive.out).toBe(false); go(true, 1); expect(drive.out).toBe(true); expect(drive.at.y).toBeCloseTo(0); expect(drive.at.z).toBeLessThan(-1)
    go(true, 3); expect(said).toContain('bump'); expect(drive.at.z).toBeGreaterThan(-3.3); go(false, 2); expect(drive.out).toBe(false); expect(said.at(-1)).toBe('home')
    go(true, 20, Math.PI); expect(drive.at.distanceTo(home)).toBeLessThan(TOY_BUS.far + 2)
  })
  test('the puncher never makes more of a mess than it has paper for', () => {
    const c = new Confetti(); for (let i = 0; i < 60; i++) c.fire(new Vector3(0, 1, 0), new Vector3(0, 0, -1))
    expect(c.all.length).toBe(MOST_CONFETTI); for (let t = 0; t < 1; t += DT) c.step(DT, () => 0); expect(c.all.every(b => b.at.y >= 0)).toBe(true); for (let t = 0; t < 3; t += DT) c.step(DT, () => 0); expect(c.all.length).toBe(0)
  })
  test('the demon hisses at whoever is close, and not all day', () => {
    const me = { id: 'me', x: 0, y: 1, z: 0 }, at = (id: string, x: number, y = 1) => ({ id, x, y, z: 0 })
    expect(tooClose(me, [me, at('far', 5), at('up', 0.5, 3.6)])).toBeNull(); expect(tooClose(me, [at('a', 1.8), at('b', -1.2)])?.id).toBe('b')
    const t = new Temper(); let times = 0; for (let s = 0; s < PET.again * 2 + 0.5; s += DT) if (t.step(DT, 'b')) times++
    expect(times).toBe(3); for (let s = 0; s < 3; s += DT) expect(t.step(DT, null)).toBe(false); expect(t.mood).toBeLessThan(0.05)
  })
})

describe('the roof', () => {
  test('has one horn between everybody, and it needs its breath back', () => { const r = new BusRoof(); expect([0, 200, HORN_REST * 1000 + 1].map(t => r.horn(t))).toEqual([true, false, true]); expect(r.blasts).toBe(2) })
  test('has a boombox that comes back on where it went off', () => {
    const r = new BusRoof(); expect(r.power()).toBe(EIGHTIES); const next = r.skip(); expect(next).not.toBe(EIGHTIES); expect(r.power()).toBe(0); expect(r.power()).toBe(next)
    for (const bad of [-1, 1.5, 99]) { r.tune(bad); expect(r.on).toBe(next) } r.reset(); expect([r.on, r.dial]).toEqual([0, EIGHTIES])
  })
  test('is heard by the others, and nobody can send it nonsense', () => {
    expect(readPlay({ kind: 'bus-horn', loud: 900 })).toEqual({ kind: 'bus-horn' }); expect(readPlay({ kind: 'boombox', on: 2 })).toEqual({ kind: 'boombox', on: 2 }); for (const on of [-1, 99, 1.5, '2', null]) expect(readPlay({ kind: 'boombox', on })).toBeNull()
  })
})
