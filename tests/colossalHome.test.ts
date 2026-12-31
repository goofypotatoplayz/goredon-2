import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { colossal, readMini, type MiniPlay } from '../src/lib/colossal'
import { bedroom, game, vac } from '../src/lib/colossalAll'
import { impact, LIMPS, pushes, wadingIn } from '../src/lib/colossalBody'
import { LITTER, type Someone } from '../src/lib/colossalGame'
import { afloat, FLOATS, gut, GUT, lifted, TEETH, tide } from '../src/lib/colossalGut'
import { glazed, home, readHome, throughWindow, WINDOW } from '../src/lib/colossalHome'
import { insides } from '../src/lib/colossalInside'
import { jaws } from '../src/lib/colossalJaw'
import { LAND, landing, Limp } from '../src/lib/colossalLimp'
import { aboard, isParked, PLUNGE } from '../src/lib/colossalPlane'
import { HOMES, onTipped } from '../src/lib/colossalRides'
import { atFlap, BIN, BIN_SOLIDS, blownOut, draughtAt, FAN, FLAP, roomba, sucked, vacBlocked, vacOut, vacuum, VAC } from '../src/lib/colossalRoomba'
import { ROOM, ROOM_SOLIDS } from '../src/lib/colossalRoom'

const DT = 1 / 60, someone = (id: string, more: Partial<Someone> = {}): Someone => ({ id, map: 'colossal', color: '#ff0000', head: { position: [0, 0.85, 1], rotation: [0, 0, 0, 1] }, leftHand: { position: [0, 0, 0] }, rightHand: { position: [0, 0, 0] }, ...more })

describe('a bedroom', () => {
  beforeEach(() => home.reset())
  test('a window slides open, and lets in as much as it is open', () => { expect(home.draught()).toBe(0); home.slide(1); for (let i = 0; i < 20; i++) home.step(DT); expect(home.draught()).toBeGreaterThan(0.2); expect(home.draught()).toBeLessThan(1); for (let i = 0; i < 60; i++) home.step(DT); expect(home.draught()).toBe(1); expect(home.panes[0].slid).toBe(0) })
  test('the cord goes round: stripes, dark, and out of the way', () => { const settle = () => { for (let i = 0; i < 90; i++) home.step(DT) }; const stripes = home.light(0); home.cord(0); settle(); expect(home.light(0)).toBeLessThan(stripes); home.cord(0); settle(); expect(home.light(0)).toBe(1); home.cord(0); settle(); expect(home.light(0)).toBeCloseTo(stripes, 5) })
  test('glass stops what is slow, and does not stop what is not', () => {
    const at = new Vector3(WINDOW.x[1], 1.2, -ROOM.z + 0.14); expect(throughWindow(at, new Vector3(0, 0, -1), 0.05)).toBeNull(); expect(throughWindow(at, new Vector3(0, 0, -5), 0.05)).toEqual({ pane: 1, smash: true }); expect(throughWindow(at, new Vector3(0, 0, 5), 0.05)).toBeNull()
    home.panes[1].slid = 1; expect(glazed(1, 1.2)).toBe(false); expect(glazed(1, 2.6)).toBe(true); expect(throughWindow(at, new Vector3(0, 0, -1), 0.05)).toEqual({ pane: 1, smash: false }); expect(throughWindow(at.setY(0.2), new Vector3(0, 0, -5), 0.05)).toBeNull()
  })
  test('what it is like gets to everybody else, and rubbish does not', () => {
    home.slide(0); home.cord(2); home.next(); const news = home.news(), sent = JSON.parse(JSON.stringify(news)); expect(readMini(sent)).toEqual(news); home.reset(); home.panes[1].broken = false; expect(home.learn({ ...news, panes: [[1, 1, 0], [0, 1, 1], [0, 2, 0]] })).toEqual([1]); expect(home.panes[0].open).toBe(1)
    for (const bad of [{}, { panes: [], tape: 0, tv: 0 }, { ...sent, tape: 99 }, { ...sent, tv: -1 }, { ...sent, panes: [[2, 0, 0], [0, 0, 0], [0, 0, 0]] }, { ...sent, panes: 'open' }]) expect(readHome(bad as never)).toBeNull()
  })
})

