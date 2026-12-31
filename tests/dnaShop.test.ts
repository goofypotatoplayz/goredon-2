import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { beachShades, COSMETIC_NAMES as NAMES, COSMETIC_PRICES as PRICES } from '../src/lib/cosmetics'
import { NO_MATCH } from '../src/lib/btm'
import { voiceKind } from '../src/lib/mallRun'
import { HELMET_HZ } from '../src/lib/voice'
import { ToyFlight, TOY_FLIES, type ToyNews } from '../src/lib/toyFlight'

test('what the five of them are called, and what they cost', () => {
  expect((['galaxy', 'hawaiian', 'vintagecap', 'minijackpot', 'astronaut'] as const).map(id => [NAMES[id], PRICES[id]])).toEqual([['Galaxy', 3500], ['Beach Boy', 1450], ['OG Hat', 2000], ['Toy Monster', 1500], ['Astronaut Outfit', 3200]])
})
test('what is worn downtown, and what that costs', () => { expect((['trafficcone', 'beanie'] as const).map(id => [NAMES[id], PRICES[id]])).toEqual([['Traffic Cone Hat', 2000], ['Beanie + Cardboard Sign', 1500]]) })
test('the shirt comes with sunglasses, unless they have some on already', () => { expect(beachShades('hawaiian', 'none')).toBe(true); expect(beachShades('hawaiian', 'crown')).toBe(true); expect(beachShades('hawaiian', 'sunglasses')).toBe(false); expect(beachShades('none', 'none')).toBe(false) })
test('a space helmet muffles whoever is in it, and nobody else', () => { expect(HELMET_HZ).toBe(800); expect(voiceKind(NO_MATCH, 'a', 'b', { btm: false, suited: true })).toBe('helmet'); expect(voiceKind(NO_MATCH, 'a', 'b', { btm: false })).not.toBe('helmet') })

describe('the Toy Monster', () => {
  const hand = new Vector3(0, 1, 0), open = () => null
  const fly = (toy: ToyFlight, seconds: number, held: boolean, aim: Vector3, wall: (at: Vector3) => Vector3 | null = open) => { const heard: ToyNews[] = []; for (let t = 0; t < seconds; t += 1 / 72) { const news = toy.step(1 / 72, { home: hand, aim, held, wall }); if (news) heard.push(news) } return heard }
  test('goes where it is pointed for as long as the trigger is held', () => { const toy = new ToyFlight(), aim = new Vector3(0, 0, -1); expect(fly(toy, 1, false, aim)).toEqual([]); expect(toy.out).toBe(false); expect(fly(toy, 1, true, aim)).toEqual(['off']); expect(toy.at.z).toBeLessThan(-6); expect(Math.abs(toy.at.x)).toBeLessThan(0.1) })
  test('turns when the hand does', () => { const toy = new ToyFlight(); fly(toy, 0.6, true, new Vector3(0, 0, -1)); fly(toy, 1, true, new Vector3(1, 0, 0)); expect(toy.at.x).toBeGreaterThan(4) })
  test('comes back to the hand when it is let go of', () => { const toy = new ToyFlight(); fly(toy, 1.5, true, new Vector3(0, 0.3, -1).normalize()); expect(fly(toy, 2, false, new Vector3(0, 0, 1))).toEqual(['home']); expect(toy.out).toBe(false) })
  test('never gets lost, and never goes through a wall on the way out', () => {
    const toy = new ToyFlight(), aim = new Vector3(0, 0, -1); fly(toy, 12, true, aim); expect(toy.at.distanceTo(hand)).toBeLessThan(TOY_FLIES.far + 2)
    const shut = new ToyFlight(), heard = fly(shut, 3, true, aim, at => at.z < -4 ? new Vector3(0, 0, 1) : null); expect(shut.at.z).toBeGreaterThan(-4.05); expect(heard).toContain('bump'); expect(fly(shut, 2, false, aim, () => new Vector3(0, 0, 1))).toEqual(['home'])
  })
})
