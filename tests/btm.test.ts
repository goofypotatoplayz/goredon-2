import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { armsLeft, BTM_REWARD, curlOf, HUNT_SECONDS, isTorn, LEAST_HOOKED, NO_MATCH, owed, pingAt, PULL, pullOn, readHunt, readMatch, readMaul, readTornOff, Referee, sees, standing, startMatch, tear, Victim, type Maul } from '../src/lib/btm'
import { apart, collideMall, deckUnder, isWaiting, MALL, mallBlocks, mallContact, mallFloor, mallPlanes, mallProps, SHOPS, SPAWNS, spreadOut, WAITING, waitingBlocks, waitingPlanes, waitingProps, waitingSpot } from '../src/lib/mall'
import { voiceKind } from '../src/lib/mallRun'
import { BEND, BENDS } from '../src/lib/voice'
import baked from '../src/lib/bakedLight.json'
import { layFaces, layoutPrint, SHEETS } from '../src/lib/mallFaces'
import { monsterParts, statueParts } from '../src/lib/peanut'

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const settle = (x: number, y: number, z: number, height = 1, radius = 0.3) => { const at = new Vector3(x, y, z), before = at.clone(); collideMall(at, before, new Vector3(), height, radius); return at.distanceTo(before) }

/** Walks everywhere somebody can get to without jumping, half a metre at a time */
function wander(from: { x: number; y: number; z: number }, height: number, radius: number) {
  const STEP = 0.5, key = (x: number, y: number, z: number) => `${Math.round(x / STEP)},${Math.round(z / STEP)},${y > MALL.upper - 0.6 ? 1 : 0}`
  const seen = new Set([key(from.x, from.y, from.z)]), queue = [new Vector3(from.x, from.y, from.z)], still = new Vector3()
  while (queue.length) {
    const at = queue.pop()!
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const to = at.clone(), aim = { x: at.x + dx, z: at.z + dz }
      for (let i = 0; i < 5; i++) { const before = to.clone(); to.x += dx / 5; to.z += dz / 5; to.y = collideMall(to, before, still.set(0, 0, 0), height, radius) }
      // Stopped by something, or fell off the edge
      if (Math.hypot(to.x - aim.x, to.z - aim.z) > 0.08 || at.y - to.y > 0.5) continue
      const k = key(to.x, to.y, to.z)
      if (!seen.has(k)) { seen.add(k); queue.push(to) }
    }
  }
  return (x: number, y: number, z: number) => [-1, 0, 1].some(i => [-1, 0, 1].some(j => seen.has(key(x + i * STEP, y, z + j * STEP))))
}

