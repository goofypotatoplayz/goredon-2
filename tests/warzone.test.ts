import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { NO_MATCH, Referee } from '../src/lib/btm'
import { clutterIn } from '../src/lib/clutter'
import { collideMall, CONTESTED, mallContact, mallFloor, onOffer, spawnsOf, standsNow, VENUE_IDS } from '../src/lib/mall'
import { TOWERS } from '../src/lib/warTowers'
import { BUTTONS, groansBetween, inTrench, inWarzone, letSmoke, shellsBetween, SMOKE, smokeReady, smokeThick, WARZONE, WARZONE_DEEP, WARZONE_SPAWNS, WAYS_UP } from '../src/lib/warzone'

const still = new Vector3(), SHELLS_SEEN = 0.7
/** Walks from one place towards another in short steps, and says where it got to */
function walk(from: Vector3, dx: number, dz: number, metres: number) {
  const at = from.clone()
  for (let i = 0; i < metres / 0.06; i++) { const before = at.clone(); at.x += dx * 0.06; at.z += dz * 0.06; at.y = collideMall(at, before, still.set(0, 0, 0), 1, 0.3) }
  return at
}

/**
 * Everywhere a body can walk to from a place without falling off anything: half a metre at a time, up and down steps and no
 * further. Gives back how many paces it was to the first place that will do, or -1.
 */
function stroll(from: Vector3, height: number, radius: number, enough: (at: Vector3) => boolean, drop = 0.4, near = 200, most = 60000, lowest = -9) {
  const seen = new Set<string>(), key = (v: Vector3) => `${Math.round(v.x * 2)},${Math.round(v.z * 2)},${Math.round(v.y * 2)}`; let edge = [from.clone()], paces = 0; seen.add(key(from))
  while (edge.length && seen.size < most) {
    const next: Vector3[] = []
    for (const here of edge) { if (enough(here)) return paces; for (let d = 0; d < 8; d++) {
      const at = here.clone(), dx = Math.sin(d * Math.PI / 4) * 0.1, dz = Math.cos(d * Math.PI / 4) * 0.1; let fell = false
      for (let i = 0; i < 5; i++) { const before = at.clone(); at.x += dx; at.z += dz; const floor = collideMall(at, before, still.set(0, 0, 0), height, radius); if (floor < at.y - drop) { fell = true; break } at.y = floor }
      const k = key(at); if (fell || at.y < lowest || seen.has(k) || Math.hypot(at.x - from.x, at.z - from.z) > near) continue; seen.add(k); next.push(at)
    } }
    edge = next; paces++
  }
  return -1
}
const street = (at: Vector3) => at.y < 0.1 && at.y > -0.1 && !TOWERS.some(t => Math.abs(at.x - WARZONE.x - t.plan.x) < t.plan.half + 1 && Math.abs(at.z - WARZONE.z - t.plan.z) < t.plan.half + 1)

