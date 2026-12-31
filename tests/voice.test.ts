import { expect, test } from 'bun:test'
import { voiceVolume } from '../src/lib/voice'
import { decodeVoice, encodeVoice, readVoice, VOICE_FRAME, VOICE_RATE } from '../src/lib/voiceCodec'

test('voices are loudest up close, and a long way off there is nothing to hear', () => {
  expect(voiceVolume(0)).toBe(1)
  expect(voiceVolume(3)).toBe(1)
  expect(voiceVolume(10)).toBeLessThan(voiceVolume(6))
  expect(voiceVolume(20)).toBeGreaterThan(0); expect(voiceVolume(40)).toBe(0); expect(voiceVolume(500)).toBe(0)
})

test('relayed voice survives the trip, loud or quiet', () => {
  for (const level of [1, 0.3, 0.01]) {
    const spoken = Float32Array.from({ length: VOICE_FRAME }, (_, i) => Math.sin(i / VOICE_RATE * 440 * Math.PI * 2) * level)
    const heard = decodeVoice(encodeVoice(spoken))
    const error = Math.sqrt(spoken.reduce((sum, v, i) => sum + (v - heard[i]) ** 2, 0) / VOICE_FRAME)
    expect(error).toBeLessThan(level * 0.04)
  }
})

test('voice packets from other players are checked', () => {
  const audio = new Uint8Array(VOICE_FRAME)
  expect(readVoice({ to: ['a'], seq: 1, audio: audio.buffer })?.audio.length).toBe(VOICE_FRAME)
  expect(readVoice({ to: ['a'], seq: 1, audio: new Uint8Array(1e6) })).toBeNull()
  expect(readVoice({ to: 'a', seq: 1, audio })).toBeNull()
  expect(readVoice({ to: [1], seq: 1, audio })).toBeNull()
  expect(readVoice({ to: ['a'], seq: NaN, audio })).toBeNull()
  expect(readVoice(null)).toBeNull()
})
