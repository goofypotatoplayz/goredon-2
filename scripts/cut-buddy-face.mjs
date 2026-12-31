/**
 * Takes the drawing of Baby AP3X's face (src/assets/buddy-drawing.png) to pieces, so each piece can move on its own. Out come
 * two pictures. In the first, red is the rings round his eyes and the marks on his cheeks and chin, green is his pupils and
 * blue is his eyebrows. The second is eight mouths, two across and four down: his own first, and seven more done with the same pen.
 *   node scripts/cut-buddy-face.mjs <folder that sharp is in>
 */
import { createRequire } from 'node:module'
const sharp = createRequire(import.meta.url)(process.argv[2] ? `${process.argv[2]}/sharp` : 'sharp')
const OUT = 'public/textures', SIZE = 512
/** The middle of his head in the drawing, and how far it is to the side of it */
const HEAD = { x: 886, y: 505, r: 267 }
const { data, info: { width: w, height: h } } = await sharp('src/assets/buddy-drawing.png').flatten({ background: '#fff' }).greyscale().raw().toBuffer({ resolveWithObject: true })
const seen = new Uint8Array(w * h), bits = []
for (let i = 0; i < w * h; i++) {
  if (seen[i] || data[i] > 150) continue
  const all = [], next = [i]; seen[i] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0
  while (next.length) { const k = next.pop(), x = k % w, y = k / w | 0; all.push(k); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const j = (y + dy) * w + x + dx; if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && !seen[j] && data[j] <= 150) { seen[j] = 1; next.push(j) } } }
  if (all.length > 30) bits.push({ all, x0, x1, y0, y1, solid: all.length / ((x1 - x0) * (y1 - y0)) })
}
const kindOf = b => b.x1 - b.x0 > 450 ? 'outline' : b.solid > 0.6 ? 'pupil' : b.y1 < 400 ? 'brow' : b.y0 > 590 && b.y1 < 665 ? 'mouth' : 'ring'
/** One kind of thing, white on black, drawn over with a fatter pen so it can still be seen when he is the size of a mug */
async function layer(kind, fat) {
  const one = Buffer.alloc(w * h); for (const b of bits) if (kindOf(b) === kind) for (const k of b.all) one[k] = 255
  let pic = sharp(one, { raw: { width: w, height: h, channels: 1 } }); if (kind === 'pupil') pic = sharp(await pic.blur(4).threshold(90).toColourspace('b-w').raw().toBuffer(), { raw: { width: w, height: h, channels: 1 } })
  if (fat) pic = sharp(await pic.blur(fat).linear(9, -60).toColourspace('b-w').raw().toBuffer(), { raw: { width: w, height: h, channels: 1 } })
  return pic.png().toBuffer()
}
const crop = (png, box, W, H) => sharp(png).extract(box).resize(W, H, { fit: 'fill' }).blur(0.6).toColourspace('b-w').raw().toBuffer()
const all = { left: HEAD.x - HEAD.r, top: HEAD.y - HEAD.r, width: HEAD.r * 2, height: HEAD.r * 2 }
const [rings, pupils, brows] = await Promise.all([layer('ring', 3), layer('pupil', 0), layer('brow', 4)].map(async p => crop(await p, all, SIZE, SIZE)))
const face = Buffer.alloc(SIZE * SIZE * 3); for (let i = 0; i < SIZE * SIZE; i++) { face[i * 3] = rings[i]; face[i * 3 + 1] = pupils[i]; face[i * 3 + 2] = brows[i] }
await sharp(face, { raw: { width: SIZE, height: SIZE, channels: 3 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/buddy-face.png`)
// Mouths: a piece of him 1.3 across and 0.65 down, with the middle of it half way to his chin. Red is ink, green is tongue and blue is teeth.
const box = { left: Math.round(HEAD.x - HEAD.r * 0.65), top: Math.round(HEAD.y + HEAD.r * 0.175), width: Math.round(HEAD.r * 1.3), height: Math.round(HEAD.r * 0.65) }, own = await crop(await layer('mouth', 3), box, 256, 128)
const pen = 'fill="none" stroke="#f00" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"', tick = 'M20 34 q-1 16 -11 21 M236 36 q3 17 14 20'
const MOUTHS = [
  '', // His own goes here
  `<path d="M16 40 Q128 66 240 40 Q214 122 128 120 Q42 122 16 40Z" fill="#f00"/><path d="M70 100 Q100 74 132 88 Q168 74 190 98 Q164 116 128 116 Q94 116 70 100Z" fill="#0f0"/><path d="M34 47 Q128 68 222 47 L214 62 Q128 80 42 62Z" fill="#00f"/><path d="${tick}" ${pen}/>`,
  `<ellipse cx="129" cy="64" rx="31" ry="38" fill="#f00"/><path d="M108 84 Q128 68 150 84 Q144 99 129 99 Q113 99 108 84Z" fill="#0f0"/>`,
  `<path d="M44 74 q14 -22 28 -2 t28 -1 t28 1 t28 -2 t28 2 t26 -5" ${pen}/>`,
  `<path d="M66 70 Q120 62 184 74" ${pen}/>`,
  `<path d="M96 58 Q128 76 162 58" ${pen}/>`,
  `<path d="M26 44 Q128 86 232 42 M20 34 q-1 13 -8 16 M238 34 q3 12 10 15" ${pen}/><path d="M118 72 Q116 114 142 114 Q168 112 164 68Z" fill="#0f0" stroke="#f00" stroke-width="8"/><path d="M141 76 L142 92" ${pen}/>`,
  `<path d="M40 44 Q128 30 216 44 Q228 66 214 88 Q128 100 42 88 Q28 66 40 44Z" fill="#00f" stroke="#f00" stroke-width="9"/><path d="M36 66 Q128 70 220 66 M74 40 L76 92 M110 37 L110 95 M146 37 L146 95 M182 40 L180 92" fill="none" stroke="#f00" stroke-width="6"/>`,
]
const cells = await Promise.all(MOUTHS.map(async (d, i) => ({ left: i % 2 * 256, top: (i >> 1) * 128, input: i ? await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="128"><rect width="256" height="128" fill="#000"/>${d}</svg>`)).png().toBuffer() : await sharp(Buffer.from(Array.from(own).flatMap(v => [v, 0, 0])), { raw: { width: 256, height: 128, channels: 3 } }).png().toBuffer() })))
await sharp({ create: { width: 512, height: 512, channels: 3, background: '#000' } }).composite(cells).png({ compressionLevel: 9 }).toFile(`${OUT}/buddy-mouths.png`)
console.log(bits.map(kindOf).join(' '))
