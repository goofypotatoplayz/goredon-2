import { GLASSHOUSE, ROOMS, SKYLIGHTS, type RoomId } from './parkPlan'
import { filter, putLounger, racking, ring, rock } from './parkPieces'
import { shard } from './parkShell'
import { circle, DEG, oblong, parkDice, pipe, RUBBER, RUSTED, WORN, type Gap, type P, type Site, type V } from './parkTools'

type Place = Site<RoomId>
const way = (from: number, wide = 2.1, high = 2.45): Gap => ({ from, to: from + wide, low: 0, high })

// ---- Staff only --------------------------------------------------------------------------------
/** Two corridors that cross, and what is behind each door. Nobody painted this part more than once. */
function staff(s: Place) {
  const r = parkDice(611), { x0, x1, z0, z1, high } = ROOMS.staff
  s.in('staff').flat('lino', '#8f8c7c', x0, x1, z0, z1, 0).flat('screed', '#8d8a80', -32.6, -29.4, z0, z1, 0.005)
  const wall = (w: 'x' | 'z', at: number, from: number, to: number, gaps: Gap[]) => s.wall('plaster', '#8d9a8a', w, at, from, to, 0, 1.3, 0.16, gaps).wall('plaster', '#b9b29a', w, at, from, to, 1.3, high, 0.16, gaps, 'xXzZb')
  wall('z', -32.6, z0 + 0.25, z1 - 0.25, [way(-93), way(-88.4, 2.4), way(-79.6, 3), way(-74), way(-66.8, 3)]); wall('z', -29.4, z0 + 0.25, z1 - 0.25, [way(-90), way(-83), way(-79.5, 3), way(-73), way(-66, 2.6)])
  for (const [z, gaps] of [[-89.4, []], [-84.8, [way(-36)]], [-79.8, []], [-76.4, [way(-39)]], [-69.6, []], [-63.6, [way(-38)]]] as [number, Gap[]][]) wall('x', z, x0 + 0.25, -32.68, gaps)
  for (const [z, gaps] of [[-86, [way(-25)]], [-79.7, []], [-76.3, []], [-70, [way(-25)]], [-62.8, []]] as [number, Gap[]][]) wall('x', z, -29.32, x1 - 0.25, gaps)
  // Where they ate: tables, a sink, and a machine that kept their money
  s.put('mall', 'table', -26, 0, -92, 20).put('mall', 'table', -24, 0, -88.6, 50).put('mall', 'chair', -27.2, 0, -91.8, 80).put('mall', 'chair', -25.6, 0, -93.2, 10).put('mall', 'chair', -24.8, 0, -90.8, 200).put('mall', 'chair', -23, 0, -87.8, 300, [0, Math.PI / 2]).put('mall', 'telly', -22.2, 0.93, -94, 200).put('silo', 'computer', -22.3, 0, -87, -90)
  s.box('metal', '#a5a49a', -27.6, -22, -94.7, -94.05, 0.86, 0.94, 'tbZxX').box('plank', '#8f8068', -27.6, -22, -94.7, -94.15, 0, 0.86, 'ZxX').box('plank', '#8f8068', -27.6, -23.4, -94.7, -94.3, 1.7, 2.4, 'ZxXb')
  // Their own lockers, their own showers, and the only bed in the building
  s.row('silo', ['locker', 'lockerB', 'lockerOpen', 'locker'], -22, -85.4, -90, 12, 0, 0.44, r, [5]).row('silo', ['lockerB', 'locker'], -28.8, -85.4, 90, 4, 0, 0.44, r); s.box('plank', '#9c8c74', -25.8, -25.3, -85, -81, 0.4, 0.46).box('formwork', '#a5a295', -25.7, -25.4, -84.6, -81.4, 0, 0.4, 'xXzZ')
  s.put('silo', 'bed', -39.4, 0, -74.6, 0).put('mall', 'wheelchair', -36, 0, -71.4, 130).put('silo', 'cabinet', -40, 0, -70.4, 90).put('mall', 'extinguisher', -32.8, 0, -72, -90).put('silo', 'stool', -37.4, 0, -74.6, 0)
  // Everything anybody ever left behind
  racking(s, -40.2, -39.5, -94.4, -89.8, [0.5, 1.1, 1.7, 2.3], 2.6); racking(s, -34.4, -33, -94.6, -94, [0.9, 1.8], 2.3)
  for (let i = 0; i < 22; i++) { const y = [0.5, 1.1, 1.7][i % 3], k = (['suitcase', 'carton', 'books', 'boombox', 'duck', 'camcorder', 'trashbag'] as const)[i % 7], z = -94 + Math.floor(i / 3) * 0.58; s.put('mall', k, -39.86, y, z, r() * 360, undefined, 0.75) } for (const [x, z] of [[-37, -92.4], [-36.2, -91.4], [-37.4, -90.6]]) s.put('mall', 'suitcase', x, 0, z, r() * 360, [Math.PI / 2, 0])
  // Screens, nobody in front of them. An office with the wages in it, once.
  s.put('silo', 'desk', -39.2, 0, -66.6, 90).put('silo', 'consoleA', -39.4, 0, -68.4, 90).put('silo', 'consoleB', -36.4, 0, -69.1, 0).put('silo', 'swivel', -37.8, 0, -67.2, 200).put('silo', 'telly', -39.2, 0.8, -66, 80).put('silo', 'telly', -39.2, 0.8, -66.9, 100).put('silo', 'papers', -36, 0, -65.2, 50)
  s.put('silo', 'desk', -36, 0, -82.4, 180).put('silo', 'filing', -40, 0, -80.6, 90).put('silo', 'filing', -40, 0, -81.2, 90).put('silo', 'filingOpen', -40, 0, -81.8, 90).put('silo', 'swivel', -36.2, 0, -81.2, 10, [0, Math.PI / 2]).put('silo', 'phone', -36.6, 0.8, -82.4, 150).put('silo', 'binder', -35.4, 0.8, -82.2, 20).put('silo', 'papers', -37.4, 0, -83.4, 80)
  s.put('silo', 'desk', -26, 0, -74.8, 180).put('silo', 'swivel', -26.2, 0, -73.6, 30).put('silo', 'cabinetWide', -22, 0, -71, -90).put('silo', 'rack', -24, 0, -70.5, 180).put('mall', 'handtruck', -28.8, 0, -64.2, 90).put('silo', 'fusebox', -21.78, 1.4, -61, -90).put('silo', 'fusebox', -21.78, 1.4, -60.4, -90)
  s.put('mall', 'cart', -31.6, 0, -84, 10).put('mall', 'bin', -30, 0, -76.8, 90).put('mall', 'trashbag', -32, 0, -69.2, 40).put('mall', 'wetfloor', -30.6, 0, -88.4, 120, [0, Math.PI / 2]).put('silo', 'drum', -40, 0, -62.4, 0).put('silo', 'drumRed', -39.2, 0, -62.6, 40).put('silo', 'toolcart', -35.4, 0, -60.4, 0).put('silo', 'cement', -39.8, 0, -60.4, 80).put('silo', 'cement', -39.7, 0.2, -60.4, 95)
  for (let i = 0; i < 26; i++) { const x = x0 + 1 + r() * 17, z = z0 + 1 + r() * 33, k = (['ceilingTileBroken', 'ceilingTile', 'rubbleSmall', 'can', 'twig'] as const)[Math.floor(r() * 5)]; s.put('mall', k, x, 0, z, r() * 360, undefined, 0.6 + r() * 0.4) }
  for (const [x, z, power, flicker] of [[-31, -91, 4.4, 0], [-31, -81, 4, 0.6], [-31, -71.6, 4.4, 0], [-31, -62, 4, 0], [-25.4, -90.6, 4.4, 0], [-25.2, -83, 3.6, 0.5], [-25.6, -73, 4, 0], [-36.6, -92, 3.6, 0], [-36.4, -73, 3.8, 0], [-36.6, -66.6, 3.4, 0.7], [-36, -82, 3.6, 0], [-36.6, -78, 3.6, 0]] as const) s.lamp(x, high - 0.4, z, power, { flicker, colour: '#cfe0c8', on: high })
  s.draw(kit => { for (const x of [-32.2, -31.9]) kit.between('rust', [x, 2.82, -94.6], [x, 2.82, -60], 0.05, 6, undefined, x < -32 ? RUSTED : WORN); kit.cord('plain', [[-29.7, 2.9, -94], [-29.75, 2.7, -84], [-29.65, 2.88, -76], [-29.75, 2.66, -68], [-29.7, 2.9, -60]], 0.025, RUBBER, 5) })
  s.measure(x0, x1, z0, z1, 1.2, 4.6)
}

