import { afterEach, describe, expect, test } from 'bun:test'
import { areaAt, LOCKERS, monsterNav, SAFE_DOOR, WALLS } from '../src/lib/cargoLayout'
import { ATLAS, BODIES, MARKS, SCRIPT, STORY, type MarkId } from '../src/lib/cargoStory'
import { readComfort } from '../src/lib/comfort'
import { GUN_STATS, GUNS } from '../src/lib/guns'
import { buzz, connectHaptics } from '../src/lib/haptics'
import { MONSTER_KINDS, MONSTERS, MonsterBrain, MonsterPack, newMonster, worth, type MonsterState } from '../src/lib/monster'
import { readMonsterNews } from '../src/lib/multiplayer'
import { PACE } from '../src/lib/pace'
import { drawBed, MACHINES, nextEvent, type Bed } from '../src/lib/soundscape'
import { changedKnobs, FEEL, KNOBS, loadTuning, resetTuning, tuningText } from '../src/lib/tuning'

const nav = monsterNav()
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

describe('what it is all worth', () => {
  test.each([...MONSTER_KINDS])('a tougher %s always pays more than a much weaker one', kind => {
    // One counted in bullets always takes the same number, so its pay is luck
    if (MONSTERS[kind].counted) return
    const { health: [weak, tough], reward: [least, most] } = MONSTERS[kind], random = dice(4)
    for (let i = 0; i < 200; i++) {
      const low = worth({ kind, max: weak + (tough - weak) * 0.2 }, random), high = worth({ kind, max: weak + (tough - weak) * 0.8 }, random)
      expect(high).toBeGreaterThan(low); expect(low).toBeGreaterThanOrEqual(least); expect(high).toBeLessThanOrEqual(most)
    }
  })
  test('no gun is better than another at everything', () => {
    const merits = (gun: typeof GUNS[number]) => { const g = GUN_STATS[gun]; return [g.damage, g.rate * g.damage, g.fire, -g.noise, -g.cooldown] }
    for (const one of GUNS) for (const other of GUNS) if (one !== other) expect(merits(one).some((m, i) => m > merits(other)[i])).toBe(true)
  })
})

describe('pacing', () => {
  const state = (more: Partial<MonsterState>): MonsterState => ({ ...newMonster('robot', nav, dice(3)), ...more })
  test('everything backs off after someone gets away, and comes looking when it has been quiet too long', () => {
    const pack = new MonsterPack(MonsterPack.fresh(nav, dice(2)), nav, dice(5)), player = { id: 'a', x: 0, z: 0, spared: true }
    pack.brains[0].state.mode = 'grapple'; pack.brains[0].state.target = 'a'
    pack.update(1 / 60, [{ ...player, held: true }]); pack.brains[0].shakenOff('a'); pack.update(1 / 60, [player])
    expect(pack.pace.rest).toBeCloseTo(PACE.breather, 0)
    for (let t = 0; t < PACE.breather + 1; t += 1 / 30) pack.update(1 / 30, [])
    expect(pack.pace.rest).toBe(0)
    for (let t = 0; t < PACE.tooQuiet; t += 1 / 30) pack.update(1 / 30, [])
    expect(pack.pace.quiet).toBeGreaterThan(PACE.tooQuiet * 0.9)
  })
  test('a loud gun turns heads that a quiet one does not', () => {
    const { x, z } = nav.snap({ x: 0, z: 8 }), shot = nav.snap({ x: 0, z: -26 }), gap = Math.hypot(shot.x - x, shot.z - z)
    const [quiet, loud] = [GUN_STATS['gun-carbine'].noise, GUN_STATS['gun-shotgrip'].noise]
    expect(gap).toBeGreaterThan(quiet); expect(gap).toBeLessThan(loud)
    const heard = (carries: number) => { const brain = new MonsterBrain(state({ x, z, mode: 'patrol' }), nav, dice(1)); brain.hear(shot, carries); return brain.state.mode }
    expect(heard(quiet)).toBe('patrol'); expect(heard(loud)).toBe('search')
  })
  test('how far a noise carries is checked when it comes from another game', () => {
    const news = (carries: unknown) => readMonsterNews({ noise: { x: 1, z: 2, carries } })
    expect(news(48)).toEqual({ noise: { x: 1, z: 2, carries: 48 } })
    for (const bad of [-1, 1e6, NaN, 'far']) expect(news(bad)).toEqual({ noise: { x: 1, z: 2 } })
  })
})

describe('haptics', () => {
  test('a footstep never cuts off gunfire, each hand is its own, and a missing motor is harmless', () => {
    const felt: string[] = [], pad = (handedness: string) => ({ handedness, gamepad: { hapticActuators: [{ pulse: async (level: number) => { felt.push(`${handedness} ${level}`) } }] } })
    connectHaptics(() => [pad('left'), pad('right'), { handedness: 'none', gamepad: null }])
    buzz('right', 0.75, 80, 1000); buzz('both', 0.12, 40, 1020); buzz('right', 0.9, 40, 1040); buzz('right', 0.12, 40, 1200)
    expect(felt).toEqual(['right 0.75', 'left 0.12', 'right 0.9', 'right 0.12'])
    connectHaptics(() => [])
  })
  test('unreadable comfort settings fall back', () => {
    const usual = { shake: 1, haptics: 1, tunnel: true }
    expect(readComfort('{"shake":0.5,"haptics":7,"tunnel":false}', usual)).toEqual({ shake: 0.5, haptics: 1, tunnel: false })
    for (const bad of [null, '', 'null', '{oops']) expect(readComfort(bad, usual)).toEqual(usual)
  })
})

