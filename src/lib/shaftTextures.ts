import { dice, sheet } from './cargoTextures'

/** 6.7 m square of lift shaft: riveted hull plate, stained by whatever has been running down it */
export const shaftSheet = () => sheet(512, 512, pen => {
  const random = dice(97)
  pen.fillStyle = '#0d0c0a'; pen.fillRect(0, 0, 512, 512)
  for (const [x, y, w, h, fill] of [[3, 3, 336, 250, '#7d745c'], [343, 3, 166, 250, '#6d6652'], [3, 259, 166, 250, '#6f654d'], [173, 259, 336, 250, '#837659']] as const) {
    pen.fillStyle = fill; pen.fillRect(x, y, w, h)
    pen.fillStyle = 'rgba(238,220,180,0.14)'; pen.fillRect(x, y, w, 3)
    pen.fillStyle = 'rgba(0,0,0,0.5)'; pen.fillRect(x, y + h - 5, w, 5)
    for (let rx = x + 16; rx < x + w - 8; rx += 26) for (const ry of [y + 10, y + h - 13]) {
      pen.fillStyle = 'rgba(0,0,0,0.55)'; pen.beginPath(); pen.arc(rx, ry + 1, 3, 0, 7); pen.fill()
      pen.fillStyle = 'rgba(206,186,146,0.45)'; pen.beginPath(); pen.arc(rx - 0.6, ry - 0.5, 1.8, 0, 7); pen.fill()
    }
  }
  // One plate was replaced and never painted to match
  pen.fillStyle = 'rgba(96,104,98,0.55)'; pen.fillRect(343, 3, 166, 250)
  for (let i = 0; i < 60; i++) {
    const x = random() * 512, y = random() < 0.5 ? 250 : 506, length = 30 + random() * 170, wide = 1.5 + random() * 5
    for (const top of [y, y - 512]) {
      const run = pen.createLinearGradient(0, top, 0, top + length)
      run.addColorStop(0, `rgba(122,58,26,${0.25 + random() * 0.3})`); run.addColorStop(1, 'rgba(90,40,18,0)')
      pen.fillStyle = run; pen.fillRect(x, top, wide, length)
    }
  }
  // Scrapes where the cage swung against the wall
  for (let i = 0; i < 24; i++) { const x = random() * 480, y = 20 + random() * 380; pen.strokeStyle = `rgba(214,196,158,${0.1 + random() * 0.2})`; pen.lineWidth = 0.6 + random() * 1.4; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (random() - 0.5) * 14, y + 20 + random() * 90); pen.stroke() }
  for (let i = 0; i < 14; i++) {
    const r = 60 + random() * 90, x = r + random() * (512 - r * 2), y = r + random() * (512 - r * 2), smudge = pen.createRadialGradient(x, y, 0, x, y, r)
    smudge.addColorStop(0, `rgba(8,7,5,${0.1 + random() * 0.18})`); smudge.addColorStop(1, 'rgba(8,7,5,0)')
    pen.fillStyle = smudge; pen.fillRect(x - r, y - r, r * 2, r * 2)
  }
})

/** Laid over the top of a plate. Sound ones are worn round the edge; condemned ones carry a red cross and a crack. */
export const padSheet = (condemned: boolean) => sheet(256, 256, pen => {
  const random = dice(condemned ? 211 : 151), paint = condemned ? '#c23f24' : '#c9a227'
  pen.lineWidth = 20; pen.strokeStyle = paint; pen.strokeRect(10, 10, 236, 236)
  if (condemned) {
    pen.lineWidth = 17; pen.lineCap = 'round'
    for (const [a, b, c, d] of [[56, 60, 203, 194], [198, 56, 60, 202]]) { pen.beginPath(); pen.moveTo(a, b); pen.quadraticCurveTo((a + c) / 2 + 9, (b + d) / 2 - 6, c, d); pen.stroke() }
  }
  // Boots have taken most of it off
  pen.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 130; i++) { pen.globalAlpha = 0.35 + random() * 0.6; pen.beginPath(); pen.ellipse(random() * 256, random() * 256, 1 + random() * 8, 1 + random() * 3, random() * 3, 0, 7); pen.fill() }
  pen.globalCompositeOperation = 'source-over'; pen.globalAlpha = 1
  if (condemned) {
    pen.strokeStyle = 'rgba(6,5,4,0.95)'; pen.lineWidth = 3.4; pen.beginPath(); pen.moveTo(0, 88)
    let y = 88
    for (let x = 0; x <= 256; x += 16) { y += (random() - 0.44) * 24; pen.lineTo(x, y); if (random() < 0.4) { pen.lineTo(x + 14, y + (random() - 0.5) * 60); pen.moveTo(x, y) } }
    pen.stroke()
  }
}, false)

/** Light spilling out of a lamp onto the plates round it */
export const spillSheet = () => sheet(128, 128, pen => {
  const g = pen.createRadialGradient(64, 64, 2, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,196,112,.8)'); g.addColorStop(0.25, 'rgba(255,170,84,.3)'); g.addColorStop(1, 'rgba(255,150,60,0)')
  pen.fillStyle = g; pen.fillRect(0, 0, 128, 128)
}, false)
