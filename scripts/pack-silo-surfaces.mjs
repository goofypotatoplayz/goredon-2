/**
 * Turns photographs of real concrete and real rust into what the missile silo is built of. All of them are CC0, from
 * polyhaven.com. Each comes out as two pictures, the same way scripts/pack-surfaces.mjs does it: its colour, and which way
 * it leans (red and green) with how rough it is (blue).
 *   node scripts/pack-silo-surfaces.mjs <folder of photographs, as name_d.jpg name_n.jpg name_a.jpg> <node_modules with sharp>
 */
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const [from, modules] = process.argv.slice(2).map(p => resolve(p)), sharp = createRequire(join(modules, 'x.js'))('sharp'), OUT = resolve('public/textures/btm')
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a + (b - a) * t
const raw = async (name, kind, s) => new Float32Array(await sharp(join(from, `${name}_${kind}.jpg`)).resize(s, s, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer())
const load = async (name, s) => { const [d, n, a] = await Promise.all(['d', 'n', 'a'].map(k => raw(name, k, s))); return { s, d, n, a } }
/** Soft blotches that join up at the edges. Stretch them one way and they are runs of water. */
function clouds(s, seed, across, down = across) {
  const r = dice(seed), out = new Float32Array(s * s); let weight = 0
  for (let o = 0; o < 4; o++) {
    const n = across << o, m = down << o, k = 0.55 ** o, grid = Float32Array.from({ length: n * m }, r); weight += k
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / s * n, v = y / s * m, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), g = (c, d) => grid[(j + d) % m * n + (i + c) % n]; out[y * s + x] += k * ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q) }
  }
  return out.map(v => v / weight)
}
/** Goes over every dot. `f` is given its colour, and hands back a new one; it can change how it leans and how rough it is as it goes. */
function each(p, f) { for (let y = 0; y < p.s; y++) for (let x = 0; x < p.s; x++) { const k = y * p.s + x, i = k * 3, ao = 0.35 + 0.65 * p.a[i] / 255, c = f([p.d[i] * ao, p.d[i + 1] * ao, p.d[i + 2] * ao], k, x, y, i); p.d.set(c, i) } return p }
const over = (c, to, t) => c.map((v, q) => mix(v, to[q], t)), grey = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, dull = (c, t) => { const g = grey(c); return c.map(v => mix(v, g, t)) }
async function save(name, p, small, alpha) {
  const s = p.s, n = new Uint8Array(s * s * 3), byte = v => Math.max(0, Math.min(255, Math.round(v))), d = Uint8Array.from(p.d, byte)
  for (let i = 0; i < n.length; i += 3) { n[i] = byte(p.n[i]); n[i + 1] = byte(p.n[i + 1]); n[i + 2] = byte(p.a[i + 1]) }
  let img = sharp(d, { raw: { width: s, height: s, channels: 3 } }); if (alpha) img = img.joinChannel(Buffer.from(Uint8Array.from(alpha, byte)), { raw: { width: s, height: s, channels: 1 } })
  await Promise.all([img.webp({ quality: 76, alphaQuality: 90, smartSubsample: true, effort: 5 }).toFile(join(OUT, `${name}.webp`)), sharp(n, { raw: { width: s, height: s, channels: 3 } }).resize(small, small).webp({ quality: 76, smartSubsample: true, effort: 5 }).toFile(join(OUT, `${name}-d.webp`))])
  console.log(name)
}
await Promise.all([
  // The shaft: poured against planks, and sixty years of ground water has been coming down it ever since
  (async () => { const s = 1024, p = await load('concrete_layers_02', s), run = clouds(s, 11, 34, 2), wide = clouds(s, 17, 7, 1), damp = clouds(s, 23, 4), rust = clouds(s, 29, 26, 1), fine = clouds(s, 31, 60)
    await save('formwork', each(p, (c, k, x, y, i) => { const wet = step(0.5, 0.66, run[k] * 0.6 + wide[k] * 0.4), salt = step(0.6, 0.7, run[(k + 311) % (s * s)]) * step(0.5, 0.62, damp[k]), red = step(0.63, 0.74, rust[k]) * step(0.4, 0.6, damp[(k + s * 210) % (s * s)]); p.a[i + 1] = mix(p.a[i + 1], 105, wet * 0.8); let o = dull(c, 0.35).map(v => v * 0.92); o = over(o, [40, 39, 34], wet * 0.62); o = over(o, [176, 170, 152], salt * 0.42 * (0.5 + fine[k])); return over(o, [92, 52, 26], red * 0.6) }), 1024) })(),
  (async () => { const s = 1024, p = await load('dirty_concrete', s), damp = clouds(s, 41, 3), low = clouds(s, 43, 22, 3); await save('bunker', each(p, (c, k, x, y, i) => { const w = step(0.52, 0.7, damp[k] * 0.55 + low[k] * 0.45); p.a[i + 1] = mix(p.a[i + 1], 130, w * 0.6); return over(dull(c, 0.2).map((v, q) => v * [0.94, 0.95, 0.86][q]), [46, 44, 34], w * 0.55) }), 1024) })(),
  // Floors that have had engines stood on them. Where the oil went, it is dark and it still shines a bit.
  (async () => { const s = 1024, p = await load('concrete_floor_damaged_01', s), pool = clouds(s, 53, 5), spot = clouds(s, 59, 18), dust = clouds(s, 61, 7); await save('oilfloor', each(p, (c, k, x, y, i) => { const o = Math.max(step(0.6, 0.65, pool[k]), step(0.69, 0.72, spot[k]) * 0.8), halo = step(0.52, 0.63, pool[k]) * (1 - o); p.a[i + 1] = mix(p.a[i + 1], 62, o * 0.85); let q = dull(c, 0.25).map(v => v * 1.55 + 6); q = over(q, [128, 120, 100], step(0.45, 0.7, dust[k]) * 0.3); q = over(q, [54, 42, 28], halo * 0.5); return over(q, [17, 15, 12], o * 0.86) }), 1024) })(),
  // Bar grating: it is the holes that matter. Far enough off for them to blur, it closes up rather than vanishing.
  (async () => { const s = 512, p = await load('rusty_metal_04', s), alpha = new Float32Array(s * s), pitch = s / 16, cross = s / 4, grit = clouds(s, 67, 30), gone = clouds(s, 71, 6)
    await save('grate', each(p, (c, k, x, y, i) => { const u = x % pitch, v = y % cross, eaten = step(0.62, 0.72, gone[k]) * 2.4 + (grit[k] - 0.5) * 2, bar = u < 10.5 - eaten, rod = v < 8 - eaten * 0.6, lip = bar ? Math.min(u, 10 - u) : Math.min(v, 7.5 - v); alpha[k] = bar || rod ? 255 : 0; if (bar) p.n[i] = 128 + (u < 3 ? -70 : u > 7 ? 70 : 0); else if (rod) p.n[i + 1] = 128 + (v < 3 ? 60 : v > 5 ? -60 : 0); p.a[i + 1] = 205; return dull(c, 0.2).map(q => q * (0.62 + 0.32 * step(0, 3, lip)) * (bar || rod ? 1 : 0.55)) }), 512, alpha) })(),
  (async () => { const s = 512, p = await load('metal_plate', s), worn = clouds(s, 73, 5); await save('tread', each(p, (c, k) => over(dull(c, 0.3).map(v => v * 1.5 + 8), [110, 66, 36], step(0.5, 0.68, worn[k]) * 0.62)), 512) })(),
  // The missile: white once. Seams every metre or so, rows of rivets, and rust that starts at both.
  (async () => { const s = 1024, p = await load('rusty_metal_02', s), run = clouds(s, 79, 40, 2), soot = clouds(s, 83, 3), fine = clouds(s, 89, 48), H = [0, 0.31, 0.64], V = [0.02, 0.52]
    await save('hull', each(p, (c, k, x, y, i) => { const u = x / s, v = y / s, dh = Math.min(...H.map(h => Math.min(Math.abs(v - h), 1 - Math.abs(v - h)))) * s, dv = Math.min(...V.map(h => Math.min(Math.abs(u - h), 1 - Math.abs(u - h)))) * s, below = Math.min(...H.map(h => (v - h + 1) % 1)), seam = Math.min(dh, dv) < 1.8, rx = (x % 32) - 16, ry = (y % 32) - 16, rivet = Math.abs(dh - 9) < 3.4 && Math.hypot(rx, dh - 9) < 3.2 || Math.abs(dv - 9) < 3.4 && Math.hypot(dv - 9, ry) < 3.2, bleed = step(0.52, 0.72, run[k]) * Math.exp(-below * 5)
      if (rivet) { p.n[i] = 128 + rx * 16; p.n[i + 1] = 128 - ry * 10 } let o = over(dull(c, 0.12), [150, 146, 134], 0.18 * fine[k]).map(q => q * 0.9); o = over(o, [98, 56, 30], bleed * 0.75); o = over(o, [38, 35, 30], step(0.5, 0.72, soot[k]) * 0.55); if (rivet) o = o.map(q => q * 0.72); p.a[i + 1] = Math.max(p.a[i + 1], 120); return seam ? [22, 18, 14] : o }), 1024) })(),
  // Green the Air Force bought by the lake
  (async () => { const s = 1024, p = await load('rusty_metal_sheet', s), run = clouds(s, 97, 44, 3), chip = clouds(s, 101, 9), fine = clouds(s, 103, 40); await save('army', each(p, (c, k, x, y, i) => { const w = chip[k] * 0.6 + fine[k] * 0.4, gone = step(0.585, 0.6, w), rim = step(0.565, 0.585, w) * (1 - gone); p.a[i + 1] = mix(Math.max(120, p.a[i + 1]), 225, gone); let o = c.map((v, q) => v * [0.62, 0.72, 0.52][q]); o = over(o, [150, 150, 118], rim * 0.5); o = over(o, [86, 48, 27].map(v => v * (0.6 + 0.8 * fine[k])), gone * 0.9); return over(o, [58, 32, 18], step(0.58, 0.75, run[k]) * 0.5) }), 512) })(),
  // Yellow and black, for the edges of things that kill you
  (async () => { const s = 512, p = await load('rusty_metal_03', s), chip = clouds(s, 107, 7), fine = clouds(s, 109, 34), dirt = clouds(s, 113, 4); await save('hazard', each(p, (c, k, x, y, i) => { const black = ((x + y) / s * 2) % 1 < 0.5, gone = step(0.55, 0.57, chip[k] * 0.55 + fine[k] * 0.45); p.a[i + 1] = 200; let o = black ? [30, 28, 24].map(v => v * (0.7 + 0.6 * fine[k])) : over(c, [168, 120, 34], 0.55).map(v => v * 0.86); o = over(o, [94, 54, 30].map(v => v * (0.5 + fine[k])), gone * 0.92); return over(o, [36, 30, 22], step(0.42, 0.7, dirt[k]) * 0.5) }), 512) })(),
])
