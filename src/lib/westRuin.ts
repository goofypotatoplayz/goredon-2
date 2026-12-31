import { Vector3 } from 'three'
import type { Solid } from './solids'
import type { Breakable } from './wreckage'

/**
 * WHAT IS HOLDING UP WHAT. Everything in Small Mercy that can be hit is a part, every part knows what it is stood on, and when
 * enough of that has gone it comes down as well. Whoever does the hitting says which parts went. Everybody else works out the
 * rest for themselves, from the same drawings, and gets the same answer. Nothing in here needs a browser.
 */
export type Stuff = 'board' | 'log' | 'post' | 'glass' | 'adobe' | 'stone' | 'iron' | 'cloth' | 'barrel' | 'crate' | 'water' | 'powder' | 'roof' | 'cactus'
export type Triple = readonly [number, number, number]
export interface Way { /** How hard it has to be hit, where a fist is 1 */ strength: number; /** Pieces it comes apart into, at most */ bits: number; shape: 'splinter' | 'shard' | 'lump' | 'stave' | 'scrap'; colour: Triple; dust: Triple }
export const STUFF: Record<Stuff, Way> = {
  board: { strength: 1.5, bits: 11, shape: 'splinter', colour: [0.66, 0.54, 0.4], dust: [0.62, 0.52, 0.38] },
  log: { strength: 3.4, bits: 9, shape: 'splinter', colour: [0.5, 0.36, 0.24], dust: [0.5, 0.4, 0.29] },
  post: { strength: 0.9, bits: 6, shape: 'splinter', colour: [0.56, 0.42, 0.29], dust: [0.6, 0.5, 0.36] },
  roof: { strength: 1.8, bits: 12, shape: 'splinter', colour: [0.46, 0.38, 0.31], dust: [0.5, 0.43, 0.34] },
  glass: { strength: 0.22, bits: 14, shape: 'shard', colour: [0.72, 0.86, 0.88], dust: [0.7, 0.76, 0.76] },
  adobe: { strength: 2.4, bits: 12, shape: 'lump', colour: [0.74, 0.55, 0.38], dust: [0.78, 0.6, 0.42] },
  stone: { strength: 4.2, bits: 12, shape: 'lump', colour: [0.66, 0.6, 0.52], dust: [0.68, 0.62, 0.54] },
  iron: { strength: 5, bits: 7, shape: 'scrap', colour: [0.36, 0.35, 0.34], dust: [0.44, 0.38, 0.32] },
  cloth: { strength: 0.4, bits: 5, shape: 'splinter', colour: [0.8, 0.75, 0.62], dust: [0.7, 0.62, 0.5] },
  barrel: { strength: 0.7, bits: 9, shape: 'stave', colour: [0.5, 0.35, 0.22], dust: [0.6, 0.5, 0.36] },
  crate: { strength: 0.7, bits: 8, shape: 'splinter', colour: [0.66, 0.52, 0.34], dust: [0.6, 0.5, 0.36] },
  water: { strength: 3, bits: 16, shape: 'stave', colour: [0.48, 0.36, 0.25], dust: [0.7, 0.72, 0.7] },
  cactus: { strength: 0.6, bits: 8, shape: 'lump', colour: [0.36, 0.5, 0.26], dust: [0.5, 0.62, 0.34] },
  powder: { strength: 0.5, bits: 12, shape: 'stave', colour: [0.55, 0.16, 0.1], dust: [0.2, 0.17, 0.15] },
}
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Part {
  id: number; what: Stuff; strength: number
  /** Which of the yard's solid things it is, and which are what is left once it has gone */
  solids: number[]; rest: number[]
  box: Box; /** What it is stood on. All of them come before it. */ on: number[]
  /** How much of that has to be left, from nothing to all of it */
  keeps: number
  /** Down where it stood, or over in one piece about its own foot, which way being whichever way it was hit */
  falls: 'drop' | 'topple'; /** Metres to the ground from its foot */ high: number
}
/** How something is: up, gone but with some of it still in the ground, or gone altogether */
export const UP = 0, STUMP = 1, GONE = 3
/** Metres either side of a very big one */
export const BLAST = 4.6
export const touches = (b: Box, x: number, y: number, z: number, r: number) => { const dx = Math.max(b.x0 - x, 0, x - b.x1), dy = Math.max(b.y0 - y, 0, y - b.y1), dz = Math.max(b.z0 - z, 0, z - b.z1); return dx * dx + dy * dy + dz * dz <= r * r }
export const middle = (b: Box, out: Vector3) => out.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)

