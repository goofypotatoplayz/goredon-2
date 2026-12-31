import type { CanvasTexture } from 'three'
import { dice, sheet } from './cargoTextures'
import { either } from './fleshTone'

/**
 * Everything lettered, stencilled, pinned up or spilt in Bay 4, all on the one sheet so that it is all one draw. Each has a
 * place on it, in dots, and is drawn from its own top left corner.
 */
const PLACES = {
  die: [0, 0, 1024, 128], live: [0, 130, 1024, 128], warned: [0, 260, 512, 80], home: [512, 260, 512, 80], floorDie: [0, 342, 512, 128], floorSafe: [512, 342, 512, 128],
  crew: [0, 472, 384, 64], bay: [384, 472, 320, 80], boat: [704, 472, 256, 64], spares: [0, 540, 180, 90], bobs: [182, 540, 180, 90], press: [364, 554, 220, 90], inhere: [586, 554, 200, 90], lane: [788, 554, 236, 90],
  stuck: [0, 646, 256, 160], days: [258, 646, 208, 157], rules: [468, 646, 192, 256], bob: [662, 646, 156, 208], up: [820, 646, 204, 204], fridge: [258, 806, 160, 90],
  rug: [0, 904, 512, 352], blood: [514, 904, 250, 212], oil: [766, 904, 256, 212], scorch: [514, 1118, 256, 218], cards: [772, 1118, 250, 218],
} as const satisfies Record<string, readonly [x: number, y: number, w: number, h: number]>
export type SandSign = keyof typeof PLACES
const WIDE = 1024, TALL = 1344
/** Where one is, as a picture is measured: left, right, bottom, top */
export const signAt = (id: SandSign): readonly [number, number, number, number] => { const [x, y, w, h] = PLACES[id], e = 0.5; return [(x + e) / WIDE, (x + w - e) / WIDE, 1 - (y + h - e) / TALL, 1 - (y + e) / TALL] }

