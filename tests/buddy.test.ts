import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { dice } from '../src/lib/cargoTextures'
import { BUDDY, BuddyLife, BUILD, laidFlat, LONELY, LOOKS, MOODS, readBuddy, tellBuddy, WALKS, type BuddyHand, type BuddyNews, type BuddyWorld } from '../src/lib/buddy'
import { applyShopAction, COSMETIC_PRICES, wornGear, type SavedProfile } from '../src/lib/cosmetics'

const DT = 1 / 72, hand = (x = 0, y = -99, z = 0): BuddyHand => ({ at: new Vector3(x, y, z), grip: false, going: new Vector3() })
/** A flat floor, and a wall across it if there is to be one */
const place = (wall = Infinity): BuddyWorld => ({ ground: { contact: p => p.y < 0.02 ? new Vector3(0, 1, 0) : p.x > wall ? new Vector3(-1, 0, 0) : null, floor: () => 0 }, eye: new Vector3(0, 1.5, 0), yaw: 0, seat: new Vector3(-0.24, 1.28, -0.05), hands: [hand(), hand()], frights: [], others: [], things: [] })
const run = (life: BuddyLife, world: BuddyWorld, seconds: number, each?: (t: number) => void) => { const heard: BuddyNews[] = []; for (let t = 0; t < seconds; t += DT) { each?.(t); const n = life.step(DT, world); if (n) heard.push(n); expect([life.at.x, life.at.y, life.at.z, life.turn.w].every(Number.isFinite)).toBe(true) } return heard }
/** Off the shoulder by an arm, in the first hand */
const lifted = () => { const life = new BuddyLife(dice(4)), w = place(); run(life, w, 0.5); life.shoulder(0, w.hands[0].at); w.hands[0].grip = true; return { life, w, heard: run(life, w, 0.1) } }
/** Down on the floor, up, and pottering about */
const loose = (wall?: number) => { const life = new BuddyLife(dice(9)), w = place(wall); life.putDown(w); run(life, w, 2.5); expect(life.mode).toBe('walk'); return { life, w } }

