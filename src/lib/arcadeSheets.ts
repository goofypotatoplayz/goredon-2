import { dice } from './cargoTextures'
import { Pix } from './pixels'

/**
 * Everything printed, painted or still glowing in the arcade, drawn a dot at a time and never any bigger than it was in 1986.
 * Three sorts: patterns that go on for ever, one sheet of what is on the machines, and one of what is stuck to the walls.
 */
export type Pattern = 'carpet' | 'wall' | 'tiles' | 'block' | 'checks' | 'white' | 'laminate' | 'flat' | 'ballpit' | /** Out in the wings */ 'swirl' | 'ply' | 'felt' | 'steel' | 'slab' | 'panel' | 'ribs' | 'crypt' | 'sky'
/** How many metres each of them covers before it starts again */
export const REPEATS: Record<Pattern, number> = { carpet: 2.4, wall: 2, tiles: 2.4, block: 1.6, checks: 1.6, white: 1.2, laminate: 1.2, flat: 0.6, ballpit: 1.3, swirl: 2.1, ply: 2.4, felt: 2.6, steel: 1.2, slab: 3.1, panel: 1.6, ribs: 1, crypt: 2.2, sky: 3 }
const PINK = '#ff4fa8', TEAL = '#3fe0d8', GOLD = '#ffd04a', VIOLET = '#7a4bd8', LIME = '#a6e84a', INKY = '#120c1c'

