import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { readMatch, Referee, startMatch } from '../src/lib/btm'
import { apart, collideMall, deckUnder, mallContact, mallFloor, SPAWNS, spawnsOf, STANDS, type Venue } from '../src/lib/mall'
import { layFaces, layoutPrint, SHEETS } from '../src/lib/mallFaces'
import baked from '../src/lib/bakedLight.json'
import { DECKS, inSilo, LADDERS, LEVEL, LINES, MISSILE, PROBES, ROOMS, round, SILO, SILO_DEEP, SILO_SPAWNS, siloBlocks, siloBores, siloPlanes, siloProps, siloZone } from '../src/lib/silo'
import { siloParts } from '../src/lib/siloKit'
import { PLACED } from '../src/lib/siloSheets'

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const still = new Vector3(), PLAYER = [1, 0.3] as const, MONSTER = [2, 0.5] as const, CRAWL = 26
/** Everywhere somebody can get to on foot, two steps to the metre */
function wander(height: number, radius: number) {
  const STEP = 0.4, key = (p: Vector3) => `${Math.round(p.x / STEP)},${Math.round(p.z / STEP)},${Math.round(p.y / 1.5)}`, from = SILO_SPAWNS[0], first = new Vector3(from.x, from.y, from.z), seen = new Map([[key(first), first]]), queue = [first]
  while (queue.length) {
    const at = queue.pop()!
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const to = at.clone(); let fell = false
      for (let i = 0; i < 4 && !fell; i++) { const before = to.clone(); to.x += dx / 4; to.z += dz / 4; to.y = collideMall(to, before, still.set(0, 0, 0), height, radius); fell = before.y - to.y > 0.5 }
      if (fell || Math.hypot(to.x - at.x - dx, to.z - at.z - dz) > 0.3) continue
      const k = key(to); if (!seen.has(k)) { seen.set(k, to); queue.push(to) }
    }
  }
  const been = [...seen.values()]
  return { spot: (s: { x: number; y: number; z: number }) => been.some(p => Math.abs(p.y - s.y) < 0.4 && Math.hypot(p.x - s.x, p.z - s.z) < 0.8), room: (r: (typeof ROOMS)[number]) => been.some(p => p.x > r.x0 && p.x < r.x1 && p.z - SILO.z > r.z0 && p.z - SILO.z < r.z1 && p.y > r.y - 0.1 && p.y < r.y + r.h) }
}