describe('a hoover', () => {
  beforeEach(() => roomba.reset())
  test('goes about on its own for ten minutes and never through anything', () => {
    let n = 7; const luck = () => (n = n * 16807 % 2147483647) / 2147483647, been = new Set<string>(); let bad = 0
    for (let i = 0; i < 600 * 30; i++) { vacuum(1 / 30, ROOM_SOLIDS, [], luck); if (vacBlocked(roomba.at.x, roomba.at.z, ROOM_SOLIDS)) bad++; been.add(`${Math.round(roomba.at.x)},${Math.round(roomba.at.z)}`) } expect(bad).toBe(0); expect(been.size).toBeGreaterThan(12)
  })
  test('goes out of its way for a brick, and has it', () => { const brick = new Vector3(roomba.at.x - 0.9, 0.02, roomba.at.z + 0.3); let got = false; for (let i = 0; i < 60 * 12 && !got; i++) { vacuum(DT, ROOM_SOLIDS, [brick], () => 0.5); got = sucked(brick) } expect(got).toBe(true) })
  test('a slap shuts it up for a while', () => { roomba.mode = 'sulk'; roomba.left = 1; const was = roomba.at.clone(); for (let i = 0; i < 30; i++) vacuum(DT, ROOM_SOLIDS, []); expect(roomba.at).toEqual(was); expect(sucked(roomba.mouth(new Vector3()))).toBe(false); for (let i = 0; i < 60; i++) vacuum(DT, ROOM_SOLIDS, []); expect(roomba.mode as string).toBe('roam') })
  test('inside, the fan pulls harder the nearer it is, and the stairs get to the flap', () => {
    const near = draughtAt(new Vector3(0, 0, FAN.z + 0.5), new Vector3()).z, far = draughtAt(new Vector3(0, 0, FAN.z + 3), new Vector3()).z; expect(near).toBeLessThan(far); expect(far).toBeLessThan(0); expect(draughtAt(new Vector3(0, 0, BIN.z + 3), new Vector3()).length()).toBe(0); expect(blownOut(new Vector3(0, 0, FAN.z + 0.3))).toBe(true); expect(blownOut(new Vector3(4, 0, FAN.z + 0.3))).toBe(false)
    const stair = BIN_SOLIDS.slice(0, 9); let was = 0; for (const s of stair) { expect(s.top - was).toBeLessThan(0.75); expect(s.top).toBeGreaterThan(was); was = s.top } expect(atFlap(new Vector3(FLAP.x, FLAP.stands, FLAP.z))).toBe(true); expect(atFlap(new Vector3(FLAP.x, 0, FLAP.z))).toBe(false)
    const flap = vacOut('flap'), chute = vacOut('chute'); expect(flap.at.y).toBeGreaterThan(VAC.high); expect(chute.going.dot(roomba.ahead(new Vector3()))).toBeLessThan(0); expect(chute.going.length()).toBeGreaterThan(flap.going.length())
  })
})

describe('coming down', () => {
  test('how badly goes by how fast', () => { expect(landing(LAND.hurts - 0.1)).toBe('fine'); expect(landing(LAND.hurts)).toBe('hurt'); expect(landing(LAND.breaks)).toBe('broken'); expect(landing(LAND.tears)).toBe('torn') })
  test('a head goes round until it lands, and then it is the right way up again', () => { const limp = new Limp(new Vector3(20, 4, 0), () => 0.7); for (let i = 0; i < 40; i++) expect(limp.step(DT)).toBe(true); expect(Math.abs(limp.head.w)).toBeLessThan(0.99); limp.land(); let going = true, n = 0; while (going && n++ < 300) going = limp.step(DT); expect(n * DT).toBeCloseTo(LAND.dazed, 1); expect(Math.abs(limp.head.w)).toBeGreaterThan(0.999) })
  test('about the armpits is where they float', () => { expect(lifted(0)).toBe(0); expect(lifted(FLOATS.at)).toBeCloseTo(9.81, 5); expect(lifted(FLOATS.at * 1.4)).toBeGreaterThan(9.81) })
})

