import { Color } from 'three'
import { Cutter } from './arcadeKit'
import { grime } from './warLight'
import { town, WEST } from './westKit'
import { westLight } from './wildwest'
import { YARD_REPEATS, type YardSkin } from './yard'

/** Every surface there is, in the order they are stacked up in for the graphics card */
export const SKINS = Object.keys(YARD_REPEATS) as YardSkin[]
export type Sort = /** Seen from anywhere */ 'big' | /** Worth drawing if you could trip over it */ 'small' | /** What is left of things */ 'rest' | 'pane'
/** One square of town and everything on it. `tint` is three parts colour, as `sqrt( c / BRIGHTEST )`, and one part which surface; `part` is what `posed` wants. */
export interface Piece { sort: Sort; position: Float32Array; uv: Float32Array; tint: Uint8Array; part: Int16Array; index: Uint32Array; /** Which parts have anything in it */ parts: Uint16Array }
export const BRIGHTEST = 4
/** How much of the colour the sun has had */
const BLEACH = 0.16, FADED = [1.02, 0.98, 0.9] as const
interface Heap { sort: Sort; pos: number[]; uv: number[]; tint: number[]; part: number[]; index: number[]; parts: Set<number> }
/** Cuts all the drawings up into squares, big things in big ones and small things in small ones, and works the light into every corner */
export function westPieces(): Piece[] {
  const lamp = westLight(), light = new Color(), cells = new Map<string, Heap>(), byte = (v: number) => Math.min(255, Math.round(Math.sqrt(Math.max(0, v) / BRIGHTEST) * 255))
  town.drawings.forEach((draw, d) => {
    const { part, after, small } = town.tags[d], pen = new Cutter<YardSkin>(YARD_REPEATS); draw(pen)
    for (const [skin, { pos, nor, uv, tint, index }] of pen.piles) {
      const sort: Sort = after ? 'rest' : skin === 'pane' && part ? 'pane' : small ? 'small' : 'big', cell = sort === 'big' || sort === 'pane' ? 44 : 22, layer = SKINS.indexOf(skin), many = pos.length / 3, moved = new Int32Array(many), owner = new Array<Heap | null>(many).fill(null)
      for (let t = 0; t < index.length; t += 3) {
        const a = index[t], b = index[t + 1], c = index[t + 2], x = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3, key = `${sort}${sort === 'pane' ? 0 : Math.floor((x + 150) / cell)},${sort === 'pane' ? 0 : Math.floor((z + 130) / cell)}`; let to = cells.get(key); if (!to) cells.set(key, to = { sort, pos: [], uv: [], tint: [], part: [], index: [], parts: new Set() }); if (part) to.parts.add(part)
        for (let k = 0; k < 3; k++) {
          const v = index[t + k]
          if (owner[v] !== to) {
            owner[v] = to; moved[v] = to.pos.length / 3; const px = pos[v * 3], y = pos[v * 3 + 1], pz = pos[v * 3 + 2], up = nor[v * 3 + 1]; lamp.at(px, y, pz, [nor[v * 3], up, nor[v * 3 + 2]], light)
            // Dust, thrown up by whatever used to go past, as high as a horse
            const low = Math.abs(up) < 0.5 && y > 0 && y < 1.3 && Math.abs(px) < WEST.east ? 1 - y / 1.3 : 0, dull = grime(px, y, pz) * (sort === 'pane' ? 0.75 : 0.98), r = tint[v * 3], g = tint[v * 3 + 1], bl = tint[v * 3 + 2], grey = (r * 0.3 + g * 0.55 + bl * 0.15) * BLEACH, mix = (c: number, i: number) => { const w = (c * (1 - BLEACH) + grey) * FADED[i]; return w + ([0.5, 0.33, 0.2][i] - w) * low * 0.34 }
            to.pos.push(px, y, pz); to.uv.push(uv[v * 2], uv[v * 2 + 1]); to.part.push(after ? -part : part); to.tint.push(byte(mix(r, 0) * light.r * dull), byte(mix(g, 1) * light.g * dull), byte(mix(bl, 2) * light.b * dull), layer)
          }
          to.index.push(moved[v])
        }
      }
    }
  })
  return [...cells.values()].map(h => ({ sort: h.sort, position: Float32Array.from(h.pos), uv: Float32Array.from(h.uv), tint: Uint8Array.from(h.tint), part: Int16Array.from(h.part), index: Uint32Array.from(h.index), parts: Uint16Array.from(h.parts) }))
}
