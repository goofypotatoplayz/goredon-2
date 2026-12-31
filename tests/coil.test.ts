import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { NO_MATCH, readHunt, readMaul, Referee, Victim, type Maul } from '../src/lib/btm'
import { CONTESTED, onOffer, SHARED, STANDS, standsNow, VENUE_IDS } from '../src/lib/mall'
import { hangFrom, mallRun } from '../src/lib/mallRun'
import { flyReach, flySpeed, GRASPED, heat, HOT_ENOUGH, LEAST_WOUND, SpringArm, type ArmNews } from '../src/lib/spring'
import { BENDS, EARSHOT, voiceVolume } from '../src/lib/voice'

const HAND = new Vector3(0, 2, 0), AHEAD = new Vector3(0, 0, -1), nothing = () => false, nobody = () => null
const wound = (speed: number, seconds: number) => { const arm = new SpringArm(); for (let t = 0; t < seconds; t += 1 / 72) arm.wind(1 / 72, speed); return arm }
/** Lets go, and says everything that happened until it was home */
function fly(arm: SpringArm, solid: (at: Vector3) => boolean = nothing, catches: (at: Vector3) => string | null = nobody, hand = HAND) {
  const news: ArmNews[] = []; let far = 0, time = 0
  arm.release(hand, AHEAD)
  for (; arm.out && time < 12; time += 1 / 72) { const n = arm.step(1 / 72, hand, solid, catches); if (n) news.push(n); far = Math.max(far, arm.at.distanceTo(hand)) }
  return { news, far, time }
}
const maul = (n: number, act: Maul['act'], hand: 0 | 1 = 1): Maul => ({ n, match: 1, act, limb: 'torso', hand, strain: 0 })

describe("Coil's arms", () => {
  test('wind tighter the faster and the longer they are swung, and hold what they have', () => {
    expect(wound(3, 1).wound).toBeGreaterThan(wound(1.5, 1).wound); expect(wound(3, 1).wound).toBeGreaterThan(wound(3, 0.5).wound); expect(wound(9, 5).wound).toBe(1)
    const arm = wound(4, 1), had = arm.wound; for (let i = 0; i < 72; i++) arm.wind(1 / 72, 0); expect(arm.wound).toBeGreaterThan(had - 0.06)
  })
  test('go further and faster the harder they were wound, and always come back', () => {
    const soft = fly(wound(2, 0.6)), hard = fly(wound(6, 1.2))
    expect(soft.far).toBeGreaterThan(4); expect(hard.far).toBeGreaterThan(soft.far * 1.8); expect(hard.far).toBeCloseTo(flyReach(1), 0); expect(flySpeed(1)).toBeGreaterThan(flySpeed(0.2) * 1.8)
    for (const run of [soft, hard]) { expect(run.news).toEqual(['missed', 'home']); expect(run.time).toBeLessThan(4) }
  })
  test('only twang if there was nothing in them', () => { const arm = new SpringArm(); arm.wound = LEAST_WOUND / 2; expect(arm.release(HAND, AHEAD)).toBe(false); expect(arm.out).toBe(false); expect(arm.wound).toBe(0) })
  test('bring back whoever they shut on', () => {
    const arm = wound(6, 1.2), them = new Vector3(0, 2, -14), run = fly(arm, nothing, at => at.distanceTo(them) < 0.7 ? 'them' : null)
    expect(run.news).toEqual(['caught', 'delivered', 'home']); expect(run.far).toBeLessThan(15); expect(GRASPED).toBeLessThan(2)
  })
  test('take him to a wall, and stop short of it', () => {
    const arm = wound(6, 1.2), body = new Vector3(0, 2, 0), out = new Vector3(), news: ArmNews[] = []
    arm.release(body, AHEAD)
    for (let t = 0; arm.out && t < 8; t += 1 / 72) { const n = arm.step(1 / 72, body, at => at.z < -20, nobody); if (n) news.push(n); if (arm.haul(body, out)) body.addScaledVector(out, 1 / 72) }
    expect(news).toEqual(['bit-wall', 'arrived', 'home']); expect(body.z).toBeLessThan(-17); expect(body.z).toBeGreaterThan(-19.5)
  })
  test('do not drag him into a wall he is already leaning on', () => { const run = fly(wound(6, 1), at => at.z < -1.5); expect(run.news).toEqual(['bit-wall', 'home']) })
})

describe('being reeled in', () => {
  test('goes from the claw to the grasp to in half', () => {
    const v = new Victim()
    expect(v.take(maul(1, 'snap'), 0, 1)).toBe('nothing')
    expect(v.take(maul(2, 'snatch'), 0, 20, { anchor: 1 })).toBe('held'); expect(v.snatched(100)).toBe(1); expect(v.held(100)).toBe(true)
    expect(v.take(maul(3, 'snap'), 300, 12)).toBe('nothing'); expect(v.take(maul(4, 'snap'), 400, 2)).toBe('torn'); expect(v.dead).toBe(true)
  })
  test('needs the claw to have been anywhere near, and does not go on for ever', () => {
    const v = new Victim(); expect(v.take(maul(1, 'snatch'), 0, 20, { anchor: 9 })).toBe('nothing')
    // Whatever it says about it, they come off it again before five and a half seconds are up
    let n = 2, free = 0; for (let t = 0; t < 9000 && !free; t += 110) { v.take(maul(n++, 'snatch'), t, 20, { anchor: 1 }); if (v.snatched(t) === null) free = t }
    expect(free).toBeGreaterThan(4000); expect(free).toBeLessThan(5500)
    const w = new Victim(); w.take(maul(1, 'snatch', 0), 0, 9, { anchor: 1 }); expect(w.snatched(200)).toBe(0); expect(w.snatched(900)).toBe(null)
  })
  test('hangs them off whichever claw it is', () => {
    const now = performance.now(); mallRun.victim = new Victim(); mallRun.hands[0].set(4, 3, -9); mallRun.victim.take(maul(1, 'snatch', 0), now, 9, { anchor: 1 })
    const to = new Vector3(); expect(hangFrom(to, 0, new Vector3(0, 3, 0), now)).toBe(true); expect(to.distanceTo(mallRun.hands[0])).toBeLessThan(0.8); mallRun.reset()
  })
  test('survives being sent to somebody else', () => {
    expect(readMaul(maul(3, 'snatch'))?.act).toBe('snatch'); expect(readMaul({ ...maul(3, 'melt'), limb: 'head' })).toBe(null)
    const sent = readHunt({ match: 1, health: 100, torn: 0, reach: [0, 0], held: [], curl: [], wound: [0.4, 7], hot: 0.5, claws: [null, { at: [1, 2, 3], aim: [0, 0, -1] }] })
    expect(sent?.wound).toEqual([0.4, 1]); expect(sent?.hot).toBe(0.5); expect(sent?.claws).toEqual([null, { at: [1, 2, 3], aim: [0, 0, -1] }])
    expect(readHunt({ match: 1, claws: [{ at: 'here' }, 4] })?.claws).toBeUndefined()
  })
})

