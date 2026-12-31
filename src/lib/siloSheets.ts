import { dice, sheet } from './cargoTextures'
import { flakes, LABEL_FONT, runs, scratches, stains, STENCIL } from './mallSheets'
import { LEVEL, MISSILE, ROOMS, SILO } from './silo'

/** What was painted on the silo's walls, through a card with holes in it, by somebody who was paid by the hour */
export interface Mark { /** Its place on the sheet, in sixteenths across and down */ box: readonly [x: number, y: number, w: number, h: number]; ink: string; lines: readonly string[]; plate?: string; worn: number }
const WHITE = '#cfcab8', YELLOW = '#c0952e', RED = '#93301f', BLACK = '#1b1b18'
const MARKS = {
  L1: { box: [0, 0, 2, 2], ink: WHITE, lines: ['1'], worn: 1 }, L2: { box: [2, 0, 2, 2], ink: WHITE, lines: ['2'], worn: 1.6 }, L3: { box: [4, 0, 2, 2], ink: WHITE, lines: ['3'], worn: 1.1 }, L4: { box: [6, 0, 2, 2], ink: WHITE, lines: ['4'], worn: 2 }, L5: { box: [8, 0, 2, 2], ink: WHITE, lines: ['5'], worn: 1 }, L6: { box: [10, 0, 2, 2], ink: WHITE, lines: ['6'], worn: 1.4 },
  arrow: { box: [12, 0, 4, 2], ink: YELLOW, lines: ['>'], worn: 1.2 },
  control: { box: [0, 2, 8, 2], ink: WHITE, lines: ['LAUNCH CONTROL'], worn: 1 }, crew: { box: [8, 2, 8, 2], ink: WHITE, lines: ['CREW QUARTERS'], worn: 1.4 },
  armory: { box: [0, 4, 5, 2], ink: WHITE, lines: ['ARMORY'], worn: 1.2 }, generators: { box: [5, 4, 6, 2], ink: WHITE, lines: ['GENERATORS'], worn: 1 }, pumps: { box: [11, 4, 5, 2], ink: WHITE, lines: ['PUMPS'], worn: 1.8 },
  zone: { box: [0, 6, 8, 3], ink: RED, lines: ['NO LONE ZONE', 'TWO PEOPLE AT ALL TIMES'], worn: 1.1 }, oxidiser: { box: [8, 6, 8, 3], ink: YELLOW, lines: ['DANGER', 'OXIDISER VENT ABOVE'], worn: 1.5 },
  exhaust: { box: [0, 9, 8, 3], ink: YELLOW, lines: ['EXHAUST DUCT', 'NOT A WAY OUT'], worn: 1.6 }, doors: { box: [8, 9, 8, 3], ink: BLACK, lines: ['BLAST DOOR', 'KEEP SHUT. KEEP IT SHUT.'], plate: '#b28a30', worn: 1.2 },
  hull: { box: [0, 12, 5, 4], ink: BLACK, lines: ['T-114', 'LIFT HERE', 'NOT HERE'], worn: 1 }, name: { box: [5, 12, 7, 2], ink: RED, lines: ['DORIS'], worn: 1.3 }, count: { box: [12, 12, 4, 2], ink: BLACK, lines: ['|||| |||| ||'], worn: 0.5 }, head: { box: [5, 14, 11, 2], ink: YELLOW, lines: ['MIND YOUR HEAD'], worn: 1.3 },
} as const satisfies Record<string, Mark>
export type MarkId = keyof typeof MARKS
const SIDE = 2048, CELL = SIDE / 16
/** Bare wall shows through all of them: this is only the paint */
export const markSheet = () => paintMarks(MARKS)
export const paintMarks = (marks: Record<string, Mark>) => sheet(SIDE, SIDE, pen => {
  pen.clearRect(0, 0, SIDE, SIDE)
  Object.values(marks).forEach((mark, i) => {
    const [bx, by, bw, bh] = mark.box, w = bw * CELL, h = bh * CELL, pad = 14
    pen.save(); pen.beginPath(); pen.rect(bx * CELL, by * CELL, w, h); pen.clip(); pen.translate(bx * CELL, by * CELL)
    if (mark.plate) { pen.fillStyle = mark.plate; pen.fillRect(pad, pad, w - pad * 2, h - pad * 2); stains(pen, w, h, i * 7 + 3, 14, ['44,32,18', '70,52,26'], 0.4); pen.strokeStyle = BLACK; pen.lineWidth = 9; pen.strokeRect(pad + 12, pad + 12, w - pad * 2 - 24, h - pad * 2 - 24) }
    pen.fillStyle = mark.ink; pen.textAlign = 'center'; pen.textBaseline = 'middle'
    if (mark.lines[0] === '>') { pen.beginPath(); for (const [x, y] of [[0.08, 0.36], [0.62, 0.36], [0.62, 0.12], [0.94, 0.5], [0.62, 0.88], [0.62, 0.64], [0.08, 0.64]]) pen.lineTo(x * w, y * h); pen.closePath(); pen.fill() } else {
      const big = mark.lines.length === 1 ? h * 0.8 : h * 0.44, small = h * (mark.lines.length > 2 ? 0.2 : 0.21), top = mark.lines.length === 1 ? h * 0.54 : h * 0.34
      mark.lines.forEach((line, k) => { pen.font = k ? `600 ${small}px ${LABEL_FONT}` : `${big}px ${STENCIL}`; pen.fillText(line, w / 2, k ? h * (mark.lines.length > 2 ? 0.5 + k * 0.2 : 0.74) : top, w - pad * 4) })
    }
    // Overspray round the edges of the card, and then forty years of it letting go
    pen.globalCompositeOperation = 'source-atop'; stains(pen, w, h, i * 13 + 5, 16, ['40,32,22', '96,60,30', '20,20,18'], 0.3); runs(pen, 0, 0, w, h, i * 5 + 2, 26, '74,42,20')
    pen.globalCompositeOperation = 'destination-out'; flakes(pen, 0, 0, w, h, i * 17 + 9, Math.round(w * h / 1100 * mark.worn), '#000', 0.9); scratches(pen, w, h, i * 3 + 1, Math.round(w / 9 * mark.worn), 'rgba(0,0,0,0.75)')
    const random = dice(i * 29 + 7); for (let n = 0; n < w * h / 240 * mark.worn; n++) { pen.fillStyle = `rgba(0,0,0,${0.3 + random() * 0.5})`; pen.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 3) }
    pen.globalCompositeOperation = 'source-over'; pen.restore()
  })
}, false, true)
/** Where on the sheet a mark is: left, right, bottom, top */
export const markPlace = (id: MarkId) => placeOf(MARKS[id])
export const placeOf = ({ box: [x, y, w, h] }: Mark): [number, number, number, number] => { return [x / 16, (x + w) / 16, 1 - (y + h) / 16, 1 - y / 16] }

