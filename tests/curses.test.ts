import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { CHALLENGE_FRICTION, getChallengePlatforms, LAVA_RISE } from '../src/lib/challengeWorld'
import { Climb, CURSE_IDS, CURSES, GOLDEN, gripOf, lavaRise, MOST_TIMES, payFor, timesFor, timesText, type Curse } from '../src/lib/curses'
import { CHALLENGE_REWARDS } from '../src/lib/dailyReset'
import { HUNTER, ShaftHunter, type Hunting } from '../src/lib/shaftHunter'

const drawer = (kept: Record<string, string> = {}) => ({ kept, getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v }, removeItem: (k: string) => { delete kept[k] } })
const won = (c: Climb) => { c.begin(); c.press(); return c.win() }

describe('what a curse is worth', () => {
  test('each adds what it says, and they add up', () => {
    expect(timesFor([])).toBe(1); for (const id of CURSE_IDS) expect(timesFor([id])).toBe(1 + CURSES[id].bonus)
    expect(timesFor(['dark', 'fast'])).toBe(2.25); expect(timesFor(CURSE_IDS)).toBe(3.75); expect(timesFor(['dark', 'dark'] as Curse[])).toBe(1.5); expect(timesText(2.25)).toBe('×2.25'); expect(timesText(2)).toBe('×2')
  })
  test('it pays whole DNA, and there is no talking it up or down', () => {
    expect(payFor('easy')).toBe(CHALLENGE_REWARDS.easy.dna); expect(payFor('easy', 2.25)).toBe(225); expect(payFor('impossible', MOST_TIMES)).toBe(3750)
    for (const bad of [0, -4, NaN]) expect(payFor('hard', bad)).toBe(500); expect(payFor('hard', 1e9)).toBe(Math.round(500 * MOST_TIMES))
    for (const d of ['easy', 'hard', 'impossible'] as const) for (const id of CURSE_IDS) expect(Number.isInteger(payFor(d, timesFor([id])))).toBe(true)
  })
})

describe('what a curse does', () => {
  test('oil is only on what you stand on or lean on, and only when asked for', () => {
    for (const what of ['ground', 'walking', 'sliding', 'hand'] as const) { expect(gripOf(what, [])).toBe(CHALLENGE_FRICTION[what]); expect(gripOf(what, ['slip'])).toBeLessThan(CHALLENGE_FRICTION[what] / 2) }
    expect(gripOf('wall', ['slip'])).toBe(CHALLENGE_FRICTION.wall); expect(gripOf('ground', ['dark', 'arm', 'fast'])).toBe(CHALLENGE_FRICTION.ground)
  })
  test('the melt is quicker where there is any', () => { expect(lavaRise('hard', ['fast'])).toBeGreaterThan(LAVA_RISE.hard * 1.3); expect(lavaRise('hard', ['dark'])).toBe(LAVA_RISE.hard); expect(lavaRise('easy', ['fast'])).toBe(0) })
})

describe('setting off', () => {
  test('what is ticked at the start is what counts, whatever is ticked on the way up', () => {
    const c = new Climb(drawer()); c.toggle('dark'); expect(c.has('dark')).toBe(true); c.begin(); c.toggle('arm'); c.toggle('dark')
    expect(c.get().on).toEqual(['dark']); expect(c.times).toBe(1.5); expect(c.get().wanted).toEqual(['arm']); c.fail(); expect(c.get().on).toEqual(['arm'])
  })
  test('they are still ticked tomorrow, and a drawer full of rubbish is an empty drawer', () => {
    const d = drawer(); new Climb(d).toggle('slip'); expect(new Climb(d).get().on).toEqual(['slip'])
    for (const bad of ['{', '7', '["gold","dark"]']) expect(new Climb(drawer({ 'ap3x-curses': bad })).get().wanted).toEqual(bad.includes('dark') ? ['dark'] : [])
    const broken = { getItem() { throw new Error('no') }, setItem() { throw new Error('no') }, removeItem() { throw new Error('no') } }, c = new Climb(broken); c.toggle('dark'); expect(won(c)).toBe(1)
  })
})

