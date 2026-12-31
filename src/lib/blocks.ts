import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import SIZES from './propSizes.json'
import type { Solid } from './solids'

/** What both of BTM's maps, and the shop in front of them, are put together out of: blocks, flat stretches, and things left lying about. */
export type Skin = 'plaster' | 'pink' | 'brick' | 'concrete' | 'terrazzo' | 'tile' | 'slate' | 'checker' | 'lino' | 'carpet' | 'boards' | 'screed' | 'ceiling' | 'step' | 'metal' | 'wood' | 'plank' | 'glass' | 'bamboo' | 'cane' | 'deck' | 'thatch' | 'sand' | 'painted' | /** The rest are only down in the silo */ 'formwork' | 'bunker' | 'oilfloor' | 'tread' | 'grate' | 'hull' | 'army' | 'hazard' | 'rust' | /** And these are only on the liner */ 'mahogany' | 'oak' | 'parquet' | 'teak' | 'marble' | 'runner' | 'damask' | 'velvet' | 'plating' | 'shipwhite' | 'boiler' | 'brass' | /** And these at the waterpark */ 'pooltile' | 'paving' | 'fibre'
export interface Block extends Solid { skin: Skin; tint: string; /** Which sides anybody can see: x X z Z are its sides, b its bottom, t its top; on a piece of a ring, i and o are inside and outside, e both its ends. All of them unless it says. */ faces?: string; /** Never drawn: something nicer stands in for it */ unseen?: boolean }
/** A flat stretch of floor or ceiling */
export interface Plane { skin: Skin; tint: string; x0: number; x1: number; z0: number; z1: number; y: number; down?: boolean; /** Cut out of the middle of the map */ hole?: number; /** How many dots of light to a metre, where a shadow is worth seeing the edge of */ fine?: number; /** Only what is inside this line, and none of what is inside these: for floors with pools in them. In the map's own numbers, east then south. */ outline?: readonly (readonly [number, number])[]; cuts?: readonly (readonly (readonly [number, number])[])[] }
/** A tunnel bored through rock and lined: round, with a flat floor. `y` is the floor, `r` how wide the bore is and `up` how far over the floor its middle runs. */
export interface Bore { skin: Skin; tint: string; along: 'x' | 'z'; /** Where it runs from and to, and where it is the other way */ from: number; to: number; at: number; y: number; r: number; up: number }
export interface Spot { x: number; y: number; z: number; yaw: number }
/** Something that gives light */
export interface Lamp { x: number; y: number; z: number; colour: string; power: number; kind: 'tube' | 'cage' | 'exit' | 'spot' | 'sign' | 'bare'; /** 0 burns steadily, and is worked into the walls. Anything else is on its way out. */ flicker: number; yaw?: number }

export const box = (skin: Skin, tint: string, x0: number, x1: number, z0: number, z1: number, bottom: number, top: number, faces?: string): Block =>
  ({ skin, tint, x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, bottom, top, ...(faces !== undefined && { faces }) })
export const drum = (skin: Skin, tint: string, x: number, z: number, r: number, bottom: number, top: number): Block => ({ skin, tint, x, z, hx: r, hz: r, bottom, top, round: true })
/** Part of a ring round a middle: `from` and `to` are radians round from +z towards +x, `r0` and `r1` how far out it starts and stops */
export const arc = (skin: Skin, tint: string, r0: number, r1: number, from: number, to: number, bottom: number, top: number, faces?: string, x = 0, z = 0): Block =>
  ({ skin, tint, x, z, hx: r1, hz: r1, hole: r0, round: true, arc: [from, to], bottom, top, ...(faces !== undefined && { faces }) })

