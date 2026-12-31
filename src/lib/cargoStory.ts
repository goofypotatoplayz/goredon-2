import { area, areaAt, at, centreOf, LOCKER, LOCKERS, monsterNav, PROPS, SAFE_DOOR, WALLS, type Spot } from './cargoLayout'
import { dice } from './cargoTextures'

type Pen = CanvasRenderingContext2D
export interface Mark { /** Size on the wall in metres */ w: number; h: number; draw: (pen: Pen, w: number, h: number) => void }

const BONE = 'rgba(226,217,192,.86)', HAZARD = 'rgba(205,160,40,.9)', INK = 'rgba(20,20,17,.92)', BLUE = 'rgba(36,58,132,.88)', RED = 'rgba(166,52,34,.88)'
/** Someone's own writing. Lines wander and never sit quite level. */
const hand = (lines: string[], colour = BONE, seed = 3) => (pen: Pen, w: number, h: number) => {
  const random = dice(seed * 97 + 5), size = Math.min(h / lines.length * 0.98, w / Math.max(...lines.map(l => l.length)) * 2.55)
  pen.font = `${size}px Marker, cursive`; pen.textAlign = 'left'; pen.textBaseline = 'middle'; pen.fillStyle = colour
  lines.forEach((line, i) => { pen.save(); pen.translate(w * 0.04 + random() * w * 0.05, h * (i + 0.5) / lines.length); pen.rotate((random() - 0.55) * 0.07); pen.fillText(line, 0, 0, w * 0.9); pen.restore() })
}
/** Sprayed through a cut-out, with the paint that got under the edges and what has flaked off since */
const stencil = (lines: string[], colour = BONE, seed = 7, box = false) => (pen: Pen, w: number, h: number) => {
  const random = dice(seed * 131 + 11), inset = box ? 0.12 : 0.02
  if (box) { pen.strokeStyle = colour; pen.lineWidth = h * 0.045; pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9) }
  const size = Math.min(h * (1 - inset * 2) / lines.length * 0.94, w * (1 - inset * 2) / Math.max(...lines.map(l => l.length)) * 1.75)
  pen.font = `${size}px 'Saira Stencil', Impact, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = colour
  lines.forEach((line, i) => pen.fillText(line, w / 2, h * inset + h * (1 - inset * 2) * (i + 0.54) / lines.length, w * (1 - inset * 2)))
  pen.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 90; i++) { pen.fillStyle = `rgba(0,0,0,${0.3 + random() * 0.7})`; pen.beginPath(); pen.ellipse(random() * w, random() * h, 1 + random() ** 3 * w * 0.03, 1 + random() ** 3 * h * 0.05, random() * 3, 0, 7); pen.fill() }
  pen.globalCompositeOperation = 'source-over'
}
/** A sheet of paper with tape across its top corners */
const paper = (tint: string, seed: number, write: (pen: Pen, w: number, h: number) => void) => (pen: Pen, w: number, h: number) => {
  const random = dice(seed * 61 + 3)
  pen.fillStyle = tint; pen.beginPath(); pen.moveTo(w * 0.03, h * 0.03); pen.lineTo(w * 0.97, h * 0.02); pen.lineTo(w * 0.98, h * 0.86); pen.lineTo(w * 0.84, h * 0.98); pen.lineTo(w * 0.02, h * 0.97); pen.fill()
  for (let i = 0; i < 14; i++) { const x = random() * w, y = random() * h, r = w * (0.05 + random() * 0.2), g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(92,66,30,${0.08 + random() * 0.16})`); g.addColorStop(1, 'rgba(92,66,30,0)'); pen.globalCompositeOperation = 'source-atop'; pen.fillStyle = g; pen.fillRect(0, 0, w, h) }
  pen.globalCompositeOperation = 'source-over'
  write(pen, w, h)
  pen.fillStyle = 'rgba(196,176,116,.8)'; pen.fillRect(w * 0.08, 0, w * 0.2, h * 0.05); pen.fillRect(w * 0.72, 0, w * 0.2, h * 0.05)
}
/** Four fingers through painted steel */
const claws = (seed: number) => (pen: Pen, w: number, h: number) => {
  const random = dice(seed * 41 + 9)
  for (let i = 0; i < 4; i++) {
    const x = w * (0.16 + i * 0.2), lean = w * (0.1 + random() * 0.1), top = h * (0.04 + random() * 0.14), low = h * (0.72 + random() * 0.25), thick = w * (0.028 + random() * 0.03)
    for (const [push, colour, wide] of [[0, 'rgba(8,9,8,.95)', 1], [thick * 0.6, 'rgba(178,170,146,.75)', 0.35]] as const) {
      pen.fillStyle = colour; pen.beginPath(); pen.moveTo(x + push, top)
      pen.quadraticCurveTo(x + lean * 0.4 + thick * wide + push, h * 0.45, x + lean + push, low); pen.quadraticCurveTo(x + lean * 0.4 - thick * wide * 0.4 + push, h * 0.45, x + push, top); pen.fill()
    }
  }
}
/** A palm put down wet, then dragged */
const palm = (seed: number) => (pen: Pen, w: number, h: number) => {
  const random = dice(seed * 53 + 1), r = w * 0.16, x = w * 0.5, y = h * 0.3
  pen.fillStyle = 'rgba(30,48,112,.85)'
  pen.beginPath(); pen.ellipse(x, y, r * 1.15, r * 1.3, 0, 0, 7); pen.fill()
  // The crew only have two fingers and a thumb
  for (const [dx, long] of [[-0.55, 1], [0.55, 1.1]]) { pen.beginPath(); pen.ellipse(x + dx * r, y - r * 1.9, r * 0.34, r * 0.95 * long, dx * 0.2, 0, 7); pen.fill() }
  pen.beginPath(); pen.ellipse(x + r * 1.5, y - r * 0.1, r * 0.8, r * 0.32, -0.5, 0, 7); pen.fill()
  for (let i = 0; i < 9; i++) { const sx = x - r + random() * r * 2, long = h * (0.2 + random() * 0.42), run = pen.createLinearGradient(0, y, 0, y + long); run.addColorStop(0, 'rgba(30,48,112,.7)'); run.addColorStop(1, 'rgba(30,48,112,0)'); pen.fillStyle = run; pen.fillRect(sx, y, w * (0.01 + random() * 0.05), long) }
}
const arrow = (left: boolean) => (pen: Pen, w: number, h: number) => {
  pen.save(); if (left) { pen.translate(w, 0); pen.scale(-1, 1) }
  pen.fillStyle = HAZARD; pen.beginPath(); for (const [x, y] of [[0.03, 0.34], [0.36, 0.34], [0.36, 0.1], [0.56, 0.5], [0.36, 0.9], [0.36, 0.66], [0.03, 0.66]]) pen.lineTo(x * w, y * h); pen.fill(); pen.restore()
  pen.font = `${h * 0.62}px 'Saira Stencil', Impact, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('GATE', w * (left ? 0.23 : 0.78), h * 0.54, w * 0.4)
}
const boots = (pen: Pen, w: number, h: number) => {
  for (let i = 0; i < 5; i++) { const x = w * (i % 2 ? 0.7 : 0.3), y = h * (0.9 - i * 0.19), fade = 0.8 - i * 0.15; pen.fillStyle = `rgba(28,44,104,${fade})`; pen.beginPath(); pen.ellipse(x, y - h * 0.035, w * 0.13, h * 0.045, 0, 0, 7); pen.fill(); pen.beginPath(); pen.ellipse(x, y + h * 0.035, w * 0.1, h * 0.022, 0, 0, 7); pen.fill() }
}
const big = (n: number): Mark => ({ w: 0.95, h: 1.15, draw: stencil([String(n)], 'rgba(226,217,192,.42)', n) })
const ROTA = ['Aldous', 'Pim', 'Okonjo', 'Marta V.', 'Little Dee', 'Fenwick', 'Bosun Rey']

/** Everything drawn on the ship by its crew, or by what came for them */
export const MARKS = {
  steps: { w: 1.7, h: 1.05, draw: hand(["it doesn't knock", "it doesn't breathe", 'still ghosted me'], BONE, 2) },
  hide: { w: 1.5, h: 1.1, draw: hand(['they cannot open', 'LOCKERS', 'no thumbs lol'], RED, 5) },
  heard: { w: 1.7, h: 0.5, draw: hand(['it heard the gun. rude'], BONE, 8) },
  dry: { w: 1.9, h: 0.8, draw: hand(['both shuttles are dry', 'so is my mouth'], BONE, 4) },
  signed: { w: 1.9, h: 0.85, draw: hand(['3 crates', 'we only signed for 2'], BONE, 6) },
  owes: { w: 1.1, h: 0.5, draw: hand(['this thing owes', 'me 2 DNA + a leg'], HAZARD, 9) },
  slow: { w: 1.7, h: 0.85, draw: hand(['they climb now', 'who taught them that'], BONE, 12) },
  wet: { w: 1.5, h: 0.75, draw: hand(['if the floor is wet', 'it was like that. ok?'], BONE, 14) },
  follow: { w: 1.7, h: 0.8, draw: hand(['that was NOT Fenwick', 'do not follow him'], RED, 16) },
  days: { w: 1.6, h: 0.95, draw: (pen, w, h) => {
    pen.strokeStyle = BONE; pen.lineWidth = h * 0.022; pen.lineCap = 'round'
    for (let i = 0; i < 19; i++) { const group = Math.floor(i / 5), n = i % 5, x = w * (0.06 + group * 0.23) + n * w * 0.035, y = h * 0.1; pen.beginPath(); if (n === 4) { pen.moveTo(x - w * 0.16, y + h * 0.3); pen.lineTo(x - w * 0.005, y + h * 0.05) } else { pen.moveTo(x, y); pen.lineTo(x + w * 0.006, y + h * 0.34) } pen.stroke() }
    pen.save(); pen.translate(0, h * 0.5); hand(['day 19. still no tug', 'gym is quieter tho'], BONE, 3)(pen, w, h * 0.5); pen.restore()
  } },
  rota: { w: 0.8, h: 1.05, draw: paper('#cfc6ac', 4, (pen, w, h) => {
    pen.fillStyle = INK; pen.font = `${h * 0.075}px 'Saira Stencil', sans-serif`; pen.textBaseline = 'middle'; pen.fillText('NIGHT WATCH', w * 0.12, h * 0.12)
    ROTA.forEach((name, i) => { const y = h * (0.22 + i * 0.1); pen.fillStyle = INK; pen.font = `${h * 0.082}px Marker, cursive`; pen.fillText(name, w * 0.14, y); if (i < 6) { pen.strokeStyle = i % 2 ? RED : BLUE; pen.lineWidth = h * 0.011; pen.beginPath(); pen.moveTo(w * 0.1, y + (i % 3) * 3 - 2); pen.lineTo(w * (0.44 + name.length * 0.035), y - 3); pen.stroke() } })
    pen.fillStyle = RED; pen.font = `${h * 0.07}px Marker, cursive`; pen.fillText('just me then', w * 0.36, h * 0.91)
  }) },
  poster: { w: 0.85, h: 1.15, draw: paper('#a8552e', 9, (pen, w, h) => {
    pen.fillStyle = '#e2d9c0'; pen.font = `${h * 0.17}px 'Saira Stencil', sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; ['NO', 'SPOTTER', 'NO LIFT'].forEach((line, i) => pen.fillText(line, w / 2, h * (0.18 + i * 0.18), w * 0.84))
    pen.fillRect(w * 0.14, h * 0.7, w * 0.72, h * 0.022); for (const x of [0.2, 0.28, 0.68, 0.76]) pen.fillRect(w * x, h * 0.63, w * 0.045, h * 0.16)
    pen.textAlign = 'left'; pen.fillStyle = INK; pen.font = `${h * 0.09}px Marker, cursive`; pen.save(); pen.translate(w * 0.24, h * 0.9); pen.rotate(-0.07); pen.fillText('spotter ate him', 0, 0, w * 0.68); pen.restore()
  }) },
  plasma: { w: 1.5, h: 0.95, draw: stencil(['PLASMA', 'DO NOT LICK', '(AGAIN, FENWICK)'], HAZARD, 3, true) },
  ears: { w: 1.4, h: 0.7, draw: stencil(['EAR DEFENDERS', 'EARS NOT PROVIDED'], HAZARD, 5, true) },
  two: { w: 1.3, h: 0.55, draw: stencil(['LIFT WITH YOUR ARMS', 'YOU HAVE NO LEGS'], BONE, 8) },
  exhaust: { w: 1.6, h: 0.75, draw: stencil(['STAND CLEAR', 'OR STAND EVERYWHERE'], HAZARD, 13, true) },
  clawsA: { w: 0.9, h: 1.1, draw: claws(1) }, clawsB: { w: 1.2, h: 0.95, draw: claws(6) },
  palmA: { w: 0.42, h: 0.75, draw: palm(2) }, palmB: { w: 0.4, h: 0.9, draw: palm(7) },
  left: { w: 1.5, h: 0.42, draw: arrow(true) }, right: { w: 1.5, h: 0.42, draw: arrow(false) },
  boots: { w: 0.7, h: 2.1, draw: boots },
  deck1: big(1), deck2: big(2), deck3: big(3),
  deck4: big(4), deck5: big(5), deck6: big(6),
  deck7: big(7), deck8: big(8), deck9: big(9),
} satisfies Record<string, Mark>
export type MarkId = keyof typeof MARKS

