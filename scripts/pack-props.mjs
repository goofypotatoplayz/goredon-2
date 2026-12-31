/**
 * Packs the mall's and the beach shop's clutter: photo-scanned props from Poly Haven (polyhaven.com, all CC0), thinned out
 * for headsets and squeezed onto one picture each, plus the few things nobody has scanned: carts, shop dummies, vines, rubble.
 *   node scripts/pack-props.mjs <folder of Poly Haven glTFs> <node_modules with @gltf-transform, meshoptimizer and sharp> [mall|beach|silo|liner]
 * Writes public/models/{mall,beach,silo,liner}-props.glb, public/textures/btm/{mall,beach,silo,liner}-{colour,normal,rough}.webp and src/lib/propSizes.json.
 * Name one to leave the others as they are.
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
const [folder, modules, only] = process.argv.slice(2), need = createRequire(join(resolve(modules), 'x.js')), load = name => import(need.resolve(name))
const { NodeIO, Document } = await load('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions'), { meshopt } = await load('@gltf-transform/functions')
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer'), sharp = need('sharp')
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const PUBLIC = resolve('public'), T = resolve(folder, '../t')
let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = n => (random() - 0.5) * 2 * n

// ---- Vectors ------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }
const point = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], way = (m, [x, y, z]) => unit([m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z])
const turnX = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)], turnZ = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]], turnY = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)]

/** Loose corners in threes: p, n, u, and which picture each is painted with */
class Mesh {
  p = []; n = []; u = []; cell = []
  corner(p, n, u, cell) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.cell.push(cell) }
  tri(a, b, c, uv, cell, normals) { const n = unit(cross(sub(b, a), sub(c, a))); [a, b, c].forEach((q, i) => this.corner(q, normals?.[i] ?? n, uv[i], cell)); return this }
  quad(a, b, c, d, uv, cell, normals) { return this.tri(a, b, c, [uv[0], uv[1], uv[2]], cell, normals && [normals[0], normals[1], normals[2]]).tri(a, c, d, [uv[0], uv[2], uv[3]], cell, normals && [normals[0], normals[2], normals[3]]) }
  /** A box, with its picture at the same size on every side */
  box(size, at, cell, { turn = [0, 0, 0], scale = 1 } = {}) {
    const [w, h, d] = size.map(v => v / 2), off = [random() * 0.5, random() * 0.5], put = p => add(turnY(turnX(turnZ(p, turn[2]), turn[0]), turn[1]), at)
    for (const [axis, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const [a, b] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1], half = [w, h, d], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[axis] = s * half[axis]; q[a] = i * half[a]; q[b] = j * half[b]; return q })
      const uv = c.map(q => [off[0] + Math.min(0.5, (q[a] + half[a]) * scale), off[1] + Math.min(0.5, (q[b] + half[b]) * scale)]), flip = (axis === 2 ? 1 : -1) * s > 0
      const order = flip ? [0, 1, 2, 3] : [0, 3, 2, 1]; this.quad(...order.map(i => put(c[i])), order.map(i => uv[i]), cell)
    }
    return this
  }
  /** A rod through points */
  rod(points, r, cell, sides = 5, scale = 1) {
    const rings = points.map((p, i) => { const d = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])), a = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), rr = typeof r === 'function' ? r(i / (points.length - 1)) : r; return Array.from({ length: sides + 1 }, (_, k) => { const t = k / sides * Math.PI * 2, n = add(a.map(v => v * Math.cos(t)), b, Math.sin(t)); return { p: add(p, n, rr), n } }) })
    let along = random() * 0.4
    for (let i = 1; i < rings.length; i++) { const next = along + Math.min(0.4, Math.hypot(...sub(points[i], points[i - 1])) * scale); for (let k = 0; k < sides; k++) { const q = [rings[i - 1][k], rings[i][k], rings[i][k + 1], rings[i - 1][k + 1]], u0 = k / sides * 0.12, u1 = (k + 1) / sides * 0.12; this.quad(...q.map(c => c.p), [[u0, along], [u0, next], [u1, next], [u1, along]], cell, q.map(c => c.n)) } along = next > 0.9 ? 0.05 : next }
    return this
  }
  add(other, move = p => p, face = move) { const o = face([0, 0, 0]); for (let i = 0; i < other.p.length; i += 3) this.corner(move(other.p.slice(i, i + 3)), unit(sub(face(other.n.slice(i, i + 3)), o)), other.u.slice(i / 3 * 2, i / 3 * 2 + 2), other.cell[i / 3]); return this }
}

