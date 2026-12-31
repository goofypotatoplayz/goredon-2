import { dice, sheet } from './cargoTextures'
import { either } from './fleshTone'
import { MANOR_PICTURES, type ManorPicture } from './manor'
import { LABEL_FONT, MARKER, STENCIL } from './mallSheets'

/** Everything on the walls of the manor that is not wall, painted on the one sheet: a big window, three tall ones, and what people have written */
const SIZE = 1024, HIGH = 912
/** Six portraits, and all of them are of him. He stood there himself for every one: public/models/abaddon.glb, lit and dressed for the occasion and then gone over in oils. */
export const PORTRAITS = ['him', 'before', 'mother', 'cook', 'dog', 'nobody'] as const
export const PORTRAIT_SHEET = '/textures/btm/abaddon-portraits.webp'
type Portrait = typeof PORTRAITS[number]
type Drawn = Exclude<ManorPicture, Portrait>
export const isPortrait = (id: ManorPicture): id is Portrait => (PORTRAITS as readonly ManorPicture[]).includes(id)
const CELLS: Record<Drawn, readonly [x: number, y: number, w: number, h: number]> = {
  fall: [0, 0, 512, 336], saint: [512, 0, 170, 400], sinner: [682, 0, 170, 400], eye: [852, 0, 170, 400],
  motto: [0, 628, 340, 170], rope: [342, 628, 256, 128], gate: [600, 628, 256, 128], hush: [342, 760, 256, 128], lies: [600, 760, 256, 128], scratch: [0, 802, 220, 110],
}
/** Left, right, bottom, top, on whichever sheet it is on */
export function pictureAt(id: ManorPicture): readonly [number, number, number, number] {
  if (isPortrait(id)) { const n = PORTRAITS.indexOf(id), i = n % 3, row = 1 - Math.floor(n / 3), e = 0.002; return [i / 3 + e, (i + 1) / 3 - e, row / 2 + e, (row + 1) / 2 - e] }
  const [x, y, w, h] = CELLS[id], e = 1; return [(x + e) / SIZE, (x + w - e) / SIZE, 1 - (y + h - e) / HIGH, 1 - (y + e) / HIGH] }
type Ink = CanvasRenderingContext2D
type P = readonly [number, number]
const blood = either('#7a1420', '#23366e')