// ---- Stores ------------------------------------------------------------------------------------
/** Everything that was only got out in the season, or for Christmas, or once. It has a view of the wave pool. */
function stores(s: Place) {
  const r = parkDice(4243), { x0, x1, z0, z1, high } = ROOMS.stores
  s.in('stores').flat('screed', '#8f8b80', x0, x1, z0, z1, 0)
  racking(s, -38.6, -37.2, -57.6, -47.2, [1.5, 3, 4.5], 5.2); racking(s, -34, -32.6, -57, -46.4, [1.6, 3.1, 4.6], 5.3); racking(s, -29.4, -28, -57.6, -47, [1.5, 3, 4.4], 5.1); racking(s, -31.6, -25.4, -33.4, -32, [1.5, 3], 3.6)
  // Loungers, in stacks as high as anybody could throw them
  for (const [i, [x, z, n]] of ([[-26, -43.6, 4], [-24.6, -41, 3], [-37.8, -44.6, 5]] as const).entries()) { for (let k = 0; k < n; k++) { putLounger(s, { x: x + r() * 0.12, y: k * 0.36, z: z + r() * 0.12, deg: 90 + r() * 6, tint: (i + k) % 3 as 0 }, i * 5 + k + 90) } }
  const load: readonly (readonly ['mall' | 'beach' | 'silo', 'carton' | 'crate' | 'trashbag' | 'cooler' | 'milcrate' | 'suitcase' | 'duck' | 'shark' | 'basket', number])[] = [['mall', 'carton', 1.2], ['beach', 'crate', 1.2], ['mall', 'trashbag', 1], ['mall', 'carton', 1.4], ['silo', 'milcrate', 1], ['mall', 'suitcase', 1], ['mall', 'duck', 2.2], ['beach', 'basket', 1.4]]
  for (const [x, shelves] of [[-37.9, [0, 1.5, 3, 4.5]], [-33.3, [0, 1.6, 3.1, 4.6]], [-28.7, [0, 1.5, 3, 4.4]]] as const) for (const y of shelves) for (let i = 0; i < 9; i++) { const [sheet, k, size] = load[Math.floor(r() * load.length)], turn = r() * 360, dx = (r() - 0.5) * 0.5; if (r() < 0.42) continue; s.put(sheet, k, x + dx, y, -56.8 + i * 1.12, turn, undefined, size) }
  // Three ducks off a float, and what they were pulled along on
  s.put('mall', 'duck', -36.6, 0.55, -40.4, 60, undefined, 6).put('mall', 'duck', -34.6, 0.55, -39, 80, undefined, 3.4).put('mall', 'duck', -33.4, 0, -37, 140, [0, Math.PI / 2], 3.6).block(-37.5, -35.7, -41.2, -39.6, 0.55, 2.2)
  s.box('plank', '#97856b', -38.2, -33.6, -41.8, -38, 0.42, 0.55).box('velvet', '#7e4c3e', -38.2, -33.6, -38, -37.94, 0.08, 0.5, 'Z'); for (const x of [-37.4, -34.4]) for (const z of [-41.5, -38.3]) s.draw(kit => { kit.rod('plain', [0.28, 0.28, 0.16], [x, 0.28, z], [Math.PI / 2, 0, 0], 12, RUBBER) })
  // The machine that did the floors, a boat, and parts of a carousel nobody finished paying for
  s.box('fibre', '#a3a79a', -24.8, -23.4, -56.6, -52.8, 0.06, 0.62).box('plank', '#8e7c62', -24.7, -23.5, -55.4, -54.9, 0.62, 0.68).put('silo', 'storagecart', -24.6, 0, -49.6, 90).put('silo', 'drum', -22.6, 0, -47.6, 0).put('silo', 'drum', -22.7, 0, -46.9, 0).put('silo', 'drumRed', -23.4, 0, -47.2, 0).put('mall', 'ladder', -30.6, 0, -46, 20).put('mall', 'handtruck', -35.4, 0, -47, 10).put('silo', 'barrier', -23.4, 0, -36.6, 90).put('silo', 'barrier', -23, 0, -34, 80).put('mall', 'dummy', -25.4, 0, -36, 190).put('mall', 'dummyHeadless', -26.6, 0, -35.6, 160).put('mall', 'dummyBust', -25, 0, -34.8, 230).put('silo', 'chain', -32, high - 0.02, -44, 0).put('silo', 'chain', -31.8, high - 0.02, -43.4, 0)
  for (let i = 0; i < 9; i++) ring(s, -39.6 + i % 2 * 0.1, Math.floor(i / 2) * 0.27, -42.4 - i % 2 * 0.95, 0, i, i % 3 ? RUBBER : [0.5, 0.34, 0.1]); s.block(-40.1, -39, -43.9, -41.9, 0, 1.3)
  for (let i = 0; i < 30; i++) { const x = x0 + 1 + r() * 17, z = z0 + 1 + r() * 27, k = (['rubbleSmall', 'twig', 'weedSmall', 'can', 'fernSmall'] as const)[Math.floor(r() * 5)]; s.put('mall', k, x, 0, z, r() * 360, undefined, 0.6 + r() * 0.5) }
  for (const k of SKYLIGHTS) if (k.room === 'stores') for (let i = 0; i < 3; i++) s.put('mall', i ? 'vineLong' : 'vineShort', k.x0 + 0.05 + r() * 0.1, high - 0.1, k.z0 + 0.5 + i * 1.2, r() * 360)
  s.lamp(-35.8, 4.9, -45.4, 7, { on: high }).lamp(-31, 4.9, -52, 6, { flicker: 0.5, on: high }).lamp(-26.4, 4.9, -39, 7, { on: high }).lamp(-40.1, 3.4, -46, 5, { on: [-40.25, -46] }).lamp(-26, 3.6, -59.05, 5, { colour: '#cfe0c8', on: [-26, -59.25] })
  s.measure(x0, x1, z0, z1, 1.2, 5).measure(x0 + 2, x1 - 2, z0 + 2, z1 - 2, 4.6, 9)
}

