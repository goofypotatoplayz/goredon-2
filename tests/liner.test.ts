import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { startMatch } from '../src/lib/btm'
import { apart, collideMall, deckUnder, mallContact, mallFloor, STANDS } from '../src/lib/mall'
import { layFaces, layoutPrint, SHEETS } from '../src/lib/mallFaces'
import baked from '../src/lib/bakedLight.json'
import { DECK, HOUSE, inLiner, LINER, LINER_DEEP, LINER_PROBES, LINER_SPAWNS, linerBlocks, linerPlanes, linerProps, linerZone, outdoors, ROOMS, ROPES, seaAt, wide, WIRES } from '../src/lib/liner'
import { linerPieces } from '../src/lib/linerPieces'
import { partAt, PARTS, SEEN } from '../src/lib/linerParts'
import { edgeAt, PLACED } from '../src/lib/linerSheets'
import { boltPath, brightness, strikeNow, thunderAfter } from '../src/lib/storm'

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const still = new Vector3(), PLAYER = [1, 0.3] as const, MONSTER = [2, 0.5] as const
/** Everywhere somebody can get to on foot, two steps to the metre, starting from the stokehold */
function wander(height: number, radius: number) {
  const STEP = 0.4, key = (p: Vector3) => `${Math.round(p.x / STEP)},${Math.round(p.z / STEP)},${Math.round(p.y / 1.5)}`, from = LINER_SPAWNS[0], first = new Vector3(from.x, from.y, from.z), seen = new Map([[key(first), first]]), queue = [first]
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
  return { spot: (s: { x: number; y: number; z: number }) => been.some(p => Math.abs(p.y - s.y) < 0.4 && Math.hypot(p.x - s.x, p.z - s.z) < 0.8), room: (r: (typeof ROOMS)[number]) => been.some(p => p.x > r.x0 && p.x < r.x1 && p.z - LINER.z > r.z0 && p.z - LINER.z < r.z1 && p.y > r.y - 0.1 && p.y < r.y + r.h) }
}