// ---- What is on each sheet -----------------------------------------------------------------------
/** `keep` picks parts of a scan by name, `tris` is how many triangles survive, `cell` is dots across on the sheet, `size` makes it bigger */
const S = (from, tris, cell = 256, more = {}) => ({ from, tris, cell, ...more })
const SHARED = { chair: S('plastic_monobloc_chair_01', 900), register: S('CashRegister_01', 2400, 512), crate: S('plastic_crate_02', 1500), boombox: S('boombox', 1200), can: S('can_rusted', 420) }
const MALL = {
  ...SHARED,
  tv: S('Television_01', 900), telly: S('television_02', 900), barber: S('BarberShopChair_01', 2400, 512), wetfloor: S('WetFloorSign_01', 228), trashbag: S('trashbag', 900), bin: S('metal_trash_can', 1500, 256, { keep: /rust/ }),
  carton: S('cardboard_box_01', 900), shelving: S('steel_frame_shelves_03', 1900), rack: S('worn_metal_rack', 1500), cubbies: S('wooden_display_shelves_01', 1500), shelf: S('Shelf_01', 182), payphone: S('korean_public_payphone_01', 3000, 512),
  planter: S('planter_box_01', 1300), trough: S('planter_box_02', 1300), succulent: S('potted_plant_04', 2600), fern: S('fern_02', 2400, 512, { keep: /_b$/, leaf: 1 }), fernSmall: S('fern_02', 900, 512, { keep: /_d$/, leaf: 1, size: 1.3 }),
  shrub: S('shrub_03', 1500, 512, { keep: /_a$/, leaf: 1, size: 2.6 }), shrubSmall: S('shrub_03', 1200, 512, { keep: /_c$/, leaf: 1, size: 2.3 }), nettle: S('nettle_plant', 2000, 512, { keep: /tall_a/, leaf: 1, size: 3.6 }), nettleSmall: S('nettle_plant', 1500, 512, { keep: /medium_a/, leaf: 1, size: 3.4 }),
  weed: S('weed_plant_02', 1300, 512, { keep: /_a_LOD0/, leaf: 1, size: 2.2 }), weedSmall: S('weed_plant_02', 900, 512, { keep: /_c_LOD0/, leaf: 1, size: 2.2 }), branch: S('dry_branches_medium_01', 700, 256, { keep: /_a$/ }), twig: S('dry_branches_medium_01', 420, 256, { keep: /_c$/ }),
  camera: S('security_camera_01', 1100), sofa: S('sofa_02', 1500, 256), armchair: S('ArmChair_01', 1700), extinguisher: S('korean_fire_extinguisher_01', 1300), shutter: S('rollershutter_door', 552, 512, { keep: /door$/ }), shutterTagged: S('rollershutter_door', 552, 512, { keep: /graffiti/ }),
  tubelight: S('mounted_fluorescent_lights', 700, 256, { keep: /_a$/ }), wheelchair: S('wheelchair_01', 5200, 512), handtruck: S('hand_truck', 1700), stool: S('metal_stool_01', 1300), rat: S('street_rat', 1600, 256, { size: 1.7 }), suitcase: S('vintage_suitcase', 1500, 256, { keep: /_01_/ }),
  chalkboard: S('standing_chalkboard_01', 900), ladder: S('wooden_ladder', 1500), fusebox: S('power_box_01', 1300), cagelight: S('caged_hanging_light', 2800), table: S('round_wooden_table_01', 1500), books: S('book_encyclopedia_set_01', 2200, 256, { keep: /book(0[1-9]|1[0-2])$/ }),
  duct: S('modular_airduct_rectangular_01', 900, 256, { keep: /tripple/ }), ductBend: S('modular_airduct_rectangular_01', 900, 256, { keep: /corner_01/ }), duck: S('rubber_duck_toy', 700), lounger: S('mid_century_lounge_chair', 1900), camcorder: S('vintage_video_camera', 900), cement: S('cement_bag', 420), chest: S('wooden_crate_02', 1300), bench: S('painted_wooden_bench', 630),
}
const BEACH = {
  ...SHARED,
  aroid: S('potted_plant_02', 6500, 512, { leaf: 1, size: 1.25 }), palm: S('pachira_aquatica_01', 9000, 512, { keep: /_(bark|leaves)_d$/, leaf: 1, size: 1.15 }), calathea: S('calathea_orbifolia_01', 4200, 512, { keep: /_a$/, leaf: 1, size: 1.3 }), anthurium: S('anthurium_botany_01', 5000, 512, { keep: /_a$/, leaf: 1 }),
  barstool: S('bar_chair_round_01', 1800), stool: S('wooden_stool_01', 1500), ukulele: S('Ukulele_01', 1900), fan: S('ceiling_fan', 2400, 256, { keep: /fan$/ }), fanBlades: S('ceiling_fan', 1500, 256, { keep: /blades/ }), lifebuoy: S('lifebuoy', 2200), jacket: S('life_jacket', 2200), hat: S('fishermans_hat', 1400), shell: S('lambis_shell', 1500, 256, { size: 1.8 }),
  basket: S('wicker_basket_01', 2600), shark: S('bronze_shark_statue', 1900), pillowA: S('throw_pillows_01', 900, 256, { keep: /02$/ }), pillowB: S('throw_pillows_01', 900, 256, { keep: /01$/ }), bananas: S('bananas', 1700, 256, { keep: /bunch/ }), bowl: S('wooden_bowl_01', 1200), pendant: S('hanging_industrial_lamp', 1800), lantern: S('wooden_lantern_01', 1900), footstool: S('folding_wooden_stool', 1400), suitcase: S('vintage_suitcase', 1500, 256, { keep: /_01_/ }), cooler: S('wooden_crate_02', 1300), bench: S('painted_wooden_bench', 630), planter: S('planter_box_01', 1300),
}
/** Down in the missile silo: whatever the Air Force signed for and never came back to collect */
const SILO = {
  desk: S('metal_office_desk', 1700, 512), radio: S('vintage_radio_transceiver', 3000, 512, { keep: /transceiver(_dial|_speaker)?$/ }), mic: S('vintage_radio_transceiver', 900, 512, { keep: /microphone$/ }), scope: S('vintage_spacecraft_instrument', 1900, 512),
  milcrate: S('old_military_crate', 1900, 512, { keep: /_a$/ }), footlocker: S('wooden_military_crate', 1700), gasmask: S('old_gas_mask', 1500), jerrycan: S('metal_jerrycan_green', 1200), drumRed: S('Barrel_01', 800), drum: S('barrel_03', 800), bed: S('old_bed_frame', 3600),
  storagecart: S('industrial_storage_cart', 1600), compressor: S('old_military_compressor', 3400, 512), cabinet: S('utility_box_01', 1300, 512), cabinetWide: S('utility_box_02', 1600, 512),
  pipeA: S('modular_industrial_pipes_01', 600, 512, { keep: /pipe01$/ }), pipeB: S('modular_industrial_pipes_01', 900, 512, { keep: /pipe05$/ }), pipeC: S('modular_industrial_pipes_01', 1000, 512, { keep: /pipe07$/ }), pipeValve: S('modular_industrial_pipes_01', 1900, 512, { keep: /pipe08$/ }),
  ductRound: S('modular_airduct_circular_01', 500, 256, { keep: /circular_triple$/ }), ductFan: S('modular_airduct_circular_01', 1400, 256, { keep: /circular_fan$/ }), toolbox: S('metal_toolbox', 1100), ammo: S('ammo_box', 800), chair: S('SchoolChair_01', 1000), phone: S('vintage_telephone_wall_clock', 2000), alarm: S('fire_alarm', 500), toolcart: S('tool_cart', 1600),
  barrier: S('concrete_road_barrier', 420), boots: S('rubber_boots', 1500, 256, { keep: /dirt/ }), drill: S('old_drill_press', 2400), wallLamp: S('industrial_wall_lamp', 1300), vice: S('bench_vice_01', 1100), clipboard: S('clipboard', 420), binder: S('binder_notebook', 420, 256, { keep: /closed$/ }), can: S('can_rusted', 420), carton: S('cardboard_box_01', 700),
  bin: S('metal_trash_can', 1300, 256, { keep: /rust/ }), shelving: S('steel_frame_shelves_03', 1900), rack: S('worn_metal_rack', 1500), fusebox: S('power_box_01', 1100), extinguisher: S('korean_fire_extinguisher_01', 1200), telly: S('television_02', 900), trashbag: S('trashbag', 800), stool: S('metal_stool_01', 1100), winch: S('overhead_crane', 3200, 512, { keep: /winch$/ }), searchlight: S('portable_searchlight', 1000), cement: S('cement_bag', 420), handtruck: S('hand_truck', 1500),
}
/** On the liner: first class, a hundred years under a tarpaulin of salt. `soil` is how badly the water got at it. */
const L = (from, tris, cell = 256, more = {}) => S(from, tris, cell, { soil: 0.75, ...more })
const LINER = {
  bed: L('GothicBed_01', 3400, 512), wardrobe: L('GothicCabinet_01', 2600, 512), commode: L('GothicCommode_01', 1300), nightstand: L('ClassicNightstand_01', 900), sideboard: L('vintage_cabinet_01', 3000, 512), console: L('ClassicConsole_01', 1700), throne: L('WoodenChair_01', 2400), carver: L('gallinera_chair', 1500), armchair: L('ArmChair_01', 1700, 256, { soil: 1 }), settee: L('Sofa_01', 1700, 256, { soil: 1 }), chesterfield: L('sofa_02', 1500), davenport: L('sofa_03', 2200), footstool: L('Ottoman_01', 900),
  roundTable: L('round_wooden_table_01', 1400), smallTable: L('round_wooden_table_02', 1000), longTable: L('WoodenTable_01', 700, 256, { size: 1.35 }), lowTable: L('gothic_coffee_table', 1900), stand: L('WoodenTable_02', 700, 128),
  chandelier: L('Chandelier_03', 5200, 512, { size: 2.3 }), chandelierShaded: L('Chandelier_01', 4200, 256, { size: 1.5, soil: 1 }), hallLamp: L('lantern_chandelier_01', 1900, 256, { size: 0.8 }), candelabra: L('brass_candleholders', 2200, 256, { keep: /_01$/ }), candelabraLow: L('brass_candleholders', 1300, 256, { keep: /_02$/ }), goblet: L('brass_goblets', 420, 128, { keep: /_01$/ }), pot: L('brass_pot_01', 600, 128), vase: L('antique_ceramic_vase_01', 700, 128), vaseBrass: L('brass_vase_01', 800, 128), whale: L('bronze_whale_statue', 1700), horse: L('horse_statue_01', 1200, 128, { size: 1.6 }), bust: L('marble_bust_01', 1700), lion: L('lion_head', 1500),
  landscape: L('fancy_picture_frame_01', 400, 512, { size: 2.1, soil: 1 }), townscape: L('fancy_picture_frame_02', 2200, 512, { size: 1.5, soil: 1 }), oval: L('hanging_picture_frame_03', 1100, 128, { size: 1.4 }), mirror: L('ornate_mirror_01', 1300, 256, { size: 1.9 }), mantelClock: L('mantel_clock_01', 1100, 128), tallClock: L('vintage_grandfather_clock_01', 1800, 256), books: L('book_encyclopedia_set_01', 1500, 128, { keep: /book(0[1-9]|1[0-2])$/ }), teaset: L('tea_set_01', 2600), bottles: L('wine_bottles_01', 1300, 128), bottle: L('wine_bottles_01', 420, 128, { keep: /bordeaux$/ }), compass: L('seadogs_compass', 900, 128), oilLamp: L('vintage_oil_lamp', 1300, 128, { keep: /_lamp$|_glass$/ }), stormLamp: L('Lantern_01', 1700, 128),
  crate: L('wooden_crate_01', 1100), chest: L('wooden_crate_02', 1300), suitcase: L('vintage_suitcase', 1500, 256, { keep: /_01_/ }), suitcaseB: L('vintage_suitcase', 1300, 256, { keep: /_02_/ }), barrel: L('wooden_barrels_01', 1100, 256, { keep: /barrel01$/ }), staves: L('wooden_barrels_01', 900, 256, { keep: /piece0[1-4]$/ }), bucket: L('wooden_bucket_01', 900, 128), basket: L('wicker_basket_01', 1500, 128), lifebuoy: L('lifebuoy', 1500), jacket: L('life_jacket', 1500, 256, { soil: 1 }), telephone: L('vintage_telephone_wall_clock', 1700, 128),
  spade: L('rusted_spade_01', 600, 128), wrench: L('pipe_wrench', 600, 128), ashcan: L('metal_trash_can', 1200, 128, { keep: /rust/ }), barrow: L('hand_truck', 1400, 128), switchbox: L('utility_box_01', 1000), bulkhead: L('industrial_caged_sconce', 1500, 256, { keep: /sconce_b$/ }), pipeS: L('modular_industrial_pipes_01', 900, 512, { keep: /pipe05$/ }), pipeT: L('modular_industrial_pipes_01', 1000, 512, { keep: /pipe07$/ }), pipeValve: L('modular_industrial_pipes_01', 1700, 512, { keep: /pipe08$/ }),
}

// ---- Scans ----------------------------------------------------------------------------------------
async function scan(name, { from, keep, tris, cell, leaf, soil, size = 1 }, cells) {
  const doc = await io.read(join(folder, from, `${from}.gltf`)), whole = new Mesh(), parts = []
  for (const node of doc.getRoot().listScenes()[0].listChildren()) node.traverse(n => { if (n.getMesh() && (!keep || keep.test(n.getName()) || keep.test(node.getName()))) parts.push(n) })
  if (!parts.length) throw new Error(`nothing kept of ${from}`)
  for (const n of parts) for (const prim of n.getMesh().listPrimitives()) {
    const m = n.getWorldMatrix(), skin = prim.getMaterial(), key = `${from}/${skin.getBaseColorTexture()?.getURI() ?? skin.getName()}`
    if (!cells.has(key)) cells.set(key, { key, cell, skin, soil, alpha: leaf ? ['Alpha', 'leaves_alpha'].map(a => join(folder, from, `${a}.png`)).find(existsSync) : null, leafy: /leaves|leaf/.test(key) || !/pot|bark|dirt/.test(key) })
    const at = prim.getAttribute('POSITION'), no = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), index = prim.getIndices().getArray(), a = []
    for (let i = 0; i < index.length; i += 3) {
      const c = [0, 1, 2].map(k => index[i + k]), t = c.map(k => uv.getElement(k, [])), lift = [0, 1].map(k => Math.floor(Math.min(...t.map(q => q[k])) + 1e-4))
      c.forEach((k, j) => whole.corner(point(m, at.getElement(k, a)).map(v => v * size), way(m, no.getElement(k, a)), [Math.min(1, Math.max(0, t[j][0] - lift[0])), Math.min(1, Math.max(0, t[j][1] - lift[1]))], key))
    }
  }
  // Some of them sit metres from their own middle
  const low = [0, 1, 2].map(k => whole.p.reduce((m, v, i) => i % 3 === k ? Math.min(m, v) : m, Infinity)), high = [0, 1, 2].map(k => whole.p.reduce((m, v, i) => i % 3 === k ? Math.max(m, v) : m, -Infinity)), shift = [(low[0] + high[0]) / 2, high[1] < 0.03 ? high[1] : low[1], (low[2] + high[2]) / 2]
  whole.p = whole.p.map((v, i) => name === 'fanBlades' && i % 3 === 1 ? v : v - shift[i % 3])
  return thin(name, whole, tris, leaf)
}
/** Joins corners that are the same corner, then takes triangles away until there are few enough */
function thin(name, mesh, tris, leaf) {
  const seen = new Map(), P = [], N = [], U = [], C = [], index = []
  for (let i = 0; i < mesh.cell.length; i++) {
    const p = mesh.p.slice(i * 3, i * 3 + 3), n = mesh.n.slice(i * 3, i * 3 + 3), u = mesh.u.slice(i * 2, i * 2 + 2), k = [...p.map(v => v.toFixed(5)), ...n.map(v => v.toFixed(1)), ...u.map(v => v.toFixed(4)), mesh.cell[i]].join()
    if (!seen.has(k)) { seen.set(k, C.length); P.push(...p); N.push(...n); U.push(...u); C.push(mesh.cell[i]) }
    index.push(seen.get(k))
  }
  let kept = Uint32Array.from(index)
  if (kept.length / 3 > tris) {
    const attributes = new Float32Array(C.length * 5); for (let i = 0; i < C.length; i++) attributes.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5)
    const near = (goal, error, flags) => MeshoptSimplifier.simplifyWithAttributes(kept, Float32Array.from(P), 3, attributes, 5, [0.25, 0.25, 0.25, 1, 1], null, goal * 3, error, flags)[0]
    let out = near(tris, 0.05, leaf ? [] : ['Prune'])
    if (out.length / 3 > tris * 1.25) out = near(tris, 1, ['Prune', 'Permissive'])
    // Leaves are all loose edges, which it would sooner not touch. Then whole leaves go instead.
    if (out.length / 3 > tris * 1.5) out = MeshoptSimplifier.simplify(out, Float32Array.from(P), 3, tris * 3, 1, ['Prune'])[0]
    kept = out
  }
  const out = new Mesh(); for (const i of kept) out.corner(P.slice(i * 3, i * 3 + 3), N.slice(i * 3, i * 3 + 3), U.slice(i * 2, i * 2 + 2), C[i])
  console.log(name.padEnd(14), index.length / 3, '->', kept.length / 3)
  return out
}