/** Packs the marks onto one sheet, tallest first. Positions run from 0 to 1. */
const PER_METRE = 176, SHEET = 1400
export const ATLAS = (() => {
  const places = {} as Record<MarkId, { x: number; y: number; w: number; h: number }>
  let x = 0, y = 0, row = 0
  for (const id of (Object.keys(MARKS) as MarkId[]).sort((a, b) => MARKS[b].h - MARKS[a].h)) {
    const w = Math.ceil(MARKS[id].w * PER_METRE), h = Math.ceil(MARKS[id].h * PER_METRE)
    if (x + w + 4 > SHEET) { x = 0; y += row + 4; row = 0 }
    places[id] = { x, y, w, h }; x += w + 4; row = Math.max(row, h)
  }
  return { places, width: SHEET, height: y + row }
})()
export function drawStory(pen: Pen) {
  for (const id of Object.keys(MARKS) as MarkId[]) {
    const { x, y, w, h } = ATLAS.places[id]
    pen.save(); pen.beginPath(); pen.rect(x, y, w, h); pen.clip(); pen.translate(x, y); MARKS[id].draw(pen, w, h); pen.restore()
  }
}

export interface Placed { mark: MarkId; x: number; y: number; z: number; /** Out of the wall; both 0 on the deck */ nx: number; nz: number; /** Turned by this much: a tilt on walls, a heading on the deck */ turn: number }

