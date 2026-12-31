import { Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Part } from './duel'
import type { Triple } from './btm'

/**
 * WHERE EVERYBODY HAS BEEN HIT. A blow leaves a mark on the exact bit of somebody it landed on, and another one on top of that
 * makes it worse: sore, then bleeding, then open, and dented the whole time. Whoever was hit says so, and every game keeps the list.
 */
export interface Mark { part: Beaten; /** On the skin of that part, in its own space */ at: Vector3; /** 0 to 1 */ deep: number; born: number }
/** Hands are marked on the end of the arm they are on */
export type Beaten = 'head' | 'chest' | 'left-arm' | 'right-arm' | 'left-forearm' | 'right-forearm'
/** Most marks on any one part. After that the lightest of them is used again. */
export const MOST_MARKS = 6
/** Metres: nearer than this to an old one, and it is the old one that gets worse */
const SAME = 0.11
/** Milliseconds before one starts to go, and how long it takes over it */
const LASTS = 60000, FADES = 9000
/** Health each one costs, by where it lands. It takes a good many. */
export const BLOW: Record<Part, number> = { head: 9, chest: 7, 'left-arm': 5, 'right-arm': 5, 'left-forearm': 5, 'right-forearm': 5, 'left-hand': 4, 'right-hand': 4 }
export const beatenPart = (part: Part): Beaten => part === 'left-hand' ? 'left-forearm' : part === 'right-hand' ? 'right-forearm' : part
/** Whatever is drawn for each part of somebody, so that a place in the world can be turned into a place on them */
export type Frames = Partial<Record<Beaten, Object3D | null>>
const p = new Vector3(), within = (n: number, most: number) => Math.min(most, Math.max(-most, n))
/** Onto the outside of it: a ball, a capsule, or an arm, which is one long whatever length it is */
export function onto(part: Beaten, at: Vector3): Vector3 {
  if (part === 'head') { if (at.lengthSq() < 1e-6) at.set(0, 0, -1); return at.setLength(0.26) }
  const round = Math.hypot(at.x, at.z), arm = part !== 'chest', r = arm ? 0.075 : 0.24, y = within(at.y, arm ? 0.46 : 0.26), k = round < 1e-4 ? 0 : r / round
  return at.set(k ? at.x * k : 0, y, k ? at.z * k : -r)
}
const people = new Map<string, Mark[]>()
export const beating = {
  frames: new Map<string, Frames>(),
  /** Where on somebody a place in the world is, or nothing if that part of them is not being drawn */
  spotOf(id: string, part: Part, point: Vector3): Triple | null {
    const node = beating.frames.get(id)?.[beatenPart(part)]; if (!node) return null
    node.updateWorldMatrix(true, false); const at = onto(beatenPart(part), node.worldToLocal(p.copy(point)))
    return [at.x, at.y, at.z].map(n => Math.round(n * 1000) / 1000) as Triple
  },
  hit(id: string, part: Part, [x, y, z]: Triple, hard: number, now: number): Mark {
    const where = beatenPart(part), at = onto(where, new Vector3(x, y, z)), marks = people.get(id) ?? []; people.set(id, marks)
    const here = marks.filter(m => m.part === where), more = 0.2 + 0.2 * Math.min(1, Math.max(0, hard)), old = here.find(m => m.at.distanceTo(at) < SAME) ?? (here.length >= MOST_MARKS ? here.reduce((a, b) => b.deep < a.deep ? b : a) : null)
    if (old && old.at.distanceTo(at) < SAME) { onto(where, old.at.lerp(at, 0.35)); old.deep = Math.min(1, old.deep + more); old.born = now; return old }
    const mark = { part: where, at, deep: more, born: now }; if (old) marks[marks.indexOf(old)] = mark; else marks.push(mark); return mark
  },
  of: (id: string): readonly Mark[] => people.get(id) ?? [],
  /** How much of one there is left to see */
  showing: (mark: Mark, now: number) => mark.deep * Math.min(1, Math.max(0, 1 - (now - mark.born - LASTS) / FADES)),
  /** Somebody new, or somebody mended */
  mend(id: string) { people.delete(id) },
  /** What is left of somebody has whatever they had on them when they died */
  pass(from: string, to: string) { const marks = people.get(from); if (marks?.length && !people.has(to)) people.set(to, marks.map(m => ({ ...m, at: m.at.clone() }))) },
  clear() { people.clear() },
}
/** Whose body that is, from what it is called */
export const ownerOf = (body: string) => body.replace(/\.\d+\.[0-9a-z]+$/, '')
