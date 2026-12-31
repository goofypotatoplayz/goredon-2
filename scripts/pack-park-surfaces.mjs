/**
 * Turns photographs of real tiles, paving, plaster and plate into what the Abandoned Waterpark is built of, and what Coil
 * and Molten are made of. All of them are CC0, from polyhaven.com. Each comes out as two pictures, the same way
 * scripts/pack-surfaces.mjs does it: its colour, and which way it leans (red and green) with how rough it is (blue).
 *   node scripts/pack-park-surfaces.mjs <folder of photographs, as name_d.jpg name_n.jpg name_a.jpg> <node_modules with sharp> [only these]
 */
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const only = process.argv.slice(4), [from, modules] = process.argv.slice(2, 4).map(p => resolve(p)), sharp = createRequire(join(modules, 'x.js'))('sharp'), OUT = resolve('public/textures/btm')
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
/** Repeats a picture that is not square until it is */
function repeat(p, across, down) { const s = p.s, q = { s, d: new Float32Array(s * s * 3), n: new Float32Array(s * s * 3), a: new Float32Array(s * s * 3) }; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y * s + x) * 3, j = (Math.floor(y * down) % s * s + Math.floor(x * across) % s) * 3; for (const k of ['d', 'n', 'a']) for (let c = 0; c < 3; c++) q[k][i + c] = p[k][j + c] } return q }
/** Where a cooled skin has split: how far every dot is from the nearest crack, joining up at the edges */
function cracks(s, seed, across, warp = 2.2) {
  const r = dice(seed), pts = Array.from({ length: across * across }, () => [r(), r()]), warpX = clouds(s, seed + 1, 7), warpY = clouds(s, seed + 2, 7), out = new Float32Array(s * s)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const k = y * s + x, u = x / s * across + (warpX[k] - 0.5) * warp, v = y / s * across + (warpY[k] - 0.5) * warp, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const p = pts[((j + dy) % across + across) % across * across + ((i + dx) % across + across) % across], d = Math.hypot(i + dx + p[0] - u, j + dy + p[1] - v); if (d < a) { b = a; a = d } else if (d < b) b = d }
    out[k] = b - a
  }
  return out
}
/** Dents and lumps: leans the picture by the slope of `h` */
const lean = (p, h, k, x, y, i, much) => { const s = p.s; p.n[i] = Math.max(8, Math.min(248, p.n[i] - (h[y * s + (x + 1) % s] - h[k]) * much)); p.n[i + 1] = Math.max(8, Math.min(248, p.n[i + 1] + (h[(y + 1) % s * s + x] - h[k]) * much)) }
const jobs = {
  // Pool tile, forty years after anybody last scrubbed it. The colour is what the slides and the walls are tinted from, so it stays pale.
  pooltile: async () => { const s = 1024, p = repeat(await load('square_tiles_03', s), 1, 1), g = await load('worn_cracked_plaster', s), damp = clouds(s, 601, 5), fine = clouds(s, 607, 52), run = clouds(s, 613, 26, 3), crack = cracks(s, 617, 4, 0.9), where = clouds(s, 619, 3), r = dice(631), CELLS = 18, gone = Array.from({ length: CELLS * CELLS }, r), shade = Array.from({ length: CELLS * CELLS }, r)
    await save('pooltile', each(p, (c, k, x, y, i) => {
      const at = Math.floor(y / s * CELLS) * CELLS + Math.floor(x / s * CELLS), off = gone[at] < 0.045 + 0.2 * step(0.58, 0.68, where[k]), grout = 1 - step(40, 74, grey(c)), g0 = grey([g.d[i], g.d[i + 1], g.d[i + 2]]) / 130, line = (1 - step(0.006, 0.026, crack[k])) * step(0.44, 0.58, where[k]), slime = step(0.5, 0.68, damp[k] * 0.6 + run[k] * 0.4), scum = step(0.56, 0.7, fine[k] * 0.5 + damp[(k + 70001) % (s * s)] * 0.5)
      if (off) { p.n[i] = g.n[i]; p.n[i + 1] = g.n[i + 1]; p.a[i + 1] = 225; return [96, 90, 78].map(v => v * (0.45 + 0.6 * g0)) }
      lean(p, fine, k, x, y, i, 150); if (line > 0.3) p.a[i + 1] = 230
      let o = [146, 172, 178].map(v => v * (0.72 + 0.26 * shade[at]) * (0.86 + 0.24 * fine[k])); o = over(o, [168, 168, 154], scum * 0.35); o = over(o, [58, 56, 46], grout * 0.85); o = over(o, [52, 60, 34], slime * 0.5 * (0.6 + 0.4 * grout)); o = over(o, [30, 28, 22], line * 0.85); p.a[i + 1] = Math.max(p.a[i + 1], mix(118, 205, Math.max(grout, scum * 0.8, slime * 0.5))); return o
    }), 1024) },
  // Round the pools: slabs, moss in every joint, and weeds working on lifting them
  paving: async () => { const s = 1024, p = await load('concrete_pavement', s), m = await load('concrete_moss', s), damp = clouds(s, 641, 5), fine = clouds(s, 643, 58), far = clouds(s, 647, 3)
    await save('paving', each(p, (c, k, x, y, i) => { const low = 1 - p.a[i] / 255, moss = step(0.5, 0.64, damp[k] * 0.5 + fine[k] * 0.28 + low * 0.5 + far[k] * 0.12), wet = step(0.5, 0.66, far[k]); for (const q of [i, i + 1]) p.n[q] = mix(p.n[q], m.n[q], moss * 0.8); let o = dull(c, 0.4).map(v => v * 1.02); o = over(o, [44, 41, 34], wet * 0.42); o = over(o, dull([m.d[i], m.d[i + 1], m.d[i + 2]], 0.3).map(v => v * 0.62), moss * 0.9); p.a[i + 1] = mix(mix(205, 130, wet), 232, moss); return o }), 1024) },
  // Fibreglass with the shine gone: chalky where the sun got at it, crazed, and the glass itself coming through at the edges
  fibre: async () => { const s = 1024, p = await load('painted_concrete', s), h = await load('hessian_230', s), chalk = clouds(s, 653, 5), run = clouds(s, 659, 30, 3), fine = clouds(s, 661, 54), craze = cracks(s, 673, 22, 1), old = clouds(s, 677, 4), bare = clouds(s, 683, 9)
    await save('fibre', each(p, (c, k, x, y, i) => { const worn = step(0.63, 0.68, bare[k] * 0.7 + fine[k] * 0.3), fade = step(0.4, 0.66, chalk[k]), mould = step(0.5, 0.7, run[k]), line = (1 - step(0.02, 0.07, craze[k])) * step(0.48, 0.66, old[k]); for (const q of [i, i + 1]) p.n[q] = mix(128 + (p.n[q] - 128) * 0.55, h.n[q], worn * 0.8); lean(p, chalk, k, x, y, i, 500)
      let o = [176, 172, 162].map(v => v * (0.8 + 0.24 * fine[k])); o = over(o, [212, 208, 196], fade * 0.55); o = over(o, [64, 62, 44], mould * 0.5); o = over(o, [70, 64, 52], line * 0.5); o = over(o, [122, 104, 74].map(v => v * (0.5 + grey([h.d[i], h.d[i + 1], h.d[i + 2]]) / 130)), worn * 0.85); p.a[i + 1] = mix(mix(150, 222, fade), 235, Math.max(worn, line)); return o }), 1024) },
  // Coil's face. It has been dropped more than once, and what got into the cracks stayed there.
  porcelain: async () => { const s = 1024, p = await load('worn_cracked_plaster', s), big = cracks(s, 691, 4, 0.7), small = cracks(s, 701, 15, 0.8), where = clouds(s, 709, 4), fine = clouds(s, 719, 58), damp = clouds(s, 727, 6), chip = clouds(s, 733, 11)
    await save('porcelain', each(p, (c, k, x, y, i) => { for (const q of [i, i + 1]) p.n[q] = 128 + (p.n[q] - 128) * 0.35; lean(p, fine, k, x, y, i, 110); const deep = 1 - step(0.008, 0.03, big[k]), hair = (1 - step(0.012, 0.05, small[k])) * step(0.42, 0.58, where[k]), off = step(0.645, 0.66, chip[k] * 0.78 + fine[k] * 0.22), dirt = step(0.48, 0.7, damp[k]), rim = Math.exp(-big[k] * 13)
      let o = [188, 180, 162].map(v => v * (0.88 + 0.16 * fine[k])); o = over(o, [118, 104, 80], dirt * 0.5); o = over(o, [98, 78, 56], rim * 0.42); o = over(o, [34, 26, 20], Math.max(deep * 0.94, hair * 0.6)); o = over(o, [142, 128, 106].map(v => v * (0.6 + grey(c) / 330)), off * 0.85); p.a[i + 1] = mix(mix(92, 170, dirt), 226, Math.max(off, deep, hair * 0.8)); return o }), 1024) },
  // Braided sleeving off some machine: two sets of strands going over and under each other, frayed, and stiff with old oil
  braid: async () => { const s = 512, p = await load('hessian_230', s), fine = clouds(s, 739, 60), damp = clouds(s, 743, 5), fray = clouds(s, 751, 14), n = 8
    await save('braid', each(p, (c, k, x, y, i) => { const a = ((x + y) / s * n) % 1, b = ((x - y) / s * n + n) % 1, i0 = Math.floor((x + y) / s * n), j0 = Math.floor((x - y) / s * n + n), top = (i0 + j0) % 2 === 0, u = top ? a : b, hump = Math.sin(Math.PI * u), threads = 0.72 + 0.28 * Math.abs(Math.sin((top ? b : a) * Math.PI * 5)), slope = Math.cos(Math.PI * u) * 62, lie = (top ? 1 : 1), q = 0.7071
      p.n[i] = Math.max(8, Math.min(248, 128 - slope * q + (p.n[i] - 128) * 0.35)); p.n[i + 1] = Math.max(8, Math.min(248, 128 + slope * q * (top ? 1 : -1) * lie + (p.n[i + 1] - 128) * 0.35)); const oil = step(0.48, 0.66, damp[k]), torn = step(0.6, 0.72, fray[k]); p.a[i + 1] = mix(205, 128, oil)
      let o = [146, 30, 28].map(v => v * (0.28 + 0.78 * hump) * threads * (0.75 + 0.45 * fine[k])); o = over(o, [34, 14, 12], oil * 0.55); return over(o, [150, 104, 88].map(v => v * hump * threads), torn * 0.4) }), 512) },
  // Iron that gets used: black in the hollows, scraped bright on the corners, and orange where it was left out
  iron: async () => { const s = 1024, p = await load('rusty_metal_05', s), q = await load('rusty_metal_04', s), dent = clouds(s, 757, 13), scrape = clouds(s, 761, 60, 6), rust = clouds(s, 769, 6), fine = clouds(s, 773, 56), oil = clouds(s, 787, 5)
    await save('iron', each(p, (c, k, x, y, i) => { for (const z of [i, i + 1]) p.n[z] = 128 + (p.n[z] - 128) * 0.6 + (q.n[z] - 128) * 0.3; lean(p, dent, k, x, y, i, 1300); const g = grey(c) / 95, bright = step(0.56, 0.7, scrape[k]) * (0.4 + 0.6 * step(0.4, 0.6, dent[k])), red = step(0.54, 0.68, rust[k] * 0.65 + fine[k] * 0.35), wet = step(0.52, 0.68, oil[k])
      let o = [74, 72, 70].map(v => v * (0.55 + 0.5 * g)); o = over(o, [146, 142, 136], bright * 0.5 * (1 - red)); o = over(o, [104, 58, 32].map(v => v * (0.55 + 0.7 * fine[k])), red * 0.72); o = over(o, [26, 24, 22], wet * 0.5); p.a[i + 1] = mix(mix(150, 92, Math.max(bright, wet * 0.7)), 220, red * 0.85); return o }), 1024) },
}
await Promise.all(Object.entries(jobs).filter(([name]) => !only.length || only.includes(name)).map(([, job]) => job()))
