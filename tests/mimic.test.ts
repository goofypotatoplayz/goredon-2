import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { castRay, FLESH, fleshDoor, inFlesh, monsterNav } from '../src/lib/cargoLayout'
import { DEN, doorShut, MIMIC_SHOTS, pickLook, REVEAL, SHED_AT, stranger, type Look } from '../src/lib/mimic'
import { MONSTERS, MonsterBrain, MonsterPack, newMonster, type MonsterState, type Prey } from '../src/lib/monster'
import { VOICE_FRAME, VOICE_RATE } from '../src/lib/voiceCodec'
import { VoiceMemory } from '../src/lib/voiceMemory'

const nav = monsterNav()
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const look = (id: string): Look => ({ id, name: id.toUpperCase(), color: '#ff2233', cosmetic: 'none', outfit: 'none', plushie: false, glow: 0 })
const mimic = (x: number, z: number, more: Partial<MonsterState> = {}): MonsterState => ({ ...newMonster('mimic', nav, dice(4)), x, z, yaw: 0, ...more })
function run(brain: { update: (dt: number, prey: Prey[]) => void }, prey: Prey[], seconds: number, each?: (t: number) => boolean | void) {
  for (let t = 0; t < seconds; t += 1 / 60) { brain.update(1 / 60, prey); if (each?.(t)) return t }
  return seconds
}
/** Someone who trusts people. Keeps a couple of metres behind. */
function follow(brain: MonsterBrain, player: Prey, dt = 1 / 60) {
  const { state } = brain, far = Math.hypot(state.x - player.x, state.z - player.z)
  if (far < 1.9) return
  const next = nav.path(player, state).find(p => Math.hypot(p.x - player.x, p.z - player.z) > 0.05); if (!next) return
  const gap = Math.hypot(next.x - player.x, next.z - player.z), step = Math.min(gap, 2.4 * dt)
  player.x += (next.x - player.x) / gap * step; player.z += (next.z - player.z) / gap * step
}

describe('the act', () => {
  test('waves someone over, talks to them, walks them to the flesh room, and only then comes out', () => {
    for (let seed = 1; seed < 7; seed++) {
      const brain = new MonsterBrain(mimic(0, 4), nav, dice(seed * 31)), player: Prey = { id: 'a', x: 0, z: -3 }, seen: string[] = [], said = new Set<number>()
      const took = run(brain, [player], 120, () => {
        const { mode, x, z } = brain.state
        if (seen.at(-1) !== mode) seen.push(mode)
        if (mode === 'beckon' && Math.hypot(player.x - x, player.z - z) > 2) follow(brain, player)
        if (mode === 'greet') said.add(brain.state.says!)
        if (mode === 'lead' || mode === 'lure') follow(brain, player)
        if (!inFlesh(x, z)) expect(brain.state.skin).toBeTruthy()
        return mode === 'grapple'
      })
      expect(took).toBeLessThan(100); expect(seen).toEqual(['beckon', 'greet', 'lead', 'lure', 'reveal', 'grapple'])
      expect(said.size).toBe(1); expect(brain.state).toMatchObject({ skin: null, target: 'a', grabs: 1 })
      expect(inFlesh(brain.state.x, brain.state.z)).toBe(true); expect(inFlesh(player.x, player.z)).toBe(true); expect(doorShut(brain.state, MONSTERS.mimic.burst)).toBe(true)
    }
  })
  test('gives up on people who will not come, and does not pester them straight after', () => {
    const brain = new MonsterBrain(mimic(0, 4), nav, dice(3)), player: Prey = { id: 'a', x: 0, z: -3 }
    run(brain, [player], 1); expect(brain.state.mode).toBe('beckon')
    expect(run(brain, [player], 30, () => brain.state.mode === 'patrol')).toBeLessThan(17)
    run(brain, [player], 5, () => { expect(brain.state.mode).toBe('patrol') }); expect(brain.state.grabs).toBe(0); expect(brain.state.skin).toBeTruthy()
  })
  test('eats, puts on whoever it ate, and lets the door go again', () => {
    const brain = new MonsterBrain(mimic(DEN.x, DEN.z, { mode: 'reveal', target: 'a' }), nav, dice(3)), player: Prey = { id: 'a', x: DEN.x - 2, z: DEN.z }
    brain.looks = [look('a'), look('b')]
    run(brain, [player], REVEAL + 0.1); expect(brain.state.mode).toBe('grapple')
    player.held = true; run(brain, [player], 1); brain.finish('a'); player.down = true; expect(brain.state.mode).toBe('crush')
    run(brain, [player], MONSTERS.mimic.burst); expect(brain.state.skin).toBeNull(); expect(doorShut(brain.state, MONSTERS.mimic.burst)).toBe(true)
    run(brain, [player], MONSTERS.mimic.leaves - MONSTERS.mimic.burst + 0.1); expect(brain.state).toMatchObject({ mode: 'patrol', skin: { id: 'a' } }); expect(doorShut(brain.state, MONSTERS.mimic.burst)).toBe(false)
    // And walks back out as them
    run(brain, [], 60, () => !inFlesh(brain.state.x, brain.state.z)); expect(inFlesh(brain.state.x, brain.state.z)).toBe(false)
  })
  test('there is no way to fight free of it', () => { expect(MONSTERS.mimic.final).toBe(true); expect(MONSTERS.robot.final).toBeUndefined() })
  test('the others stay out of the flesh room, and leave whoever is locked in there to it', () => {
    const others = MonsterPack.fresh(nav, dice(8)).filter(m => m.kind !== 'mimic'), pack = new MonsterPack([...others, mimic(DEN.x, DEN.z, { mode: 'reveal', target: 'a' })], nav, dice(5))
    Object.assign(pack.of('robot')!.state, { x: DEN.x - 5, z: DEN.z, yaw: Math.PI / 2, mode: 'chase', target: 'a' })
    run(pack, [{ id: 'a', x: DEN.x - 2, z: DEN.z }], REVEAL + 0.2)
    expect(pack.of('mimic')!.state.mode).toBe('grapple'); expect(pack.of('robot')!.state.grabs).toBe(0)
    for (const m of others) { const brain = new MonsterBrain({ ...m, mode: 'patrol', x: FLESH.door.x - 3, z: FLESH.door.z }, nav, dice(6)); run(brain, [], 120, () => { expect(inFlesh(brain.state.x, brain.state.z)).toBe(false) }) }
  })
  test('the shut door stops bullets, and the open one does not', () => {
    const from = new Vector3(FLESH.door.x - 1, 1, FLESH.door.z), along = new Vector3(1, 0, 0)
    expect(castRay(from, along, 6)).toBeGreaterThan(3)
    fleshDoor.gone = false; const shut = castRay(from, along, 6); fleshDoor.gone = true
    expect(shut).toBeLessThan(1.01)
  })
})

