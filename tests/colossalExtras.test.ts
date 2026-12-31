import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { BLUEPRINTS, blueprint, Builder, CLICKS, roomFor, sizeOf } from '../src/lib/blueprints'
import { colossal, colossalContact, colossalFloor, MOST_BRICKS, type MiniPlay } from '../src/lib/colossal'
import { drivers, rigs } from '../src/lib/colossalRigs'
import { extras } from '../src/lib/colossalAll'
import { BOARD, Bricks, STUDS, type BrickKind, type Seat } from '../src/lib/colossalBricks'
import { breadAt, PIN, slotUnder, tossed } from '../src/lib/colossalExtras'
import { SHAKES } from '../src/lib/colossalBodies'
import { game, type Someone } from '../src/lib/colossalGame'
import { ROOM, ROOM_SOLIDS } from '../src/lib/colossalRoom'
import { EXTRA_SOLIDS, FANS, GARAGE, GARAGE_KINDS, inTower, TACKS, TOASTER, TOASTS, TOWER } from '../src/lib/extraRoom'
import { readExtra } from '../src/lib/extraNews'
import { readPlay } from '../src/lib/playNews'
import { pilot } from '../src/lib/rigPilot'

const DT = 1 / 60, half = [ROOM.x, ROOM.z, ROOM.up] as const, world = () => new Bricks(ROOM_SOLIDS, half)
const someone = (id: string, more: Partial<Someone> = {}): Someone => ({ id, map: 'colossal', color: '#ff0000', head: { position: [5, 0.85, 5], rotation: [0, 0, 0, 1] }, leftHand: { position: [0, 0, 0] }, rightHand: { position: [0, 0, 0] }, ...more })
let players: Map<string, Someone>, sent: MiniPlay[], said: string[], stop = () => {}, now = 0; const head = new Vector3(), feet = new Vector3()
const show = { click() {}, clack() {}, land() {}, burst() {}, piece() {}, boom() {}, motor() {}, creak() {}, gulp() {}, sore() {}, out() {}, dissolve() {}, felled() {}, say: (how: string) => { said.push(how) } }
const stand = (x: number, y: number, z: number) => { feet.set(x, y, z); head.set(x, y + 0.1, z) }, step = (seconds: number) => { for (let t = 0; t < seconds; t += DT) { now += DT * 1000; performance.now = () => now; game.step(DT, now, { head, feet }, null) } }, small = () => { colossal.resize(true, now); colossal.out = null; now += 5000 }
const real = performance.now.bind(performance)
beforeEach(() => { players = new Map([['me', someone('me')], ['zed', someone('zed')]]); sent = []; said = []; now = 10_000; performance.now = () => now; stand(0, BOARD, 0.4); stop = game.start('me', players, play => { sent.push(play) }, show as never) })
afterEach(() => { stop(); pilot.reset(); performance.now = real })

