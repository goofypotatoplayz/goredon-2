/**
 * What every monster is drawn with from across a room: the same corners, joined up by a lot fewer triangles.
 *   bun scripts/sculpt-far.ts [ids]
 * Writes public/models/btm/<id>-far.bin. scripts/sculpt-monsters.ts does this by itself whenever it makes one again.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { readShapes } from '../src/lib/beastShapes'

/** How much of it is left, from over there and from right over there, and how far out of place anything may end up, of the size of the piece */
export const FAR = [{ keep: 0.24, slip: 0.02 }, { keep: 0.06, slip: 0.08 }] as const
export async function writeFar(id: string, modules = 'node_modules') {
  const { MeshoptSimplifier } = createRequire(import.meta.url)(resolve(modules, 'meshoptimizer')); await MeshoptSimplifier.ready
  const file = readFileSync(`public/models/btm/${id}.bin`), parts = readShapes(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer), head: Record<string, number[][]> = {}, lists: Uint16Array[] = [], was = { all: 0, far: [0, 0] }
  for (const [name, pieces] of Object.entries(parts)) head[name] = pieces!.map(({ shape }) => {
    // Joined up wherever two corners are in the same place, or it comes apart along every edge of its picture
    const at = shape.getAttribute('position').array as Float32Array, index = shape.index!.array, first = new Map<string, number>(), one = new Uint32Array(at.length / 3); for (let i = 0; i < one.length; i++) { const key = `${at[i * 3]},${at[i * 3 + 1]},${at[i * 3 + 2]}`, known = first.get(key); one[i] = known ?? i; if (known === undefined) first.set(key, i) }
    const whole = Uint32Array.from(index, i => one[i]); was.all += index.length / 3
    return FAR.map(({ keep, slip }, k) => { const most = Math.min(whole.length / 3, Math.max(24, Math.round(whole.length / 3 * keep))) * 3; let [list] = MeshoptSimplifier.simplify(whole, at, 3, most, slip, ['Prune']) as [Uint32Array]; // From right over there nobody can count the bolts
      if (k && list.length > most * 1.5) { const [rough] = MeshoptSimplifier.simplifySloppy(whole, at, 3, null, most, 0.12) as [Uint32Array]; if (rough.length > most * 0.3) list = rough }
      lists.push(Uint16Array.from(list)); was.far[k] += list.length / 3; return list.length / 3 })
  })
  let words = JSON.stringify(head); while ((4 + words.length) % 4) words += ' '
  const long = Buffer.alloc(4); long.writeUInt32LE(words.length); writeFileSync(`public/models/btm/${id}-far.bin`, Buffer.concat([long, Buffer.from(words), ...lists.map(l => Buffer.from(l.buffer))]))
  console.log(`${id}: ${was.all} triangles, ${was.far.join(' and ')} from further off`)
}
if (import.meta.main) for (const id of process.argv.length > 2 ? process.argv.slice(2) : readdirSync('public/models/btm').filter(f => f.endsWith('.bin') && !f.endsWith('-far.bin') && f !== 'bones.bin').map(f => f.slice(0, -4))) await writeFar(id)
