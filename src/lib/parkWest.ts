import { ROOMS, SKYLIGHTS, type RoomId } from './parkPlan'
import { basin, drip, plankBridge, putLounger, racking, ring, rock } from './parkPieces'
import { loop, oblong, parkDice, pipe, RUBBER, RUSTED, slide, windRound, WORN, type Gap, type P, type Site, type V } from './parkTools'

type Place = Site<RoomId>
/** A way through a wall between two rooms of the same place */
const way = (from: number, wide = 2.1, high = 2.45): Gap => ({ from, to: from + wide, low: 0, high })

// ---- The spa -----------------------------------------------------------------------------------
/** The court in the middle of it, which is the only part with any height */
const COURT = { x0: -84, x1: -62, z0: -80, z1: -58 } as const, LOW = 3
/** Little rooms round a corridor round a warm pool. All the money there ever was went on this, the year before it shut. */
function spa(s: Place) {
  const r = parkDice(4021), { x0, x1, z0, z1, high } = ROOMS.spa, c = COURT, W = '#8fa096', DARK = '#4f6a60', GREEN = '#6f8a7c'
  s.in('spa')
  const pool: P[] = [[-77, -75], [-69, -75], [-67, -73], [-67, -65], [-69, -63], [-77, -63], [-79, -65], [-79, -73]], plunge = oblong(-81, -76, -92.4, -88)
  s.flat('pooltile', '#94a096', x0, x1, z0, z1, 0, { cuts: [pool, plunge] }).flat('terrazzo', '#a39c86', -86.8, -59.2, -58, -55.2, 0.006).flat('boards', '#94836a', -94, -83.6, -94.7, -83, 0.006).flat('boards', '#8d7c64', -72.4, -61.6, -94.7, -83, 0.006).flat('carpet', '#7c7868', -59, -40.8, -82.9, -68.6, 0.006).flat('terrazzo', '#a8a18c', -73, -52, -55, -44, 0.006)
  s.flat('plaster', '#9a9a8a', x0, x1, z0, z1, LOW, { down: true, cuts: [oblong(c.x0, c.x1, c.z0, c.z1)] })
  const k = SKYLIGHTS.find(k => k.room === 'spa')!; s.flat('plaster', '#8c9084', c.x0, c.x1, c.z0, c.z1, high, { down: true, cuts: [oblong(k.x0, k.x1, k.z0, k.z1)] })
  s.block(x0, c.x0, z0, z1, LOW, 6).block(c.x1, x1, z0, z1, LOW, 6).block(c.x0, c.x1, z0, c.z0, LOW, 6).block(c.x0, c.x1, c.z1, z1, LOW, 6)
  // The court: arches on every side of it, and a gallery of nothing but wall over them
  const arches: Gap[] = [way(-81.6, 3.2, 2.6), way(-74.8, 3.6, 2.6), way(-67.4, 3.2, 2.6)], sides: Gap[] = [way(-77.6, 3.2, 2.6), way(-70.8, 3.6, 2.6), way(-63.6, 3.2, 2.6)]
  for (const z of [c.z0, c.z1]) s.wall('pooltile', GREEN, 'x', z, c.x0 - 0.15, c.x1 + 0.15, 0, 3, 0.3, arches).wall('plaster', '#a19d89', 'x', z, c.x0 - 0.15, c.x1 + 0.15, 3, high, 0.3)
  for (const x of [c.x0, c.x1]) s.wall('pooltile', GREEN, 'z', x, c.z0 + 0.15, c.z1 - 0.15, 0, 3, 0.3, sides, 'xXzZb').wall('plaster', '#a19d89', 'z', x, c.z0 + 0.15, c.z1 - 0.15, 3, high, 0.3, [], 'xX')
  s.tank(pool, 1.3, { side: '#7d9a8c', bed: '#86a094', still: 0.15 }).wade('z', -63, -1, -76, -70, 1.3, { tint: '#a9bcb0' }).wade('z', -75, 1, -75, -71, 1.3, { tint: '#a9bcb0' })
  for (const [x, z] of [[-80.6, -76.6], [-65.4, -76.6], [-80.6, -61.4], [-65.4, -61.4]]) s.drum('pooltile', DARK, x, z, 0.42, 0, 1.4, 'ot').drum('plaster', '#a9a591', x, z, 0.34, 1.4, high, 'o')
  // What was a fountain in the middle of it
  s.drum('marble', '#a7a697', -73, -69, 0.9, -1.3, 0.12, 'ot').drum('marble', '#b5b2a2', -73, -69, 0.22, 0.12, 1.05, 'o').drum('marble', '#a9a898', -73, -69, 0.6, 1.05, 1.2, 'otb')
  // A corridor all the way round, and everything that opens off it
  const inner = (w: 'x' | 'z', at: number, from: number, to: number, gaps: Gap[]) => s.wall('pooltile', W, w, at, from, to, 0, 1.5, 0.2, gaps).wall('plaster', '#aaa691', w, at, from, to, 1.5, LOW, 0.2, gaps, 'xXzZb')
  inner('x', -83, x0 + 0.25, x1 - 0.25, [way(-98.6), way(-90), way(-79.4), way(-68), way(-57.4), way(-47)]); inner('x', -55, x0 + 0.25, x1 - 0.25, [way(-96.6), way(-82.2), way(-69), way(-63.8, 3), way(-49)])
  inner('z', -87, -82.9, -55.1, [way(-79), way(-65.4)]); inner('z', -59, -82.9, -55.1, [way(-76.6), way(-64)])
  for (const [x, g] of [[-94, [way(-88)]], [-83.6, [way(-93.6)]], [-72.4, []], [-61.6, [way(-87)]], [-51, [way(-92)]]] as [number, Gap[]][]) inner('z', x, z0 + 0.25, -83.1, g)
  for (const [x, g] of [[-87, []], [-73, [way(-52)]], [-52, [way(-50)]]] as [number, Gap[]][]) inner('z', x, -54.9, z1 - 0.25, g)
  inner('x', -69, x0 + 0.25, -87.1, [way(-93)]); inner('x', -68.6, -58.9, x1 - 0.25, [way(-50)])
  // Steam: benches round three sides, in two steps
  s.box('pooltile', DARK, -103.7, -102.6, -94.7, -85, 0, 0.82, 'Xzt').box('pooltile', DARK, -102.6, -101.7, -94.7, -85, 0, 0.42, 'Xzt').box('pooltile', DARK, -101.7, -95.4, -94.7, -93.6, 0, 0.82, 'ZXt').box('pooltile', DARK, -101.7, -95.4, -93.6, -92.8, 0, 0.42, 'ZXt').drum('pooltile', '#7f9a8c', -97.4, -87.6, 0.55, 0, 0.75, 'ot')
  // Two wooden boxes for sitting in, with the stoves gone
  for (const [bx, bz, side] of [[-93.6, -94.4, 1], [-93.6, -89.4, 1]] as const) {
    s.wall('plank', '#a08a68', 'x', bz + 4.4, bx, bx + 4.6, 0, 2.3, 0.12, []).wall('plank', '#a08a68', 'z', bx + 4.6, bz + 0.1, bz + 4.4, 0, 2.3, 0.12, [{ from: bz + 1.6, to: bz + 3.1, low: 0, high: 1.95 }]); if (bz > -90) s.wall('plank', '#a08a68', 'x', bz, bx, bx + 4.6, 0, 2.3, 0.12, [])
    s.box('plank', '#94805f', bx - 0.2, bx + 4.7, bz - 0.1, bz + 4.5, 2.3, 2.4).box('plank', '#b39a73', bx, bx + 0.8, bz + 0.1, bz + 4.3, 0.8, 0.88).box('plank', '#b39a73', bx + 0.8, bx + 1.5, bz + 0.1, bz + 4.3, 0.36, 0.44).box('plank', '#8d7858', bx, bx + 0.1, bz + 0.1, bz + 4.3, 0, 0.8, 'X'); if (side) s.box('metal', '#6d6a64', bx + 3.5, bx + 4.2, bz + 3.4, bz + 4.1, 0, 0.75, 'xXzZt')
  }
  s.tank(plunge, 1.5, { side: '#5f7f86', bed: '#7c98a0', still: 0.1 }).wade('x', -76, -1, -91.6, -89.4, 1.5)
  // One big sauna, for a coach party
  for (let i = 0; i < 3; i++) s.box('plank', ['#b39a73', '#a48c68', '#b8a07a'][i], -72.2, -62.8, -94.7 + i * 0.95, -93.75 + i * 0.95, 0, 1.2 - i * 0.4, 'Zt')
  s.box('metal', '#6d6a64', -68, -66.4, -86.6, -85.2, 0, 0.9, 'xXzZt').box('rust', '#a89a8c', -67.9, -66.5, -86.5, -85.3, 0.9, 1.05)
  // Couches with half a curtain each
  for (let i = 0; i < 3; i++) { const x = -60 + i * 3.1; s.box('plank', '#8a7c66', x - 0.35, x + 0.35, -93.6, -91.7, 0, 0.62, 'xXzZ').box('velvet', '#a39b85', x - 0.38, x + 0.38, -93.65, -91.65, 0.62, 0.72); if (i) s.wall('plaster', '#a8a48f', 'z', x - 1.55, -94.7, -91.4, 0, 2.1, 0.08); s.draw(kit => { kit.between('rust', [x - 1.4, 2.12, -91.3], [x + 1.4, 2.12, -91.3], 0.014, 5, undefined, WORN); kit.strap('canvas', [[x - 0.9, 2.1, -91.3], [x - 0.86 + i * 0.1, 1.2, -91.26], [x - 0.95, 0.3, -91.34]], 0.7 + i * 0.25, 0.008, [1, 0, 0], [0.4, 0.44, 0.38], 6) }) }
  // A warm slab to lie on, with somewhere to wash all round it
  s.drum('marble', '#a9a797', -95.4, -76, 2.3, 0, 0.5, 'ot'); for (const [x, z] of [[-99.6, -80.2], [-91.2, -80.2], [-99.6, -72], [-91.2, -72]]) s.drum('pooltile', DARK, x, z, 0.36, 0, LOW, 'o')
  for (const [x, z] of [[-103.2, -79], [-103.2, -76], [-103.2, -73], [-97, -69.6], [-93.8 + 4.4, -69.6]]) s.drum('marble', '#b0ad9d', x, z, 0.36, 0, 0.7, 'ot', 0.26)
  // Tubs of mud, dried up
  for (const [x, z, h] of [[-100.4, -65, 0.86], [-100.4, -59.4, 0.86], [-95, -58.6, 0.8], [-94.6, -63.6, 0.9]] as const) s.drum('teak', '#9a8468', x, z, 1.05, 0, h, 'iot', 0.93).drum('screed', '#5f5340', x, z, 0.93, 0, h - 0.34, 't')
  s.box('formwork', '#a5a295', -103.7, -101.9, -68.8, -67.6, 0, 0.9, 'XZt')
  // Where they told you to be quiet: chairs, a round fire, and a wall of dead plants
  s.drum('brick', '#a4937e', -49.6, -76, 1.1, 0, 0.55, 'iot', 0.8).drum('screed', '#3b352c', -49.6, -76, 0.8, 0, 0.3, 't').drum('metal', '#6f6a62', -49.6, -76, 0.5, 2.1, LOW, 'ob').box('plank', '#85755d', -41.4, -40.8, -82, -73, 0, 0.5, 'xzZt')
  for (const [i, [x, z, deg]] of ([[-55.6, -80.4, 130], [-52.4, -81, 165], [-55.6, -72.2, 60], [-46, -80.6, 215], [-53.4, -76.8, 100], [-45, -71.4, 320]] as const).entries()) putLounger(s, { x, y: 0, z, deg, tint: i % 3 as 0, ...(i === 3 && { lean: [0, Math.PI] as const }) }, i + 40)
  // Cubicles, a desk, and an office
  for (let i = 0; i < 4; i++) { const x = -103.7 + i * 1.75; if (i) s.box('plank', '#8e8068', x - 0.04, x + 0.04, -54.8, -53, 0.15, 2.05); s.box('plank', '#97876d', x + 0.1, x + 1.6, -54.8, -54.4, 0.42, 0.48) }
  s.box('pooltile', GREEN, -70.6, -66.4, -50.4, -49.6, 0, 1.02, 'xXzZ').box('teak', '#a58f70', -70.8, -66.2, -50.5, -49.4, 1.02, 1.08).box('plank', '#8b7a60', -72.8, -72.3, -53.6, -47, 0.9, 0.96).box('plank', '#8b7a60', -72.8, -72.3, -53.6, -47, 1.5, 1.56).box('plank', '#8b7a60', -72.8, -72.3, -53.6, -47, 2.1, 2.16)

  for (const [x, z, deg, k] of [[-68, -49, 10, 'swivel'], [-45, -50.6, 200, 'swivel']] as const) s.put('silo', k, x, 0, z, deg)
  s.put('silo', 'desk', -44.8, 0, -52, 0).put('silo', 'filing', -41.3, 0, -47.6, -90).put('silo', 'filingOpen', -41.3, 0, -48.2, -90).put('silo', 'papers', -46.4, 0, -48.8, 40).put('mall', 'register', -67.2, 1.08, -50, 190).put('mall', 'telly', -45.4, 0.8, -52.1, 20).put('silo', 'cabinet', -51.6, 0, -46.2, 90)
  s.put('mall', 'sofa', -58, 0, -53.9, 0).put('mall', 'armchair', -55, 0, -47, 200).put('mall', 'wetfloor', -73, 0, -57, 30).put('mall', 'bin', -61.6, 0, -54, 0).put('mall', 'trough', -66.6, 0, -44.7, 0).put('mall', 'fern', -66.4, 0.4, -44.7, 30).put('mall', 'trough', -80, 0, -57.4, 0).put('beach', 'aroid', -80.2, 0.36, -57.4, 90, undefined, 0.8)
  s.put('mall', 'shelving', -42, 0, -93.8, 0).put('mall', 'shelving', -45, 0, -93.8, 0).put('mall', 'cart', -46, 0, -88, 70).put('mall', 'trashbag', -43, 0, -84.4, 20).put('mall', 'carton', -44.6, 0, -84.2, 50).put('mall', 'carton', -44.4, 0.32, -84.2, 70).put('mall', 'rack', -49.8, 0, -86, 90).put('silo', 'bed', -84.6, 0, -47, 0).put('silo', 'bed', -81.4, 0, -46.8, 4).put('silo', 'bed', -77.8, 0, -47.2, 0).put('silo', 'cabinetWide', -76, 0, -54.6, 0)
  s.put('beach', 'lifebuoy', -61.83, 1.8, -60.6, 90).put('mall', 'mallBench', -73, 0, -81.4, 0).put('mall', 'mallBench', -64, 0, -81.4, 0).put('mall', 'suitcase', -100.4, 0, -51, 60, [Math.PI / 2, 0]).put('mall', 'stool', -90, 0, -52.6, 20).put('mall', 'ladder', -57.6, 0, -58, 30).put('mall', 'rubbleBig', -88.6, 0, -57.4, 30, undefined, 0.6).put('mall', 'chair', -56, 0, -60.4, 80).put('mall', 'chair', -43, 0, -57, 250)
  s.put('silo', 'drum', -103, 0, -56, 0).put('silo', 'drum', -102.2, 0, -55.8, 30)
  // Weed coming through the tiles, and tiles that have come down
  for (let i = 0; i < 70; i++) { const x = x0 + 1 + r() * 62, z = z0 + 1 + r() * 49, k = r(), turn = r() * 360, size = 0.6 + r() * 0.5; if (x > c.x0 + 4 && x < c.x1 - 4 && z > c.z0 + 4 && z < c.z1 - 4 || x > -81.6 && x < -75.6 && z < -87.4) continue; s.put('mall', (['ceilingTileBroken', 'rubbleSmall', 'weedSmall', 'twig', 'weed', 'fernSmall'] as const)[Math.floor(k * 6)], x, 0, z, turn, undefined, size) }
  for (const [x, z] of [[-76.6, -72.6], [-70, -65.6], [-73, -66]]) s.put('mall', 'vineLong', x, 5.7, z, x * 40, undefined, 1.1)
  for (const [x, z, on, flick, warm] of [[-73, -84.6, LOW, 0, 0], [-85.4, -69, LOW, 0, 1], [-60.6, -74, LOW, 0.5, 0], [-73, -56.6, LOW, 0, 1], [-98.6, -90, LOW, 0.7, 0], [-88, -87, LOW, 0, 1], [-78.4, -86, LOW, 0, 0], [-67, -90, LOW, 0.4, 1], [-56, -88, LOW, 0, 0], [-46, -90, LOW, 0, 1], [-95.4, -76, LOW, 0, 0], [-97, -62, LOW, 0.6, 1], [-49.6, -72, LOW, 0, 1], [-49, -61, LOW, 0, 0], [-95, -50, LOW, 0, 1], [-79.4, -50, LOW, 0.5, 0], [-62, -49.4, LOW, 0, 1], [-46, -48.6, LOW, 0.8, 0]] as const) s.lamp(x, on - 0.45, z, 4.6, { flicker: flick, colour: warm ? '#ffb876' : '#d3e0c4', on })
  s.lamp(-83.5, 3.9, -69, 7, { on: [-83.85, -69] }).lamp(-62.5, 3.9, -62, 6, { flicker: 0.5, on: [-62.15, -62] })
  s.draw(kit => { for (const z of [-82.4, -56]) kit.between('rust', [-103.6, 2.8, z], [-41, 2.8, z], 0.055, 6, undefined, WORN); kit.between('rust', [-86.4, 2.72, -82.8], [-86.4, 2.72, -55.2], 0.07, 6, undefined, RUSTED); for (let i = 0; i < 5; i++) kit.between('rust', [-73 + Math.sin(i * 1.26) * 0.1, 1.2, -69 + Math.cos(i * 1.26) * 0.1], [-73 + Math.sin(i * 1.26) * 0.16, 1.5 + i % 2 * 0.1, -69 + Math.cos(i * 1.26) * 0.16], 0.015, 5, undefined, WORN) })
  s.measure(-103, -41, -94, -45, 1.2, 5.2).measure(-83, -63, -79, -59, 4, 10)
}

