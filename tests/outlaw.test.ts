import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { BEASTS, ricochets } from '../src/lib/beasts'
import { NO_MATCH, readMaul, SLUG_HURTS, SLUG_REACH, Victim, type Limb, type Maul } from '../src/lib/btm'
import { mallContact } from '../src/lib/mall'
import { burning, outlawParts, pushing, VISOR } from '../src/lib/outlaw'
import { PLANS, readShapes } from '../src/lib/beastShapes'
import { readFileSync } from 'node:fs'
import { readPlay } from '../src/lib/playNews'
import { cornersOf, course, legsFrom, meet, muzzleClear, passedBy, RELOAD, ROUNDS, SHOOT, SixGun, Slug, SLUG, TURNS, wayPast, type SixNews } from '../src/lib/sixgun'
import { wreckage } from '../src/lib/wreckage'

const at = (x: number, y: number, z: number) => new Vector3(x, y, z), FRAME = 1000 / 72
/** Runs it for that long, and gives back everything it said and when */
function run(gun: SixGun, from: number, long: number, each?: (t: number) => void) { const said: { news: Exclude<SixNews, null>; t: number }[] = []; for (let t = 0; t <= long; t += FRAME) { const news = gun.step(from + t, FRAME / 1000); if (news) said.push({ news, t }); each?.(t) } return said }
/** Eight metres by eight, and four high */
const box = (p: Vector3) => p.x < -4 ? at(1, 0, 0) : p.x > 4 ? at(-1, 0, 0) : p.z < -4 ? at(0, 0, 1) : p.z > 4 ? at(0, 0, -1) : p.y < 0 ? at(0, 1, 0) : p.y > 4 ? at(0, -1, 0) : null

describe('the revolver', () => {
  test('goes round twice, then cocks, then goes off, once and in that order', () => {
    const gun = new SixGun(); let most = 0, turned = 0, back = 0
    expect(gun.pull(1000)).toBe('twirl')
    const said = run(gun, 1000, SHOOT.again + 40, t => { most = Math.max(most, gun.twirl); if (t < SHOOT.twirl) turned = Math.max(turned, Math.abs(gun.drum)); if (t > SHOOT.cocked - 1 && t < SHOOT.bang) back = Math.max(back, gun.hammer); if (t < SHOOT.bang - FRAME) expect(gun.left).toBe(ROUNDS) })
    expect(said.map(s => s.news)).toEqual(['cock', 'bang']); expect(said[0].t).toBeGreaterThanOrEqual(SHOOT.cocked); expect(said[1].t).toBeGreaterThanOrEqual(SHOOT.bang); expect(said[1].t).toBeLessThan(SHOOT.bang + FRAME * 2)
    expect(most).toBeGreaterThan(TURNS * Math.PI * 2 - 0.01); expect(turned).toBeGreaterThan(Math.PI * 2); expect(back).toBeGreaterThan(0.98); expect(gun.left).toBe(ROUNDS - 1); expect(gun.ready).toBe(true); expect(gun.twirl).toBe(0); expect(gun.hammer).toBe(0)
  })
  test('nobody hurries it: asking again while it is busy gets nothing', () => { const gun = new SixGun(); gun.pull(0); for (let t = FRAME; t < SHOOT.again - FRAME; t += FRAME) { gun.step(t, FRAME / 1000); expect(gun.pull(t)).toBeNull(); expect(gun.load(t)).toBe(false); expect(gun.wait(t)).toBeGreaterThan(0) } gun.step(SHOOT.again, 0.01); expect(gun.pull(SHOOT.again)).toBe('twirl') })
  test('six of them, and then he has to put six more in, whatever he asks for', () => {
    const gun = new SixGun(); let t = 0; for (let i = 0; i < ROUNDS; i++) { expect(gun.pull(t)).toBe('twirl'); expect(run(gun, t, SHOOT.again + 20).filter(s => s.news === 'bang').length).toBe(1); t += SHOOT.again + 40 }
    expect(gun.left).toBe(0); expect(gun.pull(t)).toBe('load'); let most = 0; const said = run(gun, t, RELOAD.again + 20, () => { most = Math.max(most, gun.out) }); expect(said.map(s => s.news)).toEqual(['out', 'spill', 'home']); expect(most).toBeGreaterThan(0.99); expect(gun.out).toBe(0); expect(gun.left).toBe(ROUNDS)
    expect(gun.load(t + 5000)).toBe(false)
  })
  test('a slow computer still only fires it once', () => { const gun = new SixGun(); gun.pull(0); const said = [200, 500, 1200, 1900].map(t => gun.step(t, 0.1)); expect(said.filter(s => s === 'bang').length).toBe(1); expect(gun.left).toBe(ROUNDS - 1) })
  test('left alone, he plays with it, and none of that counts', () => { const gun = new SixGun(); let most = 0; const said = run(gun, 10, 8200, () => { most = Math.max(most, gun.twirl) }); expect(said).toEqual([]); expect(most).toBeGreaterThan(6); expect(gun.left).toBe(ROUNDS); const other = new SixGun(); other.step(10, 0.01); for (let t = 20; t < 7000; t += 20) other.step(t, 0.02); expect(other.doing).toBe('showing off'); expect(other.pull(7000)).toBe('twirl') })
})

