import { MathUtils, Vector3 } from 'three'
import { CHESTS, type ChestId } from './clouds'
import { dice } from './cargoTextures'

/**
 * RAG CROWS. Tarpaulin, coat hangers and a bit of tin for a beak. They look after a chest, and nobody has found out who for. Whoever has been in the
 * clouds longest does their thinking; everybody else is told where they have got to five times a second.
 */
export const CROW = { hits: 2, speed: 6.2, dives: 10.5, /** Metres from the chest that sets them off, and that they give up at */ wakes: 15, leaves: 46, pecks: 0.85, every: 2.4, /** Anybody gliding this fast goes straight through one */ rams: 8.5 } as const
export interface Crow { at: Vector3; going: Vector3; hits: number; /** What it is doing about it */ mood: 'round' | 'dive' | 'off'; wait: number; /** Which one to go for */ after: string | null; seed: number; /** Seconds since it came to bits */ down: number }
export type CrowNews = [x: number, y: number, z: number, hits: number, diving: 0 | 1]
export interface Company { id: string; at: Vector3 }
const v = new Vector3(), w = new Vector3()
export class Flock {
  crows: Crow[] = []; open = false
  /** Milliseconds: when it was opened up, so that it can be shut again */
  since = 0
  readonly spot: typeof CHESTS[number]
  constructor(readonly id: ChestId) { this.spot = CHESTS.find(c => c.id === id)! }
  get awake() { return this.crows.some(c => c.hits > 0) }
  wake(seed = 7) { const r = dice(seed + this.spot.birds); this.crows = Array.from({ length: this.spot.birds }, (_, i) => { const a = i / this.spot.birds * 6.28 + r(); return { at: new Vector3(this.spot.x + Math.sin(a) * 5, this.spot.y - 4 - r() * 3, this.spot.z + Math.cos(a) * 5), going: new Vector3(0, 5, 0), hits: CROW.hits, mood: 'round', wait: 1.2 + i * 0.7 + r(), after: null, seed: r() * 10, down: 0 } }) }
  sleep() { this.crows = [] }
  /** One of them has been hit. Says whether that was the last of them. */
  hit(i: number, hard: number, way: Vector3) { const c = this.crows[i]; if (!c || c.hits <= 0) return false; c.hits -= hard; c.going.copy(way).multiplyScalar(6).y += 2; c.mood = 'off'; c.wait = 1.1; if (c.hits > 0 || this.awake) return false; this.open = true; return true }
  /** Everybody's are the same five times a second, and in between they carry on the way they were going */
  hear(news: readonly CrowNews[]) {
    if (news.length !== this.crows.length) this.wake()
    news.forEach(([x, y, z, hits, diving], i) => { const c = this.crows[i]; if (!c) return; v.set(x, y, z); if (c.at.distanceTo(v) > 6) c.at.copy(v); c.going.copy(v).sub(c.at).multiplyScalar(5); if (hits < c.hits) c.hits = hits; c.mood = diving ? 'dive' : 'round' })
    if (this.crows.length && !this.awake) this.open = true
  }
  told(): CrowNews[] { const r = (n: number) => Math.round(n * 100) / 100; return this.crows.map(c => [r(c.at.x), r(c.at.y), r(c.at.z), c.hits, c.mood === 'dive' ? 1 : 0]) }
  /** `thinks` is whether this is the game that decides. `peck` is told when one of them gets to somebody. */
  step(dt: number, people: readonly Company[], thinks: boolean, peck: (who: string, c: Crow) => void) {
    const nearest = people.reduce((n, p) => Math.min(n, Math.hypot(p.at.x - this.spot.x, p.at.z - this.spot.z)), Infinity)
    if (thinks && this.spot.lock === 'birds' && !this.open) { if (!this.crows.length && nearest < CROW.wakes) this.wake(); else if (this.awake && nearest > CROW.leaves) this.sleep() }
    for (const [i, c] of this.crows.entries()) {
      if (c.hits <= 0) { c.down += dt; c.going.y -= 7 * dt; c.going.multiplyScalar(Math.exp(-0.9 * dt)); c.at.addScaledVector(c.going, dt); continue }
      if (thinks) {
        c.wait -= dt; const prey = c.after ? people.find(p => p.id === c.after) : undefined
        if (c.mood === 'dive' && prey) {
          v.copy(prey.at).sub(c.at); const far = v.length(); w.copy(v).divideScalar(far || 1).multiplyScalar(CROW.dives); c.going.lerp(w, 1 - Math.exp(-3.2 * dt))
          if (far < CROW.pecks) { peck(prey.id, c); c.mood = 'off'; c.wait = 1.3; c.going.multiplyScalar(-0.4).y = 5 } else if (c.wait < -3.4) { c.mood = 'off'; c.wait = 0.8 }
        } else {
          // Round and round, none of them at the same height or quite the same way
          const t = c.seed * 9 + i + performance.now() / 1000 * (0.55 + c.seed * 0.02) * (i % 2 ? -1 : 1), r = 5.6 + Math.sin(c.seed * 7) * 1.8; w.set(this.spot.x + Math.sin(t) * r, this.spot.y + 4.2 + Math.sin(t * 1.7 + c.seed) * 1.3, this.spot.z + Math.cos(t) * r)
          v.copy(w).sub(c.at).clampLength(0, CROW.speed); c.going.lerp(v, 1 - Math.exp(-2.1 * dt))
          if (c.mood === 'off' && c.wait <= 0) { c.mood = 'round'; c.wait = CROW.every * (0.6 + (c.seed % 1)) }
          else if (c.mood === 'round' && c.wait <= 0 && !this.crows.some(o => o.mood === 'dive')) { const near = people.filter(p => p.at.distanceTo(c.at) < 26).sort((a, b) => a.at.distanceTo(c.at) - b.at.distanceTo(c.at))[0]; if (near) { c.after = near.id; c.mood = 'dive'; c.wait = 0 } else c.wait = 1 }
        }
      }
      c.at.addScaledVector(c.going, dt)
    }
  }
  /** The nearest one that is still going, within so many metres */
  near(at: Vector3, reach: number) { let best = -1, close = reach; this.crows.forEach((c, i) => { const far = c.at.distanceTo(at); if (c.hits > 0 && far < close) { close = far; best = i } }); return best }
  /** And the nearest to a line */
  ahead(from: Vector3, aim: Vector3, most: number, wide: number) { let best = -1, close = most; this.crows.forEach((c, i) => { const k = MathUtils.clamp(v.copy(c.at).sub(from).dot(aim), 0, most); if (c.hits > 0 && v.addScaledVector(aim, -k).length() < wide + k * 0.02 && k < close && k > 0) { close = k; best = i } }); return best }
}
export const flocks: readonly Flock[] = CHESTS.map(c => new Flock(c.id))
export const flockOf = (id: ChestId) => flocks.find(f => f.id === id)!
/** For anything with an edge on it, or a trigger: says whether there was one there. components/CloudsPlay.tsx does the telling. */
export const swat: { at: ((at: Vector3, reach: number, hard: number, way: Vector3) => boolean) | null; along: ((from: Vector3, aim: Vector3, most: number, wide: number) => { at: Vector3; hit: (hard: number) => void } | null) | null } = { at: null, along: null }