// ---- The caves ---------------------------------------------------------------------------------
const MID: P = [-73, -5]
/** Round the outside of the island, and under a rock or two */
const RAPIDS = loop(t => { const a = 2.4 * Math.sin(2 * t + 1) + 1.5 * Math.sin(3 * t); return [MID[0] + Math.sin(t) * (19.6 + a), MID[1] + Math.cos(t) * (24.6 + a)] }, t => 1.9 + 0.3 * Math.sin(3 * t), 76, MID)
const TAN: V = [0.94, 0.86, 0.72], GREY: V = [0.7, 0.69, 0.64]
/** A second river, through a mountain made of chicken wire. It was the only part of the place anybody was ever proposed to in. */
function caves(s: Place) {
  const r = parkDice(7331), { x0, x1, z0, z1, high } = ROOMS.caves, at = (t: number) => RAPIDS.course[Math.round(t / (Math.PI * 2) * 76 + 760) % 76], pit = [-79, 8.6, 3.3] as const, far = [-97.4, 24.4, 3.7] as const, hot = Array.from({ length: 18 }, (_, i): P => { const a = i / 18 * Math.PI * 2; return [-73.4 + Math.sin(a) * (2.7 + 0.3 * Math.sin(3 * a)), -6.4 + Math.cos(a) * (2.3 + 0.3 * Math.sin(2 * a + 1))] })
  s.in('caves').stream(RAPIDS, 1.5, MID, { bed: '#7d9086', edge: 'bunker', wide: 0.5 })
  const one = basin(s, pit[0], pit[1], pit[2], 2.3, 'e'), two = basin(s, far[0], far[1], far[2], 2.4, 'n'); s.pond(hot, 1.05, { still: 0.1, bed: '#a99b7e', edge: 'bunker', wide: 0.6 })
  s.flat('paving', '#9b927e', x0, x1, z0, z1, 0, { cuts: [RAPIDS.outer, two] }).flat('paving', '#8f8672', MID[0] - 24, MID[0] + 24, MID[1] - 28, MID[1] + 28, 0, { outline: RAPIDS.inner, cuts: [one, hot] })
  s.wade('x', -70.9, -1, -7.4, -5.6, 1.05, { run: 0.4, skin: 'bunker', tint: '#a99b80' })
  // Steps out of the river: both sides of it, at four places
  for (const t of [0.75, 2.2, 3.7, 5.5]) for (const e of [-1, 1]) { const c = at(t), ox = -c.az * e, oz = c.ax * e, h = 1.9 + 0.3 * Math.sin(3 * t); for (let i = 1; i < 6; i++) s.blocks.push({ skin: 'bunker', tint: '#a89a80', x: c.x + ox * (h - (i - 0.5) * 0.3), z: c.z + oz * (h - (i - 0.5) * 0.3), hx: 0.95, hz: 0.17, yaw: Math.atan2(ox, oz), bottom: -1.5, top: -0.28 * i, faces: 'tzZxX' }) }
  // The mountain: a hollow one, with a floor on top of it that three ways go up to
  for (const [x, z, q, top] of [[-77.4, -9, 6.4, 3.5], [-69.4, -4, 7, 3.44], [-73.6, -13, 5, 3.56]] as const) s.drum('bunker', '#a3957c', x, z, q, 3, top, 'otb')
  const gate = [35, 160, 285]
  for (let i = 0; i < 17; i++) { const a = i * 360 / 17 + 6; if (gate.some(g => Math.abs((a - g + 540) % 360 - 180) < 14)) continue; const t = a * Math.PI / 180; rock(s, -73.2 + Math.sin(t) * (10.2 + r()), -7 + Math.cos(t) * (9.6 + r()), 1.75 + r() * 0.5, 0, 3.12 + r() * 0.2, i, { tint: i % 3 ? TAN : GREY, taper: 0.94 }) }
  for (const [x, z] of [[-69.6, -10.4], [-77.4, -3.6]]) rock(s, x, z, 0.85, 0, 3.05, x, { taper: 0.9 })
  s.stairs('z', 2.6, 1, -70.2, -67.8, 3.44, 13, 0.42, { skin: 'bunker', tints: ['#a89a80', '#978a72'] }).stairs('z', -17.4, -1, -74.8, -72.4, 3.56, 13, 0.42, { skin: 'bunker', tints: ['#a89a80', '#978a72'] })
  // The lookout: a hut on the top of it
  s.drum('bunker', '#9c8f77', -80, -9.6, 2.7, 3.5, 5, 'ot').stairs('x', -77.4, 1, -10.4, -8.6, 5, 6, 0.42, { base: 3.5, skin: 'bunker', tints: ['#a89a80', '#978a72'] })
  for (const [x, z] of [[-81.7, -11.4], [-78.6, -11.6], [-81.7, -7.8], [-78.6, -7.7]]) s.box('cane', '#97866b', x - 0.07, x + 0.07, z - 0.07, z + 0.07, 5, 7.4, 'xXzZ')
  s.block(-82.2, -78.2, -12, -7.3, 7.35, 7.6).draw(kit => { for (let i = 0; i < 9; i++) { if (i === 6) continue; kit.strap('thatch', [[-80.2, 8.05, -12.3 + i * 0.62], [-81.4, 7.75, -12.3 + i * 0.62], [-82.9, 7.1 - i % 3 * 0.1, -12.3 + i * 0.62]], 0.66, 0.06, [0, 0, 1], [0.55, 0.5, 0.4], 4); if (i !== 2) kit.strap('thatch', [[-80.2, 8.05, -12.3 + i * 0.62], [-79, 7.75, -12.3 + i * 0.62], [-77.5, 7.15 - i % 2 * 0.12, -12.3 + i * 0.62]], 0.66, 0.06, [0, 0, 1], [0.5, 0.46, 0.38], 4) } })
  s.rail(3.5, [-77.6, -2.8], [-82.4, -4.8]).rail(3.44, [-63.4, -7.4], [-62.7, -3.4], [-64.2, 0.6], [-67.4, 2.5]).rail(3.56, [-72.2, -17.5], [-69.4, -15.4]).rail(3.56, [-77.6, -16], [-75, -17.7])
  s.slides.push(slide('gully', false, 1.15, [0.62, 0.52, 0.4], 3.5, 0.02, [[-82.6, -6.4], [-85, -6.2], [-87, -3.8], [-87.4, 0.6], [-86, 4.6], [-83.4, 7], [-81.6, 7.9]], 0.12))
  s.slides.push(slide('burrow', true, 1.3, [0.5, 0.42, 0.56], 3.8, 0.02, [[-77, 52.8], [-78, 46], [-80, 38], [-80, 32], [-83.4, 28.4], [-89, 27.8], [-93.2, 26.2], [-95, 25.4]], 0.09))
  // Over the river, on boards
  for (const [i, [t, h]] of ([[0.14, 1.95], [1.46, 1.8], [2.95, 2.05], [4.86, 2.1]] as const).entries()) plankBridge(s, at(t), h + 1.1, 1.05, i * 3 + 21)
  // Where the river goes in under it: lids on both banks
  for (let i = 0; i < 8; i++) {
    const c = at(3.55 + i * 0.125), y = 2.1 + (i * 7 % 5) * 0.07; s.drum('bunker', i % 2 ? '#9d8f77' : '#8f836d', c.x, c.z, 3.3 - i % 3 * 0.25, y, y + 0.75, 'otb')
    for (const e of [-1, 1]) if ((i + (e > 0 ? 1 : 0)) % 2) rock(s, c.x - c.az * e * 3.25, c.z + c.ax * e * 3.25, 1.15 + r() * 0.35, 0, y + 0.3, i * 7 + e, { tint: GREY })
  }
  // Up against the walls, with gaps behind to get in at
  for (const [x, z, q, top] of [[-101.6, -40.6, 2.2, 3.4], [-99.2, -37.6, 1.5, 1.5], [-101.8, -29, 1.9, 4.2], [-101.9, -11, 1.6, 2.8], [-101, -7.6, 1.2, 1.1], [-102, 1, 1.8, 3.8], [-101.6, 15.4, 1.9, 2.6], [-85.6, 30, 1.2, 1.4], [-71.6, 29.9, 1.7, 3.2], [-67.4, 29.6, 1.3, 1.2], [-58, 29.8, 1.6, 2.4], [-43, 29.4, 2.1, 3.9], [-46.6, 27, 1.4, 1.6], [-43.2, 11.4, 1.8, 3.4], [-43, 7.6, 1.2, 1.2], [-43, -11.4, 1.8, 2.9], [-44.6, -20, 1.5, 1.7], [-42.9, -26, 1.9, 4.4], [-51, -40.4, 1.9, 3], [-55, -41.4, 1.4, 1.5], [-77, -41.2, 1.8, 3.6], [-83, -41.6, 1.3, 1.3], [-48.6, -31, 1.3, 1.3]] as const) rock(s, x, z, q, 0, top, Math.round(x * 3 + z), { tint: Math.round(x) % 3 ? TAN : GREY })
  // Pillars, dressed up as something that dripped
  for (const [x, z] of [[-95.4, -30.6], [-51.4, -29], [-49.4, 17.6], [-93.4, 13.4], [-73, 14.6], [-60.4, -19.4], [-86, -20.6]]) { rock(s, x, z, 1.1, 0, 3, x + 9, { taper: 0.55 }); s.drum('bunker', '#a3957c', x, z, 0.5, 2.4, high, 'o').draw(kit => { kit.rod('bunker', [1.3, 0.5, 2.4], [x, high - 1.2, z], undefined, 9, [0.6, 0.56, 0.48]) }) }
  for (let i = 0; i < 46; i++) { const x = x0 + 2 + r() * 59, z = z0 + 2 + r() * 72, l = 0.5 + r() * 1.5, q = 0.12 + r() * 0.22; if (!SKYLIGHTS.some(k => k.room === 'caves' && x > k.x0 - 0.6 && x < k.x1 + 0.6 && z > k.z0 - 0.6 && z < k.z1 + 0.6)) drip(s, x, z, high, l, q) }
  // Where you handed your ring in, and a hundred rings
  s.box('plank', '#8d7b61', -45.6, -45, -40.4, -36.6, 0, 1, 'xXzZ').box('wood', '#a58d68', -45.8, -44.8, -40.6, -36.4, 1, 1.06)
  for (let i = 0; i < 26; i++) { const pile = i % 4, up = Math.floor(i / 4); ring(s, -42 - pile % 2 * 0.95 + r() * 0.12, up * 0.27, -42.6 + Math.floor(pile / 2) * 1 + r() * 0.12, 0, 0, i % 5 === 2 ? [0.5, 0.36, 0.1] : RUBBER) } s.block(-43.6, -41.4, -43.2, -41, 0, 1.75)
  for (const [i, t] of [0.5, 1.9, 2.6, 4.4, 5.2, 5.9].entries()) { const c = at(t); ring(s, c.x + (i % 2 - 0.5), -0.4, c.z, i === 3 ? 0.4 : 0.05, i, i % 3 === 1 ? [0.55, 0.4, 0.1] : RUBBER) }
  ring(s, -58, 0, -36); ring(s, -96, 0, 6.4); ring(s, -96.6, 0.27, 6.6, 0.3, 2); ring(s, -66, 3.44, -1.4)
  for (const [i, [x, z, deg, lean]] of ([[-99.6, -21, 80, 0], [-99.8, -18, 95, 0], [-99.4, -2.6, 100, 1], [-46, 2.4, 260, 0], [-46.4, -14.8, 280, 0], [-63.4, 29, 180, 0], [-54, 29.4, 170, 0], [-65.6, -40.6, 10, 0], [-90, -40.4, 0, 1], [-66.6, 9.6, 20, 0]] as const).entries()) putLounger(s, { x, y: 0, z, deg, tint: i % 3 as 0, ...(lean && { lean: [0, Math.PI] as const }) }, i + 50)
  // A bar cut into the rock, on the island
  s.drum('bunker', '#a3957c', -62.6, -9.4, 1.9, 0, 1.02, 'o', 1.35).drum('teak', '#a58c6a', -62.6, -9.4, 2.05, 1.02, 1.1, 'iotb', 1.2)
  for (const a of [40, 85, 130]) s.put('beach', 'barstool', -62.6 + Math.sin(a * Math.PI / 180) * 2.7, 0, -9.4 + Math.cos(a * Math.PI / 180) * 2.7, a)
  s.put('beach', 'tiki', -60, 0, -13, 60).put('beach', 'tiki', -76.4, 0, 3.6, 200).put('beach', 'cooler', -74.6, 0, -39.6, 80).put('mall', 'bin', -49, 0, 21.6, 30).put('beach', 'lifebuoy', -40.88, 1.6, 12, -90).put('mall', 'mallBench', -42, 0, 25.4, -90).put('mall', 'mallBench', -90, 0, 30.6, 180).put('beach', 'crate', -79.4, 5, -10.6, 20).put('beach', 'boardA', -81, 5, -8.4, 70, [Math.PI / 2, 0]).put('mall', 'cart', -69, 0, -36.6, 50, [0, Math.PI / 2])
  // Green, where there is a hole to let any light in
  for (const k of SKYLIGHTS) if (k.room === 'caves') for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = 1 + r() * 4, x = (k.x0 + k.x1) / 2 + Math.sin(a) * d, z = (k.z0 + k.z1) / 2 + Math.cos(a) * d, up = Math.hypot(x + 73.2, z + 7) < 9 ? 3.52 : 0, kind = (['fern', 'nettle', 'shrub', 'fern', 'weed'] as const)[Math.floor(r() * 5)], turn = r() * 360, size = 0.9 + r() * 0.6; if (!within2(x, z)) s.put('mall', kind, x, up, z, turn, undefined, size); if (i < 4) s.put('mall', i % 2 ? 'vineLong' : 'vineShort', i % 2 ? k.x0 + 0.06 : k.x1 - 0.06, high - 0.1, k.z0 + (k.z1 - k.z0) * r(), turn, undefined, 1 + r() * 0.6) }
  for (let i = 0; i < 90; i++) { const x = x0 + 1 + r() * 61, z = z0 + 1 + r() * 74, kind = (['weed', 'fernSmall', 'rubbleSmall', 'weedSmall', 'twig', 'nettleSmall', 'fern'] as const)[Math.floor(r() * 7)], turn = r() * 360, size = 0.6 + r() * 0.6; if (!within2(x, z) && Math.hypot(x + 73.2, z + 7) > 12.6) s.put('mall', kind, x, 0, z, turn, undefined, size) }
  for (const [x, y, z, power, flicker, on] of [[-41.2, 3.4, -8, 7, 0, [-40.75, -8]], [-41.2, 3.4, 23.6, 7, 0, [-40.75, 23.6]], [-41.2, 3.4, -30, 6, 0.5, [-40.75, -30]], [-103.3, 3.2, -35, 6, 0, [-103.75, -35]], [-103.3, 3.2, 20, 6.5, 0, [-103.75, 20]], [-103.3, 3.2, -4.6, 5, 0.6, [-103.75, -4.6]], [-60, 3.2, -43.3, 6.5, 0, [-60, -43.75]], [-92.6, 3.2, -43.3, 5, 0, [-92.6, -43.75]], [-63, 3.4, 31.3, 6, 0, [-63, 31.75]], [-94.2, 3.4, 31.3, 6, 0.4, [-94.2, 31.75]]] as [number, number, number, number, number, P][]) s.lamp(x, y, z, power, { flicker, on })
  // The bigger ones, over the river. Everything else in here is lit by what they leave.
  for (const [x, z, power, cold] of [[-58, -26, 12, 0], [-88, -16, 11, 1], [-56, 20, 10, 0], [-73, 18, 10, 0], [-90, 6, 9, 0], [-74, -34, 10, 1]] as const) s.lamp(x, 5.4, z, power, { colour: cold ? '#cfdfd8' : '#ffb876', on: high })
  s.lamp(-73.6, 2.5, -9.6, 5.5, { colour: '#ffa45c', on: 3 }).lamp(-67.6, 2.5, -3, 4, { flicker: 0.6, on: 3 }).lamp(-80.2, 6.8, -9.6, 5, { on: 7.6 }).lamp(-62.6, 2.6, -11, 4.6, { colour: '#ffa45c', on: high }).lamp(-57, 5.6, 5, 9, { colour: '#cfdfd8', on: high }).lamp(-86, 5.6, 17, 9, { colour: '#cfdfd8', on: high })
  s.measure(x0 + 1, x1 - 1, z0 + 1, z1 - 1, 1.2).measure(-82, -64, -16, 2, 4.7, 4.5).measure(x0 + 6, x1 - 6, z0 + 6, z1 - 6, 6, 16)
}
const within2 = (x: number, z: number) => { const near = RAPIDS.course.some(c => Math.hypot(c.x - x, c.z - z) < 2.9); return near || Math.hypot(x + 79, z - 8.6) < 3.8 || Math.hypot(x + 97.4, z - 24.4) < 4.2 }