describe('what comes out of it', () => {
  test('comes off a wall at the angle it went in at', () => {
    for (const aim of [at(1, 0, -0.4), at(0.3, 0.1, -1), at(-0.8, -0.3, 0.5), at(0.2, 0.9, 0.1)]) for (const [i, leg] of course(at(0, 2, 0), aim, box).entries()) {
      const next = course(at(0, 2, 0), aim, box)[i + 1]; if (!next) continue
      expect(leg.out).not.toBeNull(); expect(-leg.way.dot(leg.out!)).toBeCloseTo(next.way.dot(leg.out!), 5)
      // And it does not turn off to one side on the way
      expect(Math.abs(leg.way.clone().cross(leg.out!).dot(next.way))).toBeLessThan(1e-5); expect(next.way.length()).toBeCloseTo(1, 6)
    }
  })
  test('six walls and no more, and it never ends up inside one', () => { const legs = course(at(0, 2, 0), at(1, 0.13, -0.71), box); expect(legs.length).toBe(SLUG.bounces + 1); for (const leg of legs) { expect(box(leg.from)).toBeNull(); expect(box(leg.to)).toBeNull(); expect(leg.long).toBeCloseTo(leg.from.distanceTo(leg.to), 6) } })
  test('out in the open it just goes, as far as it goes', () => { const legs = course(at(0, 2, 0), at(0, 0.2, -1), () => null); expect(legs.length).toBe(1); expect(legs[0].out).toBeNull(); expect(legs[0].long).toBeCloseTo(SLUG.reach, 3); expect(course(at(0, 2, 0), at(1, 0.2, 0.9), box, { reach: 11 }).reduce((n, l) => n + l.long, 0)).toBeLessThanOrEqual(11.001) })
  test('a thin wall is still a wall', () => { const thin = (p: Vector3) => Math.abs(p.z + 9) < 0.12 && p.y < 5 ? at(0, 0, Math.sign(p.z + 9) || 1) : null; for (let i = 0; i < 40; i++) { const { far, out } = meet(at(i * 0.013, 1 + i * 0.02, i * 0.017), at(0, 0, -1), 40, thin); expect(far).toBeCloseTo(8.88 + i * 0.017, 1); expect(out!.z).toBeCloseTo(1, 5) } })
  test('a wall that can only say which way is up gets worked out by feel', () => { const sill = (p: Vector3) => p.x > 3 ? at(0, 1, 0) : null, { out } = meet(at(0, 1, 0), at(1, 0.001, 0.3).normalize(), 9, sill); expect(out!.x).toBeCloseTo(-1, 1); expect(Math.abs(out!.y)).toBeLessThan(0.1) })
  test('with the end of the gun through a wall, it comes out on his side of it', () => { const p = muzzleClear(at(3, 2, 0), at(5, 2, 0), box); expect(box(p)).toBeNull(); expect(p.x).toBeGreaterThan(3.8); expect(muzzleClear(at(0, 2, 0), at(1, 2, 0), box).x).toBe(1) })
  test('it does it in the real shopping centre as well', () => {
    let turned = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, legs = course(at(3, 1.8, 3), at(Math.cos(a), 0.05, Math.sin(a)), mallContact); expect(legs.length).toBeGreaterThan(1); turned += legs.length - 1; legs.slice(0, -1).forEach((leg, k) => { expect(-leg.way.dot(leg.out!)).toBeCloseTo(legs[k + 1].way.dot(leg.out!), 4); expect(mallContact(leg.from)).toBeNull() }) }
    expect(turned).toBeGreaterThan(24 * 3)
  })
  test('everybody else gets the same corners, to the centimetre, and the same walls', () => {
    const legs = course(at(0, 2, 0), at(1, 0.13, -0.71), box), path = cornersOf(legs), back = legsFrom(path); expect(path.length).toBe(legs.length + 1); expect(back.length).toBe(legs.length)
    back.forEach((leg, i) => { expect(leg.to.distanceTo(legs[i].to)).toBeLessThan(0.02); expect(leg.way.dot(legs[i].way)).toBeGreaterThan(0.999); if (i < back.length - 1) expect(leg.out!.dot(legs[i].out!)).toBeGreaterThan(0.99) })
    const play = readPlay(JSON.parse(JSON.stringify({ kind: 'slug', path }))); expect(play).toEqual({ kind: 'slug', path })
  })
  test('goes through everybody in the way, once each, on whichever leg that is, and is worth less every time', () => {
    const legs = course(at(-3, 2, 0), at(1, 0, 0.02), box), slug = new Slug(legs), hurt: { id: string; power: number }[] = [], walls: number[] = [], people = [{ id: 'near', x: -1 }, { id: 'far', x: 2 }]
    for (let i = 0; i < 400 && !slug.done; i++) slug.step(1 / 72, { body: (from, way, most, but) => { let best: { id: string; at: number } | null = null; for (const p of people) { const d = (p.x - from.x) / way.x; if (!but.has(p.id) && d >= 0 && d <= most && (!best || d < best.at)) best = { id: p.id, at: d } } return best }, hurt: (id, _at, _way, power) => hurt.push({ id, power }), wall: (_at, _way, _out, power) => walls.push(power) })
    expect(hurt).toEqual([{ id: 'near', power: 1 }, { id: 'far', power: 1 }]); expect(walls.length).toBe(SLUG.bounces + 1); for (let i = 1; i < walls.length; i++) expect(walls[i]).toBeLessThan(walls[i - 1]); expect(slug.done).toBe(true); expect(slug.gone).toBeCloseTo(slug.long, 3)
    // Somebody who only gets in the way after it has come back
    const late = new Slug(legs), got: number[] = []; for (let i = 0; i < 400 && !late.done; i++) late.step(1 / 72, { body: (_f, _w, _m, but) => late.leg === 2 && !but.has('late') ? { id: 'late', at: 0 } : null, hurt: (_id, _at, _way, power) => got.push(power) }); expect(got.length).toBe(1); expect(got[0]).toBeCloseTo(SLUG.keeps ** 2, 6)
  })
  test('the fast one does not skip anything when a frame is long', () => { const legs = course(at(-3, 2, 0), at(1, 0, 0.02), box), slow = new Slug(legs), quick = new Slug(legs), count = (s: Slug, dt: number) => { let n = 0; for (let i = 0; i < 900 && !s.done; i++) s.step(dt, { wall: () => { n++ } }); return n }; expect(count(slow, 0.1)).toBe(count(quick, 0.004)) })
  test('how near it came, and which way it was going at the time', () => { const path = [[0, 0, 0], [10, 0, 0], [10, 0, 10]]; expect(passedBy(path, at(5, 2, 0))).toBeCloseTo(2, 6); expect(passedBy(path, at(12, 0, 5))).toBeCloseTo(2, 6); expect(wayPast(path, at(5, 2, 0)).x).toBeCloseTo(1, 6); expect(wayPast(path, at(12, 0, 5)).z).toBeCloseTo(1, 6) })
})

