import { beforeEach, expect, test } from 'bun:test'
import { cleanName, getSavedName, MAX_NAME, saveName } from '../src/lib/playerName'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  Object.assign(globalThis, { window: globalThis, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } } })
})

test('a new player gets no made-up name', () => {
  expect(getSavedName()).toBe('')
  expect(store.size).toBe(0)
})

test('the chosen name is kept as playerName', () => {
  saveName('  Logan   G ')
  expect(store.get('playerName')).toBe('Logan G')
  expect(getSavedName()).toBe('Logan G')
})

test('names the game once invented are dropped, typed ones are carried over', () => {
  for (const made of ['MetaPilot#4821', 'MetaUser1234', 'MetaUser', 'VRPilot#1001']) {
    store.set('ap3x-meta-username', made)
    expect(getSavedName()).toBe('')
  }
  store.set('ap3x-meta-username', 'CoolKid')
  expect(getSavedName()).toBe('CoolKid')
  expect(store.get('playerName')).toBe('CoolKid')
})

test('names stay short and on one line', () => {
  expect(cleanName('a\n\tb\u200b')).toBe('a b')
  expect(cleanName('x'.repeat(50)).length).toBe(MAX_NAME)
  expect(cleanName('   ')).toBe('')
})