// ---- Glass ---------------------------------------------------------------------------------------
/** One piece of it, with the lead round the outside. No two bits of the same colour ever came out the same. */
function bit(pen: Ink, points: readonly P[], colour: string, r: () => number, lead = 4) {
  pen.beginPath(); points.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y)); pen.closePath(); pen.fillStyle = colour; pen.fill(); pen.save(); pen.clip(); const [cx, cy] = points[0]; for (let i = 0; i < 5; i++) { pen.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,10'},${0.05 + r() * 0.12})`; pen.beginPath(); pen.ellipse(cx + (r() - 0.5) * 90, cy + (r() - 0.5) * 90, 10 + r() * 50, 5 + r() * 24, r() * 3, 0, 7); pen.fill() } pen.restore(); pen.strokeStyle = '#08070a'; pen.lineWidth = lead; pen.lineJoin = 'round'; pen.stroke()
}
/** All of a rectangle, in pieces, in whatever colours it is given */
function field(pen: Ink, w: number, h: number, across: number, down: number, colours: (x: number, y: number) => string, r: () => number, lead = 3.5) {
  const at: P[][] = Array.from({ length: down + 1 }, (_, j) => Array.from({ length: across + 1 }, (_, i): P => [i * w / across + (i && i < across ? (r() - 0.5) * w / across * 0.55 : 0), j * h / down + (j && j < down ? (r() - 0.5) * h / down * 0.55 : 0)]))
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = at[j][i], b = at[j][i + 1], c = at[j + 1][i + 1], d = at[j + 1][i], tint = () => colours((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); if (r() < 0.5) { bit(pen, [a, b, c], tint(), r, lead); bit(pen, [a, c, d], tint(), r, lead) } else { bit(pen, [a, b, d], tint(), r, lead); bit(pen, [b, c, d], tint(), r, lead) } }
}
const pick = (r: () => number, of: readonly string[]) => of[Math.floor(r() * of.length)]
const wing = (pen: Ink, x: number, y: number, side: number, k: number, colours: readonly string[], r: () => number, droop = 0) => { for (let i = 0; i < 8; i++) { const a = -1.25 + i * 0.27 + droop, long = (118 - i * 8) * k, b = a + 0.2, tip: P = [x + side * Math.cos(a) * long, y + Math.sin(a) * long]; bit(pen, [[x, y], [x + side * Math.cos(a) * long * 0.7, y + Math.sin(a) * long * 0.62], tip, [x + side * Math.cos(b) * long * 0.84, y + Math.sin(b) * long * 0.9]], pick(r, colours), r, 2.6) } }
/** The whole story, seven metres across, and what it cost to have it put in */
function fall(pen: Ink, w: number, h: number) {
  const r = dice(4111), cx = w / 2; field(pen, w, h, 13, 8, (x, y) => { const d = Math.hypot(x - cx, (y - 40) * 1.2) / h; return d < 0.42 ? pick(r, ['#ffe49a', '#ffd06a', '#fff0c4']) : y > h * 0.74 ? pick(r, ['#a3161e', '#d8431c', '#6e0c1a', '#e8801c']) : d < 0.75 ? pick(r, ['#5a86d8', '#7aa8e8', '#3f62b8']) : pick(r, ['#1c2a6e', '#2a1c5a', '#22408a', '#3a2470']) }, r)
  // Light, from somewhere he is not going back to
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + i * 0.1); bit(pen, [[cx - 5, 0], [cx + Math.cos(a) * 210 - 9, Math.sin(a) * 150], [cx + Math.cos(a) * 210 + 9, Math.sin(a) * 150]], i % 2 ? '#fff4d0' : '#ffd878', r, 2) }
  const x = cx, y = 176; wing(pen, x - 8, y - 6, -1, 1.12, ['#f4f0e4', '#d8d2c4', '#a8a0a8'], r); wing(pen, x + 8, y - 6, 1, 1.12, ['#4a4252', '#2a2432', '#6a5a62'], r, 0.35)
  bit(pen, [[x - 26, y - 22], [x + 26, y - 22], [x + 34, y + 40], [x + 14, y + 108], [x - 22, y + 96], [x - 36, y + 36]], '#f0e8d4', r); bit(pen, [[x - 8, y - 20], [x + 14, y - 20], [x + 22, y + 90], [x - 6, y + 96]], blood, r, 3); bit(pen, [[x + 26, y - 18], [x + 82, y + 34], [x + 74, y + 44], [x + 20, y + 6]], '#d8b088', r, 3); bit(pen, [[x - 26, y - 18], [x - 74, y - 66], [x - 64, y - 74], [x - 18, y - 30]], '#d8b088', r, 3)
  pen.fillStyle = '#e8e0c8'; pen.beginPath(); pen.ellipse(x + 3, y - 44, 18, 22, 0.24, 0, 7); pen.fill(); pen.strokeStyle = '#08070a'; pen.lineWidth = 3.5; pen.stroke(); pen.fillStyle = '#120a10'; for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(x + 3 + s * 7, y - 44, 4.4, 5.6, 0, 0, 7); pen.fill() }
  pen.lineWidth = 9; pen.strokeStyle = '#08070a'; pen.beginPath(); pen.ellipse(x + 10, y - 76, 28, 9, 0.35, 0.4, 5.6); pen.stroke(); pen.lineWidth = 5; pen.strokeStyle = '#ffcf4a'; pen.stroke()
  // And the crack, which has always been there. A little hole at the middle of it, for looking through, or for smoke.
  const hx = w * 0.66, hy = h * 0.52; for (let i = 0; i < 13; i++) { let a = i * 0.483 + r() * 0.3, px = hx, py = hy; pen.beginPath(); pen.moveTo(px, py); const n = 3 + Math.floor(r() * 5); for (let k = 0; k < n; k++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * (18 + r() * 28); py += Math.sin(a) * (14 + r() * 22); pen.lineTo(px, py) } pen.strokeStyle = 'rgba(4,4,8,0.95)'; pen.lineWidth = 3.4; pen.stroke(); pen.strokeStyle = 'rgba(240,250,255,0.75)'; pen.lineWidth = 1.1; pen.stroke() }
  bit(pen, [[hx - 13, hy - 7], [hx + 3, hy - 16], [hx + 15, hy + 2], [hx + 4, hy + 15], [hx - 11, hy + 9]], '#050408', r, 1.5); frame(pen, w, h)
}
function frame(pen: Ink, w: number, h: number) { pen.strokeStyle = '#08070a'; pen.lineWidth = 12; pen.strokeRect(0, 0, w, h); pen.lineWidth = 3; for (let y = h / 5; y < h - 4; y += h / 5) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(w, y); pen.stroke() } }
function lancet(which: 'saint' | 'sinner' | 'eye') { return (pen: Ink, w: number, h: number) => {
  const r = dice(which === 'saint' ? 71 : which === 'sinner' ? 503 : 977), cx = w / 2, sky = which === 'saint' ? ['#1c3c9a', '#2c62c8', '#4a8ae0', '#16286e'] : which === 'sinner' ? ['#8e1218', '#c4281c', '#5a0c16', '#de5a1c'] : ['#4a2288', '#6a36b4', '#2c1660', '#8e4ac8']; field(pen, w, h, 4, 10, () => pick(r, sky), r, 3)
  if (which === 'eye') { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; bit(pen, [[cx, h * 0.42], [cx + Math.cos(a - 0.16) * 74, h * 0.42 + Math.sin(a - 0.16) * 92], [cx + Math.cos(a + 0.16) * 74, h * 0.42 + Math.sin(a + 0.16) * 92]], i % 2 ? '#ffd46a' : '#e89a2a', r, 2.4) } pen.fillStyle = '#f4ecd8'; pen.strokeStyle = '#08070a'; pen.lineWidth = 5; pen.beginPath(); pen.ellipse(cx, h * 0.42, 50, 30, 0, 0, 7); pen.fill(); pen.stroke(); pen.fillStyle = '#a3161e'; pen.beginPath(); pen.arc(cx, h * 0.42, 22, 0, 7); pen.fill(); pen.stroke(); pen.fillStyle = '#050408'; pen.beginPath(); pen.ellipse(cx, h * 0.42, 6, 18, 0, 0, 7); pen.fill(); frame(pen, w, h); return }
  const robe = which === 'saint' ? ['#f0ead8', '#d4ccb8'] : ['#3a2a34', '#54343c']; wing(pen, cx - 10, h * 0.36, -1, 0.62, which === 'saint' ? ['#fff4d8', '#e8d49a'] : ['#2a1c24', '#4a2a30'], r); wing(pen, cx + 10, h * 0.36, 1, 0.62, which === 'saint' ? ['#fff4d8', '#e8d49a'] : ['#2a1c24', '#4a2a30'], r); bit(pen, [[cx - 24, h * 0.32], [cx, h * 0.3], [cx, h * 0.86], [cx - 46, h * 0.86]], robe[0], r); bit(pen, [[cx, h * 0.3], [cx + 24, h * 0.32], [cx + 46, h * 0.86], [cx, h * 0.86]], robe[1], r); bit(pen, [[cx - 7, h * 0.32], [cx + 7, h * 0.32], [cx + 11, h * 0.86], [cx - 11, h * 0.86]], which === 'saint' ? '#d8a83a' : blood, r, 3)
  pen.fillStyle = which === 'saint' ? '#e8c49a' : '#d8d0b8'; pen.strokeStyle = '#08070a'; pen.lineWidth = 4; pen.beginPath(); pen.ellipse(cx, h * 0.25, 17, 21, 0, 0, 7); pen.fill(); pen.stroke(); pen.strokeStyle = '#08070a'; pen.lineWidth = 9; pen.beginPath(); pen.arc(cx, h * 0.245, 31, which === 'saint' ? 0 : 0.7, which === 'saint' ? 7 : 5.4); pen.stroke(); pen.strokeStyle = '#ffd05a'; pen.lineWidth = 5; pen.stroke()
  pen.fillStyle = '#120a10'; for (const s of [-1, 1]) { pen.beginPath(); if (which === 'saint') pen.rect(cx + s * 7 - 4, h * 0.248, 8, 2); else pen.ellipse(cx + s * 7, h * 0.248, 4.5, 6, 0, 0, 7); pen.fill() } frame(pen, w, h)
} }

