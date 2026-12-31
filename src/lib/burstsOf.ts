import { Vector3 } from 'three'
/** A lot of small bright or dirty things that go up, come down, and are gone: sparks, smoke, mud and splinters. One list, one draw. */
export interface Speck { at: Vector3; going: Vector3; age: number; life: number; size: number; /** How much bigger it gets */ grows: number; falls: number; drag: number; r: number; g: number; b: number; alpha: number; /** Lit from inside, instead of by whatever is about */ hot: boolean }
export const MOST_SPECKS = 900
export class Specks {
  readonly all: Speck[] = []
  add(at: Vector3, going: Vector3, { life = 1, size = 0.05, grows = 0, falls = 0, drag = 0.6, colour = [1, 1, 1] as readonly [number, number, number], alpha = 1, hot = false } = {}) {
    // The oldest go first. There is always more smoke.
    if (this.all.length >= MOST_SPECKS) this.all.shift()
    this.all.push({ at: at.clone(), going: going.clone(), age: 0, life, size, grows, falls, drag, r: colour[0], g: colour[1], b: colour[2], alpha, hot })
  }
  step(dt: number) {
    let kept = 0
    for (const s of this.all) {
      if ((s.age += dt) >= s.life) continue
      s.going.y -= s.falls * dt; s.going.multiplyScalar(Math.exp(-s.drag * dt)); s.at.addScaledVector(s.going, dt); this.all[kept++] = s
    }
    this.all.length = kept
  }
}
export const specks = new Specks()
const v = new Vector3(), w = new Vector3(), spread = (n: number) => (Math.random() - 0.5) * 2 * n
export function sparks(at: Vector3, aim: Vector3, many: number, fast = 3) { for (let i = 0; i < many; i++) specks.add(at, v.copy(aim).multiplyScalar(fast * (0.3 + Math.random())).add(w.set(spread(fast * 0.6), spread(fast * 0.6), spread(fast * 0.6))), { life: 0.15 + Math.random() * 0.4, size: 0.011 + Math.random() * 0.012, falls: 7, drag: 1.4, colour: Math.random() < 0.6 ? [1.7, 1.25, 0.6] : [0.8, 1.3, 2], hot: true }) }
export function smoke(at: Vector3, going: Vector3, { many = 1, size = 0.12, grows = 0.6, life = 2.2, colour = [0.5, 0.5, 0.5] as readonly [number, number, number], alpha = 0.4, wide = 0.1 } = {}) { for (let i = 0; i < many; i++) specks.add(w.copy(at).add(v.set(spread(wide), spread(wide), spread(wide))).clone(), v.copy(going).add(new Vector3(spread(0.3), spread(0.2), spread(0.3))), { life: life * (0.7 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6), grows, drag: 0.9, colour, alpha }) }
/** Everything there is in a big one: a flash, a ball of it, what was on the ground, and what is left hanging about */
export function burst(at: Vector3, big = 1) {
  specks.add(at, v.set(0, 0, 0), { life: 0.16, size: 1.5 * big, grows: 9 * big, colour: [2.4, 1.9, 1.1], alpha: 0.95, hot: true })
  for (let i = 0; i < 26; i++) specks.add(at, v.set(spread(6), Math.random() * 7, spread(6)).multiplyScalar(big), { life: 0.35 + Math.random() * 0.5, size: 0.3 * big, grows: 1.7 * big, drag: 2.8, colour: [1.9, 0.62 + Math.random() * 0.4, 0.1], alpha: 0.8, hot: true })
  for (let i = 0; i < 34; i++) specks.add(at, v.set(spread(6), 3 + Math.random() * 9, spread(6)).multiplyScalar(Math.sqrt(big)), { life: 1 + Math.random() * 1.2, size: 0.05 + Math.random() * 0.1 * big, falls: 11, drag: 0.4, colour: [0.13, 0.105, 0.075] })
  smoke(at, v.set(0, 1.4, 0), { many: 20, size: 0.7 * big, grows: 1.5 * big, life: 3.4, colour: [0.13, 0.125, 0.12], alpha: 0.5, wide: 0.9 * big })
  sparks(at, v.set(0, 1, 0), 30, 9 * big)
}
