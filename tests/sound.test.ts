import { describe, expect, test } from 'bun:test'
import { softEdge } from '../src/lib/audioOutput'
import { ease, groanLevel, seam } from '../src/lib/gameMusic'
import { isAired } from '../src/lib/airs'
import { leadIn } from '../src/lib/samples'
import { stretchCrack } from '../src/lib/shipGroan'
import { MACHINES } from '../src/lib/soundscape'
import { EAR, TAP, tuneVoice } from '../src/lib/voice'
import { VOICE_FRAME, VOICE_RATE } from '../src/lib/voiceCodec'
/** The same rolls every time */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

interface Worklet { port: { postMessage: (data: Float32Array) => void; onmessage: (message: { data: unknown }) => void }; process: (inputs: Float32Array[][], outputs: Float32Array[][]) => boolean }
/** Runs an audio worklet's code outside a browser, at 48 kHz */
function build(code: string, sent: (data: Float32Array) => void = () => {}): Worklet {
  let made: (new () => Worklet) | null = null
  class Processor { port = { postMessage: sent, onmessage: () => {} } }
  new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', code)(Processor, (_: string, type: new () => Worklet) => { made = type }, 48000)
  return new made!()
}
const tone = (hz: number, rate: number, length: number, from = 0) => Float32Array.from({ length }, (_, i) => Math.sin(Math.PI * 2 * hz * (i + from) / rate) * 0.5)
const biggestStep = (wave: number[]) => wave.reduce((most, v, i) => i ? Math.max(most, Math.abs(v - wave[i - 1])) : 0, 0)
const loudness = (wave: ArrayLike<number>) => Math.sqrt(Array.from(wave).reduce((sum, v) => sum + v * v, 0) / wave.length)

describe('voices sent through the room', () => {
  /** Speaks a steady note into the player's ear. `late` says how many blocks after it is due each packet turns up. */
  const listen = (packets: number, late: (n: number) => number) => {
    const ear = build(EAR), heard: number[] = [], every = 48000 * VOICE_FRAME / VOICE_RATE / 128
    let sent = 0
    for (let block = 0; block < packets * every + 600; block++) {
      while (sent < packets && block >= sent * every + late(sent)) { ear.port.onmessage({ data: tone(300, VOICE_RATE, VOICE_FRAME, sent * VOICE_FRAME) }); sent++ }
      const out = new Float32Array(128); ear.process([], [[out]]); heard.push(...out)
    }
    return heard
  }
  const smooth = Math.PI * 2 * 300 / 48000 * 0.5 * 1.15 // As steep as the note itself ever gets, talking slightly fast
  test('separate packets join up into one unbroken voice', () => {
    const heard = listen(40, () => 0)
    expect(biggestStep(heard)).toBeLessThan(smooth)
    expect(loudness(heard.slice(48000, 96000))).toBeCloseTo(0.5 / Math.SQRT2, 1)
  })
  test('packets that arrive unevenly are not heard', () => {
    const heard = listen(40, n => n % 3 * 9)
    expect(biggestStep(heard)).toBeLessThan(smooth)
    expect(loudness(heard.slice(48000, 96000))).toBeCloseTo(0.5 / Math.SQRT2, 1)
  })
  test('running dry fades out instead of clicking', () => {
    const heard = listen(40, n => n > 20 ? 300 : 0)
    expect(biggestStep(heard)).toBeLessThan(smooth * 1.6)
    expect(Math.abs(heard[heard.length - 1])).toBeLessThan(0.001)
  })
  test('the microphone is shrunk without chirps: low notes survive, notes too high for it do not', () => {
    const through = (hz: number) => {
      const frames: number[] = [], tap = build(TAP, frame => frames.push(...frame)), wave = tone(hz, 48000, 48000)
      for (let i = 0; i + 128 <= wave.length; i += 128) tap.process([[wave.subarray(i, i + 128)]], [])
      return loudness(frames.slice(960))
    }
    expect(through(1000)).toBeCloseTo(0.5 / Math.SQRT2, 1)
    expect(through(11000)).toBeLessThan(0.01)
  })
  test('calls ask for a clear voice', () => {
    const sdp = 'm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=0\r\na=ssrc:1\r\n', tuned = tuneVoice(sdp)
    expect(tuned).toContain('useinbandfec=1'); expect(tuned).toContain('usedtx=0'); expect(tuned).toContain('maxaveragebitrate=56000')
    expect(tuned.match(/a=fmtp:111/g)?.length).toBe(1); expect(tuned.split('\r\n').length).toBe(sdp.split('\r\n').length)
    expect(tuneVoice(sdp.replace(/a=fmtp[^\r]*\r\n/, ''))).toContain('a=fmtp:111 minptime=10;useinbandfec=1')
    expect(tuneVoice('v=0\r\n')).toBe('v=0\r\n')
  })
})