describe('blueprints', () => {
  for (const which of BLUEPRINTS) {
    test(`${which}: every brick has room for it and something under it, in the order they go on`, () => { const b = world(), laid = blueprint(which), at = roomFor(b, laid)!; expect(at).toBeTruthy(); for (const [i, { kind, seat }] of laid.entries()) { const seat2: Seat = [seat[0] + at[0], seat[1] + at[1], seat[2], seat[3]]; expect([i, kind, b.fits(kind, seat2), b.held(kind, seat2)]).toEqual([i, kind, true, true]); b.add({ id: `${i}`, kind, set: seat2 }) } expect(b.adrift(new Set()).length ?? 0).toBe(0) })
    test(`${which}: it is worth pressing the button for, and there is room for two of them`, () => { const laid = blueprint(which), [w, d] = sizeOf(laid); expect(laid.length).toBeGreaterThan(30); expect(laid.length).toBeLessThan(100); expect(w).toBeLessThan(STUDS / 2); expect(d).toBeLessThan(STUDS / 2) })
  }
  test('it goes round what is there already', () => { const b = world(), laid = blueprint('bunker'), first = roomFor(b, laid)!, [w, d] = sizeOf(laid), next = roomFor(b, laid, [{ i: first[0], j: first[1], w, d }])!; expect(next[0] >= first[0] + w || next[0] + w <= first[0] || next[1] >= first[1] + d || next[1] + d <= first[1]).toBe(true) })
  test('it is quick, but it is not all at once', () => { const b = new Builder(), bricks = world(), laid = blueprint('ramp'); b.start('ramp', laid, [10, 10]); let n = 0; const lay = (x: { kind: BrickKind; seat: Seat; tint: number }) => { bricks.add({ id: `${n++}`, kind: x.kind, set: x.seat }) }; b.step(CLICKS * 1.5, bricks, lay); expect(n).toBe(1); for (let i = 0; i < 400; i++) b.step(DT, bricks, lay); expect(n).toBe(laid.length); expect(b.busy).toBe(false); expect(laid.length * CLICKS).toBeLessThan(5) })
  test('pressed, it builds itself and everybody hears about it', () => { expect(extras.build('bunker', now)).toBe(true); expect(extras.build('castle', now)).toBe(false); step(4); const set = [...colossal.bricks.all.values()].filter(b => b.set); expect(set).toHaveLength(blueprint('bunker').length); expect(sent.filter(p => p.kind === 'plan')).toHaveLength(1); const told = sent.flatMap(p => p.kind === 'bricks' ? p.list.map(b => b.id) : []); expect(new Set(told).size).toBe(set.length); for (const p of sent) expect(readPlay(JSON.parse(JSON.stringify(p)))).toBeTruthy() })
  test('it never goes over what there is room for, and it does not take down what somebody made', () => { let n = 0; for (let l = 0; l < 6; l++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) colossal.bricks.add({ id: `mine${n++}`, kind: 'two-two', set: [i * 2, j * 2, l, 0] }); expect(extras.build('castle', now)).toBe(false); expect(colossal.bricks.all.size).toBe(n); expect(n + blueprint('castle').length).toBeGreaterThan(MOST_BRICKS) })
  test('going home stops it', () => { extras.build('ramp', now); step(0.3); stop(); expect(extras.builder.busy).toBe(false); expect(colossal.bricks.all.size).toBe(0); stop = () => {} })
})

