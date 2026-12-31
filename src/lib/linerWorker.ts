import { linerPieces } from './linerPieces'

// Half a million corners take a second or two to put together. Done over here, nobody in the waiting room feels it.
const pieces = linerPieces()
;(self as unknown as Worker).postMessage(pieces, pieces.flatMap(p => [p.position.buffer, p.normal.buffer, p.uv.buffer, p.color.buffer, p.index.buffer]) as Transferable[])
