import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { BEAST_IDS, BEASTS, beastOpen, runs } from '../src/lib/beasts'
import { readHunt, readMaul, readTornOff, Victim, type Maul } from '../src/lib/btm'
import { subjectParts, CHAIN, SHIN, THIGH, toothAt } from '../src/lib/subject'
import { bend, BLADE, footAt, idle, lineGap, LOW, NECK_GIVES, Runner, slung, scuttleAt, wayOf, type Stick } from '../src/lib/runner'
import { FEEL } from '../src/lib/tuning'

/** Boxes, and what touching one of them says, the way the maps do it: whichever face is nearest */
type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number]
const REACH = 0.12, touch = (boxes: readonly Box[]) => (p: Vector3) => {
  if (p.y < REACH) return new Vector3(0, 1, 0)
  for (const [x0, x1, y0, y1, z0, z1] of boxes) {
    if (p.x < x0 - REACH || p.x > x1 + REACH || p.y < y0 - REACH || p.y > y1 + REACH || p.z < z0 - REACH || p.z > z1 + REACH) continue
    const gaps = [[p.x - x0, -1, 0, 0], [x1 - p.x, 1, 0, 0], [p.y - y0, 0, -1, 0], [y1 - p.y, 0, 1, 0], [p.z - z0, 0, 0, -1], [z1 - p.z, 0, 0, 1]].sort((a, b) => a[0] - b[0])[0]; return new Vector3(gaps[1], gaps[2], gaps[3])
  }
  return null
}
/** Runs it about for a while, in among some boxes, by the same rules as the game: moved, then put back out of whatever it is in */
function run(boxes: readonly Box[], seconds: number, drive: (t: number, stick: Stick, feet: Vector3) => void, { feet = new Vector3(), fps = 72, wide = 0.5, tall = 2 } = {}) {
  const r = new Runner(), speed = new Vector3(), contact = touch(boxes), dt = 1 / fps, seen = { top: 0, climbed: false, fastest: 0, crawls: new Set<number>(), news: [] as string[] }; let floor = 0
  for (let i = 0; i < seconds * fps; i++) {
    const stick = idle(); drive(i * dt, stick, feet)
    const news = r.step(dt, speed, { feet, stick, contact, grounded: feet.y <= floor + 0.05, wide, tall }); if (news) seen.news.push(news)
    const parts = Math.max(1, Math.ceil(speed.length() * dt / 0.2)), high = r.low ? tall * LOW : tall
    for (let k = 0; k < parts; k++) {
      const was = feet.y; feet.addScaledVector(speed, dt / parts); floor = 0
      for (const [x0, x1, y0, y1, z0, z1] of boxes) {
        if (feet.x < x0 - wide || feet.x > x1 + wide || feet.z < z0 - wide || feet.z > z1 + wide) continue
        if (feet.y >= y1 - 0.35) { floor = Math.max(floor, y1); continue }
        if (feet.y + high <= y0) continue
        if (was + high <= y0 + 0.02) { feet.y = y0 - high; speed.y = Math.min(0, speed.y); continue }
        const out = [[feet.x - x0 + wide, 'x', x0 - wide], [x1 + wide - feet.x, 'x', x1 + wide], [feet.z - z0 + wide, 'z', z0 - wide], [z1 + wide - feet.z, 'z', z1 + wide]].sort((a, b) => (a[0] as number) - (b[0] as number))[0]
        feet[out[1] as 'x'] = out[2] as number
      }
      if (feet.y <= floor) { feet.y = floor; speed.y = Math.max(0, speed.y) }
    }
    seen.top = Math.max(seen.top, feet.y); seen.climbed ||= r.climbing; seen.fastest = Math.max(seen.fastest, Math.hypot(speed.x, speed.z)); seen.crawls.add(r.crawl)
  }
  return { feet, speed, runner: r, ...seen }
}
const north = (hard = 1) => (_: number, s: Stick) => { s.way.set(0, 0, -hard) }

/** The one frame that is at about this time */
const at = (t: number, when: number) => Math.round(t * 72) === Math.round(when * 72)