// ---- The drop ----------------------------------------------------------------------------------
/** The tall tower: concrete, with a stair going round a wall inside it, six floors of it */
const T = { x: -74, z: 62, storey: 3.8, floors: 6 } as const
export const DECKS = [{ floor: 1, x0: -80.5, x1: -70, z0: 52.6 }, { floor: 4, x0: -79, x1: -67, z0: 52 }, { floor: 6, x0: -79, x1: -69, z0: 51 }] as const
/** Twenty-three metres, and they had permission for fifteen */
function drop(s: Place) {
  const r = parkDice(9907), { x0, x1, z0, z1, high } = ROOMS.drop, top = T.storey * T.floors, one = [-59.5, 79.8, 4.3] as const, two = [-47.2, 83.4, 4.2] as const, lanes: P[] = oblong(-100, -91.6, 78, 88.6)
  s.in('drop'); const a = basin(s, ...one, 2.7, 's'), b = basin(s, ...two, 2.7, 's')
  s.tank(lanes, 1.7, { bed: '#93aeb0' }).wade('z', 88.6, -1, -99, -92.6, 1.7)
  s.flat('paving', '#a3a498', x0, x1, z0, z1, 0, { cuts: [a, b, lanes] })
  // Up the middle of it: a wall, with half a storey each side
  s.box('formwork', '#a6a79c', T.x - 0.15, T.x + 0.15, T.z - 2.2, T.z + 2.2, 0, top + 1.1, 'xXzZt')
  for (let k = 0; k < T.floors; k++) {
    const y = k * T.storey, half = y + T.storey / 2, next = y + T.storey
    s.stairs('z', T.z + 2.2, -1, T.x - 2.2, T.x - 0.15, half, 8, 0.55, { base: y, thin: 0.26 }).stairs('z', T.z - 2.2, 1, T.x + 0.15, T.x + 2.2, next, 8, 0.55, { base: half, thin: 0.26 })
    s.box('formwork', '#b0b0a4', T.x - 2.2, T.x + 2.2, T.z + 2.2, T.z + 4.4, half - 0.24, half, 'tbxXzZ')
    s.banister([T.x - 2.2, y, T.z - 1.7], [T.x - 2.2, half, T.z + 2.2]).banister([T.x + 2.2, half, T.z + 1.7], [T.x + 2.2, next, T.z - 2.2])
    // Shut in on the far side, all but a slot
    s.wall('formwork', k % 2 ? '#9c9d93' : '#a7a89d', 'x', T.z + 4.48, T.x - 2.36, T.x + 2.36, half - 0.24, half + 1.15, 0.16, [])
    s.rail(half, [T.x - 2.2, T.z + 2.2], [T.x - 2.2, T.z + 4.4]).rail(half, [T.x + 2.2, T.z + 2.2], [T.x + 2.2, T.z + 4.4])
    const deck = DECKS.find(d => d.floor === k + 1)
    if (!deck) { s.box('formwork', '#b0b0a4', T.x - 2.2, T.x + 2.2, T.z - 4.4, T.z - 2.2, next - 0.24, next, 'tbxXzZ').rail(next, [T.x - 2.2, T.z - 2.2], [T.x - 2.2, T.z - 4.4], [T.x + 2.2, T.z - 4.4], [T.x + 2.2, T.z - 2.2]); continue }
    s.box('formwork', '#aeaea2', deck.x0, deck.x1, deck.z0, T.z - 2.2, next - 0.28, next, 'tbxXzZ').box('hazard', '#b39b6c', deck.x0 + 0.1, deck.x1 - 0.1, deck.z0 + 0.06, deck.z0 + 0.3, next, next + 0.006, 't')
  }
  for (const x of [T.x - 2.32, T.x + 2.32]) for (const z of [T.z - 2.4, T.z + 4.4]) s.box('formwork', '#a1a298', x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0, top + 2.6, 'xXzZ').box('hazard', '#b5a06e', x - 0.22, x + 0.22, z - 0.22, z + 0.22, 0, 1.1, 'xXzZt')
  for (const [x, z] of [[-78.6, 52], [-69.6, 52]]) s.box('formwork', '#a1a298', x - 0.24, x + 0.24, z - 0.24, z + 0.24, 0, top - 0.28, 'xXzZ').box('formwork', '#8f9087', x - 0.6, x + 0.6, z - 0.6, z + 0.6, 0, 0.3, 'xXzZt')
  const [low, mid, up] = DECKS, back = T.z - 2.2, q = (k: number) => k * T.storey
  s.rail(q(1), [T.x - 2.4, back], [low.x0, back], [low.x0, low.z0], [-78.1, low.z0], null, [-75.9, low.z0], [low.x1, low.z0], [low.x1, back], [T.x + 2.4, back])
  s.rail(q(4), [T.x - 2.4, back], [mid.x0, back], [mid.x0, 57.35], null, [mid.x0, 55.05], [mid.x0, 54.55], null, [mid.x0, 52.25], [mid.x0, mid.z0], [mid.x1, mid.z0], [mid.x1, back], [T.x + 2.4, back])
  s.rail(q(6), [T.x - 2.4, back], [up.x0, back], [up.x0, 55.8], null, [up.x0, 53.4], [up.x0, up.z0], [up.x1, up.z0], [up.x1, 51.1], null, [up.x1, 53.3], [up.x1, back], [T.x, back])
  // A roof over the top of it, or the frame of one
  s.draw(kit => { for (const x of [-79, -69]) for (const z of [51.2, 59.6]) kit.between('rust', [x, top, z], [x, top + 3, z], 0.06, 6, undefined, WORN); for (const x of [-79, -75.7, -72.3, -69]) kit.between('rust', [x, top + 3, 50.6], [x, top + 3.5, 60], 0.045, 5, undefined, RUSTED); for (const [i, x] of [-77.4, -76.1, -73.4, -72.1].entries()) kit.box('metal', [1.25, 0.02, 9], [x, top + 3.32 + i % 2 * 0.015, 55.3], [-0.053, 0, i === 1 ? 0.06 : 0], [0.8, 0.78, 0.74]) })
  s.block(-78, -71.5, 50.8, 59.8, top + 3.1, top + 3.5)
  s.slides.push(slide('kettle', true, 1.3, [0.66, 0.34, 0.26], q(6), 0.02, [[-79.2, 54.6], [-82.4, 54.4], ...windRound(T.x, T.z, 17, 246, 722, 24, 13.6), [-66.6, 77.6], [-63.2, 79.4]], 0.09))
  s.slides.push(slide('plummet', false, 1.15, [0.9, 0.72, 0.3], q(6), 0.02, [[-68.8, 52.2], [-65.4, 52], [-59, 52.6], [-52.6, 56.2], [-48.4, 63], [-47.2, 71], [-47.2, 80]], 0.3))
  s.slides.push(slide('port', false, 1.15, [0.36, 0.56, 0.62], q(4), 0.02, [[-79.2, 53.4], [-82.4, 53.4], [-88, 53.9], [-93.4, 57], [-96.8, 63], [-97.4, 71], [-97.4, 78.6]], 0.16), slide('starboard', false, 1.15, [0.62, 0.36, 0.3], q(4), 0.02, [[-79.2, 56.2], [-82.4, 56.2], [-87, 56.7], [-91.2, 59.2], [-94, 64], [-94.4, 71], [-94.4, 78.6]], 0.16))
  // A length of another, that never got put back up. Dry inside.
  s.slides.push(pipe('lost', 1.3, [0.42, 0.55, 0.42], 0, [[-99.6, 40.4], [-95, 42.6], [-90.4, 42.4], [-86.4, 40]]))
  // Somewhere for whoever had come up with a pushchair
  const G = { x0: -72, x1: -56, z1: 36.8, y: 4.5 }
  s.box('formwork', '#adada1', G.x0, G.x1, z0 + 0.25, G.z1, G.y - 0.3, G.y, 'tbxXZ').stairs('x', G.x0, -1, 34.8, G.z1, G.y, 17, 0.36, { open: [34.8, G.z1] }).stairs('x', G.x1, 1, 34.8, G.z1, G.y, 17, 0.36, { open: [34.8, G.z1] })
  s.rail(G.y, [G.x0, 32.4], [G.x0, 34.8]).rail(G.y, [G.x0, G.z1], [G.x1, G.z1]).rail(G.y, [G.x1, 32.4], [G.x1, 34.8]); for (let i = 0; i < 5; i++) s.drum('formwork', '#a9aa9f', -71.4 + i * 3.7, 36.4, 0.24, 0, G.y - 0.3, 'o')
  for (let i = 0; i < 9; i++) { const x = -71 + i * 1.75; s.box('painted', '#7e8f8a', x - 0.03, x + 0.03, 32.3, 34, 0.15, 2.1); if (i < 8 && i !== 3 && i !== 6) s.box('painted', i % 3 ? '#8a5a48' : '#54727a', x + 0.08, x + 1.66, 33.98, 34.03, 0.2, 2, 'zZxXtb') }
  s.box('plank', '#8f8069', -71, -57, 32.3, 32.7, 0.42, 0.48)
  for (const [i, x] of [-70, -66.4, -61, -58].entries()) putLounger(s, { x, y: G.y, z: 34.4, deg: 180 + i * 7, tint: i % 3 as 0 }, i + 70)
  // Lockers in a block, a hut for whoever worked the lights, and a rack of mats
  s.row('silo', ['locker', 'lockerB', 'lockerOpen', 'locker'], -58.4, 90.6, 0, 14, 0.46, 0, r, [4]).row('silo', ['locker', 'lockerB', 'lockerOpen'], -58.4, 90, 180, 14, 0.46, 0, r, [9, 10])
  s.wall('plank', '#93836a', 'z', -84, 85.4, 89, 0, 2.6, 0.12, [{ from: 86, to: 87.7, low: 0, high: 2.2 }]).wall('plank', '#93836a', 'z', -80, 85.4, 89, 0, 2.6, 0.12, []).wall('plank', '#93836a', 'x', 89, -84, -80, 0, 2.6, 0.12, []).wall('plank', '#93836a', 'x', 85.4, -84, -80, 0, 2.6, 0.12, [{ from: -83.4, to: -80.6, low: 1.05, high: 2.1 }]).box('metal', '#857f74', -84.3, -79.7, 85, 89.3, 2.6, 2.7)
  s.put('silo', 'consoleA', -81.4, 0, 86.2, 180).put('silo', 'swivel', -82, 0, 87.4, 20).put('mall', 'telly', -83.2, 0, 88.4, 100)
  racking(s, -90, -88.8, 90.6, 94, [0.9, 1.8, 2.7], 3); for (let i = 0; i < 9; i++) s.box('velvet', i % 2 ? '#51707a' : '#7c4a3c', -89.9 + i % 2 * 0.06, -88.9, 90.8 + (i % 3) * 1.05, 91.6 + (i % 3) * 1.05, 0.9 * (1 + Math.floor(i / 3)), 0.9 * (1 + Math.floor(i / 3)) + 0.2 + r() * 0.3)
  for (const [x, z, d] of [[-101, 50, 90], [-101, 52.4, 90], [-65, 92.6, 180], [-68, 92.6, 180], [-44, 57, -90], [-44, 60, -90]]) s.put('mall', 'mallBench', x, 0, z, d)
  for (const [sheet, k, x, z, d, tip] of [['mall', 'bin', -83, 60, 0], ['mall', 'bin', -53, 88, 30, [0, Math.PI / 2]], ['mall', 'wetfloor', -70, 47, 20], ['mall', 'cart', -87, 75, 60], ['mall', 'trashbag', -84.6, 60.6, 0], ['mall', 'rubbleBig', -56, 44, 0], ['mall', 'rubbleBig', -98, 71, 60], ['silo', 'barrier', -79.4, 46.4, 10], ['silo', 'barrier', -74.8, 45.4, 170], ['mall', 'ladder', -67.4, 66, 30], ['silo', 'toolcart', -66, 68, 110], ['silo', 'barrier', -52.6, 73.6, 80], ['beach', 'boardB', -77, 34, 0, [Math.PI / 2, 0]]] as const) s.put(sheet, k, x, 0, z, d, tip)
  s.put('beach', 'lifebuoy', -40.88, 1.6, 78, -90).put('beach', 'lifebuoy', -103.62, 1.6, 74, 90).put('mall', 'suitcase', -72, q(1), 54, 30).put('mall', 'can', -76.4, q(4), 58.6, 0).put('mall', 'trashbag', -68.2, q(4), 58.4, 40).put('mall', 'bin', -78, q(6), 58.8, 10).put('mall', 'can', -73, q(6), 52, 0, [0, Math.PI / 2])
  for (let i = 0; i < 26; i++) { const x = i % 2 ? -88 : -60, e = i % 4 < 2 ? -2 : 2; s.put('mall', i % 3 ? 'vineLong' : 'vineShort', x + e, high - 0.05, 40 + r() * 46, r() * 360, undefined, 1.1 + r()) }
  for (const [x, z, d] of [[-41, 50, -90], [-41, 76, -90], [-103.6, 44, 90], [-103.6, 66, 90], [-103.6, 90, 90], [-70, 94.6, 180], [-47, 32.4, 0]] as const) s.put('mall', 'wallVine', x, 1.5 + r(), z, d, undefined, 1 + r() * 0.3)
  for (let i = 0; i < 110; i++) { const edge = r() < 0.5, x = x0 + 1 + (edge ? r() ** 2 * 6 : r() * 61), z = z0 + 1 + r() * 61, kind = (['weed', 'weed', 'nettle', 'weedSmall', 'twig', 'fernSmall', 'rubbleSmall', 'shrubSmall'] as const)[Math.floor(r() * 8)], turn = r() * 360, size = 0.7 + r() * 0.7; if (x > -100.6 && x < -91 && z > 77.4 && z < 89.2 || Math.hypot(x - one[0], z - one[1]) < 4.9 || Math.hypot(x - two[0], z - two[1]) < 4.8 || x > -77 && x < -71 && z > 57 && z < 67) continue; s.put('mall', kind, x, 0, z, turn, undefined, size) }
  // Floodlights on the corners of it, some of them
  s.lamp(-79.2, q(1) + 2.6, 60.1, 8, { on: [T.x - 2.5, 59.7] }).lamp(-71.4, 2.6, 57.2, 6, { on: q(1) - 0.3 }).lamp(-71.2, q(2) + 2.4, 57.4, 6, { flicker: 0.5, on: [T.x + 2.3, 59.6] }).lamp(-76.8, q(4) + 2.5, 59.3, 7, { on: [T.x - 2.3, 59.6] }).lamp(-71.2, q(6) + 2.4, 59.4, 7, { on: [T.x + 2.3, 59.6] }).lamp(-74, q(3) - 0.9, 66.8, 5, { on: [T.x, 66.5] }).lamp(-74, q(5) - 0.9, 66.8, 5, { flicker: 0.7, on: [T.x, 66.5] })
  for (const [x, z, on, power, flicker] of [[-41.2, 47.6, [-40.75, 47.6], 8, 0], [-41.2, 73.6, [-40.75, 73.6], 8, 0], [-103.3, 48, [-103.75, 48], 8, 0], [-103.3, 74, [-103.75, 74], 7, 0.5], [-88, 94.3, [-88, 94.75], 7, 0], [-66, 94.3, [-66, 94.75], 7, 0], [-54, 32.7, [-54, 32.25], 6, 0], [-90, 32.7, [-90, 32.25], 7, 0]] as [number, number, P, number, number][]) s.lamp(x, 4.4, z, power, { flicker, on })
  for (const [x, z, on] of [[-88, 56, 0], [-60, 68, 0.4], [-62, 46, 0]] as const) s.lamp(x, 24, z, 40, { flicker: on, colour: '#cfdfd8', kind: 'bare', on: high })
  for (const [x, z] of [[-69, 33.4], [-60.6, 33.4]]) s.lamp(x, 3.7, z, 4.4, { on: G.y - 0.3, flicker: x < -65 ? 0 : 0.6 })
  // What the roof hangs off
  for (const z of [40, 52, 64, 76, 88]) { s.block(x0 + 0.25, x1 - 0.25, z - 0.12, z + 0.12, 28.2, 28.45); s.draw(kit => { const n = 12, w = (x1 - x0 - 0.5) / n; for (let i = 0; i < n; i++) { const x = x0 + 0.25 + i * w; kit.between('rust', [x, 28.35, z], [x + w, 28.35, z], 0.09, 5, undefined, RUSTED).between('rust', [x, 30.4, z], [x + w, 30.4, z], 0.09, 5, undefined, RUSTED).between('rust', [x, 28.35, z], [x + w / 2, 30.4, z], 0.05, 4, undefined, WORN).between('rust', [x + w / 2, 30.4, z], [x + w, 28.35, z], 0.05, 4, undefined, WORN) } }) }
  s.measure(x0 + 1, x1 - 1, z0 + 1, z1 - 1, 1.2).measure(x0 + 4, x1 - 4, z0 + 4, z1 - 4, 9, 18).measure(x0 + 4, x1 - 4, z0 + 4, z1 - 4, 18, 18); for (let k = 1; k <= T.floors; k++) s.measure(-76, -72, 57.6, 59.8, q(k) + 1.2, 2); s.measure(-79, -69, 52, 58, q(4) + 1.2, 5).measure(-79, -69, 52, 58, q(6) + 1.2, 5).measure(-72, -56, 32, 37, 5.7, 5)
}
export function west(s: Place) { spa(s); caves(s); drop(s) }
