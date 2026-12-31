/**
 * The sand in the bottom of the empty tanks at the waterpark. Nobody photographed this one: it is raked by water that has
 * gone, silted where it stood longest, and full of what the fish left behind. Same two pictures as scripts/pack-park-surfaces.mjs
 * makes: its colour, and which way it leans (red and green) with how rough it is (blue).
 *   node scripts/paint-sand.mjs <node_modules with sharp>
 */
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const sharp = createRequire(join(resolve(process.argv[2]), 'x.js'))('sharp'), S = 1024, OUT = resolve('public/textures/btm')
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Soft blotches that join up at the edges */
function clouds(seed, across, octaves = 4) {
  const r = dice(seed), out = new Float32Array(S * S); let weight = 0
  for (let o = 0; o < octaves; o++) {
    const n = across << o, k = 0.55 ** o, grid = Float32Array.from({ length: n * n }, r); weight += k
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), g = (c, d) => grid[(j + d) % n * n + (i + c) % n]; out[y * S + x] += k * ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q) }
  }
  return out.map(v => v / weight)
}
const bend = clouds(811, 3), silt = clouds(821, 4), grit = clouds(823, 128, 3), worn = clouds(827, 6), high = new Float32Array(S * S), bits = new Float32Array(S * S), dark = new Float32Array(S * S), r = dice(829)
// Ripples, never straight and rubbed out in places
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, wave = 0.5 + 0.5 * Math.sin((y / S * 13 + (bend[k] - 0.5) * 7 + Math.sin(x / S * Math.PI * 2) * 0.4) * Math.PI * 2); high[k] = wave ** 1.6 * 0.6 * step(0.36, 0.6, worn[k]) + grit[k] * 0.35 }
// Broken shell, gravel and scale
for (let n = 0; n < 1500; n++) {
  const cx = r() * S, cy = r() * S, wide = 1.2 + r() ** 5 * 9, flat = 0.5 + r() * 0.5, turn = r() * 3.14, pale = r() < 0.55 ? 0.35 + r() * 0.3 : -0.3 - r() * 0.35, c = Math.cos(turn), s = Math.sin(turn), reach = Math.ceil(wide) + 1
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const a = (dx * c + dy * s) / wide, b = (dy * c - dx * s) / (wide * flat), d = Math.hypot(a, b) + 0.18 * Math.sin(Math.atan2(b, a) * 5 + n); if (d > 1) continue; const k = (Math.floor(cy + dy) + S) % S * S + (Math.floor(cx + dx) + S) % S; bits[k] = pale; high[k] += (1 - d * d) * 0.5; dark[(k + S * 2 + 1) % (S * S)] = 0.3 }
}
const colour = new Uint8Array(S * S * 3), leans = new Uint8Array(S * S * 3), byte = v => Math.max(0, Math.min(255, Math.round(v)))
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const k = y * S + x, i = k * 3, damp = step(0.5, 0.68, silt[k]), light = 0.72 + 0.3 * high[k] + (grit[k] - 0.5) * 0.7 - (bits[k] ? 0 : dark[k] * 0.4) + bits[k] * 0.45
  const c = [186, 172, 138].map((v, q) => (v * (1 - damp * 0.62) + [74, 78, 50][q] * damp * 0.55) * light); for (let q = 0; q < 3; q++) colour[i + q] = byte(c[q])
  leans[i] = byte(128 - (high[y * S + (x + 1) % S] - high[k]) * 210); leans[i + 1] = byte(128 + (high[(y + 1) % S * S + x] - high[k]) * 210); leans[i + 2] = byte(238 - damp * 70)
}
const save = (data, name) => sharp(data, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 76, smartSubsample: true, effort: 5 }).toFile(join(OUT, name))
await Promise.all([save(colour, 'sand.webp'), save(leans, 'sand-d.webp')])
