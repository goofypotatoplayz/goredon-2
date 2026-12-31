import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { AREAS, SPAWN, type Spot } from './cargoLayout'

type Pen = CanvasRenderingContext2D
/** Repeatable random numbers, so every visitor sees the same ship */
export function dice(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647 }

/** Canvases draw with whatever lettering has arrived, so anything lettered is drawn again once the fonts are in */
const lettering = typeof document === 'undefined' || !document.fonts ? null : () => Promise.all(['48px "Saira Stencil"', '48px Marker', '600 48px "Saira Condensed"'].map(font => document.fonts.load(font)))
export function sheet(width: number, height: number, draw: (pen: Pen) => void, repeat = true, lettered = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4
  if (lettered) void lettering?.().then(() => { const pen = canvas.getContext('2d')!; pen.clearRect(0, 0, width, height); draw(pen); texture.needsUpdate = true }).catch(() => {})
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}
/** Dirt, scratches and damp that carry on across the edges */
function grime(pen: Pen, size: number, seed: number, strength: number) {
  const random = dice(seed)
  const wrapped = (x: number, y: number, r: number, paint: (x: number, y: number) => void) => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) paint(x + dx, y + dy) }
  for (let i = 0; i < 46; i++) {
    const r = 14 + random() * 70, dark = random() < 0.7, level = strength * (0.05 + random() * 0.14)
    wrapped(random() * size, random() * size, r, (x, y) => {
      const smudge = pen.createRadialGradient(x, y, 0, x, y, r)
      smudge.addColorStop(0, dark ? `rgba(4,7,10,${level})` : `rgba(120,86,58,${level * 0.7})`); smudge.addColorStop(1, 'rgba(0,0,0,0)')
      pen.fillStyle = smudge; pen.fillRect(x - r, y - r, r * 2, r * 2)
    })
  }
  for (let i = 0; i < 70; i++) {
    const x = random() * size, y = random() * size, length = 6 + random() * 46, angle = random() * Math.PI
    pen.strokeStyle = random() < 0.5 ? `rgba(200,215,225,${0.05 + random() * 0.1})` : `rgba(0,0,0,${0.12 + random() * 0.2})`
    pen.lineWidth = 0.6 + random() * 1.2; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length); pen.stroke()
  }
}
function plate(pen: Pen, x: number, y: number, w: number, h: number, fill: string) {
  pen.fillStyle = fill; pen.fillRect(x, y, w, h)
  pen.fillStyle = 'rgba(210,228,240,0.13)'; pen.fillRect(x, y, w, 3); pen.fillRect(x, y, 3, h)
  pen.fillStyle = 'rgba(0,0,0,0.5)'; pen.fillRect(x, y + h - 4, w, 4); pen.fillRect(x + w - 4, y, 4, h)
  for (const [bx, by] of [[12, 12], [w - 14, 12], [12, h - 14], [w - 14, h - 14]]) { pen.fillStyle = 'rgba(0,0,0,0.55)'; pen.beginPath(); pen.arc(x + bx, y + by, 4.4, 0, 7); pen.fill(); pen.fillStyle = 'rgba(190,206,216,0.4)'; pen.beginPath(); pen.arc(x + bx - 0.8, y + by - 0.8, 2.6, 0, 7); pen.fill() }
}

