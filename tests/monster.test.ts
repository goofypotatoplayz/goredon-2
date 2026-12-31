import { describe, expect, test } from 'bun:test'
import { AREAS, areaAt, ceilingAt, centreOf, isSafe, LOCKERS, monsterNav, PROPS, SAFE_DOOR, SPAWN } from '../src/lib/cargoLayout'
import { BULLET_DAMAGE, GUN_STATS, GunHeat, type GunItem } from '../src/lib/guns'
import { angleTo, DEAD_SECONDS, EFFORT_FADE, MONSTER_KINDS, MONSTERS, MonsterBrain, MonsterPack, NECK_LIMIT, newMonster, readMonsters, SPAWN_DISTANCE, type MonsterKind, type MonsterState, type Prey } from '../src/lib/monster'
import { settle } from '../src/lib/monsterGrip'

const nav = monsterNav()
function dice(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647 }
const at = (x: number, z: number, yaw: number, more: Partial<MonsterState> = {}): MonsterState => ({ kind: 'robot', mode: 'patrol', time: 0, x, z, y: 0, yaw, health: 300, max: 300, life: 1, target: null, look: null, grabs: 0, reward: 0, ...more })
function run(brain: { update: (dt: number, prey: Prey[]) => void }, prey: Prey[], seconds: number, each?: (t: number) => boolean | void) {
  for (let t = 0; t < seconds; t += 1 / 60) { brain.update(1 / 60, prey); if (each?.(t)) return t }
  return seconds
}
/** A slow human walk. Nothing that has not seen anyone goes faster. */
const STROLL = 1.25

