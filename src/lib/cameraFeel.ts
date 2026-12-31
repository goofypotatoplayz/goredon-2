import { MathUtils } from 'three'
import type { Object3D } from 'three'
import { comfort } from './comfort'
import { FEEL } from './tuning'

/** Bumps waiting to be felt. Anything in the game can add to them. */
const now = { trauma: 0, recoil: 0, dip: 0, dipSpeed: 0, phase: 0, moving: 0, roll: 0, time: 0, blink: 0 }

/** A jolt: 1 is something heavy landing next to you */
export const jolt = (amount: number) => { now.trauma = Math.min(1, now.trauma + amount) }
export const kick = (amount: number) => { now.recoil = Math.min(2.5, now.recoil + amount) }
export const land = (speed: number) => { now.dipSpeed -= MathUtils.clamp(speed, 0, 8) * FEEL.camera.landing * 2.2 }
/** Eyes shut for a moment, so being put somewhere else never shows as a cut */
export const blink = () => { now.blink = 1 }
/** 1 shut, 0 open */
export const eyelids = () => MathUtils.smoothstep(now.blink, 0, 0.8)
export const calmCamera = () => { Object.assign(now, { trauma: 0, recoil: 0, dip: 0, dipSpeed: 0, moving: 0, roll: 0 }) }

export interface Motion { /** Metres per second over the ground */ speed: number; grounded: boolean; sliding: boolean; /** Sideways speed as seen by the player */ strafe: number; /** Metres to the next footfall, 0 to 1 */ step: number; foot: number; /** Headsets, scenes and lockers hold the view still */ still: boolean }

/** Moves the holder of the flat screen's camera, never the camera itself, which belongs to the mouse. */
export function feelCamera(node: Object3D, dt: number, motion: Motion) {
  const { camera } = FEEL, amount = comfort.get().shake
  now.time += dt
  now.blink = Math.max(0, now.blink - dt / Math.max(0.05, camera.blink))
  now.trauma *= Math.exp(-3.2 * dt); now.recoil *= Math.exp(-11 * dt)
  // Knees: a stiff spring that takes landings and lets go of them again
  now.dipSpeed += (-now.dip * 170 - now.dipSpeed * 19) * dt; now.dip += now.dipSpeed * dt
  now.moving = MathUtils.damp(now.moving, motion.grounded && !motion.sliding ? MathUtils.clamp(motion.speed / 5, 0, 1) : 0, 8, dt)
  now.roll = MathUtils.damp(now.roll, MathUtils.clamp(-motion.strafe * camera.sway, -0.05, 0.05) + (motion.sliding ? 0.025 : 0), 6, dt)
  if (motion.still) { node.position.set(0, 0, 0); node.rotation.set(0, 0, 0); return }
  // Lowest as each foot lands, leaning over it
  const beat = (motion.step + motion.foot) * Math.PI, bob = camera.bob * now.moving * amount
  const shake = now.trauma ** 2 * camera.shake * amount, t = now.time
  const noise = (seed: number) => Math.sin(t * 31 + seed * 7) * 0.6 + Math.sin(t * 47.3 + seed * 13) * 0.4
  node.position.set(Math.sin(beat) * bob * 0.6 + noise(1) * shake, -Math.abs(Math.cos(beat)) * bob + bob * 0.5 + now.dip * amount + noise(2) * shake, 0)
  node.rotation.set(0, 0, now.roll * amount + noise(3) * shake * 0.6)
}
/** Kick turns the view itself, so aim climbs and settles back. Returns how far up to look on top of the mouse. */
export const recoilPitch = () => now.recoil * FEEL.camera.recoil * comfort.get().shake