/** 3 m of wall, floor to ceiling: a kick plate, two rows of panels, a pipe run and a vent */
export const wallSheet = () => sheet(512, 512, pen => {
  pen.fillStyle = '#12130f'; pen.fillRect(0, 0, 512, 512)
  plate(pen, 3, 6, 250, 118, '#5d5f57'); plate(pen, 259, 6, 250, 118, '#52544c')
  plate(pen, 3, 170, 336, 226, '#6b6c61'); plate(pen, 345, 170, 164, 226, '#4c4e46')
  plate(pen, 3, 402, 506, 106, '#37362f')
  // Pipes between the rows
  for (const [y, h, a, b] of [[129, 15, '#7d8b94', '#29333b'], [148, 17, '#8a5f3c', '#2d2019']] as const) { const g = pen.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, b); g.addColorStop(0.35, a); g.addColorStop(1, '#0b0f12'); pen.fillStyle = g; pen.fillRect(0, y, 512, h) }
  for (const x of [60, 230, 420]) { pen.fillStyle = '#1b242b'; pen.fillRect(x, 126, 16, 42); pen.fillStyle = 'rgba(200,215,225,0.2)'; pen.fillRect(x, 126, 3, 42) }
  for (let y = 206; y < 366; y += 14) { pen.fillStyle = '#080c0f'; pen.fillRect(368, y, 118, 7); pen.fillStyle = 'rgba(190,206,216,0.2)'; pen.fillRect(368, y + 7, 118, 2) }
  pen.fillStyle = '#b08a2c'; pen.fillRect(3, 398, 506, 7)
  pen.fillStyle = '#171d1f'; for (let x = 0; x < 512; x += 28) { pen.beginPath(); pen.moveTo(x, 398); pen.lineTo(x + 12, 398); pen.lineTo(x + 5, 405); pen.lineTo(x - 7, 405); pen.fill() }
  // Rust weeping from the seams
  const random = dice(41)
  for (let i = 0; i < 26; i++) { const x = random() * 512, y = random() < 0.5 ? 168 : 396, length = 24 + random() * 90, run = pen.createLinearGradient(0, y, 0, y + length); run.addColorStop(0, `rgba(112,62,30,${0.25 + random() * 0.35})`); run.addColorStop(1, 'rgba(80,40,20,0)'); pen.fillStyle = run; pen.fillRect(x, y, 2 + random() * 5, length) }
  grime(pen, 512, 17, 1.5)
})
/** 2 m of deck: four worn tread plates */
export const floorSheet = () => sheet(512, 512, pen => {
  pen.fillStyle = '#0e0f0c'; pen.fillRect(0, 0, 512, 512)
  for (const [x, y, c] of [[0, 0, '#44443c'], [256, 0, '#3d3d36'], [0, 256, '#3b3a33'], [256, 256, '#47463d']] as const) {
    plate(pen, x + 3, y + 3, 250, 250, c)
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { pen.save(); pen.translate(x + 36 + i * 23, y + 36 + j * 23); pen.rotate((i + j) % 2 ? 0.78 : -0.78); pen.fillStyle = 'rgba(0,0,0,0.35)'; pen.fillRect(-7, -1, 15, 5); pen.fillStyle = 'rgba(178,196,207,0.24)'; pen.fillRect(-7, -2.5, 14, 4); pen.restore() }
  }
  grime(pen, 512, 23, 2)
})
export const ceilingSheet = () => sheet(512, 512, pen => {
  pen.fillStyle = '#0c0d0a'; pen.fillRect(0, 0, 512, 512)
  plate(pen, 3, 3, 330, 250, '#2c2c26'); plate(pen, 3, 259, 330, 250, '#282822')
  for (const [x, w, c] of [[348, 34, '#54626c'], [390, 22, '#6b4b32'], [420, 46, '#3f4b54'], [476, 26, '#5c6a73']] as const) { const g = pen.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#0a0d10'); g.addColorStop(0.4, c); g.addColorStop(1, '#090c0f'); pen.fillStyle = g; pen.fillRect(x, 0, w, 512) }
  for (const y of [90, 340]) { pen.fillStyle = '#161d23'; pen.fillRect(342, y, 168, 20) }
  grime(pen, 512, 31, 1.6)
})
/** Greyscale wear laid over everything in the kit */
export const wearSheet = () => sheet(256, 256, pen => { pen.fillStyle = '#d8dcdf'; pen.fillRect(0, 0, 256, 256); grime(pen, 256, 53, 2) })

/** Soft round-edged cloud that tiles, for mist */
export const mistSheet = () => sheet(256, 256, pen => {
  const random = dice(71)
  for (let i = 0; i < 60; i++) {
    const x = random() * 256, y = random() * 256, r = 24 + random() * 46, level = 0.06 + random() * 0.12
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, `rgba(255,255,255,${level})`); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2) }
  }
})
export const spaceSheet = () => sheet(1024, 512, pen => {
  pen.fillStyle = '#02030a'; pen.fillRect(0, 0, 1024, 512)
  const random = dice(97)
  for (let i = 0; i < 40; i++) {
    const x = random() * 1024, y = 256 + (random() - 0.5) * 330 * (0.4 + 0.6 * Math.sin(x / 1024 * Math.PI * 2 + 1)), r = 50 + random() * 130, tint = ['30,42,74', '44,38,58', '22,56,66', '66,42,34'][i % 4]
    for (const dx of [-1024, 0, 1024]) { const g = pen.createRadialGradient(x + dx, y, 0, x + dx, y, r); g.addColorStop(0, `rgba(${tint},${0.07 + random() * 0.14})`); g.addColorStop(1, `rgba(${tint},0)`); pen.fillStyle = g; pen.fillRect(x + dx - r, y - r, r * 2, r * 2) }
  }
})
export const planetSheet = () => sheet(512, 256, pen => {
  const random = dice(13)
  for (let y = 0; y < 256; y++) { const band = Math.sin(y * 0.11) + Math.sin(y * 0.037 + 2) * 1.4 + Math.sin(y * 0.31) * 0.4; pen.fillStyle = `hsl(${206 + band * 9},${42 + band * 7}%,${27 + band * 6}%)`; pen.fillRect(0, y, 512, 1) }
  for (let i = 0; i < 90; i++) { const y = random() * 256; pen.fillStyle = `rgba(190,220,240,${random() * 0.12})`; pen.beginPath(); pen.ellipse(random() * 512, y, 20 + random() * 90, 1 + random() * 4, 0, 0, 7); pen.fill() }
  const night = pen.createLinearGradient(0, 0, 512, 0); night.addColorStop(0, 'rgba(0,2,8,0.96)'); night.addColorStop(0.3, 'rgba(0,2,8,0.1)'); night.addColorStop(0.5, 'rgba(0,2,8,0)'); night.addColorStop(0.8, 'rgba(0,2,8,0.92)'); night.addColorStop(1, 'rgba(0,2,8,0.96)')
  pen.fillStyle = night; pen.fillRect(0, 0, 512, 256)
})

