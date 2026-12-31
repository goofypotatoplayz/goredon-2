import { MathUtils, Vector3 } from 'three'
import type { Ground } from './ground'

/**
 * THE CART. Four seats, no doors, no roof, and a dashboard that says it is fine. Whoever is in the front left drives. This is
 * how it moves, what it is wide enough to get through, and where everybody sits. Which ones there are is in ./carts.
 */
export const CART = { wide: 1.42, long: 2.72, /** Metres a second, forwards and back */ fast: 7.6, back: 3, pulls: 6.5, stops: 13, coasts: 2.2, /** Between the axles */ base: 1.7, turns: 0.62 } as const
export type Seat = 0 | 1 | 2 | 3
export const DRIVER: Seat = 0
/** Where everybody's eyes are, from the floor in the middle of it. It faces down -Z, like everybody else. Driver first. */
export const SEATS: readonly (readonly [number, number, number])[] = [[-0.36, 1.32, -0.1], [0.36, 1.32, -0.1], [-0.36, 1.46, 0.82], [0.36, 1.46, 0.82]]
/** Any slower than this and it has stopped, and whoever is in it can be had. Nothing gets hold of anybody while it is going. */
export const PARKED = 0.6
/** Milliseconds of standing still before that counts, so that a bump, or changing gear, is not the end of anybody */
export const LULL = 650
/** How long one takes to turn up, in seconds, and how many of them there can be in one place */
export const ARRIVES = 2.6, MOST_CARTS = 3
export interface Ride { id: string; seat: Seat }
/** Gravity, on something with four seats */
const PULLED = 9.8
/** One in the air, after a monster has finished with it: which way it is going, and how it is tipping, end over end and side over side */
export interface Tossed extends Rolling { going: Vector3; /** Radians, and radians a second */ tip: { x: number; z: number }; spin: { x: number; z: number } }
/** How fast a monster can send one */
export const TOSS = 13
/** One frame of falling. Gives back how hard it has just landed, or hit a wall, and whether it has finished. It always ends up on its wheels. Nobody has looked into why. */
export function tumble(cart: Tossed, dt: number, ground: Ground): { hit: number; done: boolean } {
  const far = cart.going.length() * dt, steps = Math.max(1, Math.ceil(far / 0.15)), h = dt / steps; let hit = 0
  for (let i = 0; i < steps; i++) {
    cart.going.y -= PULLED * h; was.copy(cart.at); cart.at.addScaledVector(cart.going, h)
    const lever = against(cart, ground, push)
    if (lever !== null) { const into = cart.going.x * push.x + cart.going.z * push.z; if (into < 0) { hit = Math.max(hit, -into); cart.going.x -= 1.4 * into * push.x; cart.going.z -= 1.4 * into * push.z } cart.at.x = was.x + push.x * 0.03; cart.at.z = was.z + push.z * 0.03 }
    const floor = ground.floor(probe.copy(cart.at).setY(Math.max(was.y, cart.at.y) + 0.5))
    if (Number.isFinite(floor) && cart.at.y <= floor) {
      cart.at.y = floor; const fell = -cart.going.y; if (fell > 0) { hit = Math.max(hit, fell); cart.going.y = fell > 1.6 ? fell * 0.32 : 0 } cart.going.x *= 0.72; cart.going.z *= 0.72; cart.spin.x *= 0.5; cart.spin.z *= 0.5
    }
  }
  const low = cart.going.y === 0, level = (k: 'x' | 'z') => { cart.tip[k] += cart.spin[k] * dt; const up = Math.round(cart.tip[k] / (Math.PI * 2)) * Math.PI * 2, off = up - cart.tip[k]; if (low) cart.spin[k] += (off * 60 - cart.spin[k] * 9) * dt; return Math.abs(off) + Math.abs(cart.spin[k]) * 0.2 }
  const crooked = level('x') + level('z'); if (low) { const slow = Math.exp(-5 * dt); cart.going.x *= slow; cart.going.z *= slow }
  const done = low && crooked < 0.03 && Math.hypot(cart.going.x, cart.going.z) < 0.25; if (done) { cart.going.set(0, 0, 0); cart.tip.x = cart.tip.z = cart.spin.x = cart.spin.z = 0 }
  return { hit: hit > 0.8 ? hit : 0, done }
}
/** Where one hangs from a fist: out in front of whoever has it, by the nearest bit of it, and never through the floor */
export function dangles(hand: Vector3, holder: Vector3, floor: number, out: Vector3): Vector3 { out.copy(hand).sub(holder).setY(0); if (out.lengthSq() < 0.01) out.set(0, 0, -1); return out.setLength(CART.wide * 0.62).add(hand).setY(Math.max(floor, hand.y - 0.95)) }
export const readRide = (value: unknown): Ride | undefined => { const v = value as Partial<Ride> | null | undefined; return v && typeof v.id === 'string' && /^[\w:.-]{1,80}$/.test(v.id) && [0, 1, 2, 3].includes(v.seat as number) ? { id: v.id, seat: v.seat! } : undefined }

