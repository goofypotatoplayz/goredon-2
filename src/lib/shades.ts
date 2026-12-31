import { Vector3 } from 'three'

/**
 * What The Royal Knight has under the floor. It puts both claws down, something plays a chord, and for fifteen seconds there are
 * things in the building that go round corners. His own game does the thinking for all of them and tells everybody
 * where they have got to; whoever one of them is holding decides for themselves how that is going. Nothing in here draws, or
 * needs a browser.
 */
export const WAVE = { /** Seconds it lasts, and seconds before there can be another, from when it started */ lasts: 15, again: 26, /** How many come up, and over how long */ many: 8, over: 1.6, /** How long after the claws land the floor goes */ after: 0.35, /** Metres a second. A person runs at a bit less. */ pace: 5.6, /** How near is on top of somebody */ grasp: 0.85, /** Seconds one hangs on before it has had enough */ hangs: 4, /** Health a second, each */ drains: 8.5, /** How much of somebody's stride one costs them, each, and the least they are ever left with */ slows: 0.3, least: 0.28 } as const
export const waveReady = (began: number, now: number) => now - began >= WAVE.again * 1000
/** What is left of somebody's stride with that many on them */
export const strideWith = (many: number) => Math.max(WAVE.least, 1 - many * WAVE.slows)

/** What they need to know about the building: how high the floor is under a place, and whether there is something in it */
export interface Ground { floor: (at: Vector3) => number; solid: (at: Vector3) => boolean }
export interface Meal { id: string; feet: Vector3 }
/** Somewhere it is too bright for them */
export interface Bright { x: number; y: number; z: number; r: number }
export interface Shade { id: number; at: Vector3; yaw: number; /** Who it has hold of */ on: string | null; since: number; path: Vector3[]; planned: number; after: string | null; stuck: number }

const G = 0.5, v = new Vector3(), HEAP = 1100
interface Cell { i: number; j: number; y: number; g: number; f: number; from: Cell | null; done: boolean }
/** Finds ways about a building it has never been in, by feeling for the floor in front of it. What it finds out it remembers, for a second or so. */
export class Feelers {
  private known = new Map<string, number | null>(); private since = -1e9
  constructor(private ground: Ground) {}
  forget(now: number) { if (now - this.since > 1300) { this.since = now; this.known.clear() } }
  /** How high it would be standing there, having come from that height. Null: it would not fit. */
  stand(i: number, j: number, y: number): number | null {
    const key = `${i},${j},${Math.round(y * 5)}`, was = this.known.get(key); if (was !== undefined) return was
    const x = i * G, z = j * G, up = this.ground.floor(v.set(x, y, z)); let ok = up - y < 0.5 && y - up < 3.4
    if (ok) for (const [dx, h, dz] of [[0, 0.42, 0], [0.2, 0.5, 0], [-0.2, 0.5, 0], [0, 0.5, 0.2], [0, 0.5, -0.2]] as const) if (this.ground.solid(v.set(x + dx, up + h, z + dz))) { ok = false; break }
    const got = ok ? up : null; this.known.set(key, got); return got
  }
  /** The way from one place to another, or as near as it could get */
  way(from: Vector3, to: Vector3, most = HEAP): Vector3[] {
    const heap: Cell[] = [], cells = new Map<string, Cell>(), gi = Math.round(to.x / G), gj = Math.round(to.z / G), far = (i: number, j: number, y: number) => { const a = Math.abs(i - gi), b = Math.abs(j - gj); return (Math.max(a, b) + Math.min(a, b) * 0.41) * G + Math.abs(y - to.y) * 1.5 }
    const push = (c: Cell) => { heap.push(c); let n = heap.length - 1; while (n) { const p = (n - 1) >> 1; if (heap[p].f <= heap[n].f) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p } }
    const pop = () => { const top = heap[0], end = heap.pop()!; if (heap.length) { heap[0] = end; let n = 0; for (;;) { const l = n * 2 + 1, r = l + 1; let k = n; if (l < heap.length && heap[l].f < heap[k].f) k = l; if (r < heap.length && heap[r].f < heap[k].f) k = r; if (k === n) break; [heap[k], heap[n]] = [heap[n], heap[k]]; n = k } } return top }
    const start: Cell = { i: Math.round(from.x / G), j: Math.round(from.z / G), y: from.y, g: 0, f: 0, from: null, done: false }; push(start); let best = start, least = far(start.i, start.j, start.y)
    for (let n = 0; n < most && heap.length; n++) {
      const c = pop(); if (c.done) continue; c.done = true
      const left = far(c.i, c.j, c.y); if (left < least) { least = left; best = c } if (Math.abs(c.i - gi) < 2 && Math.abs(c.j - gj) < 2 && Math.abs(c.y - to.y) < 1.2) { best = c; break }
      for (const [di, dj, d] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]] as const) {
        const i = c.i + di, j = c.j + dj, y = this.stand(i, j, c.y); if (y === null || d > 1 && (this.stand(c.i + di, c.j, c.y) === null || this.stand(c.i, c.j + dj, c.y) === null)) continue
        const key = `${i},${j},${Math.round(y)}`, g = c.g + d * G, was = cells.get(key); if (was && was.g <= g + 1e-6) continue
        const next: Cell = { i, j, y, g, f: g + far(i, j, y) * 1.35, from: c, done: false }; cells.set(key, next); push(next)
      }
    }
    const out: Vector3[] = []; for (let c: Cell | null = best; c?.from; c = c.from) out.push(new Vector3(c.i * G, c.y, c.j * G)); return out.reverse()
  }
}