describe('what everybody is told', () => {
  test('nonsense about where a bullet went is not believed', () => {
    const path = [[0, 1, 0], [5, 1, 0], [5, 1, 9]]; expect(readPlay({ kind: 'slug', path })).toEqual({ kind: 'slug', path } as never)
    for (const bad of [null, 'over there', [], [[0, 1, 0]], [[0, 1], [5, 1, 0]], [[0, 1, 0], [Infinity, 1, 0]], [[0, 1, 0], [Number.NaN, 1, 0]], [[0, 1, 0], ['5', 1, 0]], [[0, 0, 0], [SLUG.reach + 5, 0, 0]], [[0, 0, 0], [200, 0, 0], [0, 0, 0]], Array.from({ length: SLUG.bounces + 3 }, (_, i) => [i, 0, 0])]) expect(readPlay({ kind: 'slug', path: bad })).toBeNull()
    for (const what of ['twirl', 'reload']) expect(readPlay({ kind: 'fx', what, at: [0, 1, 0], aim: [0, 0, -1] })).not.toBeNull(); expect(readPlay({ kind: 'fx', what: 'somersault', at: [0, 1, 0], aim: [0, 0, -1] })).toBeNull()
  })
  const maul = (n: number, limb: Limb, strain = 1): Maul => ({ n, match: NO_MATCH.n, act: 'slug', limb, hand: 1, strain })
  test('only says it was shot somewhere a person has', () => { for (const limb of ['torso', 'head', 'left-arm', 'right-arm'] as const) expect(readMaul(maul(1, limb))).toEqual(maul(1, limb)); for (const limb of ['mouth', 'left-eye', 'belly'] as const) expect(readMaul(maul(1, limb))).toBeNull() })
  test('one in the middle, fresh, and that is that. Off a few walls it is survivable, once.', () => {
    const one = new Victim(); expect(one.take(maul(1, 'torso'), 1000, 40, { anchor: 0.4 })).toBe('shot'); expect(one.dead).toBe(true); expect(one.shot).toBe(true); expect(one.drilled).toBe(true)
    const two = new Victim(), tired = SLUG.keeps ** 5; expect(two.take(maul(1, 'torso', tired), 1000, 40, { anchor: 0.4 })).toBe('hurt'); expect(two.health).toBeCloseTo(100 - SLUG_HURTS * tired, 5); expect(two.take(maul(2, 'torso', tired), 3000, 40, { anchor: 0.4 })).toBe('shot')
  })
  test('said three times is still only one bullet', () => { const v = new Victim(); expect(v.take(maul(1, 'left-arm'), 1000, 40, { anchor: 1 })).toBe('torn'); const left = v.health; expect(left).toBeGreaterThan(0); expect(v.take(maul(2, 'left-arm'), 1090, 40, { anchor: 1 })).toBe('nothing'); expect(v.take(maul(3, 'left-arm'), 1200, 40, { anchor: 1 })).toBe('nothing'); expect(v.health).toBe(left) })
  test('it has to have gone somewhere near them', () => { const v = new Victim(); expect(v.take(maul(1, 'torso'), 1000, 1, { anchor: SLUG_REACH + 0.1 })).toBe('nothing'); expect(v.take(maul(2, 'torso'), 1010, 1)).toBe('nothing'); expect(v.health).toBe(100); expect(v.take(maul(3, 'head', 0.7), 1020, 1, { anchor: 0.2 })).toBe('shot') })
})

