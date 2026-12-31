import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { TOW_REACH, TowHook, towards, winched } from '@/lib/towHook'

const nobody = () => null, air = () => false, hand = new Vector3(0.4, 2.6, 0), head = new Vector3(0, 3.2, 0), ahead = new Vector3(0, 0, -1)
const fly = (h: TowHook, solid: (at: Vector3) => boolean, catches: (at: Vector3) => string | null, seconds = 3) => { for (let i = 0; i < seconds * 60; i++) { const news = h.step(1 / 60, hand, solid, catches); if (news) return news } return null }

describe('the hooks', () => {
  test('go a very long way, and stop in the first wall they come to', () => { const h = new TowHook(); expect(h.shoot(hand, ahead)).toBe(true); expect(fly(h, at => at.z < -60, nobody)).toBe('bit-wall'); expect(h.state).toBe('latched'); expect(h.at.z).toBeGreaterThan(-60.5); expect(TOW_REACH).toBeGreaterThan(60) })
  test('one that hits nothing comes home by itself', () => { const h = new TowHook(); h.shoot(hand, ahead); expect(fly(h, air, nobody)).toBe('missed'); expect(fly(h, air, nobody)).toBe('home'); expect(h.out).toBe(false) })
  test('one that is already out cannot be fired again', () => { const h = new TowHook(); h.shoot(hand, ahead); expect(h.shoot(hand, ahead)).toBe(false); expect(new TowHook().shoot(hand, new Vector3())).toBe(false) })
  test('nobody is stepped over, however fast it is going', () => { const h = new TowHook(); h.shoot(hand, ahead); expect(fly(h, air, at => at.distanceTo(new Vector3(0.4, 2.6, -31.3)) < 0.3 ? 'p' : null)).toBe('caught'); expect(h.prey).toBe('p') })
  test('a yank takes the head off, and holding still does not', () => {
    const h = new TowHook(); h.shoot(hand, ahead); fly(h, air, at => at.z < -10 ? 'p' : null); h.sink(hand, head)
    for (let i = 0; i < 20; i++) h.step(1 / 60, hand, air, nobody)
    expect(h.yanked(hand, head, 2, 0)).toBe(false); expect(h.yanked(hand.clone().setZ(-0.6), head, 2, 9)).toBe(false); expect(h.yanked(hand.clone().setZ(0.6), head, 2, 6)).toBe(true); expect(h.rip()).toBe('p'); expect(h.rip()).toBeNull()
  })
  test('falling is not pulling', () => { const h = new TowHook(); h.shoot(hand, ahead); fly(h, air, at => at.z < -10 ? 'p' : null); h.sink(hand, head); for (let i = 0; i < 20; i++) h.step(1 / 60, hand, air, nobody); const down = new Vector3(0, -8, 5); expect(h.yanked(hand.clone().add(down), head.clone().add(down), 2, 20)).toBe(false) })
  test('a wall pulls him to it, two pull him between, and a head does not pull him anywhere', () => {
    const [a, b] = [new TowHook(), new TowHook()], out = new Vector3(), body = new Vector3(0, 2, 0); a.shoot(hand, ahead); fly(a, at => at.z < -20, nobody)
    expect(winched([a, b], body, 2, out)).toBe(true); expect(out.z).toBeLessThan(-8); b.shoot(hand, new Vector3(1, 0, 0)); fly(b, at => at.x > 20, nobody); winched([a, b], body, 2, out); expect(out.x).toBeGreaterThan(3); expect(out.z).toBeLessThan(-3)
    const c = new TowHook(); c.shoot(hand, ahead); fly(c, air, at => at.z < -5 ? 'p' : null); expect(winched([a, c], body, 2, out)).toBe(false)
  })
  test('it leans towards a head that was obviously meant, and not one that was not', () => { const aim = new Vector3(0, 0, -1); expect(towards(new Vector3(), aim, [{ id: 'p', at: new Vector3(0.5, 0, -20) }, { id: 'q', at: new Vector3(9, 0, -12) }])).toBe('p'); expect(aim.x).toBeGreaterThan(0); expect(towards(new Vector3(), new Vector3(0, 0, -1), [{ id: 'q', at: new Vector3(0, 0, 12) }])).toBeNull() })
})