// ---- Made here ------------------------------------------------------------------------------------
const PAPER = { rust: 'rusty_metal_04', rubble: 'concrete_debris', tile: 'ceiling_interior', wood: 'wood_table_worn', plank: 'weathered_brown_planks', bark: 'palm_bark', deck: 'wood_floor_deck', chrome: 'rusty_metal_02', denim: 'denim_fabric_03', wool: 'poly_wool_herringbone', floral: 'floral_jacquard', gingham: 'gingham_check', linen: 'rough_linen' }
/** A lump of something broken */
function lump(mesh, r, at, cell, flat = 0.7) {
  const n = 5, m = 7, ring = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m }, () => 0.62 + random() * 0.5)), p = (i, k) => { const a = i / n * Math.PI, b = (k % m) / m * Math.PI * 2, g = r * (i % n ? ring[i][k % m] : 0.75); return add(at, [Math.sin(a) * Math.cos(b) * g, Math.cos(a) * g * flat, Math.sin(a) * Math.sin(b) * g]) }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const c = [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)], uv = [[k / m, i / n], [(k + 1) / m, i / n], [(k + 1) / m, (i + 1) / n], [k / m, (i + 1) / n]].map(q => q.map(v => v * 0.8 + 0.1)); if (i) mesh.tri(c[0], c[1], c[2], [uv[0], uv[1], uv[2]], cell); if (i < n - 1) mesh.tri(c[0], c[2], c[3], [uv[0], uv[2], uv[3]], cell) }
}
function cart() {
  const m = new Mesh(), W = 'rust', back = -0.4, front = 0.42, B = (t, s, y) => { const z = back + (front - back) * t, wide = 0.27 - t * 0.05, low = 0.52 + t * 0.06, high = 0.98 - t * 0.06; return [s * wide * (0.86 + 0.14 * y), low + (high - low) * y, z + (y - 0.5) * 0.05] }
  for (let i = 0; i <= 13; i++) { const t = i / 13; m.rod([B(t, -1, 1), B(t, -1, 0), B(t, 1, 0), B(t, 1, 1)], 0.0032, W, 3) }
  for (let j = 0; j <= 5; j++) m.rod([B(0, -1, j / 5), B(1, -1, j / 5), B(1, 1, j / 5), B(0, 1, j / 5)], j % 5 ? 0.0032 : 0.007, W, j % 5 ? 3 : 5)
  for (let k = 1; k < 9; k++) { const s = k / 9 * 2 - 1; m.rod([B(0, s, 0), B(1, s, 0), B(1, s, 1)], 0.003, W, 3); m.rod([B(0, s, 0), [s * 0.27, 0.92, back + 0.13]], 0.003, W, 3) }
  for (const s of [-1, 1]) {
    m.rod([[s * 0.27, 1.02, back - 0.12], [s * 0.265, 0.95, back - 0.02], [s * 0.25, 0.5, back + 0.05], [s * 0.24, 0.2, back + 0.02], [s * 0.2, 0.17, front + 0.02]], 0.0125, W, 6); m.rod([B(1, s, 0), [s * 0.2, 0.17, front - 0.02]], 0.01, W, 5)
    for (const z of [back + 0.04, front]) { m.rod([[s * 0.225, 0.17, z], [s * 0.225, 0.075, z + 0.02]], 0.012, W, 5); m.rod([[s * 0.21, 0.055, z + 0.03], [s * 0.24, 0.055, z + 0.03]], 0.055, 'dark', 10) }
  }
  m.rod([[-0.28, 1.02, back - 0.12], [0.28, 1.02, back - 0.12]], 0.017, 'red', 8)
  for (const z of [0.05, 0.25]) m.rod([[-0.22, 0.17, z - 0.1], [0.22, 0.17, z - 0.1]], 0.007, W, 4)
  return m
}
function ceilingTile(broken) {
  const m = new Mesh(), n = 7, edge = Array.from({ length: n + 1 }, (_, i) => broken ? 0.3 - Math.abs(Math.sin(i * 2.3)) * 0.22 - i * 0.02 : 0.3), top = (x, z, y) => [x, y + Math.sin(x * 5 + z * 3) * 0.006, z]
  for (let i = 0; i < n; i++) { const x0 = -0.3 + i * 0.6 / n, x1 = x0 + 0.6 / n, uv = (x, z) => [x + 0.5, z + 0.5]; for (const [y, up] of [[0.018, 1], [0, 0]]) { const c = [[x0, -0.3], [x0, edge[i]], [x1, edge[i + 1]], [x1, -0.3]], o = up ? c : [...c].reverse(); m.quad(...o.map(([x, z]) => top(x, z, y)), o.map(([x, z]) => uv(x, z)), 'tile') } const e = [[x0, edge[i]], [x1, edge[i + 1]]]; m.quad(top(...e[0], 0), top(...e[1], 0), top(...e[1], 0.018), top(...e[0], 0.018), [[0, 0], [0.1, 0], [0.1, 0.02], [0, 0.02]], 'tile') }
  if (broken) m.rod([[-0.35, 0.03, -0.32], [0.1, 0.05, -0.3], [0.5, 0.16, -0.1]], 0.008, 'chrome', 4)
  return m
}
/** Pothos, which will outlive all of us. A stem with leaves off either side of it. */
function leafQuad(m, at, along, up, long, cell, which) {
  const [u0, v0, u1, v1] = [[0.02, 0.005, 0.44, 0.625], [0.425, 0.015, 0.715, 0.47], [0.705, 0.01, 0.985, 0.35], [0.095, 0.555, 0.38, 0.985]][which % 4], side = unit(cross(along, up)), w = long * (u1 - u0) / (v1 - v0) / 2, face = unit(cross(side, along)), tip = add(add(at, along, long), face, -long * 0.18), mid = add(at, along, long * 0.45), fold = face.map(v => v * long * 0.1)
  for (const s of [-1, 1]) { const a = at, b = add(add(at, side, s * w), fold), c = add(add(tip, side, s * w), fold), um = (u0 + u1) / 2, ue = s < 0 ? u0 : u1, n = unit(add(face, side, -s * 0.35)); const q = s > 0 ? [a, b, c, tip] : [a, tip, c, b], uv = s > 0 ? [[um, v1], [ue, v1], [ue, v0], [um, v0]] : [[um, v1], [um, v0], [ue, v0], [ue, v1]]; m.quad(...q, uv, cell, [n, n, n, n]) }
  void mid
}
function vine(path, leaves, big) {
  const m = new Mesh(); m.rod(path, 0.006, 'stem', 3)
  for (let i = 0; i < leaves; i++) { const t = (i + random() * 0.8) / leaves * (path.length - 1), k = Math.min(path.length - 2, Math.floor(t)), f = t - k, at = path[k].map((v, j) => v + (path[k + 1][j] - v) * f), a = random() * 7, out = unit([Math.cos(a), 0.15 + spread(0.4), Math.sin(a) * 0.8 + 0.5]), hang = unit([out[0] * 0.7, -0.75 + spread(0.35), out[2] * 0.7]), base = add(at, out, 0.03 + random() * 0.05); m.rod([at, base], 0.0025, 'stem', 3); leafQuad(m, base, hang, out, big * (0.6 + random() * 0.7), 'pothos', Math.floor(random() * 4)) }
  return m
}
const hanging = long => vine(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 1.1) * 0.05 * i / 4, -long * i / 8, Math.cos(i * 0.9) * 0.04]), Math.round(long * 15), 0.15)
function wallVine() { const m = new Mesh(); for (let s = 0; s < 7; s++) { let x = spread(0.3), y = 0; const path = [[x, 0, 0.02]], lean = (s - 3) * 0.13; for (let i = 0; i < 8; i++) { x += lean + spread(0.12); y += 0.2 + random() * 0.18; path.push([x, y, 0.02 + random() * 0.03]) } m.add(vine(path, 20, 0.13)) } return m }
function floorVine() { const m = new Mesh(); for (let s = 0; s < 6; s++) { const a = s / 6 * 6.28 + spread(0.4), path = Array.from({ length: 7 }, (_, i) => [Math.cos(a + Math.sin(i + s) * 0.3) * i * 0.2, 0.02 + (i % 2) * 0.02, Math.sin(a + Math.sin(i + s) * 0.3) * i * 0.2]), v = vine(path, 13, 0.14); m.add(v, p => [p[0], Math.max(0.01, p[1] * 0.45 + 0.05), p[2]], p => p) } return m }
function rubble(count, wide) { const m = new Mesh(); for (let i = 0; i < count; i++) { const d = random() ** 0.7 * wide, a = random() * 7, r = (0.05 + random() * 0.13) * (1.25 - d / wide * 0.6); lump(m, r, [Math.cos(a) * d, r * 0.4 + (1 - d / wide) * 0.1, Math.sin(a) * d], random() < 0.8 ? 'rubble' : 'tile', 0.55 + random() * 0.3) } for (let i = 0; i < count / 6; i++) { const a = random() * 7; m.rod([[Math.cos(a) * wide * 0.3, 0.05, Math.sin(a) * wide * 0.3], [Math.cos(a) * wide * 0.8, 0.12 + random() * 0.3, Math.sin(a) * wide * 0.8]], 0.007, 'rust', 4) } return m }
function cables(long) { const m = new Mesh(); for (let i = 0; i < 5; i++) { const l = long * (0.5 + random() * 0.5), x = spread(0.12), z = spread(0.12), sway = spread(0.25); m.rod(Array.from({ length: 7 }, (_, k) => [x + sway * (k / 6) ** 2, -l * k / 6, z + Math.sin(k * 1.3 + i) * 0.03]), 0.009 + random() * 0.008, i % 3 === 2 ? 'red' : 'dark', 5) } return m }
const CLOTHS = ['denim', 'wool', 'floral', 'gingham', 'linen']
/** Something on a hanger: two sheets of cloth, gathered at the neck and gone to waves at the hem */
function garment(m, x, y, long, wide, cell, lean) {
  const rows = 6, cols = 6, at = (i, j, s) => { const t = i / rows, k = j / cols * 2 - 1, w = wide * (0.22 + 0.78 * Math.min(1, t * 5)) * (1 + t * 0.12), fold = Math.sin(k * 7 + x * 40) * 0.028 * t; return [x + s * (0.018 + 0.03 * Math.sqrt(Math.max(0, 1 - k * k))) + fold + lean * t, y - Math.abs(k) * 0.06 * Math.min(1, t * 6) - t * long + Math.sin(k * 3 + x * 19) * 0.03 * t, k * w / 2] }
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], o = s > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1]; m.quad(...o.map(a => at(...c[a], s)), o.map(a => [c[a][1] / cols * 0.9 + 0.05, c[a][0] / rows * 0.9 + 0.05]), cell) }
  m.rod([[x, y + 0.13, 0], [x, y + 0.05, 0], [x, y - 0.01, wide * 0.4]], 0.003, 'chrome', 3)
}
function clothesRail(full) {
  const m = new Mesh(), y = 1.52
  for (const s of [-1, 1]) m.rod([[s * 0.72, 0.03, 0], [s * 0.72, y, 0]], 0.015, 'chrome', 6).rod([[s * 0.72, 0.03, -0.27], [s * 0.72, 0.03, 0.27]], 0.015, 'chrome', 6)
  m.rod([[-0.74, y, 0], [0.74, y, 0]], 0.014, 'chrome', 6)
  for (let x = -0.62; x < 0.64; x += full ? 0.1 + random() * 0.07 : 0.24 + random() * 0.3) garment(m, x, y - 0.13, 0.65 + random() * 0.4, 0.4 + random() * 0.1, CLOTHS[Math.floor(random() * 5)], spread(0.05))
  return m
}
/** Something that has been on the floor for years */
function heap(count) {
  const m = new Mesh()
  for (let g = 0; g < count; g++) { const n = 9, cx = spread(0.28), cz = spread(0.28), turn = random() * 7, cell = CLOTHS[(g * 2 + count) % 5], h = (i, j) => { const x = i / n * 2 - 1, z = j / n * 2 - 1, d = Math.hypot(x, z), q = turnY([x * 0.42 + Math.sin(z * 5 + g) * 0.05, 0, z * 0.34 + Math.sin(x * 4 + g * 2) * 0.05], turn); return [q[0] + cx, Math.max(0.004, (1 - d * 0.72) * (0.09 + 0.07 * Math.sin(x * 6 + g) * Math.cos(z * 7 + g * 3)) + g * 0.035 * Math.max(0, 1 - d * 0.8)), q[2] + cz] }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) m.quad(h(i, j), h(i, j + 1), h(i + 1, j + 1), h(i + 1, j), [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(q => q.map(v => v / n * 0.9 + 0.05)), cell) }
  return m
}
function mallBench() {
  const m = new Mesh()
  for (let i = 0; i < 5; i++) m.box([1.8, 0.035, 0.075], [0, 0.44 - (i === 4 ? 0.01 : 0), -0.2 + i * 0.1], 'deck', { scale: 0.5, turn: [spread(0.02), 0, spread(0.006)] })
  for (let i = 0; i < 3; i++) if (i !== 1) m.box([1.8, 0.075, 0.03], [0, 0.6 + i * 0.12, -0.29 - i * 0.03], 'deck', { scale: 0.5, turn: [0.2, 0, spread(0.01)] }); else m.box([1.1, 0.075, 0.03], [-0.35, 0.72, -0.32], 'deck', { scale: 0.5, turn: [0.2, 0, -0.012] })
  for (const x of [-0.72, 0.72]) { m.rod([[x, 0.02, 0.24], [x, 0.2, 0.17], [x, 0.41, 0.2], [x, 0.41, -0.22], [x, 0.2, -0.17], [x, 0.02, -0.26]], 0.022, 'rust', 6); m.rod([[x, 0.4, -0.2], [x, 0.65, -0.29], [x, 0.9, -0.37]], 0.018, 'rust', 6); m.rod([[x, 0.41, 0.2], [x, 0.63, 0.16], [x, 0.64, -0.27]], 0.015, 'rust', 6) }
  return m
}
/** Shop dummies, cut from the one that got away */
async function dummies(cells) {
  const doc = await io.read(join(PUBLIC, 'models/mannequin.glb')), prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], key = 'dummy', at = prim.getAttribute('POSITION'), no = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), index = prim.getIndices().getArray(), whole = new Mesh()
  cells.set(key, { key, cell: 512, skin: prim.getMaterial() })
  for (const i of index) whole.corner(at.getElement(i, []), no.getElement(i, []), uv.getElement(i, []), key)
  const cut = (inside, move = p => p) => { const m = new Mesh(); for (let i = 0; i < whole.cell.length; i += 3) { const c = [0, 1, 2].map(k => whole.p.slice((i + k) * 3, (i + k) * 3 + 3)), mid = [0, 1, 2].map(k => (c[0][k] + c[1][k] + c[2][k]) / 3); if (inside(mid)) c.forEach((p, k) => m.corner(move(p), unit(sub(move(add(p, whole.n.slice((i + k) * 3, (i + k) * 3 + 3), 0.01)), move(p))), whole.u.slice((i + k) * 2, (i + k) * 2 + 2), key)) } return m }
  const jag = (a, b) => Math.sin(a * 40) * 0.012 + Math.sin(b * 57 + a * 13) * 0.012, SH = [0.19, 1.45, 0], drop = p => { const f = Math.min(1, Math.max(0, (Math.abs(p[0]) - 0.13) / 0.1)), s = Math.sign(p[0]), q = turnZ(sub(p, [s * SH[0], SH[1], 0]), -s * f * 1.28); return add(q, [s * SH[0], SH[1], 0]) }
  const pole = m => m.rod([[0, 0.02, -0.02], [0, 0.98, -0.02]], 0.014, 'chrome', 7).rod([[0, 0, -0.02], [0, 0.022, -0.02]], 0.19, 'chrome', 18)
  const arm = p => p[0] > 0.23 + jag(p[1], p[2]), otherArm = p => p[0] < -0.23 - jag(p[1], p[2]), head = p => p[1] > 1.53 + jag(p[0], p[2]) && Math.abs(p[0]) < 0.2, legs = p => p[1] < 0.9 + jag(p[0], p[2]) && Math.abs(p[0]) < 0.5
  return {
    dummy: thin('dummy', cut(p => !arm(p), drop), 3000), dummyBust: pole(thin('dummyBust', cut(p => !arm(p) && !otherArm(p) && !head(p) && !legs(p)), 1500)), dummyHeadless: thin('dummyHeadless', cut(p => !head(p) && !otherArm(p), drop), 2600),
    dummyLegs: thin('dummyLegs', cut(legs), 1300), dummyArm: thin('dummyArm', cut(arm, p => sub(p, [0.5, 1.42, 0])), 700), dummyHead: thin('dummyHead', cut(head, p => sub(p, [0, 1.56, 0])), 700),
  }
}
function surfboard(cell) {
  const m = new Mesh(), n = 22, k = 8, L = 2.1, half = t => 0.27 * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 0.94) ** 2.6)) * (t < 0.5 ? 1 : 0.94), bend = t => (t - 0.45) ** 2 * 0.26, p = (i, j, s) => { const t = Math.min(0.997, i / n), h = half(t), x = (j / k * 2 - 1), th = 0.032 * Math.sqrt(Math.max(0, 1 - x ** 4)) * Math.min(1, h * 9); return [x * h, t * L, bend(t) * L * 0.5 + s * th] }
  for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const c = [p(i, j, s), p(i, j + 1, s), p(i + 1, j + 1, s), p(i + 1, j, s)], uv = c.map(q => [q[0] / 0.56 + 0.5, 1 - q[1] / L]), o = s > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1], nn = o.map(a => { const x = c[a][0] / Math.max(0.02, half(c[a][1] / L)); return unit([x ** 3 * 1.4, 0, s]) }); m.quad(...o.map(a => c[a]), o.map(a => uv[a]), cell, nn) }
  for (const x of [-0.09, 0, 0.09]) m.tri([x, 0.32, -0.02], [x, 0.17, -0.02], [x + 0.003, 0.14, -0.15], [[0.45, 0.8], [0.45, 0.9], [0.5, 0.9]], cell).tri([x, 0.17, -0.02], [x, 0.32, -0.02], [x + 0.003, 0.14, -0.15], [[0.45, 0.8], [0.45, 0.9], [0.5, 0.9]], cell)
  return m
}
/** A tiki post, cut with a chainsaw by somebody who had been told about faces */
function tiki() {
  const m = new Mesh(), rows = 88, cols = 56, tall = 1.75, bump = (x, r) => Math.exp(-((x / r) ** 4)), at = (i, j) => {
    const y = i / rows, a = j / cols * Math.PI * 2 - Math.PI, face = Math.max(0, Math.cos(a)), s = Math.abs(a), Y = y * tall
    let r = 0.2 + Math.sin(y * 3.1) * 0.02 + Math.cos(a * 9) * 0.004 + Math.sin(Y * 34 + a * 3) * 0.002
    if (Y > 1.42) r += 0.03 * (0.5 + 0.5 * Math.cos(a * 11)) + 0.02
    const brow = bump(Y - 1.31 - s * 0.1, 0.055) * bump(s, 1), eye = bump(Y - 1.17, 0.062) * bump(s - 0.42, 0.24), ball = bump(Y - 1.165, 0.036) * bump(s - 0.42, 0.13), nose = bump(Y - 1.07, 0.13) * bump(s, 0.13 + (1.2 - Y) * 0.6), mouth = bump(Y - 0.74, 0.12) * bump(s, 0.72), tooth = mouth * bump(((s * 6.2) % 1) - 0.5, 0.42) * (Math.abs(Y - 0.74) > 0.012 ? 1 : 0), chin = bump(Y - 0.5, 0.05) * bump(s, 0.7), belt = bump((Y % 0.16) - 0.08, 0.05) * (Y < 0.42 ? 1 : 0)
    r += face * (brow * 0.055 + nose * 0.075 + chin * 0.03 - eye * 0.055 + ball * 0.05 - mouth * 0.06 + tooth * 0.045) + belt * 0.022
    return [Math.sin(a) * r, Y, Math.cos(a) * r]
  }
  const P = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (_, j) => at(i, j))), N = (i, j) => { const w = (j + cols) % cols, a = P[Math.min(rows, i + 1)][w], b = P[Math.max(0, i - 1)][w], c = P[i][(w + 1) % cols], d = P[i][(w + cols - 1) % cols]; return unit(cross(sub(c, d), sub(a, b))) }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) m.quad(P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j], [[j / cols, 1 - i / rows], [(j + 1) / cols, 1 - i / rows], [(j + 1) / cols, 1 - (i + 1) / rows], [j / cols, 1 - (i + 1) / rows]].map(q => [q[0] * 0.9 + 0.05, q[1] * 0.9 + 0.05]), 'bark', [N(i, j), N(i, j + 1), N(i + 1, j + 1), N(i + 1, j)])
  for (let j = 0; j < cols; j++) m.tri([0, tall, 0], P[rows][j], P[rows][j + 1], [[0.5, 0.5], [0.4, 0.5], [0.4, 0.6]], 'bark')
  return m
}