export interface Drive { /** -1 to 1 */ go: number; /** -1 to 1, right is more */ steer: number; stop: boolean }
export interface Rolling { at: Vector3; yaw: number; speed: number; steer: number }
/** Into the world from somewhere on the cart */
export function fromCart(cart: { at: Vector3; yaw: number }, [x, y, z]: readonly [number, number, number], out: Vector3) { const s = Math.sin(cart.yaw), c = Math.cos(cart.yaw); return out.set(cart.at.x + x * c + z * s, cart.at.y + y, cart.at.z - x * s + z * c) }
/** Metres from the outside of it, on the flat. Less than nothing is inside it. */
export function offCart(cart: { at: Vector3; yaw: number }, x: number, z: number) { const dx = x - cart.at.x, dz = z - cart.at.z, s = Math.sin(cart.yaw), c = Math.cos(cart.yaw), a = Math.abs(dx * c - dz * s) - CART.wide / 2, b = Math.abs(dx * s + dz * c) - CART.long / 2; return Math.max(a, b) < 0 ? Math.max(a, b) : Math.hypot(Math.max(a, 0), Math.max(b, 0)) }

const probe = new Vector3(), push = new Vector3(), way = new Vector3(), was = new Vector3()
/** All the way round it, at the height of a bumper and the height of an elbow */
const RIM = Array.from({ length: 18 }, (_, i): [number, number] => { const a = i / 18 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), k = 1 / Math.max(Math.abs(x) / (CART.wide / 2 - 0.12), Math.abs(z) / (CART.long / 2 - 0.12)), round = 1 - 0.09 * Math.abs(Math.sin(a * 2)); return [x * k * round, z * k * round] })
/** What it is up against, and how hard that turns it. Nothing, if there is room. */
function against(cart: Rolling, ground: Ground, out: Vector3) {
  let turn = 0, any = 0; out.set(0, 0, 0)
  for (const [x, z] of RIM) for (const y of [0.42, 1.05]) {
    const face = ground.contact(fromCart(cart, [x, y, z], probe)); if (!face || Math.abs(face.y) > 0.7) continue
    any++; out.x += face.x; out.z += face.z; const rx = probe.x - cart.at.x, rz = probe.z - cart.at.z; turn += rz * face.x - rx * face.z
  }
  if (any) out.divideScalar(Math.hypot(out.x, out.z) || 1)
  return any ? MathUtils.clamp(turn / any, -1, 1) : null
}
/** One frame of driving. Gives back how hard it hit something, in metres a second, or 0. */
export function roll(cart: Rolling, { go, steer, stop }: Drive, dt: number, ground: Ground): number {
  const want = Number.isFinite(go) ? MathUtils.clamp(go, -1, 1) : 0, turn = Number.isFinite(steer) ? MathUtils.clamp(steer, -1, 1) : 0
  cart.steer += (turn - cart.steer) * (1 - Math.exp(-9 * dt))
  const top = want < 0 ? CART.back : CART.fast, aim = want * top, against0 = want && Math.sign(want) !== Math.sign(cart.speed) && Math.abs(cart.speed) > 0.3
  const rate = stop || against0 ? CART.stops : want ? CART.pulls : CART.coasts, to = stop ? 0 : aim
  cart.speed += MathUtils.clamp(to - cart.speed, -rate * dt, rate * dt)
  let hit = 0; const far = Math.abs(cart.speed) * dt, steps = Math.max(1, Math.ceil(far / 0.1)), bit = cart.speed * dt / steps
  for (let i = 0; i < steps; i++) {
    was.copy(cart.at); const before = cart.yaw
    // The quicker it goes the less it will turn, or it would be on its side
    cart.yaw -= bit / CART.base * Math.tan(cart.steer * CART.turns * (1 - 0.45 * Math.abs(cart.speed) / CART.fast))
    way.set(-Math.sin(cart.yaw), 0, -Math.cos(cart.yaw)); cart.at.addScaledVector(way, bit)
    let lever = against(cart, ground, push)
    if (lever === null) continue
    // Along the wall if it can, and round the corner if it can do that
    const into = Math.abs(way.x * push.x + way.z * push.z); hit = Math.max(hit, Math.abs(cart.speed) * into)
    for (let n = 0; lever !== null && n < 6; n++) { cart.at.addScaledVector(push, 0.03); cart.yaw += lever * 0.012; lever = against(cart, ground, push) }
    if (lever !== null) { cart.at.copy(was); cart.yaw = before; cart.speed *= -0.18; break }
    cart.speed *= 1 - 0.55 * into * Math.min(1, into + 0.25)
  }
  const floor = ground.floor(probe.copy(cart.at).setY(cart.at.y + 0.4)); if (Number.isFinite(floor) && Math.abs(floor - cart.at.y) < 0.5) cart.at.y += (floor - cart.at.y) * (1 - Math.exp(-14 * dt)); else if (Number.isFinite(floor) && floor < cart.at.y) cart.at.y = Math.max(floor, cart.at.y - 5 * dt)
  return hit > 0.8 ? hit : 0
}
/** Somewhere to stand once they are out of it: their own side first, then anywhere */
export function stepOut(cart: { at: Vector3; yaw: number }, seat: Seat, ground: Ground, out: Vector3): Vector3 {
  const [x, , z] = SEATS[seat], side = Math.sign(x) * (CART.wide / 2 + 0.42)
  for (const spot of [[side, 0, z], [-side, 0, z], [side, 0, z + 0.7], [side, 0, z - 0.7], [0, 0, CART.long / 2 + 0.5], [0, 0, -CART.long / 2 - 0.5]] as const) { fromCart(cart, spot, out); if ([0.35, 0.9, 1.3].every(y => [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].every(([a, b]) => !ground.contact(probe.set(out.x + a, cart.at.y + y, out.z + b))))) { out.y = ground.floor(probe.copy(out).setY(cart.at.y + 0.5)); return out } }
  return out.copy(cart.at).setY(cart.at.y + 0.75)
}
