import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Vector3 } from 'three'
import { cargoHud, promptFor } from '../src/lib/cargoRun'
import { contact, ContactShadows } from '../src/lib/contactShadow'
import { THEME, THEME_CSS } from '../src/lib/theme'
import { FEEL, KNOBS } from '../src/lib/tuning'

const files = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(folder, entry.name)] : [])

test('the old name is gone from everything a player can read', () => {
  // Lower case is left alone on purpose: those are the names saves and rooms are kept under
  // And the joining screen uses it on purpose: it is who the last survivors became
  for (const file of files('src').filter(file => !file.endsWith('JoiningScreen.tsx'))) expect({ file, old: /AP3X|\bAPEX\b|PANORAMIC|TELEMETRY/.test(readFileSync(file, 'utf8')) }).toEqual({ file, old: false })
})

test('prompts name the button that is really in your hand', () => {
  expect(promptFor('hide', false, 50)).toEqual({ button: 'key', key: 'F', text: 'to hide' })
  expect(promptFor('hide', true, 50)).toEqual({ button: 'grip', key: 'GRIP', text: 'to hide' })
  expect(promptFor('leave', true, 50).button).toBe('face')
  expect(promptFor('rack', false, 50).text).toContain('50 DNA')
})

test('an unchanged prompt does not redraw the screen every frame', () => {
  let drawn = 0
  const stop = cargoHud.subscribe(() => drawn++)
  cargoHud.set({ prompt: promptFor('hide', false, 50) }); cargoHud.set({ prompt: promptFor('hide', false, 50) })
  expect(drawn).toBe(1)
  cargoHud.set({ prompt: promptFor('hide', true, 50) }); expect(drawn).toBe(2)
  cargoHud.set({ prompt: null }); stop()
})

test('every colour reaches the page', () => {
  for (const colour of Object.values(THEME)) expect(THEME_CSS).toContain(colour)
  expect(THEME_CSS).toContain('--screen-dim:')
})

test('a foot loses its shadow as it lifts', () => {
  expect(contact(0)).toBe(1); expect(contact(1)).toBe(0)
  expect(contact(0.1)).toBeGreaterThan(contact(0.2))
})

test('contact shadows follow the feet, and only the body keeps one when it is down', () => {
  // No canvas out here, so the soft picture is stood in for
  const pen = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, fillStyle: '' }
  const had = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = { createElement: () => ({ getContext: () => pen }) }
  const shadow = new ContactShadows(2, 0.3, 0.9)
  ;(globalThis as { document?: unknown }).document = had
  const [body, left, right] = shadow.children
  shadow.settle({ x: 4, z: -2 }, [new Vector3(3.8, 0.1, -2), new Vector3(4.2, 0.1, -2)])
  expect([left.visible, right.visible, body.position.x, left.position.x]).toEqual([true, true, 4, 3.8])
  shadow.settle({ x: 4, z: -2 }, [new Vector3(3.8, 0.9, -2), new Vector3(4.2, 0.1, -2)])
  expect([left.visible, right.visible]).toEqual([false, true])
  shadow.settle({ x: 4, z: -2 }, [new Vector3(), new Vector3()], { lying: 1 })
  expect([body.visible, left.visible, right.visible]).toEqual([true, false, false])
  shadow.settle({ x: 4, z: -2 }, [], { shown: 0 }); expect(shadow.visible).toBe(false)
})

test('all the new looks have a slider with room on both sides', () => {
  for (const [group, values] of [['grapple', FEEL.grapple], ['look', FEEL.look]] as const) for (const key of Object.keys(values)) {
    const knob = KNOBS.find(k => k.id === `FEEL.${group}.${key}`)
    expect({ key, found: !!knob }).toEqual({ key, found: true })
    expect(knob!.min).toBeLessThan(knob!.standard); expect(knob!.max).toBeGreaterThan(knob!.standard)
  }
})