// ---- Everything on the one sheet ------------------------------------------------------------------
const DRAWN: Record<Drawn, (pen: Ink, w: number, h: number) => void> = {
  fall, saint: lancet('saint'), sinner: lancet('sinner'), eye: lancet('eye'),
  motto: (pen, w, h) => { pen.fillStyle = '#2a1a1c'; pen.fillRect(0, h * 0.2, w, h * 0.6); pen.strokeStyle = '#a5823c'; pen.lineWidth = 7; pen.strokeRect(6, h * 0.2 + 5, w - 12, h * 0.6 - 10); pen.fillStyle = '#d8b04a'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `40px ${STENCIL}`; pen.fillText('ABADDON', w / 2, h * 0.41); pen.font = `600 21px ${LABEL_FONT}`; pen.fillText('NOBODY ASKED YOU TO COME IN', w / 2, h * 0.65) },
  rope: (pen, w, h) => note(pen, w, h, ['PULL FOR DINNER.', 'THEY ALL COME.']), gate: (pen, w, h) => note(pen, w, h, ['PULL CHAIN.', 'STAND BACK. FOUR SECONDS.']), hush: (pen, w, h) => note(pen, w, h, ['QUIET', 'THE ORGANIST IS UPSTAIRS']),
  lies: (pen, w, h) => { pen.fillStyle = '#d8ccae'; pen.textAlign = 'center'; pen.font = `37px ${MARKER}`; pen.fillText('it is NOT a book', w / 2, 50, w - 10); pen.font = `25px ${MARKER}`; pen.fillText('the red one. pull it', w / 2, 92, w - 20) },
  scratch: (pen, w, h) => { pen.lineCap = 'round'; for (const [tint, off] of [['#120d0b', 0], ['#b8a88a', 2.4]] as const) for (let i = 0; i < 4; i++) { pen.strokeStyle = tint; pen.lineWidth = off ? 1.4 : 5; pen.beginPath(); pen.moveTo(20 + i * 12, 16 + i * 17 + off); pen.bezierCurveTo(w * 0.35, 6 + i * 22 + off, w * 0.6, 30 + i * 17 + off, w - 30 + i * 5, 14 + i * 24 + off); pen.stroke() } },
}
function note(pen: Ink, w: number, h: number, [big, small]: readonly [string, string]) { pen.fillStyle = '#cdbf9a'; pen.fillRect(10, 14, w - 20, h - 28); pen.fillStyle = 'rgba(90,60,20,0.2)'; pen.beginPath(); pen.arc(w * 0.8, h * 0.66, 26, 0, 7); pen.fill(); pen.strokeStyle = '#5a4226'; pen.lineWidth = 4; pen.strokeRect(17, 21, w - 34, h - 42); pen.fillStyle = '#2a1a12'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `32px ${STENCIL}`; pen.fillText(big, w / 2, h * 0.42, w - 50); pen.font = `600 19px ${LABEL_FONT}`; pen.fillText(small, w / 2, h * 0.68, w - 50) }
export const pictures = () => sheet(SIZE, HIGH, pen => { for (const id of MANOR_PICTURES) { if (isPortrait(id)) continue; const [x, y, w, h] = CELLS[id]; pen.save(); pen.translate(x, y); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip(); DRAWN[id](pen, w, h); pen.restore() } }, false, true)