describe('the toaster', () => {
  const slot = () => stand(TOASTER.x + TOASTER.slots[0], TOASTER.sits, TOASTER.z)
  test('the bread goes down, stays down, and comes up in a hurry', () => { expect(breadAt(-1)).toBe(TOASTER.sits); expect(breadAt(TOASTS.down + 100)).toBe(TOASTER.sinks); expect(breadAt(TOASTS.down + TOASTS.cooks + TOASTS.up)).toBeGreaterThan(TOASTER.sits); expect(breadAt(9999)).toBe(TOASTER.sits) })
  test('it can be got to: up the slices, one at a time, and there is something to stand on in there', () => { small(); let at = 0.05; for (let i = 0; i < 7; i++) { const y = colossalFloor(new Vector3(21.3, at * 10 + 0.45, (-0.31 + i * 0.056) * 10)) / 10; expect(y).toBeGreaterThanOrEqual(at); expect(y - at).toBeLessThan(0.05); at = y } expect(TOASTER.top - at).toBeLessThan(0.05); step(0.05); expect(colossalFloor(new Vector3((TOASTER.x + TOASTER.slots[0]) * 10, 3.2, TOASTER.z * 10)) / 10).toBeCloseTo(TOASTER.sits, 2) })
  test('stood on, it takes them down, and then it throws them', () => { small(); slot(); step(0.1); expect(sent.some(p => p.kind === 'toast')).toBe(true); expect(colossal.out).toBeNull(); feet.y = TOASTER.sinks; head.y = feet.y + 0.1; step((TOASTS.down + TOASTS.cooks) / 1000 + 0.1); const { going } = colossal.out!; expect(going.length()).toBeCloseTo(TOASTS.throws, 3); expect(going.y).toBeGreaterThan(TOASTS.throws * 0.57); expect(colossal.aloft).toBe(true)
    // Half of the usual pull, on the way there: straight up is as high as it gets, and that is not through the ceiling
    expect(TOASTS.throws ** 2 / 9.8 / 10 + TOASTER.top).toBeLessThan(ROOM.up) })
  test('it leans up to forty-five degrees each way, and never the same way twice', () => {
    const deg = 180 / Math.PI, ways = Array.from({ length: 400 }, () => tossed(TOASTS.throws)), pitch = ways.map(w => Math.atan2(w.z, w.y) * deg), yaw = ways.map(w => Math.atan2(w.x, w.y) * deg)
    for (const lean of [pitch, yaw]) { expect(Math.max(...lean)).toBeLessThanOrEqual(45.001); expect(Math.min(...lean)).toBeGreaterThanOrEqual(-45.001); expect(Math.max(...lean)).toBeGreaterThan(35); expect(Math.min(...lean)).toBeLessThan(-35) }
    expect(new Set(ways.map(w => `${w.x.toFixed(3)},${w.z.toFixed(3)}`)).size).toBeGreaterThan(390)
    for (const [r, x, z] of [[0, -1, -1], [1, 1, 1]] as const) { const w = tossed(1, undefined, () => r); expect(Math.sign(w.x)).toBe(x); expect(Math.sign(w.z)).toBe(z) }
    const flat = tossed(5, undefined, () => 0.5); expect(flat.y).toBeCloseTo(5) })
  test('it does not do giants, or anybody next to it', () => { slot(); step(3); expect(colossal.out).toBeNull(); small(); stand(1, BOARD, 0); extras.toast(2, now); step(3); expect(colossal.out).toBeNull(); expect(slotUnder({ x: 1, y: 0.05, z: 0 })).toBe(-1) })
  test('once is once, until it has had a rest', () => { small(); slot(); step(0.3); const many = () => sent.filter(p => p.kind === 'toast').length; expect(many()).toBe(1); step(2); expect(many()).toBe(1) })
  test('somebody else\'s goes down here as well', () => { game.hear('zed', { kind: 'toast', slot: 1 }, now, head); expect(now - extras.since[1]).toBe(0); expect(now - extras.since[0]).toBeGreaterThan(5000) })
})

describe('the computer', () => {
  const over = (i: number, up = 0.005) => stand(TOWER.x + FANS[i].x, FANS[i].y + up, TOWER.z + FANS[i].z)
  test('there is a way in, and it is only big enough for some people', () => { small(); const door = new Vector3(TOWER.x - TOWER.hx + 0.009, 0.1, TOWER.z + TOWER.hz - TOWER.door / 2).multiplyScalar(10); expect(colossalContact(door)).toBeNull(); expect(colossalContact(door.clone().setY(6))).not.toBeNull(); expect(colossalContact(door.clone().setZ(TOWER.z * 10))).not.toBeNull(); expect(TOWER.high).toBeLessThan(0.4) })
  test('each fan gets them as far as the next thing up, and the last one gets them out', () => { const up = [0.62, 0.88, TOWER.top]; FANS.forEach((f, i) => { const high = f.y + f.kicks ** 2 / 19.62 / 10; expect(high).toBeGreaterThan(up[i] + 0.05) }) })
  test('stood on one, up they go, and again when they come down', () => { small(); over(0); step(0.05); expect(colossal.out!.going.y).toBeCloseTo(FANS[0].kicks, 3); colossal.out = null; step(0.1); expect(colossal.out).toBeNull(); step(0.4); expect(colossal.out).not.toBeNull() })
  test('nothing happens when it is off, or to anybody big', () => { over(0); step(0.3); expect(colossal.out).toBeNull(); small(); for (let i = 0; i < 5; i++) extras.power(); expect(extras.pc.on).toBe(false); step(0.5); expect(colossal.out).toBeNull() })
  test('somebody who has just got here is told what colour it is', () => { extras.power(); extras.power(); sent = []; players.set('new', someone('new')); game.hear('new', { kind: 'bricks-please' }, now, head); expect(sent.filter(p => p.kind === 'pc')).toEqual([{ kind: 'pc', on: true, hue: 2 }]) })
  test('inside is inside', () => { expect(inTower({ x: TOWER.x, y: 0.3, z: TOWER.z })).toBe(true); expect(inTower({ x: 0, y: 0.3, z: 0 })).toBe(false) })
})