// ---- The plant ---------------------------------------------------------------------------------
/** What kept it all going: six filters, a pit full of pumps, and pipes wide enough to send a boy down with a brush */
function plant(s: Place) {
  const r = parkDice(3089), { x0, x1, z0, z1, high } = ROOMS.plant, pit = oblong(-13, 9, -86, -71), tank = oblong(11.4, 19.6, -93.4, -84.6), deep = 2.6
  s.in('plant').flat('oilfloor', '#96928a', x0, x1, z0, z1, 0, { cuts: [pit, tank] })
  // The pit is dry. Stairs at both ends of it, and pipes along the bottom.
  s.dug.push({ id: 'basin', x0: -13, x1: 9, z0: -86, z1: -71, holds: (x, z) => within4(pit, x, z), floor: () => -deep, level: null })
  s.flat('oilfloor', '#827e76', -13, 9, -86, -71, -deep); for (const [w, at, a, b, f] of [['x', -86.12, -13.24, 9.24, 'Zt'], ['x', -70.88, -13.24, 9.24, 'zt'], ['z', -13.12, -86, -71, 'Xt'], ['z', 9.12, -86, -71, 'xt']] as const) s.wall('bunker', '#a9a496', w, at, a, b, -deep, 0.06, 0.24, [], f)
  s.stairs('x', -13, 1, -73.2, -71.2, 0, 10, 0.4, { base: -deep, open: [-73.2] }).stairs('x', 9, -1, -85.8, -83.8, 0, 10, 0.4, { base: -deep, open: [-83.8] })
  s.rail(0, [-13.1, -86.1], [-13.1, -73.3]).rail(0, [-13.1, -86.1], [4.9, -86.1]).rail(0, [9.1, -83.7], [9.1, -70.9], [2.6, -70.9]).rail(0, [-0.4, -70.9], [-8.9, -70.9])
  s.tank(tank, 2.2, { side: '#8d938a', bed: '#7c8078', still: 0.05, skin: 'bunker', kerb: 0.3 }).wade('z', -84.6, -1, 16.6, 19.2, 2.2, { skin: 'bunker', tint: '#a5a193' })
  for (const [i, [x, z, h, hatch]] of ([[-17.4, -91.4, 3.7, 40], [-12, -91.6, 3.7, 0], [-6.6, -91.2, 3.5, -20], [-1.2, -91.6, 3.7, 10], [4.2, -91.4, 3.6, 0], [17, -72.4, 3.4, -90]] as const).entries()) filter(s, x, z, 1.95, h, i === 2 ? '#8f7c6e' : i % 2 ? '#9db0ac' : '#a9b2a8', hatch)
  // Three pumps, on blocks, with their lids off
  for (const [x, z] of [[-9, -83], [-3.6, -82.6], [1.6, -83.2]]) s.box('bunker', '#9c978a', x - 1, x + 1, z - 0.7, z + 0.7, -deep, -deep + 0.35).unseen({ x, z, hx: 0.9, hz: 0.5, bottom: -deep, top: -deep + 1.2 }).draw(kit => { kit.rod('army', [0.46, 0.46, 1.5], [x, -deep + 0.84, z], [0, 0, Math.PI / 2], 14, [0.9, 0.95, 0.85]).rod('rust2', [0.56, 0.56, 0.16], [x + 0.5, -deep + 0.84, z], [0, 0, Math.PI / 2], 14, RUSTED).cord('rust', [[x - 0.6, -deep + 0.9, z], [x - 0.6, -deep + 1.9, z], [x - 0.6, -deep + 2.2, z - 1.6], [x - 0.6, -deep + 2.2, z - 2.9]], 0.16, RUSTED, 8) })
  // Big enough to crawl along. One goes down the whole length of the pit, and one round behind the filters.
  s.slides.push(pipe('main', 1.12, [0.42, 0.36, 0.3], -deep, [[-11.6, -76.4], [-6, -76], [0, -77], [6.6, -76.4]]), pipe('return', 1.12, [0.36, 0.38, 0.34], 0, [[-20.2, -86.6], [-19.8, -80], [-20, -74], [-18.6, -69.4], [-14.6, -67.4], [-9, -67.6]]), pipe('spare', 1.12, [0.5, 0.36, 0.26], 0, [[12.4, -80.8], [16, -79.4], [19.8, -79.8]]))
  // Up behind where the waves were made, and a walk along over everything
  const G = 2.3, H = 3.4
  s.box('grate', '#b9ae9f', 3, 10.4, -62.6, -59.75, G - 0.05, G, 't').box('tread', '#b0a79b', 3, 10.4, -62.66, -62.58, G - 0.26, G, 'zZb').stairs('x', 10.4, 1, -61.6, -59.8, G, 9, 0.4, { skin: 'tread', tints: ['#c9c0b2', '#b0a79b'], thin: 0.05, open: [-61.6] }).rail(G, [3, -59.8], [3, -62.6], [4.4, -62.6]).rail(G, [6.6, -62.6], [10.4, -62.6], [10.4, -61.6])
  for (const [x, z] of [[3.1, -62.5], [10.3, -62.5], [3.1, -59.9]]) s.drum('rust', '#c0b4a6', x, z, 0.07, 0, G - 0.05, 'o')
  s.stairs('z', -66.4, 1, 4.6, 6.4, H, 4, 0.95, { base: G, skin: 'tread', tints: ['#c9c0b2', '#b0a79b'], thin: 0.05 })
  s.box('grate', '#b3a899', -16, 9.6, -68.2, -66.4, H - 0.05, H, 't').box('grate', '#beb3a3', -16, -14.2, -88, -68.2, H - 0.05, H, 't').box('grate', '#b3a899', -14.2, 6.4, -88.9, -87.2, H - 0.05, H, 't')
  for (const z of [-68.2, -66.4]) s.box('tread', '#b0a79b', -16, 9.6, z - 0.04, z + 0.04, H - 0.26, H + 0.004, 'zZb'); for (const x of [-16, -14.2]) s.box('tread', '#b0a79b', x - 0.04, x + 0.04, -88, -68.2, H - 0.26, H + 0.004, 'xXb'); for (const z of [-88.9, -87.2]) s.box('tread', '#b0a79b', -14.2, 6.4, z - 0.04, z + 0.04, H - 0.26, H + 0.004, 'zZb')
  for (const [x, z] of [[-15.9, -67.3], [-7.4, -66.5], [1, -66.5], [9.5, -67.3], [-15.9, -77.6], [-15.9, -87.6], [-6, -87.1], [2.6, -87.1]]) s.drum('rust', '#c0b4a6', x, z, 0.07, 0, H - 0.05, 'o')
  s.rail(H, [9.6, -68.2], [-14.2, -68.2], [-14.2, -87.2], [6.4, -87.2]).rail(H, [9.6, -68.2], [9.6, -66.4], [6.5, -66.4]).rail(H, [4.5, -66.4], [-16, -66.4], [-16, -88], [-14.2, -88.9]).rail(H, [-14.2, -88.9], [6.4, -88.9])
  s.stairs('x', 6.4, 1, -88.8, -87.3, H, 12, 0.4, { skin: 'tread', tints: ['#c9c0b2', '#b0a79b'], thin: 0.05, open: [-87.3] })
  // A box with windows, for whoever was meant to be watching the dials
  s.wall('plank', '#8d8470', 'z', 12.4, -69.4, -62.4, 0, 2.7, 0.12, [{ from: -68.6, to: -66.6, low: 0, high: 2.3 }, { from: -65.6, to: -63, low: 1.05, high: 2.1 }]).wall('plank', '#8d8470', 'x', -69.4, 12.4, x1 - 0.25, 0, 2.7, 0.12, [{ from: 15.6, to: 17.6, low: 0, high: 2.3 }]).wall('plank', '#8d8470', 'x', -62.4, 12.4, x1 - 0.25, 0, 2.7, 0.12, [{ from: 13.4, to: 17.4, low: 1.05, high: 2.1 }]).box('metal', '#7c776c', 12.2, x1 - 0.25, -69.6, -62.2, 2.7, 2.8)
  s.put('silo', 'consoleA', 20.4, 0, -63.4, -90).put('silo', 'consoleB', 19, 0, -63.1, 180).put('silo', 'computer', 20.8, 0, -69, -90).put('silo', 'swivel', 17.4, 0, -64.4, 10).put('silo', 'desk', 14.2, 0, -63.2, 0).put('silo', 'clipboard', 14.6, 0.8, -63.2, 20)
  s.put('silo', 'compressor', -18.6, 0, -62.6, 20).put('silo', 'drum', -20.6, 0, -61, 0).put('silo', 'drum', -19.8, 0, -60.6, 0).put('silo', 'drumRed', -20.7, 0, -60.3, 0).put('silo', 'drum', -12.6, 0, -61, 0, [0, Math.PI / 2]).put('silo', 'toolcart', -8.6, 0, -61, 10).put('silo', 'cabinetWide', -5, 0, -60, 180).put('silo', 'cement', -2.4, 0, -60.6, 80).put('silo', 'cement', -2.4, 0.2, -60.6, 100).put('silo', 'cement', -1.4, 0, -60.5, 85).put('silo', 'fusebox', -21.2, 1.5, -70, 90).put('silo', 'fusebox', -21.2, 1.5, -71, 90).put('silo', 'storagecart', 13.6, 0, -76, 60).put('silo', 'jerrycan', 2.4, -deep, -73, 20).put('silo', 'toolbox', -6, -deep, -81.2, 50).put('silo', 'drum', 7.6, -deep, -72, 0).put('silo', 'barrier', 10.4, 0, -83, 20).put('silo', 'extinguisher', 21.1, 0, -83, -90).put('silo', 'boots', -10.6, 0, -69.4, 60).put('mall', 'ladder', 8.2, -deep, -79.6, 70)
  s.draw(kit => {
    for (const [z, y, q] of [[-93.9, 6.6, 0.24], [-93.4, 7.2, 0.16], [-65, 7.4, 0.2]] as const) kit.between('rust', [x0 + 0.3, y, z], [x1 - 0.3, y, z], q, 9, undefined, q > 0.2 ? RUSTED : WORN)
    for (const x of [-17.4, -12, -6.6, -1.2, 4.2]) kit.cord('rust', [[x, 4.2, -91.4], [x, 5.6, -92], [x, 6.6, -93.2], [x, 6.6, -93.8]], 0.12, RUSTED, 7)
    kit.cord('rust', [[10, -1.8, -88], [10.4, 1.4, -88], [10.4, 3.2, -88.4], [10.2, 6.4, -90], [10.2, 7.1, -93.4]], 0.2, WORN, 8).cord('rust', [[21.1, 5.2, -72.4], [18.8, 5.2, -72.4], [17.4, 4.7, -72.4], [17, 4, -72.4]], 0.14, RUSTED, 7)
    for (const [x, y, z] of [[-11.8, 1.4, -87], [-4, 1.4, -87], [3.4, 1.4, -87]]) kit.ring('rust2', 0.3, 0.03, [x, y, z], [0, 0, 0], 14, RUSTED).between('rust', [x, y, z], [x, y, z - 2.4], 0.05, 6, undefined, WORN)
  })
  for (let i = 0; i < 40; i++) { const x = x0 + 1 + r() * 41, z = z0 + 1 + r() * 33, k = (['rubbleSmall', 'can', 'twig', 'weedSmall', 'rubbleSmall'] as const)[Math.floor(r() * 5)], turn = r() * 360; if (within4(tank, x, z)) continue; s.put('mall', k, x, within4(pit, x, z) ? -deep : 0, z, turn, undefined, 0.5 + r() * 0.5) }
  for (const [x, z, power, flicker] of [[-16, -83, 8, 0], [-6, -78.6, 9, 0], [5, -78.6, 8, 0.5], [-4, -64, 7, 0], [15, -87, 7, 0], [14.6, -74.6, 7, 0.6]] as const) s.lamp(x, 5.6, z, power, { flicker, colour: flicker ? '#ffb876' : '#cfe0c8', on: high })
  s.lamp(-10.4, -0.5, -85.7, 5, { on: [-10.4, -86] }).lamp(6, -0.5, -71.3, 4.6, { on: [6, -71] }).lamp(17, 2.3, -66, 3.8, { on: 2.7 }).lamp(6.7, 5.6, -60, 5.5, { on: [6.7, -59.75] })
  s.measure(x0, x1, z0, z1, 1.2).measure(-13, 9, -86, -71, -1.4, 5).measure(-15, 9, -88, -67, 4.6, 7)
}
const within4 = (line: readonly P[], x: number, z: number) => x > line[0][0] && x < line[1][0] && z > line[0][1] && z < line[2][1]