/** Nothing stands in front of this stretch of wall */
function isClear(x: number, z: number, half: number, low: number, high: number, nx: number, nz: number) {
  const beside = (s: Spot) => Math.abs((s.x - x) * nz - (s.z - z) * nx), ahead = (s: Spot) => (s.x - x) * nx + (s.z - z) * nz
  if (LOCKERS.some(l => low < LOCKER.height && ahead(l) > -0.2 && ahead(l) < 1 && beside(l) < half + LOCKER.width / 2)) return false
  return !PROPS.some(p => { const reach = Math.max(p.w, p.d) / 2; return low < (p.bottom ?? 0) + p.h - 0.15 && high > (p.bottom ?? 0) && ahead(p) > -0.2 && ahead(p) < reach + 0.55 && beside(p) < half + reach })
}
/** Finds the nearest bare wall to a spot on the deck plan, so nothing is ever drawn behind a locker or across a doorway */
function onWall(mark: MarkId, id: string, spot: Spot, y: number, turn = 0): Placed | null {
  const { w, h } = MARKS[mark], half = w / 2
  let best: Placed | null = null, near = 9
  for (const wall of WALLS) {
    if (wall.area !== id || wall.glass || wall.bottom > 0 || wall.length < w + 0.3) continue
    for (let along = half + 0.15; along <= wall.length - half - 0.15 + 1e-6; along += 0.15) {
      const x = wall.a.x + (wall.b.x - wall.a.x) * along / wall.length, z = wall.a.z + (wall.b.z - wall.a.z) * along / wall.length, far = Math.hypot(x - spot.x, z - spot.z)
      if (far < near && isClear(x, z, half, y - h / 2, y + h / 2, wall.nx, wall.nz)) { near = far; best = { mark, x, y, z, nx: wall.nx, nz: wall.nz, turn } }
    }
  }
  return best
}

