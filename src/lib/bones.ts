import { BufferAttribute, type BufferGeometry } from 'three'
import { readShapes } from './beastShapes'

/** Sculpted beforehand (scripts/sculpt/bones.ts), and sent for the first time anybody might see one. Everybody is built round the same set. */
export type BonePart = 'skull' | 'jaw' | 'trunk' | /** Along +Y, as long as a real one, for things that are only ever moved */ 'upper' | 'fore' | /** The same two stretched to a metre, for whatever scales an arm to fit */ 'upper-metre' | 'fore-metre' | 'palm' | 'digit' | /** A head with half a face on it, and what is under the other half */ 'skin' | 'flesh'
/** Takes whatever is drawn on a head of `radius` off the side of the face that came away. The same two eggs that side was cut out with. */
export function withoutPatch(shape: BufferGeometry, radius: number): BufferGeometry {
  const at = shape.getAttribute('position'), index = shape.index!, left: number[] = [], k = 0.26 / radius
  const gone = (i: number) => { const x = at.getX(i) * k, y = at.getY(i) * k, z = at.getZ(i) * k; return Math.hypot((x - 0.176) / 0.168, (y + 0.02) / 0.186, (z - 0.2) / 0.22) < 1.02 || Math.hypot((x - 0.12) / 0.13, (y + 0.17) / 0.1, (z - 0.19) / 0.18) < 1.02 }
  for (let i = 0; i < index.count; i += 3) { const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (!t.some(gone)) left.push(...t) }
  shape.setIndex(new BufferAttribute(Uint16Array.from(left), 1)); return shape
}
/** Metres from one end of either half of an arm to the other */
export const ARM_BONE = 0.28
let here: Partial<Record<BonePart, BufferGeometry>> | null = null, coming: Promise<void> | null = null
const waiting = new Set<() => void>()
export function fetchBones(): Promise<void> {
  return coming ??= fetch('/models/btm/bones.bin').then(r => { if (!r.ok) throw new Error('No bones'); return r.arrayBuffer() }).then(bytes => {
    const found: Partial<Record<BonePart, BufferGeometry>> = {}
    for (const [name, pieces] of Object.entries(readShapes(bytes))) if (pieces?.[0]) found[name as BonePart] = pieces[0].shape
    for (const arm of ['upper', 'fore'] as const) found[`${arm}-metre`] = found[arm]?.clone().scale(1, 1 / ARM_BONE, 1)
    here = found; waiting.forEach(tell => tell())
  }).catch((error: unknown) => { coming = null; throw error })
}
export const boneStore = { get: () => here, none: () => null, subscribe: (tell: () => void) => { waiting.add(tell); return () => { waiting.delete(tell) } } }