const PATTERNS: Record<Pattern, () => Pix> = {
  /** Black, so it would not show, with everything else on top so nobody would look */
  carpet() {
    const p = new Pix(96, 96, '#2b2046'), r = dice(86), at = (x: number, y: number) => [(x % 96 + 96) % 96, (y % 96 + 96) % 96] as const, put = (x: number, y: number, ink: string) => { const [a, b] = at(x, y); p.dot(a, b, ink) }
    for (let i = 0; i < 900; i++) put(r() * 96, r() * 96, r() < 0.5 ? '#352857' : '#21183a')
    // Zigzags, squiggles, rings and triangles, going off the edge and back on at the other
    for (const [x, y, ink] of [[8, 14, PINK], [58, 70, TEAL], [30, 84, GOLD]] as const) for (let i = 0; i < 26; i++) { const k = i % 8, up = k < 4 ? k : 8 - k; for (let t = 0; t < 2; t++) put(x + i, y + up + t, ink) }
    for (const [x, y, rad, ink] of [[70, 20, 8, TEAL], [18, 52, 7, VIOLET], [82, 48, 5, PINK]] as const) for (let k = 0; k < 70; k++) { const a = k / 70 * 6.283; put(Math.round(x + Math.cos(a) * rad), Math.round(y + Math.sin(a) * rad), ink); put(Math.round(x + Math.cos(a) * (rad - 1)), Math.round(y + Math.sin(a) * (rad - 1)), ink) }
    for (const [x, y, s, ink] of [[44, 34, 9, GOLD], [6, 76, 8, LIME], [88, 84, 7, VIOLET]] as const) for (let i = 0; i <= s; i++) { put(x + i, y + s, ink); put(x + i / 2, y + s - i, ink); put(x + s - i / 2, y + s - i, ink) }
    for (let n = 0; n < 34; n++) { const x = Math.floor(r() * 96), y = Math.floor(r() * 96), ink = [PINK, TEAL, GOLD, VIOLET, LIME][n % 5]; put(x, y, ink); put(x + 1, y, ink); put(x, y + 1, ink); put(x + 1, y + 1, ink) }
    for (let i = 0; i < 20; i++) { put(40 + i, 56 + Math.round(Math.sin(i * 0.8) * 3), LIME); put(40 + i, 57 + Math.round(Math.sin(i * 0.8) * 3), LIME) }
    // Thirty years of shoes, a few drinks, and gum
    for (let n = 0; n < 2600; n++) { const x = r() * 96, y = r() * 96; p.dot(x, y, '#1a1428', 0.25 + 0.35 * r()) }
    for (const [x, y, s] of [[24, 24, 9], [76, 66, 7]] as const) for (let k = 0; k < 160; k++) { const a = r() * 7, d = r() * s; const [u, v] = at(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7); p.dot(u, v, '#0c0910', 0.45) }
    for (let n = 0; n < 9; n++) { const x = Math.floor(r() * 95), y = Math.floor(r() * 95); p.rect(x, y, 2, 1, '#4b434a') }
    return p
  },
  /** Purple to about here, a stripe, and then paint that was meant to be black */
  wall() {
    const p = new Pix(64, 64, '#2a1c42'), r = dice(17)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (r() < 0.2) p.dot(x, y, r() < 0.6 ? '#231738' : '#33234f')
    for (let x = 0; x < 64; x += 16) p.rect(x, 0, 1, 64, '#1c1230')
    return p.wear(18, 0.12, '#140c20', '#4c3a68')
  },
  tiles() { const p = new Pix(64, 64, '#39343f'), r = dice(23); for (let i = 0; i < 700; i++) p.dot(r() * 64, r() * 64, r() < 0.6 ? '#2c2831' : '#494350'); for (const i of [0, 32]) p.rect(i, 0, 1, 64, '#17141b').rect(0, i, 64, 1, '#17141b').rect(i + 1, 0, 1, 64, '#4b4552').rect(0, i + 1, 64, 1, '#4b4552'); for (let k = 0; k < 220; k++) { const a = r() * 7, d = r() * 11; p.dot(46 + Math.cos(a) * d, 14 + Math.sin(a) * d, '#3a2a1c', 0.5) } return p },
  block() { const p = new Pix(64, 64, '#5a5550'), r = dice(31); for (let i = 0; i < 1500; i++) p.dot(r() * 64, r() * 64, r() < 0.6 ? '#4c4743' : '#6b655e'); for (let j = 0; j < 4; j++) { p.rect(0, j * 16, 64, 1, '#33302d'); for (let i = 0; i < 2; i++) p.rect((i * 32 + (j % 2) * 16) % 64, j * 16, 1, 16, '#33302d') } return p.wear(32, 0.1, '#221e1a', '#7d776e') },
  checks() { const p = new Pix(64, 64, '#c9bfa8'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.rect(i * 16, j * 16, 16, 16, (i + j) % 2 ? '#8e2f38' : '#b8ad94'); return p.wear(41, 0.3, '#2a211c', '#d8cfba') },
  white() { const p = new Pix(48, 48, '#8f9c94'), r = dice(47); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 12, y = j * 12, k = r(); p.rect(x, y, 12, 12, k < 0.15 ? '#7a877e' : k < 0.25 ? '#a3afa6' : '#919e95').rect(x, y, 12, 1, '#58605a').rect(x, y, 1, 12, '#58605a').rect(x + 1, y + 1, 10, 1, '#aab5ac') } return p.wear(48, 0.16, '#3b3a2a', '#b6c0b7') },
  laminate() { const p = new Pix(48, 48, '#6b4a34'), r = dice(53); for (let y = 0; y < 48; y++) { const k = r(); p.rect(0, y, 48, 1, k < 0.35 ? '#5c3e2b' : k > 0.8 ? '#7a563d' : '#684832') } for (let i = 0; i < 60; i++) p.rect(r() * 48, r() * 48, 3 + r() * 8, 1, '#4e3423'); return p },
  flat() { const p = new Pix(16, 16, '#ffffff'), r = dice(61); for (let i = 0; i < 70; i++) p.dot(r() * 16, r() * 16, r() < 0.75 ? '#f3f2f5' : '#e6e4ea'); return p },
  /** The top of ten thousand balls, half of them flat */
  ballpit() { const p = new Pix(64, 64, '#1c1620'), r = dice(71), of = ['#c43a3a', '#d8a02c', '#3a78c8', '#3f9e4a', '#b4458e']; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 8 + (j % 2) * 4, y = j * 8, c = of[Math.floor(r() * 5)]; for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) if ((a - 3.5) ** 2 + (b - 3.5) ** 2 < 15) p.dot((x + a) % 64, y + b, b > 5 || a > 5 ? '#241a28' : c); p.dot((x + 2) % 64, y + 2, '#efe6d8') } return p.wear(72, 0.2, '#171018', '#77706c') },
  /** The good carpet, for the people who came in to lose their wages: brown leaves on brown, and one path worn right through it */
  swirl() {
    const p = new Pix(64, 64, '#4a2418'), r = dice(103)
    for (let i = 0; i < 900; i++) p.dot(r() * 64, r() * 64, r() < 0.5 ? '#3c1c14' : '#56301e')
    for (const [cx, cy, way, ink] of [[14, 16, 1, '#a8642c'], [46, 14, -1, '#8a7a34'], [30, 46, 1, '#7a2c24'], [62, 48, -1, '#a8642c']] as const) for (let k = 0; k < 90; k++) { const a = k * 0.09, d = 2 + k * 0.13; for (const t of [0, 1]) p.dot((Math.round(cx + Math.cos(a * way) * d) + 128) % 64, (Math.round(cy + Math.sin(a * way) * d) + t + 128) % 64, ink) }
    for (let n = 0; n < 26; n++) p.dot(r() * 64, r() * 64, '#c8a860'); for (let n = 0; n < 1500; n++) p.dot(r() * 64, r() * 64, '#1c0f0c', 0.2 + r() * 0.35)
    return p
  },
  /** Shuttering board painted black by whoever was cheapest, and then shot at with paint for eleven years */
  ply() {
    const p = new Pix(96, 96, '#47434a'), r = dice(107)
    for (let y = 0; y < 96; y++) if (r() < 0.4) p.rect(0, y, 96, 1, r() < 0.5 ? '#403c43' : '#4e4a51'); for (let i = 0; i < 70; i++) p.rect(r() * 96, r() * 96, 2 + r() * 10, 1, '#6e5a44')
    p.rect(0, 0, 96, 1, '#17151a').rect(0, 0, 1, 96, '#17151a').rect(48, 0, 1, 96, '#242127'); for (const x of [4, 44, 52, 92]) for (const y of [4, 48, 92]) p.dot(x, y, '#5a5650')
    for (const [x, y, s, ink] of [[20, 30, 5, '#7e8c40'], [70, 58, 6, '#905a30'], [36, 76, 4, '#4a6c7a'], [80, 18, 3, '#7e8c40']] as const) { for (let k = 0; k < s * 22; k++) { const a = r() * 6.283, d = r() ** 1.6 * s * 1.7; p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, ink, 0.75) } for (let k = 0; k < 4; k++) p.rect(x - s + r() * s * 2, y, 1, 4 + r() * 12, ink, 0.6) }
    return p.wear(108, 0.12, '#1c1a1e', '#77716a')
  },
  /** It glowed in the dark once. Without the special lamps it is only this. */
  felt() {
    const p = new Pix(96, 96, '#4a5446'), r = dice(109); for (let i = 0; i < 2600; i++) p.dot(r() * 96, r() * 96, r() < 0.5 ? '#414a3e' : '#545e4e')
    for (const [x, y, q] of [[24, 22, 9], [70, 60, 12], [18, 74, 6], [78, 14, 5]] as const) { p.ring(x, y, q, '#6a705c').ring(x, y, q - 1, '#343c32'); for (let k = 0; k < q * 12; k++) { const a = r() * 7, d = r() * (q - 2); p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, '#3a4238') } }
    for (let i = 0; i < 22; i++) p.dot(r() * 96, r() * 96, '#9a9c78'); return p.wear(110, 0.16, '#22271f', '#767e68')
  },
  /** Plates of it, bolted down, with the shine driven off them */
  steel() { const p = new Pix(48, 48, '#5c6064'), r = dice(113); for (let i = 0; i < 500; i++) p.dot(r() * 48, r() * 48, r() < 0.5 ? '#53575b' : '#666a6e'); for (let i = 0; i < 26; i++) { const x = r() * 48, y = r() * 48, a = r() * 3; p.line(x, y, x + Math.cos(a) * 9, y + Math.sin(a) * 9, r() < 0.5 ? '#3c3f42' : '#7c8084') } p.rect(0, 0, 48, 1, '#2a2c2e').rect(0, 0, 1, 48, '#2a2c2e'); for (const x of [3, 45]) for (const y of [3, 45]) p.dot(x, y, '#8a8c8c'); return p.wear(114, 0.12, '#4a2c1c', '#7e7a70') },
  slab() { const p = new Pix(96, 96, '#4c4a47'), r = dice(127); for (let i = 0; i < 3400; i++) p.dot(r() * 96, r() * 96, r() < 0.5 ? '#454340' : '#54524e'); for (const [x, y, s] of [[26, 60, 14], [74, 24, 10], [60, 84, 7]] as const) for (let k = 0; k < s * 16; k++) { const a = r() * 7, d = r() * s; p.dot((x + Math.cos(a) * d + 96) % 96, (y + Math.sin(a) * d * 0.8 + 96) % 96, '#26231f', 0.5) } let x = 40; for (let y = 0; y < 96; y++) { x += Math.round((r() - 0.5) * 2.4); p.dot((x + 96) % 96, y, '#24221f') } p.rect(0, 0, 96, 1, '#34322f').rect(0, 0, 1, 96, '#34322f'); return p },
  /** Eight foot by four, and it was never near a tree */
  panel() { const p = new Pix(48, 64, '#5a3a22'), r = dice(131); for (let x = 0; x < 48; x++) { const k = r(); p.rect(x, 0, 1, 64, k < 0.3 ? '#523420' : k > 0.75 ? '#644228' : '#5a3a22') } for (let i = 0; i < 40; i++) p.rect(r() * 48, r() * 64, 1, 3 + r() * 12, '#442a18'); for (const at of [0, 9, 16, 28, 38]) p.rect(at, 0, 1, 64, '#2a180e').rect(at + 1, 0, 1, 64, '#6e4a2e'); return p.wear(132, 0.12, '#24150c', '#7c5a3a') },
  /** Stones, by somebody with three tins of emulsion and a sponge who had never been in a dungeon */
  crypt() {
    const p = new Pix(96, 96, '#25212a'), r = dice(139)
    for (let j = 0; j < 5; j++) for (let i = -1; i < 4; i++) { const wide = 26 + (i * 7 + j * 5) % 9, x = i * 32 + (j % 2) * 15 + 2, y = j * 19 + 2, ink = ['#4a4450', '#524a4e', '#443f4c', '#575058'][(i * 3 + j * 2 + 8) % 4]; for (let b = 0; b < 15; b++) for (let a = 0; a < wide; a++) { if ((a < 2 || a > wide - 3) && (b < 2 || b > 12)) continue; const u = (x + a + 96) % 96; p.dot(u, y + b, b === 0 ? '#6e666c' : b > 12 ? '#332d38' : ink); if (r() < 0.16) p.dot(u, y + b, r() < 0.5 ? '#3a3440' : '#625a60') } }
    // A cobweb in the one corner he got round to
    for (let k = 0; k < 5; k++) p.line(66, 22, 66 + Math.cos(k * 0.39) * 24, 22 + Math.sin(k * 0.39) * 24, '#827c7e'); for (const q of [9, 16, 22]) for (let k = 0; k < 16; k++) p.dot(66 + Math.cos(k * 0.1) * q, 22 + Math.sin(k * 0.1) * q, '#746e72'); for (let k = 0; k < 3; k++) p.rect(18 + k * 5, 60, 1, 6 + k * 4, '#4e5a34', 0.7)
    return p.wear(140, 0.1, '#17141a', '#7a7276')
  },
  /** Every star in the sky, put on with a potato */
  sky() { const p = new Pix(96, 96, '#262c40'), r = dice(149); for (let i = 0; i < 1700; i++) p.dot(r() * 96, r() * 96, r() < 0.5 ? '#20253a' : '#2d344a'); for (let i = 0; i < 5; i++) { const x = r() * 96, y = r() * 96; for (let k = 0; k < 90; k++) { const a = r() * 7, d = r() * 13; p.dot((x + Math.cos(a) * d + 96) % 96, (y + Math.sin(a) * d * 0.6 + 96) % 96, '#3a3c54', 0.6) } } for (let i = 0; i < 26; i++) p.dot(r() * 96, r() * 96, i % 3 ? '#8a8c84' : '#a89c6a'); for (const [x, y] of [[14, 20], [62, 12], [80, 58], [34, 74], [52, 44]] as const) p.rect(x - 2, y, 5, 1, '#a8a68c').rect(x, y - 2, 1, 5, '#a8a68c'); p.rect(0, 0, 1, 96, '#171b28').rect(48, 0, 1, 96, '#1c2030'); return p.wear(150, 0.14, '#12141c', '#6a6c70') },
  ribs() { const p = new Pix(32, 32, '#6a6e6c'), r = dice(137); for (let x = 0; x < 32; x += 4) p.rect(x, 0, 1, 32, '#484c4a').rect(x + 1, 0, 1, 32, '#5c605e').rect(x + 2, 0, 1, 32, '#7c807c'); for (let i = 0; i < 40; i++) p.rect(r() * 32, r() * 32, 1, 1 + r() * 5, '#5a3a26', 0.6); return p.wear(138, 0.12, '#2c2a26', '#8c908c') },
}
export const pattern = (kind: Pattern) => PATTERNS[kind]()