describe('the sunken liner', () => {
  test('has taken over the stand that used to say it was not ready', () => { expect(STANDS.map(s => s.venue)).toEqual(['mall', 'silo', 'liner', 'manor']) })
  test('nobody starts inside anything, or in mid-air', () => {
    LINER_SPAWNS.forEach((s, i) => {
      expect({ i, aboard: inLiner(s.z) && linerZone(s.x, s.y, s.z) !== null }).toEqual({ i, aboard: true }); expect(Math.abs(mallFloor(new Vector3(s.x, s.y, s.z)) - s.y)).toBeLessThan(0.06)
      for (const [height, radius] of i < LINER_DEEP ? [PLAYER, MONSTER] : [PLAYER]) { const at = new Vector3(s.x, s.y, s.z), before = at.clone(); collideMall(at, before, new Vector3(), height, radius); expect({ i, height, moved: at.distanceTo(before) < 0.02 }).toEqual({ i, height, moved: true }) }
    })
  })
  test('a player can walk from the stokehold to every room and every start', () => {
    const been = wander(...PLAYER)
    expect({ starts: LINER_SPAWNS.flatMap((s, i) => been.spot(s) ? [] : [i]), rooms: ROOMS.filter(r => !been.room(r)).map(r => r.id) }).toEqual({ starts: [], rooms: [] })
  }, 60_000)
  test('so can something two metres tall', () => {
    const been = wander(...MONSTER)
    expect({ starts: LINER_SPAWNS.flatMap((s, i) => been.spot(s) ? [] : [i]), rooms: ROOMS.filter(r => !been.room(r)).map(r => r.id) }).toEqual({ starts: [], rooms: [] })
  }, 60_000)
  test('keeps everybody in, or hands them back if they go over the side', () => {
    const random = dice(5)
    for (let i = 0; i < 400; i++) {
      const s = LINER_SPAWNS[i % LINER_SPAWNS.length], [height, radius] = i % LINER_SPAWNS.length < LINER_DEEP ? MONSTER : PLAYER, at = new Vector3(s.x, s.y, s.z), speed = new Vector3(random() - 0.5, random() * 0.6, random() - 0.5).setLength(11)
      for (let step = 0; step < 480; step++) { const before = at.clone(); if (step > 240) { speed.x *= 0.9; speed.z *= 0.9 } at.addScaledVector(speed, 1 / 60); speed.y -= 9.81 / 60; const floor = collideMall(at, before, speed, height, radius); if (at.y < floor) { at.y = floor; speed.y = 0 } }
      const zone = linerZone(at.x, at.y, at.z, 0.05); expect({ i, zone: zone !== null && zone !== 'side', up: at.y > -0.01 && at.y < 46 }).toEqual({ i, zone: true, up: true })
    }
  }, 40_000)
  test('hands find the wires, the ropes and the rails', () => {
    const touch = (x: number, y: number, z: number) => mallContact(new Vector3(LINER.x + x, y, LINER.z + z)) !== null
    for (const [i, w] of WIRES.entries()) expect({ i, held: touch((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2 - w.sag, (w.a[2] + w.b[2]) / 2) }).toEqual({ i, held: true })
    for (const [i, r] of ROPES.entries()) { const y = (r.high + r.low) / 2, d = r.high - y; expect({ i, held: touch(r.x + d * 0.06, y, r.z + d * 0.045) }).toEqual({ i, held: true }) }
    expect(touch(0, 14, 6)).toBe(false)
  })
  test('blood stays on the deck it was spilled on, and off the side it goes in the sea', () => {
    expect(deckUnder(LINER.x - 7, DECK.boat + 0.5, LINER.z - 20)).toBeCloseTo(DECK.boat, 1); expect(deckUnder(LINER.x, DECK.c + 0.4, LINER.z + 10)).toBeCloseTo(DECK.c, 1)
    expect(deckUnder(LINER.x + 12.5, 15, LINER.z)).toBeCloseTo(seaAt(12.5, 0), 1)
  })
  test('looks the way its light was worked out', async () => {
    expect(layoutPrint(layFaces(linerBlocks, linerPlanes, SHEETS.liner, []))).toBe(baked.liner.print)
    const things = linerProps.length + LINER_PROBES.length; expect(baked.liner.props.length).toBe(things * 6); expect(baked.liner.flash.length).toBe(things * 2)
    const pieces = linerPieces(); expect((await Bun.file('public/textures/btm/liner-light.bin').arrayBuffer()).byteLength).toBe(pieces.reduce((n, p) => n + p.position.length / 3 * 4, 4))
    for (const p of pieces) { expect({ skin: p.skin, sound: p.position.every(Number.isFinite) && p.uv.every(Number.isFinite) }).toEqual({ skin: p.skin, sound: true }); expect(p.runs.reduce((n, r) => n + r.count, 0)).toBe(p.index.length) }
  }, 20_000)
  test('whatever part of her you are in is always being drawn', () => {
    for (const part of PARTS) expect(SEEN[part]).toContain(part)
    for (const r of ROOMS) for (const t of [0.05, 0.5, 0.95]) { const x = r.x0 + (r.x1 - r.x0) * t, z = r.z0 + (r.z1 - r.z0) * t; expect(PARTS).toContain(partAt(x, r.y + 1.5, z)) }
    expect(partAt(0, 1.5, 38)).toBe('boiler'); expect(partAt(0, 14, 6)).toBe('hall'); expect(partAt(-7, 23, -20)).toBe('top'); expect(partAt(-9, 18.5, 0)).toBe('prom')
  })
  test('every sign is where somebody can read it', () => {
    for (const p of PLACED) if ('deg' in p) { const a = p.deg * Math.PI / 180; expect({ id: p.id, y: p.y, seen: linerZone(LINER.x + p.x + Math.sin(a) * 0.5, p.y - 0.5, LINER.z + p.z + Math.cos(a) * 0.5) !== null }).toEqual({ id: p.id, y: p.y, seen: true }) }
    for (const along of [0, 3, 40, 119, 130]) for (const side of [1, -1]) { const e = edgeAt(along, side); expect(Math.hypot(e.nx, e.nz)).toBeCloseTo(1, 3); expect(Math.abs(Math.abs(e.x) - wide(e.z))).toBeLessThan(0.35) }
  })
})

describe('the weather', () => {
  test('never flashes more than twice, or faster than somebody can stand', () => {
    const random = dice(77)
    for (let i = 0; i < 300; i++) { const { beats, far } = strikeNow(random); expect(beats.length).toBeLessThanOrEqual(2); for (let k = 1; k < beats.length; k++) expect(beats[k][0] - beats[k - 1][0]).toBeGreaterThanOrEqual(0.35); expect(thunderAfter(far)).toBeGreaterThan(0.6); expect(thunderAfter(far)).toBeLessThan(4) }
  })
  test('is dark before it, bright at it, and dark again after', () => {
    const beats = [[0, 1]] as const; expect(brightness({ beats, age: 0.05 })).toBeCloseTo(1, 1); expect(brightness({ beats, age: 2 })).toBe(0)
    for (let age = 0; age < 3; age += 0.05) expect(brightness({ beats, age }, true)).toBeLessThanOrEqual(0.35)
  })
  test('comes all the way down, and never the same way twice', () => {
    const one = boltPath(dice(3)), two = boltPath(dice(4)); expect(Math.min(...one.map(p => p.b[1]))).toBeLessThan(0.01); expect(one.length).toBeLessThanOrEqual(260); expect(one[5]).not.toEqual(two[5])
  })
  test('gets on the decks and not in the rooms', () => { expect(outdoors(LINER.x - 7, DECK.boat, LINER.z - 20)).toBe(true); expect(outdoors(LINER.x, DECK.a, LINER.z + 20)).toBe(false); expect(outdoors(LINER.x, DECK.a, LINER.z + HOUSE.aft + 5)).toBe(true) })
})

describe('a hunt on the liner', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  test('starts the Monster in the stokehold and everybody else up in the air at the other end', () => {
    for (let seed = 1; seed < 60; seed++) {
      const m = startMatch(ids, 1, dice(seed * 7919), 'liner'), at = new Map(m.roster.map(([id, place]) => [id, LINER_SPAWNS[place]])), monster = at.get(m.monster!)!
      expect(m.venue).toBe('liner'); expect(monster.y).toBeLessThan(1); expect(new Set(m.roster.map(r => r[1])).size).toBe(ids.length)
      for (const id of ids) if (id !== m.monster) { expect(at.get(id)!.y).toBeGreaterThanOrEqual(DECK.a); expect(apart(monster, at.get(id)!)).toBeGreaterThan(40) }
    }
  })
  test('has a place for a full room', () => { const full = Array.from({ length: 20 }, (_, i) => `p${i}`), m = startMatch(full, 1, dice(4), 'liner'); expect(new Set(m.roster.map(r => r[1])).size).toBe(20); expect(m.left).toBe(180) })
})
