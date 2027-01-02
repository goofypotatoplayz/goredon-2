import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { colossal } from '../src/lib/colossal'
import { fits, standBehind, standsOf } from '../src/lib/parcelKit'
import { PARCEL, type ParcelNews } from '../src/lib/parcelNews'
import { COMES_OFF, flight, LANDED, PACKS, Parcels, TagLine, type Came, type Shelf } from '../src/lib/parcels'
import { readPlay } from '../src/lib/playNews'
import { scaled } from '../src/lib/roomMetres'

/** A few games, all in one room, which hear each other the way the real ones do */
function room(...names: string[]) {
  const clock = { now: 1_000_000 }, games = new Map<string, ReturnType<typeof game>>(), where = new Map<string, string>()
  const game = (me: string) => {
    const wallet = { coins: 500 }, came: Came[] = [], notes: Record<string, string> = {}, shelf: Shelf = { getItem: k => notes[k] ?? null, setItem: (k, v) => { notes[k] = v } }
    const parcels = new Parcels(() => ({ me, map: where.get(me) ?? '', nameOf: id => where.has(id) ? id.toUpperCase() : undefined, mapOf: id => where.get(id), play: (news: ParcelNews, to?: string) => { for (const [id, g] of games) if (id !== me && (!to || to === id) && where.get(id) === where.get(me)) { const play = readPlay(JSON.parse(JSON.stringify(news))); expect(play).not.toBeNull(); g.parcels.hears(me, play!) } } }),
      () => ({ take: async dna => { if (wallet.coins < dna) throw new Error('Not enough DNA.'); wallet.coins -= dna }, give: async dna => { wallet.coins += dna } }), () => shelf, () => me, () => clock.now)
    parcels.hear.add(e => came.push(e)); return { parcels, wallet, came, notes, shelf }
  }
  for (const n of names) { where.set(n, 'ship'); games.set(n, game(n)) }
  const total = () => [...games.values()].reduce((n, g) => n + g.wallet.coins, 0), pass = async (seconds: number) => { for (let t = 0; t < seconds; t += 0.5) { clock.now += 500; for (const g of games.values()) g.parcels.step(0.5) } await settle() }
  return { clock, where, total, pass, g: (n: string) => games.get(n)! }
}
const settle = () => new Promise(r => setTimeout(r, 0)), A = new Vector3(0, 0.2, 0.3), B = new Vector3(0, 0, 1.2)

