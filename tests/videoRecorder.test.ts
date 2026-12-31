import { expect, test } from 'bun:test'
import { clipName, flipOpaque } from '../src/lib/videoRecorder'

test('pictures from the graphics card are turned the right way up and made solid', () => {
  const upsideDown = Uint32Array.of(3, 4, 1, 2), out = new Uint32Array(4)
  flipOpaque(upsideDown, out, 2, 2)
  expect([...out].map(v => v & 0xffffff)).toEqual([1, 2, 3, 4])
  expect([...out].every(v => v >>> 24 === 255)).toBe(true)
})

test('video files are named after the moment they started', () => {
  const at = new Date(2026, 0, 5, 9, 3, 7)
  expect(clipName(at, 'video/mp4')).toBe('GORE-DON_2026-01-05_09-03-07.mp4')
  expect(clipName(at, 'video/webm')).toBe('GORE-DON_2026-01-05_09-03-07.webm')
})
