import { BufferAttribute, BufferGeometry } from 'three'
import type { Beast } from './beasts'
import { grow } from './beastGrowths'
import { GRABS, gantryParts } from './gantry'
import { gunnerParts, STUBBY } from './gunner'
import { enforcerParts } from './enforcer'
import { GUARD_FINGERS, guardParts } from './guard'
import { BONY, outlawParts } from './outlaw'
import { LONG_FINGERS, subjectParts } from './subject'
import type { Surface } from './mallLook'
import { FINGER_JOINT, FINGERS, HINGE, monsterParts, SHOULDER, SOCKET, type MonsterPart } from './peanut'

/**
 * What each monster is built of, and where its pieces go. All of them were sculpted beforehand (scripts/sculpt-monsters.ts) and are
 * fetched the first time anybody might have to look at one. Mr. Peanut, The Gantry, Gunner, Subject-09, The Enforcer, The Outlaw and The Royal Knight were put
 * together out of simpler shapes first, and those are what stand in for them until the real thing turns up.
 */
type V = readonly [number, number, number]
export type BeastPart = MonsterPart | /** Everything on Dredge that nobody else has */ 'winch' | 'wrist' | 'anchor' | 'link' | /** Molten's right hand */ 'ironPalm' | 'ironFinger' | 'ironClaw' | /** What is left on Coil's shoulders for a spring to be bolted to */ 'socket' | /** One side of The Gantry's hand, which opens */ 'half' | /** What Gunner has instead of a right arm, from the shoulder out */ 'stub' | 'knuckle' | 'brace' | 'gun' | 'pump' | /** Subject-09's, which nobody else has any of */ 'thigh' | 'shin' | 'knee' | 'foot' | /** The Outlaw's: his hat, what he has instead of legs, and a revolver in as many bits as go round separately */ 'hat' | 'thruster' | 'drum' | 'hammer' | 'yoke' | 'sinew' | 'brass' | /** One of The Royal Knight's, his left. The other is that in a mirror. */ 'wing'
export type Pieces = { skin: Surface; shape: BufferGeometry; /** The same corners with a lot less between them, for from across the room and from further than that */ far?: BufferGeometry[] }[]
export interface Plan {
  /** Drawn this much bigger than it was made. It was made for somebody twice a player's size. */
  scale: number
  shoulder: { x: number; y: number; z: number }
  hinge: V
  /** Fingers, then a thumb */
  fingers: readonly { x: number; z: number; turn: number; size: number }[]
  thumb: { at: V; turn: number; size: number }
  joint: number
  /** How big its hands are drawn, over and above all that */
  hand: number
  /** How far behind the middle of each hand its wrist is, the left one first. An arm stops there, and not in the palm. */
  cuff: readonly [number, number]
  /** How far under its eyes the middle of its chest hangs, and how far behind */
  hang: { down: number; back: number }
  /** Where the light in its head is, and what colour. Nothing in there if there is none. */
  lamp?: { at: V; colour: string; bright: number; /** It is a bulb you can see */ bulb?: boolean }
  /** How far its jaw drops */
  gape: number
}
const THUMB = { at: [0.1, -0.012, 0.02] as V, turn: -0.95, size: 0.85 }
export const PLANS: Record<Beast, Plan> = {
  peanut: { scale: 1, shoulder: SHOULDER, hinge: HINGE, fingers: FINGERS, thumb: THUMB, joint: FINGER_JOINT, hand: 1, cuff: [0.112, 0.112], hang: { down: 0.74, back: 0.2 }, lamp: { at: [SOCKET.x, SOCKET.y, SOCKET.z + 0.014], colour: '#ff9a4a', bright: 0.16, bulb: true }, gape: 0.62 },
  molten: { scale: 1.05, shoulder: { x: 0.47, y: 0.2, z: -0.02 }, hinge: [0, -0.225, 0.015], fingers: FINGERS.map((f, i) => ({ ...f, size: [1.12, 1.3, 1.22, 1.08][i] })), thumb: { ...THUMB, size: 1.05 }, joint: FINGER_JOINT, hand: 1.18, cuff: [0.165, 0.165], hang: { down: 0.74, back: 0.2 }, lamp: { at: [0.01, -0.24, 0.12], colour: '#ff5a1c', bright: 0.2 }, gape: 0.55 },
  dredge: { scale: 1.175, shoulder: { x: 0.52, y: 0.2, z: -0.02 }, hinge: [0, -0.062, -0.012], fingers: [{ x: -0.098, z: -0.1, turn: 0.2, size: 1.1 }, { x: -0.034, z: -0.125, turn: 0.06, size: 1.25 }, { x: 0.034, z: -0.125, turn: -0.06, size: 1.25 }, { x: 0.098, z: -0.1, turn: -0.2, size: 1.1 }], thumb: { at: [0.115, -0.015, 0.03], turn: -0.95, size: 1.05 }, joint: FINGER_JOINT, hand: 1.3, cuff: [0.25, 0.235], hang: { down: 0.585, back: 0.2 }, lamp: { at: [0.05, 0.1, 0.17], colour: '#a9b7a4', bright: 0.22 }, gape: 0.42 },
  coil: { scale: 1.1, shoulder: { x: 0.44, y: 0.2, z: -0.02 }, hinge: [0.052, -0.17, 0.02], fingers: [{ x: -0.1, z: -0.09, turn: 0.26, size: 1.5 }, { x: 0, z: -0.12, turn: 0, size: 1.65 }, { x: 0.1, z: -0.09, turn: -0.26, size: 1.5 }], thumb: { at: [0.02, -0.03, 0.09], turn: 3.14, size: 1.4 }, joint: FINGER_JOINT, hand: 1.45, cuff: [0.1, 0.1], hang: { down: 0.7, back: 0.18 }, lamp: { at: [0, -0.02, 0.05], colour: '#e8f0ff', bright: 0.05 }, gape: 0.3 },
  gantry: { scale: 1.2, shoulder: { x: 0.52, y: 0.2, z: -0.02 }, hinge: [0, -0.03, 0.02], fingers: GRABS, thumb: { at: [0.095, -0.016, 0.03], turn: -0.95, size: 1 }, joint: FINGER_JOINT, hand: 1.45, cuff: [0.18, 0.18], hang: { down: 0.9, back: 0.12 }, lamp: { at: [0.05, 0.13, 0.2], colour: '#ff2412', bright: 0.1 }, gape: 0.6 },
  gunner: { scale: 1.12, shoulder: { x: 0.4, y: 0.24, z: -0.03 }, hinge: [0, -0.07, 0], fingers: STUBBY, thumb: { at: [0.098, -0.012, 0.02], turn: -0.95, size: 0.95 }, joint: FINGER_JOINT, hand: 1.22, cuff: [0.17, 0.27], hang: { down: 0.66, back: 0.12 }, gape: 0 },
  subject09: { scale: 1.11, shoulder: { x: 0.29, y: 0.2, z: -0.02 }, hinge: [0, -0.066, 0.008], fingers: LONG_FINGERS, thumb: { at: [0.052, -0.012, 0.018], turn: -0.95, size: 0.95 }, joint: FINGER_JOINT, hand: 1.3, cuff: [0.15, 0.2], hang: { down: 0.5, back: 0.05 }, gape: 0.7 },
  enforcer: { scale: 1.12, shoulder: { x: 0.42, y: 0.21, z: 0 }, hinge: [0, -0.1, -0.01], fingers: [], thumb: { at: [0, 0, 0], turn: 0, size: 1 }, joint: FINGER_JOINT, hand: 1.35, cuff: [0.16, 0.16], hang: { down: 0.56, back: 0.24 }, lamp: { at: [0, 0.05, 0.12], colour: '#ff2414', bright: 0.24 }, gape: 0.55 },
  outlaw: { scale: 1.14, shoulder: { x: 0.36, y: 0.23, z: -0.02 }, hinge: [0, -0.066, 0.004], fingers: BONY, thumb: { at: [0.082, -0.012, 0.016], turn: -0.95, size: 1.08 }, joint: FINGER_JOINT, hand: 1.24, cuff: [0.165, 0.36], hang: { down: 0.72, back: 0.1 }, gape: 0.72 },
  guard: { scale: 1.14, shoulder: { x: 0.4, y: 0.21, z: 0 }, hinge: [0, -0.06, -0.004], fingers: GUARD_FINGERS, thumb: { at: [0.082, -0.012, 0.016], turn: -0.95, size: 1.05 }, joint: FINGER_JOINT, hand: 1.3, cuff: [0.15, 0.15], hang: { down: 0.62, back: 0.14 }, lamp: { at: [0, 0.0, 0.11], colour: '#3f8cff', bright: 0.12 }, gape: 0.34 },
}