describe('everything else that can happen to somebody small', () => {
  let players: Map<string, Someone>, sent: MiniPlay[], landed: string[], ruined: string[], stop = () => {}, now = 10_000
  const shows = () => ({ click() {}, clack() {}, land() {}, burst() {}, piece() {}, boom() {}, motor() {}, creak() {}, gulp() {}, sore() {}, out() {}, dissolve() {}, felled() {}, say() {}, landed: (how: string) => { landed.push(how) }, plane: (_: Vector3, how: string) => { ruined.push(how) } }), HEAD = new Vector3(0, 0.14, 0.4), FEET = new Vector3(0, 0.05, 0.4)
  const step = (seconds: number, feet = FEET) => { for (let t = 0; t < seconds; t += DT) { now += DT * 1000; game.step(DT, now, { head: HEAD, feet: feet === FEET ? FEET : feet.clone().divideScalar(colossal.K) }, null) } }, small = () => { colossal.resize(true, now); now += 5000 }
  beforeEach(() => { players = new Map([['me', someone('me')], ['big', someone('big')]]); sent = []; landed = []; ruined = []; now = 10_000; stop = game.start('me', players, play => { sent.push(play) }, shows() as never) })
  afterEach(() => stop())
  const doing = (held: boolean) => ({ vr: false, eye: TEETH.at.clone(), feet: TEETH.at.clone(), shut: [false, false] as const, caught: [false, false] as const, press: false, held, go: 0, say: () => {} })
  const eaten = () => { small(); game.hear('big', { kind: 'mini-grab', who: 'me', hand: 1, on: true }, now, HEAD); game.hear('big', { kind: 'mini-eat', who: 'me', since: 0 }, now, HEAD) }

  test('a brick nobody wants is gone in half a minute, and one that is on something is not', () => {
    colossal.bricks.add({ id: 'loose', kind: 'one-one', at: new Vector3(1, 0.08, 1), by: 'me' } as never); colossal.bricks.add({ id: 'on', kind: 'two-two', set: [10, 10, 0, 0] })
    step(LITTER.lasts - 1); expect(colossal.bricks.all.has('loose')).toBe(true); step(2.5); expect(colossal.bricks.all.has('loose')).toBe(false); expect(colossal.bricks.all.has('on')).toBe(true)
  })
  test('a new room has nothing on the board', () => { colossal.bricks.add({ id: 'x', kind: 'one-one', set: [4, 4, 0, 0] }); stop(); stop = game.start('me', players, () => {}, shows() as never); expect(colossal.bricks.all.size).toBe(0) })
  test('teeth come apart if they are pulled for long enough, and that is the way out', () => {
    eaten(); expect(colossal.gut?.way?.wait).toBeCloseTo(TEETH.waits, 5); let out = 0; for (let i = 0; i < 60 * 6 && colossal.gut; i++) { insides(doing(true)); step(DT); out = Math.max(out, jaws.open('big')) } expect(out).toBeGreaterThan(0.9); expect(colossal.gut).toBeNull(); expect(sent.some(p => p.kind === 'mini-jaw' && p.pull > 0.5)).toBe(true)
  })
  test('and if nobody pulls, they do not', () => { eaten(); for (let i = 0; i < 60 * 8 && colossal.gut; i++) { insides(doing(false)); step(DT) } expect(colossal.gut?.who).toBe('big'); expect(jaws.open('big')).toBe(0) })
  test('somebody else pulling counts, but only from in there', () => { players.set('wee', someone('wee', { tiny: true })); game.hear('wee', { kind: 'mini-jaw', in: 'big', pull: 1 }, now, HEAD); expect(jaws.strain('big')).toBe(0); players.set('wee', someone('wee', { tiny: true, gut: 'big' })); game.hear('wee', { kind: 'mini-jaw', in: 'big', pull: 1 }, now, HEAD); expect(jaws.strain('big')).toBe(1) })
  test('it holds people up, once they are in it', () => {
    eaten(); colossal.gut!.way = null; gut.clock = 0; const feet = new Vector3(GUT.x, GUT.y + tide(0) - 1.6, GUT.z); expect(wadingIn(feet)).toBeCloseTo(1.6, 3); const going = new Vector3(0, -3, 0); for (let i = 0; i < 60; i++) { going.y -= 9.81 * DT; pushes(going, feet, DT, null, []) } expect(going.y).toBeGreaterThan(0)
    const at = afloat(3, 5, new Vector3()); expect(Math.abs(at.y - (GUT.y + tide(5)))).toBeLessThan(0.1)
  })
  test('landing hard is a limp, landing harder is an arm, and stepping off something is neither', () => {
    small(); impact(new Vector3(0, -8, 0), new Vector3(), true, now); expect(landed).toEqual([]); impact(new Vector3(0, -18, 0), new Vector3(), true, now); expect(landed).toEqual(['hurt']); const walk = new Vector3(4.6, 0, 0); pushes(walk, FEET, DT, null, []); expect(walk.x).toBeCloseTo(LIMPS, 5)
    impact(new Vector3(0, -40, 0), new Vector3(), true, now); expect(landed).toEqual(['hurt', 'torn']); expect(colossal.torn).not.toBe(0); expect(colossal.limp).not.toBeNull()
  })
  test('the airliner has an inside, and enough lead in it brings it down', () => {
    const i = HOMES.findIndex(h => h.kind === 'plane'), r = colossal.rides[i], aisle = onTipped(r, [0, 0.12, 0.1], new Vector3()); expect(aboard(r, aisle)).toBe(true); expect(aboard(r, onTipped(r, [0.6, 0.12, 0], new Vector3()))).toBe(false); expect(isParked(r)).toBe(true)
    players.delete('big'); r.at.set(0, 1.8, 0); r.speed = 0.8; game.riddle(i, PLUNGE.takes - 1, r.at.clone(), now, true, HEAD); expect(r.ruin).toBeNull(); game.riddle(i, 1, r.at.clone(), now, true, HEAD); expect(r.ruin).not.toBeNull(); expect(ruined).toContain('ruin'); expect(sent.some(p => p.kind === 'ride-ruin')).toBe(true); const yaw = r.yaw; step(1); expect(Math.abs(r.yaw - yaw)).toBeGreaterThan(0.5); step(6); expect(r.ruin).toBeNull(); expect(r.gone).toBeGreaterThan(0); expect(sent.some(p => p.kind === 'mini-boom' && p.which === i)).toBe(true)
  })
  test('up the stairs, hold on to the flap, and out of the top', () => {
    small(); vac.enter(); expect(vac.inside).toBe(true); const feet = new Vector3(FLAP.x, FLAP.stands, FLAP.z); for (let i = 0; i < 60 * 4 && colossal.gut; i++) { insides({ ...doing(true), eye: feet.clone().setY(feet.y + 0.9), feet }); step(DT, feet) } expect(colossal.gut).toBeNull(); expect(sent.some(p => p.kind === 'mini-out' && p.how === 'flap')).toBe(true)
  })
  test('or into the fan, and out of the back of it, not on their feet', () => { small(); vac.enter(); const feet = new Vector3(0, 0, FAN.z + 0.3); step(0.8, feet); expect(colossal.gut).toBeNull(); expect(colossal.aloft).toBe(true); expect(colossal.limp).not.toBeNull() })
  test('all of it can be said to somebody else, and nonsense cannot', () => {
    bedroom.tell(); for (const p of [...sent, { kind: 'mini-jaw', in: 'big', pull: 0.5 }, { kind: 'ride-ruin', which: 0, spin: 1 }, { kind: 'vac-hush' }, { kind: 'mini-holds', list: [{ n: 1, ride: 2 }, { n: 2, brick: 'arch', tint: 1 }] }] as MiniPlay[]) expect(readMini(JSON.parse(JSON.stringify(p)))).toEqual(p)
    for (const bad of [{ kind: 'mini-jaw', in: 'big', pull: 2 }, { kind: 'ride-ruin', which: 99, spin: 1 }, { kind: 'ride-ruin', which: 0, spin: 3 }, { kind: 'ride-hit', which: 0, hard: -1, at: [0, 0, 0] }, { kind: 'vac', at: [0], yaw: 0, speed: 0, mode: 0, had: 0, bin: [] }]) expect(readMini(bad as never)).toBeNull(); expect(readMini({ kind: 'mini-holds', list: [{ n: 1, brick: 'sofa', tint: 0 }] } as never)).toEqual({ kind: 'mini-holds', list: [] })
  })
})