// ---- What is on the machines ---------------------------------------------------------------------
export const GAMES = ['BLOB ATTACK', 'NUT RUNNER', 'DEEP 6', 'KNUCKLES', 'NIGHT BUS', 'GOOSE!', 'SPRINGER', 'LAVA PIT'] as const
export const SHEET = 512
type Cut = readonly [u0: number, u1: number, v0: number, v1: number]
const cut = (x: number, y: number, w: number, h: number, wide = SHEET, tall = SHEET): Cut => [x / wide, (x + w) / wide, 1 - (y + h) / tall, 1 - y / tall]
/** Its picture tube: two pictures, one over the other, taking turns. Sixteen of them. */
export const screenAt = (n: number): Cut => cut((n % 8) * 64, Math.floor(n / 8) * 128, 64, 64)
export const FLIP = 64 / SHEET
export const marqueeAt = (n: number): Cut => cut((n % 4) * 128, 256 + Math.floor(n / 4) * 32, 128, 32)
export const panelAt = (n: number): Cut => cut((n % 8) * 64, 320, 64, 32)
export const doorAt = (n: number): Cut => cut((n % 8) * 64, 352, 64, 32)
export const sideAt = (n: number): Cut => cut((n % 8) * 64, 384, 64, 128)
/** Two colours each came in */
export const PAINT = [['#20344e', TEAL], ['#6b4418', GOLD], ['#143848', '#58c8e8'], ['#5a1c1c', '#ff7a4a'], ['#26264c', '#b8a8ff'], ['#2f4a2a', '#f4f0dc'], ['#3c3640', '#d8d0c0'], ['#47140c', '#ff9a2a']] as const
const BLOB = '..####.. .######. ##.##.## ######## .#.##.#. #.#..#.#', NUT = '..tttt.. .tttttt. .tktkt.. .tttttt. ..tttt.. .tttttt. tttttttt .tttttt. ..k..k..', GOOSE = '..ww.... .wkwo... ..ww.... ..ww.... ..wwwww. ..wwwwww ...wwww. ...o.o..'
function attract(p: Pix, n: number, b: number) {
  const blink = !b, W = '#f4f0dc'
  const coin = (ink = GOLD) => blink ? p.text(32, 54, 'INSERT', ink, 1, true) : p.text(32, 54, '25 CENTS', ink, 1, true), score = (a: string, ink = W) => p.text(2, 2, a, ink)
  switch (n) {
    case 0: p.rect(0, 0, 64, 64, '#05070f'); score('1UP 0090'); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) p.sprite(6 + i * 14 + b * 2, 14 + j * 10, BLOB, { '#': [TEAL, PINK, LIME][j] }); p.rect(28 - b * 4, 47, 8, 3, W).rect(31 - b * 4, 45, 2, 2, W).rect(31 - b * 4, 40 - b * 5, 1, 4, GOLD); coin(); break
    case 1: p.rect(0, 0, 64, 64, '#6fb0e8').rect(0, 42, 64, 22, '#7a4a22').rect(0, 42, 64, 3, '#58a83c').rect(8, 24, 18, 4, '#8e5a2c').rect(40, 18, 16, 4, '#8e5a2c'); p.sprite(12 + b * 3, 33, NUT, { t: '#d8963a', k: '#1a1008' }).disc(47, 13, 2, GOLD).disc(54, 13, 2, GOLD); score('NUTS 12', '#10203a'); coin(W); break
    case 2: p.rect(0, 0, 64, 64, '#04203a'); for (let y = 0; y < 64; y += 8) p.rect(0, y, 64, 4, '#062a48'); p.rect(14 + b * 4, 26, 20, 8, '#c8a03a').rect(20 + b * 4, 21, 6, 5, '#c8a03a').rect(29 + b * 4, 28, 3, 3, '#9fe8ff'); for (let i = 0; i < 6; i++) p.dot(12 - i * 2 + b * 3, 27 + i % 3 * 2, W); p.sprite(44, 36 - b * 2, '..rrr... rrkrrr.r rrrrrrrr .rrr.r.r', { r: '#e05a4a', k: W }); score('AIR 06%', '#ff7a6a'); coin('#9fe8ff'); break
    case 3: p.rect(0, 0, 64, 64, '#3a1c2c').rect(0, 40, 64, 24, '#7a5a3c').rect(4, 4, 24, 3, LIME).rect(36, 4, 12, 3, '#e04a3a'); for (const [x, c, d] of [[14, '#e8b04a', 1], [44, '#5a8ae8', -1]] as const) { p.rect(x, 20, 6, 6, '#e8b890').rect(x - 1, 26, 8, 10, c).rect(x - 1, 36, 3, 8, '#22222c').rect(x + 4, 36, 3, 8, '#22222c').rect(d > 0 ? x + 7 : x - 7 - b * 3, 27 + b, 7 + b * 3, 3, '#e8b890') } p.text(32, 9, b ? 'K.O.' : 'ROUND 1', GOLD, 1, true); coin(); break
    case 4: p.rect(0, 0, 64, 64, '#07060f').rect(0, 30, 64, 34, '#17171f'); for (let i = 0; i < 16; i++) p.dot(i * 13 % 64, i * 7 % 28, W); for (let k = 0; k < 5; k++) { const y = 32 + ((k * 7 + b * 3) % 30); p.rect(31 - y / 24, y, 1 + (y - 30) / 8, 3, GOLD) } for (let y = 30; y < 64; y++) p.dot(30 - (y - 30), y, '#8a8a9a').dot(33 + (y - 30), y, '#8a8a9a'); p.rect(24, 46, 16, 10, '#d8a02c').rect(26, 48, 12, 4, '#101820').rect(25, 54, 3, 2, '#ff3a2a').rect(36, 54, 3, 2, '#ff3a2a'); score('0:59', '#ff7a6a'); break
    case 5: p.rect(0, 0, 64, 64, '#3f7a34').rect(0, 0, 64, 18, '#8fc8e8'); p.sprite(16 + b * 3, 20, GOOSE, { w: W, k: '#101010', o: '#f0902a' }, 3); if (b) p.rect(44, 6, 18, 10, W).text(46, 8, 'HO', '#101010'); coin(); break
    case 6: p.rect(0, 0, 64, 64, '#221c26'); for (let i = 0; i < 9; i++) p.line(24, 10 + i * (4 - b), 40, 12 + i * (4 - b), '#b8b0a0'); p.disc(32, 50 - b * 6, 5, '#d8d0c0').dot(30, 49 - b * 6, '#100c10').dot(34, 49 - b * 6, '#100c10'); score('BOING'); break
    case 7: p.rect(0, 0, 64, 64, '#1c0806'); for (let x = 0; x < 64; x++) { const y = 44 + Math.round(Math.sin(x * 0.4 + b * 2) * 2); p.rect(x, y, 1, 64 - y, '#ff5a1a').rect(x, y, 1, 2, GOLD) } p.rect(6, 34, 14, 3, '#5a4a44').rect(30, 26, 12, 3, '#5a4a44').rect(48, 34, 12, 3, '#5a4a44').rect(33 + b, 18, 5, 8, '#e8e0d0'); score('HOT'); break
    // Scores nobody has beaten
    case 8: p.rect(0, 0, 64, 64, '#04040c').text(32, 3, 'HI SCORES', PINK, 1, true); ['1 GOR 9990', '2 DAV 4120', '3 AAA 0885', '4 NUT 0001', '5 YOU 0000'].forEach((s, i) => { if (i < 4 || blink) p.text(2, 15 + i * 9, s, [GOLD, TEAL, W, LIME, '#e04a3a'][i]) }); break
    case 9: p.rect(0, 0, 64, 64, '#050508').text(32, 20, 'GAME', '#e04a3a', 2, true).text(32, 38, 'OVER', '#e04a3a', 2, true); if (b) p.rect(0, 58, 64, 1, '#f4f0dc'); break
    // Static: something is on, but it is not a game
    case 10: case 11: { const r = dice(400 + n * 2 + b); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = r(); p.dot(x, y, k < 0.4 ? '#101014' : k < 0.75 ? '#4a4a52' : '#a8a8b0') } if (n === 11) for (const x of [20, 40]) p.disc(x, 26, 5, '#08080a').dot(x, 26 + b, '#d83a2a'); if (n === 11) for (let i = 0; i < 9; i++) p.rect(14 + i * 4, 44 + i % 2 * 2, 3, 4, '#08080a'); break }
    case 12: p.rect(0, 0, 64, 64, '#1018a8').text(3, 6, 'RAM BAD 3C', W).text(3, 18, 'ROM BAD 7F', W).text(3, 30, 'CLAW LOST', W); if (blink) p.rect(3, 42, 5, 7, W); break
    // Three with nothing on them at all, one of them kicked in
    default: p.rect(0, 0, 64, 64, '#0a0b0e').line(8, 58, 40, 8, '#14161b', 3).line(24, 60, 56, 12, '#111318', 2); if (n === 15) for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + 0.2; p.line(28, 30, 28 + Math.cos(a) * (18 + i % 3 * 12), 30 + Math.sin(a) * (18 + i % 4 * 9), '#59606a') }
  }
}
/** All of it, on one sheet */
export function machineSheet() {
  const p = new Pix(SHEET, SHEET, '#0a090c')
  for (let n = 0; n < 16; n++) for (const b of [0, 1]) attract(p.cell((n % 8) * 64, Math.floor(n / 8) * 128 + b * 64, 64, 64), n, b)
  GAMES.forEach((name, n) => {
    const [base, trim] = PAINT[n]
    p.cell((n % 4) * 128, 256 + Math.floor(n / 4) * 32, 128, 32).rect(0, 0, 128, 32, base).weave(0, 0, 128, 7, trim, 3).weave(0, 26, 128, 6, trim, 4)
    p.text(65, name.length > 8 ? 13 : 9, name, INKY, name.length > 8 ? 1 : 2, true).text(64, name.length > 8 ? 12 : 8, name, trim, name.length > 8 ? 1 : 2, true); if (name.length > 8) p.rect(18, 22, 92, 1, trim)
    // Buttons, a hole for the stick, and burns from cigarettes put down for just a second
    p.cell(n * 64, 320, 64, 32).rect(0, 0, 64, 32, '#1c1a20').frame(1, 1, 62, 30, trim).disc(16, 16, 5, '#0a090c').disc(36, 18, 3, '#e04a3a').disc(45, 14, 3, GOLD).disc(54, 12, 3, '#4a8ae8').rect(6, 27, 5, 2, '#0a090c').rect(26, 3, 2, 4, '#3a2a1c').rect(30, 4, 2, 5, '#3a2a1c')
    p.cell(n * 64, 352, 64, 32).rect(0, 0, 64, 32, '#17151a').frame(12, 2, 40, 28, '#3b3840').rect(17, 6, 13, 18, '#26242a').rect(34, 6, 13, 18, '#26242a').rect(20, 9, 7, 3, '#d8402a').rect(37, 9, 7, 3, n % 3 ? '#d8402a' : '#3a1410').rect(23, 14, 1, 6, '#6a6670').rect(40, 14, 1, 6, '#6a6670').rect(29, 26, 6, 2, '#6a6670')
    const s = p.cell(n * 64, 384, 64, 128).rect(0, 0, 64, 128, base)
    for (let k = 0; k < 5; k++) s.line(0, 118 - k * 9, 63, 72 - k * 9, k % 2 ? trim : INKY, 3)
    if (n === 0) s.sprite(16, 14, BLOB, { '#': TEAL }, 4); else if (n === 1) s.sprite(16, 10, NUT, { t: '#d8963a', k: '#1a1008' }, 4); else if (n === 5) s.sprite(16, 12, GOOSE, { w: '#f4f0dc', k: '#101010', o: '#f0902a' }, 4); else if (n === 2) s.disc(32, 30, 15, '#c8a03a').disc(32, 30, 9, '#0a2a40').disc(28, 26, 2, '#9fe8ff'); else if (n === 3) s.rect(16, 18, 30, 22, '#e8b890').rect(16, 26, 30, 1, INKY).rect(23, 18, 1, 9, INKY).rect(31, 18, 1, 9, INKY).rect(39, 18, 1, 9, INKY); else if (n === 4) s.rect(10, 16, 44, 26, '#d8a02c').rect(14, 20, 36, 9, '#101820').disc(20, 42, 4, INKY).disc(44, 42, 4, INKY); else if (n === 6) for (let k = 0; k < 10; k++) s.line(18, 10 + k * 4, 46, 13 + k * 4, '#d8d0c0', 2); else { for (let x = 6; x < 58; x++) { const h = 12 + Math.abs(Math.sin(x * 0.35)) * 22; s.rect(x, 48 - h, 1, h, '#ff5a1a').rect(x, 48 - h * 0.5, 1, h * 0.5, GOLD) } }
    s.wear(900 + n, 0.1, '#0a080c', '#9a92a4').rect(0, 118, 64, 10, '#0e0c10')
  })
  return p
}