describe('nothing clicks or clips', () => {
  test('the last stage bends loud peaks and leaves the rest alone', () => {
    expect(softEdge(0.5)).toBe(0.5)
    let last = -2
    for (let v = -4; v <= 4; v += 0.01) { const out = softEdge(v); expect(Math.abs(out)).toBeLessThan(1); expect(out).toBeGreaterThanOrEqual(last); last = out }
  })
  test('songs dip over their own join, and volume never jumps', () => {
    expect(seam(0, 120)).toBeLessThan(0.05); expect(seam(119.99, 120)).toBeLessThan(0.05); expect(seam(60, 120)).toBe(1); expect(seam(3, NaN)).toBe(1)
    let level = 0
    for (let i = 0; i < 90; i++) { const next = ease(level, 0.55); expect(Math.abs(next - level)).toBeLessThan(0.1); level = next }
    expect(level).toBe(0.55)
  })
  test('recordings start on their first real sound', () => {
    const wave = new Float32Array(1000); wave[400] = 0.01; wave[600] = -0.8
    expect(leadIn([wave], 1000)).toEqual({ start: 598, peak: expect.closeTo(0.8, 3) })
  })
  test('only the cargo ship and the surf shack make a noise of their own, and the Clouds have a recording', () => {
    expect(groanLevel()).toBeGreaterThan(0); expect(MACHINES.shop?.map(s => s.bed)).toEqual(['surf']); expect(MACHINES.cargo?.some(s => s.bed === 'engine')).toBe(true)
    // The hoover in Colossal is not the room. It is coming.
    expect(Object.keys(MACHINES).sort()).toEqual(['cargo', 'colossal', 'shop'])
    for (const level of ['cargo', 'shop', 'clouds'] as const) expect(isAired(level)).toBe(true)
    for (const level of ['ship', 'mall', 'silo', 'arcade', 'liner', 'park', 'warzone', 'laboratory', 'sandbox', 'challenge', 'stripmall', 'wildwest', 'manor', 'colossal', 'lastcall'] as const) expect(isAired(level)).toBe(false)
  })
  test('the ship groans round and round without a seam', async () => {
    const random = dice(5), crack = Float32Array.from({ length: 8000 }, (_, i) => (random() * 2 - 1) * Math.exp(-i / 3000)), sides = await stretchCrack([crack], 8000, 8000, 12, random)
    for (const side of sides) {
      let most = 0, step = 0
      for (let i = 0; i < side.length; i++) { most = Math.max(most, Math.abs(side[i])); if (i) step = Math.max(step, Math.abs(side[i] - side[i - 1])) }
      expect(most).toBeLessThanOrEqual(0.801); expect(most).toBeGreaterThan(0.3); expect(Math.abs(side[0] - side[side.length - 1])).toBeLessThanOrEqual(step)
      // Never silent for a whole second
      for (let s = 0; s < 12; s++) expect(loudness(side.subarray(s * 8000, (s + 1) * 8000))).toBeGreaterThan(0.01)
    }
  })
})