describe.each([...MONSTER_KINDS])('the %s', kind => {
  const spec = MONSTERS[kind]
  test('starts far from the safe zone, somewhere it can walk out of, with its own range of health', () => {
    const random = dice(5), healths = new Set<number>(), middle = nav.snap(centreOf(AREAS.find(a => a.id === 'hall-centre')!))
    for (let i = 0; i < 300; i++) {
      const m = newMonster(kind, nav, random)
      expect(Math.hypot(m.x - SAFE_DOOR.x, m.z - SAFE_DOOR.z)).toBeGreaterThan(SPAWN_DISTANCE - 0.01)
      expect(m.max).toBeGreaterThanOrEqual(spec.health[0]); expect(m.max).toBeLessThanOrEqual(spec.health[1])
      if (i < 60) expect(nav.path(m, middle).length).toBeGreaterThan(0)
      healths.add(m.max)
    }
    if (!spec.counted) expect(healths.size).toBeGreaterThan(60)
  })
  test('roams slowly for five minutes without entering the safe zone or getting stuck, and only runs once it sees someone', () => {
    const brain = new MonsterBrain(newMonster(kind, nav, dice(3)), nav, dice(8))
    let travelled = 0, fastest = 0, still = 0, worst = 0, { x, y, z } = brain.state
    run(brain, [], 300, () => {
      const step = Math.hypot(brain.state.x - x, brain.state.z - z); travelled += step; fastest = Math.max(fastest, step * 60)
      still = step > 0.001 || Math.abs(brain.state.y - y) > 0.001 ? 0 : still + 1 / 60; worst = Math.max(worst, still)
      x = brain.state.x; y = brain.state.y; z = brain.state.z
      if (isSafe(x, z)) throw new Error('entered the safe zone')
    })
    expect(spec.patrol).toBeLessThan(STROLL); expect(spec.search).toBeLessThan(spec.chase * 0.4); expect(spec.chase).toBeGreaterThan(4.7)
    expect(travelled).toBeGreaterThan(spec.patrol * 120); expect(fastest).toBeLessThan(spec.patrol + 0.05); expect(worst).toBeLessThan(6)
  })
  test('sees someone, runs them down and grabs them once instead of hitting them', () => {
    const brain = new MonsterBrain(at(0, 8, Math.PI, { kind }), nav, dice(1)), player: Prey = { id: 'a', x: 0, z: -3 }
    const took = run(brain, [player], 8, () => brain.state.mode === 'grapple')
    expect(took).toBeLessThan(5); expect(brain.state).toMatchObject({ target: 'a', grabs: 1 })
    player.held = true; run(brain, [player], 20)
    expect(brain.state).toMatchObject({ mode: 'grapple', grabs: 1 })
  })
  test.skipIf(!!spec.final)('is stunned for its own time once shaken off, then hunts again', () => {
    const brain = new MonsterBrain(at(0, 3, Math.PI, { kind, mode: 'grapple', target: 'a', grabs: 1 }), nav, dice(2)), player: Prey = { id: 'a', x: 0, z: 1.5, held: true }
    run(brain, [player], 1); brain.shakenOff('b'); expect(brain.state.mode).toBe('grapple')
    brain.shakenOff('a'); player.held = false
    const { x, z } = brain.state, took = run(brain, [player], 20, () => brain.state.mode !== 'stunned')
    expect(took).toBeCloseTo({ robot: 5, creature: 6, mannequin: 4, mimic: 0 }[kind], 1); expect(brain.state).toMatchObject({ x, z })
    expect(run(brain, [player], 10, () => brain.state.mode === 'grapple')).toBeLessThan(6)
  })
  test('takes a victim who runs out of health, then walks away', () => {
    const brain = new MonsterBrain(at(0, 2, Math.PI, { kind, mode: 'grapple', target: 'a', grabs: 1 }), nav, dice(2)), player: Prey = { id: 'a', x: 0, z: 0, held: true, down: true }
    brain.finish('b'); expect(brain.state.mode).toBe('grapple')
    brain.finish('a'); run(brain, [player], spec.burst)
    expect(brain.state.mode).toBe('crush')
    run(brain, [player], spec.leaves - spec.burst + 0.2); expect(brain.state.mode).toBe('patrol')
  })
  test('pays its own reward when killed, even with someone in its hands, then comes back', () => {
    const random = dice(9), rewards = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const max = Math.round(spec.health[0] + (spec.health[1] - spec.health[0]) * i / 199)
      const brain = new MonsterBrain(at(0, 0, 0, { kind, max, health: 300, mode: 'grapple', target: 'b' }), nav, random)
      expect(brain.shot('a', 100, { x: 0, z: 5 })).toBe(false); expect(brain.state.mode).toBe('grapple')
      expect(brain.shot('a', 200, { x: 0, z: 5 })).toBe(true); expect(brain.state).toMatchObject({ mode: 'dead', target: 'a' })
      rewards.add(brain.state.reward); expect(brain.shot('b', 999, { x: 0, z: 5 })).toBe(false)
    }
    expect(Math.min(...rewards)).toBeGreaterThanOrEqual(spec.reward[0]); expect(Math.max(...rewards)).toBeLessThanOrEqual(spec.reward[1]); expect(rewards.size).toBeGreaterThan(8)
    const brain = new MonsterBrain(at(0, 0, 0, { kind }), nav, random); brain.shot('a', 999, { x: 0, z: 5 }); run(brain, [], DEAD_SECONDS + 1)
    expect(brain.state).toMatchObject({ kind, life: 2, mode: 'patrol' }); expect(brain.state.health).toBeGreaterThanOrEqual(spec.health[0])
  })
  test('lets go of someone who left, or whose game never agreed they were caught', () => {
    const held = () => new MonsterBrain(at(0, 2, Math.PI, { kind, mode: 'grapple', target: 'a', grabs: 1 }), nav, dice(2))
    const gone = held(); gone.update(1 / 60, []); expect(gone.state.mode).toBe('patrol')
    const refused = held(), took = run(refused, [{ id: 'a', x: 0, z: 0 }], 9, () => refused.state.mode !== 'grapple'); expect(took).toBeGreaterThan(2); expect(took).toBeLessThan(3)
  })
  test.skipIf(!!spec.final)('gives a trapped player time to fight free, but not by tapping slowly', () => {
    const struggle = (perSecond: number) => { let effort = 0, t = 0, next = 0; while (effort < 1 && t < 60) { t += 1 / 60; effort = Math.max(0, effort - EFFORT_FADE / 60); if (t >= next) { effort += 1 / spec.presses; next += 1 / perSecond } } return t }
    expect(struggle(5) * spec.drain).toBeLessThan(25); expect(struggle(1) * spec.drain).toBeGreaterThan(100)
    expect(100 / spec.drain).toBeGreaterThanOrEqual(20) // Slow and steady: twenty seconds or more from full health
  })
})