describe('drawing pins', () => {
  test('there is a tin wherever there is a rack', () => { small(); for (const t of TACKS) { const at = extras.handy(new Vector3(t.x, t.y, t.z + 0.08))!; expect(at.text).toContain('drawing pin'); at.go(); expect(colossal.tools).toEqual(['tack', 'tack']); expect(extras.pins).toBe(2); at.go(); expect(extras.pins).toBe(0) } })
  test('a hand with one in it stays where it was put, without anybody holding on, until the trigger', () => { small(); extras.arm(true); const h = colossal.hands[0]; h.on = true; h.going.set(0, 0, 0); expect(extras.shut(0, true, false)).toBe(false); h.going.set(0, 0, -PIN.stabs / 5); expect(extras.shut(0, true, false)).toBe(true); h.going.set(0, 0, 0); expect(extras.shut(0, true, false)).toBe(true); expect(extras.shut(0, true, true)).toBe(false); expect(extras.shut(0, false, false)).toBe(false) })
  test('nobody without one, and nobody big', () => { const h = colossal.hands[1]; h.on = true; h.going.set(0, 0, -5); expect(extras.shut(1, true, false)).toBe(false); small(); expect(extras.shut(1, true, false)).toBe(false) })
  test('a giant feels it', () => { const was = colossal.health; game.hear('zed', { kind: 'prick', who: 'me' }, now + 5000, head); expect(colossal.health).toBeLessThan(was); expect(PIN.holds * SHAKES.grip).toBeGreaterThan(SHAKES.grip * 2) })
})

describe('in the room', () => {
  test('none of it is in anything else', () => { const old = ROOM_SOLIDS.slice(0, ROOM_SOLIDS.length - EXTRA_SOLIDS.length), hits: string[] = []; for (const a of EXTRA_SOLIDS) for (const b of old) { const ra = a.yaw ? Math.hypot(a.hx, a.hz) : 0, rb = b.yaw ? Math.hypot(b.hx, b.hz) : 0, gx = Math.abs(a.x - b.x) - (ra || a.hx) - (rb || b.hx), gz = Math.abs(a.z - b.z) - (ra || a.hz) - (rb || b.hz); if (gx < -0.001 && gz < -0.001 && a.bottom < b.top - 0.001 && b.bottom < a.top - 0.001) hits.push(`${a.x.toFixed(2)},${a.z.toFixed(2)} in ${b.x},${b.z}`) } expect(hits).toEqual([]) })
  test('and all of it is indoors', () => { for (const s of EXTRA_SOLIDS) { expect(Math.abs(s.z) + s.hz).toBeLessThanOrEqual(ROOM.z); if (s.x > -7) expect(Math.abs(s.x) + s.hx).toBeLessThanOrEqual(ROOM.x) } })
  test('the new machine tips them onto the board', () => { for (const kind of GARAGE_KINDS) { const b = game.make(kind, 0, now, () => 0.5); let low = 9; for (let i = 0; i < 240; i++) { colossal.bricks.tumble(b, DT); low = Math.min(low, b.at.y) } expect(Math.abs(b.at.x)).toBeLessThan(1.92); expect(b.at.z).toBeGreaterThan(GARAGE.z + 0.6); expect(b.at.y).toBeLessThan(0.5) } })
})