describe("Molten's iron hand", () => {
  const after = (seconds: number, held: boolean, from = 0) => { let h = from; for (let t = 0; t < seconds; t += 1 / 72) h = heat(h, held, 1 / 72); return h }
  test('takes a moment to get hot enough, and cools down by itself', () => { expect(after(0.4, true)).toBeLessThan(HOT_ENOUGH); expect(after(1, true)).toBeGreaterThanOrEqual(HOT_ENOUGH); expect(after(0.6, false, 1)).toBeLessThan(HOT_ENOUGH); expect(after(2, false, 1)).toBe(0) })
  test('melts whoever it is on, and nobody it is not', () => {
    const v = new Victim(); expect(v.take(maul(1, 'melt'), 0, 9, { anchor: 6 })).toBe('nothing'); expect(v.take(maul(2, 'melt'), 0, 1, { anchor: 1 })).toBe('melted'); expect(v.dead && v.melted && v.health === 0).toBe(true); expect(v.take(maul(3, 'melt'), 0, 1, { anchor: 1 })).toBe('nothing')
  })
})

describe('the stand with three maps on it', () => {
  test('has the shops first, then the liner, then the waterpark', () => {
    expect([0, 1, 2, 3].map(n => standsNow(n)[SHARED].venue)).toEqual(['stripmall', 'liner', 'park', 'stripmall']); expect([0, 1, 2, 3].map(n => standsNow(n)[0].venue)).toEqual(['mall', 'arcade', 'mall', 'arcade']); expect([0, 1, 2, 3, 4, 5, 6, 7].map(n => standsNow(n)[CONTESTED].venue)).toEqual(['wildwest', 'silo', 'warzone', 'laboratory', 'wildwest', 'silo', 'warzone', 'laboratory']); expect(standsNow(1).map(s => s.x)).toEqual(STANDS.map(s => s.x))
    for (const venue of VENUE_IDS) expect([0, 1, 2, 3].some(n => onOffer(venue, n))).toBe(true)
    // It comes round again after twelve, each stand has kept its own time all the way there, and nothing is ever on two of them at once
    for (let n = 0; n < 24; n++) { expect(standsNow(n + 12)).toEqual(standsNow(n)); expect(new Set(standsNow(n).map(s => s.venue)).size).toBe(4); expect(standsNow(n)[3].venue).toBe('manor'); expect(standsNow(n)[0].venue).toBe((['mall', 'arcade'] as const)[n % 2]); expect(standsNow(n)[CONTESTED].venue).toBe((['wildwest', 'silo', 'warzone', 'laboratory'] as const)[n % 4]); expect(standsNow(n)[SHARED].venue).toBe((['stripmall', 'liner', 'park'] as const)[n % 3]) }
    expect(onOffer('park', 0)).toBe(false); expect(onOffer('park', 2)).toBe(true); expect(onOffer('liner', 1)).toBe(true); expect(onOffer('stripmall', 1)).toBe(false); expect(onOffer('mall', 1)).toBe(false)
  })
  test('changes over once for every match that finishes', () => {
    const r = new Referee(NO_MATCH), here = new Map([['a', false], ['b', false]]), run = (seconds: number) => { for (let t = 0; t < seconds; t++) r.update(1, here) }
    expect(r.vote('a', 'park')).toBe(false); expect(r.vote('a', 'stripmall')).not.toBe(false)
    const seen: string[] = []
    for (let game = 0; game < 3; game++) { if (game) r.vote('a', standsNow(r.match.rounds)[SHARED].venue); for (let t = 0; t < 400 && !(seen.length > game); t++) { run(1); if (r.match.phase === 'hunt') seen.push(r.match.venue) } for (let t = 0; t < 400 && r.match.phase !== 'waiting'; t++) run(1); expect(r.match.rounds).toBe(game + 1) }
    expect(seen).toEqual(['stripmall', 'liner', 'park'])
  })
})

test('nobody is heard from another map, or from the other end of this one', () => { expect(voiceVolume(3)).toBe(1); expect(voiceVolume(12)).toBeLessThan(0.7); expect(voiceVolume(EARSHOT)).toBe(0); expect(voiceVolume(190)).toBe(0) })
test('Dredge talks through water, and Coil through a dry throat', () => { expect(BENDS.drowned.water).toBeGreaterThan(0); expect(BENDS.sprung.dry).toBeGreaterThan(0) })