/** Reads one back. Everything was squeezed: places into its own box, light into its square root. */
export function readShapes(bytes: ArrayBuffer): Partial<Record<BeastPart, Pieces>> {
  const long = new DataView(bytes).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long))) as Record<BeastPart, { skin: Surface; verts: number; tris: number; lo: number[]; size: number[] }[]>, out: Partial<Record<BeastPart, Pieces>> = {}
  let from = 4 + long
  for (const [name, list] of Object.entries(head)) out[name as BeastPart] = list.map(({ skin, verts, tris, lo, size }) => {
    const at = new Uint16Array(bytes, from, verts * 3), uv = new Int16Array(bytes, from + verts * 6, verts * 2), n = new Int8Array(bytes, from + verts * 10, verts * 3), c = new Uint8Array(bytes, from + verts * 13, verts * 3), index = new Uint16Array(bytes, from + verts * 16, tris * 3), shape = new BufferGeometry()
    from += verts * 16 + tris * 6 + tris % 2 * 2
    shape.setAttribute('position', new BufferAttribute(Float32Array.from(at, (v, i) => v / 65535 * size[i % 3] + lo[i % 3]), 3))
    shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv, v => v / 4096), 2))
    shape.setAttribute('normal', new BufferAttribute(Float32Array.from(n, v => v / 127), 3))
    shape.setAttribute('color', new BufferAttribute(Float32Array.from(c, v => (v / 255) ** 2), 3))
    shape.setIndex(new BufferAttribute(index.slice(), 1))
    return { skin, shape }
  })
  return out
}
/** Adds what it is drawn with from further off (scripts/sculpt-far.ts). Every one of them uses the corners it already has. */
export function readFar(bytes: ArrayBuffer, parts: Partial<Record<BeastPart, Pieces>>) {
  const long = new DataView(bytes).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long))) as Record<string, number[][]>; let from = 4 + long
  for (const [name, pieces] of Object.entries(head)) pieces.forEach((many, i) => {
    const piece = parts[name as BeastPart]?.[i], far = many.map(tris => { const index = new Uint16Array(bytes, from, tris * 3); from += tris * 6; return index })
    if (!piece || far.some(index => index.some(v => v >= piece.shape.getAttribute('position').count))) return
    piece.far = far.map(index => { const shape = new BufferGeometry(); for (const [key, a] of Object.entries(piece.shape.attributes)) shape.setAttribute(key, a); shape.setIndex(new BufferAttribute(index.slice(), 1)); return shape })
  })
}
/** The ones with something to be going on with */
const BUILT: Partial<Record<Beast, () => Partial<Record<BeastPart, Pieces>>>> = { peanut: monsterParts, gantry: gantryParts, gunner: gunnerParts, subject09: subjectParts, enforcer: enforcerParts, outlaw: outlawParts, guard: guardParts }
const NONE: Pieces = [], made = new Map<Beast, Partial<Record<BeastPart, Pieces>>>(), coming = new Map<Beast, Promise<void>>()
/** Fetches one if it is not here yet. Safe to call as often as anybody likes. */
export function fetchBeast(id: Beast): Promise<void> {
  if (made.has(id)) return Promise.resolve()
  let on = coming.get(id)
  if (!on) coming.set(id, on = Promise.all([fetch(`/models/btm/${id}.bin`), fetch(`/models/btm/${id}-far.bin`).catch(() => null)]).then(async ([r, far]) => {
    if (!r.ok) throw new Error(`${id} did not load: ${r.status}`)
    const parts = readShapes(await r.arrayBuffer())
    // It can do without. It is only slower.
    if (far?.ok) try { readFar(await far.arrayBuffer(), parts) } catch { /* Drawn whole from everywhere */ }
    made.set(id, grow(id, parts))
  }).catch(e => { coming.delete(id); throw e }))
  return on
}
export const beastHere = (id: Beast) => !!BUILT[id] || made.has(id)
/** Goes up as each of them turns up */
export const sculpted = (id: Beast) => made.has(id)
/** Nothing at all until it has been fetched, unless there is something to be going on with */
export const beastPart = (id: Beast, part: BeastPart): Pieces => (made.get(id) ?? BUILT[id]?.())?.[part] ?? NONE