describe('hunting', () => {
  test('turns its body round for a player behind it', () => {
    const brain = new MonsterBrain(at(0, 0, 0), nav, dice(1)), player = { id: 'a', x: 0, z: -5 }
    expect(Math.abs(angleTo(brain.state, player))).toBeGreaterThan(NECK_LIMIT)
    let turned = 0
    const took = run(brain, [player], 5, () => { if (brain.state.mode === 'alert') turned = Math.abs(brain.state.yaw); return brain.state.mode === 'chase' })
    expect(turned).toBeGreaterThan(1.5); expect(took).toBeGreaterThan(0.9); expect(took).toBeLessThan(3)
  })
  test('never gets at anyone in a locker, even when they climb in right in front of it', () => {
    const locker = LOCKERS.find(l => l.area === 'hall-centre')!
    const hide = (from: number, monster: number) => {
      const player: Prey = { id: 'a', x: 0, z: from }, brain = new MonsterBrain(at(0, monster, Math.PI, { mode: 'chase', target: 'a' }), nav, dice(2))
      brain.update(1 / 60, [player]); Object.assign(player, { x: locker.x, z: locker.z, hidden: true }); run(brain, [player], 40, () => brain.state.grabs > 0)
      expect(['patrol', 'search']).toContain(brain.state.mode); return brain.state.grabs
    }
    expect(hide(-6, 11)).toBe(0); expect(hide(locker.z, locker.z + 3)).toBe(0); expect(hide(locker.z, locker.z + 1.5)).toBe(0)
    // Not even halfway through a snatch
    const brain = new MonsterBrain(at(0, locker.z + 1.4, Math.PI, { mode: 'lunge', time: 0.3, target: 'a' }), nav, dice(2)); run(brain, [{ id: 'a', x: 0, z: locker.z, hidden: true }], 2); expect(brain.state.grabs).toBe(0)
  })
  test('slows right down once it has lost sight of someone', () => {
    const brain = new MonsterBrain(at(0, 8, Math.PI, { mode: 'chase', target: 'a' }), nav, dice(4)), player: Prey = { id: 'a', x: 0, z: -6 }
    run(brain, [player], 0.5); Object.assign(player, { x: 25, z: -24 })
    let last = { ...brain.state }, fastest = 0, lost = 0
    run(brain, [player], 12, () => { const step = Math.hypot(brain.state.x - last.x, brain.state.z - last.z) * 60; if ((lost += 1 / 60) > 3) fastest = Math.max(fastest, step); last = { ...brain.state } })
    expect(fastest).toBeLessThan(MONSTERS.robot.search * 1.35)
  })
  test('gives up on a player who reaches the safe zone and leaves', () => {
    const brain = new MonsterBrain(at(0.8, 28, 0, { mode: 'chase', target: 'a' }), nav, dice(2)); run(brain, [{ id: 'a', x: SPAWN.x, z: SPAWN.z }], 14)
    expect(['patrol', 'search']).toContain(brain.state.mode); expect(Math.hypot(brain.state.x - SAFE_DOOR.x, brain.state.z - SAFE_DOOR.z)).toBeGreaterThan(15)
  })
})