type Pen = CanvasRenderingContext2D
const STENCIL = '"Saira Stencil", "Saira Condensed", sans-serif', PLAIN = '600 1px "Saira Condensed", sans-serif', MARKER = 'Marker, cursive', PALE = '#d9d0b8'
const face = (size: number, font: string) => font === PLAIN ? `600 ${size}px "Saira Condensed", sans-serif` : `${size}px ${font}`
/** As big as will go in, up to `size` */
function say(pen: Pen, text: string, x: number, y: number, size: number, ink: string, wide: number, font = STENCIL, tilt = 0) { pen.save(); pen.translate(x, y); pen.rotate(tilt); pen.font = face(size, font); const w = pen.measureText(text).width; if (w > wide) pen.font = face(size * wide / w, font); pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(text, 0, 0); pen.restore() }
/** Years of boots, or of being hit with things. `rub` takes the paint off altogether. */
function age(pen: Pen, w: number, h: number, seed: number, much: number, rub = false) {
  const r = dice(seed); pen.save(); if (rub) pen.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < w * h * 0.004 * much; i++) { const s = 1 + r() ** 3 * 7; pen.fillStyle = rub ? `rgba(0,0,0,${0.4 + r() * 0.6})` : r() < 0.7 ? `rgba(24,18,10,${0.1 + r() * 0.3})` : `rgba(235,220,180,${0.06 + r() * 0.14})`; pen.fillRect(r() * w, r() * h, s, 1 + r() * s) }
  for (let i = 0; i < 6 * much; i++) { const x = r() * w, y = r() * h, l = 20 + r() * w * 0.3, a = (r() - 0.5) * 0.7; pen.strokeStyle = rub ? `rgba(0,0,0,${0.5 + r() * 0.5})` : `rgba(20,14,8,${0.2 + r() * 0.3})`; pen.lineWidth = 0.6 + r() * 2; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); pen.stroke() } pen.restore()
}
const paper = (pen: Pen, w: number, h: number, ink: string) => { pen.fillStyle = 'rgba(0,0,0,0.35)'; pen.fillRect(4, 5, w - 5, h - 5); pen.fillStyle = ink; pen.beginPath(); pen.moveTo(2, 3); pen.lineTo(w - 6, 0); pen.lineTo(w - 4, h - 16); pen.lineTo(w - 20, h - 5); pen.lineTo(4, h - 6); pen.fill() }
/** Something wet that landed here, with whatever came off the edge of it */
const spill = (pen: Pen, w: number, h: number, seed: number, inks: readonly string[], far: number) => { const r = dice(seed); inks.forEach((ink, k) => { pen.fillStyle = ink; const deep = 1 - k * 0.2; pen.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = deep * (0.24 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2) + 0.03 * Math.sin(a * 11)); pen.lineTo(w / 2 + Math.cos(a) * w * q, h / 2 + Math.sin(a) * h * q) } pen.fill(); if (!k) for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = 0.22 + r() ** 1.6 * far, s = 1 + (1 - d) * r() * 7; pen.beginPath(); pen.ellipse(w / 2 + Math.cos(a) * w * d, h / 2 + Math.sin(a) * h * d, s * (1 + r() * 2), s, a, 0, 7); pen.fill() } }) }
const DRAW: Record<SandSign, (pen: Pen, w: number, h: number) => void> = {
  die: (p, w, h) => { say(p, 'PAST THIS LINE YOU CAN DIE', w / 2, h / 2 + 6, 104, '#1d1a12', w - 40); age(p, w, h, 11, 0.5, true) },
  live: (p, w, h) => { say(p, 'NOTHING HURTS THIS SIDE', w / 2, h / 2 + 6, 104, '#1d1a12', w - 60); age(p, w, h, 13, 0.5, true) },
  warned: (p, w, h) => { say(p, 'YOU HAVE BEEN TOLD', w / 2, h / 2 + 3, 62, '#1d1a12', w - 30); age(p, w, h, 17, 0.5, true) },
  home: (p, w, h) => { say(p, 'THIS WAY TO LIVE', w / 2, h / 2 + 3, 62, '#1d1a12', w - 30); age(p, w, h, 19, 0.5, true) },
  floorDie: (p, w, h) => { say(p, 'YOU CAN DIE', w / 2, h / 2 + 6, 118, '#b04632', w - 16); age(p, w, h, 23, 2.6, true) },
  floorSafe: (p, w, h) => { say(p, 'SAFE FROM HERE', w / 2, h / 2 + 6, 112, '#c9bd98', w - 16); age(p, w, h, 29, 2.6, true) },
  crew: (p, w, h) => { say(p, 'CREW DECK', w / 2, h / 2 + 4, 64, PALE, w - 10); age(p, w, h, 31, 0.6, true) },
  bay: (p, w, h) => { say(p, 'BAY 4', w / 2, h / 2 + 5, 96, '#a58a4c', w - 10); age(p, w, h, 37, 2.2, true) },
  boat: (p, w, h) => { say(p, 'LIFEBOAT 2 OF 1', w / 2, h / 2 + 2, 52, '#3a2f20', w - 8); age(p, w, h, 41, 1, true) },
  spares: (p, w, h) => { say(p, 'SPARES', w / 2, h / 2 + 3, 58, PALE, w - 10); age(p, w, h, 43, 0.8, true) },
  bobs: (p, w, h) => { say(p, 'MORE BOBS', w / 2, h / 2 + 3, 58, PALE, w - 10); age(p, w, h, 47, 0.8, true) },
  press: (p, w, h) => { p.fillStyle = '#b98f2b'; p.fillRect(0, 0, w, h); say(p, 'IT COMES DOWN', w / 2, 32, 40, '#1d1a12', w - 14); say(p, 'that is all it does', w / 2, 67, 27, '#4a2a1c', w - 20, MARKER, -0.02); age(p, w, h, 53, 1.4) },
  inhere: (p, w, h) => { p.fillStyle = '#7c2f22'; p.fillRect(0, 0, w, h); p.strokeStyle = PALE; p.lineWidth = 4; p.strokeRect(6, 6, w - 12, h - 12); say(p, 'IN HERE', w / 2, h / 2 + 3, 56, PALE, w - 30); age(p, w, h, 59, 1.4) },
  lane: (p, w, h) => { p.fillStyle = '#4d5a4a'; p.fillRect(0, 0, w, h); say(p, 'THROW THINGS', w / 2, 32, 42, PALE, w - 14); say(p, 'they do not mind', w / 2, 67, 27, '#d8c27a', w - 20, MARKER, 0.02); age(p, w, h, 61, 1.4) },
  stuck: (p, w, h) => { p.fillStyle = '#b98f2b'; p.fillRect(0, 0, w, h); p.strokeStyle = '#1d1a12'; p.lineWidth = 6; p.strokeRect(8, 8, w - 16, h - 16); say(p, 'DOOR IS STUCK', w / 2, 46, 46, '#1d1a12', w - 36); say(p, 'SPACE IS ON THE', w / 2, 90, 32, '#1d1a12', w - 50, PLAIN); say(p, 'OTHER SIDE OF IT', w / 2, 122, 32, '#1d1a12', w - 50, PLAIN); age(p, w, h, 67, 1.4) },
  days: (p, w, h) => { p.fillStyle = '#d3cbae'; p.fillRect(0, 0, w, h); p.fillStyle = '#4d5a4a'; p.fillRect(0, 0, w, 38); say(p, 'THE BAY 4 RECORD', w / 2, 20, 27, PALE, w - 16); say(p, 'DAYS SINCE SOMEBODY DIED', w / 2, 54, 18, '#2c2a20', w - 16, PLAIN); p.fillStyle = '#23211a'; p.fillRect(62, 68, 84, 70); say(p, '0', w / 2, 105, 72, '#e0d6b8', 80); age(p, w, h, 71, 1) },
  rules: (p, w, h) => { paper(p, w, h, '#cfc6a6'); say(p, 'HOUSE RULES', w / 2, 30, 32, '#7c2f22', w - 30); ['1. there is a line', '2. mind the line', '3. no crying', '4. Bob has had enough', '5. see 2'].forEach((l, i) => say(p, l, w / 2, 72 + i * 34, 23, '#2c2a24', w - 26, MARKER, (i % 2 ? 1 : -1) * 0.015)); age(p, w, h, 73, 0.6) },
  bob: (p, w, h) => { paper(p, w, h, '#dbd4bd'); say(p, 'LOST', w / 2, 28, 34, '#2c2a24', w - 30); p.fillStyle = '#9b9078'; p.fillRect(26, 48, w - 52, 92); p.fillStyle = '#c9ab74'; p.beginPath(); p.arc(w / 2, 84, 22, 0, 7); p.fill(); p.fillRect(w / 2 - 28, 106, 56, 34); p.strokeStyle = '#33291a'; p.lineWidth = 3; for (const x of [-9, 9]) { p.beginPath(); p.moveTo(w / 2 + x - 5, 76); p.lineTo(w / 2 + x + 5, 86); p.moveTo(w / 2 + x + 5, 76); p.lineTo(w / 2 + x - 5, 86); p.stroke() } say(p, "BOB'S LEFT ARM", w / 2, 158, 20, '#2c2a24', w - 24, PLAIN); say(p, 'ask Bob', w / 2, 181, 20, '#7c2f22', w - 30, MARKER); age(p, w, h, 79, 0.6) },
  up: (p, w, h) => { p.fillStyle = '#c9bd98'; p.beginPath(); p.moveTo(w / 2, 10); p.lineTo(w - 26, 92); p.lineTo(w / 2 + 30, 92); p.lineTo(w / 2 + 30, 126); p.lineTo(w / 2 - 30, 126); p.lineTo(w / 2 - 30, 92); p.lineTo(26, 92); p.fill(); say(p, 'UP', w / 2, 166, 74, '#c9bd98', w - 40); age(p, w, h, 83, 3, true) },
  fridge: (p, w, h) => { paper(p, w, h, '#d8cf9a'); say(p, 'NOT YOURS', w / 2, 34, 28, '#2c2a24', w - 26, MARKER, -0.03); say(p, '(it moved)', w / 2, 64, 21, '#7c2f22', w - 40, MARKER, 0.02) },
  rug: (p, w, h) => { const r = dice(89); p.fillStyle = '#4a2720'; p.fillRect(8, 8, w - 16, h - 16); p.strokeStyle = '#8a7048'; p.lineWidth = 7; p.strokeRect(24, 24, w - 48, h - 48); p.strokeStyle = '#28332f'; p.lineWidth = 16; p.strokeRect(44, 44, w - 88, h - 88); for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = 84 + i * (w - 168) / 8, y = 84 + j * (h - 168) / 4; p.fillStyle = (i + j) % 2 ? '#82603a' : '#2f423c'; p.beginPath(); p.moveTo(x, y - 17); p.lineTo(x + 19, y); p.lineTo(x, y + 17); p.lineTo(x - 19, y); p.fill(); p.fillStyle = '#a08e66'; p.fillRect(x - 4, y - 4, 8, 8) } for (let y = 8; y < h - 8; y += 4) { p.fillStyle = `rgba(20,10,6,${0.05 + r() * 0.12})`; p.fillRect(8, y, w - 16, 2) } for (const x of [0, w - 9]) for (let y = 12; y < h - 12; y += 7) { p.fillStyle = '#968664'; p.fillRect(x + r() * 3, y, 8, 2) } for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 14 + r() * 46, g = p.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(20,14,8,0.5)'); g.addColorStop(1, 'rgba(20,14,8,0)'); p.fillStyle = g; p.fillRect(Math.max(8, x - q), Math.max(8, y - q), Math.min(q * 2, w - 8 - Math.max(8, x - q)), Math.min(q * 2, h - 8 - Math.max(8, y - q))) } age(p, w, h, 97, 0.5) },
  blood: (p, w, h) => spill(p, w, h, 5, either(['rgba(46,13,8,0.8)', 'rgba(28,8,6,0.55)'], ['rgba(9,20,66,0.8)', 'rgba(5,10,36,0.55)']), 0.27), oil: (p, w, h) => spill(p, w, h, 8, ['rgba(14,13,10,0.72)', 'rgba(8,8,7,0.6)'], 0.16),
  scorch: (p, w, h) => { const r = dice(101), g = p.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, h / 2); g.addColorStop(0, 'rgba(6,5,4,0.85)'); g.addColorStop(0.45, 'rgba(10,8,6,0.55)'); g.addColorStop(1, 'rgba(12,10,8,0)'); p.fillStyle = g; p.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = h * (0.26 + r() * 0.22); p.strokeStyle = `rgba(8,7,5,${0.2 + r() * 0.35})`; p.lineWidth = 1 + r() * 4; p.beginPath(); p.moveTo(w / 2 + Math.cos(a) * 16, h / 2 + Math.sin(a) * 16); p.lineTo(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d); p.stroke() } },
  cards: () => {},
}
export const signSheet = (): CanvasTexture => sheet(WIDE, TALL, pen => { for (const [id, [x, y, w, h]] of Object.entries(PLACES) as [SandSign, readonly number[]][]) { pen.save(); pen.translate(x, y); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip(); DRAW[id](pen, w, h); pen.restore() } }, false, true)