describe('Baby Apex', () => {
  test('costs one thousand, and goes on and off like anything else', () => {
    expect(COSMETIC_PRICES.babyap3x).toBe(1000)
    const save = { id: 'x', userId: 'x', coins: 1100, wardrobe: [] } as unknown as SavedProfile, bought = applyShopAction(save, 'buy-babyap3x', false); expect(bought.coins).toBe(100)
    const on = applyShopAction(bought, 'babyap3x', false); expect(wornGear(on)).toEqual(['babyap3x']); expect(wornGear(applyShopAction(on, 'babyap3x', false))).toEqual([]); expect(() => applyShopAction({ ...save, coins: 999 }, 'buy-babyap3x', false)).toThrow()
  })
  test('sits on the shoulder, wherever that goes, and looks at whoever it belongs to', () => { const life = new BuddyLife(dice(1)), w = place(); run(life, w, 1); w.seat.set(4, 1.3, 2); w.eye.set(4.2, 1.5, 2); let looked = 0; run(life, w, 10, () => { looked += life.look.distanceTo(w.eye) < 0.01 ? DT : 0 }); expect(life.at.distanceTo(w.seat)).toBeLessThan(0.001); expect(looked).toBeGreaterThan(5) })
  test('comes off it by an arm, and hangs from the hand, right way up', () => {
    const { life, w, heard } = lifted(); expect(heard).toContain('lifted'); expect(life.mode).toBe('held'); run(life, w, 4)
    const up = new Vector3(0, 1, 0).applyQuaternion(life.turn); expect(life.at.y).toBeLessThan(w.hands[0].at.y - 0.15); expect(life.at.distanceTo(w.hands[0].at)).toBeLessThan(0.36); expect(up.y).toBeGreaterThan(0.8); expect(life.reach.some(Boolean)).toBe(true)
  })
  test('swings when the hand is shaken, and stops when it is not', () => {
    const { life, w } = lifted(), from = w.hands[0].at.clone(); let far = 0
    run(life, w, 3, t => { w.hands[0].at.x = from.x + Math.sin(t * 8) * 0.2; far = Math.max(far, Math.abs(life.at.x - w.hands[0].at.x)) }); expect(far).toBeGreaterThan(0.12)
    w.hands[0].at.copy(from); run(life, w, 8); expect(life.going.length()).toBeLessThan(0.6)
  })
  test('thrown, he flies, lands, lies there, gets up, and comes back', () => {
    const { life, w } = lifted(); w.hands[0].going.set(0, 3, -7); w.hands[0].grip = false; let far = 0, high = 0
    const heard = run(life, w, 2, () => { far = Math.max(far, life.at.distanceTo(w.eye)); high = Math.max(high, life.at.y) }); expect(heard[0]).toBe('thrown'); expect(heard).toContain('landed'); expect(far).toBeGreaterThan(5); expect(high).toBeGreaterThan(1.4)
    expect(run(life, w, 3)).toContain('up'); run(life, w, 9); expect(life.mode).toBe('walk'); expect(Math.hypot(life.at.x, life.at.z)).toBeLessThan(WALKS.near + 1)
  })
  test('bounces off a wall instead of going through it', () => { const { life, w } = lifted(); w.ground = place(3).ground; w.hands[0].going.set(9, 2, 0); w.hands[0].grip = false; let most = -9; const heard = run(life, w, 4, () => { most = Math.max(most, life.at.x) }); expect(heard).toContain('bump'); expect(most).toBeLessThan(3.25) })
  test('let go of over the shoulder, he sits back down on it', () => { const { life, w } = lifted(); w.hands[0].at.copy(w.seat).setY(w.seat.y + 0.26); run(life, w, 1.5); w.hands[0].going.set(0, 0, 0); w.hands[0].grip = false; expect(run(life, w, 0.1)).toContain('seated'); run(life, w, 0.6); expect(life.mode).toBe('shoulder'); expect(life.at.distanceTo(w.seat)).toBeLessThan(0.01) })
  test('follows, stops short of being trodden on, and runs if he has to', () => {
    const { life, w } = loose(); w.eye.set(6, 1.5, 0); let fast = 0; const heard = run(life, w, 6, () => { fast = Math.max(fast, life.pace) }); expect(heard).toContain('step'); expect(fast).toBeGreaterThan(0.6); const d = Math.hypot(life.at.x - 6, life.at.z); expect(d).toBeLessThan(1.7); expect(d).toBeGreaterThan(0.25); expect(life.at.y).toBeLessThan(0.4)
  })
  test('turns up again if he is left behind, or if there is a wall in the way for good', () => { const { life, w } = loose(); w.eye.set(80, 1.5, 0); expect(run(life, w, 2)).toContain('lost'); expect(Math.abs(life.at.x - 80)).toBeLessThan(2) })
  test('a hand held out gets a hand put in it', () => {
    const { life, w } = loose(); w.hands[0].at.set(life.at.x + 0.6, 0.24, life.at.z); w.hands[0].called = true; const heard = run(life, w, 4); expect(heard).toContain('touch'); expect(life.mood === 'happy' || life.touching > 1).toBe(true)
    const arm = life.reach.findIndex(Boolean); expect(arm).toBeGreaterThanOrEqual(0); expect(life.reach[arm]!.distanceTo(w.hands[0].at)).toBeLessThan(0.02); expect(life.shoulder(arm as 0 | 1, new Vector3()).distanceTo(w.hands[0].at)).toBeLessThan(BUDDY.reach * BUDDY.stretch + 0.05)
  })
  test('a quick one is a high five, and a shut one is not a hand held out', () => {
    const { life, w } = loose(); w.hands[0].at.set(life.at.x + 0.12, 0.2, life.at.z + 0.1); w.hands[0].going.set(1.6, 0, 0); expect(run(life, w, 0.8)).toContain('five')
    const other = loose(); other.w.hands[0].at.set(other.life.at.x + 0.9, 0.24, other.life.at.z); other.w.hands[0].grip = true; expect(run(other.life, other.w, 3)).not.toContain('touch')
  })
  test('does not come running for every hand that goes past, and has had enough of one that stays there', () => {
    const past = loose(); let went = 0; run(past.life, past.w, 6, t => { past.w.hands[0].at.set(past.life.at.x + 0.5 * Math.sin(t * 3), 0.3, past.life.at.z + 0.4); past.w.hands[0].going.set(0.9, 0, 0); went += past.life.touching > 0 ? DT : 0 }); expect(went).toBe(0)
    const far = loose(); far.w.hands[0].at.set(far.life.at.x + 1.3, 0.24, far.life.at.z); expect(run(far.life, far.w, 4)).not.toContain('touch')
    const still = loose(); still.w.hands[0].at.set(still.life.at.x + 0.5, 0.24, still.life.at.z); let held = 0; expect(run(still.life, still.w, 10, () => { held += still.life.touching > 0 ? DT : 0 })).toContain('touch'); expect(held).toBeLessThan(4.5)
  })
  test('has a head that goes with the rest of him, and somewhere to put it', () => { const body = 0.052; expect(BUILD.face / body).toBeGreaterThan(1.05); expect(BUILD.face / body).toBeLessThan(1.4); expect(BUILD.head - BUILD.face).toBeLessThan(BUILD.neck); expect(BUILD.head + BUILD.face * 0.95).toBeCloseTo(BUILD.tall, 2) })
  test('a hand laid flat on the floor gets climbed onto, and he goes up with it', () => {
    for (const flat of ['up', 'down'] as const) {
      const { life, w } = loose(); w.hands[0].at.set(life.at.x + 0.6, 0.05, life.at.z + 0.2); w.hands[0].flat = flat; expect(run(life, w, 3)).toContain('aboard'); expect(life.mode).toBe('hand'); expect(life.at.distanceTo(w.hands[0].at)).toBeLessThan(0.06)
      run(life, w, 1, t => { w.hands[0].at.y = 0.05 + t }); expect(life.at.y).toBeGreaterThan(0.9); expect(readBuddy(JSON.parse(JSON.stringify(tellBuddy(life))))!.mode).toBe(5)
      // Tipped off
      w.hands[0].flat = undefined; run(life, w, 0.5); expect(life.mode).not.toBe('hand'); run(life, w, 4); expect(life.at.y).toBeLessThan(0.05)
    }
  })
  test('goes from the shoulder onto a palm, and back again', () => { const life = new BuddyLife(dice(2)), w = place(); run(life, w, 1); w.hands[1].at.copy(w.seat).add(new Vector3(0.05, 0.02, -0.2)); w.hands[1].flat = 'up'; expect(run(life, w, 2)).toContain('aboard'); w.hands[1].flat = undefined; expect(run(life, w, 0.6)).toContain('seated'); run(life, w, 1); expect(life.mode).toBe('shoulder') })
  test('a hand held level in the air on its way past, palm down, is not an invitation, and neither is a shut one', () => { expect(laidFlat(1)).toBe('down'); expect(laidFlat(-1)).toBe('up'); expect(laidFlat(0.3)).toBeUndefined(); for (const [y, grip] of [[0.6, false], [0.05, true]] as const) { const { life, w } = loose(); w.hands[0].at.set(life.at.x + 0.4, y, life.at.z); w.hands[0].flat = 'down'; w.hands[0].grip = grip; run(life, w, 3); expect(life.mode).toBe('walk') } })
  test('petting him on the head makes him happy, and he stays that way for a while', () => {
    for (const up of [false, true]) {
      const { life, w } = up ? { life: new BuddyLife(dice(3)), w: place() } : loose(); if (up) run(life, w, 1)
      const crown = new Vector3(), heard = run(life, w, 2, t => { life.crown(crown); w.hands[0].at.copy(crown).setY(crown.y + BUDDY.face + 0.03).add(new Vector3(Math.sin(t * 9) * 0.06, 0, 0)); w.hands[0].going.set(Math.cos(t * 9) * 0.54, 0, 0) }); expect(heard).toContain('petted'); expect(life.mood).toBe('happy')
      w.hands[0].at.y = -99; let happy = 0; run(life, w, 12, () => { happy += life.mood === 'happy' ? DT : 0 }); expect(happy).toBeGreaterThan(5)
    }
  })
  test('gets sad with nobody to talk to, and is curious about things', () => { const { life, w } = loose(), moods = new Set<string>(); run(life, w, LONELY - 5, () => { moods.add(life.mood) }); expect(moods.has('sad')).toBe(false); expect(moods.has('curious')).toBe(true); run(life, w, 60, () => { moods.add(life.mood) }); expect(moods.has('sad')).toBe(true) })
  test('two of them find each other, get excited, and play, without leaving their owners behind', () => {
    const one = loose(), two = loose(); two.life.at.set(2.6, 0, 1); two.w.eye.set(2.2, 1.5, 0.6); const heard: BuddyNews[] = [], moods = new Set<string>(); let near = Infinity, far = 0, ran = 0
    for (let t = 0; t < 40; t += DT) {
      for (const [me, them, first] of [[one, two, true], [two, one, false]] as const) { me.w.when = t; me.w.pals = [{ id: first ? 'b' : 'a', at: them.life.at.clone(), up: false, first }]; const n = me.life.step(DT, me.w); if (n) heard.push(n); moods.add(me.life.mood); expect(Number.isFinite(me.life.at.x)).toBe(true) }
      if (t > 4) near = Math.min(near, one.life.at.distanceTo(two.life.at)); far = Math.max(far, one.life.at.distanceTo(new Vector3(0, 0, 0))); ran = Math.max(ran, one.life.pace)
    }
    expect(heard).toContain('five'); expect(moods.has('excited') && moods.has('happy') && moods.has('curious')).toBe(true); expect(near).toBeLessThan(0.45); expect(near).toBeGreaterThan(0.08); expect(far).toBeLessThan(6.5); expect(ran).toBeGreaterThan(0.4)
    one.w.pals = []; run(one.life, one.w, 0.5); expect(one.life.mood).toBe('sad')
  })
  test('does the same from up on the shoulder', () => { const life = new BuddyLife(dice(2)), w = place(); run(life, w, 1); w.hands[1].at.copy(w.seat).add(new Vector3(0.02, 0.16, -0.12)); expect(run(life, w, 1)).toContain('touch') })
  test('gets behind you when there is a monster', () => { const { life, w } = loose(); w.frights = [new Vector3(0, 1.5, -6)]; const heard = run(life, w, 3); expect(heard).toContain('gasp'); expect(life.mood).toBe('scared'); expect(life.at.z).toBeGreaterThan(0.2) })
  test('has a poke at whatever is lying about', () => { const { life, w } = loose(), thing = new Vector3(life.at.x + 1, 0.05, life.at.z); w.eye.set(life.at.x, 1.5, life.at.z + 0.6); w.things = [{ id: 'can', at: thing }]; expect(run(life, w, 60)).toContain('poked') })
  test('has a face for everything', () => { for (const mood of MOODS) { const l = LOOKS[mood]; expect(l.mouth >= 0 && l.mouth < 8 && l.pupil > 0.3 && l.lid < 1).toBe(true) } expect(new Set(MOODS.map(m => LOOKS[m].mouth)).size).toBeGreaterThanOrEqual(7) })
  test('what the others are told survives being sent, and nonsense does not', () => {
    const { life, w } = lifted(); run(life, w, 1); const now = tellBuddy(life)!, heard = readBuddy(JSON.parse(JSON.stringify(now)))!; expect(new Vector3(...heard.at).distanceTo(life.at)).toBeLessThan(0.01); expect(heard.mode).toBe(1); expect(heard.reach?.some(Boolean)).toBe(true); expect(JSON.stringify(now).length).toBeLessThan(260)
    expect(tellBuddy(new BuddyLife())).toBeUndefined(); for (const bad of [null, 4, {}, { at: [1, 2] }, { at: [1, 2, NaN], turn: [0, 0, 0, 1], look: [0, 0, 0] }, { at: [1, 2, 3], turn: [0, 0, 0, 0], look: [0, 0, 0] }]) expect(readBuddy(bad)).toBeUndefined()
  })
})