// ---- The palm house ----------------------------------------------------------------------------
/** Iron, glass, and a boiler: it was here before any of the rest. What was planted in it has had the run of the place. */
function palms(s: Place) {
  const r = parkDice(5417), { x0, x1, z0, z1, high } = ROOMS.palms, mx = (x0 + x1) / 2, pond = Array.from({ length: 26 }, (_, i): P => { const a = i / 26 * Math.PI * 2; return [32.8 + Math.sin(a) * (3.4 + 0.5 * Math.sin(2 * a)), -44.6 + Math.cos(a) * (4.2 + 0.7 * Math.sin(3 * a + 1))] })
  s.in('palms').flat('slate', '#8b8d80', x0, x1, z0, z1, 0, { cuts: [pond] }).pond(pond, 0.95, { still: 0.1, bed: '#5f665a', edge: 'brick', wide: 0.4 }).wade('x', 36.1, -1, -45.6, -43.8, 0.95, { skin: 'brick', tint: '#9c8c7a', run: 0.4 })
  // Long beds, with a way between them only just wide enough
  const beds = [[22.4, 24.6, -58.6, -51.2, 0.7], [22.4, 24.4, -42.6, -37, 0.6], [27.8, 30.6, -57.4, -52, 0.75], [35.6, 40.4, -57.6, -54, 0.7], [37.6, 41.4, -50.4, -47.4, 0.8], [38.4, 41.6, -42.4, -39.8, 0.7], [27.6, 34.6, -37.6, -35, 0.65], [36.8, 42.6, -34, -32, 0.7]] as const
  for (const [a, b, c, d, h] of beds) {
    s.wall('brick', '#ab9b88', 'x', c + 0.12, a, b, 0, h, 0.24, [], 'xXzZt').wall('brick', '#ab9b88', 'x', d - 0.12, a, b, 0, h, 0.24, [], 'xXzZt').wall('brick', '#ab9b88', 'z', a + 0.12, c + 0.24, d - 0.24, 0, h, 0.24, [], 'xXt').wall('brick', '#ab9b88', 'z', b - 0.12, c + 0.24, d - 0.24, 0, h, 0.24, [], 'xXt').box('screed', '#5d543f', a + 0.24, b - 0.24, c + 0.24, d - 0.24, 0, h - 0.12, 't')
    const n = Math.round((b - a) * (d - c) * 1.15); for (let i = 0; i < n; i++) { const x = a + 0.4 + r() * (b - a - 0.8), z = c + 0.4 + r() * (d - c - 0.8), tall = r(), k = tall < 0.22 ? 'palm' : (['aroid', 'fern', 'shrub', 'nettle', 'calathea', 'fern'] as const)[Math.floor(r() * 6)], turn = r() * 360, size = k === 'palm' ? 1.5 + r() * 1.3 : 1.1 + r() * 0.8; s.put(k === 'palm' || k === 'aroid' || k === 'calathea' ? 'beach' : 'mall', k, x, h - 0.14, z, turn, undefined, size) }
  }
  // An iron walk round three sides of it, up among the leaves
  const Y = 3.6; for (const [a, b, c, d] of [[x0 + 0.25, x1 - 0.25, z0 + 0.25, -57.6], [x0 + 0.25, 23.2, -57.6, -32.8], [42.4, x1 - 0.25, -57.6, -35]] as const) s.box('grate', '#a9a597', a, b, c, d, Y - 0.05, Y, 't')
  s.box('tread', '#9da091', 23.2, 42.4, -57.66, -57.56, Y - 0.24, Y, 'zZb').box('tread', '#9da091', 23.14, 23.24, -57.6, -32.8, Y - 0.24, Y, 'xXb').box('tread', '#9da091', 42.36, 42.46, -57.6, -35, Y - 0.24, Y, 'xXb')
  s.rail(Y, [23.2, -32.8], [23.2, -44.4], [23.2, -57.6], [33, -57.6], [42.4, -57.6], [42.4, -46], [42.4, -35], [43.7, -35]).rail(Y, [23.2, -32.8], [22.9, -32.8])
  s.stairs('z', -32.8, 1, 21.8, 22.9, Y, 7, 0.31, { base: 1.85, skin: 'tread', tints: ['#b4b0a0', '#a5a192'], thin: 0.05 })
  // Turn round halfway down
  s.box('tread', '#a9a597', 21.76, 24.4, -32, -30.76, 1.8, 1.85).stairs('x', 24.4, 1, -31.9, -30.76, 1.85, 7, 0.36, { skin: 'tread', tints: ['#b4b0a0', '#a5a192'], thin: 0.05 })
  for (const [x, z] of [[23.2, -57.5], [23.2, -49.4], [23.2, -41], [23.2, -33], [32.8, -57.5], [42.4, -57.5], [42.4, -50], [42.4, -42.6], [42.4, -35.2], [32.8, -50.2], [32.8, -39]]) { const up = Math.abs(x - mx) < 1 && z > -57; s.drum('rust', '#a9b0a0', x, z, 0.1, 0, up ? high + GLASSHOUSE.ridge - 0.2 : high, 'o').drum('formwork', '#a5a598', x, z, 0.24, 0, 0.2, 'ot') }
  s.draw((kit, own) => {
    const n = GLASSHOUSE.bays, top = high + GLASSHOUSE.ridge, w = (z1 - z0) / n, paint: V = [0.78, 0.84, 0.76]
    kit.between('rust', [mx, top, z0], [mx, top, z1], 0.07, 6, undefined, paint)
    for (let i = 0; i <= n; i++) { const z = z0 + i * w; for (const e of [x0, x1]) { kit.between('rust', [e, high, z], [mx, top, z], 0.06, 5, undefined, paint); if (i % 3 === 0) kit.between('rust', [e, high - 0.1, z], [mx, high - 0.1, z], 0.045, 5, undefined, WORN) } }
    for (const e of [x0, x1]) for (const t of [0.02, 0.35, 0.68]) kit.between('rust', [e + (mx - e) * t, high + (top - high) * t, z0], [e + (mx - e) * t, high + (top - high) * t, z1], 0.035, 4, undefined, paint)
    for (const [k, e] of [x0, x1].entries()) for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const luck = ((i * 31 + j * 17 + k * 53) * 7) % 23 / 23, m = (u: number, v: number): V => [e + (mx - e) * (j + u) / 3, high + (top - high) * (j + u) / 3, z0 + (i + v) * w]; if (luck > 0.5) own('glass', shard([m(0.02, 0.02), m(0.02, 0.98), m(0.98, 0.98), m(0.98, 0.02)])); else if (luck > 0.24) own('glass', shard([m(0.02, 0.02), m(0.02, 0.9), m(0.2 + luck, 0.4)])) }
    // Hot pipes, along the foot of the wall
    for (const y of [0.25, 0.5]) kit.cord('rust', [[43.5, y, -57], [43.5, y, -50], [43.5, y, -39]], 0.07, WORN, 6)
  })
  for (let i = 0; i < 20; i++) { const x = x0 + 0.6 + r() * 21.2, z = z0 + 0.6 + r() * 27.8, t = 1 - Math.abs(x - mx) / (x1 - mx); s.put('mall', i % 3 ? 'vineLong' : 'vineShort', x, high + GLASSHOUSE.ridge * t - 0.05, z, r() * 360, undefined, 1.1 + r() * 0.9) }
  for (const [x, z, d] of [[21.86, -56, 90], [21.86, -42.6, 90], [43.6, -46, -90], [27, -59.1, 0], [40, -30.9, 180]] as const) s.put('mall', 'wallVine', x, 1.4 + r() * 2, z, d, undefined, 1 + r() * 0.3)
  s.put('mall', 'mallBench', 34.6, 0, -39, 180).put('mall', 'mallBench', 26.4, 0, -46.6, 90).put('mall', 'cart', 26, 0, -39.4, 30).put('mall', 'trough', 40.6, 0, -36, 90).put('beach', 'anthurium', 40.6, 0.36, -36, 20).put('mall', 'handtruck', 43, 0, -57.6, 200)
  for (let i = 0; i < 46; i++) { const x = x0 + 0.8 + r() * 21, z = z0 + 0.8 + r() * 27.6, k = (['weed', 'fern', 'nettle', 'floorVine', 'weed', 'fernSmall', 'twig', 'branch'] as const)[Math.floor(r() * 8)], turn = r() * 360, size = 0.8 + r() * 0.7; if (Math.hypot(x - 32.8, z + 44.6) < 5.2 || beds.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3])) continue; s.put('mall', k, x, 0.004, z, turn, undefined, size) }
  s.lamp(43.3, 2.8, -45, 5.5, { on: [43.75, -45] }).lamp(26.4, 2.7, -31.2, 6, { on: [26.4, -30.75] }).lamp(30, 3, -59, 5, { flicker: 0.5, on: [30, -59.25] })
  s.measure(x0, x1, z0, z1, 1.3, 5).measure(x0, x1, z0, z1, 4.9, 7)
}

