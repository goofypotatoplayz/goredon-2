import { cargoContact } from './cargoLayout'
import { cloudContact } from './clouds'
import { inBtm } from './ground'
import { mallContact } from './mall'
import { MathUtils, Vector3 } from 'three'
import { handContact } from '@/components/ShipCollision'
import { challengeContact } from './challengeWorld'
import type { ChallengeDifficulty } from './dailyReset'

/** Where the camera films from: wherever it is held, the player's own eyes, facing them, or behind them */
export const VIEWS = ['hand', 'first', 'second', 'third'] as const
export type CameraView = typeof VIEWS[number]
export type Control = CameraView | 'video' | 'photo' | 'selfie'
export interface CameraSetup { view: CameraView; photo: boolean; selfie: boolean; /** Degrees from the top of the picture to the bottom */ fov: number }

export const FOV = { min: 30, max: 110, start: 68 }
export const DEFAULT_SETUP: CameraSetup = { view: 'hand', photo: false, selfie: false, fov: FOV.start }
export const nextView = (view: CameraView) => VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]

/** The panel under the screen, in the camera's own space. Buttons are big enough for a fingertip. */
export const CONTROLS: Array<{ id: Control; x: number; y: number; width: number; height: number }> = [
  ...VIEWS.map((id, i) => ({ id, x: -0.0975 + i * 0.065, y: -0.107, width: 0.06, height: 0.036 })),
  ...(['video', 'photo', 'selfie'] as const).map((id, i) => ({ id, x: -0.0867 + i * 0.0867, y: -0.149, width: 0.081, height: 0.036 })),
]
export const pressed = (x: number, y: number): Control | null =>
  CONTROLS.find(c => Math.abs(x - c.x) <= c.width / 2 && Math.abs(y - c.y) <= c.height / 2)?.id ?? null

export const TRACK = { from: -0.083, to: 0.083, y: -0.192 }
/** How far along the bar a field of view sits, 0 to 1, and back again */
export const fovSlide = (fov: number) => (fov - FOV.min) / (FOV.max - FOV.min)
export const fovAt = (x: number) => Math.round(MathUtils.clamp(FOV.min + (x - TRACK.from) / (TRACK.to - TRACK.from) * (FOV.max - FOV.min), FOV.min, FOV.max))

/** Shortens an offset from the player's head so the camera on the end of it stays out of walls and furniture. */
export function cameraRoom(map: string) {
  const touching = map === 'ship' ? handContact : map === 'cargo' ? cargoContact : inBtm(map) ? mallContact : map === 'clouds' ? cloudContact : (point: Vector3) => challengeContact(point, map.replace('challenge-', '') as ChallengeDifficulty)
  const probe = new Vector3()
  return (head: Vector3, offset: Vector3) => {
    const steps = Math.ceil(offset.length() / 0.08)
    for (let i = 3; i <= steps; i++) {
      if (!touching(probe.copy(offset).multiplyScalar(i / steps).add(head))) continue
      offset.multiplyScalar(Math.max(0.12, (i - 2) / steps))
      return
    }
  }
}
