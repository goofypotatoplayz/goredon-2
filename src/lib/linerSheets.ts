import { dice, sheet } from './cargoTextures'
import { DECK, HOLES, HOUSE, LINER, wide } from './liner'
import { flakes, LABEL_FONT, MARKER, runs, scratches, stains } from './mallSheets'

/** Everything on the ship with words on it: engraved, painted, or put there later by somebody with a bit of chalk */
interface Mark { box: readonly [x: number, y: number, w: number, h: number]; lines: readonly string[]; kind: 'brass' | 'paint' | 'chalk' | 'enamel'; ink?: string; worn: number }
const BOOK = '"Book Antiqua", Palatino, Georgia, "Times New Roman", serif'
const MARKS = {
  name: { box: [0, 0, 12, 2], lines: ['MERIDIAN'], kind: 'paint', ink: '#c9b98c', worn: 1.5 }, port: { box: [12, 0, 4, 1], lines: ['LIVERPOOL'], kind: 'paint', ink: '#c9b98c', worn: 1.2 }, numbers: { box: [12, 1, 4, 1], lines: ['28 26 24'], kind: 'paint', ink: '#cfcab8', worn: 1.4 },
  dining: { box: [0, 2, 6, 1], lines: ['DINING SALOON'], kind: 'brass', worn: 1 }, lounge: { box: [6, 2, 4, 1], lines: ['LOUNGE'], kind: 'brass', worn: 1.2 }, smoking: { box: [10, 2, 6, 1], lines: ['SMOKING ROOM'], kind: 'brass', worn: 0.8 },
  bath: { box: [0, 3, 6, 1], lines: ['SWIMMING BATH'], kind: 'brass', worn: 1.6 }, cabins: { box: [6, 3, 5, 1], lines: ['STATEROOMS'], kind: 'brass', worn: 1 }, purser: { box: [11, 3, 5, 1], lines: ['PURSER'], kind: 'brass', worn: 1 },
  crew: { box: [0, 4, 5, 2], lines: ['CREW ONLY', 'STOKEHOLD & BUNKERS'], kind: 'enamel', worn: 1.2 }, boiler: { box: [5, 4, 6, 2], lines: ['BOILER ROOM No. 2'], kind: 'paint', ink: '#c6bfae', worn: 1.5 }, shut: { box: [11, 4, 5, 2], lines: ['WATERTIGHT DOOR', 'KEEP SHUT AT SEA'], kind: 'enamel', worn: 1 },
  boats: { box: [0, 6, 5, 2], lines: ['TO THE BOATS', 'NOS. 1 TO 12'], kind: 'enamel', worn: 1 }, first: { box: [5, 6, 6, 2], lines: ['FIRST CLASS ONLY', 'BEYOND THIS POINT'], kind: 'enamel', worn: 1.3 }, steam: { box: [11, 6, 5, 2], lines: ['200 LB. STEAM', 'STAND CLEAR'], kind: 'paint', ink: '#a83c28', worn: 1.4 },
  back: { box: [0, 8, 8, 2], lines: ['it puts you back'], kind: 'chalk', worn: 0.7 }, count: { box: [8, 8, 8, 2], lines: ['|||| |||| |||| ||'], kind: 'chalk', worn: 0.6 },
  ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`B${i + 1}`, { box: [i % 8 * 2, 10 + Math.floor(i / 8), 2, 1], lines: [`B ${i * 2 + 31}`], kind: 'brass', worn: 0.5 + (i * 7 % 5) * 0.3 }])),
} as Record<string, Mark>
const WIDE = 2048, CELL = WIDE / 16
export const linerMarks = () => sheet(WIDE, WIDE, pen => {
  pen.clearRect(0, 0, WIDE, WIDE)
  Object.values(MARKS).forEach((mark, i) => {
    const [bx, by, bw, bh] = mark.box, w = bw * CELL, h = bh * CELL, pad = 10, plate = mark.kind === 'brass' || mark.kind === 'enamel', random = dice(i * 29 + 7)
    pen.save(); pen.beginPath(); pen.rect(bx * CELL, by * CELL, w, h); pen.clip(); pen.translate(bx * CELL, by * CELL); pen.textAlign = 'center'; pen.textBaseline = 'middle'
    if (mark.kind === 'brass') {
      pen.fillStyle = '#85703f'; pen.fillRect(pad, pad, w - pad * 2, h - pad * 2); stains(pen, w, h, i * 7 + 3, 22, ['52,58,40', '92,74,36', '38,30,18', '150,128,74'], 0.4)
      pen.strokeStyle = 'rgba(30,22,10,0.75)'; pen.lineWidth = 3; pen.strokeRect(pad + 9, pad + 9, w - pad * 2 - 18, h - pad * 2 - 18)
      for (const [x, y] of [[pad + 20, h / 2], [w - pad - 20, h / 2]]) { pen.fillStyle = '#2e2412'; pen.beginPath(); pen.arc(x, y, 6, 0, 7); pen.fill(); pen.fillStyle = '#9a8450'; pen.fillRect(x - 4, y - 1, 8, 2) }
    } else if (mark.kind === 'enamel') { pen.fillStyle = '#d3cdb9'; pen.fillRect(pad, pad, w - pad * 2, h - pad * 2); stains(pen, w, h, i * 7 + 3, 16, ['120,84,44', '90,80,60'], 0.35); pen.strokeStyle = '#1d2a35'; pen.lineWidth = 8; pen.strokeRect(pad + 12, pad + 12, w - pad * 2 - 24, h - pad * 2 - 24) }
    const ink = mark.ink ?? (mark.kind === 'brass' ? '#231a0b' : mark.kind === 'chalk' ? '#c8c6bb' : '#1d2a35'), one = mark.lines.length === 1
    pen.fillStyle = ink; pen.strokeStyle = ink
    if (mark.lines[0].startsWith('|')) { pen.lineWidth = 7; pen.lineCap = 'round'; let x = 40; for (const group of mark.lines[0].split(' ')) { for (let k = 0; k < group.length; k++) { pen.beginPath(); pen.moveTo(x + random() * 8, h * 0.24 + random() * 16); pen.lineTo(x + random() * 10 - 5, h * 0.74 + random() * 16); pen.stroke(); x += 30 } if (group.length === 4) { pen.beginPath(); pen.moveTo(x - 128, h * 0.66); pen.lineTo(x - 14, h * 0.34); pen.stroke() } x += 42 } }
    else mark.lines.forEach((line, k) => {
      const size = h * (one ? mark.kind === 'brass' ? 0.44 : 0.66 : k ? 0.17 : 0.27)
      pen.font = mark.kind === 'chalk' ? `${size * 0.8}px ${MARKER}` : mark.kind === 'enamel' || mark.lines[0].startsWith('2') ? `600 ${size}px ${LABEL_FONT}` : `700 ${size}px ${BOOK}`
      const y = h * (one ? 0.53 : k ? 0.7 : 0.4)
      // The lit edge of a cut letter, under the dark of it
      if (mark.kind === 'brass') { pen.fillStyle = 'rgba(214,190,122,0.5)'; pen.fillText(line, w / 2 + 1, y + 2, w - pad * 9); pen.fillStyle = ink }
      pen.fillText(line, w / 2, y, w - pad * (plate ? 9 : 4))
    })
    pen.globalCompositeOperation = 'source-atop'; runs(pen, 0, 0, w, h, i * 5 + 2, mark.kind === 'brass' ? 10 : 22, mark.kind === 'brass' ? '58,74,52' : '88,48,22'); if (mark.kind !== 'chalk') stains(pen, w, h, i * 13 + 5, 10, ['40,32,22', '96,60,30', '190,190,176'], 0.28)
    pen.globalCompositeOperation = 'destination-out'; if (mark.kind !== 'brass') flakes(pen, 0, 0, w, h, i * 17 + 9, Math.round(w * h / 1300 * mark.worn), '#000', 0.9); if (mark.kind === 'paint' || mark.kind === 'chalk') { scratches(pen, w, h, i * 3 + 1, Math.round(w / 12 * mark.worn), 'rgba(0,0,0,0.7)'); for (let n = 0; n < w * h / 200 * mark.worn; n++) { pen.fillStyle = `rgba(0,0,0,${0.3 + random() * 0.5})`; pen.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3) } }
    pen.globalCompositeOperation = 'source-over'; pen.restore()
  })
}, false, true)
export const markAt = (id: string): [number, number, number, number] => { const [x, y, w, h] = MARKS[id].box; return [x / 16, (x + w) / 16, 1 - (y + h) / 16, 1 - y / 16] }