describe('the abandoned mall', () => {
  test('has two decks of shops, and nobody starts inside anything', () => {
    expect(SHOPS.filter(s => s.upper).length).toBe(28); expect(SHOPS.filter(s => !s.upper).length).toBe(28)
    for (const s of SPAWNS) { expect(settle(s.x, s.y, s.z)).toBeLessThan(0.01); expect(settle(s.x, s.y, s.z, 2, 0.5)).toBeLessThan(0.01); expect(mallFloor(new Vector3(s.x, s.y, s.z))).toBeCloseTo(s.y, 5) }
    for (let i = 0; i < 20; i++) { const s = waitingSpot(i); expect(settle(s.x, s.y, s.z)).toBeLessThan(0.01); expect(isWaiting(s.z)).toBe(true) }
  })
  // Walks the whole building, so a busy machine is given longer than the usual five seconds
  for (const [who, height, radius] of [['a player', 1, 0.3], ['the Monster', 2, 0.5]] as const) test(`lets ${who} walk to every shop on both decks`, () => {
    const reached = wander(SPAWNS[SPAWNS.length - 4], height, radius)
    SPAWNS.forEach(s => expect({ at: s, reached: reached(s.x, s.y, s.z), radius }).toEqual({ at: s, reached: true, radius }))
  }, 30_000)
  test('keeps everybody in, up, and out of the walls', () => {
    const random = dice(5)
    for (let i = 0; i < 400; i++) {
      const at = new Vector3(SPAWNS[i % SPAWNS.length].x, SPAWNS[i % SPAWNS.length].y, SPAWNS[i % SPAWNS.length].z), speed = new Vector3(random() - 0.5, 0, random() - 0.5).setLength(9)
      for (let step = 0; step < 60; step++) { const before = at.clone(); at.addScaledVector(speed, 1 / 60); speed.y -= 9.81 / 60; const floor = collideMall(at, before, speed, 1); if (at.y < floor) { at.y = floor; speed.y = 0 } }
      expect(Math.abs(at.x)).toBeLessThan(MALL.x); expect(Math.abs(at.z)).toBeLessThan(MALL.z); expect(at.y).toBeGreaterThanOrEqual(0)
    }
    expect(mallContact(new Vector3(0, 0.05, 22))?.y).toBe(1); expect(mallContact(new Vector3(13.5, MALL.upper + 0.05, 0))?.y).toBe(1); expect(mallContact(new Vector3(0, 2.5, 22))).toBeNull()
    expect(mallContact(new Vector3(WAITING.x, 0.05, WAITING.z))?.y).toBe(1)
    expect(mallBlocks.every(b => b.top > b.bottom && b.hx > 0 && b.hz > 0) && waitingBlocks.every(b => b.top > b.bottom)).toBe(true)
  })
  test('blood lands on the deck it was spilled on', () => {
    expect(deckUnder(13.5, MALL.upper + 0.4, 0)).toBe(MALL.upper); expect(deckUnder(13.5, 3, 0)).toBe(0); expect(deckUnder(3, MALL.upper + 0.4, 3)).toBe(0)
  })
  test('spreads people out as far as they will go', () => {
    const far = SPAWNS.map(a => SPAWNS.map(b => apart(a, b))), least = (places: number[]) => Math.min(...places.flatMap((a, i) => places.slice(i + 1).map(b => far[a][b])))
    const farthest = Math.max(...far.flat())
    for (let seed = 1; seed < 12; seed++) {
      expect(least(spreadOut(2, dice(seed * 77)))).toBeCloseTo(farthest, 5)
      for (const count of [3, 4, 6, 10, 20]) {
        const places = spreadOut(count, dice(seed * 31)), random = dice(seed)
        expect(new Set(places).size).toBe(count)
        for (let i = 0; i < 30; i++) expect(least(places)).toBeGreaterThanOrEqual(least([...SPAWNS.keys()].sort(() => random() - 0.5).slice(0, count)) - 1e-9)
      }
    }
    expect(new Set(Array.from({ length: 30 }, (_, i) => spreadOut(2, dice(i * 991 + 7)).join())).size).toBeGreaterThan(2)
  })
})

describe('light worked out in advance', () => {
  // When one of these fails, something was moved without running scripts/bake-mall.ts afterwards
  for (const [name, blocks, planes, props] of [['mall', mallBlocks, mallPlanes, mallProps], ['beach', waitingBlocks, waitingPlanes, waitingProps]] as const) test(`belongs to the ${name} as it stands`, () => {
    expect(layoutPrint(layFaces(blocks, planes, SHEETS[name]))).toBe(baked[name].print); expect(baked[name].props.length % props.length).toBe(0)
  })
  test('covers every corner of the statue', async () => {
    const corners = statueParts().reduce((n, part) => n + part.shape.getAttribute('position').count, 0)
    expect((await Bun.file('public/textures/btm/statue-light.bin').arrayBuffer()).byteLength).toBe(corners * 3 + 4)
  })
  test('Mr. Peanut is all there, and none of it is nonsense', () => {
    for (const [name, parts] of Object.entries(monsterParts())) {
      expect({ name, parts: parts.length > 0 }).toEqual({ name, parts: true })
      for (const { shape } of parts) for (const kind of ['position', 'normal']) expect({ name, kind, sound: (shape.getAttribute(kind).array as Float32Array).every(Number.isFinite) }).toEqual({ name, kind, sound: true })
    }
  })
})