describe('the rest of him', () => {
  test('level 160, and the only one of them that ricochets', () => { expect(BEASTS.outlaw.level).toBe(160); expect(Object.keys(BEASTS).filter(id => ricochets(id as never))).toEqual(['outlaw']); expect(ricochets(null)).toBe(false) })
  test('is all there, and none of it is nonsense', () => { let many = 0; for (const [name, list] of Object.entries(outlawParts())) { expect({ name, there: list.length > 0 }).toEqual({ name, there: true }); for (const { shape } of list) { many += (shape.index?.count ?? shape.getAttribute('position').count) / 3; for (const n of shape.getAttribute('position').array) if (!Number.isFinite(n)) throw new Error(name) } } expect(many).toBeLessThan(90_000) })
  test('is a machine: no skin, no hair, no legs, and nothing of his comes as low as a knee', () => {
    const parts = outlawParts(), names = Object.keys(parts); for (const gone of ['thigh', 'shin', 'foot', 'spur', 'flap']) expect(names).not.toContain(gone)
    for (const [name, list] of Object.entries(parts)) for (const { skin } of list) expect({ name, skin, soft: ['pallor', 'flesh', 'fur', 'bone'].includes(skin) && name !== 'hat' }).toEqual({ name, skin, soft: false })
    // Metal is most of him, whatever is hung on it
    for (const name of ['shell', 'works', 'jaw', 'trunk', 'thruster', 'upper', 'fore', 'elbow', 'brace', 'yoke', 'palm', 'finger', 'claw'] as const) expect(parts[name].some(p => p.skin === 'iron')).toBe(true)
    const low = Math.min(...parts.thruster.map(({ shape }) => { shape.computeBoundingBox(); return shape.boundingBox!.min.y })); expect(low).toBeGreaterThan(-0.32); expect(low).toBeLessThan(-0.2)
  })
  test('what was sculpted is the same machine, and nothing has been left in it from before', () => {
    const file = readFileSync('public/models/btm/outlaw.bin'), parts = readShapes(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
    expect(Object.keys(parts).sort()).toEqual(Object.keys(outlawParts()).sort()); for (const list of Object.values(parts)) for (const { skin } of list!) expect(['pallor', 'flesh', 'fur']).not.toContain(skin)
  })
  test('the lamp goes right across the front of his face, and the same on both sides', () => { for (const [i, [x, y, z]] of VISOR.entries()) { const [a, b, c] = VISOR[VISOR.length - 1 - i]; expect(x).toBeCloseTo(-a, 9); expect(y).toBeCloseTo(b, 9); expect(z).toBeCloseTo(c, 9); expect(z).toBeGreaterThan(0) } expect(PLANS.outlaw.hinge[1]).toBeLessThan(VISOR[6][1]) })
  test('leans on the burner to go anywhere, never past where it would come off, and burns harder for it', () => {
    expect(pushing(0, 0)).toEqual([0, -0]); expect(pushing(3, 0)[0]).toBeGreaterThan(0.2); expect(pushing(-3, 0)[0]).toBeLessThan(-0.2); expect(Math.abs(pushing(900, -900)[0])).toBeLessThan(0.5); expect(Math.abs(pushing(900, -900)[1])).toBeLessThan(0.5)
    for (let t = 0; t < 4; t += 0.05) { expect(burning(t, 8)).toBeGreaterThan(burning(t, 0)); expect(burning(t, 0, 3)).toBeGreaterThan(burning(t, 0)); expect(burning(t, 0, -9)).toBeLessThan(burning(t, 0)); expect(burning(t, 0, -9)).toBeGreaterThan(0.4); expect(burning(t, 90, 90)).toBeLessThan(1.8) }
  })
  test('a wall that breaks gets told about it', () => { const hits: number[] = [], down = wreckage.use({ strike: (_at, _way, power) => { hits.push(power); return true } }), slug = new Slug(course(at(-3, 2, 0), at(1, 0, 0.3), box)); while (!slug.done) slug.step(0.02, { wall: (p, way, _out, power) => { wreckage.strike(p, way, 2.4 * power) } }); down(); expect(hits.length).toBe(SLUG.bounces + 1); expect(hits[0]).toBeCloseTo(2.4, 6); expect(wreckage.strike(at(0, 0, 0), at(0, 0, 1), 1)).toBe(false) })
})