describe('the war zone', () => {
  test('takes turns with the frontier, the silo and the laboratory, one match each', () => {
    expect([0, 1, 2, 3, 4].map(n => standsNow(n)[CONTESTED].venue)).toEqual(['wildwest', 'silo', 'warzone', 'laboratory', 'wildwest'])
    for (const n of [0, 1, 2, 3, 4, 5]) expect(['wildwest', 'silo', 'warzone', 'laboratory'].filter(v => onOffer(v as 'silo', n)).length).toBe(1)
  })
  test('can be voted for and played when it is its turn, and not when it is not', () => {
    const r = new Referee({ ...NO_MATCH, rounds: 2 }), here = new Map([['a', false], ['b', false]])
    for (const other of ['silo', 'laboratory', 'wildwest'] as const) expect(r.vote('a', other)).toBe(false); expect(r.vote('a', 'warzone')).toBe(true)
    for (let t = 0; t < 12 && r.match.phase === 'waiting'; t++) r.update(1, here)
    expect(r.match.phase).toBe('hunt'); expect(r.match.venue).toBe('warzone')
  })
  test('has somewhere to stand for everybody, with nothing in the way of their heads', () => {
    expect(WARZONE_SPAWNS.length).toBeGreaterThanOrEqual(20 + WARZONE_DEEP - 1)
    for (const [i, s] of WARZONE_SPAWNS.entries()) {
      expect({ i, floor: +(mallFloor(new Vector3(s.x, s.y + 0.4, s.z)) - s.y).toFixed(2) }).toEqual({ i, floor: 0 })
      for (const up of [0.4, 1, 1.7]) expect({ i, up, hit: mallContact(new Vector3(s.x, s.y + up, s.z)) }).toEqual({ i, up, hit: null })
    }
  })
  test('nobody who falls in the trench has to stay there', () => {
    for (const [x, z, yaw] of WAYS_UP) {
      const from = new Vector3(WARZONE.x + x - Math.sin(yaw) * 0.6, 0, WARZONE.z + z - Math.cos(yaw) * 0.6); from.y = mallFloor(from.clone().setY(-1.8))
      expect({ x, deep: from.y < -2 }).toEqual({ x, deep: true })
      // Up them, and then off to whichever side the edge is
      const top = walk(from, Math.sin(yaw), Math.cos(yaw), 3.4), off = [-1, 1].map(side => walk(top, Math.cos(yaw) * side, -Math.sin(yaw) * side, 1.5))
      expect({ x, out: off.some(p => p.y > -0.1 && !inTrench(p.x - WARZONE.x, p.z - WARZONE.z)) }).toEqual({ x, out: true })
    }
  })
  test('everybody who is not the Monster starts up a tower, and no two of them on the same floor of it', () => {
    const up = WARZONE_SPAWNS.slice(WARZONE_DEEP), at = up.map(s => { const t = TOWERS.findIndex(t => { const [x, z] = t.place(0, 0, s.y); return Math.abs(s.x - WARZONE.x - x) < t.plan.half && Math.abs(s.z - WARZONE.z - z) < t.plan.half }); return `${t}:${Math.round(s.y / 3.3)}` })
    expect(at.every(a => !a.startsWith('-1'))).toBe(true); expect(new Set(at).size).toBe(up.length); expect(new Set(at.map(a => a[0])).size).toBe(7); expect(up.every(s => s.y > 3)).toBe(true); for (const s of WARZONE_SPAWNS.slice(0, WARZONE_DEEP)) expect(inTrench(s.x - WARZONE.x, s.z - WARZONE.z)).toBe(true)
  })
  for (const [who, height, radius] of [['somebody', 1.7, 0.3], ['the Monster', 2, 0.5]] as const) test(`${who} can walk down to the street from every floor anybody starts on`, () => {
    for (const s of WARZONE_SPAWNS.slice(WARZONE_DEEP)) expect({ x: s.x, y: s.y, z: s.z, down: stroll(new Vector3(s.x, s.y, s.z), height, radius, street, 0.4, 26) > 0 }).toEqual({ x: s.x, y: s.y, z: s.z, down: true })
  }, 60000)
  test('and can walk all the way up to the top of every tower from outside it', () => {
    for (const t of TOWERS) { const [x, z] = t.place(0, t.plan.half + 1.6, 0), from = new Vector3(WARZONE.x + x, 0, WARZONE.z + z); expect({ tower: t.plan.id, up: stroll(from, 2, 0.5, at => at.y > t.high - 0.1, 0.4, 30) > 0 }).toEqual({ tower: t.plan.id, up: true }) }
  }, 60000)
  test('the Monster can get out of the trench and as far as the door of any of them', () => {
    const s = WARZONE_SPAWNS[0], left = new Set(TOWERS.map(t => t.plan.id)), all = (at: Vector3) => { if (Math.abs(at.y) < 0.1) for (const { plan } of TOWERS) if (Math.hypot(at.x - WARZONE.x - plan.x, at.z - WARZONE.z - plan.z) < plan.half - 0.8) left.delete(plan.id); return !left.size }
    stroll(new Vector3(s.x, s.y, s.z), 2, 0.5, all, 0.4, 130, 400000); expect([...left]).toEqual([])
  }, 120000)
  test('there are three ways from one tower to another that do not go anywhere near the street', () => {
    const over = (from: number, to: number, y: number) => { const s = TOWERS[from], [x, z] = s.place(0, -1.4, y), t = TOWERS[to].plan; return stroll(new Vector3(WARZONE.x + x, y, WARZONE.z + z), 1.7, 0.3, at => Math.hypot(at.x - WARZONE.x - t.x, at.z - WARZONE.z - t.z) < t.half - 1 && at.y > y - 4, 0.4, 40, 60000, y - 4) }
    // Down the girder, over the bridge, and across the step where one of them is holding the other up
    for (const [from, to, floor] of [[5, 1, 5], [1, 2, 4], [2, 3, 6]] as const) expect({ from, there: over(from, to, floor * 3.3) > 0 }).toEqual({ from, there: true });
  }, 30000)
  test('the towers lean, by different amounts, and one of them badly', () => { const lean = TOWERS.map(t => Math.hypot(...t.slid(t.high))).sort((a, b) => b - a); expect(lean[0]).toBeGreaterThan(3.5); expect(lean[6]).toBeGreaterThan(0.3); expect(new Set(TOWERS.map(t => t.plan.floors)).size).toBeGreaterThanOrEqual(4) })
  test('the towers settle at the same moments for everybody', () => { for (const seed of [2, 44, 812]) { const all = groansBetween(seed, 0, 180); expect(all.length).toBeGreaterThanOrEqual(6); expect(groansBetween(seed, 0, 180)).toEqual(all); let seen = 0; for (let t = 0; t < 180; t += SHELLS_SEEN) seen += groansBetween(seed, t, Math.min(180, t + SHELLS_SEEN)).length; expect(seen).toBe(all.length); for (const g of all) expect(g.from).toBeLessThan(TOWERS[g.tower].high) } })
  test('nobody walks off the edge of it', () => { for (let a = 0; a < 6.28; a += 0.4) { const end = walk(new Vector3(8, 0, WARZONE.z - 34), Math.sin(a), Math.cos(a), 190); expect(inWarzone(end.z) && Math.abs(end.x) < WARZONE.east + 1.5 && Math.abs(end.z - WARZONE.z) < WARZONE.south + 1.5).toBe(true) } })
  test('every shell lands outside, and everybody in the match sees the same ones', () => {
    for (const seed of [3, 71, 9001]) {
      const all = shellsBetween(seed, 0, 180); expect(all.length).toBeGreaterThan(12); expect(shellsBetween(seed, 0, 180)).toEqual(all)
      for (const s of all) expect(Math.abs(s.x) > WARZONE.east || Math.abs(s.z) > WARZONE.south).toBe(true)
      let seen = 0; for (let t = 0; t < 180; t += SHELLS_SEEN) seen += shellsBetween(seed, t, Math.min(180, t + SHELLS_SEEN)).length
      expect(seen).toBe(all.length)
    }
  })
  test('the smoke is thick for about six seconds, then gone, and the button needs a rest', () => {
    letSmoke(0, 1000); expect(smokeThick(999)).toBe(0); expect(smokeThick(1000 + 2500)).toBe(1); expect(smokeThick(1000 + SMOKE.lasts * 1000 + 1)).toBe(0); expect(SMOKE.lasts).toBe(6)
    expect(smokeReady(0, 2000)).toBe(false); expect(smokeReady(1, 2000)).toBe(true); expect(smokeReady(0, 1001 + SMOKE.again * 1000)).toBe(true)
  })
  test('both buttons are indoors at a height a hand can get to, and the trench runs between them', () => { for (const { at: [x, y, z] } of BUTTONS) { expect(y).toBeGreaterThan(0.9); expect(y).toBeLessThan(1.6); expect(inTrench(x, z)).toBe(false) } expect(Math.sign(BUTTONS[0].at[2])).toBe(-Math.sign(BUTTONS[1].at[2])) })
})

describe('rubbish to throw about', () => {
  for (const place of [...VENUE_IDS, 'shop'] as const) test(`there is some in the ${place}, lying on something`, () => {
    const all = clutterIn(place); expect(all.length).toBeGreaterThanOrEqual(place === 'shop' ? 4 : 20); expect(new Set(all.map(t => t.id)).size).toBe(all.length)
    for (const t of all) { const floor = mallFloor(new Vector3(t.at[0], t.at[1] + 0.2, t.at[2])); expect({ id: t.id, off: Math.abs(t.at[1] - floor) < 0.2 }).toEqual({ id: t.id, off: true }) }
  })
  test('nobody starts a match standing on top of a brick', () => { for (const t of clutterIn('warzone')) for (const s of spawnsOf('warzone')) expect(Math.hypot(t.at[0] - s.x, t.at[2] - s.z) > 0.6 || Math.abs(t.at[1] - s.y) > 1).toBe(true) })
})