describe('be the monster', () => {
  const here = (ids: string[], dead: string[] = []) => new Map(ids.map(id => [id, dead.includes(id)]))
  const begin = (ids: string[], seed = 3) => { const r = new Referee(); r.start(ids, 1000, dice(seed)); return r }
  test('makes exactly one player the Monster, and not always the same one', () => {
    const picked = new Set<string>()
    for (let seed = 1; seed < 80; seed++) { const m = startMatch(['a', 'b', 'c', 'd'], 1, dice(seed * 7919)); expect(['a', 'b', 'c', 'd']).toContain(m.monster!); expect(standing(m).length).toBe(3); expect(new Set(m.roster.map(r => r[1])).size).toBe(4); picked.add(m.monster!) }
    expect(picked.size).toBe(4)
  })
  test('pays survivors who last three minutes, and nobody who did not', () => {
    // Four of them: down to one, the clock is another matter (tests/guard.test.ts)
    const all = ['a', 'b', 'c', 'd'], r = begin(all), [one, two] = standing(r.match)
    r.update(10, here(all)); r.update(1, here(all, [one])); expect(r.match.phase).toBe('hunt'); expect(r.match.dead).toEqual([one])
    r.update(168, here(all, [one])); expect(r.match.phase).toBe('hunt')
    r.update(1.1, here(all, [one])); expect(r.match).toMatchObject({ phase: 'over', winner: 'survivors' })
    expect([owed(r.match, one), owed(r.match, two), owed(r.match, r.match.monster!), owed(r.match, 'stranger')]).toEqual([0, BTM_REWARD, 0, 0])
    r.update(9, here(all)); expect(r.match.phase).toBe('waiting'); expect(r.start(all, 1000)).toBe(true); expect(r.match.n).toBeGreaterThan(1000)
  })
  test('pays the Monster for wiping everybody out', () => {
    const r = begin(['a', 'b', 'c']), food = standing(r.match), all = ['a', 'b', 'c']
    r.update(1, here(all, food.slice(0, 1))); r.update(1, here(all, food))
    expect(r.match).toMatchObject({ phase: 'over', winner: 'monster' }); expect(owed(r.match, r.match.monster!)).toBe(BTM_REWARD); expect(food.map(id => owed(r.match, id))).toEqual([0, 0])
  })
  test('cannot be farmed by leaving, or by playing alone', () => {
    const quit = begin(['a', 'b']), left = standing(quit.match)
    for (let i = 0; i < 6; i++) quit.update(1, here(left))
    expect(quit.match).toMatchObject({ phase: 'over', winner: 'nobody' }); expect(owed(quit.match, left[0])).toBe(0)
    const bored = begin(['a', 'b'])
    for (let i = 0; i < 6; i++) bored.update(1, here([bored.match.monster!]))
    expect(bored.match.winner).toBe('nobody')
    const alone = begin(['a']); alone.update(HUNT_SECONDS + 1, here(['a'])); expect(alone.match.winner).toBe('nobody'); expect(owed(alone.match, 'a')).toBe(0)
    // A moment's bad connection is not leaving
    const blip = begin(['a', 'b']); blip.update(3, here(['a'])); blip.update(1, here(['a', 'b'])); blip.update(3, here(['a'])); expect(blip.match.phase).toBe('hunt')
  })
  test('cannot be started twice, and whoever takes over carries on', () => {
    const r = begin(['a', 'b', 'c']); expect(r.start(['a', 'b'], 5000)).toBe(false)
    r.update(50, here(['a', 'b', 'c'])); const next = new Referee(readMatch(JSON.parse(JSON.stringify(r.match)))!); next.update(1, here(['a', 'b', 'c']))
    expect(next.match.left).toBeCloseTo(129, 5); expect(next.match.monster).toBe(r.match.monster)
  })
  test('pings everybody every thirty seconds', () => {
    expect(pingAt(180).showing).toBe(false); expect(pingAt(151).showing).toBe(false); expect(pingAt(150)).toMatchObject({ n: 1, showing: true }); expect(pingAt(143).showing).toBe(false); expect(pingAt(120).n).toBe(2); expect(pingAt(29.9)).toMatchObject({ n: 5, showing: true }); expect(pingAt(160).next).toBe(10)
  })
})

