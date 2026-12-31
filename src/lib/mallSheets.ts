import { TRENCH } from './warzone'
import { BLAST_DOORS, LAB, LAB_ROOMS, TANKS } from './laboratory'
import { BRAZIERS, CASES, GATES, HIDDEN, MANOR_ROOMS, TOWER } from './manor'
import { FORTS, PLOTS, TRAIN } from './westPlan'
import { RIM } from './westCanyon'
import { CARS as STREET_CARS, SHOPS as STREET_SHOPS } from './stripmall'
import { CABINETS, PANELS, PIT, ROOMS } from './arcade'
import { dice, sheet } from './cargoTextures'
import { SHOPS, type Venue } from './mall'
import { BANKS, BASINS, HALL as PARK_HALL, POOL, SLIDES } from './park'

/** Everything in BTM with writing on it, drawn and then left out in the weather for a decade */
type Pen = CanvasRenderingContext2D
export function stains(pen: Pen, wide: number, tall: number, seed: number, count: number, colours: readonly string[], big = 0.16) {
  const random = dice(seed), size = Math.min(wide, tall)
  for (let i = 0; i < count; i++) {
    const x = random() * wide, y = random() * tall, r = size * (0.04 + random() * big), colour = colours[Math.floor(random() * colours.length)], level = 0.1 + random() * 0.28
    const spot = pen.createRadialGradient(x, y, 0, x, y, r)
    spot.addColorStop(0, `rgba(${colour},${level})`); spot.addColorStop(0.7, `rgba(${colour},${level * 0.6})`); spot.addColorStop(0.78, `rgba(${colour},${level * 1.3})`); spot.addColorStop(1, `rgba(${colour},0)`)
    pen.fillStyle = spot; pen.save(); pen.translate(x, y); pen.scale(1, 0.6 + random() * 0.8); pen.translate(-x, -y); pen.fillRect(x - r, y - r, r * 2, r * 2); pen.restore()
  }
}
/** Rain that has run down over it and taken some of it along */
export function runs(pen: Pen, x0: number, y0: number, wide: number, tall: number, seed: number, count: number, colour: string) {
  const random = dice(seed)
  for (let i = 0; i < count; i++) { const x = x0 + random() * wide, y = y0 + random() * tall * 0.5, long = tall * (0.2 + random() * 0.7), run = pen.createLinearGradient(0, y, 0, y + long); run.addColorStop(0, `rgba(${colour},${0.1 + random() * 0.26})`); run.addColorStop(1, `rgba(${colour},0)`); pen.fillStyle = run; pen.fillRect(x, y, 1 + random() * 5, long) }
}
/** Paint letting go, in flakes. `under` is what was there before it. */
export function flakes(pen: Pen, x0: number, y0: number, wide: number, tall: number, seed: number, count: number, under: string, size = 1) {
  const random = dice(seed)
  pen.fillStyle = under
  for (let i = 0; i < count; i++) {
    const x = x0 + random() * wide, y = y0 + random() * tall, r = size * (0.6 + random() ** 4 * 13)
    pen.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, d = r * (0.5 + random() * 0.7); pen.lineTo(x + Math.cos(a) * d * 1.4, y + Math.sin(a) * d) } pen.closePath(); pen.fill()
  }
}
export function scratches(pen: Pen, wide: number, tall: number, seed: number, count: number, ink: string) {
  const random = dice(seed)
  pen.strokeStyle = ink
  for (let i = 0; i < count; i++) { const x = random() * wide, y = random() * tall, a = random() * 7, l = 6 + random() * tall * 0.25; pen.lineWidth = 0.4 + random() * 1.1; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + random() * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); pen.stroke() }
}
export const STENCIL = '"Saira Stencil", "Arial Narrow", Arial, sans-serif', LABEL_FONT = '"Saira Condensed", "Arial Narrow", Arial, sans-serif', MARKER = 'Marker, "Comic Sans MS", cursive'

// ---- Shop signs --------------------------------------------------------------------------------
export const SIGNS = { across: 4, down: Math.ceil(SHOPS.length / 4), w: 512, h: 128 }
/** Board, letters, and what is under the paint */
const PAINTS = [['#d8cba8', '#7a2a20', '#8a7f6a'], ['#35504a', '#d9cfae', '#8b9088'], ['#6f2f28', '#e0cf9e', '#9a8674'], ['#c79b3c', '#2c2418', '#8d8168'], ['#e0dac8', '#2f4660', '#9b9484'], ['#4a3a2c', '#d3b26a', '#86766a'], ['#8d9a86', '#3a2a22', '#a59c88']] as const
export const signSheet = () => sheet(SIGNS.across * SIGNS.w, SIGNS.down * SIGNS.h, pen => SHOPS.forEach(({ name, lit }, i) => {
  const x = i % SIGNS.across * SIGNS.w, y = Math.floor(i / SIGNS.across) * SIGNS.h, random = dice(i * 31 + 5), { w, h } = SIGNS, plastic = lit > 0, [board, ink, under] = PAINTS[(i * 3 + (i >> 2)) % PAINTS.length]
  pen.save(); pen.beginPath(); pen.rect(x, y, w, h); pen.clip(); pen.translate(x, y)
  pen.fillStyle = name ? plastic ? '#e6d8ac' : board : '#8f8878'; pen.fillRect(0, 0, w, h)
  if (plastic) { const age = pen.createLinearGradient(0, 0, 0, h); age.addColorStop(0, 'rgba(150,98,34,0.45)'); age.addColorStop(0.4, 'rgba(180,140,70,0)'); age.addColorStop(1, 'rgba(110,70,24,0.55)'); pen.fillStyle = age; pen.fillRect(0, 0, w, h); pen.fillStyle = 'rgba(60,44,24,0.55)'; for (const at of [w / 3, w * 2 / 3]) pen.fillRect(at, 0, 2, h) }
  const words = name || SHOPS[(i * 7 + 3) % SHOPS.length].name || 'CLOSED', marker = i % 5 === 1 && !!name
  pen.font = marker ? `68px ${MARKER}` : i % 3 === 0 ? `66px ${STENCIL}` : `600 72px ${LABEL_FONT}`; pen.textBaseline = 'middle'
  // Letter by letter, since they do not all hang straight any more
  const gap = marker ? 0 : 3, widths = [...words].map(c => pen.measureText(c).width + gap), full = widths.reduce((a, b) => a + b, 0), fit = Math.min(1, (w - 56) / full)
  let at = (w - full * fit) / 2
  ;[...words].forEach((c, k) => {
    const slipped = random() < 0.09, lost = name !== '' && random() < 0.05
    pen.save(); pen.translate(at + widths[k] * fit / 2, h / 2 + 3 + (slipped ? 9 : (random() - 0.5) * 2)); pen.rotate(slipped ? (random() - 0.5) * 0.7 : (random() - 0.5) * 0.02); pen.scale(fit, 1); pen.textAlign = 'center'
    // A letter that has gone leaves the wall cleaner than it found it
    if (!name || lost) { pen.fillStyle = 'rgba(214,206,186,0.5)'; pen.fillText(c, 0, 0); pen.fillStyle = 'rgba(30,24,16,0.8)'; pen.beginPath(); pen.arc(-6, -12, 2.4, 0, 7); pen.arc(7, 13, 2.4, 0, 7); pen.fill() }
    else { if (!plastic) { pen.fillStyle = 'rgba(0,0,0,0.42)'; pen.fillText(c, 4, 5) } pen.fillStyle = plastic ? ['#5e1d15', '#22333f', '#2c3b22', '#3a2418'][i % 4] : ink; pen.fillText(c, 0, 0); if (!plastic) { pen.globalAlpha = 0.25; pen.fillStyle = '#fff'; pen.fillText(c, -1, -1.5); pen.globalAlpha = 0.85; pen.fillStyle = ink; pen.fillText(c, 0, 0) } }
    pen.restore(); at += widths[k] * fit
  })
  if (!plastic) flakes(pen, 0, 0, w, h, i * 7 + 11, 70 + Math.floor(random() * 120), under)
  stains(pen, w, h, i * 13 + 3, 12, ['44,32,18', '70,52,26', '26,30,24'], 0.5); runs(pen, 0, 0, w, h, i * 17 + 1, 22, '38,26,14'); scratches(pen, w, h, i + 77, 12, 'rgba(230,220,196,0.22)')
  pen.strokeStyle = 'rgba(24,18,12,0.75)'; pen.lineWidth = 7; pen.strokeRect(0, 0, w, h); pen.restore()
}), false, true)
/** How well a dying tube is doing, 0 to 1. `flicker` is how far gone it is. */
export function lampLevel(flicker: number, seed: number, t: number): number {
  const mood = Math.sin(t * (0.7 + seed % 7 * 0.11) + seed * 2.3) + Math.sin(t * (1.9 + seed % 5 * 0.17) + seed)
  if (mood < 1.5 - flicker * 2.1) return 0.93 + Math.sin(t * 90 + seed) * 0.05
  // Catching, missing, catching again
  const spit = Math.sin(t * 31 + seed * 5) * Math.sin(t * 12.7 + seed * 3) + Math.sin(t * 53 + seed)
  return spit > 0.5 ? 0.85 : spit > -0.2 ? 0.2 : 0.04
}
export const exitSheet = () => sheet(256, 112, pen => { pen.fillStyle = '#7c2418'; pen.fillRect(0, 0, 256, 112); pen.fillStyle = '#f3dcb4'; pen.font = `600 92px ${LABEL_FONT}`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('EXIT', 128, 62); stains(pen, 256, 112, 8, 14, ['30,10,4', '60,30,10'], 0.6); runs(pen, 0, 0, 256, 112, 4, 12, '20,8,4') }, false, true)

