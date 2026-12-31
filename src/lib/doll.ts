import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Ground } from './ground'

/**
 * Somebody with nobody in them: a head, two shoulders, the bottom of a middle, and two arms, tied together at the lengths they
 * always were. Every one of them falls on its own, and the ties sort it out afterwards.
 */
export const JOINTS = ['head', 'shoulderL', 'shoulderR', 'hip', 'elbowL', 'handL', 'elbowR', 'handR'] as const
const [HEAD, SL, SR, HIP, EL, HL, ER, HR] = [0, 1, 2, 3, 4, 5, 6, 7]
/** Where each one is on somebody standing up, from the middle of their chest */
export const STANDS: readonly (readonly [number, number, number])[] = [[0, 0.47, 0], [-0.29, 0.16, 0], [0.29, 0.16, 0], [0, -0.22, 0], [-0.38, -0.14, 0.03], [-0.42, -0.44, -0.08], [0.38, -0.14, 0.03], [0.42, -0.44, -0.08]]
/** How far off the floor the middle of each one is kept */
const ROUND = [0.25, 0.17, 0.17, 0.2, 0.08, 0.08, 0.08, 0.08], HEAVY = [1, 1.6, 1.6, 1.8, 0.7, 0.5, 0.7, 0.5]
const far = (a: number, b: number) => Math.hypot(...STANDS[a].map((n, i) => n - STANDS[b][i]))
/** Which two, how far apart, and whether that is as near as they can get, instead of exactly */
const TIES: readonly (readonly [number, number, number, boolean])[] = [
  [SL, SR, far(SL, SR), false], [SL, HIP, far(SL, HIP), false], [SR, HIP, far(SR, HIP), false], [HEAD, SL, far(HEAD, SL), false], [HEAD, SR, far(HEAD, SR), false], [HEAD, HIP, 0.52, true],
  [SL, EL, far(SL, EL), false], [EL, HL, far(EL, HL), false], [SR, ER, far(SR, ER), false], [ER, HR, far(ER, HR), false], [EL, SR, 0.42, true], [ER, SL, 0.42, true], [HL, SL, 0.2, true], [HR, SR, 0.2, true], [HL, HR, 0.18, true], [HEAD, EL, 0.36, true], [HEAD, ER, 0.36, true],
]
const v = new Vector3(), w = new Vector3(), side = new Vector3(), up = new Vector3(), front = new Vector3(), basis = new Matrix4()
export class Doll {
  readonly at = STANDS.map(() => new Vector3()); private readonly was = STANDS.map(() => new Vector3())
  /** Nothing has moved for a while */
  still = false
  /** How hard it last hit something, once */
  thud = 0
  private quiet = 0
  constructor(chest: Vector3, turn: Quaternion, going: Vector3, spin: Vector3 = new Vector3()) { this.pose(chest, turn, going, spin) }
  pose(chest: Vector3, turn: Quaternion, going: Vector3, spin: Vector3) {
    STANDS.forEach((s, i) => { v.set(...s).applyQuaternion(turn); this.at[i].copy(chest).add(v); this.was[i].copy(this.at[i]).addScaledVector(w.crossVectors(spin, v).add(going), -1 / 60) })
    this.still = false; this.quiet = 0
  }
  /** Thrown, or caught by something going past. `from` is where, if it matters: whatever is nearest goes hardest. */
  shove(going: Vector3, from?: Vector3) { this.at.forEach((p, i) => { const k = from ? 1 / (0.6 + p.distanceTo(from)) : 1; this.was[i].addScaledVector(going, -k / 60) }); this.still = false; this.quiet = 0 }
  /** The middle of its chest, and which way it is facing */
  chest(out: Vector3) { return out.copy(this.at[SL]).add(this.at[SR]).multiplyScalar(0.5).lerp(this.at[HIP], 0.42) }
  facing(out: Quaternion) {
    side.copy(this.at[SR]).sub(this.at[SL]).normalize(); up.copy(this.at[SL]).add(this.at[SR]).multiplyScalar(0.5).sub(this.at[HIP]).normalize(); front.crossVectors(side, up)
    if (front.lengthSq() < 1e-6) return out
    front.normalize(); up.crossVectors(front, side)
    return out.setFromRotationMatrix(basis.makeBasis(side, up, front))
  }
  going(out: Vector3) { out.set(0, 0, 0); for (const i of [SL, SR, HIP]) out.add(this.at[i]).sub(this.was[i]); return out.multiplyScalar(60 / 3) }
  /** `hold` is where a hand has it by the chest, if one does */
  step(delta: number, ground: Ground, hold: Vector3 | null = null) {
    if (this.still && !hold) return
    const steps = Math.min(4, Math.max(1, Math.round(delta * 60))), h = 1 / 60
    let moved = 0
    for (let n = 0; n < steps; n++) {
      this.at.forEach((p, i) => {
        const was = this.was[i]; v.copy(p).sub(was).multiplyScalar(0.992)
        const fast = v.length(); if (fast > 0.7) v.multiplyScalar(0.7 / fast)
        was.copy(p); p.add(v); p.y -= 9.81 * h * h; moved = Math.max(moved, fast)
      })
      for (let pass = 0; pass < 5; pass++) {
        if (hold) { const c = this.chest(w).sub(hold).multiplyScalar(-0.75); for (const i of [SL, SR, HIP]) this.at[i].add(c) }
        for (const [a, b, long, least] of TIES) {
          v.copy(this.at[b]).sub(this.at[a]); const now = v.length() || 1e-5; if (least && now > long) continue
          const share = HEAVY[b] / (HEAVY[a] + HEAVY[b]); v.multiplyScalar((now - long) / now); this.at[a].addScaledVector(v, share); this.at[b].addScaledVector(v, share - 1)
        }
      }
      // Whoever is carrying it has walls to worry about. It goes where they do.
      this.at.forEach((p, i) => {
        const was = this.was[i], low = ground.floor(w.copy(p).setY(Math.max(p.y, was.y) + 0.1)) + ROUND[i]
        if (p.y < low) { const fell = was.y - p.y; if (fell > 0.04) this.thud = Math.max(this.thud, fell * 60); p.y = low; was.y = low + Math.min(0, fell) * 0.12; was.x += (p.x - was.x) * 0.32; was.z += (p.z - was.z) * 0.32 }
        else if (!hold) { const wall = ground.contact(p); if (wall && wall.y < 0.5) { const into = v.copy(p).sub(was).dot(wall); if (into < 0) { if (into < -0.05) this.thud = Math.max(this.thud, -into * 60); p.addScaledVector(wall, -into * 1.15) } } }
      })
    }
    this.quiet = moved < 0.012 ? this.quiet + delta : 0
    if (this.quiet > 0.8 && !hold) { this.still = true; this.at.forEach((p, i) => this.was[i].copy(p)) }
  }
}