export interface Fall { part: Part; /** Hit, rather than let down */ hit: boolean; /** Seconds until it goes: whatever was furthest from the trouble goes last */ after: number }
/** Everything in one place that breaks, and what has been done to it. Everything is measured from the middle of the yard. */
export class Ruin {
  readonly state: Uint8Array
  private readonly worn: Float32Array
  private readonly squares = new Map<number, Part[]>()
  /** Everything that stands on each of them */
  private readonly over: number[][]
  /** Goes up by one whenever anything changes */
  revision = 0
  constructor(readonly parts: readonly Part[], private readonly solids: readonly Solid[]) {
    this.state = new Uint8Array(parts.length); this.worn = new Float32Array(parts.length); this.over = parts.map(() => [])
    for (const p of parts) { if (!p.id) continue; for (const under of p.on) this.over[under].push(p.id); const { x0, x1, z0, z1 } = p.box; for (let i = Math.floor((x0 - 1) / 6); i <= Math.floor((x1 + 1) / 6); i++) for (let j = Math.floor((z0 - 1) / 6); j <= Math.floor((z1 + 1) / 6); j++) { const k = i * 512 + j, has = this.squares.get(k); if (has) has.push(p); else this.squares.set(k, [p]) } }
  }
  stands = (id: number) => this.state[id] === UP
  get broken() { let n = 0; for (const s of this.state) if (s !== UP) n++; return n }
  /** What is still up within `r` metres, nearest first */
  near(x: number, y: number, z: number, r: number): Part[] {
    const found = new Set<Part>(); for (let i = Math.floor((x - r) / 6); i <= Math.floor((x + r) / 6); i++) for (let j = Math.floor((z - r) / 6); j <= Math.floor((z + r) / 6); j++) for (const p of this.squares.get(i * 512 + j) ?? []) if (this.stands(p.id) && touches(p.box, x, y, z, r)) found.add(p)
    const far = ({ box: b }: Part) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1)) * 8 + Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z); return [...found].sort((a, b) => far(a) - far(b))
  }
  /** Hit there, that hard. Says which parts gave because of it, not counting anything they were holding up. */
  hit(x: number, y: number, z: number, power: number): number[] {
    const gave: number[] = [], wide = power >= 2.4, close = this.near(x, y, z, wide ? 0.5 + power * 0.32 : 0.4); let first = true
    for (const p of close) {
      const { x0, x1, y0, y1, z0, z1 } = p.box, away = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1), Math.max(z0 - z, 0, z - z1))
      // A fist only ever lands on one thing, and whatever glass is anywhere near it
      const share = first ? 1 : wide ? Math.max(0, 1 - away / (0.6 + power * 0.32)) * 0.85 : p.what === 'glass' ? 0.5 : 0; first = false
      if ((this.worn[p.id] += power * share) >= p.strength) gave.push(p.id)
    }
    // And powder does the rest of it by itself
    for (let i = 0; i < gave.length; i++) { const p = this.parts[gave[i]]; if (p.what !== 'powder') continue; const b = p.box, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2; for (const o of this.near(cx, cy, cz, BLAST)) if (!gave.includes(o.id) && (o.what !== 'stone' && o.what !== 'iron' || touches(o.box, cx, cy, cz, BLAST * 0.5))) gave.push(o.id) }
    return gave
  }
  /** Takes those away, and then whatever has not got enough under it any more. Says all of it, in the order it goes. */
  take(ids: readonly number[], from?: { x: number; y: number; z: number }): Fall[] {
    const out: Fall[] = [], c = new Vector3(), late = (p: Part) => from ? Math.min(1.1, middle(p.box, c).distanceTo(c.clone().set(from.x, from.y, from.z)) * 0.055) : 0
    const down = new Set<number>(); for (const id of ids) { const p = this.parts[id]; if (!p || !id || !this.stands(id)) continue; this.state[id] = STUMP; down.add(id); out.push({ part: p, hit: true, after: 0 }) }
    if (!down.size) return out
    const queue = [...down]; for (let i = 0; i < queue.length; i++) for (const id of this.over[queue[i]]) {
      const p = this.parts[id]; if (!this.stands(id)) continue
      let left = 0; for (const under of p.on) if (this.stands(under)) left++
      if (left > 0 && left / p.on.length >= p.keeps) continue
      this.state[id] = STUMP; down.add(id); queue.push(id); out.push({ part: p, hit: false, after: 0.06 + late(p) })
    }
    // Nothing is left sticking up out of a floor that is not there
    const about = new Set([...down, ...[...down].flatMap(d => this.over[d])]); for (const id of about) { const p = this.parts[id]; if (this.state[id] === STUMP && p.on.length && !p.on.some(this.stands)) this.state[id] = GONE }
    this.settle(about); this.revision++; return out
  }
  private settle(ids: Iterable<number>) { for (const id of ids) { const p = this.parts[id], up = this.stands(id); for (const s of p.solids) this.solids[s].gone = !up; for (const s of p.rest) this.solids[s].gone = this.state[id] !== STUMP } }
  /** All of it back up, as if nobody had ever been */
  mend() { if (!this.revision && !this.broken) { this.worn.fill(0); return } this.state.fill(UP); this.worn.fill(0); this.settle(this.parts.keys()); this.revision++ }
  /** What has gone, one letter to every four of them, for somebody who has just walked in */
  tell(): string { let out = ''; for (let i = 0; i < this.state.length; i += 4) { let n = 0; for (let k = 0; k < 4; k++) if (this.state[i + k]) n |= 1 << k; out += n.toString(16) } return out.replace(/0+$/, '') }
  /** And the same, from somebody who was here. Says what that changed. */
  learn(all: string): Fall[] { const ids: number[] = []; [...all].forEach((c, i) => { const n = parseInt(c, 16); for (let k = 0; k < 4; k++) if (n >> k & 1) ids.push(i * 4 + k) }); return this.take(ids.filter(id => id < this.parts.length)) }
}
/** Hits things in a yard that is somewhere, and hands whatever came of it to whoever wants to know */
export function breakable(ruin: Ruin, yard: { x: number; z: number }, gave: (ids: number[], at: Vector3, way: Vector3, power: number) => void, held: (at: Vector3, way: Vector3, power: number, part: Part) => void): Breakable {
  return { strike(at, way, power) { const x = at.x - yard.x, z = at.z - yard.z, close = ruin.near(x, at.y, z, 0.4)[0], ids = ruin.hit(x, at.y, z, power); if (ids.length) { gave(ids, at, way, power); return true } if (close) held(at, way, power, close); return false } }
}
