import { Color, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { puffSeed, puffsOf } from './cloudPuffs'
import { BODY_RADIUS, collideSolids, STEP_HEIGHT, solidContact, solidFloor, type Solid } from './solids'

/**
 * THE CLOUDS. A long way up, or a long way down, depending on how anybody got here. This is where each of them is and what there is to
 * stand on: how they look is in components/CloudsMap.tsx. What is under somebody's feet is plain boxes that nobody ever sees, and every ball of the cloud round them.
 * Metres. Everybody turns up on `home`, which has its top at nothing.
 */
export interface Pad { /** From the middle of the cloud it is part of */ x: number; z: number; hx: number; hz: number; yaw: number; /** Over the top of the rest of it */ up: number }
export interface Isle { id: string; x: number; z: number; top: number; /** How much of it there is hanging underneath */ deep: number; pads: Pad[] }
const pad = (x: number, z: number, hx: number, hz: number, yaw = 0, up = 0): Pad => ({ x, z, hx, hz, yaw, up })
/** None of them are the same shape and none of them are in line with anything. Nothing is between 24 and 44 metres out from the middle any higher than a low step: something flies round there. */
export const ISLES: readonly Isle[] = [
  { id: 'home', x: 0, z: 0, top: 0, deep: 5.2, pads: [pad(0.6, 1.2, 7.4, 6.1, 0.22), pad(-6.4, -2.1, 4.2, 4.6, -0.35), pad(5.1, -5.6, 4.3, 3.2, 0.6, 0.3), pad(-2.2, 7.3, 3.9, 2.6, 0.12, -0.3)] },
  // Stepping stones, for anybody who still has both arms
  { id: 'step-a', x: 11.8, z: -11.6, top: 1.0, deep: 1.7, pads: [pad(0, 0, 2.0, 1.6, 0.4), pad(1.4, -1.5, 1.2, 1.1, -0.2, 0.2)] },
  { id: 'step-b', x: 16.6, z: -15.1, top: 1.9, deep: 1.5, pads: [pad(0, 0, 1.7, 1.4, -0.5)] },
  { id: 'step-c', x: -13.6, z: 5.2, top: 0.5, deep: 1.9, pads: [pad(0, 0, 2.1, 1.7, 0.9), pad(-1.7, 1.2, 1.3, 1.2, 0.3, 0.25)] },
  { id: 'step-d', x: -18.2, z: 9.0, top: 1.4, deep: 1.4, pads: [pad(0, 0, 1.6, 1.5, 0.2)] },
  { id: 'jetty', x: 21.3, z: -18.6, top: 2.7, deep: 2.6, pads: [pad(0, 0, 2.9, 2.3, 0.7), pad(1.9, 2.1, 1.7, 1.5, 0.1, -0.2)] },
  // And what is out at the edges
  { id: 'anvil', x: -49.5, z: -26.8, top: 6.4, deep: 4.6, pads: [pad(0, 0, 6.3, 5.2, 0.3), pad(5.3, 3.4, 3.6, 3.1, -0.4, 0.3), pad(-4.6, -3.8, 3.2, 3.4, 0.8, 0.6)] },
  { id: 'anvil-step', x: -45.9, z: -12.8, top: 4.1, deep: 1.8, pads: [pad(0, 0, 2.4, 1.9, 0.5)] },
  { id: 'lee', x: 14.2, z: 57.3, top: 3.2, deep: 5.0, pads: [pad(0, 0, 6.8, 4.9, -0.25), pad(-5.8, 2.6, 3.6, 3.3, 0.5, 0.3), pad(4.4, -3.7, 3.1, 2.6, 0.9, -0.3)] },
  { id: 'crown', x: 66.4, z: -55.2, top: 13.6, deep: 5.4, pads: [pad(0, 0, 5.6, 4.7, 0.5), pad(-4.1, 3.9, 3.4, 2.7, -0.3, -0.3), pad(3.6, -3.3, 2.8, 2.9, 0.2, 0.9)] },
  { id: 'rag', x: -33.7, z: 42.8, top: 9.8, deep: 2.7, pads: [pad(0, 0, 3.4, 2.5, 1.1), pad(2.5, 1.8, 1.9, 1.6, 0.3, 0.3)] },
  // Under the hoops, for anybody doing it on their hands
  { id: 'hoop-a', x: 28.1, z: -24.0, top: 3.6, deep: 1.5, pads: [pad(0, 0, 1.9, 1.6, 0.3)] },
  { id: 'hoop-b', x: 33.6, z: -28.3, top: 4.7, deep: 1.4, pads: [pad(0, 0, 1.6, 1.8, -0.4)] },
  { id: 'hoop-c', x: 38.2, z: -34.2, top: 6.0, deep: 1.6, pads: [pad(0, 0, 1.9, 1.5, 0.8)] },
  { id: 'hoop-d', x: 44.4, z: -38.4, top: 7.5, deep: 1.5, pads: [pad(0, 0, 1.7, 1.7, 0.1)] },
  { id: 'hoop-e', x: 50.0, z: -43.3, top: 9.1, deep: 1.6, pads: [pad(0, 0, 1.9, 1.6, -0.6)] },
  { id: 'hoop-f', x: 55.3, z: -47.6, top: 10.9, deep: 1.5, pads: [pad(0, 0, 1.7, 1.5, 0.5)] },
]
export const isle = (id: string) => ISLES.find(i => i.id === id)!

const overPad = (i: Isle, p: Pad): Solid => ({ x: i.x + p.x, z: i.z + p.z, hx: p.hx, hz: p.hz, yaw: p.yaw, top: i.top + p.up, bottom: i.top + p.up - Math.min(2.2, i.deep * 0.6) })
/** What is stood on them: the stand, the post with the counter on, the chests */
export interface Stood { x: number; y: number; z: number; yaw: number }
const on = (id: string, x: number, z: number, yaw: number, up = 0): Stood => { const i = isle(id); return { x: i.x + x, y: i.top + up, z: i.z + z, yaw } }
/** The rack of wings and the lever beside it that puts everybody back how they were */
export const RACK_AT = on('home', 4.9, 2.4, -1.15), RESET_AT = on('home', 4.15, 5.0, -2.0)
export const COUNTER_AT = on('home', -5.1, -1.7, 0.95), HATCH_AT = on('home', -4.2, 6.9, 2.3, -0.3)
/** Where the wings hang, left one and right one, from the foot of the rack */
export const PEGS = [{ x: -0.62, y: 1.18, z: 0.16 }, { x: 0.62, y: 1.18, z: 0.16 }] as const
export type ChestId = 'anvil' | 'lee' | 'crown'
/** None of them stay put. Which cloud each of them is on, and what is in it, is down to one number that everybody has been told. */
export interface ChestSpot extends Stood { readonly id: ChestId; /** What has to be done about it first: whoever is stood over it, or all eight hoops */ readonly lock: 'guard' | 'hoops'; /** Something to hit things with, as well */ readonly weapon: boolean; /** Which cloud, out of CHEST_ISLES */ isle: number; seed: number; dna: number }
/** Everywhere one of them might turn up: not where everybody lands, and not on a stepping stone with no room to get past */
export const CHEST_ISLES = ['anvil', 'lee', 'crown', 'rag', 'jetty', 'anvil-step', 'step-a', 'step-b', 'step-c', 'step-d'] as const
const chestOf = (id: ChestId, lock: ChestSpot['lock'], weapon: boolean): ChestSpot => ({ id, lock, weapon, isle: 0, seed: 1, dna: 0, x: 0, y: 0, z: 0, yaw: 0 })
export const CHESTS: readonly ChestSpot[] = [chestOf('anvil', 'guard', false), chestOf('lee', 'guard', true), chestOf('crown', 'hoops', false)]
const turned = (s: Stood, x: number, z: number) => ({ x: s.x + x * Math.cos(s.yaw) + z * Math.sin(s.yaw), z: s.z - x * Math.sin(s.yaw) + z * Math.cos(s.yaw) })
const box = (s: Stood, hx: number, hz: number, tall: number): Solid => ({ x: s.x, z: s.z, hx, hz, yaw: s.yaw, bottom: s.y - 0.2, top: s.y + tall, handsPass: true })
export const cloudSolids: readonly Solid[] = [
  ...ISLES.flatMap(i => i.pads.map(p => overPad(i, p))),
  box(RACK_AT, 0.95, 0.12, 1.7), box(COUNTER_AT, 0.5, 0.12, 1.5),
]
const chestBoxes: readonly Solid[] = CHESTS.map(c => ({ ...box(c, 0.5, 0.34, 0.62), handsPass: false }))
export const pegAt = (side: 0 | 1, out: Vector3) => { const p = PEGS[side], at = turned(RACK_AT, p.x, p.z); return out.set(at.x, RACK_AT.y + p.y, at.z) }
/** Somewhere on a thing that has been stood on a cloud, from its own foot */
export const beside = (s: Stood, x: number, y: number, z: number, out: Vector3) => { const at = turned(s, x, z); return out.set(at.x, s.y + y, at.z) }

/** Nothing underneath but this, and nobody has ever seen the bottom of it. Anybody who gets down this far has been smelt. */
export const FALLS = -21, SEA = -30, CEILING = 95, EDGE = 150
export const CLOUD_SPAWNS = [{ x: 0.4, z: 4.6 }, { x: -1.9, z: 3.2 }, { x: 2.3, z: 1.1 }, { x: -3.3, z: 0.4 }, { x: 1.2, z: -2.4 }, { x: -6.0, z: -2.9 }] as const

/** Everything there is to ask about solid, near enough to matter */
const CELL = 8, grid = new Map<number, Solid[]>(), NONE: Solid[] = [], key = (i: number, j: number) => (i + 64) * 256 + j + 64
function cells(x: number, z: number, r: number, each: (k: number) => void) { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) each(key(i, j)) }
const into = <T,>(map: Map<number, T[]>, k: number, one: T) => { const has = map.get(k); if (has) has.push(one); else map.set(k, [one]) }
const settle = (s: Solid) => cells(s.x, s.z, Math.hypot(s.hx, s.hz) + 1.4, k => into(grid, k, s)), lift = (s: Solid) => cells(s.x, s.z, Math.hypot(s.hx, s.hz) + 1.4, k => { const has = grid.get(k), i = has?.indexOf(s) ?? -1; if (i >= 0) has!.splice(i, 1) })
for (const s of cloudSolids) settle(s)
for (const s of chestBoxes) settle(s)
const near = (x: number, z: number) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE

