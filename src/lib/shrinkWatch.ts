import { Vector3 } from 'three'
import type { Camera, Fog, Light, Object3D, PointLight, Scene, SpotLight } from 'three'

/**
 * THE SHRINK WATCH. One button, on a wrist: a tenth of the size, or back. Anywhere at all, except in the middle of a round of Be The
 * Monster, when it locks itself, and puts anybody small back how they were first. Nobody gets to hide down a drain from that.
 *
 * In Colossal it does what the potion does (lib/colossal.ts). Everywhere else is this.
 */
export const SMALL = 0.1
/** What is different about being that small. Somebody a tenth of the size who fell as fast as everybody else would be down before they knew. */
export const LITTLE = { quick: 0.3, falls: 0.34, jump: 1.55, /** Seconds before it goes again */ rests: 0.9 } as const
export type Refused = 'locked' | 'busy' | 'resting' | 'tight'
const listeners = new Set<() => void>()
export const shrink = {
  small: false, locked: false, /** Whether this player has one on */ worn: false, last: -Infinity,
  /** Pressed, and not done anything about yet */
  asked: false,
  subscribe: (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell) } }, isSmall: () => shrink.small,
  /** What to do about a press: which size to be next, or why not */
  press(now: number, small: boolean, busy: boolean): boolean | Refused { if (shrink.locked) return 'locked'; if (now - shrink.last < LITTLE.rests * 1000) return 'resting'; if (busy) return 'busy'; shrink.last = now; return !small },
  set(small: boolean) { if (shrink.small === small) return; shrink.small = small; listeners.forEach(tell => tell()) },
  /** A round is on, or it is not. True if somebody has just been put back because of it. */
  lock(locked: boolean): boolean { shrink.locked = locked; if (!locked || !shrink.small) return false; shrink.set(false); return true },
}
const p = new Vector3()
/** Hands feel for things as far off as a hand is wide, and that is a tenth as far. If they would still be touching it from this much further back, they are touching it. */
export function fine(contact: (at: Vector3) => Vector3 | null, at: Vector3, size: number, hand = 0.12): Vector3 | null { const n = contact(at); return n && contact(p.copy(at).addScaledVector(n, hand * (1 - size))) ? n : null }

/**
 * In a headset everything is measured from an eye that has just got ten times smaller: lamps look ten times further off, the fog comes in,
 * and the far wall is past the end of the world. So for as long as it takes to draw one picture, all of that is ten times bigger. On a screen
 * three leaves the size of the eye out of it, and there is nothing to put right. So it is asked, every time, how big it thinks everything is.
 */
export class LittleEyes {
  private lamps: (PointLight | SpotLight)[] = []; private looked = -Infinity; private readonly was: number[] = []; private fog: [number, number] | null = null; private on = false
  before(scene: Scene, now: number, eye: Camera) {
    const e = eye.matrixWorldInverse.elements, k = Math.hypot(e[0], e[1], e[2]); if (this.on || Math.abs(k - 1) < 0.01) return; this.on = true; if (now - this.looked > 400) { this.looked = now; this.lamps = []; scene.traverse((o: Object3D) => { const l = o as Light & { isPointLight?: boolean; isSpotLight?: boolean }; if (l.isPointLight || l.isSpotLight) this.lamps.push(l as unknown as PointLight) }) }
    this.was.length = 0; for (const l of this.lamps) { this.was.push(l.intensity, l.distance); l.intensity *= k ** l.decay; l.distance *= k } const fog = scene.fog as Fog | null; this.fog = fog ? [fog.near, fog.far] : null; if (fog) { fog.near *= k; fog.far *= k }
  }
  after(scene: Scene) { if (!this.on) return; this.on = false; this.lamps.forEach((l, i) => { l.intensity = this.was[i * 2]; l.distance = this.was[i * 2 + 1] }); const fog = scene.fog as Fog | null; if (fog && this.fog) [fog.near, fog.far] = this.fog }
}
export type Seeing = Camera & { near: number; far: number; updateProjectionMatrix(): void }
