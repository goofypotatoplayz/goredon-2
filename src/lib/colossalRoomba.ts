import { Quaternion, Vector3 } from 'three'
import type { BrickKind } from './colossalBricks'
import { HALF } from './colossalBricks'
import { LIP, ROOM } from './colossalRoom'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, type Solid } from './solids'

/**
 * THE ROOMBA. It does the floor. It has been doing the floor since before anybody was here, and it does not know the difference between
 * a brick and somebody who has lost their footing. Out here it is measured in room metres. In there, in the metres of whoever is in there.
 */
export const VAC = { r: 0.19, high: 0.092, fast: 0.36, turns: 2.1, /** How far in front of the middle of it the mouth is, and how near that is too near */ mouth: 0.17, swallows: 0.13, /** How far off it can be felt */ pulls: 0.6, /** How far off it will go out of its way for something */ sees: 1.7, sulks: 5 } as const
export const DOCK = { x: 5.2, z: 3.4, yaw: 0.6 } as const
export type VacMode = 'roam' | 'back' | 'turn' | 'sulk'
export type VacExit = 'flap' | 'chute'
export interface Fluff { kind: BrickKind; tint: number }
export const MOST_FLUFF = 18
const v = new Vector3(), UP = new Vector3(0, 1, 0)
const start = () => ({ at: new Vector3(DOCK.x, 0, DOCK.z), yaw: DOCK.yaw, speed: 0, mode: 'roam' as VacMode, /** Seconds of that left */ left: 0, /** Which way it is turning, and by how much is left */ swing: 0, told: null as null | { at: Vector3; yaw: number; when: number }, bin: [] as Fluff[], /** Things it has eaten since it was turned on */ had: 0 })
export const roomba = { ...start(), reset() { Object.assign(roomba, start()) }, turn: (out: Quaternion) => out.setFromAxisAngle(UP, roomba.yaw), ahead: (out: Vector3) => out.set(-Math.sin(roomba.yaw), 0, -Math.cos(roomba.yaw)), mouth: (out: Vector3) => roomba.ahead(out).multiplyScalar(VAC.mouth).add(roomba.at) }
/** Whether it would be stood in something there. It is nine centimetres high, and it cannot climb: the green board is a wall to it. */
export function vacBlocked(x: number, z: number, solids: readonly Solid[]): boolean {
  if (Math.abs(x) > ROOM.x - VAC.r || Math.abs(z) > ROOM.z - VAC.r) return true; if (Math.abs(x) < HALF + LIP + VAC.r && Math.abs(z) < HALF + LIP + VAC.r) return true
  return solids.some(s => { if (s.bottom > VAC.high || s.top < 0.02) return false; let dx = x - s.x, dz = z - s.z; if (s.round) return Math.hypot(dx, dz) < s.hx + VAC.r; if (s.yaw) { const c = Math.cos(s.yaw), k = Math.sin(s.yaw); [dx, dz] = [dx * c - dz * k, dx * k + dz * c] } return Math.hypot(Math.max(0, Math.abs(dx) - s.hx), Math.max(0, Math.abs(dz) - s.hz)) < VAC.r })
}
const off = (to: number) => Math.atan2(Math.sin(to - roomba.yaw), Math.cos(to - roomba.yaw))
/** One step of it thinking. `after` is everything on the floor that it might like. */
export function vacuum(dt: number, solids: readonly Solid[], after: readonly Vector3[], luck: () => number = Math.random) {
  const r = roomba; r.left -= dt; if (r.mode === 'sulk') { r.speed = 0; if (r.left <= 0) r.mode = 'roam'; return }
  if (r.mode === 'turn') { const by = Math.sign(r.swing) * Math.min(Math.abs(r.swing), VAC.turns * dt); r.yaw += by; r.swing -= by; r.speed = 0; if (Math.abs(r.swing) < 1e-3) r.mode = 'roam'; return }
  if (r.mode === 'back') { r.speed = -VAC.fast * 0.5; if (r.left <= 0) { r.mode = 'turn'; r.swing = (luck() < 0.5 ? -1 : 1) * (0.9 + luck() * 1.7) } }
  else {
    // Something to eat, if there is a way to it that is not through the furniture
    let best: Vector3 | null = null, close: number = VAC.sees; for (const one of after) { const far = Math.hypot(one.x - r.at.x, one.z - r.at.z); if (far >= close || far < 1e-3) continue; let clear = true; for (let k = 0.2; k < far - 0.12 && clear; k += 0.12) clear = !vacBlocked(r.at.x + (one.x - r.at.x) * k / far, r.at.z + (one.z - r.at.z) * k / far, solids); if (clear) { close = far; best = one } }
    if (best) { const want = off(Math.atan2(-(best.x - r.at.x), -(best.z - r.at.z))); r.yaw += Math.max(-VAC.turns * dt, Math.min(VAC.turns * dt, want)); r.speed = VAC.fast * (Math.abs(want) > 0.7 ? 0.15 : 1.15) }
    else { r.speed += (VAC.fast - r.speed) * Math.min(1, dt * 3); r.yaw += Math.sin(r.at.x * 1.7 + r.at.z * 2.3) * 0.12 * dt }
  }
  const x = r.at.x - Math.sin(r.yaw) * r.speed * dt, z = r.at.z - Math.cos(r.yaw) * r.speed * dt
  if (vacBlocked(x, z, solids) && !vacBlocked(r.at.x, r.at.z, solids)) { if (r.mode === 'back') { r.left = 0; return } r.mode = 'back'; r.left = 0.45; r.speed = 0; return }
  r.at.x = Math.min(ROOM.x - VAC.r, Math.max(-ROOM.x + VAC.r, x)); r.at.z = Math.min(ROOM.z - VAC.r, Math.max(-ROOM.z + VAC.r, z))
}
/** Whether something that low, there, is in its mouth. It has to be in front of it. On top of it is quite safe, and rather nice. */
export function sucked(at: Vector3): boolean { if (roomba.mode === 'sulk' || at.y > 0.062) return false; roomba.ahead(v); const dx = at.x - roomba.at.x, dz = at.z - roomba.at.z, far = Math.hypot(dx, dz); return far < VAC.r + VAC.swallows * 0.6 && (dx * v.x + dz * v.z) / Math.max(far, 1e-5) > 0.55 || Math.hypot(dx - v.x * VAC.mouth, dz - v.z * VAC.mouth) < VAC.swallows }
/** How hard it is pulling at something there, and which way, 0 to 1 */
export function pull(at: Vector3, out: Vector3): number { if (roomba.mode === 'sulk' || at.y > 0.09) return 0; roomba.mouth(out).sub(at).setY(0); const far = out.length(); if (far > VAC.pulls || far < 1e-4) return 0; roomba.ahead(v); if ((at.x - roomba.at.x) * v.x + (at.z - roomba.at.z) * v.z < 0) return 0; out.multiplyScalar(1 / far); return (1 - far / VAC.pulls) ** 1.6 }
export function digest(fluff: Fluff) { roomba.had++; roomba.bin.push(fluff); if (roomba.bin.length > MOST_FLUFF) roomba.bin.shift() }