describe('Subject-09 gets about', () => {
  test('is under Wear, at level 120, and is the only one with legs', () => { expect(BEAST_IDS).toContain('subject09'); expect(beastOpen('subject09', 119)).toBe(false); expect(beastOpen('subject09', 120)).toBe(true); expect(BEAST_IDS.every(id => id === 'subject09' || BEASTS[id].size < BEASTS.subject09.size)).toBe(true); expect(BEAST_IDS.filter(id => runs(id))).toEqual(['subject09']); expect(BEASTS.subject09.name).toBe('Subject-09'); expect(runs(null)).toBe(false) })
  test('fourteen metres a second, there in well under half of one, and stopped nearly as soon', () => {
    expect(FEEL.subject.runSpeed).toBe(14)
    const there = run([], 0.4, north()); expect(there.fastest).toBeGreaterThan(13.5); expect(there.fastest).toBeLessThanOrEqual(14.001)
    const stopped = run([], 1.4, (t, s) => { if (t < 1) s.way.set(0, 0, -1) }); expect(stopped.speed.length()).toBeLessThan(0.2)
    expect(run([], 1, north(0.5)).fastest).toBeCloseTo(7, 0)
  })
  test('is as quick at any frame rate', () => { for (const fps of [30, 72, 120]) expect(-run([], 2, north(), { fps }).feet.z).toBeGreaterThan(26) })
  test('goes the way whoever is wearing it faces', () => {
    const v = new Vector3(); wayOf(0, -1, 0, v); expect(v.z).toBeCloseTo(-1); wayOf(0, -1, Math.PI / 2, v); expect(v.x).toBeCloseTo(-1); wayOf(1, 0, 0, v); expect(v.x).toBeCloseTo(1); wayOf(1, 0, Math.PI / 2, v); expect(v.z).toBeCloseTo(-1)
    expect(wayOf(0.08, 0.1, 1, v).length()).toBe(0); expect(wayOf(0.7, 0.71, 1, v).length()).toBeLessThanOrEqual(1.0001)
  })
  test('jumps straight up, a good deal further than anybody can reach, and only once', () => {
    const one = run([], 3, (t, s) => { s.leap = t === 0 || t > 0.3 && t < 1 }); expect(one.top).toBeGreaterThan(4.5); expect(one.top).toBeLessThan(6.5); expect(one.news).toEqual(['leap']); expect(one.feet.y).toBe(0)
  })
  test('goes down on all fours without slowing down, and gets up again', () => {
    const low = run([], 1, (t, s) => { s.way.set(0, 0, -1); s.duck = t === 0 }); expect(low.runner.crawl).toBe(1); expect(low.fastest).toBeGreaterThan(13.8)
    expect(run([], 1, (t, s) => { s.duck = t === 0 || at(t, 0.5) }).runner.crawl).toBe(0)
  })
  test('stays down for as long as there is something over it', () => {
    const vent: Box[] = [[-2, 2, 1.1, 1.3, -20, -4]], stuck = run(vent, 1, (t, s, feet) => { if (feet.z > -9) s.way.set(0, 0, -1); s.duck = t === 0 || at(t, 0.95) }); expect(stuck.runner.ducked).toBe(false); expect(stuck.runner.low).toBe(true)
    const out = run(vent, 3, (t, s) => { s.way.set(0, 0, -1); s.duck = t === 0 || at(t, 0.95) }); expect(out.runner.low).toBe(false)
  })
})

describe('Subject-09 and walls', () => {
  const wall: Box[] = [[-6, 6, 0, 7, -12, -8]]
  test('goes straight up one it is run into, as fast as it runs, and over the top', () => {
    const up = run(wall, 2, north()); expect(up.climbed).toBe(true); expect(up.crawls.has(2)).toBe(true); expect(up.news).toContain('took-hold'); expect(up.news).toContain('over'); expect(up.feet.z).toBeLessThan(-12)
    let began = 0, done = 0; run(wall, 2, (t, s, feet) => { s.way.set(0, 0, -1); if (!began && feet.y > 0.5) began = t; if (!done && feet.y > 6.5) done = t }); expect(6 / (done - began)).toBeGreaterThan(12)
    // Not fired out of the top of it like a cork
    expect(up.top).toBeLessThan(8.2)
  })
  test('comes off as soon as the stick is let go', () => { const off = run(wall, 2.5, (t, s, feet) => { if (t < 0.85) s.way.set(0, 0, -1) }); expect(off.climbed).toBe(true); expect(off.top).toBeLessThan(6.5); expect(off.feet.y).toBe(0); expect(off.runner.climbing).toBe(false) })
  test('only brushing past one is not climbing it', () => { const past = run([[1, 2, 0, 5, -60, 0]], 2, (_, s) => { s.way.set(0.35, 0, -0.93) }); expect(past.climbed).toBe(false); expect(past.feet.z).toBeLessThan(-20) })
  test('a kerb is not a wall', () => { expect(run([[-6, 6, 0, 0.3, -12, -8]], 1.2, north()).climbed).toBe(false) })
  test('stays on something with a roof over it, and does not go through', () => { const under = run([[-6, 6, 0, 9, -12, -8], [-6, 6, 4, 4.4, -8, 4]], 0.9, north(), { feet: new Vector3(0, 0, -7) }); expect(under.climbed).toBe(true) })
  test('can jump off one', () => { const off = run([[-6, 6, 0, 30, -12, -8]], 1.4, (t, s) => { s.way.set(0, 0, -1); s.leap = at(t, 0.9) }); expect(off.news).toContain('leap') })
})