// ---- What the Air Force had made for it -----------------------------------------------------------
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">${body}</svg>`, pick = list => list[Math.floor(random() * list.length)]
const LABELS = ['TGT SEL', 'GYRO', 'PROP PRESS', 'LOX VENT', 'SILO DOOR', 'ALT PWR', 'LCC AIR', 'KEY 1', 'KEY 2', 'BLAST DR', 'WARHD SAFE', 'FAULT', 'STANDBY', 'HYD', 'SUMP', 'COMM A', 'COMM B', 'REL HUM', 'OXID', 'FUEL', 'TEST', 'RESET']
const words = (x, y, size, text, fill = '#d9d4bc') => `<text x="${x}" y="${y}" font-family="Saira Condensed, Arial Narrow, sans-serif" font-weight="600" font-size="${size}" fill="${fill}" fill-opacity=".8" text-anchor="middle">${text}</text>`
/** A panel of dead lamps and labels, painted over a real sheet of old steel so the rust still comes through */
function panel(screen) {
  let out = '<rect width="512" height="512" fill="#39402f" fill-opacity=".42"/>'
  for (const [x, y] of [[14, 14], [498, 14], [14, 498], [498, 498], [256, 14], [256, 498]]) out += `<circle cx="${x}" cy="${y}" r="7" fill="#15150f"/><path d="M${x - 5} ${y - 2}l10 4" stroke="#8b8570" stroke-width="2"/>`
  if (screen) out += '<rect x="22" y="40" width="262" height="330" rx="26" fill="#17180f" fill-opacity=".85"/>'
  const from = screen ? 306 : 24, wide = screen ? 54 : 78
  for (let y = 40; y < 470; y += 72) for (let x = from; x < 480; x += wide) {
    const kind = random(), cx = x + wide / 2, cy = y + 24
    if (kind < 0.42) out += `<rect x="${cx - 17}" y="${cy - 13}" width="34" height="26" rx="3" fill="#12120d"/><rect x="${cx - 14}" y="${cy - 10}" width="28" height="20" rx="2" fill="${pick(['#4a1c14', '#5a4a18', '#2a3a22', '#55503e', '#3a3526'])}"/><rect x="${cx - 14}" y="${cy - 10}" width="28" height="6" fill="#fff" fill-opacity=".12"/>`
    else if (kind < 0.62) out += `<circle cx="${cx}" cy="${cy}" r="21" fill="#14140f"/><circle cx="${cx}" cy="${cy}" r="17" fill="#b9b08e"/><path d="M${cx} ${cy + 6}l${spread(13)} -17" stroke="#3a1510" stroke-width="2.4"/><path d="M${cx - 13} ${cy - 4}a14 14 0 0 1 26 0" fill="none" stroke="#2a261a" stroke-width="2" stroke-dasharray="2 3"/><circle cx="${cx + spread(9)}" cy="${cy + spread(9)}" r="8" fill="#5a4a2a" fill-opacity=".4"/>`
    else if (kind < 0.86) out += `<circle cx="${cx}" cy="${cy}" r="9" fill="#0d0d0a"/><circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#a8a088" stroke-opacity=".4" stroke-width="2"/>`
    else out += `<rect x="${cx - 15}" y="${cy - 10}" width="30" height="20" fill="#0c0c09"/><path d="M${cx - 8} ${cy}l4 5M${cx + 6} ${cy - 5}l-3 8" stroke="#7a4a2a" stroke-width="2"/>`
    out += words(cx, cy + 36, 11, pick(LABELS))
  }
  for (let i = 0; i < 26; i++) { const x = random() * 512, y = random() * 420; out += `<rect x="${x}" y="${y}" width="${1 + random() * 4}" height="${20 + random() * 90}" fill="${pick(['#3a1c0c', '#1a140c', '#5a3418'])}" fill-opacity="${0.12 + random() * 0.3}"/>` }
  if (screen) out += words(150, 400, 15, 'TRACK / STATUS')
  return svg(out)
}
/** A telephone exchange for missiles: rows of sockets, some with something still in them */
function patchbay() { let out = '<rect width="512" height="512" fill="#1c1d18" fill-opacity=".72"/>'; for (let y = 0; y < 13; y++) { out += `<rect x="18" y="${20 + y * 37}" width="476" height="9" fill="#b8ae8c" fill-opacity=".5"/>`; for (let x = 0; x < 20; x++) out += `<circle cx="${32 + x * 23.6}" cy="${42 + y * 37}" r="7" fill="#8a7a4a"/><circle cx="${32 + x * 23.6}" cy="${42 + y * 37}" r="4.6" fill="#070705"/>` } return svg(out) }
/** Glass nobody has wiped: what it last showed has burned into it, under the dust */
const crt = () => svg(`<defs><radialGradient id="g"><stop offset="0" stop-color="#2b302a"/><stop offset=".75" stop-color="#191d19"/><stop offset="1" stop-color="#0b0d0b"/></radialGradient></defs><rect width="512" height="512" fill="url(#g)"/><g fill="#5d6a58" fill-opacity=".22" font-family="VT323, monospace" font-size="31">${['LCC-07  STATUS', '--------------', 'MSL 1   NO GO', 'KEY A   .....', 'KEY B   TURNED', 'CREW    0/4', 'T+ 00:00:09'].map((t, i) => `<text x="62" y="${104 + i * 50}">${t}</text>`).join('')}</g><rect width="512" height="512" fill="#8d8670" fill-opacity=".17"/>${Array.from({ length: 170 }, () => `<ellipse cx="${random() * 512}" cy="${(1 - random() ** 1.8 * 0.95) * 512}" rx="${1 + random() * 11}" ry="${1 + random() * 5}" fill="#a89e82" fill-opacity="${0.05 + random() * 0.18}"/>`).join('')}<path d="M170 180q70 -50 150 -10t70 90" fill="none" stroke="#0e100e" stroke-width="42" stroke-opacity=".5" stroke-linecap="round"/><path d="M360 60l-44 88 30 60-66 70" fill="none" stroke="#b9b7a4" stroke-opacity=".42" stroke-width="2"/>`)
const front = (rows, number) => { let out = ''; for (let i = 0; i < rows; i++) { const y = 12 + i * 496 / rows, h = 496 / rows - 12; out += `<rect x="16" y="${y}" width="480" height="${h}" fill="none" stroke="#0c0d0a" stroke-width="7"/><path d="M22 ${y + 6}h468" stroke="#cfd0b4" stroke-opacity=".3" stroke-width="3"/><rect x="200" y="${y + h * 0.26}" width="112" height="${h * 0.24}" fill="#b9ad84" fill-opacity=".75" stroke="#15150f" stroke-width="4"/><path d="M208 ${y + h * 0.35}h${40 + random() * 50}M208 ${y + h * 0.43}h${30 + random() * 40}" stroke="#2a2618" stroke-width="3"/>` } return svg(out + words(420, 60, 40, number)) }
const door = number => { let out = '<rect x="22" y="14" width="468" height="484" fill="none" stroke="#0c0d0a" stroke-width="9"/>'; for (const y of [52, 72, 92, 112, 398, 418, 438]) out += `<rect x="120" y="${y}" width="272" height="9" rx="4" fill="#07080a"/><path d="M122 ${y + 11}h268" stroke="#cdd0b0" stroke-opacity=".25" stroke-width="2"/>`; out += words(256, 200, 74, number, '#e3dcc0'); for (let i = 0; i < 12; i++) out += `<rect x="${random() * 500}" y="${random() * 300}" width="${2 + random() * 5}" height="${40 + random() * 160}" fill="#4a200c" fill-opacity="${0.15 + random() * 0.3}"/>`; return svg(out) }
/** Cells that are a photograph of a real surface with something painted over the top of it */
const PAINTED = { army: ['rusty_metal_sheet', ''], panelA: ['rusty_metal_sheet', panel(true)], panelB: ['rusty_metal_sheet', panel(false)], patchbay: ['rusty_metal_05', patchbay()], filing: ['rusty_metal_sheet', front(4, 'F-7')], locker: ['rusty_metal_sheet', door('14')], lockerB: ['rusty_metal_sheet', door('09')], crt: ['cracked_concrete', crt()], vinyl: ['cracked_concrete', svg('<rect width="512" height="512" fill="#262820" fill-opacity=".86"/>')], paper: ['dirty_concrete', svg(`<rect width="512" height="512" fill="#cfc4a0" fill-opacity=".74"/>${Array.from({ length: 26 }, (_, i) => `<path d="M40 ${40 + i * 17}h${180 + random() * 240}" stroke="#2c281c" stroke-width="4" stroke-opacity=".6"/>`).join('')}<circle cx="350" cy="380" r="70" fill="none" stroke="#6b4a24" stroke-width="12" stroke-opacity=".4"/>`)] }
const FULL = [[0, 1], [1, 1], [1, 0], [0, 0]]
/** Steel folded into the outline of a desk: `side` is its outline from the side, back to front, and each edge can have a picture of its own */
function folded(m, wide, side, skins) {
  const w = wide / 2, n = side.length
  for (let i = 0; i < n; i++) { const [z0, y0] = side[i], [z1, y1] = side[(i + 1) % n], long = Math.hypot(z1 - z0, y1 - y0), skin = skins[i] ?? 'army'; m.quad([-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1], skins[i] ? FULL : [[0, Math.min(1, long)], [Math.min(1, wide), Math.min(1, long)], [Math.min(1, wide), 0], [0, 0]], skin) }
  const cz = side.reduce((a, p) => a + p[0], 0) / n, cy = side.reduce((a, p) => a + p[1], 0) / n
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = side[i], b = side[(i + 1) % n], q = [[s * w, cy, cz], [s * w, a[1], a[0]], [s * w, b[1], b[0]]], uv = q.map(p => [0.5 + p[2] * 0.5, 1 - p[1] * 0.5]); if (s > 0) m.tri(q[0], q[2], q[1], [uv[0], uv[2], uv[1]], 'army'); else m.tri(q[0], q[1], q[2], uv, 'army') }
}
/** The bulge of a picture tube, set into a face that leans */
function tube(m, cx, cy, cz, w, h, lean) {
  const n = 8, at = (i, j) => { const u = i / n * 2 - 1, v = j / n * 2 - 1, sx = u * Math.sqrt(1 - v * v * 0.1), sy = v * Math.sqrt(1 - u * u * 0.1); return add(turnX([sx * w / 2, sy * h / 2, 0.05 * (1 - u * u) * (1 - v * v) + 0.012], lean), [cx, cy, cz]) }, N = (i, j) => { const u = i / n * 2 - 1, v = j / n * 2 - 1; return unit(turnX([u * 0.35, v * 0.35, 1], lean)) }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; m.quad(...c.map(p => at(...p)), c.map(([a, b]) => [a / n, 1 - b / n]), 'crt', c.map(p => N(...p))) }
  for (const [a, b, c, d] of [[-w / 2 - 0.025, 0, 0.03, h + 0.08], [w / 2 + 0.025, 0, 0.03, h + 0.08], [0, -h / 2 - 0.025, w + 0.05, 0.03], [0, h / 2 + 0.025, w + 0.05, 0.03]]) m.box([c, d, 0.045], add(turnX([a, b, 0.02], lean), [cx, cy, cz]), 'dark', { turn: [lean, 0, 0] })
}
const SIDE_A = [[0.44, 0], [0.44, 0.7], [-0.04, 0.86], [-0.17, 1.42], [-0.44, 1.42], [-0.44, 0]]
function console_(kind) {
  const m = new Mesh(), lean = Math.atan2(-0.13, 0.56), slope = Math.atan2(0.16, 0.48)
  folded(m, 1.24, SIDE_A, { 1: 'panelB', 2: kind === 'B' ? 'patchbay' : 'panelA' })
  m.box([1.3, 0.05, 0.94], [0, 0.03, 0], 'dark').box([1.28, 0.03, 0.06], [0, 0.7, 0.45], 'chrome', { scale: 0.4 }).box([1.28, 0.035, 0.32], [0, 1.43, -0.3], 'army', { scale: 0.4 })
  for (let i = 0; i < 22; i++) { const x = spread(0.56), t = 0.12 + random() * 0.76, at = [x, 0.7 + 0.16 * t, 0.44 - 0.48 * t], up = turnX([0, 1, 0], slope); if (random() < 0.6) m.rod([at, add(at, unit(add(up, [0, 0, 1], spread(0.7))), 0.032)], 0.0048, 'chrome', 4); else m.rod([at, add(at, up, 0.022)], 0.017, 'dark', 8) }
  const face = (x, t) => [x, 0.86 + 0.56 * t, -0.04 - 0.13 * t], out = turnX([0, 0, 1], lean)
  if (kind === 'A') tube(m, -0.25, 1.155, -0.107, 0.47, 0.36, lean)
  else for (let i = 0; i < 9; i++) { const a = add(face(spread(0.54), 0.2 + random() * 0.7), out, 0.02), b = add(face(spread(0.54), 0.05 + random() * 0.6), out, 0.02), mid = [(a[0] + b[0]) / 2 + spread(0.1), Math.max(0.88, Math.min(a[1], b[1]) - 0.1 - random() * 0.24), Math.max(a[2], b[2]) + 0.09 + random() * 0.08]; m.rod([a, add(a, out, 0.05), mid, add(b, out, 0.05), b], 0.0075, i % 3 ? 'dark' : i % 2 ? 'red' : 'rust', 5) }
  if (kind === 'A') for (let i = 0; i < 7; i++) { const a = face(0.16 + random() * 0.4, 0.15 + random() * 0.7); m.rod([a, add(a, out, 0.026)], 0.019, 'dark', 9) }
  return m
}
/** As tall as somebody, two reels on the front of it, and less memory than a doorbell */
function computer() {
  const m = new Mesh(); m.box([0.74, 1.86, 0.62], [0, 0.95, 0], 'army', { scale: 0.5 }).box([0.78, 0.06, 0.66], [0, 0.03, 0], 'dark').quad([-0.33, 0.12, 0.314], [0.33, 0.12, 0.314], [0.33, 0.78, 0.314], [-0.33, 0.78, 0.314], FULL, 'panelB').quad([-0.33, 0.86, 0.314], [0.33, 0.86, 0.314], [0.33, 1.8, 0.314], [-0.33, 1.8, 0.314], [[0.05, 0.95], [0.6, 0.95], [0.6, 0.05], [0.05, 0.05]], 'vinyl')
  for (const [x, y, r] of [[-0.12, 1.55, 0.17], [0.13, 1.17, 0.17]]) { m.rod([[x, y, 0.315], [x, y, 0.335]], r, 'chrome', 20).rod([[x, y, 0.335], [x, y, 0.352]], r * 0.72, 'dark', 18).rod([[x, y, 0.35], [x, y, 0.375]], 0.035, 'chrome', 10); for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, b = (k + 1) / 20 * Math.PI * 2; m.tri([x, y, 0.353], [x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 0.353], [x + Math.cos(b) * r * 0.72, y + Math.sin(b) * r * 0.72, 0.353], [[0.5, 0.5], [0.5 + Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.4], [0.5 + Math.cos(b) * 0.4, 0.5 + Math.sin(b) * 0.4]], 'vinyl') } }
  m.rod([[0.0, 1.45, 0.33], [0.18, 1.38, 0.34], [0.26, 1.2, 0.33]], 0.004, 'dark', 3).rod([[0.29, 0.82, 0.33], [0.29, 0.95, 0.35], [0.29, 1.05, 0.33]], 0.012, 'chrome', 5)
  return m
}
function filingCabinet(open) {
  const m = new Mesh(), w = 0.47, h = 1.33, d = 0.64; m.box([w, h, d], [0, h / 2, 0], 'army', { scale: 0.5 }).quad([-w / 2, 0.01, d / 2 + 0.003], [w / 2, 0.01, d / 2 + 0.003], [w / 2, h, d / 2 + 0.003], [-w / 2, h, d / 2 + 0.003], FULL, 'filing')
  for (let i = 0; i < 4; i++) { const y = h - (i + 0.62) * h / 4 - 0.035, z = d / 2 + (open && i === 1 ? 0.42 : 0); m.rod([[-0.06, y, z], [-0.06, y, z + 0.03], [0.06, y, z + 0.03], [0.06, y, z]], 0.006, 'chrome', 5) }
  if (open) { const y = h * 0.625; for (const s of [-1, 1]) m.box([0.012, h / 4 - 0.07, 0.42], [s * (w / 2 - 0.03), y - 0.01, d / 2 + 0.21], 'army', { scale: 0.5 }); m.box([w - 0.05, 0.012, 0.42], [0, y - h / 8 + 0.03, d / 2 + 0.21], 'army', { scale: 0.5 }).box([w - 0.02, h / 4 - 0.03, 0.02], [0, y, d / 2 + 0.42], 'army', { scale: 0.5 }); for (let i = 0; i < 9; i++) m.box([w - 0.1, 0.2 + spread(0.02), 0.004], [spread(0.01), y - 0.01, d / 2 + 0.05 + i * 0.036], 'paper', { turn: [spread(0.16), 0, spread(0.03)] }) }
  return m
}
function locker(open, skin) {
  const m = new Mesh(), w = 0.42, h = 1.86, d = 0.48, t = 0.014
  if (!open) return m.box([w, h, d], [0, h / 2, 0], 'army', { scale: 0.5 }).quad([-w / 2, 0.02, d / 2 + 0.004], [w / 2, 0.02, d / 2 + 0.004], [w / 2, h, d / 2 + 0.004], [-w / 2, h, d / 2 + 0.004], FULL, skin).box([0.02, 0.12, 0.03], [w * 0.36, h * 0.5, d / 2 + 0.015], 'chrome')
  m.box([w, h, t], [0, h / 2, -d / 2], 'army', { scale: 0.5 }); for (const s of [-1, 1]) m.box([t, h, d], [s * w / 2, h / 2, 0], 'army', { scale: 0.5 }); for (const y of [0.02, h - 0.01, h - 0.34]) m.box([w, t, d], [0, y, 0], 'army', { scale: 0.5 })
  const turn = p => add(turnY(p, 1.9), [-w / 2, 0, d / 2]), c = [[0, 0.02, 0], [w, 0.02, 0], [w, h, 0], [0, h, 0]].map(turn); m.quad(...c, FULL, skin).quad(c[1], c[0], c[3], c[2], FULL, 'army'); m.rod([[-w / 2, h - 0.42, 0], [w / 2, h - 0.42, 0]], 0.009, 'chrome', 5)
  return m
}
/** Government issue, from before anybody had invented backs */
function swivel() {
  const m = new Mesh(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3, e = [Math.sin(a) * 0.29, 0.075, Math.cos(a) * 0.29]; m.rod([[0, 0.12, 0], e], 0.017, 'chrome', 5).rod([[e[0] - Math.cos(a) * 0.014, 0.03, e[2] + Math.sin(a) * 0.014], [e[0] + Math.cos(a) * 0.014, 0.03, e[2] - Math.sin(a) * 0.014]], 0.03, 'dark', 9) }
  m.rod([[0, 0.1, 0], [0, 0.42, 0]], 0.024, 'chrome', 8).box([0.24, 0.03, 0.24], [0, 0.42, 0], 'rust')
  const pad = (w, h, d, at, lean) => { const n = 6, p = (i, j, s) => { const u = i / n * 2 - 1, v = j / n * 2 - 1, r = Math.max(0, 1 - u ** 6) * Math.max(0, 1 - v ** 6); return add(turnX([u * w / 2 * (1 - 0.05 * v ** 4), s * h / 2 * (0.35 + 0.65 * r) - 0.012 * (1 - u * u) * (1 - v * v), v * d / 2 * (1 - 0.05 * u ** 4)], lean), at) }; for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], o = s > 0 ? c : [...c].reverse(); m.quad(...o.map(q => p(...q, s)), o.map(([a, b]) => [a / n, b / n]), 'vinyl') } for (let i = 0; i < n; i++) for (const e of [0, 1]) for (const swap of [0, 1]) { const g = (k, s) => swap ? p(k, e * n, s) : p(e * n, k, s), c = [g(i, -1), g(i + 1, -1), g(i + 1, 1), g(i, 1)], o = e ^ swap ? c : [...c].reverse(); m.quad(...(e ^ swap ? [c[0], c[3], c[2], c[1]] : c), [[i / n, 0], [i / n, 0.1], [(i + 1) / n, 0.1], [(i + 1) / n, 0]], 'vinyl'); void o } }
  pad(0.46, 0.085, 0.44, [0, 0.48, 0.01], 0); pad(0.42, 0.07, 0.3, [0, 0.82, -0.25], 1.42); m.rod([[0, 0.43, -0.1], [0, 0.45, -0.27], [0, 0.72, -0.29]], 0.014, 'chrome', 5)
  return m
}
function chain(links) { const m = new Mesh(), l = 0.105; for (let i = 0; i < links; i++) { const y = -i * l * 0.74, a = i % 2 ? 0 : Math.PI / 2, p = (u, v) => add(turnY([u, v, 0], a), [Math.sin(i * 0.3) * 0.006, y, 0]); m.rod([p(-0.022, -0.012), p(-0.024, -l + 0.014), p(0, -l), p(0.024, -l + 0.014), p(0.022, -0.012), p(0, 0), p(-0.022, -0.012)], 0.0085, 'rust', 4) } return m }
function papers() { const m = new Mesh(); for (let i = 0; i < 9; i++) { const a = random() * 7, d = random() * 0.62, x = Math.cos(a) * d, z = Math.sin(a) * d, t = random() * 7, curl = 0.012 + random() * 0.03, p = (u, v, y) => add(turnY([u, y, v], t), [x, 0.004 + i * 0.0012, z]); m.quad(p(-0.105, 0.148, 0), p(0, 0.148, 0.003), p(0, -0.148, 0.003), p(-0.105, -0.148, curl * 0.6), [[0, 1], [0.5, 1], [0.5, 0], [0, 0]], 'paper').quad(p(0, 0.148, 0.003), p(0.105, 0.148, curl), p(0.105, -0.148, 0), p(0, -0.148, 0.003), [[0.5, 1], [1, 1], [1, 0], [0.5, 0]], 'paper') } return m }