// ---- In there ----------------------------------------------------------------------------------
/** A good deal bigger than it looks from outside. Brushes at one end, a fan at the other, and a way out of the top for anybody who reads circuit boards. */
export const BIN = { z: 520, x: 6, deep: 5.2, up: 4.6, /** Where they land, and which way they are looking when they do */ enter: [0, 0.7, 521.6] as const } as const
/** The brushes: how far along, how thick, and how often anybody can be hit by them */
export const BRUSH = { z: BIN.z + 4, y: 0.75, r: 0.72, every: 0.9 } as const
export const FAN = { z: BIN.z - BIN.deep, y: 1.5, r: 1.3, /** How far off it starts, and how hard it pulls right up against it */ reach: 4.6, pulls: 17 } as const
/** A stair of circuit boards, up the wall and along it, to a flap with a hinge */
const STAIR = Array.from({ length: 9 }, (_, i): Solid => { const along = i < 6; return { x: along ? BIN.x - 0.75 : BIN.x - 1.75 - (i - 6) * 1.15, z: along ? BIN.z + 2.3 - i * 1.02 : BIN.z - 2.9, hx: along ? 0.74 : 0.62, hz: along ? 0.56 : 0.8, bottom: 0.3 * (i + 1) - 0.1, top: 0.3 * (i + 1) } })
export const FLAP = { x: STAIR[8].x, z: STAIR[8].z, y: BIN.up, stands: STAIR[8].top, reach: 1.1, /** Seconds of pulling */ takes: 1.8 } as const
export const BIN_SOLIDS: readonly Solid[] = [...STAIR,
  // The battery, the box the motor is in, both wheel arches, and what nobody has emptied
  { x: -4.6, z: BIN.z - 2.6, hx: 1.1, hz: 1.5, bottom: 0, top: 1.15 }, { x: -4.9, z: BIN.z + 1.4, hx: 0.8, hz: 1.1, bottom: 0, top: 0.62 }, { x: 2.9, z: BIN.z - 4.3, hx: 0.9, hz: 0.7, bottom: 0, top: 1.5 },
  { x: -1.7, z: BIN.z + 1.1, hx: 0.85, hz: 0.85, bottom: 0, top: 0.3, round: true }, { x: 1.9, z: BIN.z - 0.6, hx: 0.65, hz: 0.65, bottom: 0, top: 0.26, round: true },
]
export function binContact(p: Vector3): Vector3 | null { if (p.y < 0.12) return new Vector3(0, 1, 0); if (p.y > BIN.up - 0.12) return new Vector3(0, -1, 0); if (Math.abs(p.x) > BIN.x - 0.12) return new Vector3(-Math.sign(p.x), 0, 0); const z = p.z - BIN.z; if (Math.abs(z) > BIN.deep - 0.12) return new Vector3(0, 0, -Math.sign(z)); return solidContact(p, BIN_SOLIDS as Solid[]) }
export const binFloor = (p: Vector3) => Math.max(0, solidFloor(p, p.y, BIN_SOLIDS as Solid[]))
export function binCollide(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  const x = BIN.x - radius, z = BIN.deep - radius; position.x = Math.min(x, Math.max(-x, position.x)); position.z = Math.min(BIN.z + z, Math.max(BIN.z - z, position.z)); if (position.y > BIN.up - height) { position.y = BIN.up - height; velocity.y = Math.min(0, velocity.y) }
  return Math.max(0, collideSolids(position, previous, velocity, BIN_SOLIDS as Solid[], height, radius).floor)
}
/** Which way the air is going in there, for somebody stood there, in metres a second each second */
export function draughtAt(feet: Vector3, out: Vector3): Vector3 { const away = feet.z - FAN.z, side = -feet.x; if (away > FAN.reach || Math.abs(side) > 2.4 || feet.y > 2.6) return out.set(0, 0, 0); const k = (1 - away / FAN.reach) ** 1.5; return out.set(side * 2.2 * k, 0, -FAN.pulls * k) }
/** Too near the fan to do anything about it */
export const blownOut = (feet: Vector3) => feet.z < FAN.z + 0.75 && Math.abs(feet.x) < FAN.r * 0.75 && feet.y < FAN.y + 0.9
export const inBrushes = (feet: Vector3) => feet.z > BRUSH.z - BRUSH.r - 0.3 && feet.y < BRUSH.y + BRUSH.r
export const atFlap = (feet: Vector3) => feet.y > FLAP.stands - 0.15 && Math.hypot(feet.x - FLAP.x, feet.z - FLAP.z) < FLAP.reach
/** Where each way out leaves somebody, in room metres, and how fast they are going, in their own */
export function vacOut(how: VacExit): { at: Vector3; going: Vector3 } { roomba.ahead(v); return how === 'flap' ? { at: new Vector3(roomba.at.x, VAC.high + 0.012, roomba.at.z), going: new Vector3(0, 2.4, 0) } : { at: new Vector3(roomba.at.x - v.x * (VAC.r + 0.05), 0.05, roomba.at.z - v.z * (VAC.r + 0.05)), going: new Vector3(-v.x * 15, 9.5, -v.z * 15) } }