describe('driving in the bedroom', () => {
  const build = () => { for (const [n, [a, c]] of [[0, 0], [3, 0], [0, 4], [3, 4]].entries()) colossal.bricks.add({ id: `w${n}`, kind: 'wheel', set: [20 + a, 20 + c, 0, 0] }); for (const [id, set] of [['p0', [20, 20, 2, 0]], ['p1', [20, 24, 2, 0]]] as const) colossal.bricks.add({ id, kind: 'two-four', set: [...set] as Seat }); colossal.bricks.add({ id: 'deck', kind: 'two-four', set: [21, 21, 3, 1] }); colossal.bricks.add({ id: 'key', kind: 'driver', set: [21, 22, 4, 0] }) }
  test('somebody small can, and a giant cannot', () => { build(); expect(rigs.sit('key')).toBe(false); small(); expect(rigs.sit('key')).toBe(true); expect(rigs.key('key', now)).toBe(true); pilot.stick = { go: 1, steer: 0, lift: 0, boost: false }; step(1); expect(rigs.all.get('key')!.at.z).toBeLessThan(0); rigs.leave(); expect(colossal.out!.at).toBeTruthy(); expect(rigs.mine).toBeNull() })
  test('a giant\'s hand through it, and whoever was in it is their proper size again', () => { build(); small(); rigs.sit('key'); rigs.key('key', now); const rig = rigs.all.get('key')!; game.hear('zed', { kind: 'rig-break', id: 'key', at: [0, 0.3, 0], push: [2, 0, 0] }, now, head); expect(rigs.all.size).toBe(0); expect(rig.pieces).toHaveLength(8); expect(said).toEqual(['boom']); expect(colossal.tiny).toBe(false); expect([...colossal.bricks.all.values()].filter(b => !b.set)).toHaveLength(8) })
  test('it is swatted the way anything else is, by a giant, and not by anybody small', () => { build(); small(); rigs.sit('key'); rigs.key('key', now); const at = rigs.all.get('key')!.at.clone().setY(0.4); expect(drivers.swat!(at, 3, now)).toBe(false); rigs.mine = null; colossal.resize(false, now); colossal.hands[0].at.copy(at); expect(game.swat(at, 3, now, head)).toBe(true); expect(rigs.all.size).toBe(0); expect(sent.some(p => p.kind === 'rig-break')).toBe(true) })
  test('picked up out of it', () => { build(); small(); rigs.sit('key'); rigs.key('key', now); game.hear('zed', { kind: 'mini-grab', who: 'me', hand: 0, on: true }, now, head); step(0.05); expect(rigs.mine).toBeNull(); expect(rigs.all.size).toBe(1) })
  test('somebody new gets the bricks and the ones that are moving, once each', () => { build(); colossal.bricks.add({ id: 'other', kind: 'two-two', set: [2, 2, 0, 0] }); small(); rigs.sit('key'); rigs.key('key', now); sent = []; players.set('new', someone('new')); game.hear('new', { kind: 'bricks-please' }, now, head); const ids = sent.flatMap(p => p.kind === 'bricks' ? p.list.map(b => b.id) : p.kind === 'rig' ? p.pieces.map(b => b[0]) : []); expect(ids.sort()).toEqual(['deck', 'key', 'other', 'p0', 'p1', 'w0', 'w1', 'w2', 'w3']) })
})
test('rubbish is not news', () => { for (const bad of [{ kind: 'plan', which: 3, at: [0, 0] }, { kind: 'plan', which: 0, at: [99, 0] }, { kind: 'toast', slot: 3 }, { kind: 'pc', on: 1, hue: 0 }, { kind: 'pc', on: true, hue: 9 }, { kind: 'prick', who: 'a b' }]) expect(readExtra(bad)).toBeNull() })
