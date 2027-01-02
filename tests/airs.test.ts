import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { AIR_LONG, AIR_LOUD, drawAir } from '../src/lib/airs'
import { dice } from '../src/lib/cargoTextures'

const made = new Map(Object.keys(AIR_LONG).map(id => { const work = drawAir(id as keyof typeof AIR_LONG, 8000, dice(5)); let turns = 0, step = work.next(); while (!step.done) { turns++; step = work.next() } return [id, { sides: step.value, turns }] as const }))
/** How much of it is in each of a few bands, to tell one from another by */
const shape = (wave: Float32Array) => { const bands = [60, 120, 240, 500, 1000, 2000].map(hz => 1 - Math.exp(-Math.PI * 2 * hz / 8000)), low = bands.map(() => 0), sum = bands.map(() => 0); for (const v of wave) bands.forEach((k, i) => { low[i] += (v - low[i]) * k; sum[i] += (low[i] - (i ? low[i - 1] : 0)) ** 2 }); const all = Math.hypot(...sum.map(Math.sqrt)); return sum.map(s => Math.sqrt(s) / all) }

describe('what each map is like to stand in', () => {
  test('the ones that have one have one, and the Clouds have the recording', () => { expect(Object.keys(AIR_LOUD).sort()).toEqual([...Object.keys(AIR_LONG), 'clouds'].sort()); expect(existsSync('public/audio/wind-lake.mp3')).toBe(true) })
  test('they are all about as loud as each other, never crackle, and never click when they come round', () => {
    for (const [id, { sides, turns }] of made) for (const side of sides) {
      let sum = 0, most = 0, step = 0; side.forEach((v, i) => { sum += v * v; most = Math.max(most, Math.abs(v)); if (i) step = Math.max(step, Math.abs(v - side[i - 1])) })
      expect({ id, sound: Number.isFinite(sum) && most < 1 }).toEqual({ id, sound: true }); expect(Math.sqrt(sum / side.length)).toBeGreaterThan(0.07); expect(Math.sqrt(sum / side.length)).toBeLessThan(0.22)
      expect({ id, joins: Math.abs(side[0] - side[side.length - 1]) <= step }).toEqual({ id, joins: true }); expect(turns).toBeGreaterThan(3)
    }
  })
  test('no two of them are the same', () => { const all = [...made].map(([id, { sides }]) => [id, shape(sides[0])] as const); for (const [i, [a, x]] of all.entries()) for (const [b, y] of all.slice(i + 1)) expect({ a, b, apart: Math.hypot(...x.map((v, n) => v - y[n])) > 0.05 }).toEqual({ a, b, apart: true }) })
})