describe('shooting it', () => {
  test('one shot takes the skin off, then it comes for whoever fired, and it takes sixty in all from any gun', () => {
    const brain = new MonsterBrain(mimic(0, 8, { yaw: Math.PI }), nav, dice(2)), player: Prey = { id: 'a', x: 0, z: -4 }
    expect(brain.hit('a', 1, player)).toBe(false); expect(brain.state).toMatchObject({ mode: 'reveal', health: MIMIC_SHOTS - 1 }); expect(brain.state.skin).toBeTruthy()
    run(brain, [player], SHED_AT); expect(brain.state.skin).toBeNull()
    run(brain, [player], REVEAL, () => brain.state.mode === 'chase'); expect(brain.state).toMatchObject({ mode: 'chase', target: 'a' })
    for (let i = 2; i < MIMIC_SHOTS; i++) expect(brain.hit('a', 1, player)).toBe(false)
    expect(brain.hit('a', 1, player)).toBe(true); expect(brain.state).toMatchObject({ mode: 'dead', target: 'a' })
  })
  test('nothing hurts it in the flesh room', () => {
    const brain = new MonsterBrain(mimic(DEN.x, DEN.z, { mode: 'lure', target: 'a' }), nav, dice(2))
    for (let i = 0; i < 500; i++) expect(brain.hit('a', 5, DEN)).toBe(false)
    expect(brain.state).toMatchObject({ health: MIMIC_SHOTS, mode: 'lure' }); expect(brain.state.skin).toBeTruthy()
  })
  test('pays anything from 30 to 60 DNA', () => {
    const paid = new Set<number>()
    for (let i = 1; i < 400; i++) { const brain = new MonsterBrain(mimic(0, 0), nav, dice(i * 991)); brain.hit('a', MIMIC_SHOTS, { x: 0, z: 5 }); paid.add(brain.state.reward) }
    expect(Math.min(...paid)).toBeGreaterThanOrEqual(30); expect(Math.min(...paid)).toBeLessThan(35); expect(Math.max(...paid)).toBeLessThanOrEqual(60); expect(Math.max(...paid)).toBeGreaterThan(55)
  })
})

describe('whom it is', () => {
  test('with nobody else about, a made-up person with a name, a colour and clothes of their own', () => {
    const people = Array.from({ length: 200 }, (_, i) => pickLook([look('me')], 'me', dice(i * 77 + 1)))
    expect(people.every(p => p.id === null && p.name.length > 1 && /^#[0-9a-f]{6}$/.test(p.color))).toBe(true)
    for (const key of ['name', 'color', 'cosmetic', 'outfit'] as const) expect(new Set(people.map(p => p[key])).size).toBeGreaterThan(3)
  })
  test('with company, somebody in the room, but never whoever is about to meet it', () => {
    const random = dice(5), all = ['a', 'b', 'c'].map(look), picked = new Set(Array.from({ length: 100 }, () => pickLook(all, 'a', random).id))
    expect([...picked].sort()).toEqual(['b', 'c']); expect(stranger(random).id).toBeNull()
  })
})

describe('what it has heard', () => {
  const frame = (level: number) => Float32Array.from({ length: VOICE_FRAME }, (_, i) => Math.sin(i / 5) * level), frames = (s: number) => Math.ceil(s * VOICE_RATE / VOICE_FRAME)
  const say = (memory: VoiceMemory, id: string, seconds: number, level = 0.2) => { for (let i = 0; i < frames(seconds); i++) memory.hear(id, frame(level)); for (let i = 0; i < frames(0.6); i++) memory.hear(id, frame(0)) }
  test('keeps a few short phrases, ignores coughs and silence, and forgets who it is told to', () => {
    const memory = new VoiceMemory()
    say(memory, 'a', 0.2); say(memory, 'b', 3, 0.001); expect(memory.recall('a')).toBeNull(); expect(memory.recall('b')).toBeNull()
    for (let i = 0; i < 12; i++) say(memory, 'a', 1.2)
    const words = memory.recall('a')!; expect(words.length / VOICE_RATE).toBeGreaterThan(1); expect(words.length / VOICE_RATE).toBeLessThan(3.2)
    expect(Math.max(...words)).toBeLessThanOrEqual(0.81); expect(Math.abs(words[0])).toBeLessThan(0.01); expect(Math.abs(words.at(-1)!)).toBeLessThan(0.01)
    say(memory, 'a', 20); expect(memory.recall('a', () => 0.99)!.length / VOICE_RATE).toBeLessThan(3.2)
    memory.keepOnly(() => false); expect(memory.recall('a')).toBeNull(); expect(memory.size).toBe(0); expect(memory.recall(null)).toBeNull()
  })
})