// ---- Paper and boards --------------------------------------------------------------------------
export const RULES = [
  'Vote for a map. Ten seconds after the first vote, you all go.', 'One of you gets changed. Into what is under Wear, on your watch.', 'Three minutes. Live through it, or eat everybody.', 'Arms stretch, then they come off. No left arm, no going left.', 'He takes eyes as well. Each one is half of what you see.', 'Every 30 seconds everybody sees where everybody is.', 'There is no internet in there. We checked.', 'Winners get 100 DNA. Losers get to come back in here.',
] as const
function paper(pen: Pen, wide: number, tall: number, colour: string, seed: number) {
  pen.fillStyle = colour; pen.fillRect(0, 0, wide, tall)
  const random = dice(seed)
  for (let i = 0; i < wide * tall / 260; i++) { pen.fillStyle = random() < 0.5 ? 'rgba(80,60,30,0.05)' : 'rgba(255,250,230,0.08)'; pen.fillRect(random() * wide, random() * tall, 1 + random() * 6, 1) }
}
/** Folded in four at some point, and pinned up damp */
function age(pen: Pen, wide: number, tall: number, seed: number) {
  stains(pen, wide, tall, seed, 14, ['120,88,44', '92,66,34'], 0.24)
  for (const [x, y, w, h] of [[wide / 2, 0, 0, tall], [0, tall / 2, wide, 0]]) { pen.strokeStyle = 'rgba(70,52,28,0.3)'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + w, y + h); pen.stroke(); pen.strokeStyle = 'rgba(255,248,226,0.3)'; pen.beginPath(); pen.moveTo(x + (w ? 0 : 2), y + (h ? 0 : 2)); pen.lineTo(x + w + (w ? 0 : 2), y + h + (h ? 0 : 2)); pen.stroke() }
  scratches(pen, wide, tall, seed + 3, 16, 'rgba(70,50,26,0.16)')
}
export const rulesSheet = () => sheet(768, 1024, pen => {
  paper(pen, 768, 1024, '#ddcfa8', 13)
  pen.save(); pen.translate(384, 104); pen.rotate(-0.015); pen.fillStyle = '#8e2a1c'; pen.font = `92px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('HOUSE RULES', 0, 0, 660); pen.restore()
  flakes(pen, 80, 30, 610, 90, 21, 110, '#ddcfa8', 0.7); pen.fillStyle = '#8e2a1c'; pen.fillRect(60, 136, 648, 5)
  let y = 206
  RULES.forEach((rule, i) => {
    pen.fillStyle = '#8e2a1c'; pen.font = `50px ${MARKER}`; pen.fillText(`${i + 1}.`, 44, y + 8)
    pen.fillStyle = '#2a2318'; pen.font = `600 36px ${LABEL_FONT}`
    let line = ''
    for (const word of rule.split(' ')) { const longer = line ? `${line} ${word}` : word; if (line && pen.measureText(longer).width > 600) { pen.fillText(line, 108, y); y += 39; line = word } else line = longer }
    pen.fillText(line, 108, y); y += 60
  })
  pen.save(); pen.translate(490, 966); pen.rotate(-0.06); pen.fillStyle = '#26418f'; pen.font = `44px ${MARKER}`; pen.textAlign = 'center'; pen.fillText('no refunds. no limbs back', 0, 0, 480); pen.restore()
  age(pen, 768, 1024, 5)
}, false, true)
/** Cut down the middle and laid on its side: the shaft, what is stood in it, and the rooms where they really are */
function siloPlan(pen: Pen) {
  const k = 8.2, at = (across: number, y: number) => [92 + y * k, 186 + across * k * 0.62] as const, ink = '#2f3a42', line = (points: readonly (readonly [number, number])[], wide = 2.5) => { pen.lineWidth = wide; pen.beginPath(); points.forEach(([a, y]) => pen.lineTo(...at(a, y))); pen.stroke() }
  pen.save(); pen.lineJoin = 'round'; pen.lineCap = 'round'
  // Squared paper, printed a long time ago
  pen.strokeStyle = 'rgba(70,96,104,0.16)'; pen.lineWidth = 1; for (let x = 20; x < 640; x += 20) { pen.beginPath(); pen.moveTo(x, 14); pen.lineTo(x, 350); pen.stroke() } for (let y = 14; y < 352; y += 20) { pen.beginPath(); pen.moveTo(20, y); pen.lineTo(620, y); pen.stroke() }
  pen.fillStyle = 'rgba(70,84,84,0.16)'; for (const [a0, a1, y0, y1] of [[11, 26, 29, 32], [-26, -11, 29, 32], [-25, -11, 17, 21.4], [11, 24, 5, 8.2], [-33, -11, 0, 4], [11, 24, 0, 4], [-23, -12, 5, 8.2]]) { const [x, y] = at(a0, y0), [x2, y2] = at(a1, y1); pen.fillRect(x, y, x2 - x, y2 - y); pen.strokeStyle = ink; pen.lineWidth = 1.6; pen.strokeRect(x, y, x2 - x, y2 - y) }
  pen.strokeStyle = ink; line([[-11, 41], [-11, 0], [11, 0], [11, 41]], 4); line([[-11.6, 41.4], [-2.2, 41.4]], 7); line([[1.4, 41.4], [11.6, 41.4]], 7)
  // Catwalks, all of them drawn whole, which they were
  for (const y of [5, 11, 17, 23, 29, 35]) { line([[-11, y], [-8.4, y]], 2.4); line([[8.4, y], [11, y]], 2.4) } pen.setLineDash([5, 5]); pen.lineWidth = 1.4; for (const [a, b, c, d] of [[7, 5, -7, 11], [-7, 11, 7, 17], [7, 17, -7, 23], [-7, 23, 7, 29], [7, 29, -7, 35]]) { pen.beginPath(); pen.moveTo(...at(a, b)); pen.lineTo(...at(c, d)); pen.stroke() } pen.setLineDash([])
  // And him
  pen.fillStyle = 'rgba(142,42,28,0.2)'; pen.strokeStyle = '#8e2a1c'; pen.lineWidth = 2.6; pen.beginPath(); for (const [a, y] of [[-2.4, 5.6], [-2.4, 27], [-1.8, 28], [-1.7, 32], [0, 37], [1.7, 32], [1.8, 28], [2.4, 27], [2.4, 5.6]]) pen.lineTo(...at(a, y)); pen.closePath(); pen.fill(); pen.stroke()
  pen.fillStyle = '#8e2a1c'; pen.font = `32px ${MARKER}`; pen.fillText('still in there', 188, 78); pen.beginPath(); pen.moveTo(262, 90); pen.quadraticCurveTo(290, 128, 276, 166); pen.moveTo(267, 152); pen.lineTo(276, 168); pen.lineTo(290, 156); pen.lineWidth = 3; pen.stroke()
  pen.fillStyle = ink; pen.font = `600 19px ${LABEL_FONT}`; pen.fillText('PIT', 50, 192); pen.fillText('SKY', 446, 186); pen.save(); pen.translate(348, 330); pen.fillText('CONTROL', -14, 0); pen.restore(); pen.fillText('GENERATORS', 214, 52)
  pen.fillStyle = '#26418f'; pen.font = `27px ${MARKER}`; pen.save(); pen.translate(484, 288); pen.rotate(-0.09); pen.fillText('mind the', 0, 0); pen.fillText('drop', 14, 30); pen.restore()
  pen.fillStyle = '#23282a'; pen.font = `54px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('MISSILE SILO', 320, 414); pen.restore(); pen.textAlign = 'start'
}
/** The map on each stand. The mall gets a plan somebody drew from memory, the silo half of a drawing nobody was meant to take home, and the last is still in its wrapping. */
/** Torn out of a brochure. Somebody has corrected it. */
function linerPlan(pen: Pen) {
  pen.save(); pen.translate(320, 206); pen.rotate(0.075); pen.strokeStyle = '#2d3236'; pen.lineWidth = 3; pen.lineJoin = 'round'
  // Hull, with a sheer to it, then the decks over it
  pen.beginPath(); pen.moveTo(-276, 0); pen.quadraticCurveTo(-60, 22, 262, -6); pen.lineTo(238, 62); pen.lineTo(-236, 66); pen.quadraticCurveTo(-262, 40, -276, 0); pen.stroke(); pen.fillStyle = 'rgba(40,46,52,0.72)'; pen.fill(); pen.fillStyle = 'rgba(120,40,28,0.7)'; pen.fillRect(-237, 48, 477, 17)
  pen.lineWidth = 2; for (const [x, y, w, h] of [[-176, -14, 356, 22], [-160, -32, 318, 18], [-132, -48, 254, 16], [-150, -60, 44, 12]]) { pen.fillStyle = 'rgba(238,230,204,0.75)'; pen.fillRect(x, y, w, h); pen.strokeRect(x, y, w, h); pen.fillStyle = '#4a4438'; for (let i = x + 8; i < x + w - 6; i += 11) pen.fillRect(i, y + h * 0.35, 5, 5) }
  for (const x of [-206, -192, 206, 220]) { pen.beginPath(); pen.arc(x, 22, 3, 0, 7); pen.fillStyle = 'rgba(230,220,190,0.8)'; pen.fill() }
  ;[-96, -34, 28, 90].forEach((x, i) => { pen.save(); pen.translate(x, -48); pen.rotate(i === 3 ? 0.9 : -0.05); pen.fillStyle = '#a5763a'; pen.fillRect(-11, -58, 22, 58); pen.fillStyle = '#1e1b17'; pen.fillRect(-11, -58, 22, 15); pen.strokeRect(-11, -58, 22, 58); pen.restore() })
  pen.lineWidth = 2.5; for (const [x, t] of [[-216, -138], [196, -120]]) { pen.beginPath(); pen.moveTo(x, 2); pen.lineTo(x + 7, t); pen.stroke() } pen.lineWidth = 1; pen.beginPath(); pen.moveTo(-209, -138); pen.lineTo(203, -120); pen.moveTo(-209, -138); pen.lineTo(-276, 0); pen.moveTo(203, -120); pen.lineTo(262, -6); pen.stroke(); pen.restore()
  pen.strokeStyle = '#3e5660'; pen.lineWidth = 4; for (const y of [292, 310, 326]) { pen.beginPath(); for (let x = 30; x < 612; x += 6) pen.lineTo(x, y + Math.sin(x * 0.055 + y) * 5); pen.stroke() }
  pen.strokeStyle = '#a02a1c'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(486, 88); pen.quadraticCurveTo(452, 120, 432, 158); pen.moveTo(446, 152); pen.lineTo(431, 160); pen.lineTo(431, 142); pen.stroke()
  pen.fillStyle = '#a02a1c'; pen.font = `34px ${MARKER}`; pen.fillText('unsinkable', 432, 76); pen.fillRect(430, 64, 174, 4); pen.fillStyle = '#2a2318'; pen.font = `54px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('SUNKEN LINER', 320, 414)
}
/** How many want this one: numbered, and scored up in fives the way you would on a wall */
export const TALLY = { w: 512, h: 144 }
export function tallySheet(votes: number, mine: boolean, ahead: boolean) {
  return sheet(TALLY.w, TALLY.h, pen => {
    pen.fillStyle = '#2b2a27'; pen.fillRect(0, 0, TALLY.w, TALLY.h); stains(pen, TALLY.w, TALLY.h, 71, 12, ['120,118,108', '70,68,62', '16,15,14'], 0.5); scratches(pen, TALLY.w, TALLY.h, 9, 22, 'rgba(210,206,190,0.12)')
    const chalk = ahead ? '#f4e3a8' : '#dedacb', r = dice(votes * 7 + 3); pen.fillStyle = chalk; pen.strokeStyle = chalk; pen.textBaseline = 'middle'; pen.font = `118px ${MARKER}`; pen.textAlign = 'left'; pen.fillText(String(votes), 26, 78); const wide = pen.measureText(String(votes)).width
    pen.font = `46px ${MARKER}`; pen.fillText(votes === 1 ? 'vote' : 'votes', 44 + wide, mine ? 50 : 76); if (mine) { pen.font = `34px ${MARKER}`; pen.fillStyle = '#e8907a'; pen.fillText('one is yours', 44 + wide, 104) }
    pen.lineWidth = 6; pen.lineCap = 'round'; for (let i = 0; i < Math.min(votes, 15); i++) { const five = Math.floor(i / 5), x = 322 + five * 62 + i % 5 * 11, j = () => (r() - 0.5) * 7; pen.beginPath(); if (i % 5 === 4) { pen.moveTo(x - 54, 100 + j()); pen.lineTo(x - 2, 46 + j()) } else { pen.moveTo(x + j() * 0.4, 42 + j()); pen.lineTo(x + j() * 0.4, 104 + j()) } pen.stroke() }
  }, false, true)
}
/** The leaflet they used to give out at the gate, with somebody else's writing on it */
function parkPlan(pen: Pen) {
  const k = 4.05, at = (x: number, z: number) => [262 - z * k * 1.02 - 28, 176 + x * k * 0.98] as const, run = (points: readonly (readonly [number, number])[], shut = true) => { pen.beginPath(); points.forEach(([x, z]) => pen.lineTo(...at(x, z))); if (shut) pen.closePath() }
  pen.save(); pen.lineJoin = pen.lineCap = 'round'; pen.strokeStyle = '#34423f'; pen.lineWidth = 2.5
  // The yard, the hall, and the changing rooms
  pen.fillStyle = 'rgba(196,164,96,0.22)'; run([[-38, -26], [-38, 27], [38, 27], [38, -26]]); pen.fill(); pen.stroke()
  pen.fillStyle = 'rgba(88,120,120,0.24)'; run([[PARK_HALL.x0, PARK_HALL.z0], [PARK_HALL.x1, PARK_HALL.z0], [PARK_HALL.x1, PARK_HALL.z1], [PARK_HALL.x0, PARK_HALL.z1]]); pen.fill(); pen.stroke(); pen.fillStyle = 'rgba(120,80,50,0.24)'; run([[-17, 27], [17, 27], [17, 43], [-17, 43]]); pen.fill(); pen.stroke()
  const wet = 'rgba(48,104,112,0.62)'
  pen.fillStyle = wet; run(POOL); pen.fill(); pen.lineWidth = 1.5; pen.stroke(); pen.strokeStyle = 'rgba(236,232,206,0.6)'; for (let i = 0; i < 5; i++) { run([[-12, -36 - i * 4], [-4, -35 - i * 4], [4, -37 - i * 4], [12, -36 - i * 4]], false); pen.stroke() }
  pen.strokeStyle = '#34423f'; pen.setLineDash([5, 5]); pen.beginPath(); pen.arc(...at(0, PARK_HALL.dome.z), PARK_HALL.dome.r * k, 0, 7); pen.stroke(); pen.setLineDash([])
  pen.beginPath(); BANKS.outer.forEach(([x, z]) => pen.lineTo(...at(x, z))); pen.closePath(); [...BANKS.inner].reverse().forEach(([x, z], i) => { const p = at(x, z); if (i) pen.lineTo(...p); else pen.moveTo(...p) }); pen.closePath(); pen.fillStyle = wet; pen.fill('evenodd'); pen.stroke()
  for (const b of BASINS) { pen.beginPath(); pen.arc(...at(b.x, b.z), b.r * k, 0, 7); pen.fill(); pen.stroke() }
  // Slides, in what were four cheerful colours
  SLIDES.forEach((s, i) => { const line = s.at.filter((_, n) => n % 4 === 0).map(p => [p.x, p.z] as const); pen.strokeStyle = '#2f3a38'; pen.lineWidth = 9; run(line, false); pen.stroke(); pen.strokeStyle = ['#b8502e', '#c79a34', '#3c7f86', '#7f8f4a'][i % 4]; pen.lineWidth = 5.5; run(line, false); pen.stroke() })
  const [tx, ty] = at(0, 0); pen.fillStyle = '#e0d6b4'; pen.strokeStyle = '#2f3a38'; pen.lineWidth = 3; pen.fillRect(tx - 17, ty - 17, 34, 34); pen.strokeRect(tx - 17, ty - 17, 34, 34); pen.beginPath(); pen.moveTo(tx - 17, ty - 17); pen.lineTo(tx + 17, ty + 17); pen.moveTo(tx + 17, ty - 17); pen.lineTo(tx - 17, ty + 17); pen.stroke()
  pen.fillStyle = '#a02a1c'; pen.strokeStyle = '#a02a1c'; pen.lineWidth = 4; pen.font = `33px ${MARKER}`; pen.fillText('no lifeguard', 420, 338); pen.beginPath(); pen.moveTo(452, 308); pen.quadraticCurveTo(450, 262, 424, 226); pen.stroke(); pen.beginPath(); pen.moveTo(424, 226); pen.lineTo(424, 246); pen.moveTo(424, 226); pen.lineTo(442, 234); pen.stroke()
  pen.fillStyle = '#26332f'; pen.font = `54px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('ABANDONED WATERPARK', 320, 414, 596); pen.restore()
}
/** The arcade, on the back of a fire notice, by somebody who only wanted to know where the exits were */
function arcadePlan(pen: CanvasRenderingContext2D) {
  const k = 5.8, at = (x: number, z: number) => [320 + x * k, 281 + z * k] as const
  pen.save(); pen.lineJoin = 'round'; pen.strokeStyle = '#2b2340'; pen.fillStyle = 'rgba(90,60,140,0.16)'
  for (const r of ROOMS) { const [x, y] = at(r.x0, r.z0); if (r.id === 'hall' || r.id === 'balls' || r.id === 'lanes' || r.id === 'maze' || r.id === 'pennies' || r.id === 'train') pen.fillRect(x, y, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k) }
  pen.lineWidth = 2.4; for (const p of PANELS) if (!p.low) { const [a, b] = p.on === 'x' ? [at(p.from, p.line), at(p.to, p.line)] : [at(p.line, p.from), at(p.line, p.to)]; pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke() }
  pen.lineWidth = 1; for (const [i, c] of CABINETS.entries()) { const [x, y] = at(c.x, c.z); pen.save(); pen.translate(x, y); pen.rotate(-c.yaw); pen.fillStyle = c.dead ? '#8d8494' : ['#d0408a', '#2f9aa8', '#d08a2c', '#6a48b8'][i % 4]; pen.fillRect(-2, -2.4, 4, 4.8); pen.restore() }
  for (let i = 0; i < 70; i++) { const [x, y] = at(PIT.x0 + (i * 0.618 % 1) * (PIT.x1 - PIT.x0), PIT.z0 + (i / 70) * (PIT.z1 - PIT.z0)); pen.fillStyle = ['#c8402c', '#2f6fb8', '#d8a82c', '#3f9a58'][i % 4]; pen.beginPath(); pen.arc(x, y, 1.8, 0, 7); pen.fill() }
  // Where he used to be bolted down
  const [mx, my] = at(0, 0); pen.strokeStyle = '#a02a1c'; pen.lineWidth = 4; pen.beginPath(); pen.ellipse(mx, my, 17, 15, 0.2, 0, 6.7); pen.stroke(); pen.beginPath(); pen.moveTo(mx - 6, my - 6); pen.lineTo(mx + 6, my + 6); pen.moveTo(mx + 6, my - 6); pen.lineTo(mx - 6, my + 6); pen.stroke()
  pen.fillStyle = '#a02a1c'; pen.font = `31px ${MARKER}`; pen.textAlign = 'left'; pen.fillText('it was right here', 392, 246); pen.beginPath(); pen.moveTo(396, 252); pen.quadraticCurveTo(374, 278, mx + 20, my + 4); pen.lineWidth = 3; pen.stroke()
  pen.fillStyle = '#231b38'; pen.font = `54px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('ABANDONED ARCADE', 320, 425, 596); pen.restore()
}
/** Off an officer who had stopped needing it: the trench, both bunkers, and where everybody was told to go */
function warPlan(pen: CanvasRenderingContext2D) {
  const k = 2.05, at = (x: number, z: number) => [320 + z * k * 1.25, 186 + x * k] as const, X = (x: number, z: number, r: number) => { const [a, b] = at(x, z); pen.beginPath(); pen.moveTo(a - r, b - r); pen.lineTo(a + r, b + r); pen.moveTo(a + r, b - r); pen.lineTo(a - r, b + r); pen.stroke() }
  pen.save(); pen.lineJoin = pen.lineCap = 'round'; pen.strokeStyle = 'rgba(70,60,36,0.35)'; pen.lineWidth = 1.5; for (let i = 0; i < 7; i++) { pen.beginPath(); for (let a = 0; a <= 640; a += 32) pen.lineTo(a, 40 + i * 50 + Math.sin(a * 0.013 + i) * 16); pen.stroke() }
  pen.fillStyle = '#5a4630'; pen.strokeStyle = '#33281a'; pen.lineWidth = 2; for (const t of TRENCH) { const [a, b] = at(t.x[0], t.z[0]), [c, d] = at(t.x[1], t.z[1]); pen.fillRect(a, b, c - a, d - b) }
  pen.fillStyle = '#8d8a76'; for (const [x, z] of [[-19, -25.2], [19, 25.2]]) { const [a, b] = at(x, z); pen.fillRect(a - 16, b - 21, 32, 42); pen.strokeRect(a - 16, b - 21, 32, 42) }
  pen.strokeStyle = '#4a3c28'; pen.lineWidth = 2.5; for (const [x, z] of [[8, -17], [-9, 31], [-24, 15], [25, -31], [-29, -30], [12, -31], [6, 23], [27, 28], [-20, 32]]) { const [a, b] = at(x, z); pen.beginPath(); pen.arc(a, b, 7, 0, 7); pen.stroke() }
  pen.strokeStyle = '#a02a1c'; pen.lineWidth = 5; for (const [from, to] of [[[-6, -34], [-2, -9]], [[14, -30], [5, -9]], [[4, 34], [1, 11]], [[-14, 28], [-6, 10]]] as const) { const [a, b] = at(from[0], from[1]), [c, d] = at(to[0], to[1]), t = Math.atan2(d - b, c - a); pen.beginPath(); pen.moveTo(a, b); pen.quadraticCurveTo((a + c) / 2, (b + d) / 2 - 16, c, d); pen.moveTo(c - Math.cos(t - 0.5) * 15, d - Math.sin(t - 0.5) * 15); pen.lineTo(c, d); pen.lineTo(c - Math.cos(t + 0.5) * 15, d - Math.sin(t + 0.5) * 15); pen.stroke() }
  X(0, 0, 13); pen.fillStyle = '#a02a1c'; pen.font = `32px ${MARKER}`; pen.fillText('nobody came back', 356, 346)
  pen.fillStyle = '#2a2516'; pen.font = `58px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('WAR ZONE', 320, 418); pen.restore()
}
/** Off the wall by the lift, with the way in crossed out by somebody who had used it */
function labPlan(pen: CanvasRenderingContext2D) {
  const k = 3.5, at = (x: number, z: number) => [320 + x * 4.25, 184 + z * k] as const, box = (x: readonly [number, number], z: readonly [number, number]) => { const [a, b] = at(x[0], z[0]), [c, d] = at(x[1], z[1]); return [a, b, c - a, d - b] as const }
  pen.save(); pen.lineJoin = pen.lineCap = 'round'; pen.strokeStyle = 'rgba(52,92,88,0.2)'; pen.lineWidth = 1; for (let x = 16; x < 640; x += 16) { pen.beginPath(); pen.moveTo(x, 12); pen.lineTo(x, 356); pen.stroke() } for (let y = 12; y < 358; y += 16) { pen.beginPath(); pen.moveTo(16, y); pen.lineTo(624, y); pen.stroke() }
  for (const r of LAB_ROOMS) { const long = r.id === 'west' || r.id === 'east' || r.id === 'north' || r.id === 'south' || r.id === 'across' || r.id === 'along' || r.id === 'farwest' || r.id === 'fareast'; pen.fillStyle = long ? 'rgba(236,230,202,0.7)' : r.id === 'hall' ? 'rgba(92,120,74,0.42)' : 'rgba(58,92,88,0.24)'; pen.fillRect(...box(r.x, r.z)); if (!long) { pen.strokeStyle = '#27403c'; pen.lineWidth = 2.6; pen.strokeRect(...box(r.x, r.z)) } }
  pen.strokeStyle = '#27403c'; pen.lineWidth = 5; pen.strokeRect(...box([-LAB.east, LAB.east], [-LAB.south, LAB.south])); for (const t of TANKS) { const [x, y] = at(t.x, t.z); pen.beginPath(); pen.arc(x, y, Math.max(1.8, t.r * k), 0, 7); pen.fillStyle = t.water ? '#6f8f3e' : '#e2dcc0'; pen.fill(); pen.lineWidth = 1.6; pen.stroke() }
  pen.fillStyle = '#b8862a'; for (const d of BLAST_DOORS) pen.fillRect(...(d.along === 'z' ? box([d.x - 1.8, d.x + 1.8], [d.z - 0.5, d.z + 0.5]) : box([d.x - 0.7, d.x + 0.7], [d.z - 1.7, d.z + 1.7])))
  const [bx, by] = at(0, -2.2); pen.strokeStyle = '#a02a1c'; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(bx - 15, by - 15); pen.lineTo(bx + 15, by + 15); pen.moveTo(bx + 15, by - 15); pen.lineTo(bx - 15, by + 15); pen.stroke(); pen.fillStyle = '#a02a1c'; pen.font = `34px ${MARKER}`; pen.save(); pen.translate(bx + 26, by + 58); pen.rotate(-0.05); pen.fillText('it is NOT in there', 0, 0); pen.restore()
  pen.fillStyle = '#23322e'; pen.font = `56px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('THE LABORATORY', 320, 420, 596); pen.restore()
}
/** On the back of a parking ticket */
function streetPlan(pen: CanvasRenderingContext2D) {
  const at = (x: number, z: number) => [320 + x * 3.5, 186 + z * 2.3] as const, box = (x: readonly [number, number], z: readonly [number, number]) => { const [a, b] = at(x[0], z[0]), [c, d] = at(x[1], z[1]); return [a, b, c - a, d - b] as const }
  pen.save(); pen.lineJoin = pen.lineCap = 'round'; pen.fillStyle = 'rgba(38,42,60,0.24)'; for (const [x, z] of [[[-42, 29], [25, 38]], [[-42, 29], [-38, -19.5]], [[-42, -31], [-19.5, 12.4]], [[41, 58], [-5, 9]], [[44, 82], [-38, -12]], [[46, 62], [28, 37]], [[-22, 2], [58, 75]], [[8, 28], [58, 68]], [[-83, -74], [26, 35]], [[-40, -8], [-75, -55]], [[42, 66], [58, 75]], [[-46, -26], [58, 75]], [[-84, -61], [-41, 11]], [[-84, -61], [-75, -55]], [[-84, -61], [58, 75]], [[42, 84], [-75, -55]], [[64, 84], [-7, 11]]] as const) pen.fillRect(...box(x, z)); pen.strokeStyle = 'rgba(38,42,60,0.6)'; pen.setLineDash([12, 10]); pen.lineWidth = 2.5; for (const [a, b] of [[at(-83, 16.6), at(83, 16.6)], [at(33.7, -74), at(33.7, 74)], [at(-52, -74), at(-52, 74)], [at(-83, 50), at(83, 50)], [at(-83, -46.7), at(83, -46.7)]]) { pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke() } pen.setLineDash([])
  pen.lineWidth = 3.5; pen.strokeStyle = '#262a3c'; pen.textAlign = 'center'; for (const s of STREET_SHOPS) { pen.fillStyle = s.neon ? `${s.neon}55` : 'rgba(80,80,80,0.2)'; pen.fillRect(...box(s.x, [-14, -2])); pen.strokeRect(...box(s.x, [-14, -2])); const [a, b] = at((s.x[0] + s.x[1]) / 2, -7); pen.fillStyle = '#262a3c'; pen.font = `600 11px ${LABEL_FONT}`; pen.fillText({ laundry: 'SUDS', pawn: 'PAWN', store: 'MART', pizza: 'PIZZA', empty: '?' }[s.id], a, b) }
  pen.fillStyle = '#4c5068'; for (const c of STREET_CARS) { const [a, b] = at(c.x, c.z); pen.save(); pen.translate(a, b); pen.rotate(-c.yaw); pen.fillRect(-2.5, -5, 5, 10); pen.restore() }
  pen.fillStyle = '#262a3c'; pen.font = `600 13px ${LABEL_FONT}`; for (const [text, x, z] of [['HOTEL', 49.5, 3], ['PARKING', 63, -24], ['DINER', 54, 33], ['HOOPS', 75, 35], ['PICTURES', -10, 67], ['BOOZE', 18, 64], ['GAS', -72, 40], ['MEAT', -24, -65]] as const) pen.fillText(text, ...at(x, z)); pen.strokeStyle = '#a02a1c'; pen.lineWidth = 4; const [x, y] = at(9.6, -17.4); pen.beginPath(); pen.ellipse(x, y, 15, 10, 0.1, 0, 6.6); pen.stroke(); pen.fillStyle = '#a02a1c'; pen.font = `26px ${MARKER}`; pen.textAlign = 'left'; pen.fillText('who smokes HERE', x + 18, y - 4)
  pen.fillStyle = '#1d2030'; pen.font = `52px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('MIDNIGHT STRIP MALL', 320, 418, 600); pen.restore()
}
/** A survey of Small Mercy, by somebody on a horse, who was asked to leave */
function westPlan(pen: CanvasRenderingContext2D) {
  const at = (x: number, z: number) => [320 + x * 2.36, 190 + z * 1.62] as const, box = (x: readonly [number, number] | readonly number[], z: readonly [number, number] | readonly number[]) => { const [a, b] = at(x[0], z[0]), [c, d] = at(x[1], z[1]); return [a, b, c - a, d - b] as const }, ink = '#3a2416', red = '#9c2f1c'
  pen.save(); pen.lineJoin = pen.lineCap = 'round'; pen.textAlign = 'center'
  // Rock all round, with the little strokes that say it goes up from here
  pen.fillStyle = 'rgba(150,84,44,0.2)'; pen.strokeStyle = 'rgba(92,50,26,0.85)'; pen.lineWidth = 3; pen.beginPath(); pen.rect(12, 6, 616, 370); for (const [x, z] of [...RIM].reverse()) pen.lineTo(...at(x, z)); pen.closePath(); pen.fill('evenodd'); pen.beginPath(); for (const [x, z] of RIM) pen.lineTo(...at(x, z)); pen.closePath(); pen.stroke()
  pen.lineWidth = 1.3; pen.beginPath(); for (let i = 0; i + 1 < RIM.length; i++) for (let k = 0; k < 5; k++) { const [ax, az] = RIM[i], [bx, bz] = RIM[i + 1], t = (k + 0.5) / 5, [x, y] = at(ax + (bx - ax) * t, az + (bz - az) * t), long = Math.hypot(x - 320, y - 190), out = k % 2 ? 13 : 8; pen.moveTo(x, y); pen.lineTo(x + (x - 320) / long * out, y + (y - 190) / long * out) } pen.stroke()
  // The wash, and the ditch round the fort, both of them without any water in
  pen.fillStyle = 'rgba(112,62,34,0.3)'; pen.beginPath(); for (const [x, z] of [[66, -106], [75, -106], [75, -52], [79, -50], [82, -40], [82, 104], [73.6, 104], [73.6, -40], [69, -42], [66, -52]] as const) pen.lineTo(...at(x, z)); pen.fill(); pen.fillRect(...box([-36, 32], [-57.6, -52.4])); pen.fillRect(...box([-36, -31], [-88, -57])); pen.fillRect(...box([27, 32], [-88, -57]))
  // The street, and everywhere anybody ever went off it
  pen.strokeStyle = 'rgba(120,70,36,0.55)'; pen.setLineDash([9, 6]); pen.lineWidth = 2; for (const [a, b] of [[at(-81, -7), at(66, -7)], [at(-81, 7), at(66, 7)], [at(-2, -10), at(-2, -50)], [at(8, 10), at(8, 38)]] as const) { pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke() } pen.setLineDash([])
  // The railway, one sleeper at a time
  pen.strokeStyle = ink; pen.lineWidth = 1.4; pen.beginPath(); for (let x = -120; x < 121; x += 3.4) { const [a, b] = at(x, 60), [, d] = at(x, 66); pen.moveTo(a, b - 3); pen.lineTo(a, d + 3) } pen.stroke(); pen.lineWidth = 2; for (const z of [60, 66]) { pen.beginPath(); pen.moveTo(...at(-120, z)); pen.lineTo(...at(120, z)); pen.stroke() }
  for (const [a, b, tint] of TRAIN) { pen.fillStyle = tint; pen.fillRect(...box([a, b], [57.6, 62])) }
  for (const f of FORTS) { const [x, y, w, h] = box(f.x, f.z); pen.fillStyle = 'rgba(130,86,46,0.2)'; pen.fillRect(x, y, w, h); pen.lineWidth = 4; pen.strokeRect(x, y, w, h); for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { pen.fillStyle = ink; pen.fillRect(a - 5, b - 5, 10, 10) } pen.font = `600 13px ${LABEL_FONT}`; f.words.split(' ').forEach((word, i) => pen.fillText(word, x + w / 2, y + h / 2 + i * 14)); const [bx, by] = at(f.bridge[0], f.bridge[1]); pen.fillStyle = red; if (f.words.endsWith('REGRET')) pen.fillRect(bx - 5, by - 5, 10, 11); else pen.fillRect(bx - 12, by - 4, 24, 8) }
  for (const p of PLOTS) { const [x, y, w, h] = box(p.x, p.z); pen.globalAlpha = 0.6; pen.fillStyle = p.tint; pen.fillRect(x, y, w, h); pen.globalAlpha = 1; pen.lineWidth = 2; pen.strokeRect(x, y, w, h); pen.fillStyle = ink; pen.font = `600 ${w > 44 ? 9.5 : 8}px ${LABEL_FONT}`; const words = p.words?.split(' ') ?? []; words.forEach((word, i) => pen.fillText(word, x + w / 2, y + h / 2 + 3 + (i - (words.length - 1) / 2) * 9)) }
  for (const [x, z, words] of [[33.5, 55.2, 'water'], [63, -19, 'no water'], [50, -84, 'the anvil'], [-74, 82, 'cattle, formerly'], [-94, -52, 'the mine'], [-94, 20, 'boot hill']] as const) { const [a, b] = at(x, z); pen.fillStyle = ink; if (words.endsWith('water')) { pen.beginPath(); pen.arc(a, b, 5, 0, 7); pen.fill() } pen.font = `15px ${MARKER}`; pen.fillText(words, a, b - 7) }
  pen.strokeStyle = red; pen.lineWidth = 4; const [x, y] = at(-101, -42); pen.beginPath(); pen.ellipse(x + 6, y, 15, 10, 0.1, 0, 6.6); pen.stroke(); pen.fillStyle = red; pen.font = `25px ${MARKER}`; pen.textAlign = 'left'; pen.fillText('it was digging OUT', x + 26, y - 14)
  pen.fillStyle = '#2f1c10'; pen.font = `52px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('SMALL MERCY', 320, 424, 600); pen.restore()
}
/** Drawn for the insurance. The company wrote back to say no. */
function manorPlan(pen: CanvasRenderingContext2D) {
  const at = (x: number, z: number) => [320 + x * 3.2, 190 + z * 2.12] as const, box = (x: readonly [number, number], z: readonly [number, number]) => { const [a, b] = at(x[0], z[0]), [c, d] = at(x[1], z[1]); return [a, b, c - a, d - b] as const }, ink = '#2c2030', red = '#8e1c24', CALLED: Record<string, string> = { hall: 'GREAT HALL', throne: 'his', entry: 'WIPE YOUR FEET', chapel: 'CHAPEL', library: 'LIBRARY', vestry: 'robes', pantry: 'pantry', tower: 'bell', kitchen: 'KITCHEN', dining: 'DINNER', study: 'STUDY', crypt: 'CRYPT', ballroom: 'BALLROOM', dungeon: 'DUNGEON', armoury: 'ARMOURY', stables: 'STABLES', garden: 'GARDEN (good luck)', courtyard: 'OUTSIDE. SORT OF' }, wide = (r: typeof MANOR_ROOMS[number]) => r.x[1] - r.x[0] > 22
  pen.save(); pen.lineJoin = pen.lineCap = 'round'; pen.textAlign = 'center'; pen.textBaseline = 'middle'
  for (const r of MANOR_ROOMS) { if (r.y || HIDDEN.includes(r.id as 'priesthole')) continue; pen.fillStyle = r.id === 'throne' ? 'rgba(142,28,36,0.24)' : r.top > 6.5 ? 'rgba(70,50,90,0.2)' : 'rgba(90,70,40,0.14)'; pen.fillRect(...box(r.x, r.z)); pen.strokeStyle = ink; pen.lineWidth = 2.6; pen.strokeRect(...box(r.x, r.z)); if (CALLED[r.id]) { const [a, b] = at((r.x[0] + r.x[1]) / 2, (r.z[0] + r.z[1]) / 2); pen.fillStyle = ink; pen.font = wide(r) ? `600 ${r.x[1] - r.x[0] > 40 ? 17 : 11}px ${LABEL_FONT}` : `10px ${MARKER}`; pen.fillText(CALLED[r.id], a, b) } }
  pen.strokeStyle = '#6b4d22'; pen.lineWidth = 5; for (const g of GATES) pen.strokeRect(...(g.on === 'x' ? box([g.at - g.half, g.at + g.half], [g.line, g.line]) : box([g.line, g.line], [g.at - g.half, g.at + g.half])))
  pen.fillStyle = '#b8862a'; for (const b of BRAZIERS) if (b.at[1] < 3) { const [a, c] = at(b.at[0], b.at[2]); pen.beginPath(); pen.arc(a, c, 3, 0, 7); pen.fill() } const [bx, by] = at(TOWER.x, TOWER.z); pen.strokeStyle = ink; pen.lineWidth = 2; pen.beginPath(); pen.arc(bx, by, 8, 0, 7); pen.stroke()
  // Somebody has been round tapping the walls
  pen.strokeStyle = red; pen.fillStyle = red; pen.lineWidth = 3.4; for (const c of CASES) { const [a, b] = at(c.line, c.at); pen.beginPath(); pen.ellipse(a, b, 5.5, 7, 0.2, 0, 6.6); pen.stroke() } const [hx, hy] = at(-16, 22); pen.font = `12px ${MARKER}`; pen.save(); pen.translate(hx, hy); pen.rotate(-0.3); pen.fillText('hollow', 0, 0); pen.restore(); const [cx, cy] = at(-32, -31); pen.save(); pen.translate(cx, cy); pen.rotate(-0.06); pen.fillText('who is SMOKING', 0, 0); pen.restore()
  pen.fillStyle = '#24182a'; pen.font = `44px ${STENCIL}`; pen.textBaseline = 'alphabetic'; pen.fillText('EVIL MANOR CASTLE', 320, 416, 600); pen.restore()
}
export const standSheet = (venue: Venue | null) => sheet(640, 448, pen => {
  paper(pen, 640, 448, venue === 'mall' ? '#d9cba2' : venue === 'silo' ? '#c9c6a8' : venue === 'liner' ? '#cdc8b2' : venue === 'park' ? '#d2cdb0' : venue === 'arcade' ? '#d6c8cc' : venue === 'warzone' ? '#cfc39a' : venue === 'laboratory' ? '#c3cbb6' : venue === 'stripmall' ? '#b9bccb' : venue === 'wildwest' ? '#d6b98a' : venue === 'manor' ? '#cdbb9a' : '#8a7452', venue === 'mall' ? 3 : venue === 'silo' ? 11 : venue === 'liner' ? 23 : venue === 'park' ? 31 : venue === 'arcade' ? 47 : 19)
  if (venue === 'silo') siloPlan(pen)
  else if (venue === 'liner') linerPlan(pen)
  else if (venue === 'park') parkPlan(pen)
  else if (venue === 'arcade') arcadePlan(pen)
  else if (venue === 'warzone') warPlan(pen)
  else if (venue === 'laboratory') labPlan(pen)
  else if (venue === 'stripmall') streetPlan(pen)
  else if (venue === 'wildwest') westPlan(pen)
  else if (venue === 'manor') manorPlan(pen)
  else if (venue === 'mall') {
    pen.strokeStyle = '#3a3226'; pen.lineWidth = 3; pen.lineJoin = 'round'
    // The same cross it really is, shops and all
    const k = 2.9, cx = 320, cy = 186, at = (x: number, z: number) => [cx + z * k, cy + x * k] as const
    pen.beginPath(); for (const [x, z] of [[-8, -58], [-8, -18], [-46, -18], [-46, 18], [-8, 18], [-8, 58], [8, 58], [8, 18], [46, 18], [46, -18], [8, -18], [8, -58], [-8, -58]]) pen.lineTo(...at(x * 1, z)); pen.stroke()
    for (const s of SHOPS.slice(0, SHOPS.length / 2)) { const [a, b] = at(s.x + s.ix * 7 + s.iz * 0, s.z + s.iz * 7), w = (s.ix ? s.wide : 13) * k, h = (s.ix ? 13 : s.wide) * k; pen.fillStyle = s.shut ? 'rgba(60,48,30,0.28)' : 'rgba(150,90,40,0.2)'; pen.fillRect(a - w / 2 + 2, b - h / 2 + 2, w - 4, h - 4); pen.lineWidth = 1.5; pen.strokeRect(a - w / 2 + 2, b - h / 2 + 2, w - 4, h - 4) }
    pen.lineWidth = 3; pen.beginPath(); pen.arc(cx, cy, 11.5 * k, 0, 7); pen.stroke(); pen.fillStyle = '#a86f2c'; pen.beginPath(); pen.ellipse(cx, cy - 6, 8, 9, 0, 0, 7); pen.ellipse(cx, cy + 7, 10, 11, 0, 0, 7); pen.fill()
    pen.strokeStyle = '#a02a1c'; pen.lineWidth = 4; pen.beginPath(); pen.ellipse(cx, cy, 26, 30, 0.2, 0, 6.6); pen.stroke(); pen.beginPath(); pen.moveTo(350, 170); pen.quadraticCurveTo(392, 128, 420, 122); pen.stroke()
    pen.fillStyle = '#a02a1c'; pen.font = `38px ${MARKER}`; pen.fillText('do not feed', 424, 128); pen.fillStyle = '#2a2318'; pen.font = `54px ${STENCIL}`; pen.textAlign = 'center'; pen.fillText('ABANDONED MALL', 320, 414)
  } else {
    // Brown paper and string
    pen.strokeStyle = 'rgba(40,28,14,0.35)'; pen.lineWidth = 2; for (const [x, y] of [[0, 120], [640, 90], [0, 400], [640, 380], [300, 0]]) { pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(260, 200, 330, 228); pen.stroke() }
    pen.strokeStyle = '#d6c69c'; pen.lineWidth = 7; pen.beginPath(); pen.moveTo(320, 0); pen.lineTo(326, 448); pen.moveTo(0, 226); pen.lineTo(640, 220); pen.stroke(); pen.beginPath(); pen.ellipse(296, 206, 34, 17, 0.5, 0, 7); pen.ellipse(356, 208, 34, 17, -0.5, 0, 7); pen.stroke()
    pen.save(); pen.translate(464, 330); pen.rotate(-0.1); pen.fillStyle = '#e2d6b4'; pen.fillRect(-124, -44, 248, 88); pen.fillStyle = '#8e2a1c'; pen.font = `56px ${STENCIL}`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('NOT YET', 0, 4); pen.restore()
  }
  age(pen, 640, 448, venue === 'mall' ? 9 : venue === 'silo' ? 37 : venue === 'park' ? 43 : venue === 'arcade' ? 53 : 29)
}, false, true)
/** Posters off the mall's better days */
const POSTERS = [['GRAND\nREOPENING', 'any day now', '#7a3a2c'], ['HAVE YOU\nSEEN DAVE', 'he was in shoes', '#3d4a4c'], ['MR. PEANUT\nLOVES YOU', 'he told me', '#8a6a22'], ['EVERYTHING\nMUST GO', 'so should you', '#2f3f5a']] as const
export const posterSheet = () => sheet(1024, 384, pen => POSTERS.forEach(([title, below, colour], i) => {
  pen.save(); pen.translate(i * 256, 0); pen.beginPath(); pen.rect(0, 0, 256, 384); pen.clip()
  pen.fillStyle = colour; pen.fillRect(0, 0, 256, 384); pen.fillStyle = '#cfc19a'; pen.fillRect(14, 14, 228, 356); pen.fillStyle = colour; pen.font = `44px ${STENCIL}`; pen.textAlign = 'center'
  title.split('\n').forEach((line, k) => pen.fillText(line, 128, 74 + k * 48, 212))
  if (i === 2) { pen.fillStyle = '#b08240'; pen.beginPath(); pen.ellipse(128, 194, 36, 40, 0, 0, 7); pen.ellipse(128, 252, 46, 48, 0, 0, 7); pen.fill(); pen.fillStyle = '#17110b'; for (const x of [114, 142]) { pen.beginPath(); pen.ellipse(x, 188, 7, 11, 0, 0, 7); pen.fill() } pen.lineWidth = 5; pen.beginPath(); pen.arc(128, 204, 20, 0.2, 2.9); pen.stroke() }
  else if (i === 1) { pen.fillStyle = '#8d8570'; pen.fillRect(64, 146, 128, 148); pen.fillStyle = '#4b463a'; pen.beginPath(); pen.ellipse(128, 206, 27, 34, 0, 0, 7); pen.fill(); pen.beginPath(); pen.ellipse(128, 296, 52, 48, 0, Math.PI, 0); pen.fill() }
  else for (let k = 0; k < 7; k++) { pen.save(); pen.translate(128, 218); pen.rotate(k / 7 * Math.PI * 2); pen.fillStyle = `${colour}aa`; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(-20, -72); pen.lineTo(20, -72); pen.fill(); pen.restore() }
  pen.fillStyle = '#26418f'; pen.font = `30px ${MARKER}`; pen.save(); pen.translate(128, 334); pen.rotate(-0.05); pen.fillText(below, 0, 0, 210); pen.restore()
  // Torn along one edge
  pen.fillStyle = '#6d675a'; const random = dice(i + 40); pen.beginPath(); pen.moveTo(256, 384); for (let k = 0; k <= 12; k++) pen.lineTo(256 - k * (6 + i * 5), 384 - Math.max(0, 1 - k / 12) * (70 + i * 26) - random() * 12); pen.closePath(); pen.fill()
  stains(pen, 256, 384, i + 60, 10, ['70,50,24', '40,40,30'], 0.5); runs(pen, 0, 0, 256, 384, i + 20, 14, '50,36,18'); pen.restore()
}), false, true)
/** Painted straight on to old boards with a wide brush, and left in the salt */
export const titleSheet = () => sheet(1536, 256, pen => {
  pen.clearRect(0, 0, 1536, 256); pen.textAlign = 'center'; pen.textBaseline = 'middle'; 
  for (const [off, ink] of [[6, 'rgba(30,16,8,0.55)'], [0, '#e9d9ae']] as const) { pen.fillStyle = ink; pen.font = `214px ${STENCIL}`; pen.fillText('SURF SHOP', 590 + off, 136 + off, 1040); pen.font = `128px ${MARKER}`; pen.fillText('& maps', 1300 + off, 146 + off, 380) } pen.globalCompositeOperation = 'source-atop'
  runs(pen, 0, 0, 1536, 256, 9, 90, '120,40,20'); pen.globalCompositeOperation = 'destination-out'; flakes(pen, 0, 0, 1536, 256, 33, 900, '#000', 0.8); scratches(pen, 1536, 256, 12, 120, 'rgba(0,0,0,0.8)'); for (const y of [84, 170]) { pen.fillStyle = 'rgba(0,0,0,0.9)'; pen.fillRect(0, y, 1536, 5) } pen.globalCompositeOperation = 'source-over'
}, false, true)
/** What hangs under the thatch over the counter */
export const surfSheet = () => sheet(1024, 160, pen => {
  pen.fillStyle = '#2f5f63'; pen.fillRect(0, 0, 1024, 160); pen.textAlign = 'center'; pen.textBaseline = 'middle'
  pen.fillStyle = '#f0e2b8'; pen.font = `96px ${STENCIL}`; pen.fillText('BOARDS  WAX  LEASHES', 512, 68, 940); pen.font = `36px ${MARKER}`; pen.fillText('sea sold separately', 512, 130, 600)
  flakes(pen, 0, 0, 1024, 160, 71, 190, '#8a7f6a', 0.8); stains(pen, 1024, 160, 19, 10, ['44,32,18', '70,52,26'], 0.5); runs(pen, 0, 0, 1024, 160, 23, 30, '38,26,14'); pen.strokeStyle = 'rgba(24,18,12,0.7)'; pen.lineWidth = 8; pen.strokeRect(0, 0, 1024, 160)
}, false, true)
/** A slate somebody keeps wiping with their sleeve */
export const slateSheet = () => sheet(512, 160, pen => { pen.fillStyle = '#23282a'; pen.fillRect(0, 0, 512, 160); const random = dice(4); for (let i = 0; i < 60; i++) { pen.strokeStyle = `rgba(210,214,204,${random() * 0.07})`; pen.lineWidth = 6 + random() * 22; pen.beginPath(); const y = random() * 160; pen.moveTo(random() * 200, y); pen.quadraticCurveTo(256, y + random() * 40 - 20, 300 + random() * 220, y); pen.stroke() } }, false)

// ---- Up there ----------------------------------------------------------------------------------
/** The moon, seas and all, with a soft edge of its own light */
export const moonSheet = () => sheet(512, 512, pen => {
  pen.clearRect(0, 0, 512, 512)
  const halo = pen.createRadialGradient(256, 256, 60, 256, 256, 256); halo.addColorStop(0, 'rgba(190,206,235,0.5)'); halo.addColorStop(0.35, 'rgba(150,172,214,0.14)'); halo.addColorStop(1, 'rgba(120,146,200,0)'); pen.fillStyle = halo; pen.fillRect(0, 0, 512, 512)
  pen.save(); pen.beginPath(); pen.arc(256, 256, 74, 0, 7); pen.clip(); pen.fillStyle = '#f1efe6'; pen.fillRect(180, 180, 152, 152)
  const random = dice(12)
  for (const [x, y, r] of [[232, 226, 27], [262, 214, 19], [286, 232, 15], [292, 256, 13], [222, 262, 22], [240, 290, 13], [268, 246, 12], [212, 240, 16]]) for (let k = 0; k < 9; k++) { const a = random() * 7, d = random() * r * 0.6, s = r * (0.35 + random() * 0.55), sea = pen.createRadialGradient(x + Math.cos(a) * d, y + Math.sin(a) * d, 0, x + Math.cos(a) * d, y + Math.sin(a) * d, s); sea.addColorStop(0, 'rgba(120,122,128,0.3)'); sea.addColorStop(1, 'rgba(120,122,128,0)'); pen.fillStyle = sea; pen.fillRect(170, 170, 172, 172) }
  for (let i = 0; i < 90; i++) { const x = 182 + random() * 148, y = 182 + random() * 148, r = 0.6 + random() ** 3 * 5; pen.fillStyle = 'rgba(255,255,255,0.35)'; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); pen.fillStyle = 'rgba(110,110,112,0.28)'; pen.beginPath(); pen.arc(x + r * 0.25, y + r * 0.25, r * 0.8, 0, 7); pen.fill() }
  pen.fillStyle = '#fbfaf3'; for (let k = 0; k < 9; k++) { pen.save(); pen.translate(262, 312); pen.rotate(k * 0.7 + random() * 0.3); pen.globalAlpha = 0.16; pen.fillRect(0, -1.2, 30 + random() * 46, 2.4); pen.restore() }
  const edge = pen.createRadialGradient(248, 250, 40, 256, 256, 76); edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(60,66,84,0.5)'); pen.fillStyle = edge; pen.fillRect(180, 180, 152, 152); pen.restore()
}, false)
/** Something soft and round, for haze and for the glow about a lamp */
export const softSheet = () => sheet(128, 128, pen => { const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,0.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.clearRect(0, 0, 128, 128); pen.fillStyle = g; pen.fillRect(0, 0, 128, 128) }, false)