// ---- Off the liner --------------------------------------------------------------------------------
/** A turned dish: outline from the middle out */
function dish(m, at, outline, cell, tip = 0, sides = 14) { const p = (i, k) => add(turnX([Math.sin(k / sides * 6.2832) * outline[i][0], outline[i][1], Math.cos(k / sides * 6.2832) * outline[i][0]], tip), at), uv = (i, k) => [0.5 + 0.45 * Math.sin(k / sides * 6.2832) * i / outline.length, 0.5 + 0.45 * Math.cos(k / sides * 6.2832) * i / outline.length]; for (let i = 0; i < outline.length - 1; i++) for (let k = 0; k < sides; k++) { const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]; if (outline[i][0] < 1e-4) m.tri(...[q[0], q[1], q[2]].map(c => p(...c)), [q[0], q[1], q[2]].map(c => uv(...c)), cell); else m.quad(...q.map(c => p(...c)), q.map(c => uv(...c)), cell) } return m }
const PLATE = [[0, 0.006], [0.078, 0.007], [0.092, 0.013], [0.134, 0.019], [0.134, 0.015], [0.09, 0.004], [0, 0]]
function cutlery(m, x, z, turn, kind) { const at = p => add(turnY(p, turn), [x, 0, z]), y = 0.007; m.rod([[0, y, 0.1], [0, y, 0.02], [0, y + 0.004, -0.03]].map(at), t => 0.0062 - 0.003 * t, 'silver', 5); if (kind === 'knife') m.box([0.016, 0.0025, 0.11], at([0.002, y + 0.002, -0.08]), 'silver', { turn: [0, turn, 0] }); else if (kind === 'fork') { m.box([0.021, 0.003, 0.026], at([0, y + 0.003, -0.042]), 'silver', { turn: [0, turn, 0] }); for (const k of [-0.008, 0, 0.008]) m.rod([[k, y + 0.003, -0.052], [k, y + 0.008, -0.1]].map(at), 0.0017, 'silver', 4) } else dish(m, at([0, y, -0.062]), [[0, 0], [0.013, 0.002], [0.02, 0.007], [0.013, 0.0005], [0, -0.002]], 'silver', 0, 9) }
/** A place laid for somebody, and slid about a bit since */
function setting() { const m = new Mesh(); dish(m, [0, 0, 0], PLATE, 'china', 0, 18); dish(m, [0.012, 0.014, -0.006], PLATE.map(([r, y]) => [r * 0.78, y]), 'china', 0, 16); cutlery(m, -0.17, 0.01, 0.12, 'fork'); cutlery(m, -0.196, 0.0, -0.05, 'fork'); cutlery(m, 0.17, 0.0, -0.2, 'knife'); cutlery(m, 0.2, 0.02, 0.1, 'spoon'); return m }
function silverware() { const m = new Mesh(); for (let i = 0; i < 13; i++) { const a = random() * 7, d = random() * 0.6; cutlery(m, Math.cos(a) * d, Math.sin(a) * d, random() * 7, ['knife', 'fork', 'spoon'][i % 3]) } for (let i = 0; i < 2; i++) dish(m, [spread(0.4), 0.001, spread(0.4)], PLATE, 'china', 0, 12); dish(m, [0.2, 0.12, 0.1], PLATE, 'china', 1.2, 12); return m }
function ropeCoil() { const m = new Mesh(); for (const [r, y, n] of [[0.34, 0.03, 0], [0.28, 0.035, 1], [0.35, 0.09, 2], [0.29, 0.095, 0], [0.33, 0.15, 1], [0.22, 0.05, 2]]) m.rod(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 6.2832 + n; return [Math.sin(a) * r * (1 + Math.sin(a * 3 + n) * 0.03), y + Math.sin(a * 2 + n) * 0.01, Math.cos(a) * r] }), 0.029, 'hemp', 6); m.rod([[0.33, 0.17, 0], [0.45, 0.08, 0.2], [0.6, 0.03, 0.3], [0.9, 0.03, 0.22]], 0.029, 'hemp', 6); return m }
function coalHeap(count, wide) { const m = new Mesh(); for (let i = 0; i < count; i++) { const d = random() ** 0.75 * wide, a = random() * 7, r = (0.06 + random() * 0.12) * (1.3 - d / wide * 0.7); lump(m, r, [Math.cos(a) * d, r * 0.35 + (1 - d / wide) * wide * 0.36, Math.sin(a) * d], 'coal', 0.65 + random() * 0.3) } return m }
/** Little volcanoes. They have been at it a long time. */
function barnacles(count, wide) { const m = new Mesh(); for (let i = 0; i < count; i++) { const a = random() * 7, d = random() ** 0.6 * wide, r = (0.012 + random() * 0.02) * (1.2 - d / wide * 0.5), h = r * (0.8 + random() * 0.9), n = 7, c = [Math.cos(a) * d, 0, Math.sin(a) * d], lx = spread(0.35), lz = spread(0.35), ring = (k, s, y) => { const t = k / n * 6.2832, w = s * (k % 2 ? 0.86 : 1.08); return [c[0] + Math.cos(t) * r * w + lx * y, y, c[2] + Math.sin(t) * r * w + lz * y] }; for (let k = 0; k < n; k++) { m.quad(ring(k + 1, 1, 0), ring(k, 1, 0), ring(k, 0.5, h), ring(k + 1, 0.5, h), [[0.1, 0.9], [0.5, 0.9], [0.5, 0.1], [0.1, 0.1]].map(([u, v]) => [u + (i % 4) * 0.1, v]), 'shellrock'); m.tri(ring(k + 1, 0.5, h), ring(k, 0.5, h), [c[0] + lx * h, h * 0.4, c[2] + lz * h], [[0.2, 0.2], [0.6, 0.2], [0.4, 0.6]], k % 2 ? 'dark' : 'limpet') } } return m }

