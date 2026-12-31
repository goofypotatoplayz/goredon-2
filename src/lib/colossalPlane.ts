import { Euler, Quaternion, Vector3 } from 'three'
import type { Moving } from './colossalMoving'
import type { Solid } from './solids'
import { solidFloor } from './solids'
import { onRide, onTipped, type Ride } from './colossalRides'

/**
 * AN AIRLINER, for people eleven centimetres tall. All of the inside of it is there: a floor, walls, a door, and somewhere to put a bag.
 * Whoever is walking about in it goes where it goes, because it is only another thing that moves (lib/colossalMoving.ts).
 */
type Slab = readonly [name: string, x: number, y: number, z: number, hx: number, hy: number, hz: number]
export const CABIN = { half: 0.15, floor: 0.092, roof: 0.333, nose: -0.51, tail: 0.51, door: [0.1, 0.22] as const, /** Where the front bit starts, and where somebody has to stand to have a go */ cockpit: -0.3, stick: [0, 0.1, -0.36] as const } as const
/** Rows, on one side and the other. There is a door in the way of one of them. */
export const ROWS = { right: [-0.18, -0.06, 0.06, 0.18, 0.3], left: [-0.18, -0.06, 0.3] } as const
const seats = ([side, rows]: readonly [number, readonly number[]]): Slab[] => rows.flatMap((z, i): Slab[] => [[`seat${side}${i}`, side * 0.107, 0.108, z, 0.036, 0.017, 0.028], [`back${side}${i}`, side * 0.107, 0.15, z + 0.031, 0.036, 0.055, 0.007]])
export const HULL: readonly Slab[] = [
  ['floor', 0, 0.08, 0, 0.17, 0.012, 0.52], ['roof', 0, 0.345, 0, 0.17, 0.012, 0.52], ['right', 0.165, 0.21, 0, 0.015, 0.125, 0.52],
  ['left-front', -0.165, 0.21, -0.21, 0.015, 0.125, 0.31], ['left-back', -0.165, 0.21, 0.37, 0.015, 0.125, 0.15], ['lintel', -0.165, 0.318, 0.16, 0.015, 0.02, 0.062],
  ['nose', 0, 0.21, -0.525, 0.17, 0.125, 0.015], ['tail', 0, 0.21, 0.525, 0.17, 0.125, 0.015], ['bulkhead-l', -0.104, 0.21, -0.3, 0.048, 0.125, 0.007], ['bulkhead-r', 0.104, 0.21, -0.3, 0.048, 0.125, 0.007],
  ['galley', 0.11, 0.15, 0.44, 0.04, 0.06, 0.05], ['wing-l', -0.55, 0.112, 0.03, 0.38, 0.008, 0.085], ['wing-r', 0.55, 0.112, 0.03, 0.38, 0.008, 0.085], ...seats([1, ROWS.right]), ...seats([-1, ROWS.left]),
]
/** A stair up to the door. It is only there when there is some floor to put it on. */
export const STAIRS: readonly Slab[] = [['step-1', -0.285, 0.015, 0.16, 0.028, 0.015, 0.055], ['step-2', -0.235, 0.03, 0.16, 0.028, 0.03, 0.055], ['step-3', -0.2, 0.045, 0.16, 0.022, 0.045, 0.055]]
const e = new Euler(), turn = new Quaternion(), p = new Vector3()
export const leaning = (r: Pick<Ride, 'pitch' | 'yaw' | 'roll'>, out: Quaternion) => out.setFromEuler(e.set(-r.pitch, r.yaw, -r.roll, 'YXZ'))
export const isParked = (r: Ride) => !r.ruin && !r.held && !r.thrown && Math.abs(r.speed) < 0.05 && Math.abs(r.climb) < 0.02
export function intoCabin(r: Ride, moving: Moving) { leaning(r, turn); for (const [name, x, y, z, hx, hy, hz] of isParked(r) ? [...HULL, ...STAIRS] : HULL) moving.put(`air${r.which}:${name}`, 'slab', onTipped(r, [x, y, z], p), turn, [hx, hy, hz]) }
/** Whether a place is inside of one */
export function aboard(r: Ride, at: Vector3): boolean { if (r.kind !== 'plane') return false; p.copy(at).sub(r.at).applyQuaternion(leaning(r, turn).invert()); return Math.abs(p.x) < 0.17 && p.y > 0.06 && p.y < 0.36 && p.z > CABIN.nose - 0.03 && p.z < CABIN.tail + 0.03 }
/** How far a place is from one of anything: from the middle, for most of them, and from the line down the middle for something this long */
export function awayFrom(r: Ride, at: Vector3, up = 0.06): number {
  if (r.kind !== 'plane') return p.copy(r.at).setY(r.at.y + up).distanceTo(at); const s = Math.sin(r.yaw), c = Math.cos(r.yaw), dx = at.x - r.at.x, dz = at.z - r.at.z, along = Math.min(0.5, Math.max(-0.5, dx * s + dz * c)), body = Math.hypot(dx - s * along, at.y - r.at.y - 0.2, dz - c * along) - 0.13
  const out = Math.min(0.9, Math.max(-0.9, dx * c - dz * s)), wing = Math.hypot(dx - c * out - s * 0.03, at.y - r.at.y - 0.11, dz + s * out - c * 0.03); return Math.max(0, Math.min(body, wing))
}
/** Where somebody has to be to get into the front of one */
export const helm = (r: Ride, out: Vector3) => r.kind === 'plane' ? onTipped(r, CABIN.stick, out) : out.copy(r.at)

/** Seconds before it stops trying, how fast it goes round, and how fast it comes down */
export const PLUNGE = { spins: 2.7, falls: 0.85, fast: 0.95, /** Bits of lead it can take before any of this */ takes: 14 } as const
const near = (from: number, to: number, by: number) => from < to ? Math.min(to, from + by) : Math.max(to, from - by)
/** One step of coming down: round and round, on fire, nose first. True when it has got there. */
export function plunge(r: Ride, dt: number, solids: readonly Solid[], half: readonly [number, number, number]): boolean {
  const { ruin } = r; if (!ruin) return false; ruin.age += dt; const k = Math.min(1, ruin.age / 1.6); r.yaw += ruin.spin * PLUNGE.spins * k * dt; r.roll = near(r.roll, -ruin.spin * 0.95 * k, dt * 1.1); r.pitch = near(r.pitch, 0.62 * k, dt * 0.8)
  r.speed = near(r.speed, PLUNGE.fast, dt * 0.6); r.climb = near(r.climb, -PLUNGE.falls * k, dt * 1.2); r.rotor = near(r.rotor, 0.35 + Math.sin(ruin.age * 23) * 0.25, dt * 6)
  r.at.x = Math.min(half[0] - 0.6, Math.max(-half[0] + 0.6, r.at.x - Math.sin(r.yaw) * r.speed * dt)); r.at.z = Math.min(half[1] - 0.6, Math.max(-half[1] + 0.6, r.at.z - Math.cos(r.yaw) * r.speed * dt)); r.at.y += r.climb * dt
  const low = Math.max(0, solidFloor(p.copy(r.at), r.at.y + 0.12, solids as Solid[], 0.12)); if (r.at.y > low + 0.01) return false; r.at.y = low; return true
}
export { onRide }