// ---- Lockers -----------------------------------------------------------------------------------
/** The other changing rooms, for the diving and the fish. Yellow, from when everything was. */
function lockers(s: Place) {
  const r = parkDice(2017), { x0, x1, z0, z1, high } = ROOMS.lockers, T = '#b09a68', B = '#7a6240'
  s.in('lockers').flat('pooltile', '#a2946f', x0, x1, z0, z1, 0).flat('lino', '#8a8068', 57.4, 60.6, z0, z1, 0.005)
  const wall = (w: 'x' | 'z', at: number, from: number, to: number, gaps: Gap[]) => s.wall('pooltile', T, w, at, from, to, 0, 2.1, 0.18, gaps).wall('plaster', '#b5ad93', w, at, from, to, 2.1, high, 0.18, gaps, 'xXzZb')
  wall('z', 57.4, z0 + 0.25, z1 - 0.25, [way(-56.4), way(-49), way(-41.6), way(-35.4)]); wall('z', 60.6, z0 + 0.25, z1 - 0.25, [way(-57.8), way(-47.4), way(-39.8), way(-33.4)]); wall('x', -43.4, x0 + 0.25, 57.3, [way(46.4), way(54)]); wall('x', -43.6, 60.7, x1 - 0.25, [way(61.6), way(70.4)])
  // Two halls of them, back to back, and never the same number missing from any two
  for (const [i, x] of [47.4, 50.8, 54.2].entries()) { s.row('silo', ['locker', 'lockerB', 'lockerOpen', 'lockerB', 'locker'], x - 0.27, -56.4, -90, 22, 0, 0.45, r, [6 + i, 13 - i * 3, 14 - i * 3, 15 - i * 3]).row('silo', ['locker', 'lockerB', 'locker', 'lockerOpen'], x + 0.27, -56.4, 90, 22, 0, 0.45, r, [6 + i, 13 - i * 3, 14 - i * 3, 15 - i * 3]) }
  for (const [x, z] of [[49.1, -53], [49.1, -49.4], [52.5, -51.4], [55.8, -51.6]]) s.box('plank', '#9c8c74', x - 0.2, x + 0.2, z - 1.2, z + 1.2, 0.4, 0.46).box('formwork', '#a5a295', x - 0.13, x + 0.13, z - 0.8, z + 0.8, 0, 0.4, 'xXzZ')
  s.put('silo', 'locker', 49, 0, -46, 30, [Math.PI / 2, 0]).put('silo', 'lockerB', 53.6, 0, -45, 110, [Math.PI / 2, 0])
  // Family cubicles, down two sides of a passage. The doors have mostly been taken.
  for (let i = 0; i < 6; i++) { const x = 45.2 + i * 2.05; for (const [a, b] of [[-42.2, -40.4], [-37.4, -35.6]] as const) { if (i < 6) s.box('painted', B, x - 0.03, x + 0.03, a, b, 0.14, 2.1); if (i < 5 && (i * 3 + (a > -40 ? 1 : 0)) % 4) s.box('painted', i % 2 ? '#8f7444' : '#6f5a3c', x + 0.1, x + 1.1, a > -40 ? a - 0.03 : b, a > -40 ? a : b + 0.03, 0.16, 2, 'zZxXtb') } } s.box('pooltile', B, 45, 55.6, -43.3, -42.9, 0.4, 0.46).box('pooltile', B, 45, 55.6, -35.5, -35.2, 0.4, 0.46)
  // Showers in a ring round a post, and a long trough of basins
  for (const [x, z] of [[65, -53.4], [70, -50.6]]) { s.drum('pooltile', B, x, z, 0.36, 0, high, 'o').drum('pooltile', '#94835a', x, z, 1.7, 0, 0.12, 'ot'); s.draw(kit => { for (let i = 0; i < 6; i++) { const a = i * 60 * DEG; if ((i + Math.round(x)) % 5 === 0) continue; kit.cord('rust', [[x + Math.sin(a) * 0.37, 1, z + Math.cos(a) * 0.37], [x + Math.sin(a) * 0.4, 2.1, z + Math.cos(a) * 0.4], [x + Math.sin(a) * 0.66, 2.24, z + Math.cos(a) * 0.66]], 0.016, [0.8, 0.8, 0.76], 5).rod('rust', [0.02, 0.07, 0.06], [x + Math.sin(a) * 0.7, 2.18, z + Math.cos(a) * 0.7], undefined, 8, WORN) } }) }
  s.box('pooltile', '#8f7f58', 61.2, 65.2, -59.2, -58.5, 0, 0.8, 'xXZt').box('metal', '#8f928a', 61.4, 65, -59.24, -59.2, 1.2, 2, 'Z')
  for (let i = 0; i < 4; i++) { const x = 61.4 + i * 1.5; s.box('painted', B, x - 0.03, x + 0.03, -43.4, -41.8, 0.14, 2.1); if (i < 3) s.drum('fibre', '#b9b7aa', x + 0.75, -42.9, 0.24, 0, 0.42, 'ot') }
  s.row('silo', ['lockerB', 'locker', 'lockerOpen'], 73.4, -41.4, -90, 16, 0, 0.45, r, [4, 9]).put('mall', 'mallBench', 67, 0, -36, 0).put('mall', 'mallBench', 63.6, 0, -34.6, 90).put('mall', 'wetfloor', 59, 0, -52, 30).put('mall', 'cart', 58.6, 0, -37.6, 10).put('mall', 'bin', 60, 0, -45.4, -90).put('mall', 'trashbag', 57.9, 0, -58.6, 40).put('mall', 'suitcase', 68.4, 0, -39, 50, [Math.PI / 2, 0]).put('mall', 'wheelchair', 71.6, 0, -34.4, 200).put('mall', 'stool', 52.6, 0, -33.6, 0).put('mall', 'bin', 46.6, 0, -32, 0)
  for (let i = 0; i < 44; i++) { const x = x0 + 0.8 + r() * 28.4, z = z0 + 0.8 + r() * 27.4, k = (['ceilingTileBroken', 'rubbleSmall', 'weedSmall', 'ceilingTile', 'twig', 'can'] as const)[Math.floor(r() * 6)]; s.put('mall', k, x, 0, z, r() * 360, undefined, 0.6 + r() * 0.4) }
  s.put('mall', 'fern', 53, 0, -45, 0).put('mall', 'nettle', 52.4, 0, -44.8, 60).put('mall', 'fern', 64.6, 0, -48.8, 10).put('mall', 'vineLong', 52.1, high, -45.6, 0).put('mall', 'vineShort', 65.4, high, -48.4, 40).put('mall', 'cables', 59, high, -42.4, 20)
  for (const [x, z, flicker] of [[49.1, -52, 0], [55.6, -47, 0.6], [52.4, -38.9, 0], [47, -33.4, 0.5], [59, -55, 0], [59, -44, 0], [59, -33.6, 0], [66.8, -55.4, 0.7], [67, -47.4, 0], [66, -38, 0], [71.4, -33.4, 0]] as const) s.lamp(x, high - 0.42, z, 4.2, { flicker, on: high, colour: flicker ? '#d3e0c4' : '#ffc890' })
  s.measure(x0, x1, z0, z1, 1.2, 4.8)
}