describe('being pulled apart', () => {
  const maul = (n: number, act: Maul['act'], limb: Maul['limb'] = 'left-arm', hand: 0 | 1 = 0, strain = 1): Maul => ({ n, match: 1, act, limb, hand, strain })
  /** Holds on to something for so long, the way the Monster's game does, and then pulls */
  const pull = (v: Victim, limb: Exclude<Maul['limb'], 'mouth'>, start: number, seconds: number = PULL[limb], n = start * 10 + 1) => {
    for (let t = 0; t < seconds * 1000; t += 120) v.take(maul(n++, 'hold', limb, 0, t / 1000 / PULL[limb]), start + t, 1)
    return v.take(maul(n, 'tear', limb), start + seconds * 1000, 1)
  }
  test('an arm stretches for a while before it comes off, and then there is time to run', () => {
    const v = new Victim()
    expect(v.take(maul(1, 'tear'), 0, 1)).toBe('nothing'); expect(v.take(maul(2, 'hold'), 0, 1)).toBe('held'); expect(v.take(maul(3, 'tear'), 600, 1)).toBe('nothing')
    expect(pull(v, 'left-arm', 5000, PULL['left-arm'] / 3)).toBe('nothing'); expect(v.torn).toBe(0); expect(v.health).toBe(100)
    expect(pull(v, 'left-arm', 10000)).toBe('torn')
    expect(isTorn(v.torn, 'left-arm')).toBe(true); expect(armsLeft(v.torn)).toBe(1); expect(v.health).toBe(78); expect(v.held(10001 + PULL['left-arm'] * 1000)).toBe(false)
    expect(v.take(maul(1e6, 'hold', 'right-arm'), 10800 + PULL['left-arm'] * 1000, 1)).toBe('nothing'); expect(pull(v, 'left-arm', 200000)).toBe('nothing')
    expect(pull(v, 'right-arm', 300000)).toBe('torn'); expect(armsLeft(v.torn)).toBe(0); expect(v.dead).toBe(false)
  })
  test('nothing stretches faster than two hands could do it, whatever the other game says', () => {
    const v = new Victim(); v.take(maul(1, 'hold', 'head', 1, 1), 0, 1); expect(v.holding(0)).toEqual([null, [2, 0]])
    v.take(maul(2, 'hold', 'head', 1, 1), 325, 1); expect(v.holding(330)[1]![1]).toBeCloseTo(0.1, 5); expect(isTorn(v.pulled(330), 'head')).toBe(true)
    // Letting go starts it all over again
    expect(v.held(2000)).toBe(false); v.take(maul(3, 'hold', 'head', 1, 1), 2000, 1); expect(v.holding(2000)[1]![1]).toBe(0)
  })
  test('two hands can have two different parts, and losing one shakes off both', () => {
    const v = new Victim(); for (let t = 0, n = 1; t <= 1600; t += 100) { v.take(maul(n++, 'hold', 'left-arm', 0), t, 1); v.take(maul(n++, 'hold', 'right-arm', 1), t, 1) }
    expect(v.holding(1600).map(h => h?.[0])).toEqual([0, 1]); expect(v.take(maul(999, 'tear', 'left-arm', 0), 1610, 1)).toBe('torn'); expect(v.holding(1611)).toEqual([null, null])
  })
  test('nobody lives without a head or a torso, and both take longer than anything else', () => {
    for (const limb of ['head', 'torso'] as const) { const v = new Victim(); expect(pull(v, limb, 100, 2.5)).toBe('nothing'); expect(pull(v, limb, 9000)).toBe('torn'); expect(v.dead).toBe(true); expect(v.take(maul(1e6, 'punch', 'mouth'), 50000, 1)).toBe('nothing') }
  })
  test('arms, eyes and insides can all go and leave somebody just about alive, blind on each side as they do', () => {
    const v = new Victim(); expect(sees(v.torn)).toEqual([true, true])
    expect(pull(v, 'left-eye', 1000)).toBe('torn'); expect(sees(v.torn)).toEqual([false, true]); expect(pull(v, 'right-eye', 20000)).toBe('torn'); expect(sees(v.torn)).toEqual([false, false])
    for (const [i, limb] of (['belly', 'left-arm', 'right-arm'] as const).entries()) expect(pull(v, limb, 40000 + i * 20000)).toBe('torn')
    expect(v.dead).toBe(false); expect(v.health).toBe(10)
  })
  test('a tap does nothing at all, and a punch only takes the lips off', () => {
    expect(readMaul({ ...maul(1, 'hold'), act: 'claw' })).toBeNull(); for (const limb of ['head', 'left-arm', 'torso'] as const) expect(readMaul(maul(1, 'punch', limb))).toBeNull()
    expect(readMaul(maul(1, 'hold', 'mouth'))).toBeNull(); expect(readMaul(maul(1, 'punch', 'mouth'))).not.toBeNull()
    const v = new Victim(); expect(v.take(maul(1, 'punch', 'mouth'), 0, 1)).toBe('torn'); expect(isTorn(v.torn, 'mouth')).toBe(true); expect(v.take(maul(2, 'punch', 'mouth'), 100, 1)).toBe('nothing'); expect(v.take(maul(1, 'punch', 'mouth'), 2000, 1)).toBe('nothing'); expect(v.take(maul(3, 'punch', 'mouth'), 2000, 40)).toBe('nothing'); expect(v.take(maul(4, 'punch', 'mouth'), 3000, 1)).toBe('hurt')
    for (let i = 0; i < 30; i++) v.take(maul(10 + i, 'punch', 'mouth'), 4000 + i * 600, 1)
    expect(v.health).toBe(100); expect(v.dead).toBe(false)
  })
  test('the lower button is the thumb, the trigger two fingers, and the grip the other two', () => {
    expect([0, 1, 2, 3, 4].map(digit => curlOf([1, 0, 0], digit))).toEqual([0, 0, 0, 0, 1]); expect([0, 1, 2, 3, 4].map(digit => curlOf([0, 1, 0], digit))).toEqual([0, 0, 1, 1, 0]); expect([0, 1, 2, 3, 4].map(digit => curlOf([0, 0, 1], digit))).toEqual([1, 1, 0, 0, 0])
  })
  test('everybody hears what is being pulled and how far', () => {
    const v = new Victim(); v.take(maul(1, 'hold', 'left-arm', 1, 0), 0, 1); v.take(maul(2, 'hold', 'left-arm', 1, 0.2), 400, 1)
    const heard = readHunt(JSON.parse(JSON.stringify({ match: 1, health: 100, torn: 0, reach: [0, 0], held: v.holding(400), curl: [[1, 0, 0.5], [0, 2, -1]] })))!
    expect(pullOn(heard, 'left-arm')).toEqual({ hand: 1, strain: 0.2 }); expect(pullOn(heard, 'head')).toBeNull(); expect(heard.curl).toEqual([[1, 0, 0.5], [0, 1, 0]])
  })
  test('ignores nonsense from other games', () => {
    expect(readMaul(maul(1, 'tear'))).not.toBeNull()
    for (const bad of [{ limb: 'soul' }, { act: 'hug' }, { hand: 2 }, { n: -1 }]) expect(readMaul({ ...maul(1, 'tear'), ...bad })).toBeNull()
    const off = { n: 1, limb: 'head', at: [0, 1, 0], aim: [0, 1, 0], dead: true, hand: 1 }
    expect(readTornOff(off)).not.toBeNull(); expect(readTornOff({ ...off, limb: null })).not.toBeNull(); for (const bad of [{ limb: 'x' }, { at: [NaN, 0, 0] }, { hand: 7 }]) expect(readTornOff({ ...off, ...bad })).toBeNull()
    expect(readMatch(NO_MATCH)).toEqual(NO_MATCH)
    for (const bad of [{ left: 1e9 }, { phase: 'party' }, { roster: [['a', 999]] }, { dead: [4] }, { n: NaN }]) expect(readMatch({ ...NO_MATCH, ...bad })).toBeNull()
    expect(readHunt({ match: 1, health: 900, torn: 999, reach: ['x'], held: [[99, 1], 'x'] })).toEqual({ match: 1, health: 100, torn: 0, dead: false, burst: false, reach: [0, 0], held: [null, null], curl: [[0, 0, 0], [0, 0, 0]] }); expect(readHunt(null)).toBeUndefined()
    expect(tear(tear(0, 'head'), 'torso')).toBe(12)
  })
})