export const SIGN_NAMES = [...new Set(AREAS.flatMap(a => a.name ?? []))]
export const SIGN_ROW = 96
/** All door signs under each other on one sheet */
export const signSheet = () => sheet(768, SIGN_ROW * SIGN_NAMES.length, pen => {
  SIGN_NAMES.forEach((name, i) => {
    const safe = name === 'SAFE ZONE', y = i * SIGN_ROW, random = dice(i * 31 + 7)
    pen.fillStyle = safe ? '#c9a227' : '#191a15'; pen.fillRect(0, y, 768, SIGN_ROW)
    pen.strokeStyle = safe ? '#1c1a12' : '#8d8877'; pen.lineWidth = 4; pen.strokeRect(8, y + 8, 752, SIGN_ROW - 16)
    pen.fillStyle = safe ? '#1c1a12' : '#e2d9c0'; pen.font = '62px "Saira Stencil", Impact, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(name, 384, y + SIGN_ROW / 2 + 5, 710)
    for (let k = 0; k < 40; k++) { pen.fillStyle = safe ? 'rgba(60,44,10,.5)' : 'rgba(10,11,8,.75)'; pen.beginPath(); pen.ellipse(random() * 768, y + random() * SIGN_ROW, 1 + random() ** 3 * 16, 1 + random() * 3, random() * 3, 0, 7); pen.fill() }
  })
}, false, true)

