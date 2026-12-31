import type { Cutter } from './arcadeKit'
import { LAB_PICTURES, type LabPicture } from './laboratory'
import { Pix } from './pixels'
import { dice } from './cargoTextures'
import { either } from './fleshTone'

type V = readonly [number, number, number]
/** What is left of a white coat, on somebody sat down with one knee up (`skeleton`, in ./arcadeKit). It was a good coat. */
export function labCoat(c: Cutter) {
  const WHITE = '#e6e2d2', DIRTY = '#cfc9b2', GREY = '#aaa48e', BLOOD = either('#5a2a1e', '#1d2c5e'), TEA = '#8a744c', piece = (points: readonly V[], tint: string) => c.plate('flat', points, tint, () => [0, 0])
  // Down his back, from the collar to the floor, with bites out of the bottom of it
  piece([[-0.2, 0.61, -0.09], [0.2, 0.61, -0.09], [0.21, 0.36, -0.125], [-0.21, 0.36, -0.125]], DIRTY); piece([[-0.21, 0.36, -0.125], [0.21, 0.36, -0.125], [0.235, 0.12, -0.15], [0.1, 0.1, -0.15], [0.06, 0.02, -0.16], [-0.04, 0.09, -0.15], [-0.12, 0.012, -0.18], [-0.24, 0.05, -0.15]], GREY)
  // Each side of the front, hanging open so you can see what he is made of
  piece([[-0.215, 0.62, -0.06], [-0.18, 0.6, 0.09], [-0.19, 0.35, 0.13], [-0.225, 0.34, 0.03]], WHITE); piece([[-0.18, 0.6, 0.09], [-0.055, 0.585, 0.142], [-0.035, 0.44, 0.156], [-0.075, 0.38, 0.162], [-0.05, 0.33, 0.165], [-0.19, 0.35, 0.13]], WHITE); piece([[-0.225, 0.34, 0.03], [-0.19, 0.35, 0.13], [-0.05, 0.33, 0.165], [-0.085, 0.24, 0.18], [-0.07, 0.15, 0.185], [-0.15, 0.19, 0.175], [-0.19, 0.1, 0.155], [-0.24, 0.14, 0.04]], DIRTY); piece([[-0.21, 0.62, -0.09], [-0.215, 0.34, -0.12], [-0.215, 0.34, 0.03], [-0.21, 0.62, -0.02]], GREY); piece([[-0.215, 0.34, -0.12], [-0.24, 0.07, -0.15], [-0.235, 0.14, 0.04], [-0.215, 0.34, 0.03]], GREY)
  piece([[0.09, 0.6, 0.135], [0.215, 0.62, -0.06], [0.225, 0.34, 0.03], [0.17, 0.33, 0.14], [0.1, 0.42, 0.155]], WHITE); piece([[0.17, 0.33, 0.14], [0.225, 0.34, 0.03], [0.24, 0.12, 0.05], [0.2, 0.2, 0.14]], DIRTY); piece([[0.21, 0.62, -0.02], [0.215, 0.34, 0.03], [0.215, 0.34, -0.12], [0.21, 0.62, -0.09]], GREY); piece([[0.215, 0.34, 0.03], [0.235, 0.16, 0.05], [0.235, 0.1, -0.15], [0.215, 0.34, -0.12]], GREY)
  // Collar, turned up on one side
  piece([[-0.2, 0.615, -0.08], [-0.05, 0.66, -0.085], [-0.045, 0.72, -0.07], [-0.17, 0.69, -0.05]], WHITE); piece([[-0.05, 0.66, -0.085], [0.18, 0.62, -0.08], [0.16, 0.66, -0.075], [-0.045, 0.72, -0.07]], WHITE); piece([[-0.17, 0.69, -0.05], [-0.09, 0.6, 0.12], [-0.05, 0.5, 0.135], [-0.13, 0.545, 0.12]], WHITE); piece([[0.16, 0.655, -0.05], [0.13, 0.54, 0.12], [0.06, 0.48, 0.14], [0.09, 0.6, 0.125]], WHITE)
  // Over his shoulders, and as far down each arm as it still goes
  const sleeve = (points: readonly V[], r: number, tints: readonly string[]) => { for (let i = 1; i < points.length; i++) c.rod('flat', points[i - 1], points[i], r * (1 + i * 0.06), tints[(i - 1) % tints.length], 6, r * (1.1 + i * 0.07), false) }
  sleeve([[-0.17, 0.62, -0.02], [-0.225, 0.52, 0], [-0.262, 0.36, 0.028]], 0.052, [WHITE, DIRTY]); sleeve([[0.17, 0.62, -0.02], [0.24, 0.55, 0.07], [0.3, 0.475, 0.19]], 0.052, [WHITE, DIRTY]); sleeve([[0.3, 0.48, 0.2], [0.275, 0.59, 0.285]], 0.05, [DIRTY]); for (let i = 0; i < 4; i++) { const a = i * 1.6; piece([[-0.262 + Math.sin(a) * 0.055, 0.37, 0.028 + Math.cos(a) * 0.055], [-0.262 + Math.sin(a + 0.7) * 0.055, 0.37, 0.028 + Math.cos(a + 0.7) * 0.055], [-0.268 + Math.sin(a + 0.3) * 0.07, 0.26 - i % 2 * 0.04, 0.034 + Math.cos(a + 0.3) * 0.07]], i % 2 ? GREY : WHITE) }
  // What is left of the skirt of it: over one thigh, and on the floor all round him
  piece([[-0.24, 0.13, 0.03], [-0.05, 0.135, 0.04], [-0.07, 0.135, 0.34], [-0.13, 0.13, 0.26], [-0.2, 0.125, 0.4], [-0.225, 0.07, 0.3]], WHITE); piece([[-0.24, 0.13, 0.03], [-0.225, 0.07, 0.3], [-0.33, 0.012, 0.27], [-0.38, 0.012, 0.02], [-0.29, 0.02, -0.16]], DIRTY); piece([[0.235, 0.15, 0.03], [0.24, 0.05, -0.15], [0.37, 0.012, -0.2], [0.42, 0.012, 0.02], [0.33, 0.014, 0.1], [0.36, 0.012, 0.22], [0.27, 0.05, 0.12]], DIRTY); piece([[-0.24, 0.05, -0.15], [-0.12, 0.012, -0.18], [-0.06, 0.012, -0.31], [-0.2, 0.012, -0.27], [-0.32, 0.012, -0.33]], GREY)
  // A pocket with two pens and a thermometer in it, his pass, and whoever's that is down the front
  piece([[-0.165, 0.53, 0.105], [-0.085, 0.525, 0.141], [-0.085, 0.45, 0.156], [-0.17, 0.45, 0.12]], DIRTY); for (const [i, tint] of ['#26418f', '#8e2a1c', '#c9c4b0'].entries()) c.rod('flat', [-0.15 + i * 0.02, 0.47, 0.122 + i * 0.01], [-0.149 + i * 0.02, 0.565, 0.116 + i * 0.01], 0.0055, tint, 4)
  c.box('flat', [0.062, 0.085, 0.006], [0.162, 0.43, 0.135], '#cfc8a8', [0.05, 0.75, 0.12]).box('flat', [0.03, 0.036, 0.008], [0.163, 0.443, 0.136], '#6b5a48', [0.05, 0.75, 0.12]).box('flat', [0.05, 0.007, 0.008], [0.162, 0.405, 0.136], '#8e2a1c', [0.05, 0.75, 0.12])
  piece([[-0.15, 0.4, 0.133], [-0.09, 0.42, 0.158], [-0.08, 0.33, 0.169], [-0.11, 0.21, 0.186], [-0.13, 0.29, 0.168], [-0.165, 0.25, 0.158]], BLOOD); piece([[-0.17, 0.139, 0.12], [-0.09, 0.14, 0.14], [-0.1, 0.139, 0.25], [-0.16, 0.136, 0.22]], TEA); piece([[0.02, 0.5, -0.111], [-0.12, 0.47, -0.115], [-0.09, 0.3, -0.135], [0.03, 0.26, -0.139]], BLOOD)
}