describe('the missile silo', () => {
  test('has a stand of its own in the waiting room, beside the mall', () => { expect(STANDS.map(s => s.venue)).toEqual(['mall', 'silo', 'liner', 'manor']) })
  test('nobody starts inside anything, or in mid-air', () => {
    SILO_SPAWNS.forEach((s, i) => {
      expect(inSilo(s.z) && siloZone(s.x, s.y, s.z) !== null).toBe(true); expect(mallFloor(new Vector3(s.x, s.y, s.z))).toBeCloseTo(s.y, 1)
      for (const [height, radius] of i < SILO_DEEP ? [PLAYER, MONSTER] : [PLAYER]) { const at = new Vector3(s.x, s.y, s.z), before = at.clone(); collideMall(at, before, new Vector3(), height, radius); expect({ i, height, moved: at.distanceTo(before) < 0.02 }).toEqual({ i, height, moved: true }) }
    })
  })
  test('a player can walk from the bottom to every room and every start', () => {
    const been = wander(...PLAYER)
    expect(SILO_SPAWNS.flatMap((s, i) => been.spot(s) ? [] : [i])).toEqual([]); expect(ROOMS.filter(r => !been.room(r)).map(r => r.id)).toEqual([])
  }, 60_000)
  test('the Monster can too, all but the crawlspace, which is what it is for', () => {
    const been = wander(...MONSTER)
    expect(SILO_SPAWNS.flatMap((s, i) => been.spot(s) ? [] : [i])).toEqual([CRAWL]); expect(been.room(ROOMS.find(r => r.id === 'crawl')!)).toBe(false)
    for (const id of ['control', 'crew', 'armory', 'generator', 'pump']) expect({ id, reached: been.room(ROOMS.find(r => r.id === id)!) }).toEqual({ id, reached: true })
  }, 60_000)
  test('keeps everybody in, however hard they throw themselves about', () => {
    const random = dice(5)
    for (let i = 0; i < 400; i++) {
      const s = SILO_SPAWNS[i % SILO_SPAWNS.length], [height, radius] = i % SILO_SPAWNS.length < SILO_DEEP ? MONSTER : PLAYER, at = new Vector3(s.x, s.y, s.z), speed = new Vector3(random() - 0.5, random() * 0.6, random() - 0.5).setLength(11)
      for (let step = 0; step < 120; step++) { const before = at.clone(); at.addScaledVector(speed, 1 / 60); speed.y -= 9.81 / 60; const floor = collideMall(at, before, speed, height, radius); if (at.y < floor) { at.y = floor; speed.y = 0 } }
      expect({ i, in: siloZone(at.x, at.y, at.z, 0.05) !== null, up: at.y >= -SILO.pit.deep - 0.01 && at.y < SILO.doors }).toEqual({ i, in: true, up: true })
    }
  }, 30_000)
  test('hands find the catwalks, ladders, cables and the missile', () => {
    const touch = (p: { x: number; z: number }, y: number) => mallContact(new Vector3(SILO.x + p.x, y, SILO.z + p.z))
    for (const d of DECKS) expect(touch(round((d.from + d.to) / 2, 9.9), d.y + 0.04)?.y).toBeCloseTo(1, 1)
    for (const l of LINES) expect({ deg: l.deg, held: touch(round(l.deg, l.r), (l.low + l.high) / 2) !== null }).toEqual({ deg: l.deg, held: true })
    expect(LADDERS.length).toBeGreaterThan(6); expect(touch(round(200, MISSILE.r + 0.04), 14)).not.toBeNull(); expect(touch(round(100, 5), 20)).toBeNull()
  })
  test('blood stays on the catwalk it was spilled on', () => {
    const d = DECKS.find(k => k.y === LEVEL.c)!, p = round((d.from + d.to) / 2, 9.9)
    expect(deckUnder(SILO.x + p.x, d.y + 0.4, SILO.z + p.z)).toBeCloseTo(d.y, 1); expect(deckUnder(SILO.x + 4, 2, SILO.z + 5)).toBeLessThan(0.3)
  })
  test('looks the way its light was worked out', async () => {
    expect(layoutPrint(layFaces(siloBlocks, siloPlanes, SHEETS.silo, siloBores))).toBe(baked.silo.print); expect(baked.silo.props.length % (siloProps.length + PROBES.length)).toBe(0)
    const corners = siloParts().reduce((n, part) => n + part.shape.getAttribute('position').count, 0)
    expect((await Bun.file('public/textures/btm/silo-light.bin').arrayBuffer()).byteLength).toBe(corners * 3 + 4)
    for (const { skin, shape } of siloParts()) for (const kind of ['position', 'normal', 'uv']) expect({ skin, kind, sound: (shape.getAttribute(kind).array as Float32Array).every(Number.isFinite) }).toEqual({ skin, kind, sound: true })
  }, 20_000)
  test('every stencil is on a wall somebody can stand in front of', () => {
    for (const p of PLACED) { const a = p.deg * Math.PI / 180, at = 'r' in p ? round(p.deg, p.r > 0 ? p.r - 0.5 : -p.r + 0.6) : { x: p.x + Math.sin(a) * 0.5, z: p.z + Math.cos(a) * 0.5 }; expect({ id: p.id, y: p.y, seen: siloZone(SILO.x + at.x, p.y, SILO.z + at.z) !== null }).toEqual({ id: p.id, y: p.y, seen: true }) }
  })
})

describe('a hunt down the silo', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  test('starts the Monster at the very bottom and everybody else near the top', () => {
    for (let seed = 1; seed < 60; seed++) {
      const m = startMatch(ids, 1, dice(seed * 7919), 'silo'), at = new Map(m.roster.map(([id, place]) => [id, SILO_SPAWNS[place]])), monster = at.get(m.monster!)!
      expect(m.venue).toBe('silo'); expect(monster.y).toBeLessThan(1); expect(new Set(m.roster.map(r => r[1])).size).toBe(ids.length)
      for (const id of ids) if (id !== m.monster) { expect(at.get(id)!.y).toBeGreaterThanOrEqual(LEVEL.d); expect(apart(monster, at.get(id)!)).toBeGreaterThan(50) }
    }
  })
  test('has a place for a full room, and the same three minutes', () => {
    const full = Array.from({ length: 20 }, (_, i) => `p${i}`), m = startMatch(full, 1, dice(4), 'silo'); expect(new Set(m.roster.map(r => r[1])).size).toBe(20); expect(m.left).toBe(180)
  })
  test('every game agrees which map it is on, and an older game means the mall', () => {
    const keeper = new Referee(); keeper.start(ids, 1000, dice(9), 'silo')
    const sent = JSON.parse(JSON.stringify(keeper.match)); expect(readMatch(sent)).toEqual(keeper.match)
    delete sent.venue; expect(readMatch(sent)?.venue ?? 'mall').toBe('mall')
    expect(readMatch({ ...JSON.parse(JSON.stringify(startMatch(ids, 1, dice(9)))), venue: 'the moon' })?.venue).toBe('mall')
    for (const venue of ['mall', 'silo'] as Venue[]) expect(spawnsOf(venue).length).toBeGreaterThan(20); expect(spawnsOf('mall')).toBe(SPAWNS)
  })
})
