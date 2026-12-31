import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { BEASTS, BEAST_IDS } from '../src/lib/beasts'
import { enforcerParts } from '../src/lib/enforcer'

test('the Enforcer has no legs, no hole in his numbers, and is not much heavier to draw than the rest', () => {
  const parts = enforcerParts(); let many = 0; for (const [name, list] of Object.entries(parts)) { // Hooks, where anybody else has fingers
    expect({ name, empty: !list.length }).toEqual({ name, empty: name === 'finger' || name === 'claw' }); for (const { shape } of list) { many += (shape.index?.count ?? shape.getAttribute('position').count) / 3; for (const n of shape.getAttribute('position').array) if (!Number.isFinite(n)) throw new Error(name) } }
  expect(many).toBeLessThan(25_000); expect(Object.keys(parts)).not.toContain('thigh'); expect(Object.keys(parts)).not.toContain('foot')
})
test('Subject-09 is the tallest thing in there and wants level 120, and the Enforcer 140', () => { expect(BEASTS.subject09.level).toBe(120); expect(BEASTS.enforcer.level).toBe(140); for (const [id, b] of Object.entries(BEASTS)) if (id !== 'subject09') expect(b.size).toBeLessThanOrEqual(BEASTS.subject09.size) })
test('everybody has had their picture taken: one missing takes the whole page down with it', () => { for (const id of BEAST_IDS) expect({ id, there: existsSync(`public/textures/btm/portrait-${id}.webp`) && existsSync(`public/images/monsters/${id === 'peanut' ? 'btm' : id}.webp`) }).toEqual({ id, there: true }) })