// ---- Sheets ---------------------------------------------------------------------------------------
const flat = (colour, rough, metal = 0) => ({ flat: colour, rough, metal })
const board = (base, bands, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="${base}"/>${bands}${extra}<rect x="250" y="0" width="12" height="512" fill="#6b4526"/><g fill="none" stroke="#ffffff" stroke-opacity=".25">${Array.from({ length: 60 }, () => `<path d="M${random() * 512} ${random() * 512}l${spread(24)} ${spread(60)}"/>`).join('')}</g><g fill="#7a5c34" fill-opacity=".35">${Array.from({ length: 34 }, () => `<ellipse cx="${random() * 512}" cy="${random() * 512}" rx="${2 + random() * 9}" ry="${2 + random() * 6}"/>`).join('')}</g></svg>`
const BOARDS = {
  boardA: board('#efe3c4', '<g transform="rotate(-24 256 300)"><rect x="-200" y="270" width="900" height="26" fill="#c8502c"/><rect x="-200" y="300" width="900" height="26" fill="#d98a35"/><rect x="-200" y="330" width="900" height="26" fill="#e0bb57"/></g>'),
  boardB: board('#5f9a98', '<rect width="512" height="96" fill="#efe3c4"/><rect y="104" width="512" height="10" fill="#efe3c4"/>', '<g fill="#efe3c4">' + [0, 72, 144, 216, 288].map(a => `<ellipse cx="256" cy="262" rx="26" ry="46" transform="rotate(${a} 256 300)"/>`).join('') + '</g><circle cx="256" cy="300" r="15" fill="#d98a35"/>'),
  boardC: board('#b8472f', '<rect x="60" width="60" height="512" fill="#efe3c4"/><rect x="392" width="60" height="512" fill="#efe3c4"/><rect x="132" width="10" height="512" fill="#efe3c4"/><rect x="370" width="10" height="512" fill="#efe3c4"/>'),
}
/** What standing in the sea does: brown tide lines and black mould under, a bloom of dried salt over. Different on every picture. */
const murk = (side, matrix, freq, n) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${n}"/><feColorMatrix type="matrix" values="${matrix}"/></filter><rect width="100%" height="100%" filter="url(#f)"/></svg>`)).png().toBuffer()
let stain = 1
const soiled = (side, k) => murk(side, `${1.5 * k} 0 0 0 ${1.06 - 0.92 * k}  ${1.9 * k} 0 0 0 ${1.0 - 1.16 * k}  ${2.1 * k} 0 0 0 ${0.94 - 1.32 * k}  0 0 0 0 1`, `${5 / side} ${8 / side}`, stain += 3)
const salted = (side, k) => murk(side, `0 0 0 0 0.62  0 0 0 0 0.63  0 0 0 0 0.59  0 ${2.1 * k} 0 0 ${-1.3 * k}`, 58 / side, stain += 3)
async function build(name, list, made, width, height) {
  const cells = new Map(), meshes = {}
  for (const [key, spec] of Object.entries(list)) meshes[key] = await scan(key, spec, cells)
  for (const [key, paper] of Object.entries(PAPER)) cells.set(key, { key, cell: 256, paper })
  cells.set('dark', { key: 'dark', cell: 64, ...flat('#1b1a18', 0.6) }); cells.set('red', { key: 'red', cell: 64, ...flat('#7d241c', 0.55) }); cells.set('stem', { key: 'stem', cell: 64, ...flat('#4b5a2c', 0.8) })
  Object.assign(meshes, await made(cells))
  const used = new Set(Object.values(meshes).flatMap(m => m.cell)), order = [...cells.values()].filter(c => used.has(c.key)).sort((a, b) => b.cell - a.cell)
  // Squares, biggest first, always fill rows without holes
  const free = []; for (let y = 0; y < height; y += 512) for (let x = 0; x < width; x += 512) free.push([x, y, 512])
  for (const c of order) {
    free.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]); let i = free.findIndex(f => f[2] >= c.cell); if (i < 0) throw new Error(`${name} is full at ${c.key}`)
    let [x, y, s] = free.splice(i, 1)[0]; while (s > c.cell) { s /= 2; free.push([x + s, y, s], [x, y + s, s], [x + s, y + s, s]) }
    c.x = x; c.y = y
  }
  console.log(name, 'sheet', order.length, 'pictures, room left', free.reduce((n, f) => n + f[2] ** 2, 0) / 512 ** 2)
  const layers = { colour: [], mask: [], normal: [], rough: [] }
  for (const c of order) {
    const pad = c.cell >= 256 ? 4 : 2, inner = c.cell - pad * 2, fit = image => sharp(image).resize(inner, inner, { fit: 'fill' }).removeAlpha().extend({ top: pad, bottom: pad, left: pad, right: pad, extendWith: 'copy' }), solid = colour => sharp({ create: { width: c.cell, height: c.cell, channels: 3, background: colour } })
    let colour, normal, rough
    if (c.flat) { colour = solid(c.flat); normal = solid({ r: 128, g: 128, b: 255 }); rough = solid({ r: 255, g: c.rough * 255, b: c.metal * 255 }) }
    else if (c.svg) { colour = fit(Buffer.from(c.svg)); normal = solid({ r: 128, g: 128, b: 255 }); rough = solid({ r: 255, g: 105, b: 0 }) }
    else if (c.over !== undefined) { [colour, normal, rough] = ['d', 'n', 'a'].map(k => fit(join(T, `${c.paper}_${k}.jpg`))); if (c.over) colour = sharp(await sharp(join(T, `${c.paper}_d.jpg`)).resize(c.cell, c.cell).composite([{ input: await sharp(Buffer.from(c.over)).resize(c.cell, c.cell).png().toBuffer() }]).png().toBuffer()); if (c.shine) rough = solid({ r: 255, g: c.shine, b: 0 }) }
    else if (c.paper) { [colour, normal, rough] = ['d', 'n', 'a'].map(k => fit(join(T, `${c.paper}_${k}.jpg`))) }
    else {
      const s = c.skin, tint = s.getBaseColorFactor(), image = t => t && Buffer.from(t.getImage())
      colour = s.getBaseColorTexture() ? fit(image(s.getBaseColorTexture())) : solid({ r: tint[0] * 255, g: tint[1] * 255, b: tint[2] * 255 })
      normal = s.getNormalTexture() ? fit(image(s.getNormalTexture())) : solid({ r: 128, g: 128, b: 255 })
      if (c.soil && s.getBaseColorTexture()) colour = sharp(await sharp(await colour.png().toBuffer()).modulate({ saturation: 1 - c.soil * 0.35, brightness: 1 - c.soil * 0.12 }).composite([{ input: await soiled(c.cell, c.soil), blend: 'multiply' }, { input: await salted(c.cell, c.soil), blend: 'over' }]).png().toBuffer())
      rough = s.getMetallicRoughnessTexture() ? fit(await sharp(image(s.getMetallicRoughnessTexture())).toColourspace('srgb').png().toBuffer()).linear([1, s.getRoughnessFactor(), s.getMetallicFactor()], [0, 0, 0]) : solid({ r: 255, g: s.getRoughnessFactor() * 255, b: s.getMetallicFactor() * 255 })
    }
    // Leaves are never quite nothing, or the encoder blacks out the colour underneath and they get a dark fringe
    if (c.alpha && c.leafy) layers.mask.push({ input: await sharp(c.alpha).resize(inner, inner, { fit: 'fill' }).toColourspace('b-w').extractChannel(0).extend({ top: pad, bottom: pad, left: pad, right: pad, extendWith: 'copy' }).linear(0.97, 6).png().toBuffer(), left: c.x, top: c.y })
    const place = { left: c.x, top: c.y }; layers.colour.push({ input: await colour.png().toBuffer(), ...place }); layers.normal.push({ input: await normal.png().toBuffer(), ...place }); layers.rough.push({ input: await rough.png().toBuffer(), ...place })
  }
  mkdirSync(join(PUBLIC, 'textures/btm'), { recursive: true })
  const blank = (channels, background) => sharp({ create: { width, height, channels, background } })
  const mask = await sharp(await blank(3, '#fff').composite(layers.mask).png().toBuffer()).extractChannel(0).raw().toBuffer(), paint = await blank(3, { r: 90, g: 84, b: 74 }).composite(layers.colour).removeAlpha().raw().toBuffer()
  await sharp(paint, { raw: { width, height, channels: 3 } }).joinChannel(mask, { raw: { width, height, channels: 1 } }).webp({ quality: 80, alphaQuality: 80, effort: 5 }).toFile(join(PUBLIC, `textures/btm/${name}-colour.webp`))
  for (const [k, q] of [['normal', 78], ['rough', 70]]) await sharp(await blank(3, k === 'normal' ? { r: 128, g: 128, b: 255 } : { r: 255, g: 200, b: 0 }).composite(layers[k]).png().toBuffer()).resize(width / 2, height / 2).webp({ quality: q, effort: 5 }).toFile(join(PUBLIC, `textures/btm/${name}-${k}.webp`))
  // ---- The shapes, one to each name
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(), sizes = {}
  let total = 0
  for (const [key, mesh] of Object.entries(meshes)) {
    const seen = new Map(), P = [], N = [], U = [], index = [], off = mesh.u.filter(v => v < -0.001 || v > 1.001).length
    if (off) console.log('off the sheet', key, off)
    mesh.u = mesh.u.map(v => Math.min(1, Math.max(0, v)))
    for (let i = 0; i < mesh.cell.length; i++) {
      const c = cells.get(mesh.cell[i]), pad = c.cell >= 256 ? 4 : 2, u = [(c.x + pad + mesh.u[i * 2] * (c.cell - pad * 2)) / width, (c.y + pad + mesh.u[i * 2 + 1] * (c.cell - pad * 2)) / height], p = mesh.p.slice(i * 3, i * 3 + 3), n = mesh.n.slice(i * 3, i * 3 + 3), k = [...p.map(v => v.toFixed(4)), ...n.map(v => v.toFixed(2)), ...u.map(v => v.toFixed(5))].join()
      if (!seen.has(k)) { seen.set(k, P.length / 3); P.push(...p); N.push(...n); U.push(...u) }
      index.push(seen.get(k))
    }
    const box = [0, 1, 2].map(k => { let a = Infinity, b = -Infinity; for (let i = k; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]) } return [a, b] })
    sizes[key] = [...box.map(b => +b[0].toFixed(3)), ...box.map(b => +b[1].toFixed(3))]; total += index.length / 3
    const put = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buffer)
    const prim = doc.createPrimitive().setIndices(put('SCALAR', P.length / 3 > 65535 ? Uint32Array.from(index) : Uint16Array.from(index))).setAttribute('POSITION', put('VEC3', Float32Array.from(P))).setAttribute('NORMAL', put('VEC3', Float32Array.from(N))).setAttribute('TEXCOORD_0', put('VEC2', Float32Array.from(U)))
    scene.addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(prim)))
  }
  void EXTMeshoptCompression
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeTexcoord: 14, quantizeNormal: 8 }))
  await io.write(join(PUBLIC, `models/${name}-props.glb`), doc)
  console.log(name, 'shapes', Object.keys(meshes).length, 'triangles', total)
  return sizes
}
const pothos = cells => cells.set('pothos', { key: 'pothos', cell: 512, leafy: true, alpha: join(folder, 'potted_plant_02/leaves_alpha.png'), skin: null, paperFrom: 'potted_plant_02' })
async function pothosSkin(cells) { const doc = await io.read(join(folder, 'potted_plant_02/potted_plant_02.gltf')); pothos(cells); cells.get('pothos').skin = doc.getRoot().listMaterials().find(m => /leaves/.test(m.getBaseColorTexture()?.getURI())) }
const SHEETS = {
  mall: () => build('mall', MALL, async cells => { await pothosSkin(cells); return { cart: cart(), mallBench: mallBench(), rail: clothesRail(true), railBare: clothesRail(false), heap: heap(4), heapSmall: heap(2), ...await dummies(cells), ceilingTile: ceilingTile(false), ceilingTileBroken: ceilingTile(true), rubbleBig: rubble(34, 0.95), rubbleSmall: rubble(14, 0.45), vineLong: hanging(3.4), vineShort: hanging(1.7), wallVine: wallVine(), floorVine: floorVine(), cables: cables(1.9) } }, 4096, 2048),
  beach: () => build('beach', BEACH, async cells => { await pothosSkin(cells); for (const [k, svg] of Object.entries(BOARDS)) cells.set(k, { key: k, cell: 512, svg }); return { boardA: surfboard('boardA'), boardB: surfboard('boardB'), boardC: surfboard('boardC'), tiki: tiki(), vineLong: hanging(1.9), vineShort: hanging(1) } }, 4096, 1536),
  silo: () => build('silo', SILO, async cells => {
    for (const [key, [paper, over]] of Object.entries(PAINTED)) cells.set(key, { key, cell: /^panel|patchbay|crt/.test(key) ? 512 : 256, paper, over, shine: key === 'crt' ? 74 : key === 'vinyl' ? 150 : 0 })
    return { consoleA: console_('A'), consoleB: console_('B'), computer: computer(), filing: filingCabinet(false), filingOpen: filingCabinet(true), locker: locker(false, 'locker'), lockerB: locker(false, 'lockerB'), lockerOpen: locker(true, 'locker'), swivel: swivel(), chain: chain(26), papers: papers(), cables: cables(1.9), cablesLong: cables(4.6), rubbleBig: rubble(34, 0.95), rubbleSmall: rubble(14, 0.45) }
  }, 4096, 2048),
  liner: () => build('liner', LINER, async cells => {
    for (const [key, paper] of Object.entries({ coal: 'dark_rock', shellrock: 'lichen_rock', hemp: 'hessian_230', silver: 'metal_plate_02' })) cells.set(key, { key, cell: 256, paper })
    cells.set('paper', { key: 'paper', cell: 256, paper: 'painted_plaster_wall', over: PAINTED.paper[1] }); cells.set('china', { key: 'china', cell: 64, ...flat('#a59f8c', 0.35) }); cells.set('limpet', { key: 'limpet', cell: 64, ...flat('#8d877a', 0.95) })
    return { setting: setting(), silverware: silverware(), ropeCoil: ropeCoil(), coalHeap: coalHeap(46, 1.25), coalSpill: coalHeap(16, 0.6), barnacles: barnacles(60, 0.34), barnaclesSmall: barnacles(24, 0.16), papers: papers() }
  }, 4096, 2048),
}
const sizes = JSON.parse(readFileSync(resolve('src/lib/propSizes.json'), 'utf8'))
for (const name of only ? [only] : Object.keys(SHEETS)) sizes[name] = await SHEETS[name]()
writeFileSync(resolve("src/lib/propSizes.json"), `{\n${Object.entries(sizes).map(([sheet, all]) => ` "${sheet}": {\n${Object.entries(all).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(",\n")}\n }`).join(",\n")}\n}\n`)