// ---- Chests, which move about -------------------------------------------------------------------------------------------------
/** Puts one of them on that cloud. The same two numbers put it in the same place, with the same in it, in everybody's game. */
export function placeChest(id: ChestId, at: number, seed: number) {
  const n = CHESTS.findIndex(c => c.id === id), c = CHESTS[n], s = chestBoxes[n], i = isle(CHEST_ISLES[at]), r = dice(seed * 13 + n * 7 + 3); r()
  const p = i.pads[Math.floor(r() * i.pads.length)], a = (r() * 2 - 1) * Math.max(0, p.hx - 0.85), b = (r() * 2 - 1) * Math.max(0, p.hz - 0.8), x = p.x + a * Math.cos(p.yaw) + b * Math.sin(p.yaw), z = p.z - a * Math.sin(p.yaw) + b * Math.cos(p.yaw)
  c.isle = at; c.seed = seed; c.dna = c.lock === 'hoops' ? 200 + Math.floor(r() * 11) * 10 : 100 + Math.floor(r() * 11) * 10; c.x = i.x + x; c.z = i.z + z; c.y = Math.max(...i.pads.filter(q => { const [u, v] = inPad(q, x, z); return u < 1 && v < 1 }).map(q => q.up), p.up) + i.top
  // With its back to the edge, near enough
  c.yaw = Math.atan2(-x, -z) + (r() - 0.5) * 1.2; lift(s); s.x = c.x; s.z = c.z; s.yaw = c.yaw; s.bottom = c.y - 0.2; s.top = c.y + 0.62; settle(s)
}
/** Another cloud for one of them: never the one it is on, and never one with a chest on it already */
export function otherIsle(random: () => number) { const free = CHEST_ISLES.map((_, i) => i).filter(i => !CHESTS.some(c => c.isle === i)); return free[Math.floor(random() * free.length)] }

