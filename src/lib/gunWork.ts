import { Vector3 } from 'three'
import { GUN_RANGE, GUN_STATS, type GunItem } from './guns'

/**
 * Where bullets go once they have left, and what each gun does when they get there. It only works out what happened: whoever
 * pulled the trigger says what there is to hit, and does the hurting. The same for the cargo hold, the sandbox and the crew deck.
 */
export interface Range {
  /** Metres until the first wall, up to `most` */
  wall: (from: Vector3, aim: Vector3, most: number) => number
  /** The first thing in the way that bleeds, or ought to */
  body: (from: Vector3, aim: Vector3, most: number) => { id: string; at: number } | null
  /** Everything there is to hurt, and where the middle of it is */
  all: () => readonly { id: string; at: Vector3 }[]
}
export interface Hit { id: string; at: Vector3; aim: Vector3; /** Bullets it was worth */ worth: number }
export interface Flight { /** Every line anything drew through the air */ legs: [Vector3, Vector3][]; hits: Hit[]; /** Where it met a wall */ walls: Vector3[]; /** Where it went off */ boom: Vector3 | null }

export const BOUNCES = 3, JUMPS = { most: 3, reach: 7 } as const, BOOM = { reach: 4.5 } as const
/** Which way a wall faces, from three rays side by side. Anything too uneven to tell sends it back where it came from. */
function facing(from: Vector3, aim: Vector3, at: number, range: Range): Vector3 {
  const u = new Vector3(Math.abs(aim.y) > 0.9 ? 1 : 0, Math.abs(aim.y) > 0.9 ? 0 : 1, 0).cross(aim).normalize(), w = new Vector3().crossVectors(aim, u), spot = (off: Vector3) => { const start = from.clone().addScaledVector(off, 0.03), far = range.wall(start, aim, at + 1); return Math.abs(far - at) > 0.4 ? null : start.addScaledVector(aim, far) }
  const a = spot(new Vector3()), b = spot(u), c = spot(w); if (!a || !b || !c) return aim.clone().negate()
  const n = b.sub(a).cross(c.sub(a)); if (n.lengthSq() < 1e-12) return aim.clone().negate()
  n.normalize(); return n.dot(aim) > 0 ? n.negate() : n
}
/** One pull of the trigger */
export function fly(gun: GunItem, from: Vector3, aim: Vector3, range: Range, random: () => number = Math.random): Flight {
  const out: Flight = { legs: [], hits: [], walls: [], boom: null }, { pellets = 1 } = GUN_STATS[gun], wide = gun === 'gun-scatter' ? 0.15 : 0.012
  for (let i = 0; i < pellets; i++) {
    const way = aim.clone().add(new Vector3((random() - 0.5) * wide, (random() - 0.5) * wide, (random() - 0.5) * wide)).normalize(), at = from.clone()
    let left = gun === 'gun-scatter' ? 24 : GUN_RANGE, worth = 1
    for (let turn = 0; turn <= (gun === 'gun-bounce' ? BOUNCES : 0); turn++) {
      const wall = range.wall(at, way, left), hit = range.body(at, way, wall), far = hit?.at ?? wall, end = at.clone().addScaledVector(way, far)
      out.legs.push([at.clone(), end])
      if (hit) {
        // Shot falls away to nothing much at the far end of a room
        if (gun === 'gun-scatter') worth *= Math.max(0.25, 1 - Math.max(0, far - 5) / 16)
        out.hits.push({ id: hit.id, at: end, aim: way.clone(), worth }); break
      }
      if (wall >= left - 1e-3) break
      out.walls.push(end); left -= wall; worth *= 1.5
      if (gun !== 'gun-bounce' || turn === BOUNCES || left < 0.2) break
      const n = facing(at, way, wall, range); at.copy(end).addScaledVector(n, 0.02); way.reflect(n).normalize()
    }
  }
  const last = out.legs[out.legs.length - 1][1]
  if (gun === 'gun-arc' && out.hits.length) {
    // From one to the next nearest, through anything thinner than a wall
    const done = new Set([out.hits[0].id]); let here = out.hits[0].at
    for (let jump = 0; jump < JUMPS.most; jump++) {
      const next = range.all().filter(o => !done.has(o.id)).map(o => ({ ...o, away: o.at.distanceTo(here) })).filter(o => o.away < JUMPS.reach && o.away > 1e-3).sort((a, b) => a.away - b.away).find(o => { const way = o.at.clone().sub(here).normalize(); return range.wall(here, way, o.away) >= o.away - 0.5 })
      if (!next) break
      const way = next.at.clone().sub(here).normalize(); done.add(next.id); out.legs.push([here.clone(), next.at.clone()]); out.hits.push({ id: next.id, at: next.at.clone(), aim: way, worth: 0.7 }); here = next.at
    }
  }
  if (gun === 'gun-thump') {
    out.boom = last.clone().addScaledVector(aim, -0.15); const straight = new Set(out.hits.map(h => h.id))
    for (const o of range.all()) {
      const away = o.at.distanceTo(out.boom); if (straight.has(o.id) || away > BOOM.reach) continue
      const way = o.at.clone().sub(out.boom).normalize(); if (away > 0.6 && range.wall(out.boom, way, away) < away - 0.6) continue
      out.hits.push({ id: o.id, at: o.at.clone(), aim: way, worth: 1 - away / BOOM.reach * 0.75 })
    }
  }
  return out
}
/** What everybody else is told: where it started, and everywhere it went */
export const FAN: ReadonlySet<GunItem> = new Set<GunItem>(['gun-scatter'])
export const ends = ({ legs }: Flight): [number, number, number][] => legs.slice(1, 13).map(([, to]) => to.toArray().map(n => Math.round(n * 100) / 100) as [number, number, number])
/** And back into lines, on the other end */
export function legsOf({ from, to, gun, also = [] }: { from: readonly number[]; to: readonly number[]; gun: GunItem; also?: readonly (readonly number[])[] }): [Vector3, Vector3][] {
  const start = new Vector3(from[0], from[1], from[2]), all = [to, ...also].map(p => new Vector3(p[0], p[1], p[2])); return all.map((end, i) => [i && !FAN.has(gun) ? all[i - 1] : start, end])
}
