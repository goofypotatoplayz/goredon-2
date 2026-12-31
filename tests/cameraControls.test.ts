import { describe, expect, test } from 'bun:test'
import { Vector3 } from 'three'
import { cameraRoom, CONTROLS, FOV, fovAt, fovSlide, nextView, pressed, TRACK } from '../src/lib/cameraControls'

describe('the camera panel', () => {
  test('every button answers where it is drawn, and none overlap', () => {
    for (const c of CONTROLS) for (const [x, y] of [[0, 0], [0.45, 0.45], [-0.45, -0.45]]) expect(pressed(c.x + x * c.width, c.y + y * c.height)).toBe(c.id)
    expect(pressed(0, TRACK.y)).toBeNull()
    expect(pressed(0.2, -0.1)).toBeNull()
  })
  test('the bar covers the whole range and stops at its ends', () => {
    expect(fovAt(TRACK.from)).toBe(FOV.min); expect(fovAt(TRACK.to)).toBe(FOV.max)
    expect(fovAt(-1)).toBe(FOV.min); expect(fovAt(1)).toBe(FOV.max)
    for (const fov of [30, 47, 68, 110]) expect(fovAt(TRACK.from + fovSlide(fov) * (TRACK.to - TRACK.from))).toBe(fov)
  })
  test('one key goes round every view', () => {
    expect(nextView(nextView(nextView(nextView('hand'))))).toBe('hand')
  })
})

describe('filming from outside', () => {
  test('keeps its distance in the open and stays inside the walls', () => {
    const open = new Vector3(0, 0.5, 2.3)
    cameraRoom('ship')(new Vector3(0, 1.6, 0), open)
    expect(open.z).toBeCloseTo(2.3)
    for (const map of ['ship', 'challenge-easy', 'challenge-impossible']) {
      const head = new Vector3(8, 1.6, 0), offset = new Vector3(2.3, 0.3, 0)
      cameraRoom(map)(head, offset)
      expect(head.x + offset.x).toBeLessThan(8.6)
    }
  })
})
