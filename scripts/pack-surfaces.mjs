/**
 * Turns photographs of real surfaces into the ones the mall and the beach shop are covered in. All of them are CC0, from
 * polyhaven.com. Each surface comes out as two pictures: its colour, and everything the light needs to know about it
 * (which way it leans in red and green, how rough it is in blue).
 *   node scripts/pack-surfaces.mjs <folder with t/ and h/ in it> <node_modules with sharp>
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const [from, modules] = process.argv.slice(2).map(p => resolve(p)), sharp = createRequire(join(modules, 'x.js'))('sharp'), OUT = resolve('public/textures/btm')
mkdirSync(OUT, { recursive: true })
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const raw = async (img, s) => new Float32Array(await img.resize(s, s, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer())
const photo = (name, kind) => sharp(join(from, 't', `${name}_${kind}.jpg`))
const load = async (name, s) => ({ s, d: await raw(photo(name, 'd'), s), n: await raw(photo(name, 'n'), s), a: await raw(photo(name, 'a'), s) })
/** Lays a surface out more than once across a bigger picture */
const tiled = (p, s) => { const out = { s }; for (const k of ['d', 'n', 'a']) { const o = out[k] = new Float32Array(s * s * 3); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let c = 0; c < 3; c++) o[(y * s + x) * 3 + c] = p[k][(y % p.s * p.s + x % p.s) * 3 + c] } return out }
/** Big soft blotches that join up at the edges */
function clouds(s, seed, cells) {
  const r = dice(seed), out = new Float32Array(s * s)
  let weight = 0
  for (let o = 0; o < 4; o++) {
    const n = cells << o, k = 0.55 ** o, grid = Float32Array.from({ length: n * n }, r); weight += k
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / s * n, v = y / s * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), g = (c, d) => grid[(j + d) % n * n + (i + c) % n]; out[y * s + x] += k * ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q) }
  }
  return out.map(v => v / weight)
}
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Colour as it was: greyer, tinted, and darker where the light cannot get into the gaps */
const grade = (p, { grey = 0, tint = [1, 1, 1], ao = 0.7 }) => { for (let i = 0; i < p.d.length; i += 3) { const l = p.d[i] * 0.3 + p.d[i + 1] * 0.59 + p.d[i + 2] * 0.11, o = 1 - ao + ao * p.a[i] / 255; for (let c = 0; c < 3; c++) p.d[i + c] = (p.d[i + c] * (1 - grey) + l * grey) * tint[c] * o } return p }
/** Breaks a tiled floor: real cracks run across it, and in places the tile has gone and left what was under it */
async function broken(p, seed, lost, crackSize = 1) {
  const s = p.s, under = await load('cracked_concrete', s), rough = await load('concrete_debris', s / 2), bed = tiled(rough, s), patch = clouds(s, seed, 3), damp = clouds(s, seed + 7, 5), soft = await raw(sharp(Buffer.from(Uint8Array.from(under.d)), { raw: { width: s, height: s, channels: 3 } }).blur(s / 60), s)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = (y * s + x) * 3, cx = Math.floor(x * crackSize) % s, cy = Math.floor(y * crackSize) % s, j = (cy * s + cx) * 3, crack = step(8, 34, soft[j] - under.d[j]) * step(0.47, 0.58, damp[y * s + x]), gone = step(lost, lost + 0.012, patch[y * s + x]), dirt = 0.62 + 0.38 * step(0.36, 0.6, damp[(y * s + x + s * 37) % (s * s)])
    for (let c = 0; c < 3; c++) {
      p.d[i + c] = (p.d[i + c] * dirt * (1 - crack * 0.68)) * (1 - gone) + bed.d[i + c] * 0.62 * gone
      if (c < 2) p.n[i + c] = (p.n[i + c] + (under.n[j + c] - 128) * crack * 1.4) * (1 - gone) + bed.n[i + c] * gone
      // Where the floor is worn smooth it is also wet
      p.a[i + c] = (p.a[i + c] * (0.55 + 0.45 * step(0.4, 0.56, damp[y * s + x])) + crack * 90) * (1 - gone) + 235 * gone
    }
  }
  return p
}
/** Hung ceiling: eight tiles by eight in a tin grid, some wet, some gone */
async function ceiling() {
  const s = 1024, p = tiled(await load('ceiling_interior', 256), s), stain = clouds(s, 91, 4), r = dice(37), cell = s / 8, gone = new Set([6, 29, 30, 44, 59]), sag = Array.from({ length: 64 }, () => [r() - 0.5, r() - 0.5, 0.82 + r() * 0.2]), speck = clouds(s, 5, 128)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = (y * s + x) * 3, k = Math.floor(y / cell) * 8 + Math.floor(x / cell), u = x % cell, v = y % cell, edge = Math.min(u, v, cell - u, cell - v), bar = edge < 4, wet = step(0.6, 0.68, stain[y * s + x]), rim = wet * (1 - step(0.66, 0.74, stain[y * s + x])), hole = gone.has(k) && !bar, pit = step(0.62, 0.7, speck[y * s + x])
    const base = bar ? [150, 146, 134] : hole ? [9, 9, 9] : [178, 171, 156].map(c => c * sag[k][2] * (1 - pit * 0.3)), shade = 1 - step(9, 4, edge) * 0.35 * (bar ? 0 : 1), brown = [1 - wet * 0.18 - rim * 0.2, 1 - wet * 0.26 - rim * 0.27, 1 - wet * 0.38 - rim * 0.3]
    for (let c = 0; c < 3; c++) p.d[i + c] = base[c] * shade * brown[c]
    p.n[i] = 128 + (bar ? (u < 4 ? -1 : u > cell - 4 ? 1 : 0) * 40 : sag[k][0] * 26 + (p.n[i] - 128)); p.n[i + 1] = 128 + (bar ? (v < 4 ? 1 : v > cell - 4 ? -1 : 0) * 40 : sag[k][1] * 26 + (p.n[i + 1] - 128)); p.a[i + 1] = bar ? 120 : 236; p.a[i] = 255
  }
  return p
}
async function save(name, p, small, quality = 74) {
  const s = p.s, d = Uint8Array.from(p.d, v => Math.max(0, Math.min(255, Math.round(v)))), n = new Uint8Array(s * s * 3), img = data => sharp(Buffer.from(data), { raw: { width: s, height: s, channels: 3 } })
  for (let i = 0; i < n.length; i += 3) { n[i] = Math.max(0, Math.min(255, p.n[i])); n[i + 1] = Math.max(0, Math.min(255, p.n[i + 1])); n[i + 2] = Math.max(0, Math.min(255, p.a[i + 1])) }
  await img(d).webp({ quality, smartSubsample: true, effort: 5 }).toFile(join(OUT, `${name}.webp`)); await img(n).resize(small, small).webp({ quality: 76, smartSubsample: true, effort: 5 }).toFile(join(OUT, `${name}-d.webp`))
}
const plain = async (name, source, s, small, look = {}) => save(name, grade(await load(source, s), look), small)
const both = async (name, source, s, small, seed, lost, look, crackSize) => save(name, await broken(grade(tiled(await load(source, s / 2), s), look), seed, lost, crackSize), small, 70)
const jobs = [
  plain('plaster', 'worn_plaster_wall', 1024, 1024, { tint: [1.12, 1.08, 1] }), plain('pink', 'peeling_painted_wall', 1024, 1024, { grey: 0.25 }), plain('brick', 'damaged_plaster', 1024, 1024), plain('concrete', 'concrete_wall_008', 512, 512, { grey: 0.2 }), plain('terrazzo', 'rough_plaster_broken', 1024, 1024, { grey: 0.35 }),
  both('tile', 'interior_tiles', 2048, 1024, 19, 0.655, { grey: 0.15 }), both('slate', 'floor_tiles_08', 2048, 1024, 43, 0.63, {}), both('checker', 'floor_tiles_06', 1024, 512, 71, 0.68, {}),
  plain('lino', 'old_linoleum_flooring_01', 1024, 512, { grey: 0.45, tint: [0.7, 0.7, 0.7] }), plain('carpet', 'dirty_carpet', 512, 512, { tint: [1.5, 1.3, 1.3] }), plain('boards', 'wood_floor_worn', 1024, 512, { grey: 0.55, tint: [0.78, 0.76, 0.74] }), plain('screed', 'cracked_concrete', 1024, 1024),
  ceiling().then(p => save('ceiling', p, 512)), plain('step', 'rusty_metal_04', 512, 512, { grey: 0.3 }), plain('metal', 'rusty_metal_05', 1024, 512, { grey: 0.2 }), plain('wood', 'wood_table_worn', 1024, 512, { grey: 0.2, tint: [1.25, 1.2, 1.15] }), plain('plank', 'weathered_brown_planks', 1024, 512, { tint: [1.25, 1.2, 1.15] }),
  plain('bamboo', 'bamboo_wall_02', 1024, 1024, { grey: 0.3, tint: [1.22, 1.2, 1.12] }), plain('cane', 'bamboo_wall', 1024, 512, { grey: 0.3, tint: [1.22, 1.2, 1.12] }), plain('deck', 'wood_floor_deck', 1024, 1024, { grey: 0.72, tint: [2.05, 2.0, 1.86], ao: 0.5 }), plain('painted', 'wood_peeling_paint_weathered', 1024, 512, { tint: [1.2, 1.35, 1.35] }),
  (async () => { const cut = kind => raw(sharp(join(from, 't', `reed_roof_04_${kind}.jpg`)).extract({ left: 0, top: 110, width: 1024, height: 900 }), 1024); await save('thatch', grade({ s: 1024, d: await cut('d'), n: await cut('n'), a: await cut('a') }, { tint: [1.15, 1.05, 0.9] }), 512) })(),
  // Bare rust, for him
  plain('rust', 'rusty_metal_04', 1024, 1024, { grey: 0.1 }), plain('rust2', 'rust_coarse_01', 1024, 1024, {}),
]
/** What Mr. Peanut is made of: a net of ridges moulded into fibreglass, painted once, a long time ago. Goes once round him and once up him. */
jobs.push((async () => {
  const s = 1024, H = new Float32Array(s * s), out = { s, d: new Float32Array(s * s * 3), n: new Float32Array(s * s * 3), a: new Float32Array(s * s * 3) }, N = 14, R = 23, r = dice(83), bump = Array.from({ length: N * R }, () => [r() - 0.5, r() - 0.5]), wide = clouds(s, 61, 5), fine = clouds(s, 67, 24), grit = clouds(s, 71, 90), damp = clouds(s, 73, 3), run = clouds(s, 79, 40), old = await load('rough_plaster_broken', s), crackd = await load('cracked_concrete', s), soft = await raw(sharp(Buffer.from(Uint8Array.from(crackd.d)), { raw: { width: s, height: s, channels: 3 } }).blur(s / 60), s)
  const wave = (i, v) => (i + 0.5) / N + 0.012 * Math.sin(Math.PI * 2 * (3 * v) + i * 2.1) + 0.006 * Math.sin(Math.PI * 2 * 7 * v + i)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s; let h = 0
    for (let i = -1; i <= N; i++) { const d = Math.abs(u - wave(i, v)); if (d < 0.05) h = Math.max(h, Math.exp(-((d / 0.0105) ** 2))) }
    const col = Math.floor(u * N - 0.5 + N) % N, across = (u * N - 0.5 + N) % 1
    for (let j = -1; j <= R; j++) { const b = bump[((j + R) % R) * N + col], at = (j + (col % 2) * 0.5 + b[0] * 0.5 + (across - 0.5) * b[1] * 1.3) / R, d = Math.abs(v - at); if (d < 0.03) h = Math.max(h, 0.72 * Math.exp(-((d / 0.0075) ** 2))) }
    H[y * s + x] = h
  }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const k = y * s + x, i = k * 3, at = (a, b) => H[((y + b + s) % s) * s + (x + a + s) % s], h = H[k], w = wide[k] * 0.62 + fine[k] * 0.38 + h * 0.07 + (grit[k] - 0.5) * 0.09, chip = step(0.6, 0.612, w), rim = step(0.585, 0.6, w) * (1 - chip), bare = step(0.655, 0.665, w), crack = step(9, 30, soft[i] - crackd.d[i]) * step(0.45, 0.55, damp[k]), dirt = Math.min(1, (1 - h) * 0.5 * step(0.35, 0.65, fine[k]) + step(0.52, 0.66, damp[k]) * 0.6 + step(0.56, 0.7, run[(y >> 3) * s + x]) * 0.35), tone = 0.86 + 0.24 * wide[k] + 0.12 * (grit[k] - 0.5)
    const paint = [190, 144, 88].map((c, q) => c * tone * (0.7 + 0.34 * h) * (0.75 + 0.25 * old.d[i + q] / 150)), primer = [204, 196, 172], under = [118, 112, 92].map(c => c * (0.7 + 0.6 * grit[k])), moss = step(0.62, 0.72, damp[k]) * (1 - h) * 0.55
    for (let c = 0; c < 3; c++) { let q = paint[c]; q = q * (1 - rim * 0.7) + 232 * rim * 0.7; q = q * (1 - chip) + primer[c] * chip; q = q * (1 - bare) + under[c] * bare; q *= 1 - crack * 0.85; q = q * (1 - dirt * 0.62) + [44, 36, 25][c] * dirt * 0.62; out.d[i + c] = q * (1 - moss) + [58, 66, 34][c] * moss }
    const lift = 210, edge = (a, b) => step(0.6, 0.612, wide[((y + b + s) % s) * s + (x + a + s) % s] * 0.62 + fine[((y + b + s) % s) * s + (x + a + s) % s] * 0.38 + at(a, b) * 0.07) * 0.1
    out.n[i] = 128 - (at(1, 0) - at(-1, 0) - edge(1, 0) + edge(-1, 0)) * lift; out.n[i + 1] = 128 + (at(0, 1) - at(0, -1) - edge(0, 1) + edge(0, -1)) * lift; out.a[i] = 255; out.a[i + 1] = 118 + chip * 100 + dirt * 95 + (grit[k] - 0.5) * 60
  }
  await save('shell', out, 1024, 80)
})())
/** Gloss paint over fibreglass: the white parts of him, and whatever colour they are tinted */
jobs.push((async () => {
  const s = 1024, out = { s, d: new Float32Array(s * s * 3), n: new Float32Array(s * s * 3), a: new Float32Array(s * s * 3) }, wide = clouds(s, 161, 6), fine = clouds(s, 167, 28), grit = clouds(s, 171, 90), damp = clouds(s, 173, 4), run = clouds(s, 179, 46), crackd = await load('cracked_concrete', s), soft = await raw(sharp(Buffer.from(Uint8Array.from(crackd.d)), { raw: { width: s, height: s, channels: 3 } }).blur(s / 60), s), W = k => wide[k] * 0.6 + fine[k] * 0.4 + (grit[k] - 0.5) * 0.1
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const k = y * s + x, i = k * 3, w = W(k), chip = step(0.6, 0.61, w), bare = step(0.64, 0.65, w), crack = step(9, 28, soft[i] - crackd.d[i]) * step(0.42, 0.52, damp[k]), dirt = Math.min(1, step(0.44, 0.7, fine[k]) * 0.5 + step(0.5, 0.66, damp[k]) * 0.45 + step(0.54, 0.7, run[(y >> 4) * s + x]) * 0.5)
    for (let c = 0; c < 3; c++) { let q = [226, 218, 198][c] * (0.9 + 0.16 * wide[k]); q = q * (1 - chip) + [146, 137, 116][c] * chip; q = q * (1 - bare) + [88, 74, 56][c] * (0.7 + 0.6 * grit[k]) * bare; q *= 1 - crack * 0.8; out.d[i + c] = q * (1 - dirt * 0.5) + [62, 48, 30][c] * dirt * 0.5 }
    const e = (a, b) => step(0.6, 0.61, W(((y + b + s) % s) * s + (x + a + s) % s))
    out.n[i] = 128 + (e(1, 0) - e(-1, 0)) * 46; out.n[i + 1] = 128 - (e(0, 1) - e(0, -1)) * 46; out.a[i] = 255; out.a[i + 1] = 92 + chip * 130 + dirt * 95
  }
  await save('enamel', out, 512, 78)
})())
/** Glass nobody has cleaned: dust that has settled towards the bottom, rain marks and scratches. How thick it is, in alpha. */
jobs.push((async () => {
  const s = 512, dust = clouds(s, 3, 4), fine = clouds(s, 9, 48), r = dice(5), run = Float32Array.from({ length: s }, () => r()), out = new Uint8Array(s * s * 4)
  let lines = ''; for (let i = 0; i < 46; i++) { const x = r() * s, y = r() * s; lines += `<path d="M${x} ${y}q${(r() - 0.5) * 60} ${(r() - 0.5) * 60} ${(r() - 0.5) * 150} ${(r() - 0.5) * 90}" stroke="#fff" stroke-width="${0.5 + r()}" stroke-opacity="${0.3 + r() * 0.6}" fill="none"/>` }
  const scratch = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="100%" height="100%"/>${lines}<path d="M330 0L300 90L345 150L310 240L380 330M300 90L190 130L120 110M345 150L450 170L512 150M310 240L200 300" stroke="#fff" stroke-width="2" fill="none"/></svg>`)).extractChannel(0).raw().toBuffer()
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = y * s + x, streak = (run[x] + run[(x + 1) % s] + run[(x + 2) % s]) / 3; out.set([176, 168, 150], i * 4); out[i * 4 + 3] = Math.min(235, 20 + step(0.36, 0.72, dust[i]) * 110 * (0.6 + 0.8 * fine[i]) + step(0.6, 0.75, streak) * 26 + scratch[i] * 0.55) }
  await sharp(Buffer.from(out), { raw: { width: s, height: s, channels: 4 } }).webp({ quality: 80, alphaQuality: 80 }).toFile(join(OUT, 'glass.webp'))
})())
/** The sky over the dome, straight up in the middle and 78 degrees off that at the edge */
jobs.push((async () => {
  const s = 1536, W = 4096, H = 2048, sky = await sharp(join(from, 'h/rogland_clear_night.jpg')).resize(W, H).raw().toBuffer(), out = new Uint8Array(s * s * 3)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = (x + 0.5) / s * 2 - 1, v = (y + 0.5) / s * 2 - 1, d = Math.hypot(u, v), up = Math.min(1.2, d) * 78 / 180 * H, round = (Math.atan2(u, v) / (Math.PI * 2) + 1) % 1 * W, a = Math.floor(round), b = Math.min(H - 2, Math.floor(up)), p = round - a, q = up - b
    for (let c = 0; c < 3; c++) { const g = (i, j) => sky[((b + j) * W + (a + i) % W) * 3 + c]; out[(y * s + x) * 3 + c] = (g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q }
  }
  await sharp(Buffer.from(out), { raw: { width: s, height: s, channels: 3 } }).linear(1.15, -26).webp({ quality: 72 }).toFile(join(OUT, 'night.webp'))
})())
// The beach, as far round as anybody can see it from inside: 250 degrees across, from 54 up to 40 down
jobs.push(sharp(join(from, 'h/secluded_beach.jpg')).extract({ left: Math.round(8192 * 0.257), top: Math.round(4096 * 0.2), width: Math.round(8192 * 0.694), height: Math.round(4096 * 0.52) }).resize(4096, 1534, { fit: 'fill' }).webp({ quality: 68, effort: 5 }).toFile(join(OUT, 'beach-view.webp')))
await Promise.all(jobs)