/** The deck plan on the wall, with a dot where it hangs */
export const planSheet = (here: Spot) => sheet(640, 1024, pen => {
  pen.fillStyle = '#b8ad8f'; pen.fillRect(0, 0, 640, 1024)
  const xs = AREAS.flatMap(a => a.points.map(p => p.x)), zs = AREAS.flatMap(a => a.points.map(p => p.z)), low = Math.min(...xs), top = Math.min(...zs)
  const scale = Math.min(560 / (Math.max(...xs) - low), 880 / (Math.max(...zs) - top)), X = (x: number) => 40 + (x - low) * scale, Y = (z: number) => 110 + (z - top) * scale
  const trace = (points: Spot[]) => { pen.beginPath(); points.forEach(p => pen.lineTo(X(p.x), Y(p.z))); pen.closePath() }
  pen.lineWidth = 5; pen.strokeStyle = '#2b2a22'; AREAS.forEach(a => { trace(a.points); pen.stroke() })
  AREAS.forEach(a => { trace(a.points); pen.fillStyle = a.id === 'spawn' ? '#c9a227' : a.id === 'plasma' ? '#7f93a0' : a.id.endsWith('flesh') ? '#a8604c' : a.name ? '#cfc6ac' : '#a59b7e'; pen.fill() })
  pen.textAlign = 'center'; pen.fillStyle = '#231f17'; pen.font = '58px "Saira Stencil", Impact, sans-serif'; pen.fillText('CS-07 DECK PLAN', 320, 74, 590)
  pen.font = '600 21px "Saira Condensed", sans-serif'
  for (const a of AREAS) {
    if (!a.name || a.id === 'thruster-bay') continue
    const x = a.points.reduce((s, p) => s + p.x, 0) / a.points.length, z = a.points.reduce((s, p) => s + p.z, 0) / a.points.length
    a.name.split(' ').forEach((word, i, all) => pen.fillText(word, X(x), Y(z) + (i - (all.length - 1) / 2) * 19 + 6))
  }
  // Somebody has been keeping score
  pen.strokeStyle = '#26418f'; pen.lineWidth = 5; pen.beginPath(); pen.ellipse(X(here.x), Y(here.z), 26, 21, 0.2, 0.3, 6.9); pen.stroke()
  pen.fillStyle = '#26418f'; pen.font = '40px Marker, cursive'; pen.textAlign = 'left'; pen.fillText('me', X(here.x) + 30, Y(here.z) + 26)
  pen.strokeStyle = '#9c3522'; pen.fillStyle = '#9c3522'
  for (const [id, note] of [['captain', 'dead'], ['gym', 'dead'], ['gun', 'loud'], ['dock', 'it woke here'], ['flesh', 'since WHEN']] as const) { const a = AREAS.find(one => one.id === id)!, x = X(a.points.reduce((s, p) => s + p.x, 0) / a.points.length), z = Y(Math.max(...a.points.map(p => p.z))) - 14; pen.fillText(note, x - 34, z) }
  const random = dice(37)
  for (let i = 0; i < 24; i++) { const x = random() * 640, y = random() * 1024, r = 30 + random() * 150, g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(74,50,18,${0.05 + random() * 0.13})`); g.addColorStop(1, 'rgba(74,50,18,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 640, 1024) }
}, false, true)
export const HERE = SPAWN

/** What someone hiding in a locker sees: a door with slits */
export const slitSheet = () => sheet(256, 512, pen => {
  pen.fillStyle = '#07090b'; pen.fillRect(0, 0, 256, 512)
  for (let y = 60; y < 460; y += 22) { pen.clearRect(34, y, 188, 9); pen.fillStyle = 'rgba(120,140,150,0.35)'; pen.fillRect(34, y + 9, 188, 2) }
}, false)
/** Red haze that thickens towards the edges */
export const hazeSheet = () => sheet(256, 256, pen => {
  const g = pen.createRadialGradient(128, 128, 42, 128, 128, 128); g.addColorStop(0, 'rgba(160,0,8,0)'); g.addColorStop(0.55, 'rgba(170,0,10,0.4)'); g.addColorStop(1, 'rgba(120,0,6,0.95)')
  pen.fillStyle = g; pen.fillRect(0, 0, 256, 256)
}, false)