// ---- Diving ------------------------------------------------------------------------------------
export const DIVE = { x0: 38, x1: 60, z0: -88, z1: -70, deep: 5 } as const
/** Under the deck on the east side of it, with thick windows: where the trainer stood */
export const PEEP = { x0: 61.4, x1: 64.4, z0: -90, z1: -68, deep: 2.9 } as const
/** They held a county final in here once. The board has still got the scores on it. */
function diving(s: Place) {
  const r = parkDice(8111), { x0, x1, z0, z1, high } = ROOMS.diving, D = DIVE, pool = oblong(D.x0, D.x1, D.z0, D.z1), q = PEEP
  const foot = [oblong(q.x0, q.x1, q.z0 + 4.4, q.z1 - 4.4)]
  s.in('diving').flat('pooltile', '#b4bcb6', x0, x1, z0, z1, 0, { cuts: [pool, oblong(q.x0, q.x1, q.z0, q.z1)] })
  s.tank(pool, D.deep, { side: '#a9c0c4', bed: '#8fa9b0', still: 0.25, open: [1] })
  // Out of it at two corners, by steps, and by a ledge all along one side
  s.wade('z', D.z1, -1, D.x0, D.x0 + 2.4, D.deep, { to: 2.1 }).wade('z', D.z0, 1, D.x1 - 2.6, D.x1, D.deep, { to: 2.1 }).box('pooltile', '#b9c9c6', D.x0, D.x0 + 0.5, D.z0, D.z1 - 3.4, -D.deep, -1.15, 'Xtz')
  // The side with windows in it
  const panes: Gap[] = [-85.4, -80.8, -76.2].map(z => ({ from: z, to: z + 2.8, low: -2.3, high: -0.7 }))
  s.wall('pooltile', '#a9c0c4', 'z', D.x1 + 0.2, D.z0, D.z1, -D.deep, 0.05, 0.4, panes, 'xzZtb').wall('bunker', '#a29d90', 'z', D.x1 + 0.9, D.z0 - 2, D.z1 + 2, -q.deep, -0.02, 1, panes, 'XzZtb'); for (const g of panes) s.block(D.x1 + 0.3, D.x1 + 0.42, g.from, g.to, g.low, g.high).draw((kit, own) => { own('glass', shard([[D.x1 + 0.36, g.low, g.from], [D.x1 + 0.36, g.low, g.to], [D.x1 + 0.36, g.high, g.to], [D.x1 + 0.36, g.high, g.from]])); for (const z of [g.from, g.to]) kit.between('rust', [D.x1 + 1.38, g.low, z], [D.x1 + 1.38, g.high, z], 0.05, 5, undefined, WORN) })
  // Down to it, and back up again
  s.dug.push({ id: 'basin', x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, holds: (x, z) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1, floor: () => -q.deep, level: null })
  s.flat('screed', '#87847a', q.x0, q.x1, q.z0, q.z1, -q.deep).wall('bunker', '#aaa597', 'z', q.x1 + 0.12, q.z0, q.z1, -q.deep, 0.04, 0.24, [], 'xt').wall('bunker', '#aaa597', 'x', q.z0 - 0.12, q.x0 - 0.2, q.x1 + 0.24, -q.deep, 0.04, 0.24, [], 'Zt').wall('bunker', '#aaa597', 'x', q.z1 + 0.12, q.x0 - 0.2, q.x1 + 0.24, -q.deep, 0.04, 0.24, [], 'zt')
  s.stairs('z', q.z0, 1, q.x0, q.x1, 0, 11, 0.42, { base: -q.deep }).stairs('z', q.z1, -1, q.x0, q.x1, 0, 11, 0.42, { base: -q.deep })
  s.box('pooltile', '#b4bcb6', q.x0 - 0.02, q.x1 + 0.02, foot[0][0][1], foot[0][2][1], -0.3, 0.012, 'tbzZ').rail(0, [q.x0, q.z0 + 4.4], [q.x0, q.z0]).rail(0, [q.x1, q.z0], [q.x1, q.z0 + 4.4], [q.x0, q.z0 + 4.4]).rail(0, [q.x0, q.z1], [q.x0, q.z1 - 4.4], [q.x1, q.z1 - 4.4], [q.x1, q.z1])
  // Three, five, seven and a half, ten. One stair, up the back of it.
  const X = 33.6, levels = [[3, 39.4, -73.4], [5, 40.6, -77.8], [7.5, 40, -82.2], [10, 41.6, -86.2]] as const
  s.box('formwork', '#aeaea3', X - 0.2, X + 0.2, -89.4, -71.6, 0, 10, 'xXzZt')
  for (const [i, [y, out, z]] of levels.entries()) { const w = i > 2 ? 1.6 : 1.1; s.box('formwork', '#b6b6aa', X + 0.2, out, z - w, z + w, y - 0.32, y, 'tbXzZ').box('pooltile', '#8b5a48', out - 0.5, out, z - w, z + w, y, y + 0.012, 't').rail(y, [X + 0.3, z - w], [out - 1.6, z - w]).rail(y, [X + 0.3, z + w], [out - 1.6, z + w]).box('formwork', '#a3a398', X + 0.2, X + 1.4, z - w + 0.2, z + w - 0.2, 0, y - 0.32, 'XzZ') }
  // Landings, one behind each board, and flights between them
  let low = 0, from = -69.4
  for (const [i, [y, , z]] of levels.entries()) { const n = Math.ceil((y - low) / 0.27), start = z + 1.1, run = Math.min(0.42, (from - start) / (n - 1)); s.stairs('z', start, 1, X - 2.4, X - 0.2, y, n, run, { base: low, thin: 0.28 }).box('formwork', '#b0b0a4', X - 2.4, X - 0.2, z - 1.1, start, y - 0.28, y, 'tbxXzZ').banister([X - 2.4, low, start + run * (n - 1)], [X - 2.4, y, start]).rail(y, [X - 2.4, start], [X - 2.4, z - 1.1]).box('formwork', '#a1a197', X - 2.5, X - 2.1, z - 1, z - 0.6, 0, y - 0.28, 'xXzZ'); if (i === 3) s.rail(y, [X - 2.4, z - 1.1], [X - 0.2, z - 1.1]); low = y; from = z - 1.1 }
  // Cut the wall behind the boards open at each landing
  const slab = s.blocks.findIndex(b => b.skin === 'formwork' && b.tint === '#aeaea3' && b.x === X); s.blocks.splice(slab, 1); s.wall('formwork', '#aeaea3', 'z', X, -89.4, -71.6, 0, 11.1, 0.4, levels.map(([y, , z]) => ({ from: z - 0.95, to: z + 0.95, low: y, high: Math.min(11.1, y + 2.4) })), 'xXzZtb')
  // Springboards, one of them only a stump
  for (const [z, long] of [[-86.2, 3.4], [-73, 1.3]] as const) s.box('metal', '#8f938e', D.x1 + 0.4 - long - 1.2, D.x1 + 1.6, z - 0.28, z + 0.28, 1.02, 1.08).box('formwork', '#a9a99d', D.x1 + 0.6, D.x1 + 1.3, z - 0.4, z + 0.4, 0, 1.02, 'xXzZ')
  // Somewhere for four hundred people to sit, with room underneath for anybody who has not paid
  const rows = 9, rise = 0.34, run = 0.52, sx0 = 26, sx1 = 48.4
  for (let i = 0; i < rows; i++) { const y = rise * (i + 1), z = -65.2 + i * run; s.box('formwork', i % 2 ? '#a7a79b' : '#b2b2a6', sx0, sx1, z, z + run + 0.02, y - 0.12, y, 'tzZbxX').box('formwork', '#9b9b90', sx0, sx1, z, z + 0.08, y - rise, y - 0.1, 'zZ'); if (i % 2) s.box('plank', ['#95866c', '#7c6f5a', '#a08f74'][i % 3], sx0 + 0.5 + i % 4, sx1 - 0.6 - i % 3, z + 0.16, z + 0.46, y + 0.3, y + 0.34).draw(kit => { for (let x = sx0 + 1.4 + i % 4; x < sx1 - 1; x += 2.6) kit.box('rust', [0.05, 0.3, 0.24], [x, y + 0.15, z + 0.3], undefined, WORN) }) }
  s.box('formwork', '#adada1', sx0, sx1, -65.2 + rows * run, z1 - 0.25, rise * rows - 0.2, rise * rows, 'tbzZxX'); for (let x = sx0 + 0.2; x < sx1; x += 4.4) s.box('formwork', '#9d9d92', x - 0.14, x + 0.14, -62.6, -62.2, 0, rise * 5, 'xXzZ')
  s.rail(rise * rows, [sx0, -60.4], [sx0, z1 - 0.3]).rail(rise * rows, [sx1, -60.4], [sx1, z1 - 0.3])
  // Judges, and the board
  s.wall('plank', '#8f8168', 'z', 66.6, -81, -75, 0.6, 1.5, 0.1, [], undefined).box('plank', '#8a7b62', 66.6, 70, -81, -75, 0.5, 0.6).box('plank', '#7f715a', 66.7, 69.9, -80.9, -75.1, 0, 0.5, 'xXzZ').box('plank', '#8a7b62', 66, 66.6, -78.8, -77.2, 0, 0.3, 'xXzZt').box('plank', '#8a7b62', 70, 70.6, -78.8, -77.2, 0, 0.3, 'xXzZt')
  for (let i = 0; i < 5; i++) s.put('mall', 'chair', 68, 0.6, -80.2 + i * 1.12, 90 + (r() - 0.5) * 50, i === 3 ? [0, Math.PI / 2] : undefined)
  s.box('painted', '#2c3430', 73.55, 73.74, -73, -66, 5.4, 9.2, 'xzZtb').box('hazard', '#8a7a4c', 73.5, 73.75, -73.2, -73, 5.2, 9.4, 'xzZ').box('hazard', '#8a7a4c', 73.5, 73.75, -66, -65.8, 5.2, 9.4, 'xzZ')
  s.draw(kit => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i * 5 + j * 3) % 7) kit.box('enamel', [0.03, 0.44, 0.5], [73.52, 6 + j * 0.8, -72.2 + i * 1.1], [0, 0, (i * j) % 5 === 3 ? 0.3 : 0], [0.7, 0.68, 0.58]) })
  for (const [x, z, d, k] of [[23, -78, 90, 'mallBench'], [23, -82, 90, 'mallBench'], [52, -92.8, 0, 'mallBench'], [57, -92.8, 0, 'mallBench']] as const) s.put('mall', k, x, 0, z, d)
  s.put('beach', 'lifebuoy', 48, 1.6, -94.62, 0).put('beach', 'lifebuoy', 73.62, 1.6, -86, -90).put('mall', 'wetfloor', 36, 0, -68, 40).put('mall', 'bin', 49.4, 0, -66, 0).put('mall', 'bin', 72.8, 0, -62, -90).put('mall', 'trashbag', 72.6, 0, -63, 40).put('mall', 'ladder', 28, 0, -93, 10).put('mall', 'rubbleBig', 66, 0, -92, 30).put('mall', 'rubbleBig', 28, 0, -72, 100, undefined, 0.8).put('mall', 'suitcase', 31, 0, -63.6, 40, [Math.PI / 2, 0]).put('mall', 'trashbag', 40, 0, -61.4, 0).put('mall', 'can', 44, rise * 4, -63.4, 0).put('mall', 'can', 30, rise * 6, -62.3, 0, [0, Math.PI / 2]).put('silo', 'drum', 62, -q.deep, -80.6, 0).put('mall', 'chair', 63.6, -q.deep, -78, 250).put('mall', 'stool', 62, -q.deep, -77, 0)
  putLounger(s, { x: 48, y: -0.36, z: -74, deg: 40, lean: [0.2, Math.PI - 0.1], tint: 1, afloat: true }, 130); ring(s, 52, -0.42, -82, 0.05); ring(s, 45, -0.42, -78, 0.03, 1, [0.55, 0.4, 0.1])
  for (let i = 0; i < 18; i++) { const x = (i % 2 ? 41.8 : 55.8) + (i % 4 < 2 ? -1.75 : 1.75); s.put('mall', i % 3 ? 'vineLong' : 'vineShort', x, high - 0.05, -91 + r() * 26, r() * 360, undefined, 1.1 + r()) }
  for (const [x, z, d] of [[21.86, -74, 90], [33, -94.6, 0], [64, -94.6, 0], [73.64, -91, -90]] as const) s.put('mall', 'wallVine', x, 1.6 + r(), z, d, undefined, 1.1)
  for (let i = 0; i < 60; i++) { const x = x0 + 1 + r() * 50, z = z0 + 1 + r() * 33, k = (['weed', 'rubbleSmall', 'weedSmall', 'twig', 'nettleSmall', 'fernSmall'] as const)[Math.floor(r() * 6)], turn = r() * 360, size = 0.6 + r() * 0.6; if (x > 30.8 && x < 65 && z > -90.4 && z < -67.6 || x > sx0 - 0.5 && x < sx1 + 0.5 && z > -65.6) continue; s.put('mall', k, x, 0, z, turn, undefined, size) }
  for (const x of [28, 37, 47, 60, 69]) { s.block(x - 0.12, x + 0.12, z0 + 0.25, z1 - 0.25, 17.9, 18.15).draw(kit => { const n = 7, w = (z1 - z0 - 0.5) / n; for (let i = 0; i < n; i++) { const z = z0 + 0.25 + i * w; kit.between('rust', [x, 18, z], [x, 18, z + w], 0.085, 5, undefined, RUSTED).between('rust', [x, 19.6, z], [x, 19.6, z + w], 0.085, 5, undefined, RUSTED).between('rust', [x, 18, z], [x, 19.6, z + w / 2], 0.045, 4, undefined, WORN).between('rust', [x, 19.6, z + w / 2], [x, 18, z + w], 0.045, 4, undefined, WORN) } }) }
  for (const [x, z, on, flicker] of [[22.2, -78.6, [21.75, -78.6], 0], [46, -94.3, [46, -94.75], 0], [66, -94.3, [66, -94.75], 0.6], [73.3, -88.6, [73.75, -88.6], 0], [73.3, -65, [73.75, -65], 0.4], [35, -94.3, [35, -94.75], 0]] as [number, number, P, number][]) s.lamp(x, 3.9, z, 7.5, { flicker, on })
  s.lamp(47, 13.6, -80, 34, { colour: '#cfdfd8', kind: 'bare', on: 18 }).lamp(60, 13.6, -68, 30, { colour: '#cfdfd8', kind: 'bare', on: 18, flicker: 0.5 }).lamp(64, -0.75, -79, 3.6, { on: -0.3, colour: '#cfe0c8' }).lamp(37, 2.3, -60.6, 3.4, { on: 2.86, flicker: 0.5 }).lamp(32.4, 8.4, -76.6, 5, { on: [33.4, -76.6] })
  s.measure(x0, x1, z0, z1, 1.2).measure(x0 + 4, x1 - 4, z0 + 4, z1 - 4, 8, 13).measure(q.x0, q.x1, q.z0, q.z1, -1.7, 5).measure(D.x0, D.x1, D.z0, D.z1, -1.6, 7); for (const [y, , z] of levels) s.probes.push({ x: 36, y: y + 1.2, z }, { x: 32.3, y: y + 1.2, z })
}