describe('climbing', () => {
  const container = PROPS.find(p => p.kind === 'container')!, top = container.h
  test.each([...MONSTER_KINDS])('the %s climbs up after someone out of reach, hand over hand, and takes them', kind => {
    const brain = new MonsterBrain(at(container.x, container.z - 7, 0, { kind }), nav, dice(3)), player: Prey = { id: 'a', x: container.x, z: container.z, y: top }
    Object.assign(brain.state, nav.snap(brain.state), { mode: 'chase', target: 'a' })
    let last = 0, jump = 0, highest = 0
    const took = run(brain, [player], 20, () => { jump = Math.max(jump, brain.state.y - last); last = brain.state.y; highest = Math.max(highest, last); return brain.state.mode === 'grapple' })
    expect(took).toBeLessThan(12); expect(highest).toBeGreaterThan(0.2); expect(jump).toBeLessThan(MONSTERS[kind].climb / 60 + 0.001)
  })
  test('one that is up on something comes back down, falling rather than floating', () => {
    const spot = nav.perch(dice(7))!, brain = new MonsterBrain(at(spot.x, spot.z, 0, { y: spot.y }), nav, dice(3))
    run(brain, [], 2); expect(brain.state.y).toBeGreaterThan(-0.01)
    const dead = new MonsterBrain(at(0, 0, 0, { y: 2, mode: 'dead' }), nav, dice(3)); run(dead, [], 0.4); expect(dead.state.y).toBeGreaterThan(0.5); run(dead, [], 0.6); expect(dead.state.y).toBe(0)
  })
  test('left alone, all but the one pretending to be a person end up on top of things now and then, never inside them', () => {
    for (const kind of MONSTER_KINDS.filter(k => k !== 'mimic')) {
      const brain = new MonsterBrain(newMonster(kind, nav, dice(3)), nav, dice(11)); let high = 0, hanging = 0
      run(brain, [], 420, () => { const { x, y, z } = brain.state; if (y > 0.4) high += 1 / 60; if (y > 0.05 && Math.abs(y - nav.ground({ x, z }, y)) > 0.05) hanging += 1 / 60; expect(isSafe(x, z)).toBe(false) })
      expect(high).toBeGreaterThan(2); expect(hanging).toBeLessThan(high + 20)
    }
  })
  test('nothing climbs a locker', () => { for (const l of LOCKERS) expect(nav.ground(l, 3)).toBe(0) })
})

describe('the pack', () => {
  test('is one of each, spread out', () => {
    for (let seed = 1; seed < 40; seed++) {
      const all = MonsterPack.fresh(nav, dice(seed * 77)); expect(all.map(m => m.kind)).toEqual([...MONSTER_KINDS])
      for (const a of all) for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(8)
    }
  })
  test('never grabs one player twice at once, and all of them leave whoever just got away alone', () => {
    const chasing = MONSTER_KINDS.map((kind, i) => at(-0.8 + i * 0.8, 3, Math.PI, { kind, mode: 'chase', target: 'a' })), pack = new MonsterPack(chasing, nav, dice(6)), player: Prey = { id: 'a', x: 0, z: 0 }
    const holders = () => pack.states.filter(s => s.mode === 'grapple')
    run(pack, [player], 5, () => holders().length > 0); player.held = true
    run(pack, [player], 10, () => { expect(holders().length).toBe(1) })
    const holder = holders()[0].kind as MonsterKind; pack.of(holder)!.shakenOff('a'); player.held = false
    const free = run(pack, [player], 20, () => { expect(pack.states.some(s => s.mode === 'chase' && pack.of(holder)!.state.mode === 'stunned' && s.time > 0.1)).toBe(false); return holders().length > 0 })
    expect(free).toBeGreaterThan(MONSTERS[holder].stun)
  })
  test('messages from other games are checked', () => {
    const good = MONSTER_KINDS.map(kind => at(1, 2, 3, { kind }))
    expect(readMonsters([...good].reverse())?.map(m => m.kind)).toEqual([...MONSTER_KINDS])
    const but = (index: number, more: object) => good.map((m, i) => i === index ? { ...m, ...more } : m)
    for (const bad of [null, {}, [], good.slice(1), [good[0], good[0], good[1], good[2]], but(0, { mode: 'fly' }), but(1, { x: NaN }), but(2, { health: 'lots' }), but(1, { y: NaN })]) expect(readMonsters(bad)).toBeNull()
    expect(readMonsters(but(1, { health: 1e9, reward: 1e9 }))![1]).toMatchObject({ health: MONSTERS.creature.health[1], reward: 40, y: 0 })
    expect(readMonsters(but(1, { y: 1e9 }))![1].y).toBe(8)
    // Only one of them wears anybody, and only in clothes that exist
    const worn = readMonsters(but(3, { skin: { id: 'x'.repeat(99), name: ' A very very very long name indeed ', color: 'url(evil)', cosmetic: 'crown of lies', outfit: 7, plushie: 'yes', glow: 1e9 }, says: 99 }))!
    expect(worn[3]).toMatchObject({ says: 2, skin: { color: '#05cdff', cosmetic: 'none', outfit: 'none', plushie: false, glow: 1 } }); expect(worn[3].skin!.name.length).toBeLessThanOrEqual(24); expect(worn[3].skin!.id!.length).toBe(64)
    expect(readMonsters(but(0, { skin: { name: 'Robot' } }))![0].skin).toBeUndefined(); expect(readMonsters(but(3, { skin: 'nobody' }))![3].skin).toBeNull()
  })
  test('there is room to be caught anywhere, without a monster ever standing in the safe zone', () => {
    const random = dice(12)
    for (let i = 0; i < 400; i++) {
      const spot = i < 40 ? { x: SAFE_DOOR.x + (random() - 0.5) * 2, z: SAFE_DOOR.z - 0.6 - random() } : nav.randomSpot(random), hold = settle(spot, [random() * 6.28, random() * 6.28])
      const stand = { x: hold.x + Math.sin(hold.yaw) * 1.2, z: hold.z + Math.cos(hold.yaw) * 1.2 }
      expect(isSafe(stand.x, stand.z)).toBe(false); expect(ceilingAt(stand.x, stand.z)).toBeGreaterThan(0); expect(areaAt(hold.x, hold.z)).toBeDefined()
      expect(Math.hypot(hold.x - spot.x, hold.z - spot.z)).toBeLessThan(1.35)
    }
  })
})