// ---- The balls they are made of -----------------------------------------------------------------------------------------------
/** How far along and across a pad somewhere is: under one of each and it is on it */
function inPad(p: Pad, x: number, z: number, more = 0): readonly [number, number] { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [Math.abs(dx * c - dz * s) / (p.hx + more), Math.abs(dx * s + dz * c) / (p.hz + more)] }
interface Ball { x: number; y: number; z: number; r: number; /** Half as tall as it is */ h: number; isle: Isle }
const balls = new Map<number, Ball[]>(), NO_BALLS: Ball[] = []
ISLES.forEach((i, n) => { for (const p of puffsOf(i, puffSeed(n))) { const b: Ball = { x: i.x + p.x, y: i.top + p.y, z: i.z + p.z, r: p.r * 0.98, h: p.r * p.squash * 0.98, isle: i }; cells(b.x, b.z, b.r + 1, k => into(balls, k, b)) } })
const ballsNear = (x: number, z: number) => balls.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NO_BALLS
/** The top of a cloud is pressed flat wherever there is somewhere to stand on it. Nothing of it sticks up over this. */
function flatAt(i: Isle, x: number, z: number) { let flat = -Infinity; for (const p of i.pads) { const [a, b] = inPad(p, x - i.x, z - i.z, 0.35); if (a < 1 && b < 1) flat = Math.max(flat, i.top + p.up) } return flat }
/** As steep as anybody can stand on: this far out from the top of a ball, where the edge of it is one */
const STEEP = 0.8
/** How high the cloud itself is there, for somebody whose feet were at so much. Round the sides of it as well as on top. */
function ballFloor(x: number, z: number, feet: number) {
  let floor = -Infinity
  for (const b of ballsNear(x, z)) { const d = Math.hypot(x - b.x, z - b.z) / b.r; if (d > STEEP) continue; let top = b.y + b.h * Math.sqrt(1 - d * d); const flat = flatAt(b.isle, x, z); if (top > flat && flat > -Infinity) top = flat; if (top <= feet + STEP_HEIGHT && top > floor) floor = top }
  return floor
}
const out = new Vector3(), ballAt = new Vector3()
/** Which way is out of whatever ball this is inside, or nothing if it is not. For hands. */
function ballContact(at: Vector3): Vector3 | null {
  let deepest = 0, found = false
  for (const b of ballsNear(at.x, at.z)) {
    ballAt.set((at.x - b.x) / (b.r + 0.1), (at.y - b.y) / (b.h + 0.1), (at.z - b.z) / (b.r + 0.1)); const deep = 1 - ballAt.length(); if (deep <= 0) continue
    const flat = flatAt(b.isle, at.x, at.z); if (at.y > flat + 0.02 && flat > -Infinity) continue
    if (deep > deepest) { deepest = deep; found = true; out.set(ballAt.x / b.r, ballAt.y / b.h, ballAt.z / b.r).normalize() }
  }
  return found ? out.clone() : null
}
/** Shoves a body out of the side of anything it has walked into the side of, or the bottom of anything it has come up under */
function outOfBalls(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius: number) {
  for (const b of ballsNear(position.x, position.z)) {
    const flat = flatAt(b.isle, position.x, position.z); if (flat > -Infinity && previous.y >= flat - STEP_HEIGHT) continue
    const y = Math.max(position.y + 0.1, Math.min(position.y + height, b.y)), across = (b.r + radius), up = b.h + 0.05; ballAt.set((position.x - b.x) / across, (y - b.y) / up, (position.z - b.z) / across); const far = ballAt.length(); if (far >= 1) continue
    // On top of it, or close enough to be: that is floor
    const d = Math.hypot(position.x - b.x, position.z - b.z) / b.r; if (d < STEEP && previous.y >= b.y + b.h * Math.sqrt(1 - d * d) - STEP_HEIGHT) continue
    if (far < 1e-3) ballAt.set(0, -1, 0); out.set(ballAt.x / across, ballAt.y / up, ballAt.z / across).normalize()
    if (out.y < -0.7) { position.y = Math.min(position.y, b.y - up * Math.sqrt(Math.max(0, 1 - (ballAt.x ** 2 + ballAt.z ** 2))) - height); if (velocity.y > 0) velocity.y = 0; continue }
    // Along the ground, as far as it takes to be outside it at this height. Never up: that is what bouncing is.
    const slice = across * Math.sqrt(Math.max(0.02, 1 - ballAt.y * ballAt.y)), dx = position.x - b.x, dz = position.z - b.z, now = Math.hypot(dx, dz), nx = now > 1e-3 ? dx / now : 1, nz = now > 1e-3 ? dz / now : 0
    const push = Math.min(0.35, slice - now); if (push <= 0) continue; position.x += nx * push; position.z += nz * push; const into = velocity.x * nx + velocity.z * nz; if (into < 0) { velocity.x -= nx * into; velocity.z -= nz * into }
  }
}