const here = (id: string, dx = 0, dz = 0): Spot => { const c = centreOf(area(id)); return { x: c.x + dx, z: c.z + dz } }
/** Placed by hand, in roughly the order a new player walks past them */
export const SCRIPT: [MarkId, string, Spot, number, number?][] = [
  ['hide', 'hall-spawn', { x: SAFE_DOOR.x + 1, z: SAFE_DOOR.z - 4.5 }, 1.75, -0.04],
  ['signed', 'dock', at(541, 1625), 1.8, 0.03], ['dry', 'dock', at(470, 1716), 1.8, -0.03], ['two', 'dock', at(520, 1395), 1.9], ['clawsB', 'dock', at(541, 1700), 1.6, 0.2],
  ['ears', 'engine', at(700, 1210), 1.9], ['clawsA', 'engine', at(815, 1340), 1.5, -0.1], ['palmA', 'engine', at(740, 1445), 1.3],
  ['owes', 'lobby', at(1040, 1238), 1.75, -0.06], ['rota', 'lobby', at(948, 1238), 1.7, 0.025], ['wet', 'lobby', at(852, 1100), 1.7, 0.03], ['palmB', 'lobby', at(930, 985), 1.25, 0.1],
  ['heard', 'gun', at(368, 860), 1.8, -0.05], ['clawsB', 'gun', at(368, 1010), 1.6, -0.1],
  ['days', 'captain', at(322, 480), 1.75, 0.02], ['palmA', 'captain', at(240, 578), 1.2, -0.15],
  ['steps', 'hall-west', here('hall-west', 0, 3), 1.75, -0.03], ['clawsA', 'hall-west', here('hall-west', 0, -7), 1.4],
  ['poster', 'gym', at(1078, 700), 1.7, -0.03], ['clawsB', 'gym', at(1150, 898), 1.6], ['palmB', 'gym', at(1078, 620), 1.2],
  ['plasma', 'hall-centre', here('hall-centre', 0, -8), 1.9], ['palmA', 'hall-centre', here('hall-centre', 1, 5), 1.25, 0.2], ['clawsA', 'hall-lobby-north', here('hall-lobby-north'), 1.4, 0.15],
  ['slow', 'thruster', at(885, 1660), 1.8, 0.03], ['exhaust', 'thruster-bay', at(1050, 1450), 1.9], ['palmB', 'thruster-bay', at(1050, 1340), 1.2],
  ['steps', 'hall-gym-lobby', here('hall-gym-lobby'), 1.7, 0.03], ['clawsB', 'hall-server', here('hall-server'), 1.5, -0.1], ['palmA', 'server', at(860, 240), 1.3],
  // Every room has its own number, painted big, so you can say where you are
  ['deck1', 'server', at(880, 120), 2.2], ['deck2', 'captain', at(322, 520), 2.25], ['deck3', 'gun', at(300, 780), 2.2], ['deck4', 'gym', at(1200, 505), 2.2], ['deck5', 'lobby', at(1060, 1110), 2.2],
  ['follow', 'hall-centre', at(728, 800), 1.7, 0.04],
  ['deck6', 'dock', at(440, 1280), 3.6], ['deck7', 'engine', at(818, 1300), 2.2], ['deck8', 'thruster-bay', at(1110, 1275), 3.8], ['deck9', 'thruster', at(1000, 1640), 2.2],
]