describe('Subject-09 and its saw', () => {
  const saw = (n: number): Maul => ({ n, match: 1, act: 'saw', limb: 'torso', hand: 1, strain: 0 })
  test('once is enough, and there is no surviving it', () => { const v = new Victim(); expect(v.take(saw(1), 0, 2, { anchor: 1.4 })).toBe('sawn'); expect(v.dead && v.sawn).toBe(true); expect(v.health).toBe(0); expect(v.take(saw(2), 5, 2, { anchor: 1 })).toBe('nothing') })
  test('does nothing from across a room, whatever anybody says', () => { const v = new Victim(); expect(v.take(saw(1), 0, 9, { anchor: 8.5 })).toBe('nothing'); expect(v.take(saw(2), 0, 3)).toBe('nothing'); expect(v.dead).toBe(false) })
  test('survives being sent to somebody', () => {
    expect(readMaul(saw(3))).toEqual(saw(3)); expect(readMaul({ ...saw(3), limb: 'head' })).toBeNull()
    expect(readTornOff({ n: 1, limb: 'torso', at: [0, 1, 0], aim: [0, 0, 1], dead: true, hand: 1, sawn: true })?.sawn).toBe(true)
    const said = { match: 1, health: 100, torn: 0, dead: false, burst: false, reach: [0, 0], held: [null, null], curl: [[0, 0, 0], [0, 0, 0]] }
    expect(readHunt({ ...said, crawl: 2, saw: 4 })).toMatchObject({ crawl: 2, saw: 1 }); expect(readHunt(said)).not.toHaveProperty('crawl'); expect(readHunt({ ...said, crawl: 7 })).not.toHaveProperty('crawl'); expect(readHunt({ ...said, as: 'subject09', tall: 1.3 })?.as).toBe('subject09')
  })
  test('is measured to the nearest bit of it', () => { const a = new Vector3(), b = new Vector3(0, 0, -BLADE.long); expect(lineGap(a, b, new Vector3(0.3, -1, -0.6), new Vector3(0.3, 1, -0.6))).toBeCloseTo(0.3, 1); expect(lineGap(a, b, new Vector3(0, 0, -3), new Vector3(0, 1, -3))).toBeCloseTo(3 - BLADE.long, 1) })
  test('every tooth stays on the chain all the way round', () => { const t = { y: 0, z: 0, turn: 0 }; let was = new Vector3(); for (let i = 0; i <= 400; i++) { toothAt(i / 400, t); expect(Math.abs(t.y)).toBeLessThanOrEqual(CHAIN.r + 1e-6); const now = new Vector3(0, t.y, t.z); if (i) expect(now.distanceTo(was)).toBeLessThan(0.02); was = now } })
})

describe('Subject-09 is all there', () => {
  test('has every piece, and none of them has a hole in its numbers', () => { const parts = subjectParts(); for (const name of ['shell', 'works', 'jaw', 'trunk', 'upper', 'fore', 'elbow', 'stub', 'brace', 'knuckle', 'palm', 'finger', 'claw', 'half', 'gun', 'wrist', 'thigh', 'shin', 'knee', 'foot'] as const) { expect(parts[name].length).toBeGreaterThan(0); for (const { shape } of parts[name]) for (const n of shape.getAttribute('position').array) expect(Number.isFinite(n)).toBe(true) } })
  test('is no heavier to draw than Gunner by much', () => { let many = 0; for (const list of Object.values(subjectParts())) for (const { shape } of list) many += (shape.index?.count ?? shape.getAttribute('position').count) / 3; expect(many).toBeLessThan(20_000) })
  test('knees stay the same distance from both ends', () => { const hip = new Vector3(0, 0.9, 0), out = new Vector3(); for (const foot of [new Vector3(0, 0, 0), new Vector3(0.3, 0.1, -0.3), new Vector3(0, 0.6, 0.2)]) { bend(hip, foot, THIGH, SHIN, new Vector3(0, 0, -1), out); expect(out.distanceTo(hip)).toBeCloseTo(THIGH, 3); expect(out.distanceTo(foot)).toBeCloseTo(SHIN, 2) } })
  test('one foot or the other is always on the floor at a walk, and all four are never up at once', () => {
    const f = { ahead: 0, up: 0, tip: 0 }; for (let p = 0; p < 1; p += 0.02) { const a = footAt(p, 3, f).up, b = footAt(p + 0.5, 3, f).up; expect(Math.min(a, b)).toBeLessThan(0.2) }
    const v = new Vector3(); for (let p = 0; p < 1; p += 0.02) expect([0, 1, 2, 3].filter(i => scuttleAt(i as 0, p, 0.01, 14, v).y > 0.12).length).toBeLessThan(4)
  })
})