describe('the tuning panel', () => {
  afterEach(() => { resetTuning() })
  test('every number can be changed, written out and put back', () => {
    expect(new Set(KNOBS.map(k => k.id)).size).toBe(KNOBS.length)
    for (const k of KNOBS) { expect(k.standard).toBeGreaterThanOrEqual(k.min); expect(k.standard).toBeLessThanOrEqual(k.max); expect(k.max).toBeGreaterThan(k.min) }
    loadTuning(JSON.stringify({ 'FEEL.haptics.recoil': 0.4, 'MONSTERS.robot.chase': 1e9, 'PACE.breather': 'soon', nothing: 3 }))
    expect(FEEL.haptics.recoil).toBe(0.4); expect(MONSTERS.robot.chase).toBe(KNOBS.find(k => k.id === 'MONSTERS.robot.chase')!.max)
    expect(changedKnobs().length).toBe(2); expect(tuningText()).toContain('FEEL.haptics.recoil = 0.4 // was 0.75')
    resetTuning(); expect(changedKnobs()).toEqual([])
    loadTuning('{broken'); loadTuning(null); expect(changedKnobs()).toEqual([])
  })
})

describe('the sound of the place', () => {
  test('machine beds loop without a click, and never clip', () => {
    for (const bed of ['room', 'engine', 'fans', 'plasma', 'thruster', 'spark', 'lava', 'surf', 'wind'] as Bed[]) {
      const wave = drawBed(bed, 8000, dice(7)); let most = 0, step = 0
      for (let i = 0; i < wave.length; i++) { most = Math.max(most, Math.abs(wave[i])); if (i) step = Math.max(step, Math.abs(wave[i] - wave[i - 1])) }
      expect(most).toBeLessThanOrEqual(1); expect(most).toBeGreaterThan(0.05)
      expect(Math.abs(wave[0] - wave[wave.length - 1])).toBeLessThanOrEqual(step)
    }
  })
  test('the same noise is never heard twice running, and every level has something humming', () => {
    const events = [[4, 'creak'], [1, 'slam'], [2, 'drip']] as const, random = dice(3), heard = new Set<string>()
    let last: string | null = null
    for (let i = 0; i < 300; i++) { const next: string = nextEvent(events, last, random); expect(next).not.toBe(last!); heard.add(next); last = next }
    expect(heard.size).toBe(3)
    for (const level of Object.values(MACHINES)) expect(level.length).toBeGreaterThan(0)
  })
})

describe('what the crew left behind', () => {
  test('every mark is on a solid wall inside the ship, clear of lockers', () => {
    expect(STORY.length).toBeGreaterThan(48)
    for (const [mark, id, , y] of SCRIPT) expect(`${mark} in ${id}: ${STORY.some(p => p.mark === mark && p.y === y)}`).toBe(`${mark} in ${id}: true`) // None were dropped for want of a wall
    for (const p of STORY) {
      if (!p.nx && !p.nz) { expect(areaAt(p.x, p.z)).toBeDefined(); continue }
      expect(areaAt(p.x + p.nx * 0.3, p.z + p.nz * 0.3)).toBeDefined()
      expect(WALLS.some(w => !w.glass && w.bottom === 0 && w.nx === p.nx && w.nz === p.nz && Math.abs((p.x - w.a.x) * w.nx + (p.z - w.a.z) * w.nz) < 0.01 && Math.hypot(p.x - (w.a.x + w.b.x) / 2, p.z - (w.a.z + w.b.z) / 2) + MARKS[p.mark].w / 2 <= w.length / 2 + 0.01)).toBe(true)
      expect(p.y - MARKS[p.mark].h / 2).toBeGreaterThan(0)
    }
  })
  test('no two marks are painted over each other', () => {
    const walls = STORY.filter(p => p.nx || p.nz), clashes: string[] = []
    walls.forEach((a, i) => walls.slice(i + 1).forEach(b => {
      if (a.nx !== b.nx || a.nz !== b.nz || Math.abs((a.x - b.x) * a.nx + (a.z - b.z) * a.nz) > 0.05) return
      const along = Math.abs((a.x - b.x) * a.nz - (a.z - b.z) * a.nx)
      if (along < (MARKS[a.mark].w + MARKS[b.mark].w) / 2 - 0.1 && Math.abs(a.y - b.y) < (MARKS[a.mark].h + MARKS[b.mark].h) / 2 - 0.1) clashes.push(`${a.mark}/${b.mark}`)
    }))
    expect(clashes).toEqual([])
  })
  test('the paint sheet has room for each of them', () => {
    const all = Object.values(ATLAS.places)
    all.forEach((a, i) => { expect(a.x + a.w).toBeLessThanOrEqual(ATLAS.width); expect(a.y + a.h).toBeLessThanOrEqual(ATLAS.height); all.slice(i + 1).forEach(b => expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false)) })
    for (const id of Object.keys(MARKS) as MarkId[]) expect(ATLAS.places[id]).toBeDefined()
  })
  test('bodies lie inside, away from the gate and out of the way of locker doors', () => {
    for (const body of BODIES) {
      expect(areaAt(body.x, body.z)).toBeDefined(); expect(Math.hypot(body.x - SAFE_DOOR.x, body.z - SAFE_DOOR.z)).toBeGreaterThan(5)
      expect(LOCKERS.some(l => Math.hypot(l.x - body.x, l.z - body.z) < 0.6)).toBe(false)
    }
  })
})