// ---- Fish --------------------------------------------------------------------------------------
/** The round tank, and the long one with a passage through the bottom of it */
export const TANKS = { x: 89.4, z: -58, r: 6.6, long: { x0: 78, x1: 101.6, z0: -90.6, z1: -76.4, way: -83.4, half: 1.5, r: 1.9 } } as const
/** SEA LIFE. There is none. The glass went, or they let the water out, and then nobody turned the lights off for a month. */
function sealife(s: Place) {
  const r = parkDice(1913), { x0, x1, z0, z1, high } = ROOMS.sealife, L = TANKS.long, t = TANKS
  s.in('sealife').flat('slate', '#6b7070', x0, x1, z0, z1, 0)
  // The long tank: sand, rocks, and a passage with a glass roof through the middle, which has holes in it now
  s.box('bunker', '#7d7a6c', L.x0 + 0.3, L.x1 - 0.3, L.z0 + 0.3, L.way - L.half, 0, 0.3, 'tzZxX').box('bunker', '#7d7a6c', L.x0 + 0.3, L.x1 - 0.3, L.way + L.half, L.z1 - 0.3, 0, 0.3, 'tzZxX').flat('sand', '#7a7258', L.x0 + 0.3, L.x1 - 0.3, L.z0 + 0.3, L.way - L.half, 0.306).flat('sand', '#7a7258', L.x0 + 0.3, L.x1 - 0.3, L.way + L.half, L.z1 - 0.3, 0.306)
  s.wall('formwork', '#5a686a', 'z', L.x0 + 0.15, L.z0, L.z1, 0, high, 0.3, [{ from: L.way - L.half, to: L.way + L.half, low: 0, high: 2.6 }]).wall('formwork', '#5a686a', 'z', L.x1 - 0.15, L.z0, L.z1, 0, high, 0.3, [{ from: L.way - L.half, to: L.way + L.half, low: 0, high: 2.6 }])
  s.wall('formwork', '#5a686a', 'x', L.z0 + 0.15, L.x0 + 0.3, L.x1 - 0.3, 0, high, 0.3, [{ from: 80, to: 84.6, low: 0.8, high: 3.2 }, { from: 87.4, to: 92, low: 0.8, high: 3.2 }, { from: 95, to: 99.4, low: 0.3, high: 3.2 }]).wall('formwork', '#5a686a', 'x', L.z1 - 0.15, L.x0 + 0.3, L.x1 - 0.3, 0, high, 0.3, [{ from: 80, to: 84.6, low: 0.3, high: 3.2 }, { from: 88, to: 92.6, low: 0.8, high: 3.2 }, { from: 95.4, to: 99.6, low: 0.8, high: 3.2 }])
  const ribs = 12, long = L.x1 - L.x0 - 0.6, bay = long / ribs, broke = (i: number, j: number) => (i * 7 + j * 5) % 11 < 3
  s.draw((kit, own) => {
    const at = (i: number, a: number): V => [L.x0 + 0.3 + i * bay, 0.3 + Math.cos(a) * 2.35, L.way + Math.sin(a) * (L.half + 0.12)]
    for (let i = 0; i <= ribs; i++) kit.cord('rust', Array.from({ length: 9 }, (_, k) => at(i, (-90 + k * 22.5) * DEG)), 0.05, WORN, 5)
    for (let i = 0; i < ribs; i++) for (let j = 0; j < 6; j++) { const a = (-90 + j * 30) * DEG, b = a + 30 * DEG; if (!broke(i, j)) own('glass', shard([at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)])); else if ((i + j) % 2) own('glass', shard([at(i, a), at(i + 0.6, a), at(i, b)])) }
  })
  for (let i = 0; i < ribs; i++) for (const e of [-1, 1]) if (!(i === 3 && e < 0 || i === 4 && e < 0 || i === 8 && e > 0 || i === 9 && e > 0)) s.block(L.x0 + 0.3 + i * bay, L.x0 + 0.3 + (i + 1) * bay, L.way + e * L.half - 0.08 + e * 0.05, L.way + e * L.half + 0.08 + e * 0.05, 0.3, 1.9)
  s.block(L.x0 + 0.3, L.x1 - 0.3, L.way - 0.9, L.way + 0.9, 2.55, 2.75)
  for (const [x, z, q, top] of [[80.6, -88.6, 1, 1.6], [83, -87.6, 0.7, 1], [86.4, -88.8, 1.2, 2.4], [91, -87.4, 0.8, 1.1], [97.6, -88.4, 1.1, 2], [99.8, -86.6, 0.7, 1.2], [80.2, -79.4, 1.1, 2.2], [87, -78.6, 0.9, 1.3], [94.4, -79.2, 1.2, 2.5], [99.4, -80.4, 0.8, 1.2]] as const) rock(s, x, z, q, 0.28, top, Math.round(x * 2), { tint: [0.6, 0.62, 0.55], taper: 0.7 })
  // The round one. In at the hole somebody made, and round the back of the wreck.
  const wall = 20; for (let i = 0; i < wall; i++) { const a = (i + 0.5) / wall * Math.PI * 2, gone = i === 3 || i === 4 || i === 12; s.blocks.push({ skin: 'formwork', tint: '#5f6d6e', x: t.x + Math.sin(a) * t.r, z: t.z + Math.cos(a) * t.r, hx: t.r * Math.tan(Math.PI / wall) + 0.05, hz: 0.16, yaw: a, bottom: 0, top: gone ? 0.3 : 0.7 }, { skin: 'formwork', tint: '#55625f', x: t.x + Math.sin(a) * t.r, z: t.z + Math.cos(a) * t.r, hx: t.r * Math.tan(Math.PI / wall) + 0.05, hz: 0.2, yaw: a, bottom: 3.7, top: high, faces: 'xXzZb' }); if (!gone) s.unseen({ x: t.x + Math.sin(a) * t.r, z: t.z + Math.cos(a) * t.r, hx: t.r * Math.tan(Math.PI / wall), hz: 0.06, yaw: a, bottom: 0.7, top: 3.7 }); s.draw((kit, own) => { const c = (k: number, y: number): V => { const b = (i + k) / wall * Math.PI * 2; return [t.x + Math.sin(b) * (t.r + 0.04), y, t.z + Math.cos(b) * (t.r + 0.04)] }; kit.between('rust', c(0, 0.7), c(0, 3.7), 0.045, 5, undefined, WORN); if (!gone) own('glass', shard([c(0, 0.7), c(1, 0.7), c(1, 3.7), c(0, 3.7)])); else own('glass', shard([c(0, 0.72), c(1, 0.72), c(0.35, 1 + i % 3 * 0.2)])) }) }
  s.flat('sand', '#7f775c', t.x - t.r, t.x + t.r, t.z - t.r, t.z + t.r, 0.01, { outline: circle(t.x, t.z, t.r - 0.1, 30) }); for (const [x, z, q, top] of [[t.x - 3.6, t.z - 3, 1.2, 2], [t.x - 2, t.z - 4, 0.8, 1.1], [t.x + 3.4, t.z + 3.2, 1.1, 1.7], [t.x + 4.4, t.z + 1.6, 0.6, 0.8]] as const) rock(s, x, z, q, 0, top, Math.round(x * 3), { tint: [0.6, 0.62, 0.55], taper: 0.7 })
  s.box('plank', '#7f705a', t.x - 1.6, t.x + 1.8, t.z - 0.9, t.z - 0.7, 0, 1.3).box('plank', '#746650', t.x - 1.6, t.x + 1.8, t.z + 0.9, t.z + 1.1, 0, 1.3).box('plank', '#6f614c', t.x - 1.7, t.x - 1.5, t.z - 0.9, t.z + 1.1, 0, 1.6).box('plank', '#857660', t.x - 1.6, t.x + 0.5, t.z - 0.8, t.z + 1, 1.24, 1.32).draw(kit => { kit.between('plank', [t.x - 0.6, 1.3, t.z], [t.x + 0.4, 3.9, t.z + 0.5], 0.07, 7, 0.05, [0.6, 0.52, 0.42]) })
  // Little windows down both walls, each with something's name on it
  const cell = (x: number, z: number, e: 1 | -1, wide: number, i: number) => { const back = x + e * 1.7; s.wall('formwork', '#535f60', 'z', x, z - wide / 2, z + wide / 2, 0, high, 0.2, [{ from: z - wide / 2 + 0.25, to: z + wide / 2 - 0.25, low: i % 4 === 1 ? 0.3 : 0.9, high: 2.5 }], 'xXtb'); for (const k of [-1, 1]) s.box('formwork', '#4d5859', Math.min(x, back), Math.max(x, back), z + k * wide / 2 - 0.08, z + k * wide / 2 + 0.08, 0, high, 'zZxX'); s.box('sand', '#776f58', Math.min(x, back), Math.max(x, back), z - wide / 2 + 0.08, z + wide / 2 - 0.08, 0, 0.3, 't'); if (i % 4 !== 1) s.box('bunker', '#7d7a6c', Math.min(x, back), Math.max(x, back), z - wide / 2 + 0.08, z + wide / 2 - 0.08, 0.3, 0.9, 't'); if (i % 3 !== 1) s.draw((_k, own) => { own('glass', shard([[x, 0.9, z - wide / 2 + 0.25], [x, 0.9, z + wide / 2 - 0.25], [x, 2.5, z + wide / 2 - 0.25], [x, i % 3 ? 2.5 : 1.7, z - wide / 2 + 0.25]])) }); if (i % 3) s.put('silo', 'rubbleSmall', x + e * 0.9, i % 4 === 1 ? 0.3 : 0.9, z, i * 70, undefined, 0.7) }
  for (let i = 0; i < 6; i++) cell(76, -70.4 + i * 3.6, -1, 3.4, i); for (let i = 0; i < 4; i++) cell(103, -72 + i * 4, 1, 3.8, i + 7)
  // Pools for putting your hand in
  for (const [x, z, w, d] of [[82, -39.6, 5.4, 2.4], [92.6, -37.6, 6, 2.2]] as const) { s.wall('formwork', '#6c7876', 'x', z - d / 2, x - w / 2, x + w / 2, 0, 0.78, 0.24, [], 'xXzZt').wall('formwork', '#6c7876', 'x', z + d / 2, x - w / 2, x + w / 2, 0, 0.78, 0.24, [], 'xXzZt').wall('formwork', '#6c7876', 'z', x - w / 2, z - d / 2, z + d / 2, 0, 0.78, 0.24, [], 'xXzZt').wall('formwork', '#6c7876', 'z', x + w / 2, z - d / 2, z + d / 2, 0, 0.78, 0.24, [], 'xXzZt').box('sand', '#6f684f', x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, 0.42, 't'); for (let i = 0; i < 3; i++) s.put('silo', 'rubbleSmall', x - w / 3 + i * w / 3, 0.42, z + (r() - 0.5), r() * 360, undefined, 0.6); s.put('beach', 'shell', x + 1, 0.42, z + 0.5, 50, undefined, 1.6) }
  // Walls that did not need to be there, for looking round
  s.box('formwork', '#59686b', 80, 80.3, -52, -44.4, 0, high, 'xXzZ').box('formwork', '#59686b', 84, 95, -46.6, -46.3, 0, high, 'xXzZ').box('formwork', '#59686b', 98.6, 98.9, -66, -54, 0, high, 'xXzZ').box('formwork', '#59686b', 80.4, 86, -70.6, -70.3, 0, high, 'xXzZ').box('formwork', '#59686b', 91, 97, -72.8, -72.5, 0, high, 'xXzZ')
  // Something that hung from the ceiling, with nearly all of its bones
  s.draw(kit => { const line: V[] = Array.from({ length: 11 }, (_, i): V => [84 + i * 1.1, 3.5 + Math.sin(i * 0.6) * 0.18, -43.6 + Math.cos(i * 0.5) * 0.5]); kit.cord('bone', line, 0.09, [0.62, 0.58, 0.48], 6); for (let i = 1; i < 9; i++) { if (i === 5) continue; const [x, y, z] = line[i], w = 0.75 - Math.abs(i - 3) * 0.09; for (const e of [-1, 1]) kit.cord('bone', [[x, y, z], [x + 0.05, y - w * 0.3, z + e * w * 0.7], [x + 0.12, y - w, z + e * w * 0.45]], 0.03, [0.58, 0.54, 0.45], 4) } kit.rod('bone', [0.05, 0.4, 1.3], [83.1, 3.45, -43.2], [0, 0, 1.45], 8, [0.6, 0.56, 0.47]); for (const i of [1, 5, 9]) kit.between('rust', line[i], [line[i][0], high, line[i][2]], 0.01, 4, undefined, WORN) })
  s.box('plank', '#85765c', 99.6, 100.2, -36.6, -33, 0, 1.02, 'xXzZ').box('wood', '#9b8462', 99.4, 100.4, -36.8, -32.8, 1.02, 1.08).put('mall', 'register', 99.9, 1.08, -34, 90).put('mall', 'shelf', 104.4, 0, -36, -90).put('mall', 'shelf', 104.4, 0, -34.6, -90).put('beach', 'shark', 104.3, 1.1, -35.9, 60).put('mall', 'rack', 103, 0, -32, 180).put('beach', 'shark', 101.8, 0, -36, 30, [0, Math.PI / 2])
  s.put('mall', 'mallBench', 89.4, 0, -49.2, 180).put('mall', 'mallBench', 83, 0, -73.6, 90).put('mall', 'bin', 81, 0, -51, 90).put('mall', 'wetfloor', 90, 0, -83.6, 60).put('mall', 'trashbag', 79, 0, -36, 20).put('mall', 'ladder', 97, 0, -44, 60).put('mall', 'chalkboard', 80, 0, -33.4, 200).put('silo', 'barrier', 95.4, 0, -66.6, 40).put('mall', 'cart', 103.4, 0, -91, 10).put('silo', 'drum', 75, 0, -93.8, 0).put('silo', 'drum', 75.8, 0, -94, 0)
  racking(s, 86, 95, -94.4, -93.2, [0.9, 1.8, 2.7], 3.2); for (let i = 0; i < 9; i++) s.put('beach', i % 2 ? 'crate' : 'basket', 86.6 + i * 0.95, 0.9 * (1 + i % 3), -93.8, r() * 360, undefined, 1.1)
  for (let i = 0; i < 60; i++) { const x = x0 + 1 + r() * 29, z = z0 + 1 + r() * 62, k = (['rubbleSmall', 'twig', 'can', 'weedSmall', 'rubbleSmall', 'ceilingTileBroken'] as const)[Math.floor(r() * 6)], turn = r() * 360, size = 0.5 + r() * 0.5; if (x > L.x0 && x < L.x1 && z > L.z0 && z < L.z1 || Math.hypot(x - t.x, z - t.z) < t.r + 0.4 || x < 77.8 || x > 102.6) continue; s.put('mall', k, x, 0, z, turn, undefined, size) }
  // Dim, and greenish: whatever was over the tanks, those that still come on
  for (const [x, z, power, flicker, warm] of [[83, -88.4, 4.4, 0, 0], [94, -87.6, 4, 0.5, 0], [89, -79.4, 4.6, 0, 0], [98.4, -78, 3.4, 0.7, 0], [t.x, t.z + 1, 7, 0, 0], [77.6, -64, 3.6, 0, 1], [77.6, -54.4, 3.4, 0.6, 1], [101.4, -68, 3.4, 0, 1], [100.6, -58, 3.4, 0, 1], [82, -39.6, 4.4, 0, 0], [92.6, -37.6, 4, 0, 0], [101.6, -34.4, 4.6, 0, 1], [89.4, -47.8, 3.6, 0, 1], [90, -92.4, 3.8, 0, 1], [76, -88, 3.6, 0.4, 1], [103.2, -86, 3.8, 0, 1], [76, -78, 4, 0, 1]] as const) s.lamp(x, high - 0.7, z, power, { flicker, colour: warm ? '#ffc48a' : '#b9d6cc', on: high })
  s.measure(x0, x1, z0, z1, 1.2, 5)
}
export function north(s: Place) { staff(s); stores(s); plant(s); palms(s); lockers(s); diving(s); sealife(s) }