type Ride = ((at: Vector3, feet: number) => number) | null
/** Things to stand on that do not keep still: each says how high it is there, or nothing (./skyDragon.ts, ./skyTwister.ts) */
export const ridden: { floor: Ride; house: Ride } = { floor: null, house: null }
const rides = (at: Vector3, feet: number) => Math.max(ridden.floor?.(at, feet) ?? -Infinity, ridden.house?.(at, feet) ?? -Infinity)
export const cloudContact = (at: Vector3): Vector3 | null => solidContact(at, near(at.x, at.z)) ?? ballContact(at) ?? (rides(at, at.y) > at.y - 0.12 ? new Vector3(0, 1, 0) : null)
export const cloudFloor = (at: Vector3) => Math.max(solidFloor(at, at.y, near(at.x, at.z)), ballFloor(at.x, at.z, at.y), rides(at, at.y))
export function collideClouds(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius?: number) {
  const { floor } = collideSolids(position, previous, velocity, near(position.x, position.z), height, radius); outOfBalls(position, previous, velocity, height, radius ?? BODY_RADIUS)
  // Out as far as it goes, and then the wind is against them
  const far = Math.hypot(position.x, position.z); if (far > EDGE) { position.x *= EDGE / far; position.z *= EDGE / far; const out = (velocity.x * position.x + velocity.z * position.z) / EDGE; if (out > 0) { velocity.x -= position.x / EDGE * out; velocity.z -= position.z / EDGE * out } }
  if (position.y > CEILING) { position.y = CEILING; velocity.y = Math.min(0, velocity.y) }
  return Math.max(floor, ballFloor(position.x, position.z, previous.y), rides(position, previous.y))
}

