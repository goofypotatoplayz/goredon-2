import { afterEach, describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { blood, boundTo, onGround } from '../src/lib/blood'
import { groundOf } from '../src/lib/ground'
import { limbBlood } from '../src/lib/limbBlood'
import { ripApart, ripsMore, shotGore, slain, strainGore } from '../src/lib/playerGore'
import { FEEL } from '../src/lib/tuning'

const run = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) blood.update(1 / 60) }
const flying = () => blood.drops.filter(d => d.life > 0).length, bits = () => blood.chunks.filter(c => c.alive).length, organs = () => blood.organs.filter(c => c.alive).length
const upright = () => blood.splats.filter(s => s.alive && Math.abs(new Vector3(0, 0, 1).applyQuaternion(s.turn).y) < 0.3).length
afterEach(() => { blood.clear(); blood.near.clear(); limbBlood.clear(); boundTo('ship') })

describe('every map', () => {
  const PLACES: [string, Vector3][] = [
    ['ship', new Vector3(0, 1, 2)], ['cargo', new Vector3(0, 1, 0)], ['cargo', new Vector3(1, 5.2, -1)], ['lastcall', new Vector3(2, 1, 2)], ['colossal', new Vector3(0, 1, 0)],
    ['challenge-easy', new Vector3(0, 1, 0)], ['challenge-hard', new Vector3(0, 1, 0)], ['challenge-impossible', new Vector3(0, 1, 0)], ['mall', new Vector3(0, 1, -4)], ['sandbox', new Vector3(0, 1, -4)], ['clouds', new Vector3(0.4, 1, 3)],
  ]
  for (const [map, at] of PLACES) test(`${map} at ${at.y} m has a floor to get it on, and it lands there`, () => {
    const ground = groundOf(map as Parameters<typeof groundOf>[0]); onGround(map, ground); const floor = ground.floor(at); expect(Number.isFinite(floor)).toBe(true)
    ripApart('arm', at.clone().setY(floor + 1.2), new Vector3(1, 0.1, 0)); expect(flying()).toBeGreaterThan(200); run(5)
    const down = blood.splats.filter(s => s.alive); expect(down.length).toBeGreaterThan(map.startsWith('challenge') ? 15 : 60); for (const s of down) expect(Number.isFinite(s.position.x + s.position.y + s.position.z + s.size + s.turn.w)).toBe(true)
    expect(down.some(s => Math.abs(s.position.y - floor) < 0.1)).toBe(true)
  })
  test('walls close by get painted', () => {
    onGround('cargo', { ...groundOf('cargo'), floor: () => 0, contact: p => p.x > 1.5 ? new Vector3(-1, 0, 0) : null })
    blood.paint(new Vector3(0, 1.4, 0), 3, 60); expect(upright()).toBeGreaterThan(4)
  })
})

describe('coming off', () => {
  const at = new Vector3(0, 1.4, 0), aim = new Vector3(1, 0, 0)
  test('an arm brings a good deal with it, and a head more', () => {
    boundTo('ship'); ripApart('arm', at, aim); const arm = [flying(), bits(), organs()]; blood.clear(); ripApart('head', at, new Vector3(0, 1, 0))
    expect(arm[0]).toBeGreaterThan(300); expect(arm[1]).toBeGreaterThan(20); expect(arm[2]).toBeGreaterThan(1); expect(bits()).toBeGreaterThan(arm[1]); expect(organs()).toBeGreaterThan(arm[2])
  })
  test('giants, and people in the hands of them, are somebody else\'s mess', () => { ripApart('arm', at, aim, 10); ripApart('arm', at, aim, 0.1); expect(flying()).toBe(0) })
  test('skin holds to begin with, and then it is worse the further it goes', () => {
    const after = (strain: number) => { blood.clear(); for (let i = 0; i < 60; i++) strainGore(at, aim, strain, 1 / 60); return flying() }
    expect(after(0.05)).toBe(0); const some = after(0.35), lots = after(0.95); expect(some).toBeGreaterThan(0); expect(lots).toBeGreaterThan(some * 2)
  })
  test('it can be got hold of from further off than it could', () => { expect(FEEL.limbs.grabs).toBeGreaterThan(0.13); expect(FEEL.limbs.grabsTheirs).toBeGreaterThan(0.24); expect(FEEL.limbs.armPull).toBeLessThan(0.4) })
})

describe('no end to it', () => {
  test('everything at once still fits in its pools, and never goes anywhere silly', () => {
    onGround('cargo', groundOf('cargo')); const at = new Vector3(0, 1.4, 0)
    for (let i = 0; i < 20; i++) { slain(at, new Vector3(1, 0.5, 0)); ripApart(i % 2 ? 'arm' : 'head', at, new Vector3(0, 0, 1)); ripsMore(at, new Vector3(1, 0, 0), 1); shotGore(at, new Vector3(0, 0, -1)); run(0.15) }
    expect(blood.drops.length).toBe(2000); expect(blood.chunks.length).toBe(300); expect(blood.organs.length).toBe(80); expect(blood.splats.length).toBe(1000)
    for (const c of [...blood.chunks, ...blood.organs]) if (c.alive) expect(Number.isFinite(c.position.x + c.position.y + c.position.z)).toBe(true)
  })
  test('the dial turns all of it down', () => {
    const was = { ...FEEL.gore }; try { blood.gibs(new Vector3(0, 1, 0), 20, 2); const many = bits(); blood.clear(); FEEL.gore.bits = 0.5; blood.gibs(new Vector3(0, 1, 0), 20, 2); expect(bits()).toBeLessThan(many / 2) } finally { Object.assign(FEEL.gore, was) }
  })
})