// ---- Stencilled, stuck up, and smeared -----------------------------------------------------------
const COLUMNS = 4, W = 64, H = 26, ROWS = 5, MARK = 64, WIDE = COLUMNS * W, TALL = ROWS * H + MARK
/** Where one is on the sheet */
export function labPictureAt(id: LabPicture): readonly [number, number, number, number] { const i = LAB_PICTURES.indexOf(id), x = i % COLUMNS * W, sign = i < COLUMNS * ROWS, y = sign ? Math.floor(i / COLUMNS) * H : ROWS * H, h = sign ? H : MARK; return [x / WIDE, (x + W) / WIDE, 1 - (y + h) / TALL, 1 - y / TALL] }
export function labPictures() {
  const p = new Pix(WIDE, TALL), at = (id: LabPicture) => { const i = LAB_PICTURES.indexOf(id), sign = i < COLUMNS * ROWS; return p.cell(i % COLUMNS * W, sign ? Math.floor(i / COLUMNS) * H : ROWS * H, W, sign ? H : MARK) }
  const board = (id: LabPicture, back: string, ink: string, lines: readonly string[], small = false) => { at(id).rect(0, 0, W, H, back).frame(0, 0, W, H, ink).dot(2, 2, '#4a463a').dot(W - 3, 2, '#4a463a').dot(2, H - 3, '#4a463a').dot(W - 3, H - 3, '#4a463a'); const gap = small ? 9 : 10, top = Math.round(H / 2 - lines.length * gap / 2 + 1); lines.forEach((l, i) => p.text(W / 2, top + i * gap, l, ink, 1, true)); p.wear(id.length * 13 + 5, 0.12, '#5b5238', '#d9d2b4') }
  const bare = (id: LabPicture, ink: string, lines: readonly string[], scale = 1) => { at(id); lines.forEach((l, i) => p.text(W / 2, Math.round(H / 2 - lines.length * 5 * scale + i * 10 * scale + 1), l, ink, scale, true)); const r = dice(id.length * 7 + 9); for (let i = 0; i < 150; i++) p.dot(r() * W, r() * H, null) }
  bare('level', '#3a382f', ['LEVEL', '-4 LAB']); bare('subject', '#6e2418', ['SUBJECT', '09']); board('shut', '#b99a34', '#26231a', ['KEEP THIS', 'DOOR SHUT']); board('smoking', '#c4bfa8', '#8e2a1c', ['NO', 'SMOKING']); board('days', '#bdb79c', '#2c3a34', ['DAYS SINCE', 'LAST ONE 0']); board('exit', '#4b6a52', '#cfccae', ['WAY OUT', 'BRICKED UP'], true); board('mind', '#b99a34', '#26231a', ['STAND', 'CLEAR'])
  for (const [id, say] of [['cold', 'COLD ROOM'], ['surgery', 'SURGERY'], ['records', 'RECORDS'], ['cells', 'CELLS'], ['plant', 'PLANT'], ['control', 'CONTROL'], ['morgue', 'MORGUE'], ['chemistry', 'CHEMISTRY'], ['lockers', 'LOCKERS'], ['machines', 'MACHINES'], ['canteen', 'CANTEEN'], ['power', 'POWER'], ['w', 'STAFF']] as const) board(id, '#c0bba2', '#2f332c', [say])
  // Done in dots, and more of them towards the middle. Nothing here is ever half see-through.
  const wet = (id: LabPicture, seed: number, thick: (x: number, y: number) => number) => { at(id); const r = dice(seed); for (let y = 0; y < MARK; y++) for (let x = 0; x < MARK; x++) { const k = thick(x, y) + (r() - 0.5) * 0.42; if (k > 0.5) p.dot(x, y, k > 1.05 ? either('#2a0c08', '#081030') : k > 0.75 ? either('#3c120c', '#0c1846') : either('#4f1a10', '#12205c')) } }
  wet('smear', 5, (x, y) => { const lane = Math.max(...[14, 25, 34, 47].map((c, i) => 1 - Math.abs(x - c - Math.sin(y * 0.09 + i) * 3) / (3 + i % 3 * 2.2))); return lane * (0.6 + 0.6 * Math.sin(y * 0.05 + 0.4)) + (y < 4 || y > 60 ? -0.4 : 0) })
  wet('pool', 9, (x, y) => { const a = Math.atan2(y - 32, x - 32), d = Math.hypot(x - 32, y - 32); return 1.55 - d / (15 + 5 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 5)) })
  at('hands'); for (const [hx, hy, lean, long] of [[17, 18, -1, 20], [44, 26, 1, 30]] as const) { wet('hands', hx, (x, y) => Math.max(1.5 - Math.hypot((x - hx) / 7, (y - hy) / 8), ...[-6, -2, 2, 6].map((f, i) => { const t = (hy - y) / 15; return t < 0.3 || t > 0.95 + (i % 3) * 0.12 ? 0 : 1.35 - Math.abs(x - hx - f * (0.8 + t * 0.7)) / 1.7 }), y > hy && y < hy + long ? 0.9 - Math.abs(x - hx - lean * (y - hy) * 0.18) / 6 - (y - hy) / long * 0.5 : 0)) }
  at('claws'); { const r = dice(21); for (let i = 0; i < 4; i++) for (let y = 4 + i * 3; y < 58 - (3 - i) * 4; y++) { const x = 12 + i * 11 + y * 0.16 + Math.sin(y * 0.3 + i) * 0.8, w = 1 + Math.round(1.6 * Math.sin((y - 4) / 54 * Math.PI) + r() * 0.8); p.rect(x, y, w, 1, '#1d1c18').rect(x + w, y, 1, 1, '#cfcab2') } }
  return p
}
/** Wired glass that has been hit, and glass that has been hit harder, a dot at a time. How see-through it is comes last. */
export function glassPix(wired: boolean) {
  const N = 128, p = new Pix(N, N, '#9fb3a6'), r = dice(wired ? 91 : 97), see = new Uint8Array(N * N).fill(wired ? 66 : 30), at = (x: number, y: number) => ((Math.round(y) % N + N) % N) * N + (Math.round(x) % N + N) % N
  const put = (x: number, y: number, ink: string, a: number) => { const i = at(x, y); if (see[i] >= a) return; see[i] = a; p.dot(i % N, Math.floor(i / N), ink) }
  if (wired) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 16 === 0 || (x - y + N) % 16 === 0) put(x, y, '#3d433d', 190)
  // One dot wide, and fading as it gets away from whatever hit it
  const crack = (x: number, y: number, a: number, long: number, deep: number) => { for (let i = 0; i < long; i++) { put(x, y, '#d3dccf', Math.round(165 - 105 * i / long)); x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.34; if (deep && r() < 0.05) crack(x, y, a + (r() < 0.5 ? 0.8 : -0.8), long * 0.5, deep - 1) } }
  for (const [x, y, n, far] of wired ? [[44, 78, 7, 34]] : [[34, 52, 9, 44], [98, 92, 4, 24]] as const) { for (let i = 0; i < n; i++) crack(x, y, i / n * Math.PI * 2 + r() * 0.5, far * (0.5 + r() * 0.7), 2); for (const ring of [5, 11]) for (let k = 0; k < ring * 6; k++) { const a = k / (ring * 6) * Math.PI * 2; if (Math.sin(a * 3 + ring) > -0.2) put(x + Math.cos(a) * ring * 1.1, y + Math.sin(a) * ring * 0.9, '#c2ccbe', 95) } }
  // Hands, dust, and a tide mark
  for (let i = 0; i < 46; i++) { const x = r() * N, y = r() * N, w = 1 + r() * 5, h = 2 + r() * 13, a = 38 + r() * 34; for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) if (r() < 0.7) put(x + k, y + j, '#7c8370', a) }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (r() < (y - N + 22) / 26) put(x, y, '#6c7160', 105)
  for (let i = 0; i < see.length; i++) p.data[i * 4 + 3] = see[i]; return p
}
