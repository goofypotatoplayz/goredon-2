import { Quaternion, Vector3 } from 'three'
import { BOARD, PITCH, PLANS, RISE, works, type Brick, type BrickSolid, type Bricks, type Gear, type Triple, type WorkKind } from './colossalBricks'
import type { Moving, Part } from './colossalMoving'
import type { Solid } from './solids'

/**
 * BRICKS WITH A MOTOR IN THEM. A drawbridge on a winch, a gate that drops, a lift on a pair of scissors, something to go round and round
 * on, and something nobody should stand on for long.
 *
 * Every one of them comes down to a number between nothing and one, and a lever. Everything else is worked out from that number: where
 * each bit of it is, how it is drawn, what there is to stand on, and what is in the way. So all anybody else has to be told is the number.
 * All of it in room metres, from the middle of the underneath of the brick, with its front towards +z.
 */
export const DECK = { long: 0.43, wide: PITCH * 4 - 0.014, thick: 0.016, y: 0.0168, z: PITCH + 0.004, up: 1.54, /** Where the chains are fixed: on the tower, and how far along the deck */ eye: RISE * 4.25, hold: 0.94 } as const
export const GRILLE = { wide: PITCH * 4 - 0.012, high: RISE * 3 - 0.008, thick: 0.014 } as const
export const HOIST = { half: 0.152, thick: 0.02, rest: 0.0725, rise: 0.86, stages: 3, arm: 0.297 } as const
export const DISC = { r: 0.156, thick: 0.022, y: 0.0785, /** Turns a second */ fast: 0.2 } as const
export const SPRING = { long: 0.3, wide: 0.146, thick: 0.013, y: 0.058, z: -PITCH * 2 + 0.012, up: 0.92, /** What it does to people, in their own metres a second: up, and along */ throws: [9.8, 5.6] as const, /** How long it lets anybody stand there first */ waits: 0.55 } as const
/** Seconds from one end to the other, how fast it gets going, and what is written on the lever */
export const MOTOR: Record<WorkKind, { takes: number; back?: number; does: readonly [off: string, on: string] }> = {
  drawbridge: { takes: 2.7, does: ['to lower the bridge', 'to raise the bridge'] }, gate: { takes: 1.8, back: 1.1, does: ['to raise the gate', 'to drop the gate'] }, lift: { takes: 3.6, does: ['to go up', 'to go down'] },
  turntable: { takes: 5, does: ['to start it going round', 'to stop it'] }, springboard: { takes: 0.09, back: 1, does: ['to let it go', 'to let it go'] },
}
/** Where the levers are. The one on a lift goes up with it. Second is which way it sticks out. */
export function levers(kind: WorkKind, k: number): readonly { at: Triple; back?: boolean }[] {
  switch (kind) {
    case 'drawbridge': return [{ at: [PITCH * 2.5, 0.1, PITCH + 0.008] }, { at: [-PITCH * 2.5, 0.1, -PITCH - 0.008], back: true }]
    case 'gate': return [{ at: [PITCH * 2.5, 0.1, PITCH / 2 + 0.008] }, { at: [-PITCH * 2.5, 0.1, -PITCH / 2 - 0.008], back: true }]
    case 'lift': return [{ at: [0.12, 0.046, PITCH * 2 + 0.004] }, { at: [-0.128, HOIST.rest + HOIST.thick + k * HOIST.rise + 0.078, -0.132] }]
    case 'turntable': return [{ at: [0.128, 0.05, PITCH * 2 + 0.004] }]
    case 'springboard': return [{ at: [0, 0.028, PITCH * 2 + 0.004] }]
  }
}
/** One step. True when it has just got to the end of it. */
export function run(kind: WorkKind, g: Gear, dt: number): boolean {
  g.stuck = Math.max(0, g.stuck - dt); if (kind === 'turntable') { const want = g.to * DISC.fast; g.v += Math.max(-dt * 0.09, Math.min(dt * 0.09, want - g.v)); g.k = (g.k + g.v * dt) % 1; return false }
  const gone = g.to - g.k; if (Math.abs(gone) < 1e-4) { g.k = g.to; g.v = 0; return false }
  const m = MOTOR[kind], down = kind === 'drawbridge' ? gone < 0 : kind === 'gate' || kind === 'springboard' ? gone < 0 : false, top = 1 / (down && m.back ? m.back : m.takes), pull = top * (m.takes < 0.5 && !down ? 60 : 4.5), slow = Math.sqrt(2 * pull * Math.abs(gone)) + 0.02, way = Math.sign(gone)
  g.v += Math.max(-pull * dt * 2, Math.min(pull * dt, way * Math.min(top, slow) - g.v)); if (Math.abs(g.v) > slow) g.v = way * slow; const step = g.v * dt
  if (Math.abs(step) >= Math.abs(gone) && Math.sign(step) === way) { g.k = g.to; g.v = 0; if (kind === 'springboard' && g.to === 1) g.to = 0; return true } g.k = Math.min(1, Math.max(0, g.k + step)); return false
}
export const running = (kind: WorkKind, g: Gear) => kind === 'turntable' ? Math.abs(g.v) > 1e-3 || g.to > 0 : g.k !== g.to || g.v !== 0
/** How far off flat the deck is, and the board of the springboard */
export const deckTilt = (k: number) => (1 - k) * DECK.up, springTilt = (k: number) => k * SPRING.up
interface Bit { id: string; shape: Part['shape']; at: Triple; /** Up from +z, about whatever it is hinged on */ tilt: number; /** Round, for the one that goes round */ spin: number; half: Triple }
/** The solid moving bits of one, which is never more than one of them */
export function bits(kind: WorkKind, k: number): Bit {
  switch (kind) {
    case 'drawbridge': { const t = deckTilt(k), s = Math.sin(t), c = Math.cos(t), l = DECK.long / 2, h = DECK.thick / 2; return { id: 'deck', shape: 'slab', at: [0, DECK.y + s * l + c * h, DECK.z + c * l + s * h], tilt: t, spin: 0, half: [DECK.wide / 2, h, l] } }
    case 'gate': return { id: 'grille', shape: 'slab', at: [0, 0.006 + GRILLE.high / 2 + k * (RISE * 3 - 0.01), 0], tilt: 0, spin: 0, half: [GRILLE.wide / 2, GRILLE.high / 2, GRILLE.thick / 2] }
    case 'lift': return { id: 'platform', shape: 'slab', at: [0, HOIST.rest + HOIST.thick / 2 + k * HOIST.rise, 0], tilt: 0, spin: 0, half: [HOIST.half, HOIST.thick / 2, HOIST.half] }
    case 'turntable': return { id: 'disc', shape: 'drum', at: [0, DISC.y + DISC.thick / 2, 0], tilt: 0, spin: k * Math.PI * 2, half: [DISC.r, DISC.thick / 2, DISC.r] }
    case 'springboard': { const t = springTilt(k), s = Math.sin(t), c = Math.cos(t), l = SPRING.long / 2; return { id: 'board', shape: 'slab', at: [0, SPRING.y + s * l + SPRING.thick / 2, SPRING.z + c * l], tilt: t, spin: 0, half: [SPRING.wide / 2, SPRING.thick / 2, l] } }
  }
}
const v = new Vector3(), at = new Vector3(), turn = new Quaternion(), q = new Quaternion(), UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), here = new Vector3()
/** The middle of the underneath of one */
export const footOf = (b: Brick, out: Vector3) => out.set(0, -PLANS[b.kind].tall * RISE / 2, 0).applyQuaternion(b.turn).add(b.at)
/** From its own terms to everybody else's */
export const outOf = (b: Brick, [x, y, z]: readonly number[], out: Vector3) => { footOf(b, here); return out.set(x, y, z).applyQuaternion(b.turn).add(here) }
/** What there is of it to stand on, for people */
export function intoMoving(b: Brick, moving: Moving) { if (!b.gear || !b.set || !works(b.kind)) return; const bit = bits(b.kind, b.gear.k); outOf(b, bit.at, at); turn.copy(b.turn); if (bit.spin) turn.multiply(q.setFromAxisAngle(UP, bit.spin)); if (bit.tilt) turn.multiply(q.setFromAxisAngle(RIGHT, -bit.tilt)); moving.put(`${b.id}|${bit.id}`, bit.shape, at, turn, bit.half) }
/** And for cars, loose bricks and big hands, which only know about things that stand up straight: the same, cut across into slices */
export function slices(b: Brick, k = b.gear?.k ?? 0): BrickSolid[] {
  if (!b.set || !works(b.kind)) return []; const bit = bits(b.kind, k), odd = b.set[3] % 2 === 1, out: BrickSolid[] = [], add = (z: number, y: number, hx: number, hy: number, hz: number) => { outOf(b, [bit.at[0], y, z], v); out.push({ of: b.id, x: v.x, z: v.z, hx: odd ? hz : hx, hz: odd ? hx : hz, bottom: v.y - hy, top: v.y + hy, ...(bit.shape === 'drum' && { round: true }) }) }
  if (!bit.tilt) { add(bit.at[2], bit.at[1], bit.half[0], bit.half[1], bit.half[2]); return out }
  const many = 12, s = Math.sin(bit.tilt), c = Math.cos(bit.tilt), l = bit.half[2]; for (let i = 0; i < many; i++) { const d = ((i + 0.5) / many * 2 - 1) * l; add(bit.at[2] + c * d, bit.at[1] + s * d, bit.half[0], s * l / many + c * bit.half[1], c * l / many + s * bit.half[1]) } return out
}
/** Whether something would be in the way of it there. Whoever is asking says who is standing about, as somewhere for their feet and how tall they are. */
export function blocked(b: Brick, k: number, bricks: Bricks, people: readonly { feet: Vector3; tall: number }[]): 'brick' | 'person' | null {
  if (!b.set || !b.gear || b.kind === 'turntable' || b.kind === 'springboard') return null; const mine = slices(b, k), up = k > b.gear.k, foot = b.at.y - PLANS[b.kind].tall * RISE / 2
  for (const s of mine) {
    const about: readonly Solid[] = bricks.fixed(s.x, s.z); for (const o of about) { const of = (o as BrickSolid).of; if (!of || of === b.id || o.gone) continue; if (o.top > foot + 0.02 && o.top > s.bottom + 0.004 && o.bottom < s.top - 0.004 && Math.abs(o.x - s.x) < o.hx + s.hx - 0.008 && Math.abs(o.z - s.z) < o.hz + s.hz - 0.004) return 'brick' }
    // It only matters if it is on its way down on top of them, or up into them against something
    if (!up || b.kind === 'drawbridge') for (const p of people) if (p.feet.y + p.tall > s.bottom && p.feet.y + 0.02 < s.bottom && Math.abs(p.feet.x - s.x) < s.hx + 0.012 && Math.abs(p.feet.z - s.z) < s.hz + 0.012) return 'person'
  } return null
}
/** How high the top of its board is, roughly, over the green one: somewhere to put what it says to press */
export const crown = (b: Brick) => b.at.y + PLANS[b.kind].tall * RISE / 2 - BOARD
/** The nearest lever to somewhere, on anything that is pushed on */
export function leverNear(bricks: Bricks, spot: Vector3, reach: number): { brick: Brick; at: Vector3 } | null {
  let best: { brick: Brick; at: Vector3 } | null = null, near = reach; for (const b of bricks.all.values()) if (b.set && b.gear && works(b.kind)) for (const l of levers(b.kind, b.gear.k)) { const d = outOf(b, l.at, v).distanceTo(spot); if (d < near) { near = d; best = { brick: b, at: v.clone() } } } return best
}
export const leverSays = (b: Brick) => works(b.kind) ? MOTOR[b.kind].does[b.gear && b.gear.to > 0 ? 1 : 0] : ''
