import { MathUtils, Vector3 } from 'three'
import { SHELL_REACH } from './btm'

/**
 * GUNNER'S TRENCH GUN. Nothing happens until it has been racked: the pump all the way back, which throws out the old shell, and
 * all the way forward, which puts in a new one. Then it goes off once, as far as the other end of wherever this is, and it is three
 * seconds before it will again.
 */
export const RELOAD_MS = 3000
/** How far the pump slides, and where it sits on the barrel when it is forward, in the gun's own metres. The gun points down -Z. */
export const PUMP = { travel: 0.17, at: new Vector3(0, -0.045, -0.44), grab: 0.24 } as const
/** Past these two is all the way */
const BACK = 0.8, HOME = 0.18
export type GunNews = 'open' | 'chambered' | null
export class TrenchGun {
  /** 0 is forward, 1 is all the way back */
  slide = 0
  chambered = false
  /** It has been all the way back, and not all the way forward again yet */
  private open = false
  /** Milliseconds: nothing leaves the barrel before then */
  readyAt = 0
  /** Where the pump was when a hand shut on it, and where that hand was along the barrel */
  private held: { slide: number; along: number } | null = null
  get gripped() { return !!this.held }
  grip(along: number) { this.held ??= { slide: this.slide, along } }
  letGo() { this.held = null }
  /** `along` is how far back down the barrel the hand holding it is now, in the gun's own metres */
  pull(along: number): GunNews { return this.held ? this.move(this.held.slide + (along - this.held.along) / PUMP.travel) : null }
  move(slide: number): GunNews {
    this.slide = MathUtils.clamp(slide, 0, 1)
    if (!this.open && this.slide >= BACK) { this.open = true; this.chambered = false; return 'open' }
    if (this.open && this.slide <= HOME) { this.open = false; this.chambered = true; return 'chambered' }
    return null
  }
  cooling(now: number) { return Math.max(0, this.readyAt - now) }
  /** The trigger. `free` is the lever in the sandbox. */
  fire(now: number, free = false): 'bang' | 'click' {
    if (!this.chambered || this.open || this.slide > HOME || !free && now < this.readyAt) return 'click'
    this.chambered = false; this.readyAt = free ? now : now + RELOAD_MS
    return 'bang'
  }
  reset() { this.slide = 0; this.chambered = this.open = false; this.readyAt = 0; this.held = null }
}

const PELLETS = 14, u = new Vector3(), v = new Vector3()
/** Which way each pellet goes: one straight down the middle and the rest round it, always in the same places */
export function buckshot(aim: Vector3, spread = 0.055): Vector3[] {
  u.crossVectors(aim, Math.abs(aim.y) > 0.9 ? v.set(1, 0, 0) : v.set(0, 1, 0)).normalize(); v.crossVectors(u, aim).normalize()
  return Array.from({ length: PELLETS }, (_, i) => { const a = i * 2.4, r = spread * Math.sqrt(i / (PELLETS - 1)); return new Vector3().copy(aim).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).normalize() })
}
export { SHELL_REACH }