// ---- What is stuck to the walls ------------------------------------------------------------------
export const NOTICES = { wide: 512, tall: 512 } as const
const PLACES = { broken: [0, 0, 128, 48], name: [128, 0, 256, 48], exit: [384, 0, 64, 32], staff: [448, 0, 64, 32], prizes: [0, 48, 128, 32], tickets: [128, 48, 128, 32], change: [256, 48, 96, 32], ladies: [352, 48, 48, 32], rules: [400, 32, 112, 80], posterA: [0, 80, 64, 96], posterB: [64, 80, 64, 96], posterC: [128, 80, 64, 96], posterD: [192, 80, 64, 96], skee: [256, 80, 64, 96], vend: [320, 80, 64, 128], cake: [384, 112, 64, 32], party: [384, 144, 128, 32], playfield: [448, 176, 64, 80], hockey: [0, 176, 128, 64], brokenOff: [128, 176, 128, 48], face: [256, 176, 48, 48], meter: [320, 208, 64, 48], puff: [384, 176, 32, 32], glow: [416, 176, 32, 32], missing: [384, 208, 48, 48], clear: [306, 178, 8, 8],
  // The bottom half is all from the wings
  mask: [0, 256, 256, 48], numbers: [0, 304, 128, 16], wayout: [128, 304, 64, 16], menu: [256, 256, 128, 64], derby: [384, 256, 128, 48], ghoul: [0, 320, 48, 96], reaper: [48, 320, 48, 96], mouth: [96, 320, 96, 96], reels: [192, 320, 64, 96], film: [256, 320, 64, 96], planet: [320, 320, 64, 64], earth: [384, 320, 64, 64], alien: [448, 320, 32, 64], darts: [480, 320, 32, 32], volts: [480, 352, 32, 32], dodgems: [320, 384, 128, 32], shoes: [448, 384, 64, 32],
  moon: [0, 416, 128, 32], bar: [0, 448, 128, 32], train: [0, 480, 128, 32], rota: [128, 416, 64, 48], hygiene: [128, 464, 64, 48], calendar: [192, 416, 32, 48], cctv: [224, 416, 64, 48], cctvB: [288, 416, 64, 48], pusher: [352, 416, 64, 48], bat: [416, 416, 48, 32], bookings: [192, 464, 32, 48], penny: [224, 464, 128, 32], photo: [352, 464, 48, 48], count: [416, 448, 96, 32],
  // And whatever room was left, from over the false ceiling
  palais: [128, 224, 192, 32], dance: [0, 240, 128, 16], coin: [448, 112, 32, 32], under: [400, 480, 112, 32] } as const