// ---- Props -------------------------------------------------------------------------------------
export type Sheet = keyof typeof SIZES
export type PropKind = keyof typeof SIZES.mall | keyof typeof SIZES.beach | keyof typeof SIZES.silo | keyof typeof SIZES.liner
export interface Prop { sheet: Sheet; k: PropKind; x: number; y: number; z: number; yaw: number; /** Knocked over: about its own x, then its own z */ tip?: readonly [number, number]; size?: number; /** In which shop, so it can be left out when nobody is near */ shop?: number }
/** Things that stop somebody. Everything else is walked through, or over. The number is how much of its size counts. */
const HARD: Partial<Record<PropKind, number>> = {
  chair: 0.8, barber: 0.75, bin: 0.85, shelving: 1, rack: 0.95, cubbies: 1, shelf: 1, planter: 1, trough: 1, sofa: 0.95, armchair: 0.85, shutter: 1, shutterTagged: 1, wheelchair: 0.7, ladder: 0.7, table: 0.75, lounger: 0.7, chest: 1, bench: 1,
  cart: 0.9, mallBench: 0.95, rail: 0.85, railBare: 0.8, rubbleBig: 0.6, dummy: 0.5, dummyBust: 0.6, dummyHeadless: 0.5, carton: 0.9, payphone: 1, stool: 0.7, barstool: 0.8, tiki: 1, palm: 0.25, aroid: 0.5, cooler: 1, footstool: 0.8, boardA: 0.7, boardB: 0.7, boardC: 0.7,
  desk: 1, consoleA: 1, consoleB: 1, computer: 1, filing: 1, filingOpen: 1, locker: 1, lockerB: 1, lockerOpen: 0.9, bed: 0.9, footlocker: 1, milcrate: 0.95, drum: 0.9, drumRed: 0.9, storagecart: 0.9, toolcart: 0.9, compressor: 0.85, cabinet: 1, cabinetWide: 1, barrier: 0.95, swivel: 0.7, drill: 0.7,
  wardrobe: 0.95, commode: 0.95, nightstand: 0.9, sideboard: 0.95, console: 0.9, throne: 0.8, carver: 0.8, settee: 0.9, chesterfield: 0.95, davenport: 0.95, roundTable: 0.8, smallTable: 0.8, longTable: 0.9, lowTable: 0.9, tallClock: 0.95, crate: 0.95, barrel: 0.95, whale: 0.6, ashcan: 0.8, barrow: 0.6, switchbox: 1, coalHeap: 0.55,
}
/** Knocked over, what these come to rest on is well inside the box they fill: how far down that is */
const SETTLES: Partial<Record<PropKind, number>> = { table: 0.085, roundTable: 0.15, ceilingTileBroken: 0.055 }
/** These have no corners to walk into */
const ROUND = new Set<PropKind>(['table', 'roundTable', 'smallTable', 'barrel', 'drum', 'drumRed', 'barstool', 'stool', 'footstool', 'tiki', 'palm', 'aroid', 'dummy', 'dummyBust', 'dummyHeadless', 'bin'])
const HANGS = new Set<PropKind>(['vineLong', 'vineShort', 'cables', 'cagelight', 'tubelight', 'pendant', 'fan', 'fanBlades', 'wallVine', 'fusebox', 'camera', 'lifebuoy', 'jacket', 'payphone', 'duct', 'ductBend', 'pipeA', 'pipeB', 'pipeC', 'pipeValve', 'ductRound', 'ductFan', 'phone', 'alarm', 'wallLamp', 'chain', 'cablesLong', 'winch', 'chandelier', 'chandelierShaded', 'hallLamp', 'pipeS', 'pipeT', 'landscape', 'townscape', 'oval', 'mirror', 'telephone', 'bulkhead'])
/** Whether it stands on something, instead of hanging off it or growing out of it */
export const standing = (p: Prop) => !HANGS.has(p.k) && !/vine|papers|Leaf|barnacle|coal/i.test(p.k)
export const sizeOf = (sheet: Sheet, k: PropKind) => (SIZES[sheet] as Record<string, number[]>)[k]
const work = { m: new Matrix4(), q: new Quaternion(), t: new Quaternion(), e: new Euler(), at: new Vector3(), s: new Vector3(), c: new Vector3() }
/** Where a prop really goes. Something knocked over is lifted until it lies on the floor instead of half in it. */
export function propMatrix(p: Prop, out = new Matrix4()) {
  const { q, t, e, at, s, c } = work, k = p.size ?? 1, b = sizeOf(p.sheet, p.k)
  q.setFromEuler(e.set(0, p.yaw, 0)); t.setFromEuler(e.set(p.tip?.[0] ?? 0, 0, p.tip?.[1] ?? 0))
  let low = HANGS.has(p.k) ? 0 : p.tip ? 0 : Math.max(0, b[1])
  if (p.tip && !HANGS.has(p.k)) { low = Infinity; for (let i = 0; i < 8; i++) low = Math.min(low, c.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).applyQuaternion(t).y); low += SETTLES[p.k] ?? 0 }
  return out.compose(at.set(p.x, p.y - low * k, p.z), q.multiply(t), s.setScalar(k))
}
/** The box a prop takes up, turned the way it is turned */
export function propBox(p: Prop, share = 1): Solid {
  const { t, e, c } = work, b = sizeOf(p.sheet, p.k), k = p.size ?? 1, low = new Vector3(Infinity, Infinity, Infinity), high = new Vector3(-Infinity, -Infinity, -Infinity)
  t.setFromEuler(e.set(p.tip?.[0] ?? 0, 0, p.tip?.[1] ?? 0))
  for (let i = 0; i < 8; i++) { c.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).applyQuaternion(t).multiplyScalar(k); low.min(c); high.max(c) }
  const lift = HANGS.has(p.k) ? 0 : p.tip ? low.y + (SETTLES[p.k] ?? 0) * k : Math.max(0, low.y), round = !p.tip && ROUND.has(p.k), mx = (low.x + high.x) / 2, mz = (low.z + high.z) / 2, cos = Math.cos(p.yaw), sin = Math.sin(p.yaw)
  return { x: p.x + mx * cos + mz * sin, z: p.z - mx * sin + mz * cos, hx: (round ? Math.min(high.x - low.x, high.z - low.z) : high.x - low.x) / 2 * share, hz: (high.z - low.z) / 2 * share, ...(round && { round }), bottom: p.y + low.y - lift, top: p.y + (high.y - lift) * (share < 1 ? 0.96 : 1), yaw: p.yaw }
}
export const solidProps = (props: readonly Prop[]) => props.flatMap((p): Solid[] => { const share = HARD[p.k]; return share && !(p.tip && ['chair', 'stool', 'dummyLegs', 'swivel', 'carver', 'armchair'].includes(p.k)) ? [propBox(p, share)] : [] })
