import { Quaternion, Vector3 } from 'three'
import { BODY_RADIUS, STEP_HEIGHT, stopInto } from './solids'

/**
 * THINGS THAT MOVE AND CAN BE STOOD ON: a giant's arm, the deck of a drawbridge, a lift with somebody in it. Everything else in the game
 * stands up straight and stays where it is (lib/solids.ts). These are any way up they like, and take whoever is holding on along with them.
 */
export interface Part {
  id: string; /** A bone with flesh round it, going along its own y; a plank; or a drum standing on its end */ shape: 'limb' | 'slab' | 'drum'
  at: Vector3; turn: Quaternion; /** Half of it each way. A limb only has a length, and a radius; a drum has its radius in `hx`. */ hx: number; hy: number; hz: number; r: number
  /** Where it was one frame ago */ wasAt: Vector3; wasTurn: Quaternion; /** The last time anybody said where it is */ heard: number
}
/** Anything steeper than this is a wall, however much somebody would like it not to be */
export const WALKS = 0.56
const p = new Vector3(), n = new Vector3(), q = new Quaternion(), w = new Vector3(), c = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, -1, 0)
/** How far outside one a place is, or how far inside if that is less than nothing, and which way is out */
export function gap(part: Part, at: Vector3, out: Vector3): number {
  p.copy(at).sub(part.at).applyQuaternion(q.copy(part.turn).invert()); let d: number
  if (part.shape === 'limb') { const y = Math.min(part.hy, Math.max(-part.hy, p.y)); out.set(p.x, p.y - y, p.z); const far = out.length(); d = far - part.r; if (far > 1e-6) out.multiplyScalar(1 / far); else out.set(1, 0, 0) }
  else if (part.shape === 'drum') { const round = Math.hypot(p.x, p.z), x = round - part.hx, y = Math.abs(p.y) - part.hy, sx = round > 1e-6 ? p.x / round : 1, sz = round > 1e-6 ? p.z / round : 0, up = Math.sign(p.y) || 1; if (x > 1e-7 && y > 1e-7) { d = Math.hypot(x, y); out.set(sx * x / d, up * y / d, sz * x / d) } else if (x > y) { d = x; out.set(sx, 0, sz) } else { d = y; out.set(0, up, 0) } }
  else { const x = Math.abs(p.x) - part.hx, y = Math.abs(p.y) - part.hy, z = Math.abs(p.z) - part.hz; if (Math.max(x, y, z) > 1e-7) { out.set(Math.max(0, x) * Math.sign(p.x), Math.max(0, y) * Math.sign(p.y), Math.max(0, z) * Math.sign(p.z)); d = out.length(); out.multiplyScalar(1 / Math.max(1e-9, d)) } else if (y >= x && y >= z) { d = y; out.set(0, Math.sign(p.y) || 1, 0) } else if (x > z) { d = x; out.set(Math.sign(p.x) || 1, 0, 0) } else { d = z; out.set(0, 0, Math.sign(p.z) || 1) } }
  out.applyQuaternion(part.turn); return d
}
const reach = (part: Part) => part.shape === 'limb' ? part.hy + part.r : Math.hypot(part.hx, part.hy, part.shape === 'drum' ? 0 : part.hz)
export class Moving {
  readonly parts = new Map<string, Part>()
  private stamp = 0
  /** The start of a frame: anything nobody mentions before the end of it has gone */
  begin() { this.stamp++; for (const one of this.parts.values()) { one.wasAt.copy(one.at); one.wasTurn.copy(one.turn) } }
  put(id: string, shape: Part['shape'], at: Vector3, turn: Quaternion, [hx, hy, hz]: readonly [number, number, number], r = 0) {
    let one = this.parts.get(id); if (!one) this.parts.set(id, one = { id, shape, at: at.clone(), turn: turn.clone(), hx, hy, hz, r, wasAt: at.clone(), wasTurn: turn.clone(), heard: 0 })
    one.at.copy(at); one.turn.copy(turn); one.hx = hx; one.hy = hy; one.hz = hz; one.r = r; one.heard = this.stamp; return one
  }
  /** A round one from there to there */
  bone(id: string, from: Vector3, to: Vector3, r: number) { w.copy(to).sub(from); const long = w.length(); return this.put(id, 'limb', c.copy(from).add(to).multiplyScalar(0.5), long > 1e-5 ? q.setFromUnitVectors(UP, w.multiplyScalar(1 / long)) : q.identity(), [0, long / 2, 0], r) }
  end() { for (const [id, one] of this.parts) if (one.heard !== this.stamp) this.parts.delete(id) }
  clear() { this.parts.clear() }
  /** What a hand that size is on, if it is on anything */
  contact(at: Vector3, hand: number): { part: Part; normal: Vector3 } | null { let best: Part | null = null, near = hand; const way = new Vector3(); for (const one of this.parts.values()) { if (at.distanceToSquared(one.at) > (reach(one) + hand) ** 2) continue; const d = gap(one, at, n); if (d < near) { near = d; best = one; way.copy(n) } } return best && { part: best, normal: way } }
  /** How high the top of one is over a spot, if it is anything like flat there */
  top(part: Part, x: number, z: number): number {
    const far = reach(part), low = part.at.y - far; if (Math.hypot(x - part.at.x, z - part.at.z) > far) return -Infinity
    c.set(x, part.at.y + far + 0.001, z); for (let i = 0; i < 40 && c.y > low; i++) { const d = gap(part, c, n); if (d < 2e-4) return n.y >= WALKS ? c.y : -Infinity; c.addScaledVector(DROP, Math.max(d, 2e-4)) } return -Infinity
  }
  /** The highest one there is to stand on under some feet. `step` is how far up those can go without noticing. */
  floor(feet: Vector3, step: number): { part: Part; y: number } | null { let best: Part | null = null, y = -Infinity; for (const one of this.parts.values()) { const t = this.top(one, feet.x, feet.z); if (t > y && t <= feet.y + step) { y = t; best = one } } return best && { part: best, y } }
  /** Gets a body out of all of them. It is as round as anybody is, all the way up. */
  collide(position: Vector3, velocity: Vector3, height: number, radius: number, step: number, ground: number): number {
    for (let pass = 0; pass < 2; pass++) for (const one of this.parts.values()) {
      const far = reach(one) + radius; if (Math.hypot(position.x - one.at.x, position.z - one.at.z) > far || position.y > one.at.y + far || position.y + height < one.at.y - far) continue
      if (this.top(one, position.x, position.z) <= position.y + step && this.top(one, position.x, position.z) > -Infinity) continue
      let deep = 0; const out = w.set(0, 0, 0), rows = Math.max(2, Math.ceil(height / radius)); for (let i = 0; i < rows; i++) { c.set(position.x, position.y + radius + (Math.max(radius * 2, height) - radius * 2) * i / (rows - 1), position.z); const d = radius - gap(one, c, n); if (d > deep) { deep = d; out.copy(n) } }
      if (deep <= 0) continue
      // Squashed against the floor by something overhead: sideways is the only way there is
      if (out.y < 0 && position.y + out.y * deep < ground) { out.y = 0; if (out.lengthSq() < 0.01) out.set(position.x - one.at.x, 0, position.z - one.at.z); if (out.lengthSq() < 1e-8) out.set(1, 0, 0); out.normalize() }
      position.addScaledVector(out, deep); stopInto(velocity, out)
    }
    return this.floor(position, step)?.y ?? -Infinity
  }
  /** Where somewhere on one of them has got to since the last frame */
  through(part: Part, at: Vector3, out: Vector3) { return out.copy(at).sub(part.wasAt).applyQuaternion(q.copy(part.wasTurn).invert()).applyQuaternion(part.turn).add(part.at) }
}
export const BODY = { radius: BODY_RADIUS, step: STEP_HEIGHT, hand: 0.12 } as const