CHESTS.forEach((c, n) => placeChest(c.id, n, 1))

// ---- Warm air -------------------------------------------------------------------------------------------------------------
/** Somewhere it is going up. Anybody with wings goes up with it. */
export interface Draft { x: number; z: number; r: number; from: number; to: number; /** Metres a second */ lift: number }
export const DRAFTS: readonly Draft[] = [
  { x: -14.3, z: -10.2, r: 3.9, from: -26, to: 30, lift: 7.6 }, { x: 17.1, z: 7.6, r: 3.6, from: -26, to: 26, lift: 7.2 }, { x: -37.4, z: -18.6, r: 4.2, from: -26, to: 24, lift: 7.4 },
  { x: 8.6, z: 43.8, r: 4.1, from: -26, to: 22, lift: 7.0 }, { x: 58.8, z: -41.2, r: 4.4, from: -26, to: 34, lift: 8.0 }, { x: -24.2, z: 30.6, r: 3.8, from: -26, to: 24, lift: 7.2 },
]
export function lifts(x: number, y: number, z: number) {
  let most = 0
  for (const d of DRAFTS) { const k = 1 - Math.hypot(x - d.x, z - d.z) / d.r; if (k <= 0 || y < d.from || y > d.to) continue; most = Math.max(most, d.lift * Math.min(1, k * 2.2) * Math.min(1, (d.to - y) / 5)) }
  return most
}

