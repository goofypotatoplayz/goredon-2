import { Color, MathUtils, Vector3 } from 'three'
import { FLOOD, inLiner, LINER, linerZone, seaAt } from './liner'
import { currentAt, inPark, poolAt } from './park'
import { inSilo, SILO } from './silo'

/**
 * WATER, wherever BTM has any deep enough to matter: the pit of the silo, whatever has got into the liner, and every pool in
 * the waterpark. It holds up whoever is in it, slows them down, and goes where it is pushed: a hand swept back through it
 * sends its owner forwards. A flat screen has no hands, so there it is the walking keys and wherever the view is pointing.
 */
/** How high the water stands over (or under) a place, or -Infinity where there is not any */
export function waterAt(x: number, y: number, z: number): number {
  if (inSilo(z)) return SILO.water
  if (inPark(z)) return poolAt(x, z)?.level ?? -Infinity
  if (inLiner(z)) {
    const zone = linerZone(x, y, z), px = x - LINER.x, pz = z - LINER.z
    if (zone === 'boiler' || zone === 'trunk') return seaAt(px, pz, FLOOD.boiler)
    if (zone === 'hall' || zone === 'bath') return seaAt(px, pz, FLOOD.hall)
    return zone === 'side' ? seaAt(px, pz) : -Infinity
  }
  return -Infinity
}
/** What it looks like from inside: what colour everything goes, and what is laid over the whole view */
export type Wetness = 'sea' | 'sump' | 'pool'
export const wetnessAt = (z: number): Wetness => inPark(z) ? 'pool' : inLiner(z) ? 'sea' : 'sump'
export const MURK: Record<Wetness, { deep: Color; veil: string; over: number }> = {
  sea: { deep: new Color(0.018, 0.08, 0.145), veil: '#0e4a78', over: 0.42 }, sump: { deep: new Color(0.018, 0.068, 0.112), veil: '#0c3a52', over: 0.4 }, pool: { deep: new Color(0.024, 0.09, 0.066), veil: '#12503c', over: 0.36 },
}

const G = 9.81
/** How much of somebody has to be under before it is swimming and not wading */
export const AFLOAT = 0.62
/** Held up by a bit more than they weigh, so the top of a head always comes out in the end */
const BUOYANT = 1.12
/** What a hand is worth: metres a second every second, for one going at one metre a second. It goes up as the square. */
const PADDLE = 0.8, PADDLE_MOST = 15
/** Bringing a hand forward for the next one costs this much of what the last one was worth */
const RECOVER = 0.28
/** A flat screen's stroke, and how fast anybody goes in the end */
const FLAT_STROKE = 9.5, FASTEST = 3.7
const w = new Vector3(), push = new Vector3(), flow = new Vector3(), slip = new Vector3()
/** How much of somebody is under, 0 to 1 */
export const sunk = (level: number, feet: number, tall: number) => Number.isFinite(level) ? MathUtils.clamp((level - feet) / Math.max(tall, 0.1), 0, 1) : 0

export interface Swimmer {
  /** Where they touch the ground, or would, and how tall they are standing */
  feet: Vector3; tall: number
  /** Times the size of a player, and times as quick */
  size: number; quick: number
  level: number
  /** Where they are looking, one metre long */
  look: Vector3
  /** Tracked hands: where, and how fast each is going, in the world, compared to the rest of them */
  hands: readonly { at: Vector3; going: Vector3 }[]
  /** A flat screen's: which way, one metre long or nothing */
  stroke: Vector3 | null
}
/** Everything water does to a body in `dt` seconds. Changes `velocity`, and gives back how far under they are. */
export function swim(velocity: Vector3, s: Swimmer, dt: number): number {
  const under = sunk(s.level, s.feet.y, s.tall)
  if (!under) return 0
  const most = FASTEST * s.quick
  if (inPark(s.feet.z)) currentAt(s.feet.x, s.feet.z, flow); else flow.set(0, 0, 0)
  // Up
  velocity.y += G * BUOYANT * under * dt
  // Backwards, by as much as forwards was
  for (const hand of s.hands) {
    const deep = s.level - hand.at.y
    if (deep < 0) continue
    w.copy(hand.going); const speed = w.length() / s.size
    if (speed < 0.25 || !Number.isFinite(speed)) continue
    push.copy(w).divideScalar(-speed * s.size)
    // Towards where they are looking, or up, is a stroke. Anything else is only getting ready for one.
    const meant = Math.max(push.dot(s.look), push.y * 0.9), worth = MathUtils.lerp(RECOVER, 1, MathUtils.smoothstep(meant, -0.1, 0.35))
    velocity.addScaledVector(push, Math.min(PADDLE_MOST, PADDLE * speed * speed) * worth * Math.min(1, deep / 0.12) * s.quick * dt)
  }
  if (s.stroke && under > 0.35) velocity.addScaledVector(s.stroke, FLAT_STROKE * s.quick * Math.min(1, under * 1.4) * dt)
  // It gets thicker the faster anybody goes, and it takes them wherever it is going
  slip.copy(velocity).sub(flow)
  const speed = slip.length(), thick = (0.85 + 0.6 * speed / s.quick) * under
  slip.multiplyScalar(Math.exp(-thick * dt))
  // Nobody comes to a stop the moment they land in it, and nobody swims any faster than this
  if (speed > most) slip.clampLength(0, Math.max(most, speed * Math.exp(-7 * under * dt)))
  velocity.copy(slip).add(flow)
  return under
}

/** Things that happen in it that everybody ought to see and hear. src/components/Splashes.tsx draws them. */
export interface Splash { x: number; y: number; z: number; /** 0 to 1 */ hard: number }
const waiting: Splash[] = []
export const splash = (x: number, y: number, z: number, hard: number) => { if (waiting.length < 24) waiting.push({ x, y, z, hard: MathUtils.clamp(hard, 0, 1) }) }
export const takeSplashes = () => waiting.splice(0)