describe('guns', () => {
  test('hit for less than the 12 they used to', () => { expect(BULLET_DAMAGE).toBe(8) })
  const empty = (gun: GunItem) => { const heat = new GunHeat(); let shots = 0, t = 0; while (!heat.status(gun).locked) { shots += heat.update(1 / 60, gun); t += 1 / 60 } return { heat, shots, t } }
  const cool = (heat: GunHeat, gun: GunItem) => { let t = 0; while (heat.status(gun).locked) { expect(heat.update(1 / 60, gun === 'gun-rapid' ? null : null)).toBe(0); t += 1 / 60 } return t }
  test('standard guns fire for 15 seconds, then cool for 15', () => {
    for (const gun of ['gun-carbine', 'gun-shotgrip'] as const) {
      const { heat, shots, t } = empty(gun)
      expect(t).toBeCloseTo(15, 1); expect(shots).toBe(GUN_STATS[gun].rate * GUN_STATS[gun].fire); expect(cool(heat, gun)).toBeCloseTo(15, 1)
    }
  })
  test('the rapid gun fires much faster for 5 seconds, then cools for 10', () => {
    const { heat, shots, t } = empty('gun-rapid')
    expect(t).toBeCloseTo(5, 1); expect(shots / t).toBeGreaterThan(GUN_STATS['gun-carbine'].rate * 3); expect(cool(heat, 'gun-rapid')).toBeCloseTo(10, 1)
  })
  test('an overheated gun stays silent while the trigger is held, and one put away keeps cooling', () => {
    const { heat } = empty('gun-rapid')
    let t = 0, shots = 0; while (heat.status('gun-rapid').locked) { shots += heat.update(1 / 60, 'gun-rapid'); t += 1 / 60 }
    expect(shots).toBe(0); expect(t).toBeCloseTo(10, 1)
    const other = empty('gun-rapid').heat; for (let i = 0; i < 601; i++) other.update(1 / 60, 'gun-carbine')
    expect(other.status('gun-rapid').locked).toBe(false)
  })
  test('tapping the trigger cannot beat the fire rate', () => {
    const heat = new GunHeat(); let shots = 0
    for (let i = 0; i < 600; i++) shots += heat.update(1 / 60, i % 2 ? 'gun-carbine' : null)
    expect(shots).toBeLessThanOrEqual(41)
  })
})