describe('how voices sound', () => {
  /** The worklet itself, run on a steady hum, and how strong the pitch at each of these is in what comes out */
  const bend = (how: { ratio: number; drive: number }, hum: number, listen: number[]) => {
    const RATE = 48000, made: { process: (i: Float32Array[][], o: Float32Array[][]) => boolean }[] = []
    class Bench { port = {} }
    new Function('AudioWorkletProcessor', 'sampleRate', 'registerProcessor', BEND)(Bench, RATE, (_: string, Kind: new (o: object) => typeof made[0]) => made.push(new Kind({ processorOptions: how })))
    const out: number[] = []
    for (let n = 0; n < 750; n++) { const to = new Float32Array(128); made[0].process([[Float32Array.from({ length: 128 }, (_, i) => 0.4 * Math.sin(2 * Math.PI * hum * (n * 128 + i) / RATE))]], [[to]]); out.push(...to) }
    // The loop wobbles the note a little to either side, so whatever lands within 30 Hz counts
    return listen.map(f => { let most = 0; for (let g = f - 30; g <= f + 30; g += 2) { let a = 0, b = 0; for (let i = 24000; i < out.length; i++) { a += out[i] * Math.cos(2 * Math.PI * g * i / RATE); b += out[i] * Math.sin(2 * Math.PI * g * i / RATE) } most = Math.max(most, Math.hypot(a, b)) } return most })
  }
  const heard = (how: object, seconds: number, say: (t: number) => number) => {
    const made: { process: (i: Float32Array[][], o: Float32Array[][]) => boolean }[] = [], out: number[] = []; class Bench { port = {} }
    new Function('AudioWorkletProcessor', 'sampleRate', 'registerProcessor', BEND)(Bench, 48000, (_: string, Kind: new (o: object) => typeof made[0]) => made.push(new Kind({ processorOptions: how })))
    for (let n = 0; n < seconds * 375; n++) { const to = new Float32Array(128); made[0].process([[Float32Array.from({ length: 128 }, (_, i) => say((n * 128 + i) / 48000))]], [[to]]); out.push(...to) }
    return out
  }
  test('the Monster comes out deep and torn up, and the crew comes out high', () => {
    const voice = { ratio: BENDS.deep.ratio, drive: 5 }, [down, same, torn] = bend(voice, 300, [186, 300, 558]); expect(down).toBeGreaterThan(same * 4)
    const [clean, , smooth] = bend({ ...voice, drive: 0 }, 300, [186, 300, 558]); expect(torn / down).toBeGreaterThan(smooth / clean * 3)
    const [up, plain] = bend(BENDS.high, 300, [510, 300]); expect(up).toBeGreaterThan(plain * 4)
  })
  /** How long before it says the same thing again, as a note, and how alike the two times are */
  const noteOf = (out: number[], low: number, high: number) => { let most = 0, lag = 0, size = 0; for (let i = 14400; i < 19200; i++) size += out[i] ** 2; for (let l = Math.floor(48000 / high); l < 48000 / low; l++) { let s = 0; for (let i = 14400; i < 19200; i++) s += out[i] * out[i + l]; if (s > most * 1.02) { most = s; lag = l } } return { note: 48000 / lag, sure: most / size } }
  const hummed = (hum: number) => (t: number) => [1, 2, 3, 5, 7].reduce((s, k) => s + 0.12 * Math.sin(2 * Math.PI * hum * k * t), 0)
  test('Mr. Peanut and Coil go up and down with whoever is talking, instead of reading it out on one note', () => {
    for (const kind of ['deep', 'sprung', 'torn'] as const) for (const hum of [130, 190, 260]) { const want = hum * BENDS[kind].ratio, { note, sure } = noteOf(heard({ ...BENDS[kind], under: 0 }, 0.8, hummed(hum)), want * 0.7, want * 1.5); expect(Math.abs(note - want)).toBeLessThan(want * 0.04); expect(sure).toBeGreaterThan(0.6) }
  })
  test('a voice that holds still comes out holding still: no motor chopping it, and no warble', () => {
    for (const kind of ['deep', 'sprung'] as const) for (const hum of [120, 175, 230]) {
      const out = heard(BENDS[kind], 1.4, hummed(hum)), loud = Array.from({ length: 40 }, (_, n) => Math.hypot(...out.slice(14400 + n * 1200, 14400 + (n + 1) * 1200))), mean = loud.reduce((a, b) => a + b) / 40
      expect(Math.sqrt(loud.reduce((s, v) => s + (v - mean) ** 2, 0) / 40) / mean).toBeLessThan(0.16)
    }
  })
  test('Dredge stops when whoever is him stops', () => {
    // Half a second of talking, then nothing. What is still going after that is the room.
    const out = heard(BENDS.drowned, 1.6, t => t < 0.5 ? hummed(150)(t) : 0), size = (a: number, b: number) => Math.sqrt(out.slice(a * 48000, b * 48000).reduce((s, v) => s + v * v, 0) / ((b - a) * 48000))
    expect(size(0.65, 0.75)).toBeLessThan(size(0.3, 0.5) * 0.01); expect(size(0.8, 1.6)).toBeLessThan(1e-4)
  })
  test("Coil's mask does his voice everywhere but in BTM", () => {
    const hunt = startMatch(['a', 'b', 'c'], 1, () => 0), prey = ['a', 'b', 'c'].find(id => id !== hunt.monster)!
    expect(voiceKind(NO_MATCH, 'me', 'them', { hat: 'coilmask', btm: false })).toBe('sprung'); expect(voiceKind(NO_MATCH, 'me', 'them', { hat: 'cap', btm: false })).toBe('plain')
    expect(voiceKind(NO_MATCH, 'me', 'them', { hat: 'coilmask', btm: true })).toBe('plain'); expect(voiceKind(hunt, prey, hunt.monster!, { hat: 'coilmask', btm: true })).toBe('deep')
  })
  test('two monsters hear each other as they are', () => {
    const hunt = startMatch(['a', 'b', 'c'], 1, () => 0), it = hunt.monster!, other = ['a', 'b', 'c'].find(id => id !== it)!
    for (const mine of ['gantry', 'coil'] as const) for (const as of ['molten', 'gunner'] as const) { expect(voiceKind(NO_MATCH, 'me', 'them', { btm: true, as }, mine)).toBe('plain'); expect(voiceKind(NO_MATCH, 'me', 'them', { btm: true, as })).not.toBe('plain') }
    expect(voiceKind(hunt, other, it, { btm: true }, 'peanut')).toBe('plain'); expect(voiceKind(hunt, it, other)).toBe('high'); expect(voiceKind(hunt, other, it)).toBe('deep')
  })
  test('only during a hunt, and only the way round it should be', () => {
    const hunt = startMatch(['a', 'b', 'c'], 1, () => 0), [prey, other] = ['a', 'b', 'c'].filter(id => id !== hunt.monster)
    expect(voiceKind(hunt, prey, hunt.monster!)).toBe('deep'); expect(voiceKind(hunt, hunt.monster!, prey)).toBe('high'); expect(voiceKind(hunt, prey, other)).toBe('plain')
    expect(voiceKind(hunt, hunt.monster!, 'onlooker')).toBe('plain'); expect(voiceKind(NO_MATCH, 'a', 'b')).toBe('plain')
  })
})

