import type { BufferGeometry } from 'three'
import { linerParts } from './linerKit'
import { partAt, type Part } from './linerParts'

export interface Piece { skin: string; position: Float32Array; normal: Int8Array; uv: Float32Array; color: Float32Array; /** Corners of each part, one after another */ index: Uint32Array; runs: { part: Part; start: number; count: number }[] }
const flatten = (shape: BufferGeometry, skin: string): Piece => {
  const position = shape.getAttribute('position').array as Float32Array, nor = shape.getAttribute('normal').array as Float32Array, n = position.length / 3, normal = new Int8Array(n * 4), from = shape.index!.array, bins = new Map<Part, number[]>(), index = new Uint32Array(from.length), runs: Piece['runs'] = []
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round(nor[i * 3 + k] * 127)
  for (let i = 0; i < from.length; i += 3) { const a = from[i] * 3, b = from[i + 1] * 3, c = from[i + 2] * 3, mean = (k: number) => (position[a + k] + position[b + k] + position[c + k]) / 3, part = partAt(mean(0), mean(1), mean(2)); let bin = bins.get(part); if (!bin) bins.set(part, bin = []); bin.push(from[i], from[i + 1], from[i + 2]) }
  let at = 0
  for (const [part, bin] of bins) { index.set(bin, at); runs.push({ part, start: at, count: bin.length }); at += bin.length }
  return { skin, position, normal, uv: shape.getAttribute('uv').array as Float32Array, color: shape.getAttribute('color').array as Float32Array, index, runs }
}
export const linerPieces = (): Piece[] => linerParts().map(({ skin, shape }) => flatten(shape, skin))