/** A few metres of the line itself: two coats, a good few years of being walked across, and one of being dragged across */
export const lineSheet = (): CanvasTexture => sheet(1024, 128, pen => {
  pen.fillStyle = '#c4982e'; pen.fillRect(0, 10, 1024, 92); pen.fillStyle = '#1f1c14'; for (let x = -128; x < 1152; x += 64) { pen.beginPath(); pen.moveTo(x, 102); pen.lineTo(x + 32, 102); pen.lineTo(x + 124, 10); pen.lineTo(x + 92, 10); pen.fill() }
  // Red, nearest to whatever it is about
  pen.fillStyle = '#9c3322'; pen.fillRect(0, 0, 1024, 12); pen.fillStyle = '#d6cba6'; pen.fillRect(0, 106, 1024, 7)
  const r = dice(7); pen.save(); pen.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 900; i++) { const s = 1 + r() ** 4 * 16, x = r() * 1024; pen.fillStyle = `rgba(0,0,0,${0.35 + r() * 0.65})`; for (const o of [0, -1024]) pen.fillRect(x + o, r() * 128, s, 1 + r() * s * 0.5) }
  for (let i = 0; i < 26; i++) { const x = r() * 1024, w = 5 + r() * 26; pen.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.4})`; pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + w, 0); pen.lineTo(x + w + (r() - 0.5) * 50, 128); pen.lineTo(x + (r() - 0.5) * 50, 128); pen.fill() } pen.restore()
}, true)

/** A coat of paint, in no colour at all, that has been leant on, dripped down, chipped and gone over once since */
export const paintSheet = (): CanvasTexture => sheet(256, 256, pen => {
  const r = dice(131), all = (x: number, y: number, put: (x: number, y: number) => void) => { for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) put(x + a, y + b) }; pen.fillStyle = '#d6d7d2'; pen.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 60; i++) { const q = 8 + r() * 34, k = 0.05 + r() * 0.1, dark = r() < 0.62; all(r() * 256, r() * 256, (x, y) => { if (x < -q || x > 256 + q || y < -q || y > 256 + q) return; const g = pen.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, dark ? `rgba(40,30,18,${k})` : `rgba(255,250,235,${k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - q, y - q, q * 2, q * 2) }) }
  for (let i = 0; i < 34; i++) { const x = Math.floor(r() * 256), y = r() * 256, l = 14 + r() * 60, w = 1 + Math.floor(r() * 3), g = pen.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(96,54,26,${0.18 + r() * 0.3})`); g.addColorStop(1, 'rgba(96,54,26,0)'); pen.fillStyle = g; pen.fillRect(x, y, w, l) }
  // Down to the primer, and in places past it
  for (let i = 0; i < 190; i++) { const s = 1 + Math.floor(r() ** 5 * 5), x = Math.floor(r() * 256), y = Math.floor(r() * 256); pen.fillStyle = r() < 0.55 ? `rgba(74,42,22,${0.35 + r() * 0.4})` : r() < 0.5 ? `rgba(30,26,20,${0.3 + r() * 0.4})` : `rgba(250,246,232,${0.3 + r() * 0.4})`; pen.fillRect(x, y, s, Math.max(1, s - 1 + Math.floor(r() * 2))) }
  for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256, a = (r() - 0.5) * 1.2 + (r() < 0.3 ? 1.5 : 0), l = 6 + r() * 34; pen.strokeStyle = r() < 0.5 ? `rgba(255,250,238,${0.16 + r() * 0.2})` : `rgba(26,20,12,${0.2 + r() * 0.25})`; pen.lineWidth = 0.6 + r(); pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); pen.stroke() }
})