/** Follows the way home to decide which way an arrow on this wall should point */
function toGate(spot: Placed): 'left' | 'right' {
  const nav = monsterNav(), start = { x: spot.x + spot.nx, z: spot.z + spot.nz }, path = nav.path(nav.snap(start), nav.snap({ x: SAFE_DOOR.x, z: SAFE_DOOR.z - 1.6 })), next = path.find(p => Math.hypot(p.x - start.x, p.z - start.z) > 2.5) ?? path[path.length - 1] ?? start
  // To someone facing the wall, right is (nz, -nx)
  return (next.x - start.x) * spot.nz - (next.z - start.z) * spot.nx > 0 ? 'right' : 'left'
}

export const STORY: Placed[] = [
  ...SCRIPT.flatMap(([mark, id, spot, y, turn]) => onWall(mark, id, spot, y, turn) ?? []),
  // The way back is painted in every hallway
  ...['hall-server', 'hall-captain', 'hall-west', 'hall-gun', 'hall-centre', 'hall-gym-north', 'hall-gym-south', 'hall-lobby-north', 'hall-east', 'hall-gym-lobby'].flatMap(id => { const spot = onWall('right', id, here(id, 0.8, 2.2), 2.45); return spot ? [{ ...spot, mark: toGate(spot) as MarkId }] : [] }),
  // Wet boots, running for a locker. They stop at the door.
  ...['hall-centre', 'hall-west', 'lobby', 'hall-east', 'engine'].flatMap(id => { const l = LOCKERS.find(one => one.area === id); return l ? [{ mark: 'boots' as MarkId, x: l.x + Math.sin(l.yaw) * 1.6, y: 0.02, z: l.z + Math.cos(l.yaw) * 1.6, nx: 0, nz: 0, turn: l.yaw }] : [] }).filter(p => areaAt(p.x, p.z)),
]

/** Crew who did not make it to one. `sit` leans them on whatever is behind them. */
export interface Body extends Spot { yaw: number; sit: boolean; head: boolean; colour: string }
export const BODIES: Body[] = [
  { ...at(258, 470), yaw: Math.PI, sit: true, head: true, colour: '#b9b3a1' }, // Still in the captain's chair
  { ...at(300, 1040), yaw: 0.9, sit: false, head: false, colour: '#8f6d3a' }, // Never reached the second turret
  { ...at(1140, 740), yaw: -0.4, sit: false, head: true, colour: '#7d8a86' }, // Between the benches
  { ...at(448, 1500), yaw: 2.1, sit: false, head: false, colour: '#b9b3a1' }, // Signed for two
  { ...at(935, 1125), yaw: 2.6, sit: false, head: true, colour: '#9a4a35' }, // In the lobby, facing the doors
  { ...at(960, 1790), yaw: 1.2, sit: false, head: false, colour: '#a59d86' },
]
