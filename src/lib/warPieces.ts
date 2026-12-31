import { Color } from 'three'
import { Cutter } from './arcadeKit'
import { fine } from './warGround'
import { grime } from './warLight'
import { warLight, warYard } from './warzone'
import { YARD_REPEATS, type YardSkin } from './yard'

/** Every surface there is, in the order they are stacked up in for the graphics card */
export const SKINS = Object.keys(YARD_REPEATS) as YardSkin[]
/** One square of ground and everything on it. `tint` is three parts colour, as `sqrt( c / BRIGHTEST )`, and one part which surface. */
export interface Piece { small: boolean; position: Float32Array; uv: Float32Array; tint: Uint8Array; index: Uint32Array }
export const BRIGHTEST = 4
/** How much of the colour has gone out of everything, by the third year of it */
const DUST = 0.4
interface Heap { pos: number[]; uv: number[]; tint: number[]; index: number[] }
/** Cuts all the drawings up into squares, big things in big ones and small things in small ones, and works the light into every corner */
export function warPieces(): Piece[] {
  const lamp = warLight(), light = new Color(), out: Piece[] = [], part = (v: number) => Math.min(255, Math.round(Math.sqrt(Math.max(0, v) / BRIGHTEST) * 255))
  for (const [small, cell] of [[false, 40], [true, 20]] as const) {
    const pen = new Cutter<YardSkin>(YARD_REPEATS), cells = new Map<number, Heap>(); for (const draw of warYard.drawings) if (fine.has(draw) === small) draw(pen)
    for (const [skin, { pos, nor, uv, tint, index }] of pen.piles) {
      const layer = SKINS.indexOf(skin), /* What is dark to begin with goes black in the shade */ lift = skin === 'rust' ? 1.6 : skin === 'planks' ? 1.15 : 1, many = pos.length / 3, moved = new Int32Array(many), owner = new Array<Heap | null>(many).fill(null)
      for (let t = 0; t < index.length; t += 3) {
        const a = index[t], b = index[t + 1], c = index[t + 2], x = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3, key = /* Past the end of it there is one piece a side */ Math.abs(x) > 98 || Math.abs(z) > 108 ? 1e6 + (Math.abs(x) > Math.abs(z) ? x > 0 ? 0 : 1 : z > 0 ? 2 : 3) : Math.floor((x + 100) / cell) * 1000 + Math.floor((z + 110) / cell); let to = cells.get(key); if (!to) cells.set(key, to = { pos: [], uv: [], tint: [], index: [] })
        for (let k = 0; k < 3; k++) {
          const v = index[t + k]
          if (owner[v] !== to) {
            owner[v] = to; moved[v] = to.pos.length / 3; const px = pos[v * 3], y = pos[v * 3 + 1], pz = pos[v * 3 + 2], up = nor[v * 3 + 1]; lamp.at(px, y, pz, [nor[v * 3], up, nor[v * 3 + 2]], light)
            // Splashed, from the knees down
            const dull = grime(px, y, pz) * (Math.abs(up) < 0.5 && y > 0 && y < 1.2 ? 0.72 + 0.28 * y / 1.2 : 1) * lift; to.pos.push(px, y, pz); to.uv.push(uv[v * 2], uv[v * 2 + 1]); const r = tint[v * 3], g = tint[v * 3 + 1], b = tint[v * 3 + 2], grey = (r * 0.3 + g * 0.55 + b * 0.15) * DUST; to.tint.push(part((r * (1 - DUST) + grey) * light.r * dull), part((g * (1 - DUST) + grey) * light.g * dull), part((b * (1 - DUST) + grey) * light.b * dull), layer)
          }
          to.index.push(moved[v])
        }
      }
    }
    for (const h of cells.values()) out.push({ small, position: Float32Array.from(h.pos), uv: Float32Array.from(h.uv), tint: Uint8Array.from(h.tint), index: Uint32Array.from(h.index) })
  }
  return out
}