describe('DNA in a box', () => {
  test('goes to whoever it is for, once, and to nobody else', async () => {
    const r = room('ann', 'bob', 'cat'), id = await r.g('ann').parcels.fill('bob', 120); expect(r.g('ann').wallet.coins).toBe(380)
    r.g('ann').parcels.send(id, A, B); expect(r.g('cat').parcels.all.get(id)?.name).toBe('BOB')
    expect(r.g('cat').parcels.pull(id)).toBe(false); expect(r.g('ann').parcels.pull(id)).toBe(false); await settle(); expect(r.g('cat').wallet.coins).toBe(500)
    expect(r.g('bob').parcels.pull(id)).toBe(true); expect(r.g('bob').parcels.pull(id)).toBe(false); await settle()
    expect([r.g('ann').wallet.coins, r.g('bob').wallet.coins, r.g('cat').wallet.coins]).toEqual([380, 620, 500])
    for (const n of ['ann', 'bob', 'cat']) { expect(r.g(n).parcels.all.size).toBe(0); expect(r.g(n).came.some(e => e.what === 'blown')).toBe(true) }
    expect(JSON.parse(r.g('ann').notes['ap3x-parcels-v1'])).toEqual([])
  })
  test('cannot be opened by somebody only saying they are allowed to, or paid twice', async () => {
    const r = room('ann', 'bob', 'cat'), id = await r.g('ann').parcels.fill('bob', 50); r.g('ann').parcels.send(id, A, B)
    r.g('ann').parcels.hears('cat', { kind: 'dna', what: 'pull', id }); r.g('bob').parcels.hears('cat', { kind: 'dna', what: 'paid', id }); r.g('bob').parcels.hears('cat', { kind: 'dna', what: 'gone', id }); await settle()
    expect(r.g('ann').parcels.all.size).toBe(1); expect(r.g('bob').wallet.coins).toBe(500); expect(r.g('bob').parcels.all.size).toBe(1)
    r.g('bob').parcels.pull(id); await settle(); r.g('ann').parcels.hears('bob', { kind: 'dna', what: 'pull', id }); r.g('bob').parcels.hears('ann', { kind: 'dna', what: 'paid', id }); await settle(); expect(r.total()).toBe(1500)
  })
  test('comes back if whoever it was for goes, or whoever sent it does', async () => {
    const r = room('ann', 'bob'), id = await r.g('ann').parcels.fill('bob', 200); r.g('ann').parcels.send(id, A, B); await r.pass(10); expect(r.g('ann').wallet.coins).toBe(300)
    r.where.delete('bob'); await r.pass(24); expect(r.g('ann').wallet.coins).toBe(500); expect(r.g('ann').came.at(-1)).toEqual({ what: 'back', dna: 200, name: 'BOB' })
    r.where.set('bob', 'ship'); const two = await r.g('ann').parcels.fill('bob', 80); r.g('ann').parcels.send(two, A, B); await r.g('ann').parcels.leave(); await settle(); expect(r.g('ann').wallet.coins).toBe(500)
    // They had gone before anybody heard about it
    const three = await r.g('ann').parcels.fill('bob', 80); r.g('ann').parcels.send(three, A, B); r.where.set('ann', 'cargo'); await r.pass(6); expect(r.g('bob').parcels.all.has(three)).toBe(false)
  })
  test('waits for somebody who is on another map, and turns up for them when they get there', async () => {
    const r = room('ann', 'bob'); r.where.set('bob', 'cargo'); const id = await r.g('ann').parcels.fill('bob', 60); r.g('ann').parcels.send(id, A, B); await r.pass(60); expect(r.g('ann').parcels.all.size).toBe(1); expect(r.g('bob').parcels.all.size).toBe(0)
    r.where.set('bob', 'ship'); r.g('ann').parcels.hears('bob', { kind: 'hello' }); expect(r.g('bob').parcels.all.get(id)!.age).toBeGreaterThan(LANDED); r.g('bob').parcels.pull(id); await settle(); expect(r.g('bob').wallet.coins).toBe(560)
  })
  test('is not lost by shutting the page, and is not given back while it is still open', async () => {
    const r = room('ann', 'bob'), ann = r.g('ann'); await ann.parcels.fill('bob', 90); const later = new Parcels(() => ({ me: 'ann2', map: 'ship', nameOf: () => 'BOB', mapOf: () => 'ship', play: () => {} }), () => ({ take: async () => {}, give: async dna => { ann.wallet.coins += dna } }), () => ann.shelf, () => 'ann', () => r.clock.now)
    for (let i = 0; i < 8; i++) { await r.pass(5); await later.salvage() } expect(ann.wallet.coins).toBe(410)
    r.clock.now += 25_000; await later.salvage(); await later.salvage(); expect(ann.wallet.coins).toBe(500)
  })
  test('has to have something in it, and there is a limit to how many are lying about', async () => {
    const r = room('ann', 'bob'), { parcels, wallet } = r.g('ann'); for (const [to, dna] of [['bob', 0], ['bob', 1.5], ['bob', -5], ['bob', 501], ['nobody', 5], ['bob', PARCEL.most + 1]] as const) await expect(parcels.fill(to, dna)).rejects.toThrow()
    expect(wallet.coins).toBe(500); for (let i = 0; i < PARCEL.out; i++) parcels.send(await parcels.fill('bob', 10), A, B); await expect(parcels.fill('bob', 10)).rejects.toThrow(); expect(parcels.out).toBe(PARCEL.out)
    for (let i = 0; i < 20; i++) r.g('bob').parcels.hears('ann', { kind: 'dna', what: 'made', id: `x${i}`, to: 'bob', dna: 5, out: [0, 0, 0], lands: [0, 0, 1], old: false }); expect(r.g('bob').parcels.all.size).toBe(PARCEL.out)
  })
  test('rubbish off the network is not a box', () => {
    const good = { kind: 'dna', what: 'made', id: 'a.1', to: 'b', dna: 5, out: [0, 0, 0], lands: [1, 0, 1], old: false }; expect(readPlay(good)).toEqual(good as never)
    for (const bad of [{ dna: 0 }, { dna: 1e9 }, { dna: 2.5 }, { id: '<b>' }, { to: 7 }, { out: [0, NaN, 0] }, { lands: [1, 2] }, { what: 'mine' }]) expect(readPlay({ ...good, ...bad })).toBeNull(); expect(readPlay({ kind: 'dna', what: 'packing', stand: -1 })).toBeNull()
    expect(scaled(readPlay(good)!, 10)).toMatchObject({ lands: [10, 0, 10], dna: 5 })
  })
  test('one machine does one at a time', () => { const r = room('ann', 'bob'); r.g('ann').parcels.start(3); expect(r.g('bob').parcels.packing(3)).toBe(0); expect(r.g('bob').parcels.packing(4)).toBeNull(); r.clock.now += PACKS * 1000; expect(r.g('bob').parcels.packing(3)).toBeNull() })
})
describe('the box', () => {
  test('comes out of the hatch, and stops where it was going, the right way up', () => {
    const p = { out: A, lands: B, age: 0, yaw: 0.2 }, to = { at: new Vector3(), yaw: 0, tip: 0 }; flight(p, to); expect(to.at.distanceTo(A)).toBeLessThan(1e-6); let last = to.at.clone(), high = 0
    for (p.age = 0; p.age < LANDED + 1; p.age += 1 / 60) { flight(p, to); expect(to.at.distanceTo(last)).toBeLessThan(0.12); expect(to.at.y).toBeGreaterThan(-1e-6); high = Math.max(high, to.at.y); last = to.at.clone() }
    expect(high).toBeGreaterThan(0.45); expect(to.at.distanceTo(B)).toBeLessThan(1e-6); expect(Math.abs(to.tip)).toBeLessThan(1e-6)
  })
  test('the tag hangs, swings, and only comes off when it has run out of string', () => {
    const line = new TagLine(), tied = new Vector3(0, 1, 0); line.put(tied); for (let i = 0; i < 300; i++) line.step(1 / 60, tied, 0, null); expect(line.end.y).toBeCloseTo(0.8, 1)
    tied.x = 0.3; line.step(1 / 60, tied, 0, null); expect(Math.abs(line.end.x - tied.x)).toBeGreaterThan(0.01); for (let i = 0; i < 600; i++) line.step(1 / 60, tied, 0, null); expect(line.end.x).toBeCloseTo(0.3, 1)
    for (let i = 0; i < 120; i++) line.step(1 / 60, tied, 0.9, null); for (const k of line.knots) expect(k.y).toBeGreaterThan(0.9)
    expect(line.step(1 / 60, tied, 0, new Vector3(0.3, 0.85, 0))).toBe(0); expect(line.step(1 / 60, tied, 0, new Vector3(0.7, 1, 0))).toBeGreaterThan(COMES_OFF)
  })
})
describe('the machine', () => {
  test('is in every map, with room to stand at it and for a box to come out', () => {
    for (const map of ['ship', 'cargo', 'mall', 'sandbox', 'clouds', 'colossal'] as const) { const all = standsOf(map); expect(all.length).toBeGreaterThan(0); for (const s of all) expect([map, s.n, fits(map, s)]).toEqual([map, s.n, true]) }
    const was = colossal.K; colossal.K = 10; try { for (const s of standsOf('colossal', true)) expect([s.n, fits('colossal', s)]).toEqual([s.n, true]) } finally { colossal.K = was }
    for (const d of ['easy', 'hard', 'impossible'] as const) expect(standsOf(`challenge-${d}`)).toHaveLength(1)
    const ns = (['ship', 'cargo', 'mall', 'sandbox', 'clouds', 'colossal', 'challenge-easy', 'challenge-hard', 'challenge-impossible'] as const).flatMap(m => standsOf(m).map(s => s.n)); ns.push(...standsOf('colossal', true).map(s => s.n), ...[0, 1, 2, 3].map(i => standBehind(i, 4).n)); expect(new Set(ns).size).toBe(ns.length); expect(Math.max(...ns)).toBeLessThan(64)
  })
})
