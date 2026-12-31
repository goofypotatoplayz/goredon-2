import { westPieces } from './westPieces'

// Three quarters of a million corners, and somebody has to go round and ask each of them whether it can see the sun. Over here.
const pieces = westPieces()
;(self as unknown as Worker).postMessage(pieces, pieces.flatMap(p => [p.position.buffer, p.uv.buffer, p.tint.buffer, p.part.buffer, p.index.buffer, p.parts.buffer]) as Transferable[])