describe('the hook in the head', () => {
  const maul = (n: number, act: Maul['act'], hand: 0 | 1 = 0): Maul => ({ n, match: 1, act, limb: 'head', hand, strain: 0 })
  test('comes off in one pull, with either hand, once it is in', () => { for (const hand of [0, 1] as const) { const v = new Victim(); expect(v.take(maul(1, 'hold', hand), 1000, 1)).toBe('held'); expect(v.take(maul(2, 'rip', hand), 1000 + LEAST_HOOKED, 1)).toBe('ripped'); expect(v.dead && v.ripped && v.health === 0).toBe(true); expect(isTorn(v.torn, 'head')).toBe(true); expect(v.take(maul(3, 'rip', hand), 1400, 1)).toBe('nothing') } })
  test('does nothing to somebody who is not on it, has got off it, is on the other one, or is over the road', () => {
    const free = new Victim(); expect(free.take(maul(1, 'rip'), 1000, 1)).toBe('nothing'); for (const [hand, at, far] of [[1, 1200, 1], [0, 1050, 1], [0, 9000, 1], [0, 1200, 12]] as const) { const v = new Victim(); v.take(maul(1, 'hold'), 1000, 1); expect({ hand, at, far, did: v.take(maul(2, 'rip', hand), at, far) }).toEqual({ hand, at, far, did: 'nothing' }); expect(v.dead).toBe(false) }
  })
})
describe('the red button', () => {
  const going = (ids: string[]) => { const r = new Referee(NO_MATCH), here = new Map(ids.map(id => [id, false])); r.vote(ids[0], 'mall'); for (let t = 0; t < 14 && r.match.phase === 'waiting'; t++) r.update(1, here); expect(r.match.phase).toBe('hunt'); return { r, here, him: r.match.monster! } }
  test('is the end of whoever pressed it, once', () => { const v = new Victim(); expect(v.selfDestruct()).toBe(true); expect(v.dead && v.blown && v.pressed && v.health === 0).toBe(true); expect(v.selfDestruct()).toBe(false) })
  test('pressed by the Monster, everybody still standing has won', () => { const { r, here, him } = going(['a', 'b', 'c']); here.set(him, true); r.update(0.1, here); expect(r.match.phase).toBe('over'); expect(r.match.winner).toBe('survivors') })
  test('pressed by anybody else, the rest carry on without them, and the last one to press it has handed him the round', () => { const { r, here, him } = going(['a', 'b', 'c']), rest = [...here.keys()].filter(id => id !== him); here.set(rest[0], true); r.update(0.1, here); expect(r.match.phase).toBe('hunt'); expect(r.match.dead).toEqual([rest[0]]); here.set(rest[1], true); r.update(0.1, here); expect(r.match.winner).toBe('monster') })
})