export interface Told { /** Gone, and why: the light got it, somebody knocked it off, it had had enough, or its time was up */ went: { at: Vector3; how: 'burnt' | 'off' | 'full' | 'over' }[]; caught: { id: number; who: string }[] }
/** All of them that are up at the moment, for whichever game is doing the thinking */
export class Brood {
  readonly shades: Shade[] = []; readonly rift = new Vector3(); yaw = 0; began = -1e9; private made = 0; private turn = 0; private count = 0
  private feelers: Feelers
  constructor(private ground: Ground, private random: () => number = Math.random) { this.feelers = new Feelers(ground) }
  get up() { return this.shades.length > 0 }
  live(now: number) { return now - this.began < WAVE.lasts * 1000 }
  /** The floor goes. Whatever was already about goes back down it. */
  open(at: Vector3, yaw: number, now: number) { this.shades.length = 0; this.rift.copy(at); this.yaw = yaw; this.began = now; this.made = 0 }
  end() { this.shades.length = 0; this.began = -1e9 }
  /** Knocked off, or killed: one of them, by its number */
  off(id: number, told: Told, how: Told['went'][number]['how'] = 'off') { const n = this.shades.findIndex(s => s.id === id); if (n < 0) return; told.went.push({ at: this.shades[n].at.clone(), how }); this.shades.splice(n, 1) }
  update(dt: number, now: number, meals: readonly Meal[], bright: readonly Bright[], lure: Vector3 | null = null): Told {
    const told: Told = { went: [], caught: [] }, age = (now - this.began) / 1000; this.feelers.forget(now)
    if (age > WAVE.lasts) { for (const s of [...this.shades]) this.off(s.id, told, 'over'); return told }
    // Up they come, one after another, along the crack
    while (this.made < WAVE.many && age > WAVE.after + WAVE.over * this.made / WAVE.many) {
      const k = (this.made / (WAVE.many - 1) - 0.5) * 2.2; this.made++; v.set(this.rift.x + Math.cos(this.yaw) * k, this.rift.y, this.rift.z - Math.sin(this.yaw) * k); const at = v.clone(); if (this.ground.solid(v.setY(at.y + 0.45))) at.copy(this.rift)
      this.shades.push({ id: ++this.count % 1000, at, yaw: this.yaw + this.random() * 6, on: null, since: now, path: [], planned: -1e9, after: null, stuck: 0 })
    }
    for (const s of [...this.shades]) {
      if (bright.some(b => Math.hypot(b.x - s.at.x, b.z - s.at.z) < b.r && Math.abs(b.y - s.at.y) < 3)) { this.off(s.id, told, 'burnt'); continue }
      if (s.on) {
        const meal = meals.find(m => m.id === s.on); if (!meal) { s.on = null; s.planned = -1e9 } else { s.at.copy(meal.feet); if (now - s.since > WAVE.hangs * 1000) this.off(s.id, told, 'full'); continue }
      }
      // Whoever is nearest. Two flights of stairs away is not near, and nor is somebody with three on them already.
      const cost = (m: Meal) => m.feet.distanceTo(s.at) + Math.abs(m.feet.y - s.at.y) * 3 + this.shades.filter(o => o.on === m.id).length * 5, meal = lure ? null : meals.reduce<Meal | null>((best, m) => !best || cost(m) < cost(best) ? m : best, null), goal = lure ?? meal?.feet
      if (!goal) continue
      const near = Math.hypot(goal.x - s.at.x, goal.z - s.at.z); if (meal && near < WAVE.grasp && Math.abs(goal.y - s.at.y) < 1.5) { s.on = meal.id; s.since = now; told.caught.push({ id: s.id, who: meal.id }); continue }
      if (lure && near < 1.6) continue
      if (s.after !== (meal?.id ?? 'lure')) { s.after = meal?.id ?? 'lure'; s.planned = -1e9 }
      // One of them thinks at a time
      if (now - s.planned > 650 && this.turn !== now) { this.turn = now; s.planned = now + this.random() * 200; s.path = this.feelers.way(s.at, goal) }
      let left = WAVE.pace * (0.85 + (s.id % 5) * 0.07) * dt
      while (left > 0 && s.path.length) { const to = s.path[0], x = to.x - s.at.x, z = to.z - s.at.z, d = Math.hypot(x, z); if (d < 0.02) { s.at.y = to.y; s.path.shift(); continue } const go = Math.min(d, left); s.yaw = Math.atan2(x, z); s.at.x += x / d * go; s.at.z += z / d * go; s.at.y += (to.y - s.at.y) * Math.min(1, go / d); left -= go; if (go === d) s.path.shift() }
      // Nothing in the way of the last bit
      if (left > 0 && near < 1.4 && Math.abs(goal.y - s.at.y) < 1.5) { s.yaw = Math.atan2(goal.x - s.at.x, goal.z - s.at.z); s.at.x += Math.sin(s.yaw) * Math.min(left, near); s.at.z += Math.cos(s.yaw) * Math.min(left, near) }
    }
    return told
  }
}

