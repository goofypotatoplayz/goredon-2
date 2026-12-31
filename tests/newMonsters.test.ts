import { describe, expect, test } from 'bun:test'
import { Euler, Quaternion, Vector3 } from 'three'
import { BEASTS, beastOpen } from '../src/lib/beasts'
import { bearHead, EYES } from '../src/lib/bear'
import { SHELL_REACH, Victim, type Maul } from '../src/lib/btm'
import { HangingJaw, TENDONS } from '../src/lib/jaw'
import { buckshot, PUMP, RELOAD_MS, TrenchGun } from '../src/lib/shotgun'

const maul = (n: number, act: 'wire' | 'blast'): Maul => ({ n, match: 1, act, limb: 'torso', hand: 1, strain: 0 })

describe('the Gantry', () => {
  test('is where the Jackpot was, and is the size of a monster', () => { expect(beastOpen('gantry', 79)).toBe(false); expect(beastOpen('gantry', 80)).toBe(true); expect(BEASTS.gantry.size).toBeGreaterThan(1) })
  test('has the head of a teddy bear, with nothing in it that is not a number', () => { const parts = Object.values(bearHead()).flat(); expect(parts.length).toBeGreaterThan(2); expect(EYES.length).toBeGreaterThan(0); for (const { shape } of parts) expect((shape.getAttribute('position').array as Float32Array).every(Number.isFinite)).toBe(true) })
  test('cooks somebody in a second and a half of wire, and not before', () => {
    const v = new Victim(); let n = 0
    for (let t = 0; t < 1400; t += 100) expect(v.take(maul(n++, 'wire'), 1000 + t, 2)).toBe('live')
    expect(v.frying(2300)).toBeGreaterThan(0.8); expect(v.dead).toBe(false); expect(v.take(maul(n++, 'wire'), 2510, 2)).toBe('fried'); expect(v.dead && v.fried).toBe(true)
  })
  test('has to start again if they get away from it', () => {
    const v = new Victim(); let n = 0
    for (let t = 0; t <= 1200; t += 100) v.take(maul(n++, 'wire'), t, 2)
    expect(v.take(maul(n++, 'wire'), 2400, 2)).toBe('live'); expect(v.frying(2400)).toBe(0); expect(v.dead).toBe(false)
  })
  test('cannot do it from across the room', () => { const v = new Victim(); for (let n = 0; n < 40; n++) expect(v.take(maul(n, 'wire'), n * 100, 9)).toBe('nothing'); expect(v.dead).toBe(false) })
})

describe('Gunner', () => {
  test('does nothing until it has been racked, all the way back and all the way home', () => {
    const g = new TrenchGun(); expect(g.fire(0)).toBe('click')
    g.grip(0); expect(g.pull(PUMP.travel * 0.5)).toBe(null); expect(g.pull(0)).toBe(null); expect(g.fire(0)).toBe('click')
    expect(g.pull(PUMP.travel)).toBe('open'); expect(g.fire(0)).toBe('click'); expect(g.pull(0)).toBe('chambered'); g.letGo(); expect(g.fire(0)).toBe('bang')
  })
  test('it is three seconds before it goes off again, unless the lever in the sandbox is down', () => {
    const rack = (g: TrenchGun) => { g.move(1); g.move(0) }, g = new TrenchGun(); rack(g); expect(g.fire(100)).toBe('bang'); rack(g)
    expect(g.fire(100 + RELOAD_MS - 1)).toBe('click'); expect(g.cooling(1100)).toBe(RELOAD_MS - 1000); expect(g.fire(100 + RELOAD_MS)).toBe('bang'); expect(RELOAD_MS).toBe(3000)
    const free = new TrenchGun(); for (let t = 0; t < 5; t++) { rack(free); expect(free.fire(t, true)).toBe('bang') }
    expect(free.fire(9, true)).toBe('click')
  })
  test('one shell is one body, from one end of the map to the other', () => { const v = new Victim(); expect(v.take(maul(1, 'blast'), 0, SHELL_REACH + 8)).toBe('nothing'); expect(v.take(maul(1, 'blast'), 0, 170)).toBe('shot'); expect(v.dead && v.shot).toBe(true); expect(v.take(maul(2, 'blast'), 5, 6)).toBe('nothing') })
  test('the shot spreads, and still goes where it was pointed', () => {
    for (const aim of [new Vector3(0, 0, -1), new Vector3(0, 1, 0), new Vector3(1, -0.4, 0.3).normalize()]) { const all = buckshot(aim); expect(all.length).toBeGreaterThan(8); expect(all[0].distanceTo(aim)).toBeLessThan(1e-6); for (const p of all) { expect(p.length()).toBeCloseTo(1, 5); expect(p.angleTo(aim)).toBeLessThan(0.08) } }
  })
  test('the jaw hangs by its tendons however hard he shakes his head', () => {
    const jaw = new HangingJaw(), head = new Vector3(), turn = new Quaternion(); let swung = 0
    for (let i = 0; i < 600; i++) {
      const t = i / 60; head.set(Math.sin(t * 5) * 0.6, 1.6 + Math.sin(t * 9) * 0.2, Math.cos(t * 4) * 0.5); turn.setFromEuler(new Euler(Math.sin(t * 6) * 0.6, Math.sin(t * 3) * 2, 0)); jaw.update(1 / 60, head, turn, 1, i % 90 / 90)
      TENDONS.forEach((k, j) => expect(jaw.points[k.to].at.distanceTo(jaw.hooks[j])).toBeLessThan(k.long * 1.35)); expect(jaw.at.toArray().every(Number.isFinite) && Math.abs(jaw.turn.length() - 1) < 1e-3).toBe(true); swung = Math.max(swung, turn.angleTo(jaw.turn))
    }
    expect(swung).toBeGreaterThan(0.3)
    for (let i = 0; i < 300; i++) jaw.update(1 / 60, head, turn.identity(), 1)
    expect(jaw.at.y).toBeLessThan(head.y - 0.1)
  })
})