// ---- Hoops ----------------------------------------------------------------------------------------------------------------
export interface Hoop { at: Vector3; /** Which way through it is */ way: Vector3; r: number }
/** Each of them is a bit above something that can be stood on, and big enough to go through with wings on */
export const HOOPS: readonly Hoop[] = (() => {
  const r = dice(41), stops = ['jetty', 'hoop-a', 'hoop-b', 'hoop-c', 'hoop-d', 'hoop-e', 'hoop-f', 'crown'].map(isle).map((i, n) => new Vector3(i.x + (r() - 0.5) * 0.9, i.top + 1.5 + (n ? r() * 0.7 : 0), i.z + (r() - 0.5) * 0.9))
  return stops.map((at, i) => ({ at, r: 1.75 + r() * 0.35, way: stops[Math.min(i + 1, stops.length - 1)].clone().sub(stops[Math.max(0, i - 1)]).setY(0).normalize() }))
})()
/** Seconds, from the first one to the last one */
export const HOOP_TIME = 70
const a0 = new Vector3(), a1 = new Vector3()
/** Whether somebody going from one place to another went through it, either way round */
export function through(h: Hoop, from: Vector3, to: Vector3) {
  const a = a0.copy(from).sub(h.at).dot(h.way), b = a1.copy(to).sub(h.at).dot(h.way); if (a * b > 0 || a === b) return false
  return a0.copy(from).lerp(to, a / (a - b)).distanceTo(h.at) < h.r
}
export class Course {
  /** Which one is next, and how long they have got. Nothing has started while it is on nothing. */
  next = 0; left = 0; done = false
  private readonly was = new Vector3(); private has = false
  reset() { this.next = 0; this.left = 0; this.has = false }
  step(dt: number, at: Vector3): 'start' | 'pass' | 'late' | 'won' | null {
    const from = this.has && this.was.distanceTo(at) < 6 ? a1b.copy(this.was) : a1b.copy(at); this.was.copy(at); this.has = true
    if (this.next && (this.left -= dt) <= 0) { this.next = 0; this.left = 0; return 'late' }
    // The first one always starts it again, so nobody has to wait for a bad go to run out
    if (this.next !== 1 && through(HOOPS[0], from, at)) { this.next = 1; this.left = HOOP_TIME; return 'start' }
    if (!this.next || !through(HOOPS[this.next], from, at)) return null
    if (++this.next < HOOPS.length) return 'pass'
    this.next = 0; this.left = 0; return 'won'
  }
}
const a1b = new Vector3()

// ---- What colour it all is ------------------------------------------------------------------------------------------------
/** Late in the afternoon, and then not. Nothing in here is a colour anybody would pick out of a box. */
export const SKY = {
  sun: new Vector3(-0.52, 0.46, 0.38).normalize(),
  fair: { high: new Color('#7e93a3'), low: new Color('#d9c9b4'), under: new Color('#a3a8a8'), glow: new Color('#f0d9b3'), fog: new Color('#cbc2b4') },
  foul: { high: new Color('#23282f'), low: new Color('#4b5154'), under: new Color('#2d3136'), glow: new Color('#5d625f'), fog: new Color('#3d4347') },
  top: new Color('#f0d8b4'), side: new Color('#a5a7a8'), belly: new Color('#56616d'),
} as const
