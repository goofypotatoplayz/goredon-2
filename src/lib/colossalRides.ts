import { Euler, Quaternion, Vector3 } from 'three'
import { collideSolids, solidFloor, type Solid } from './solids'
import { BOARD } from './colossalBricks'

/** CARS, HELICOPTERS, AND WORSE, for people who are eleven centimetres tall. Two seats in each. None of them was built with hands in mind. */
export const RIDE_KINDS = ['car', 'heli', 'truck', 'bike', 'tank', 'jet', 'fighter', 'plane'] as const
export type RideKind = typeof RIDE_KINDS[number]
export interface Ride { which: number; kind: RideKind; at: Vector3; yaw: number; speed: number; climb: number; /** Nose down, and over to one side */ pitch: number; roll: number; /** How fast its rotor is going round, or how far open the throttle is, 0 to 1 */ rotor: number; steer: number; rolled: number; /** Which way the gun on a tank points, against the rest of it */ turret: number; /** Which track is on, or nothing */ radio: number; /** Not there: until when, in this game's own time */ gone: number; /** Where whoever has the wheel last said it was */ told: { at: Vector3; yaw: number; when: number } | null; /** In a giant's hand, and whose */ held: { by: string; hand: 0 | 1 } | null; /** On its way through the air, and who threw it */ thrown: { by: string; going: Vector3; spin: number } | null; /** Lead it has taken. Only the big one keeps count. */ hits: number; /** On fire, and coming down: for how long, and which way round */ ruin: { age: number; spin: 1 | -1 } | null }
export const HOMES: readonly { kind: RideKind; x: number; z: number; /** Not on the board, if it says so */ y?: number; yaw: number; tint: string }[] = [
  { kind: 'car', x: -1.68, z: 1.5, yaw: 0, tint: '#c4281c' }, { kind: 'car', x: -1.38, z: 1.5, yaw: 0, tint: '#f5cd2f' }, { kind: 'heli', x: 1.55, z: -1.5, yaw: Math.PI / 2, tint: '#0d69ab' }, { kind: 'heli', x: 1.55, z: -1.05, yaw: Math.PI / 2, tint: '#da8540' },
  { kind: 'truck', x: -1.03, z: 1.48, yaw: 0, tint: '#a05fb0' }, { kind: 'bike', x: -0.72, z: 1.5, yaw: 0, tint: '#287f46' }, { kind: 'tank', x: -1.6, z: 0.98, yaw: 0, tint: '#5f6b3a' },
  // Along the back, pointing down the only straight bit there is
  { kind: 'jet', x: -1.55, z: -0.98, yaw: -Math.PI / 2, tint: '#f2f3f2' }, { kind: 'fighter', x: -1.55, z: -1.72, yaw: -Math.PI / 2, tint: '#6fb7dc' }, { kind: 'fighter', x: -1.55, z: -1.36, yaw: -Math.PI / 2, tint: '#1b2a34' },
  // The airport. It is the floor by the window, since nothing else in here is long enough.
  { kind: 'plane', x: 4.1, z: -3.95, y: 0, yaw: Math.PI / 2, tint: '#d6502f' },
]
interface Spec { /** Rolls, hovers, or needs a run up */ on: 'wheels' | 'rotor' | 'wings'; fast: number; back: number; pulls: number; turns: number; wide: number; tall: number; climbs?: number; /** Too slow to stay up */ stalls?: number; /** How high a step it does not notice */ steps?: number; /** Turns on the spot */ pivots?: boolean; /** How far over it goes in a corner */ leans: number; /** How far from a wall the middle of it has to stay, and from the ceiling. It has not said, for anything small. */ room?: number; under?: number; /** What it says to press */ does: string }
const SPECS: Record<RideKind, Spec> = {
  car: { on: 'wheels', fast: 0.62, back: 0.25, pulls: 0.7, turns: 2.3, wide: 0.085, tall: 1.1, leans: 0.16, does: 'to drive' },
  truck: { on: 'wheels', fast: 0.56, back: 0.3, pulls: 0.62, turns: 2, wide: 0.105, tall: 1.7, steps: 0.102, leans: 0.34, does: 'to drive over things' },
  bike: { on: 'wheels', fast: 0.98, back: 0.14, pulls: 1.15, turns: 2.9, wide: 0.05, tall: 1.3, leans: 0.62, does: 'to ride it. There is no helmet' },
  tank: { on: 'wheels', fast: 0.34, back: 0.26, pulls: 0.5, turns: 1.5, wide: 0.115, tall: 1.6, steps: 0.05, pivots: true, leans: 0.04, does: 'to drive the tank' },
  heli: { on: 'rotor', fast: 0.95, back: 0.4, pulls: 0.8, turns: 1.9, wide: 0.1, tall: 1.5, climbs: 0.55, leans: 0.32, does: 'to fly it. Nobody has been trained' },
  jet: { on: 'wings', fast: 1.45, back: 0.12, pulls: 0.55, turns: 1.45, wide: 0.115, tall: 1.3, climbs: 0.6, stalls: 0.5, leans: 0.55, does: 'to fly the jet. It needs a run up' },
  fighter: { on: 'wings', fast: 2.25, back: 0.12, pulls: 1.1, turns: 2.05, wide: 0.095, tall: 1.2, climbs: 0.95, stalls: 0.6, leans: 0.95, does: 'to fly the fighter. It is loaded' },
  plane: { on: 'wings', fast: 1.2, back: 0.16, pulls: 0.42, turns: 1.05, wide: 0.16, tall: 3.3, climbs: 0.42, stalls: 0.46, leans: 0.34, room: 0.62, under: 0.55, does: 'to fly it. Everybody in the back is relying on you' },
}
/** Metres and seconds, for somebody their proper size: how fast each goes, how long before there is another one, and how near a hand has to come */
export const RIDE: Record<RideKind, Spec> & { back: number; smack: number; reach: number; board: number; grab: number; hangs: number; crash: number; prang: number } = { ...SPECS, back: 7, smack: 0.7, reach: 0.17, board: 0.24, /** How near a shut hand has to be to have hold of one, and how far under the hand it hangs */ grab: 0.15, hangs: 0.075, /** Metres a second it can hit something at, and still be a car afterwards; and something with wings, which can stand less */ crash: 3.1, prang: 1.05 }
/** Which of them have something to press to shoot with: how often, and what comes out */
export const GUNS: Partial<Record<RideKind, { every: number; shell?: boolean; /** Where from */ muzzle: readonly (readonly [number, number, number])[] }>> = { fighter: { every: 110, muzzle: [[-0.05, 0.062, -0.13], [0.05, 0.062, -0.13]] }, tank: { every: 1500, shell: true, muzzle: [[0, 0.137, -0.235]] } }
/** Where each seat puts somebody's eyes: across, up and along. The nose is towards -z. */
export const SEATS: Record<RideKind, readonly (readonly [number, number, number])[]> = { car: [[-0.036, 0.112, 0.012], [0.036, 0.112, 0.012]], heli: [[-0.036, 0.125, -0.03], [0.036, 0.125, -0.03]], truck: [[-0.036, 0.182, 0.008], [0.036, 0.182, 0.008]], bike: [[0, 0.138, 0.022], [0, 0.15, 0.078]], tank: [[-0.034, 0.212, 0.026], [0.034, 0.212, 0.026]], jet: [[-0.028, 0.148, -0.118], [0.028, 0.148, -0.118]], fighter: [[0, 0.128, -0.05], [0, 0.14, 0.036]], plane: [[-0.05, 0.225, -0.42], [0.05, 0.225, -0.42]] }
export const parked = (which: number): Ride => { const h = HOMES[which]; return { which, kind: h.kind, at: new Vector3(h.x, h.y ?? BOARD, h.z), yaw: h.yaw, speed: 0, climb: 0, pitch: 0, roll: 0, rotor: 0, steer: 0, rolled: 0, turret: 0, radio: 0, gone: 0, told: null, held: null, thrown: null, hits: 0, ruin: null } }
export interface Stick { go: number; steer: number; /** Up is more */ lift: number }
/** Everything on it is worked out ten times the size, which is the size bodies are used to */
const TEN = 10, body = new Vector3(), before = new Vector3(), speed = new Vector3()
const near = (from: number, to: number, by: number) => from < to ? Math.min(to, from + by) : Math.max(to, from - by)
/** One step of one, with somebody in it or with nobody. Says how hard it hit whatever it ran into. */
export function drive(ride: Ride, stick: Stick | null, dt: number, solids: readonly Solid[], half: readonly [number, number, number]): number {
  const spec: Spec = SPECS[ride.kind], rolls = spec.on === 'wheels', wings = spec.on === 'wings', go = stick?.go ?? 0; let target = go >= 0 ? go * spec.fast : go * spec.back
  // Something with wings keeps whatever it was last given. Nobody can hold a stick forward for that long.
  const up2 = wings && ride.at.y > BOARD + 0.02 && ride.climb !== 0 || wings && ride.at.y > BOARD + 0.06; if (wings) { ride.rotor = Math.min(1, Math.max(0, ride.rotor + (stick ? go * (go > 0 ? 0.75 : 1) : -0.7) * dt)); target = ride.rotor > 0.01 ? ride.rotor * spec.fast : up2 ? 0 : go < 0 ? go * spec.back : 0 }
  ride.speed = near(ride.speed, target, spec.pulls * dt * (rolls && Math.sign(target) !== Math.sign(ride.speed) && ride.speed ? 2.2 : 1))
  ride.steer = near(ride.steer, stick?.steer ?? 0, dt * 5); ride.yaw -= ride.steer * spec.turns * dt * (spec.pivots ? ride.speed < -0.01 ? -1 : 1 : rolls || wings && !up2 ? Math.max(-1, Math.min(1, ride.speed / 0.2)) : 1)
  const s = Math.sin(ride.yaw), c = Math.cos(ride.yaw); before.copy(ride.at); body.copy(ride.at); body.x -= s * ride.speed * dt; body.z -= c * ride.speed * dt
  if (rolls) { ride.climb -= 9.81 * 0.4 * dt; ride.rolled += ride.speed * dt; ride.pitch = near(ride.pitch, (target - ride.speed) * (ride.kind === 'bike' ? -0.5 : -0.12), dt * (ride.kind === 'bike' ? 2 : 1)); ride.roll = near(ride.roll, ride.steer * ride.speed * spec.leans * (ride.kind === 'truck' ? -1 : 1), dt * (ride.kind === 'bike' ? 2.4 : 1)) }
  else if (wings) {
    const lift = stick?.lift ?? 0, stall = spec.stalls!, flies = Math.min(1, Math.max(0, (ride.speed - stall * 0.7) / (stall * 0.3))); ride.rolled += up2 ? 0 : ride.speed * dt
    ride.climb = near(ride.climb, flies > 0 && (up2 || lift > 0) ? lift * spec.climbs! * flies - (1 - flies) * 0.5 : -0.9, dt * (up2 ? 2.6 : 6)); ride.pitch = near(ride.pitch, up2 ? -ride.climb * 0.62 : 0, dt * 1.5); ride.roll = near(ride.roll, up2 ? ride.steer * spec.leans : 0, dt * 3)
  } else {
    ride.rotor = near(ride.rotor, stick ? 1 : 0, dt * (stick ? 0.8 : 0.35)); const lift = stick?.lift ?? 0
    ride.climb = near(ride.climb, ride.rotor > 0.7 && stick ? lift * spec.climbs! : ride.rotor > 0.7 ? -0.3 : -1.4, dt * 1.8); ride.pitch = near(ride.pitch, ride.speed * 0.38, dt * 0.9); ride.roll = near(ride.roll, ride.steer * spec.leans, dt * 1.2)
  }
  body.y += ride.climb * dt; const [hx, hz, up] = half, { room = 0.14, under = 0.25 } = spec, x = Math.min(hx - room, Math.max(-hx + room, body.x)), z = Math.min(hz - room, Math.max(-hz + room, body.z))
  // It is a room, and it is full of walls. Anything going that fast is turned along one, or nobody would ever get to the second lap.
  if (wings && up2 && (x !== body.x || z !== body.z)) { const along = x !== body.x ? (c >= 0 ? 0 : Math.PI) : s >= 0 ? Math.PI / 2 : -Math.PI / 2; ride.yaw += Math.max(-dt * 5, Math.min(dt * 5, Math.atan2(Math.sin(along - ride.yaw), Math.cos(along - ride.yaw)))) }
  body.x = x; body.z = z; if (body.y > up - under) { body.y = up - under; ride.climb = Math.min(0, ride.climb) }
  const list = solids.map(o => ({ ...o, x: o.x * TEN, z: o.z * TEN, hx: o.hx * TEN, hz: o.hz * TEN, bottom: o.bottom * TEN, top: o.top * TEN })); body.multiplyScalar(TEN); before.multiplyScalar(TEN)
  // Big enough wheels, and a brick is only a bump
  if (spec.steps) { const over = solidFloor(body, body.y + spec.steps * TEN, list, spec.wide * TEN); if (over > body.y && over <= body.y + spec.steps * TEN) { body.y = Math.min(over, body.y + dt * 9); before.y = Math.max(before.y, over - 0.3); ride.climb = Math.max(0, ride.climb); ride.pitch = near(ride.pitch, -0.3, dt * 5) } }
  speed.set(-s * ride.speed, ride.climb, -c * ride.speed); const was = Math.hypot(speed.x, speed.z)
  const { floor, pressing } = collideSolids(body, before, speed, list, spec.tall, spec.wide * TEN), ground = Math.max(0, floor); body.multiplyScalar(1 / TEN); let hit = 0
  if (pressing) { hit = was - Math.hypot(speed.x, speed.z); ride.speed = Math.sign(ride.speed) * Math.hypot(speed.x, speed.z) * 0.6; if (hit > 0.2) ride.speed *= -0.3; if (wings && hit > 0.2) ride.rotor = 0 }
  if (body.y <= ground / TEN) { if (!rolls && ride.climb < -0.7 && up2) hit = Math.max(hit, -ride.climb); body.y = ground / TEN; ride.climb = Math.max(0, ride.climb); if (spec.on === 'rotor') { ride.speed = near(ride.speed, 0, dt * 2); ride.pitch = near(ride.pitch, 0, dt * 2) } }
  ride.at.copy(body); return hit
}
const tipped = new Euler(), about = new Quaternion()
/** One frame of one that has been thrown. Says how hard it hit whatever it hit, and whether it has finished. */
export function hurl(ride: Ride, dt: number, solids: readonly Solid[], half: readonly [number, number, number]): { hit: number; done: boolean } {
  const t = ride.thrown; if (!t) return { hit: 0, done: true }; const quick = t.going.length() * dt, parts = Math.min(8, Math.max(1, Math.ceil(quick / 0.05))), h = dt / parts, list = solids.map(o => ({ ...o, x: o.x * TEN, z: o.z * TEN, hx: o.hx * TEN, hz: o.hz * TEN, bottom: o.bottom * TEN, top: o.top * TEN })), [hx, hz, up] = half, room = (RIDE[ride.kind].room ?? 0.14) - 0.02; let hit = 0
  for (let i = 0; i < parts; i++) {
    t.going.y -= 9.81 * h; before.copy(ride.at).multiplyScalar(TEN); body.copy(ride.at).addScaledVector(t.going, h); for (const [axis, most] of [['x', hx - room], ['z', hz - room]] as const) if (Math.abs(body[axis]) > most) { hit = Math.max(hit, Math.abs(t.going[axis])); body[axis] = Math.sign(body[axis]) * most; t.going[axis] *= -0.35 } if (body.y > up - 0.2) { body.y = up - 0.2; t.going.y = Math.min(0, t.going.y) }
    speed.copy(t.going); const was = speed.length(); body.multiplyScalar(TEN); const { floor, pressing } = collideSolids(body, before, speed, list, 1.1, RIDE[ride.kind].wide * TEN), ground = Math.max(0, floor); if (pressing) { hit = Math.max(hit, was - speed.length()); t.going.copy(speed).multiplyScalar(0.55); t.spin *= -0.5 }
    if (body.y <= ground) { hit = Math.max(hit, -t.going.y); body.y = ground; if (t.going.y < 0) t.going.y *= t.going.y < -0.9 ? -0.28 : 0; const drag = Math.exp(-5 * h); t.going.x *= drag; t.going.z *= drag; t.spin *= drag; ride.pitch *= drag; ride.roll *= drag }
    ride.at.copy(body).divideScalar(TEN); ride.yaw += t.spin * h
  }
  const still = t.going.length() < 0.09 && Math.abs(ride.pitch) + Math.abs(ride.roll) < 0.06; if (still) { ride.pitch = ride.roll = ride.speed = ride.climb = 0; ride.thrown = null } return { hit, done: still }
}
/** The same place on one that is in somebody's hand, or in the air, which may be over on its side */
export function onTipped(ride: Ride, [x, y, z]: readonly [number, number, number], out: Vector3) { about.setFromEuler(tipped.set(-ride.pitch, ride.yaw, -ride.roll, 'YXZ')); return out.set(x, y, z).applyQuaternion(about).add(ride.at) }
/** Which way the gun on one is pointing */
export function aimOf(ride: Ride, out: Vector3) { const yaw = ride.yaw + ride.turret, flat = Math.cos(ride.pitch); return out.set(-Math.sin(yaw) * flat, -Math.sin(ride.pitch), -Math.cos(yaw) * flat) }
/** Where a place on one is, once it has moved */
export function onRide(ride: { at: Vector3; yaw: number }, [x, y, z]: readonly [number, number, number], out: Vector3) { const s = Math.sin(ride.yaw), c = Math.cos(ride.yaw); return out.set(ride.at.x + x * c + z * s, ride.at.y + y, ride.at.z - x * s + z * c) }