// ---- What is said about it -----------------------------------------------------------------------
type Triple = [number, number, number]
export type ShadeAt = [id: number, x: number, y: number, z: number, yaw: number, on: string]
export type WaveNews = { kind: 'wave'; what: 'open'; at: Triple; yaw: number } | { kind: 'wave'; what: 'run'; all: ShadeAt[] } | { kind: 'wave'; what: 'off'; id: number; of: string }
export function readWaveNews(v: Record<string, unknown>): WaveNews | null {
  const fine = (n: unknown, most = 5000): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < most, name = (s: unknown): s is string => typeof s === 'string' && s.length <= 80, number = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1000
  if (v.what === 'open') return Array.isArray(v.at) && v.at.length === 3 && v.at.every(n => fine(n)) && fine(v.yaw, 20) ? { kind: 'wave', what: 'open', at: v.at as Triple, yaw: v.yaw } : null
  if (v.what === 'off') return number(v.id) && name(v.of) ? { kind: 'wave', what: 'off', id: v.id as number, of: v.of } : null
  return v.what === 'run' && Array.isArray(v.all) && v.all.length <= WAVE.many && v.all.every(s => Array.isArray(s) && s.length === 6 && number(s[0]) && s.slice(1, 4).every(n => fine(n)) && fine(s[4], 20) && name(s[5])) ? { kind: 'wave', what: 'run', all: v.all as ShadeAt[] } : null
}