/** Round a wall or round the missile: how far round its middle is, how high, and how wide and tall. Or flat, facing `deg`. */
export type Placed = { id: MarkId; y: number; wide: number; tall: number; deg: number; mirror?: boolean } & ({ r: number } | { x: number; z: number })
const E = LEVEL.e, WALL = SILO.r - 0.012, HULL = -(MISSILE.r + 0.012)
const room = (id: string) => ROOMS.find(r => r.id === id)!
export const PLACED: readonly Placed[] = [
  ...([['L1', LEVEL.a, 118], ['L2', LEVEL.b, 50], ['L3', LEVEL.c, 142], ['L4', LEVEL.d, 74], ['L5', LEVEL.e, 128], ['L6', LEVEL.f, 60]] as const).map(([id, y, deg]): Placed => ({ id, y: y + 2, r: WALL, deg, wide: 1.5, tall: 1.5 })), { id: 'L5', y: E + 2, r: WALL, deg: 288, wide: 1.5, tall: 1.5 }, { id: 'L2', y: LEVEL.b + 2, r: WALL, deg: -44, wide: 1.5, tall: 1.5 }, { id: 'L3', y: LEVEL.c + 2, r: WALL, deg: 24, wide: 1.5, tall: 1.5 }, { id: 'L1', y: LEVEL.a + 2, r: WALL, deg: 232, wide: 1.5, tall: 1.5 },
  { id: 'control', y: E + 2.72, r: WALL, deg: 27, wide: 2.6, tall: 0.5 }, { id: 'crew', y: E + 2.72, r: WALL, deg: 90, wide: 2.4, tall: 0.46 }, { id: 'armory', y: E + 2.72, r: WALL, deg: 270, wide: 1.6, tall: 0.5 }, { id: 'generators', y: LEVEL.c + 2.72, r: WALL, deg: 180, wide: 2, tall: 0.5 }, { id: 'pumps', y: LEVEL.a + 2.72, r: WALL, deg: 270, wide: 1.6, tall: 0.5 },
  { id: 'zone', y: E + 1.7, r: WALL, deg: 66, wide: 2.2, tall: 0.82 }, { id: 'oxidiser', y: LEVEL.d + 1.7, r: WALL, deg: 176, wide: 2.4, tall: 0.9 }, { id: 'exhaust', y: 4.1, r: WALL, deg: 90, wide: 2.4, tall: 0.8 }, { id: 'exhaust', y: 4.1, r: WALL, deg: 270, wide: 2.4, tall: 0.8 }, { id: 'zone', y: LEVEL.a + 1.7, r: WALL, deg: 154, wide: 2.2, tall: 0.82 },
  { id: 'arrow', y: LEVEL.b + 1.2, r: WALL, deg: 58, wide: 1, tall: 0.5, mirror: true }, { id: 'arrow', y: LEVEL.d + 1.3, r: WALL, deg: 96, wide: 1, tall: 0.5, mirror: true }, { id: 'arrow', y: E + 1.9, r: WALL, deg: 43, wide: 1, tall: 0.5 },
  { id: 'hull', y: 13, r: HULL, deg: 84, wide: 1.1, tall: 0.88 }, { id: 'name', y: 22.9, r: HULL, deg: 62, wide: 1.9, tall: 0.55 }, { id: 'count', y: 22.35, r: HULL, deg: 62, wide: 0.9, tall: 0.44 }, { id: 'hull', y: 8, r: HULL, deg: 250, wide: 1.1, tall: 0.88 }, { id: 'name', y: 14.9, r: HULL, deg: 244, wide: 1.9, tall: 0.55 }, { id: 'hull', y: 25.8, r: HULL, deg: 190, wide: 1.1, tall: 0.88 },
  { id: 'doors', y: LEVEL.c + 2.8, x: 0, z: room('generator').z1 - 0.012, deg: 180, wide: 1.9, tall: 0.62 }, { id: 'zone', y: E + 1.9, x: 2.6, z: room('control').z1 - 0.012, deg: 180, wide: 1.9, tall: 0.7 }, { id: 'control', y: E + 2.6, x: 18.612, z: 15, deg: 90, wide: 1.8, tall: 0.36 }, { id: 'crew', y: E + 2.6, x: 20.2, z: room('corner-south').z0 + 0.012, deg: 0, wide: 1.8, tall: 0.36 }, { id: 'crew', y: E + 2.6, x: 20.2, z: room('corner-north').z1 - 0.012, deg: 180, wide: 1.8, tall: 0.36 }, { id: 'head', y: E + 1.72, x: -5.488, z: 15, deg: 90, wide: 1.7, tall: 0.31 }, { id: 'head', y: E + 1.72, x: -19.05, z: room('armory').z1 - 0.012, deg: 180, wide: 1.7, tall: 0.31 },
  { id: 'armory', y: E + 2.5, x: room('armory').x0 + 0.012, z: 0, deg: 90, wide: 2.4, tall: 0.75 }, { id: 'doors', y: E + 1.75, x: 27.988, z: 0.3, deg: 270, wide: 2.1, tall: 0.7 }, { id: 'oxidiser', y: LEVEL.a + 2, x: -23.788, z: 0.2, deg: 90, wide: 2.1, tall: 0.8 }, { id: 'pumps', y: 1.9, x: -34.988, z: 4.3, deg: 90, wide: 1.5, tall: 0.46 }, { id: 'arrow', y: 1.4, x: -34.988, z: 4.3, deg: 90, wide: 0.8, tall: 0.4 }, { id: 'generators', y: LEVEL.a + 2.1, x: 3, z: room('gallery').z0 + 0.012, deg: 0, wide: 2.2, tall: 0.55 },
]