/** Flat against a wall, looking `deg`; or bent round the outside of her, so many metres along from the point of the stern */
export type Placed = { id: string; y: number; wide: number; tall: number; tilt?: number } & ({ x: number; z: number; deg: number } | { along: number; side: 1 | -1 })
const { d: D, c: C, a: A, boat: B } = DECK, IN = 0.03
const flat = (id: string, x: number, y: number, z: number, deg: number, wide: number, tall = wide / 6, tilt = 0): Placed => ({ id, x, y, z, deg, wide, tall, tilt })
const cabins = HOLES.filter(h => h.kind === 'door' && h.from.startsWith('way') && h.to.startsWith('cabin')).map((h, i): Placed => { const port = h.from === 'way-port', out = h.to.includes('mid') ? (port ? -3.4 : 3.4) : port ? -5 : 5, deg = out === (port ? -5 : 3.4) ? 90 : -90; return flat(`B${i % 14 + 1}`, out + (deg > 0 ? IN : -IN), C + 1.72, h.z + (h.half + 0.32) * (i % 2 ? 1 : -1), deg, 0.34, 0.17, i % 5 === 3 ? 0.4 : 0) })
export const PLACED: readonly Placed[] = [
  ...([1, -1] as const).flatMap((side): Placed[] => [{ id: 'name', along: 119, side, y: 15.95, wide: 6.6, tall: 1.1 }, { id: 'numbers', along: 126.5, side, y: 12.6, wide: 1.1, tall: 0.27 }]),
  { id: 'name', along: 0, side: 1, y: 16.1, wide: 5.4, tall: 0.9 }, { id: 'port', along: 0, side: 1, y: 15.35, wide: 1.9, tall: 0.48 },
  flat('dining', 0, C + 3.42, -8 + IN, 0, 2.2, 0.37), flat('lounge', 0, A + 3.4, 11 - IN, 180, 1.6, 0.4, 0.05), flat('bath', -3.6, D + 2.85, -8 + IN, 0, 1.9, 0.32), flat('crew', 1.75, D + 2.5, 11 - IN, 180, 0.95, 0.38), ...[-3.6, 3.6].map(x => flat('cabins', x, C + 2.95, 11 - IN, 180, 1.6, 0.32, x > 0 ? -0.18 : 0)),
  flat('smoking', 4.6, A + 2.95, 30 - IN, 180, 1.8, 0.3), flat('smoking', -3, A + 2.95, 30 - IN, 180, 1.8, 0.3, 0.09), flat('lounge', 4.6, A + 2.95, 30.5 + IN, 0, 1.4, 0.35), flat('purser', 2.6 - IN, A + 2.75, -30.25, -90, 1.1, 0.22),
  flat('boiler', -5.2, 9.4, 13.9 + IN, 0, 4.6, 1.53), flat('shut', 1.9, D + 1.6, 13.9 + IN, 0, 0.9, 0.36), flat('steam', -9.4 + IN, 4.6, 25.2, 90, 2.2, 0.88), flat('steam', 9.4 - IN, 4.4, 33, -90, 2.2, 0.88),
  flat('first', 3.4, A + 1.9, HOUSE.fore - 0.4, 180, 1.5, 0.5), flat('boats', -4.2, A + 1.9, HOUSE.aft + 0.4, 0, 1.2, 0.48), flat('boats', -8.1 - IN, A + 2, -24.3, -90, 1.2, 0.48), flat('boats', 8.1 + IN, A + 2, 22.7, 90, 1.2, 0.48),
  flat('back', -8.1 - IN, A + 1.5, 10, -90, 2.2, 0.55, 0.05), flat('count', 9.6 - IN, C + 1.7, 32.6, -90, 1.5, 0.38), flat('back', -4.79, B + 1.3, -43 + IN, 0, 1.1, 0.27, -0.08), ...cabins,
]
/** The outline of the hull, a point for every few centimetres, starting at the middle of the stern */
const EDGE = (() => { const out: [s: number, x: number, z: number][] = [[0, 0, LINER.stern]]; let s = 0, x = 0; for (let z = LINER.stern - 0.0005; z > LINER.bow + 0.05; z -= z > 57 ? 0.004 : 0.05) { const nx = wide(z), [, , pz] = out[out.length - 1]; s += Math.hypot(nx - x, z - pz); x = nx; out.push([s, x, z]) } return out })()
export const EDGE_LONG = EDGE[EDGE.length - 1][0]
/** Somewhere round it, and which way out is there */
export function edgeAt(along: number, side: number) { const s = Math.abs(along), i = Math.max(1, Math.min(EDGE.length - 1, EDGE.findIndex(e => e[0] >= s))), [s0, x0, z0] = EDGE[i - 1], [s1, x1, z1] = EDGE[i], t = Math.min(1, Math.max(0, (s - s0) / (s1 - s0 || 1))), way = along < 0 ? -side : side, dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1; return { x: (x0 + dx * t) * way, z: z0 + dz * t, nx: -dz / l * way, nz: dx / l } }
