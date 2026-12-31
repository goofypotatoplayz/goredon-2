import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { pack, unpack } from 'peerjs-js-binarypack'
import { aboutThem, packMove, readMove, steady } from '../src/lib/moving'
import { readFar, readShapes } from '../src/lib/beastShapes'
import { BEAST_IDS } from '../src/lib/beasts'
import type { NetworkPlayer } from '../src/lib/multiplayer'

const size = async (value: unknown) => { const out = await (pack as (v: never) => ArrayBuffer | Promise<ArrayBuffer>)(value as never); return out.byteLength }
const somebody = (more: Partial<NetworkPlayer> = {}): NetworkPlayer => ({
  id: 'ap3x-mabc1234-x7f3kq', username: 'Somebody', color: '#05cdff', cosmetic: 'cap', outfit: 'jacket', map: 'mall', gear: ['bubblegun'], speaking: 0.4, neonGlow: 0.2, plushie: true, notes: 3, voice: 'ap3x-voice-0001', hears: ['ap3x-mabc1234-aaaaaa', 'ap3x-mabc1234-bbbbbb'], lastSeen: 1766800000000, beast: 'coil',
  head: { position: [12.3456789, 1.6512345, -812.98765], rotation: [0.1, 0.7, -0.05, 0.705], visible: true } as NetworkPlayer['head'],
  leftHand: { position: [12.1, 1.2, -812.5], rotation: [0, 0.6, 0, 0.8], visible: true }, rightHand: { position: [12.6, 1.3, -812.4], rotation: [0.6, 0, 0, 0.8], visible: true }, ...more,
})
describe('saying where somebody is', () => {
  test('arrives where it left, to the millimetre', () => {
    const from = somebody(), to = somebody({ head: { position: [0, 0, 0], rotation: [0, 0, 0, 1], visible: true } as NetworkPlayer['head'], speaking: 0 }); expect(readMove(to, packMove(from))).toBe(true)
    for (const part of ['head', 'leftHand', 'rightHand'] as const) { to[part].position.forEach((n, i) => expect(Math.abs(n - from[part].position[i])).toBeLessThan(0.001)); const [a, b] = [to[part].rotation, from[part].rotation], long = Math.hypot(...b); a.forEach((n, i) => expect(Math.abs(n - b[i] / long)).toBeLessThan(0.0002)) }
    expect(to.speaking).toBeCloseTo(0.4, 2)
  })
  test('nobody holding anything sends no hands, and one hand is the right one', () => {
    const none = somebody(); none.leftHand.visible = none.rightHand.visible = false; expect(packMove(none)).toHaveLength(22); const to = somebody(); readMove(to, packMove(none)); expect([to.leftHand.visible, to.rightHand.visible]).toEqual([false, false])
    const one = somebody(); one.leftHand.visible = false; readMove(to, packMove(one)); expect([to.leftHand.visible, to.rightHand.visible]).toEqual([false, true]); expect(to.rightHand.position[0]).toBeCloseTo(12.6, 3)
  })
  test('nonsense moves nobody', () => {
    const p = somebody(), was = JSON.stringify(p.head); for (const bad of [null, 'x', {}, new Uint8Array(3), new Uint8Array(22), new Uint8Array(63), new ArrayBuffer(62)]) expect(readMove(p, bad)).toBe(false)
    const nan = packMove(p); new DataView(nan.buffer).setFloat32(2, NaN, true); expect(readMove(p, nan)).toBe(false); expect(JSON.stringify(p.head)).toBe(was)
  })
  test('walking about is not news, and a new hat is', () => { const a = somebody(), b = somebody({ lastSeen: 5, speaking: 1 }); b.head = { ...b.head, position: [1, 2, 3] }; expect(aboutThem(a)).toBe(aboutThem(b)); expect(aboutThem(somebody({ cosmetic: 'crown' }))).not.toBe(aboutThem(a)); expect(aboutThem(somebody({ gun: 'gun-arc' }))).not.toBe(aboutThem(a)) })
  test('a tilt that has nearly settled does not come back as the size of the universe', async () => {
    const p = somebody(); p.head = { ...p.head, rotation: [-3e-320, 1e-309, 5e-324, 1] }; const there = async (who: NetworkPlayer) => (unpack(await (pack as (v: never) => ArrayBuffer | Promise<ArrayBuffer>)(who as never)) as NetworkPlayer).head
    expect(Math.abs((await there(p)).rotation[2])).toBeGreaterThan(1e100); const head = await there(steady(p)); expect(head.rotation).toEqual([0, 0, 0, 1]); expect(head.position[2]).toBeCloseTo(-812.98765, 5)
  })
  test('costs less than a quarter of what it did, the way it really goes down the line', async () => {
    const p = somebody(), whole = await size({ type: 'sync', room: 'LOBBY-1', senderId: p.id, player: p }), move = await size({ type: 'move', room: 'LOBBY-1', senderId: p.id, data: packMove(p) })
    console.log(`whole ${whole} bytes, move ${move} bytes`); expect(move).toBeLessThan(whole * 0.25)
  })
})
describe('monsters from over there', () => {
  test('every one of them has something simpler to be drawn with, and none of it is off the end of anything', () => {
    for (const id of BEAST_IDS) {
      const read = (f: string) => { const b = readFileSync(`public/models/btm/${f}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer }, parts = readShapes(read(id)); readFar(read(`${id}-far`), parts)
      const sum = [0, 0, 0]; for (const pieces of Object.values(parts)) for (const p of pieces!) { expect(p.far).toHaveLength(2); sum[0] += p.shape.index!.count / 3; p.far!.forEach((f, i) => { sum[i + 1] += f.index!.count / 3; expect(f.getAttribute('position')).toBe(p.shape.getAttribute('position')) }) }
      expect({ id, ok: sum[0] < 100_000 && sum[1] < sum[0] * 0.4 && sum[2] < sum[0] * 0.13 }).toEqual({ id, ok: true })
    }
  })
})