export type Notice = keyof typeof PLACES
export const noticeAt = (id: Notice): Cut => { const [x, y, w, h] = PLACES[id]; return cut(x, y, w, h, NOTICES.wide, NOTICES.tall) }
export function noticeSheet() {
  const p = new Pix(NOTICES.wide, NOTICES.tall), on = (id: Notice, fill?: string) => { const [x, y, w, h] = PLACES[id]; p.cell(x, y, w, h); if (fill) p.rect(0, 0, w, h, fill); return p }, W = '#f4f0dc', RED = '#e8301e'
  // His sign, lit and not, with the same crack across both
  for (const [id, lit] of [['broken', true], ['brokenOff', false]] as const) { const a = lit ? '#ff5a3a' : '#5c1c14', b = lit ? '#3c0a06' : '#1a0806'; on(id, b).frame(1, 1, 126, 46, a, 2).text(64, 7, 'OUT OF', a, 2, true).text(64, 26, 'ORDER', a, 2, true).line(18, 0, 34, 18, '#08040a', 2).line(34, 18, 26, 30, '#08040a', 2).line(26, 30, 44, 47, '#08040a', 2).line(34, 18, 60, 22, '#08040a').line(98, 47, 104, 30, '#08040a').line(104, 30, 127, 20, '#08040a', 2).rect(104, 36, 12, 8, '#08040a') }
  on('name', '#160a22').text(128, 5, 'LAST', PINK, 2, true).text(128, 22, 'QUARTER', TEAL, 3, true).frame(0, 0, 256, 48, VIOLET, 2)
  on('exit', '#3c0a06').text(33, 10, 'EXIT', RED, 2, true); on('staff', '#c8b878').text(32, 5, 'STAFF', '#28201a', 1, true).text(32, 17, 'ONLY', '#a02a1c', 1, true)
  on('prizes', '#2a0a2a').text(64, 9, 'PRIZES', GOLD, 2, true).frame(0, 0, 128, 32, PINK, 2); on('tickets', '#0a2230').text(64, 9, 'TICKETS', TEAL, 2, true).frame(0, 0, 128, 32, TEAL); on('change', '#e0c040').text(48, 5, 'CHANGE', '#181410', 2, true).text(48, 22, 'NOTES ONLY', '#a02a1c', 1, true); on('ladies', '#e8e0c8').text(24, 12, 'W.C.', '#28282c', 1, true)
  on('rules', '#e8e0c8').frame(1, 1, 110, 78, '#a02a1c'); ['HOUSE RULES', 'NO RUNNING', 'NO REFUNDS', 'NO TILTING', 'DO NOT FEED', 'THE CLAW'].forEach((s, i) => p.text(56, 6 + i * 12, s, i ? '#28201a' : '#a02a1c', 1, true)); p.line(20, 58, 92, 74, '#a02a1c')
  const poster = (id: Notice, fill: string, top: string, low: string, ink: string) => on(id, fill).frame(2, 2, 60, 92, ink).text(32, 7, top, ink, 1, true).text(32, 82, low, ink, 1, true)
  poster('posterA', '#1a1440', 'BLOBS 2', 'SOON', TEAL).sprite(12, 28, BLOB, { '#': TEAL }, 5); poster('posterB', '#7a5a18', 'MR NUTS', 'IN 3-D', '#fff0c0').sprite(16, 24, NUT, { t: '#d8963a', k: '#1a1008' }, 4)
  poster('posterC', '#d8ccb0', 'MISSING', 'BOB, 19', '#38281c').rect(16, 22, 32, 40, '#9a8c74').disc(32, 38, 9, '#5a4e40').rect(22, 50, 20, 12, '#5a4e40').rect(40, 44, 8, 1, '#38281c').text(32, 68, 'SMOKES', '#8a2a1c', 1, true)
  poster('posterD', '#40101c', 'WIN ME', '1 PLAY', PINK).rect(16, 24, 32, 40, '#5a5a64').rect(19, 27, 26, 26, '#140c18').line(32, 27, 32, 38, '#c8c8d0').line(32, 38, 26, 46, '#c8c8d0').line(32, 38, 38, 46, '#c8c8d0').disc(32, 50, 3, '#e8b04a')
  on('skee', '#24324e').ring(32, 40, 26, W).ring(32, 40, 19, W).ring(32, 44, 12, W).disc(32, 24, 5, INKY).disc(32, 38, 5, INKY).disc(32, 52, 5, INKY).disc(12, 12, 4, INKY).disc(52, 12, 4, INKY).text(37, 22, '50', RED).text(38, 36, '30', GOLD).text(38, 50, '10', W).text(32, 84, 'SKEE', GOLD, 1, true)
  on('vend', '#a8241c').rect(5, 8, 40, 84, '#140c10').text(28, 100, 'COLA', W, 2, true); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) if ((i * 3 + j * 5) % 7) p.rect(8 + i * 9, 12 + j * 16, 6, 10, ['#d8402a', '#3a78c8', '#58a83c', GOLD][(i + j) % 4]).rect(8 + i * 9, 12 + j * 16, 6, 1, W); p.rect(50, 24, 9, 14, '#26242a').rect(52, 27, 5, 2, LIME).rect(50, 46, 9, 20, '#17151a')
  on('cake', '#e8c8d0').rect(0, 0, 64, 8, '#fff4ec').text(32, 14, 'HAPPY 7', '#a02a5c', 1, true); on('party', '#2a4ea8').text(64, 5, 'HAPPY BIRTHDAY', GOLD, 1, true).text(64, 18, 'KEVIN', W, 1, true)
  on('playfield', '#183a5a').disc(20, 24, 7, RED).disc(44, 22, 7, GOLD).disc(32, 40, 7, TEAL).disc(20, 24, 3, W).disc(44, 22, 3, W).disc(32, 40, 3, W).line(14, 70, 28, 76, W, 2).line(50, 70, 36, 76, W, 2).line(4, 10, 4, 64, '#c8c8d0').line(59, 10, 59, 64, '#c8c8d0').text(32, 54, 'TILT', PINK, 1, true)
  on('hockey', '#c8d4dc').rect(63, 0, 2, 64, RED).ring(64, 32, 14, RED).ring(0, 32, 16, '#3a78c8').ring(127, 32, 16, '#3a78c8').weave(4, 4, 120, 56, '#aab8c2', 8)
  // Somebody's idea of a cheerful clown
  on('face', '#e8d8c0').disc(14, 18, 4, W).disc(34, 18, 4, W).disc(14, 19, 2, INKY).disc(34, 19, 2, INKY).disc(24, 27, 4, RED); for (let i = 0; i < 26; i++) p.rect(11 + i, 34 + Math.round(Math.sin(i / 25 * Math.PI) * 6), 1, 3, RED); p.rect(0, 0, 48, 5, '#e87a2a')
  on('meter', '#26242a').rect(6, 6, 52, 18, '#0a1a0c').text(32, 11, '0025', LIME, 1, true).rect(8, 32, 10, 4, RED).rect(24, 32, 10, 4, GOLD).rect(40, 32, 10, 4, LIME); on('missing', '#c8b878').text(24, 6, 'BACK', '#28201a', 1, true).text(24, 18, 'IN 5', '#28201a', 1, true).text(24, 34, '1987', '#a02a1c', 1, true)
  wingNotices(on, poster)
  // Not on any wall: what smoke is made of, and what is round a light
  const soft = (id: Notice, step: number) => { const [x, y, w] = PLACES[id]; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const d = Math.hypot(i - w / 2 + 0.5, j - w / 2 + 0.5) / (w / 2), a = Math.max(0, 1 - d) ** 1.4, k = ((y + j) * NOTICES.wide + x + i) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 255; p.data[k + 3] = Math.round(a * step) / step * 255 } }
  loftNotices(on)
  soft('puff', 5); soft('glow', 12); on('clear', '#ffffff')
  return p
}