describe('Subject-09 and everything else in its way', () => {
  const hall: Box[] = [[-20, 20, 0, 6, -14, -10], [-20, 20, 6, 7, -14, 40]]
  test('goes up a wall and straight on across the ceiling, with the stick held the same way the whole time', () => {
    let on = 0; const up = run(hall, 2.4, (_, s, feet) => { s.way.set(0, 0, -1); if (feet.y > 4.6) on++ }); expect(up.crawls.has(3)).toBe(true); expect(up.runner.over).toBe(true); expect(on).toBeGreaterThan(60); expect(up.feet.z).toBeGreaterThan(0); expect(up.feet.y).toBeGreaterThan(4.7); expect(up.feet.y).toBeLessThan(5.2)
  })
  test('goes whichever way it is pointed once it is up there, and drops when it is let go of', () => {
    const turn = (t: number, s: Stick) => { if (t < 1.1) s.way.set(0, 0, -1); else if (t < 1.8) s.way.set(1, 0, 0) }
    const over = run(hall, 1.8, turn), down = run(hall, 3.5, turn); expect(over.runner.over).toBe(true); expect(over.feet.x).toBeGreaterThan(4); expect(down.runner.over).toBe(false); expect(down.feet.y).toBe(0)
  })
  test('jumping at a ceiling with somewhere to be is enough to get on to it, and jumping again is enough to get off', () => {
    const on = run([[-40, 40, 4.5, 5, -60, 60]], 1.3, (t, s) => { s.way.set(0, 0, -1); s.leap = at(t, 0.3) }); expect(on.runner.over).toBe(true)
    expect(run([[-40, 40, 4.5, 5, -60, 60]], 2, (t, s) => { s.way.set(0, 0, -1); s.leap = at(t, 0.3) || at(t, 1) }).feet.y).toBe(0)
  })
  test('comes off the end of one', () => { expect(run([[-40, 40, 4.5, 5, -12, 6]], 2.2, (t, s) => { s.way.set(0, 0, -1); s.leap = at(t, 0.3) }).feet.y).toBe(0) })
  test('gets under a beam without letting go', () => { const past = run([[-40, 40, 4.5, 5, -60, 60], [-40, 40, 4, 4.5, -14, -13.6]], 2, (t, s) => { s.way.set(0, 0, -1); s.leap = at(t, 0.3) }); expect(past.feet.z).toBeLessThan(-15); expect(past.runner.over).toBe(true) })
  test('does not trip over a ledge, a crate, a flight of stairs or a slope, and stays on its feet over all of them', () => {
    const slope = Array.from({ length: 24 }, (_, i): Box => [-6, 6, 0, (i + 1) * 0.12, -40, -8 - i * 0.3]), stairs = Array.from({ length: 10 }, (_, i): Box => [-6, 6, 0, (i + 1) * 0.42, -40, -8 - i * 0.5])
    for (const [what, boxes] of Object.entries({ ledge: [[-6, 6, 0, 0.4, -12, -8]] as Box[], crate: [[-6, 6, 0, 0.8, -9.2, -8]] as Box[], two: [[-6, 6, 0, 0.5, -40, -8], [-6, 6, 0, 1, -40, -10]] as Box[], slope, stairs })) for (const fps of [36, 72, 120]) { const went = run(boxes, 1.6, north(), { fps }); expect({ what, fps, climbed: went.climbed, far: went.feet.z < -17, crawls: [...went.crawls] }).toEqual({ what, fps, climbed: false, far: true, crawls: [0] }) }
  })
})

describe('its head stays on', () => {
  const K = 1.11, hangs = 0.17
  test('on the floor it keeps itself low, and nowhere near a neck away from its own head', () => { for (const eyes of [0.4, 0.55, 0.7, 0.83]) { const at = slung((eyes - hangs) * K, 0, K); expect(at).toBeGreaterThanOrEqual(0.22 * K); expect(at).toBeLessThanOrEqual(0.67 * K) } })
  test('however high it jumps, the rest of it goes as well', () => {
    for (let eyes = 0.2; eyes < 14; eyes += 0.07) for (const ground of [0, -6, 3]) { const hung = (eyes - hangs) * K, at = slung(hung, ground, K); expect(Math.abs(at - hung)).toBeLessThanOrEqual(NECK_GIVES * K + 1e-9) }
  })
  test('and it never jerks on the way up', () => { let was = slung(0, 0, K); for (let hung = 0; hung < 5; hung += 0.01) { const at = slung(hung, 0, K); expect(Math.abs(at - was)).toBeLessThanOrEqual(0.0101); was = at } })
})