describe('in a row', () => {
  test('three is golden, and it is kept', () => { const d = drawer(), c = new Climb(d); for (let i = 1; i <= GOLDEN; i++) { expect(c.golden).toBe(false); expect(won(c)).toBe(i) } expect(c.golden).toBe(true); expect(new Climb(d).golden).toBe(true) })
  test('one burn is the end of it, and only once', () => { const c = new Climb(drawer()); won(c); won(c); c.begin(); expect(c.fail()).toBe(2); expect(c.get().streak).toBe(0); expect(c.fail()).toBe(0) })
  test('so is going home halfway up, and so is shutting the door on it', () => {
    const c = new Climb(drawer()); won(c); c.begin(); c.leave(); expect(c.get().streak).toBe(0)
    const d = drawer(), one = new Climb(d); won(one); won(one); won(one); one.begin(); const back = new Climb(d); expect(back.get().streak).toBe(0); expect(back.golden).toBe(false); expect(new Climb(d).get().running).toBe(false)
  })
  test('standing at the bottom, looking, or leaving after it is over costs nothing', () => { const c = new Climb(drawer()); won(c); c.leave(); c.fail(); expect(c.get().streak).toBe(1) })
  test('a win only counts if they climbed something, and once', () => { const c = new Climb(drawer()); expect(c.win()).toBe(0); won(c); expect(c.win()).toBe(1) })
  test('falling off the top while it counts the money is not a failure, and nor is a button that jams', () => {
    const c = new Climb(drawer()); won(c); c.begin(); c.press(); c.fail(); expect(c.win()).toBe(2)
    c.begin(); c.press(); c.jammed(); expect(c.get().running).toBe(true); c.press(); expect(c.win()).toBe(3)
    c.begin(); c.press(); c.leave(); c.jammed(); expect(c.get().running).toBe(false); expect(c.get().streak).toBe(3)
  })
})

describe('the thing on the wall', () => {
  const chase = (feet: (t: number, h: ShaftHunter) => Vector3, seconds: number, dt = 0.02, top = 34) => { const h = new ShaftHunter(top), seen: string[] = []; for (let t = 0; t < seconds; t += dt) { const was = h.step(dt, feet(t, h), true); if (was) seen.push(was); if (was === 'caught') return { h, seen, t } } return { h, seen, t: seconds } }
  test('waits for anybody to set off, and gives them a start', () => {
    const h = new ShaftHunter(34), feet = new Vector3(0, 0.2, 0); for (let i = 0; i < 1000; i++) expect(h.step(0.05, feet, false)).toBe(null); expect(h.doing).toBe('waiting')
    const { t, seen } = chase(() => new Vector3(3.7, 2, 0), 60); expect(t).toBeGreaterThan(HUNTER.grace + HUNTER.winds + 1); expect(seen.slice(0, 4)).toEqual(['climbing', 'winding', 'leaping', 'caught'])
  })
  test('catches anybody who stands about, however slow the machine is', () => { for (const dt of [0.008, 0.02, 0.05]) expect(chase(() => new Vector3(3.7, 6, 0), 40, dt).seen).toContain('caught') })
  test('misses anybody who has gone by the time he gets there', () => {
    // One good step sideways, once he has left the wall
    let side = 0; const { seen } = chase((_, h) => { const to = h.doing === 'leaping' ? 1 : h.doing === 'winding' ? side && 0 : side; side += Math.sign(to - side) * Math.min(Math.abs(to - side), 5 * 0.02); return new Vector3(3.7, 6, side * 1.4) }, 30)
    expect(seen).not.toContain('caught'); expect(seen.filter(s => s === 'leaping').length).toBeGreaterThan(1)
  })
  test('says so well before he does it', () => { const h = new ShaftHunter(34), feet = new Vector3(3.7, 6, 0); let wound = 0; for (let t = 0; t < 40 && h.doing !== ('leaping' as Hunting); t += 0.02) { h.step(0.02, feet, true); if (h.doing === 'winding') wound += 0.02 } expect(wound).toBeGreaterThan(0.8) })
  test('leaves the top alone, stays in the shaft, and starts again from the bottom', () => {
    const top = getChallengePlatforms('easy').summitHeight, { h, seen } = chase(() => new Vector3(0, top + 0.25, 0), 40, 0.02, top); expect(seen).not.toContain('caught'); expect(seen).not.toContain('leaping'); expect(h.at.y).toBeLessThan(top)
    expect(Math.hypot(h.at.x, h.at.z)).toBeLessThan(8.4); h.step(0.02, new Vector3(), false); expect(h.doing).toBe('waiting'); expect(h.at.y).toBe(HUNTER.from)
  })
})

describe('getting paid', () => {
  test('a curse makes a reward bigger. It does not make it come round twice', async () => {
    const source = await Bun.file(new URL('../src/hooks/usePlayerInventory.ts', import.meta.url)).text(), pay = source.slice(source.indexOf('async function rewardChallenge'), source.indexOf('async function rewardDefeat'))
    expect(pay).toContain('isChallengeRewardClaimable(difficulty) ? payFor(difficulty, times) : 0'); expect(pay.indexOf('pending.current = true')).toBeLessThan(pay.indexOf('isChallengeRewardClaimable')); expect(pay.indexOf('await bank(')).toBeLessThan(pay.indexOf('markChallengeBeaten(difficulty)'))
    // Claimed is claimed, whatever was on when it was
    expect(pay.match(/payFor/g)).toHaveLength(1)
  })
})
