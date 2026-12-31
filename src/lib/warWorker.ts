import { warPieces } from './warPieces'

// Half a million corners again, and this time somebody has to work out what the sun can see of each. Over here, where nobody is waiting.
const pieces = warPieces()
;(self as unknown as Worker).postMessage(pieces, pieces.flatMap(p => [p.position.buffer, p.uv.buffer, p.tint.buffer, p.index.buffer]) as Transferable[])