type On = (id: Notice, fill?: string) => Pix
/** What is stuck to the walls of everything they built on round the back: bigger, cheaper, and mostly somebody's nephew's work */
function wingNotices(on: On, poster: (id: Notice, fill: string, top: string, low: string, ink: string) => Pix) {
  const W = '#d8d0b8', RED = '#b8321e', INK = '#241c18', r = dice(1991)
  // Over the lanes: a sunset, some hills, and a ball that is about to ruin somebody's evening
  { const p = on('mask', '#7a3a26'); for (const [y, h, ink] of [[0, 9, '#4a2434'], [9, 8, '#6a2e30'], [17, 7, '#8e4428'], [24, 5, '#a8622c']] as const) p.rect(0, y, 256, h, ink); p.disc(128, 27, 13, '#c89a4a'); for (let x = 0; x < 256; x++) { const h = 13 + Math.sin(x * 0.045) * 5 + Math.sin(x * 0.13 + 2) * 2; p.rect(x, 48 - h, 1, h, '#33283a').rect(x, 48 - h * 0.55, 1, h * 0.55, '#241c2c') } p.disc(56, 32, 9, '#1c2430').dot(53, 28, W).dot(57, 27, W).dot(55, 31, W); for (let k = 0; k < 6; k++) { const x = 170 + k * 12, up = k % 2 * 5; p.rect(x, 22 - up, 5, 14, W).rect(x + 1, 17 - up, 3, 6, W).rect(x + 1, 21 - up, 3, 1, RED) } p.wear(1, 0.14, '#1a1010', '#a88a6a') }
  { const p = on('numbers', '#c8b88a'); for (let n = 0; n < 8; n++) p.text(n * 16 + 6, 5, `${n + 1}`, INK).rect(n * 16 + 15, 0, 1, 16, '#3a2c20') } on('wayout', '#2c4a34').text(32, 5, 'WAY OUT', W, 1, true).wear(3, 0.1)
  { const p = on('menu', '#2a2018').frame(0, 0, 128, 64, '#7a5a34', 2).text(64, 5, 'THE FRY-UP', '#d8a04a', 1, true); ['BURGER 1.85', 'CHEESE 2.10', 'CHIPS   .85', 'PEAS    OFF', 'TEA     .50'].forEach((s, i) => p.text(8, 17 + i * 9, s, i === 3 ? '#6a5a48' : W)); p.disc(104, 34, 11, '#a8622c').rect(93, 34, 23, 4, '#4a2a18').rect(93, 38, 23, 3, '#6a7a34').rect(94, 41, 21, 5, '#a8622c').wear(5, 0.14, '#100a08', '#8a7450') }
  { const p = on('derby', '#38502c').text(64, 3, 'DERBY DAY', '#d8b04a', 1, true); for (let k = 0; k < 5; k++) { p.rect(4, 13 + k * 7, 120, 1, '#a89a6a'); const x = 14 + [62, 20, 88, 41, 6][k]; p.rect(x, 15 + k * 7, 8, 3, ['#6a4028', '#1c1814', '#8a7a68', '#a8622c', '#5a3a2c'][k]).rect(x + 7, 13 + k * 7, 3, 3, '#6a4028').rect(x, 18 + k * 7, 1, 2, INK).rect(x + 6, 18 + k * 7, 1, 2, INK).rect(x + 3, 13 + k * 7, 2, 2, [RED, '#3a5a8a', '#c8a03a', '#5a7a3a', W][k]) } p.wear(6, 0.12, '#16200f', '#7a8a5a') }
  // Cut out with a jigsaw. Nobody is frightened of these with the lights on.
  { const p = on('ghoul'); p.rect(0, 0, 48, 96, null); for (let y = 0; y < 96; y++) { const w = y < 20 ? Math.sqrt(1 - ((20 - y) / 20) ** 2) * 17 : 17 + (y - 20) * 0.06, hem = 88; for (let x = -Math.round(w); x <= w; x++) if (y < hem - Math.abs((x + 40) % 12 - 6)) p.dot(24 + x, y, Math.abs(x) > w - 2 ? '#8a8c84' : (x + y) % 9 ? '#b4b4a6' : '#9a9a8e') } p.disc(17, 24, 4, INK).disc(31, 23, 5, INK).disc(25, 40, 6, INK).rect(20, 40, 11, 9, INK); p.wear(7, 0.1, '#3a382e', '#d0cebc'); clearOutside(p, 48, 96, (x, y) => { const w = y < 20 ? Math.sqrt(1 - ((20 - y) / 20) ** 2) * 17 : 17 + (y - 20) * 0.06; return Math.abs(x - 24) <= w && y < 88 - Math.abs((x - 24 + 40) % 12 - 6) }) }
  { const inside = (x: number, y: number) => y < 26 ? Math.hypot(x - 22, (y - 16) * 0.9) < 14 : y < 92 && Math.abs(x - 22) < 9 + (y - 26) * 0.16 || x > 39 && x < 42 || y > 2 && y < 9 && x > 24 && x < 46 - (y - 2), p = on('reaper'); p.rect(0, 0, 48, 96, '#231f26'); for (let k = 0; k < 9; k++) p.rect(8 + k * 4, 28, 1, 64, '#1a171c'); p.rect(39, 0, 3, 96, '#5a4028').rect(24, 2, 22, 7, '#8a8c8c').disc(22, 17, 8, '#b8b09a').disc(19, 16, 2, INK).disc(25, 16, 2, INK).rect(18, 22, 9, 1, INK); for (let k = 0; k < 4; k++) p.rect(18 + k * 2, 22, 1, 3, INK); p.rect(28, 40, 13, 4, '#b8b09a').wear(8, 0.08, '#0c0a0e', '#5a5460'); clearOutside(p, 48, 96, inside) }
  { const p = on('mouth', '#3a1418'); p.disc(48, 46, 45, '#a88a78').disc(20, 34, 13, W).disc(76, 32, 13, W).disc(23, 36, 5, INK).disc(72, 34, 5, INK).disc(48, 50, 8, RED).line(6, 16, 30, 18, RED, 3).line(66, 14, 90, 10, RED, 3); for (let x = 12; x < 84; x++) { const k = Math.sin((x - 12) / 72 * Math.PI); p.rect(x, 62 + (1 - k) * 4, 1, 2 + k * 28, RED).rect(x, 65 + (1 - k) * 4, 1, k * 23, '#1a0808') } for (let k = 0; k < 7; k++) if (k !== 4) p.rect(20 + k * 8, 66, 7, 7 + k % 3, W); for (let k = 0; k < 5; k++) p.disc(8 + k * 5, 6 + k % 2 * 4, 6, '#8a4a1c').disc(68 + k * 5, 6 + k % 2 * 4, 6, '#8a4a1c'); p.wear(9, 0.16, '#1c0c0a', '#b8a088') }
  { const p = on('reels', '#5a1c14').frame(0, 0, 64, 96, '#8a6a34', 2).text(32, 5, 'NUDGE', '#d8a83a', 1, true).text(32, 14, '5 CENTS', W, 1, true).rect(6, 26, 52, 26, '#100c0a'); for (let k = 0; k < 3; k++) { p.rect(8 + k * 17, 28, 14, 22, '#c8c0a4'); if (k === 0) p.disc(15, 36, 3, RED).disc(15, 46, 2, RED).line(15, 30, 18, 34, '#3a5a2c'); if (k === 1) p.text(29, 32, '7', RED, 2); if (k === 2) p.disc(49, 40, 4, '#c8a03a').rect(46, 44, 7, 2, '#c8a03a').rect(48, 34, 2, 2, '#6a5a2c') } p.rect(6, 38, 52, 1, RED); for (let k = 0; k < 5; k++) p.rect(7 + k * 10, 57, 8, 6, k % 2 ? '#c8a03a' : '#8a3a24'); p.rect(8, 68, 48, 20, '#2a1210').text(32, 74, 'JACKPOT', '#d8a83a', 1, true).wear(10, 0.12, '#160806', '#a88a5a') }
  { const p = poster('film', '#3a4a3c', 'IT CAME', 'IN 3-D', '#d8c89a'); p.text(32, 16, 'FOR CHANGE', '#d8c89a', 1, true).rect(20, 34, 24, 34, '#5c625a').rect(23, 37, 18, 14, '#1a201a').line(26, 58, 14, 74, '#5c625a', 3).line(38, 58, 50, 74, '#5c625a', 3).disc(28, 43, 2, RED).disc(36, 43, 2, RED).wear(11, 0.2, '#141812', '#8a8c70') }
  { const p = on('planet', '#1c1e28'); for (let k = 0; k < 40; k++) p.dot(r() * 64, r() * 64, '#8a8a80'); p.disc(32, 32, 18, '#8a6a44'); for (const [y, ink] of [[22, '#7a5a3a'], [30, '#a08058'], [38, '#6a4a30']] as const) for (let x = 0; x < 64; x++) for (let j = 0; j < 3; j++) if (Math.hypot(x - 32, y + j - 32) < 18) p.dot(x, y + j, ink); for (let x = 4; x < 60; x++) { const y = 32 + (x - 32) * 0.35; if (Math.hypot(x - 32, y - 32) > 19 || x % 60 > 32 === y > 32) p.rect(x, y, 1, 2, '#a89a7a') } p.wear(12, 0.14, '#101018', '#6a6a68') }
  { const p = on('earth', '#1c1e28'); for (let k = 0; k < 30; k++) p.dot(r() * 64, r() * 64, '#8a8a80'); p.disc(32, 34, 22, '#3a5a6a'); for (const [x, y, q] of [[24, 28, 7], [36, 42, 8], [42, 24, 5], [22, 44, 4]] as const) for (let k = 0; k < q * 14; k++) { const a = r() * 7, d = r() * q; p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, '#5a6a3a') } p.wear(13, 0.16, '#101018', '#7a7c74') }
  { const p = on('alien', '#5a6a3c'); p.rect(0, 0, 32, 64, '#3c4430').disc(16, 14, 10, '#7a8a4a').disc(11, 14, 3, INK).disc(21, 14, 3, INK).rect(13, 22, 7, 1, INK).rect(9, 26, 15, 24, '#7a8a4a').ring(16, 37, 6, RED).ring(16, 37, 3, RED).dot(16, 37, RED).rect(10, 50, 4, 14, '#6a7a40').rect(19, 50, 4, 14, '#6a7a40'); for (const [x, y] of [[20, 30], [12, 44], [24, 8], [15, 35]] as const) p.disc(x, y, 1, INK); p.wear(14, 0.16, '#1c2014', '#8a9460') }
  { const p = on('darts', '#2a2420'); p.disc(16, 16, 14, '#1a1614'); for (let k = 0; k < 220; k++) { const a = r() * 6.283, d = 4 + r() * 8; p.dot(16 + Math.cos(a) * d, 16 + Math.sin(a) * d, Math.floor(a / 0.314) % 2 ? '#b8a888' : '#28221e') } p.ring(16, 16, 12, RED).ring(16, 16, 7, '#3a5a34').disc(16, 16, 1, RED) }
  on('volts', '#c8a02c').frame(0, 0, 32, 32, INK, 2).line(18, 5, 10, 17, INK, 2).line(10, 17, 20, 15, INK, 2).line(20, 15, 13, 27, INK, 2)
  on('dodgems', '#6a2a1c').frame(0, 0, 128, 32, '#c89a3a', 2).text(65, 10, 'DODGEMS', INK, 2, true).text(64, 9, 'DODGEMS', '#d8b45a', 2, true).wear(15, 0.16, '#22100a', '#a88a58'); on('shoes', '#3a5048').text(32, 5, 'SHOE', W, 1, true).text(32, 16, 'RENTAL', '#d8b45a', 1, true).wear(16, 0.12)
  on('moon', '#262c34').frame(0, 0, 128, 32, '#8a8c7a').text(64, 5, 'MOON GOLF', '#a8b07a', 2, true).text(64, 22, 'NINE HOLES. NO AIR.', '#8a8c7a', 1, true).wear(17, 0.14); on('bar', '#2c3a2a').frame(0, 0, 128, 32, '#a8863a', 2).text(64, 9, 'THE TILT', '#c8a85a', 2, true).wear(18, 0.14, '#101810', '#8a8458')
  on('train', '#241c28').text(65, 4, 'GHOST', INK, 2, true).text(64, 3, 'GHOST', '#9aa88a', 2, true).text(64, 21, 'TRAIN', '#b8462e', 1, true).wear(19, 0.12, '#0c080e', '#6a6460')
  { const p = on('rota', '#c8c0a8').text(32, 3, 'ROTA', RED, 1, true); for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) p.frame(4 + i * 8, 13 + j * 8, 9, 9, '#8a8270').rect(6 + i * 8, 16 + j * 8, 4, 2, r() < 0.4 ? RED : r() < 0.5 ? '#3a4a6a' : '#c8c0a8'); p.line(6, 40, 56, 16, RED) } { const p = on('hygiene', '#b8c4b8').frame(1, 1, 62, 46, '#2c5a48').text(32, 6, 'NOW', '#2c5a48', 1, true).text(32, 16, 'WASH', '#2c5a48', 1, true).text(32, 26, 'THEM', '#2c5a48', 1, true).text(32, 37, 'AGAIN', RED, 1, true); p.wear(21, 0.1, '#4a4a3a', '#d0d8cc') }
  { const p = on('calendar', '#c8bca0').rect(3, 3, 26, 20, '#5a7a8a').rect(3, 15, 26, 8, '#6a7a4a').disc(22, 8, 2, '#d8c86a'); p.text(16, 25, 'AUG', RED, 1, true); for (let k = 0; k < 20; k++) p.rect(4 + k % 7 * 4, 35 + Math.floor(k / 7) * 4, 2, 2, k < 14 ? '#8a7a5a' : '#4a4034') }
  // What the cameras can see. The second one is the same corridor, a little later.
  for (const id of ['cctv', 'cctvB'] as const) { const p = on(id, '#1c2420'); p.line(0, 47, 24, 16, '#4a5a50').line(63, 47, 40, 16, '#4a5a50').frame(24, 6, 17, 11, '#5a6a60').rect(26, 8, 13, 9, '#0c100e').line(0, 0, 24, 6, '#3a4a40').line(63, 0, 40, 6, '#3a4a40'); if (id === 'cctvB') p.rect(29, 7, 7, 10, '#060807').rect(28, 11, 9, 2, '#060807').dot(31, 9, '#b8c8b8').dot(34, 9, '#b8c8b8'); p.text(3, 2, id === 'cctv' ? 'CAM 4' : 'CAM 5', '#8a9a88'); for (let y = 0; y < 48; y += 2) p.rect(0, y, 64, 1, '#0a0e0c', 0.35) }
  { const p = on('pusher', '#1c1814'); for (let y = 8; y < 48; y += 1) for (let x = 0; x < 64; x++) if (r() < 0.5) p.dot(x, y, y > 28 && y < 31 ? '#0c0a08' : ['#a8782c', '#8a5c22', '#c89a4a', '#6a4a20'][Math.floor(r() * 4)]); for (let k = 0; k < 34; k++) { const x = r() * 62, y = 9 + r() * 36; p.rect(x, y, 4, 2, '#b8863a').rect(x, y + 2, 4, 1, '#3a2814') } p.rect(0, 0, 64, 8, '#4a2018').text(32, 0, '5C FALLS', '#d8a83a', 1, true) }
  { const inside = (x: number, y: number) => Math.hypot(x - 24, y - 15) < 6 || y > 8 + Math.abs(x - 24) * 0.05 && y < 20 - Math.abs((x + 4) % 10 - 5) * 1.1 + (Math.abs(x - 24) < 18 ? 3 : 0), p = on('bat', '#2a2228'); p.disc(24, 14, 5, '#3a3036').dot(22, 13, RED).dot(26, 13, RED).rect(22, 17, 1, 3, W).rect(26, 17, 1, 3, W); clearOutside(p, 48, 32, inside) }
  { const p = on('bookings', '#b8b098'); for (let k = 0; k < 7; k++) p.rect(3, 5 + k * 6, 26, 1, '#8a8270').rect(4, 7 + k * 6, 6 + r() * 16, 2, '#3a4a6a') } on('penny', '#4a1c18').frame(0, 0, 128, 32, '#b8863a', 2).text(64, 9, 'PENNIES', '#d8a83a', 2, true).wear(23, 0.16, '#1a0a08', '#a87a4a')
  { const p = on('photo', '#8a8478'); for (let k = 0; k < 4; k++) { p.rect(4, 2 + k * 11, 18, 10, '#c8c4b4').disc(13, 7 + k * 11, 3, k === 2 ? '#1a1816' : '#6a5a4c').rect(9, 10 + k * 11, 9, 2, '#3a3a40') } p.text(35, 8, '4', INK, 1, true).text(35, 18, 'FOR', INK, 1, true).text(35, 28, '$1', RED, 1, true) } on('count', '#2a3a4a').text(48, 4, 'COUNT ROOM', W, 1, true).text(48, 17, 'NO COINS LEFT', '#b89a5a', 1, true).wear(24, 0.12)
}
/** Signwriting. All of it is older than he was, except for the last, which is his. */
function loftNotices(on: On) {
  on('palais', '#3a1820').rect(2, 2, 188, 28, '#4c2028').frame(1, 1, 190, 30, '#a8843c').frame(4, 4, 184, 24, '#6a4a28').text(37, 9, 'THE', '#c8a458', 1, true).text(116, 9, 'PALAIS', '#1c0a0e', 2, true).text(114, 8, 'PALAIS', '#d8b464', 2, true).text(37, 18, '1931', '#8a6a38', 1, true).wear(31, 0.2, '#1c0c10', '#8a6a48')
  on('dance', '#b8a888').text(64, 5, 'DANCING TONIGHT', '#5a1c24', 1, true).rect(0, 0, 128, 1, '#6a2c30').rect(0, 14, 128, 1, '#6a2c30').wear(32, 0.18, '#5a4a38', '#d0c4a8')
  // Whoever it is on the front of it, he has had his face in a lot of slots
  on('coin', '#8a8474').disc(16, 16, 15, '#98917e').ring(16, 16, 14, '#6a6454').ring(16, 16, 13, '#b0a892').disc(15, 13, 5, '#b8b09a').rect(12, 17, 7, 5, '#b0a892').rect(9, 21, 13, 5, '#a89f8a').rect(10, 12, 2, 3, '#b8b09a').dot(12, 12, '#4a4438').rect(11, 16, 3, 1, '#5a5444').rect(17, 9, 4, 9, '#8a826e').text(23, 3, '25', '#5a5444').wear(33, 0.12, '#4a4438', '#c8c0a8')
  on('under', '#d8b83a').frame(1, 1, 110, 30, '#28201a').text(56, 6, 'NOTHING UNDER', '#28201a', 1, true).text(56, 17, '400 TICKETS', '#a02a1c', 1, true).wear(34, 0.1, '#5a4818', '#e8d070')
}
/** Whatever is outside the line gets sawn off */
function clearOutside(p: Pix, w: number, h: number, inside: (x: number, y: number) => boolean) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!inside(x, y)) p.dot(x, y, null); return p }
