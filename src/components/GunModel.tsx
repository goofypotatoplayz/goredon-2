import { BoxGeometry, CatmullRomCurve3, ExtrudeGeometry, Path, Shape, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit } from '@/lib/cargoKit'
import { GUNS, type GunItem } from '@/lib/guns'
import { either } from '@/lib/fleshTone'

/** Where bullets leave each gun, from the grip. Barrels point down -Z. */
export const MUZZLE: Record<GunItem, [number, number, number]> = { 'gun-carbine': [0, 0.05, -0.5], 'gun-shotgrip': [0, 0.058, -0.66], 'gun-rapid': [0, 0.045, -0.46], 'gun-scatter': [0, 0.056, -0.42], 'gun-bounce': [0, 0.05, -0.47], 'gun-frost': [0, 0.05, -0.5], 'gun-arc': [0, 0.05, -0.47], 'gun-thump': [0, 0.055, -0.5], 'gun-leech': [0, 0.05, -0.55] }

type Outline = readonly (readonly [z: number, y: number])[]
type Triple = [number, number, number]
const FLAT: Triple = [Math.PI / 2, 0, 0]
const trace = <T extends Path>(path: T, points: Outline) => { points.forEach(([z, y], i) => i ? path.lineTo(z, y) : path.moveTo(z, y)); path.closePath(); return path }

/** Collects one gun, sorted by what each part is made of: bare metal, matte furniture and lights */
class Gunsmith {
  readonly metal = new Kit()
  readonly matte = new Kit()
  readonly glow = new Kit()
  /** Every part goes in unindexed, so cut plates and turned tubes can share a mesh */
  private add(kit: Kit, geometry: BufferGeometry, colour: string, at: Triple = [0, 0, 0], turn?: Triple) { kit.shape(geometry.index ? geometry.toNonIndexed() : geometry, colour, at, turn); return this }
  /** A side view cut out of a plate, with its edges rounded off. `holes` go right through. */
  plate(kit: Kit, colour: string, width: number, outline: Outline, { edge = 0.004, x = 0, holes = [] }: { edge?: number; x?: number; holes?: Outline[] } = {}) {
    const shape = trace(new Shape(), outline)
    shape.holes.push(...holes.map(hole => trace(new Path(), hole)))
    const cut = new ExtrudeGeometry(shape, { depth: width - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 3, curveSegments: 8 })
    cut.translate(0, 0, -(width - edge * 2) / 2).rotateY(-Math.PI / 2)
    return this.add(kit, cut, colour, [x, 0, 0])
  }
  block(kit: Kit, colour: string, size: Triple, at: Triple, turn?: Triple, edge = 0.004) { return this.add(kit, new RoundedBoxGeometry(...size, 2, Math.min(edge, ...size.map(side => side * 0.45))), colour, at, turn) }
  /** Small enough that nobody will ever see its corners */
  chip(kit: Kit, colour: string, size: Triple, at: Triple, turn?: Triple) { return this.add(kit, new BoxGeometry(...size), colour, at, turn) }
  /** Along the barrel, or `turn`ed. Two radii make a taper. */
  tube(kit: Kit, colour: string, [front, back, length]: Triple, at: Triple, turn: Triple = FLAT, sides = 28) { kit.tube([back, front, length], colour, at, turn, sides); return this }
  ring(kit: Kit, colour: string, radius: number, thick: number, at: Triple, turn: Triple = [0, 0, 0]) { kit.ring(radius, thick, colour, at, turn); return this }
  /** A cable or a hose, through every point */
  hose(kit: Kit, colour: string, thick: number, points: readonly Triple[]) { return this.add(kit, new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), points.length * 6, thick, 10), colour) }
  /** Machined screw heads, on both sides */
  screws(colour: string, x: number, spots: Outline) { for (const [z, y] of spots) for (const side of [-1, 1]) this.metal.tube([0.0042, 0.0042, 0.002], colour, [side * x, y, z], [0, 0, Math.PI / 2], 12); return this }
  /** The slotted strip sights sit on */
  rail(colour: string, from: number, to: number, y: number) {
    this.block(this.metal, colour, [0.02, 0.006, from - to], [0, y, (from + to) / 2], undefined, 0.0015)
    for (let z = from - 0.006; z > to + 0.004; z -= 0.0115) this.chip(this.metal, colour, [0.021, 0.004, 0.006], [0, y + 0.0045, z])
    return this
  }
  trigger(colour: string) { return this.plate(this.metal, colour, 0.008, [[-0.03, 0.006], [-0.036, -0.012], [-0.046, -0.024], [-0.042, -0.027], [-0.03, -0.014], [-0.022, 0.006]], { edge: 0.0015 }).plate(this.metal, colour, 0.014, [[-0.012, 0.004], [-0.012, -0.03], [-0.022, -0.038], [-0.062, -0.038], [-0.076, -0.024], [-0.076, 0.004]], { edge: 0.002, holes: [[[-0.018, 0], [-0.018, -0.028], [-0.025, -0.033], [-0.059, -0.033], [-0.071, -0.021], [-0.071, 0]]] }) }
  build() { return { metal: this.metal.build(), matte: this.matte.build(), glow: this.glow.build() } }
}

/** Raked back, with a palm swell and a flared foot */
const GRIP: Outline = [[-0.014, 0.012], [0.03, 0.012], [0.036, -0.008], [0.032, -0.03], [0.05, -0.088], [0.052, -0.1], [0.014, -0.106], [0.006, -0.09], [-0.002, -0.05], [-0.012, -0.022]]

/** Dock carbine: slate and blue, built like a good power tool */
function carbine() {
  const g = new Gunsmith(), slate = '#5c6a75', steel = '#39424a', polymer = '#23282d', dark = '#0f1214'
  g.plate(g.matte, polymer, 0.032, GRIP, { edge: 0.007 }).trigger(steel)
  for (let i = 0; i < 5; i++) g.chip(g.matte, dark, [0.0335, 0.0022, 0.026], [0, -0.032 - i * 0.012, 0.0205 + i * 0.0036], [0.28, 0, 0])
  // Receiver: two halves with a hair of shadow between them
  g.plate(g.metal, slate, 0.046, [[0.075, 0.05], [0.075, 0.074], [0.062, 0.084], [-0.2, 0.084], [-0.212, 0.074], [-0.212, 0.05]], { edge: 0.005 })
    .plate(g.metal, slate, 0.044, [[0.075, 0.047], [0.075, 0.02], [0.056, 0.01], [-0.075, 0.01], [-0.082, -0.004], [-0.142, -0.004], [-0.15, 0.012], [-0.212, 0.018], [-0.212, 0.047]], { edge: 0.005 })
  g.plate(g.matte, dark, 0.0475, [[-0.05, 0.057], [-0.05, 0.073], [-0.104, 0.073], [-0.104, 0.057]], { edge: 0.001 }).block(g.metal, '#8c969d', [0.004, 0.011, 0.046], [0.0215, 0.065, -0.077], undefined, 0.001) // The bolt, through its window
  g.screws('#9aa4aa', 0.0225, [[0.055, 0.032], [-0.06, 0.028], [-0.19, 0.033]])
  g.block(g.metal, steel, [0.05, 0.008, 0.014], [0, 0.077, 0.052], undefined, 0.002) // Charging handle
  // Magazine, curving forward, with a window down its side
  g.plate(g.matte, polymer, 0.026, [[-0.086, 0.004], [-0.138, 0.004], [-0.146, -0.05], [-0.162, -0.105], [-0.112, -0.118], [-0.097, -0.062]], { edge: 0.004 })
  for (let i = 0; i < 4; i++) g.chip(g.matte, dark, [0.0268, 0.0025, 0.04], [0, -0.03 - i * 0.02, -0.116 - i * 0.0062], [-0.16 - i * 0.05, 0, 0])
  // Handguard with cut vents
  g.plate(g.matte, polymer, 0.042, [[-0.212, 0.076], [-0.39, 0.074], [-0.4, 0.066], [-0.4, 0.034], [-0.39, 0.024], [-0.212, 0.02]], { edge: 0.008, holes: [0, 1, 2, 3].map(i => [[-0.236 - i * 0.04, 0.054], [-0.262 - i * 0.04, 0.054], [-0.268 - i * 0.04, 0.042], [-0.242 - i * 0.04, 0.042]] as Outline) })
  g.tube(g.metal, dark, [0.013, 0.013, 0.17], [0, 0.049, -0.31]).tube(g.metal, steel, [0.0095, 0.0105, 0.1], [0, 0.05, -0.43])
    .tube(g.metal, steel, [0.0155, 0.0155, 0.05], [0, 0.05, -0.474]).tube(g.metal, dark, [0.0085, 0.0085, 0.0015], [0, 0.05, -0.4996]).ring(g.metal, slate, 0.0155, 0.0016, [0, 0.05, -0.452]).ring(g.metal, slate, 0.0155, 0.0016, [0, 0.05, -0.496])
  for (const z of [-0.466, -0.482]) g.chip(g.metal, dark, [0.0318, 0.009, 0.006], [0, 0.05, z])
  g.rail(steel, 0.06, -0.385, 0.087)
  // Stock: a tube with an open, padded frame
  g.tube(g.metal, steel, [0.012, 0.012, 0.09], [0, 0.056, 0.115])
    .plate(g.matte, polymer, 0.03, [[0.09, 0.074], [0.2, 0.076], [0.208, 0.066], [0.208, -0.034], [0.196, -0.04], [0.178, -0.026], [0.1, 0.034]], { edge: 0.006, holes: [[[0.128, 0.034], [0.186, 0.034], [0.186, -0.008]]] })
    .block(g.matte, dark, [0.032, 0.114, 0.013], [0, 0.018, 0.211], undefined, 0.005)
  // A boxy reflex sight, glass front and back
  g.block(g.metal, steel, [0.03, 0.01, 0.062], [0, 0.096, -0.05], undefined, 0.002).plate(g.matte, dark, 0.034, [[-0.024, 0.1], [-0.024, 0.13], [-0.03, 0.136], [-0.07, 0.136], [-0.08, 0.128], [-0.08, 0.1]], { edge: 0.004 })
    .tube(g.glow, '#37d7ff', [0.0095, 0.0095, 0.001], [0, 0.118, -0.0236]).tube(g.matte, '#07212a', [0.0085, 0.0085, 0.0014], [0, 0.118, -0.0234]).tube(g.glow, '#8cf0ff', [0.0016, 0.0016, 0.0018], [0, 0.118, -0.0232], FLAT, 12)
  for (const side of [-1, 1]) g.block(g.glow, '#37d7ff', [0.0012, 0.0045, 0.075], [side * 0.0232, 0.036, -0.13], undefined, 0.0005)
  return g.build()
}

/** Longbarrel: oiled walnut and brass, somebody's grandfather's, looked after ever since */
function longbarrel() {
  const g = new Gunsmith(), blued = '#3a444d', walnut = '#6a3f22', brass = '#b48a45', dark = '#121416'
  // One piece of wood from the shoulder to the grip
  g.plate(g.matte, walnut, 0.036, [[0.03, 0.062], [0.075, 0.052], [0.19, 0.052], [0.206, 0.044], [0.214, -0.048], [0.202, -0.054], [0.092, -0.016], [0.068, -0.024], [0.05, -0.086], [0.042, -0.094], [0.012, -0.092], [0.006, -0.08], [0.002, -0.02], [-0.01, 0.012], [-0.01, 0.062]], { edge: 0.011 })
    .block(g.matte, dark, [0.036, 0.108, 0.013], [0, -0.003, 0.217], undefined, 0.005).block(g.metal, brass, [0.037, 0.106, 0.004], [0, -0.002, 0.2085], undefined, 0.0015).trigger(brass)
  // Receiver, engraved with a line of brass
  g.plate(g.metal, blued, 0.044, [[0.03, 0.016], [0.03, 0.074], [0.02, 0.084], [-0.16, 0.084], [-0.172, 0.076], [-0.172, 0.014], [-0.16, 0.006], [0.018, 0.006]], { edge: 0.006 })
  for (const side of [-1, 1]) g.plate(g.metal, brass, 0.002, [[0.012, 0.022], [0.012, 0.026], [-0.15, 0.026], [-0.15, 0.022]], { x: side * 0.0222, edge: 0.0005 }).block(g.glow, '#ffb545', [0.0012, 0.004, 0.06], [side * 0.0222, 0.036, -0.12], undefined, 0.0005)
  g.plate(g.matte, dark, 0.0452, [[-0.03, 0.056], [-0.03, 0.074], [-0.1, 0.074], [-0.1, 0.056]], { edge: 0.001 }).tube(g.metal, '#a7b0b5', [0.0085, 0.0085, 0.066], [0.014, 0.065, -0.065]).screws(brass, 0.0215, [[0.014, 0.05], [-0.155, 0.05], [-0.09, 0.016]])
  // Bolt handle
  g.tube(g.metal, blued, [0.0042, 0.0042, 0.034], [0.034, 0.058, -0.008], [0, 0, -1.15]).tube(g.metal, blued, [0.0085, 0.0085, 0.012], [0.051, 0.0505, -0.008], [0, 0, -1.15])
  // Barrel over a magazine tube, held together with brass bands
  g.tube(g.metal, blued, [0.0125, 0.0165, 0.47], [0, 0.058, -0.4]).tube(g.metal, blued, [0.0105, 0.0105, 0.36], [0, 0.026, -0.34]).tube(g.metal, brass, [0.011, 0.0115, 0.012], [0, 0.026, -0.525])
    .tube(g.metal, blued, [0.018, 0.0165, 0.036], [0, 0.058, -0.64]).ring(g.metal, brass, 0.0172, 0.002, [0, 0.058, -0.622]).tube(g.metal, dark, [0.0105, 0.0105, 0.0015], [0, 0.058, -0.6585])
  g.plate(g.metal, brass, 0.012, [[-0.49, 0.012], [-0.49, 0.076], [-0.503, 0.076], [-0.503, 0.012]], { edge: 0.003 })
  g.plate(g.matte, walnut, 0.046, [[-0.2, 0.05], [-0.4, 0.048], [-0.412, 0.038], [-0.408, 0.014], [-0.39, 0.006], [-0.21, 0.004], [-0.2, 0.012]], { edge: 0.012 })
  for (let i = 0; i < 9; i++) g.chip(g.matte, '#4b2b16', [0.0466, 0.018, 0.0022], [0, 0.026, -0.24 - i * 0.0155])
  // Telescope on two rings
  g.tube(g.metal, dark, [0.0125, 0.0125, 0.15], [0, 0.114, -0.075]).tube(g.metal, dark, [0.0185, 0.0128, 0.03], [0, 0.114, -0.156]).tube(g.metal, dark, [0.0185, 0.0185, 0.03], [0, 0.114, -0.186]).tube(g.metal, dark, [0.0128, 0.0165, 0.036], [0, 0.114, 0.012])
    .tube(g.metal, blued, [0.007, 0.007, 0.012], [0, 0.129, -0.07], [0, 0, 0]).tube(g.metal, blued, [0.007, 0.007, 0.012], [0.0145, 0.114, -0.07], [0, 0, Math.PI / 2])
  for (const z of [-0.028, -0.115]) g.ring(g.metal, blued, 0.0138, 0.0028, [0, 0.114, z]).block(g.metal, blued, [0.014, 0.022, 0.012], [0, 0.092, z], undefined, 0.002)
  g.tube(g.glow, '#ffb545', [0.0125, 0.0125, 0.001], [0, 0.114, 0.0306]).tube(g.matte, '#2a1a06', [0.0112, 0.0112, 0.0014], [0, 0.114, 0.0308]).chip(g.glow, '#ffb545', [0.02, 0.0007, 0.0004], [0, 0.114, 0.0318]).chip(g.glow, '#ffb545', [0.0007, 0.02, 0.0004], [0, 0.114, 0.0318]).tube(g.matte, '#20303a', [0.0165, 0.0165, 0.001], [0, 0.114, -0.2012])
  return g.build()
}

/** Riveter: hull-yard red, six short barrels and a drum. It was never meant to be pointed at people. */
function riveter() {
  const g = new Gunsmith(), red = '#a5352b', steel = '#4a555e', dark = '#15181b', bright = '#8d99a1', polymer = '#24282b'
  g.plate(g.matte, polymer, 0.034, GRIP, { edge: 0.008 }).trigger(steel)
  // Shell: enamelled, with a darker spine
  g.plate(g.metal, red, 0.068, [[0.056, 0.03], [0.056, 0.072], [0.04, 0.09], [-0.15, 0.09], [-0.168, 0.078], [-0.168, 0.012], [-0.15, 0.002], [0.04, 0.002]], { edge: 0.012 })
    .plate(g.matte, polymer, 0.03, [[0.062, 0.05], [0.062, 0.088], [0.044, 0.1], [-0.12, 0.1], [-0.136, 0.09], [-0.136, 0.05]], { edge: 0.005 })
    .block(g.matte, dark, [0.05, 0.06, 0.012], [0, 0.045, 0.058], undefined, 0.005)
  for (const side of [-1, 1]) {
    // Louvres, a warning stripe and its lights
    for (let i = 0; i < 4; i++) g.block(g.matte, dark, [0.0016, 0.026, 0.0055], [side * 0.0338, 0.05, 0.026 - i * 0.012], [0.35, 0, 0], 0.0005)
    for (const [y, length] of [[0.062, 0.1], [0.05, 0.062]]) g.block(g.glow, '#ff5a36', [0.0014, 0.0042, length], [side * 0.0341, y, -0.03 - length / 2 - 0.01], undefined, 0.0005)
    g.block(g.metal, '#e0b13f', [0.0013, 0.006, 0.12], [side * 0.034, 0.026, -0.09], undefined, 0.0005)
  }
  g.screws(bright, 0.0335, [[0.034, 0.02], [-0.145, 0.02], [-0.145, 0.074]])
  // Rotor
  g.tube(g.metal, steel, [0.042, 0.046, 0.034], [0, 0.045, -0.185]).ring(g.metal, bright, 0.0425, 0.0025, [0, 0.045, -0.2]).tube(g.metal, dark, [0.011, 0.011, 0.25], [0, 0.045, -0.32])
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 0.0262, y = 0.045 + Math.sin(a) * 0.0262; g.tube(g.metal, bright, [0.0078, 0.0086, 0.262], [x, y, -0.329], FLAT, 16).tube(g.metal, dark, [0.0052, 0.0052, 0.0012], [x, y, -0.4604], FLAT, 12) }
  for (const z of [-0.29, -0.43]) g.tube(g.metal, steel, [0.0385, 0.0385, 0.016], [0, 0.045, z]).ring(g.metal, bright, 0.0385, 0.0014, [0, 0.045, z + 0.0085]).ring(g.metal, bright, 0.0385, 0.0014, [0, 0.045, z - 0.0085])
  // Drum
  g.tube(g.metal, steel, [0.054, 0.054, 0.05], [0, -0.052, -0.108], [0, 0, Math.PI / 2], 40).tube(g.matte, polymer, [0.046, 0.046, 0.056], [0, -0.052, -0.108], [0, 0, Math.PI / 2], 40)
  for (const side of [-1, 1]) {
    g.ring(g.metal, bright, 0.0505, 0.0022, [side * 0.0255, -0.052, -0.108], [0, Math.PI / 2, 0]).tube(g.metal, red, [0.014, 0.014, 0.004], [side * 0.0295, -0.052, -0.108], [0, 0, Math.PI / 2])
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.tube(g.metal, '#c39a4a', [0.0052, 0.0052, 0.002], [side * 0.0287, -0.052 + Math.sin(a) * 0.032, -0.108 + Math.cos(a) * 0.032], [0, 0, Math.PI / 2], 12) }
  }
  g.plate(g.metal, steel, 0.034, [[-0.076, 0.01], [-0.14, 0.01], [-0.146, -0.012], [-0.07, -0.012]], { edge: 0.003 })
  // Carry handle over the top
  g.plate(g.matte, polymer, 0.018, [[0.03, 0.094], [0.02, 0.13], [0.008, 0.138], [-0.1, 0.138], [-0.112, 0.13], [-0.124, 0.094]], { edge: 0.005, holes: [[[0.014, 0.1], [0.008, 0.122], [-0.1, 0.122], [-0.108, 0.1]]] }).chip(g.glow, '#ff5a36', [0.004, 0.004, 0.002], [0, 0.144, -0.1])
  return g.build()
}

/** Crowd pleaser: two barrels, no stock, and the rest of it held on with tape */
function crowdPleaser() {
  const g = new Gunsmith(), blued = '#434b52', worn = '#8b949a', walnut = '#74431f', dark = '#101214', tape = '#8b8676'
  g.plate(g.matte, walnut, 0.036, [[-0.03, 0.052], [0.02, 0.05], [0.05, 0.03], [0.086, -0.03], [0.108, -0.09], [0.098, -0.112], [0.066, -0.108], [0.044, -0.062], [0.014, -0.022], [-0.03, -0.004]], { edge: 0.012 }).trigger(worn)
  for (let i = 0; i < 5; i++) g.tube(g.matte, i % 2 ? tape : '#7a7567', [0.0245, 0.0245, 0.012], [0, -0.054 - i * 0.0105, 0.066 + i * 0.0066], [0.5, 0, 0], 18)
  // The break action, with its hammers back
  g.plate(g.metal, blued, 0.05, [[0.02, 0.028], [0.012, 0.074], [-0.012, 0.086], [-0.078, 0.086], [-0.086, 0.076], [-0.086, 0.016], [-0.07, 0.004], [0, 0.004]], { edge: 0.007 }).screws(worn, 0.0248, [[-0.066, 0.022], [-0.012, 0.03]])
  for (const side of [-1, 1]) {
    g.tube(g.metal, blued, [0.0185, 0.0205, 0.33], [side * 0.0198, 0.056, -0.25]).tube(g.metal, worn, [0.0192, 0.0192, 0.008], [side * 0.0198, 0.056, -0.412]).tube(g.matte, '#050505', [0.0152, 0.0152, 0.0016], [side * 0.0198, 0.056, -0.4166])
      .plate(g.metal, worn, 0.009, [[0.014, 0.07], [0.034, 0.1], [0.03, 0.112], [0.018, 0.108], [0.006, 0.088], [-0.004, 0.08]], { x: side * 0.015, edge: 0.002 })
      .plate(g.metal, worn, 0.0015, [[-0.02, 0.034], [-0.03, 0.06], [-0.06, 0.066], [-0.072, 0.044], [-0.05, 0.026]], { x: side * 0.0255, edge: 0.0005 })
  }
  g.block(g.metal, dark, [0.008, 0.008, 0.32], [0, 0.07, -0.25], undefined, 0.002).block(g.glow, '#ffc861', [0.005, 0.009, 0.005], [0, 0.079, -0.404], undefined, 0.001)
  g.plate(g.matte, walnut, 0.066, [[-0.1, 0.05], [-0.25, 0.048], [-0.264, 0.036], [-0.25, 0.02], [-0.11, 0.014], [-0.1, 0.022]], { edge: 0.013 })
  for (let i = 0; i < 7; i++) g.chip(g.matte, '#4f2c13', [0.067, 0.016, 0.0022], [0, 0.032, -0.13 - i * 0.0155])
  // Two spare, on the side
  for (const i of [0, 1, 2]) g.tube(g.matte, '#b1321f', [0.0105, 0.0105, 0.04], [-0.034, 0.048, -0.022 - i * 0.024], [0, 0, 0], 16).tube(g.metal, '#c79c49', [0.0112, 0.0112, 0.014], [-0.034, 0.024, -0.022 - i * 0.024], [0, 0, 0], 16)
  return g.build()
}
/** Rubber match: somebody's idea of a toy. Bumpers all down the barrel, and a jar of what it fires. */
function rubberMatch() {
  const g = new Gunsmith(), lime = '#69c33a', dark = '#1a201a', rubber = '#24282a', bone = '#e8e2cd', pink = '#e2457f'
  g.plate(g.matte, dark, 0.034, GRIP, { edge: 0.01 }).trigger(pink)
  g.plate(g.metal, lime, 0.056, [[0.07, 0.03], [0.062, 0.076], [0.03, 0.09], [-0.12, 0.09], [-0.17, 0.076], [-0.19, 0.05], [-0.17, 0.02], [-0.12, 0.006], [0.05, 0.006]], { edge: 0.018 }).plate(g.metal, bone, 0.0585, [[0.03, 0.044], [0.03, 0.056], [-0.15, 0.056], [-0.16, 0.05], [-0.15, 0.044]], { edge: 0.002 })
  g.tube(g.metal, bone, [0.017, 0.021, 0.27], [0, 0.05, -0.32])
  for (let i = 0; i < 5; i++) g.ring(g.matte, i % 2 ? pink : rubber, 0.024, 0.0085, [0, 0.05, -0.215 - i * 0.047])
  g.tube(g.matte, rubber, [0.032, 0.022, 0.03], [0, 0.05, -0.452]).tube(g.matte, '#050505', [0.0165, 0.0165, 0.0015], [0, 0.05, -0.4676])
  // The jar on top
  g.tube(g.metal, bone, [0.03, 0.034, 0.018], [0, 0.099, -0.05], [0, 0, 0]).tube(g.metal, pink, [0.041, 0.041, 0.012], [0, 0.182, -0.05], [0, 0, 0]).tube(g.metal, bone, [0.012, 0.012, 0.012], [0, 0.193, -0.05], [0, 0, 0])
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.026 * Math.sqrt((i % 9 + 1) / 9); g.tube(i % 4 ? g.metal : g.glow, ['#ff5d8f', '#ffd23f', '#58c7ff', '#8dff6a'][i % 4], [0.0045, 0.0085, 0.009], [Math.cos(a) * r, 0.114 + Math.floor(i / 5) * 0.012, -0.05 + Math.sin(a) * r], [a, a, 0], 10) }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; g.tube(g.metal, bone, [0.0022, 0.0022, 0.07], [Math.cos(a) * 0.038, 0.142, -0.05 + Math.sin(a) * 0.038], [0, 0, 0], 8) }
  for (const y of [0.125, 0.155]) g.ring(g.metal, bone, 0.038, 0.0018, [0, y, -0.05], [Math.PI / 2, 0, 0])
  // A spring for a stock
  for (let i = 0; i < 9; i++) g.ring(g.metal, '#a5b0b2', 0.017, 0.0032, [0, 0.05, 0.078 + i * 0.012], [0.12, 0, 0])
  g.block(g.matte, rubber, [0.04, 0.1, 0.02], [0, 0.03, 0.196], undefined, 0.009)
  for (const side of [-1, 1]) g.tube(g.glow, '#8dff6a', [0.007, 0.007, 0.002], [side * 0.0285, 0.028, -0.09], [0, 0, Math.PI / 2], 16)
  return g.build()
}
/** Cold shoulder: most of a fridge */
function coldShoulder() {
  const g = new Gunsmith(), enamel = '#dfe7e8', chrome = '#a3b0b6', copper = '#b8703c', dark = '#1a2226', ice = '#c9f2ff', cold = '#59cfff'
  g.plate(g.matte, dark, 0.034, GRIP, { edge: 0.008 }).trigger(chrome)
  g.plate(g.metal, enamel, 0.064, [[0.07, 0.016], [0.07, 0.082], [0.05, 0.098], [-0.15, 0.098], [-0.176, 0.082], [-0.176, 0.016], [-0.16, 0.002], [0.052, 0.002]], { edge: 0.016 }).plate(g.metal, chrome, 0.0655, [[0.064, 0.05], [0.064, 0.055], [-0.17, 0.055], [-0.17, 0.05]], { edge: 0.001 })
  g.block(g.metal, chrome, [0.007, 0.05, 0.009], [0.035, 0.07, 0.036], undefined, 0.003).screws(chrome, 0.0322, [[0.052, 0.018], [-0.156, 0.018], [-0.156, 0.08]])
  // A window, and what is in it
  for (const side of [-1, 1]) { g.block(g.matte, dark, [0.002, 0.026, 0.09], [side * 0.0322, 0.076, -0.07], undefined, 0.0008).block(g.glow, cold, [0.002, 0.017, 0.08], [side * 0.0328, 0.076, -0.07], undefined, 0.0008); for (let i = 0; i < 6; i++) g.chip(g.glow, ice, [0.0024, 0.004 + i % 3 * 0.004, 0.0028], [side * 0.0332, 0.072 + i % 2 * 0.007, -0.038 - i * 0.0128]) }
  // Copper, round and round
  g.tube(g.metal, chrome, [0.0135, 0.0155, 0.29], [0, 0.05, -0.32])
  for (let i = 0; i < 13; i++) g.ring(g.metal, copper, 0.0235, 0.0042, [0, 0.05, -0.194 - i * 0.0155], [0.1, 0, 0])
  g.tube(g.metal, enamel, [0.037, 0.019, 0.07], [0, 0.05, -0.44]).tube(g.metal, chrome, [0.0385, 0.0385, 0.006], [0, 0.05, -0.476]).tube(g.matte, '#0b1a20', [0.032, 0.032, 0.0015], [0, 0.05, -0.4797])
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, long = 0.018 + i * 7 % 5 * 0.007; g.tube(g.glow, ice, [0.0004, 0.0045, long], [Math.cos(a) * 0.035, 0.05 + Math.sin(a) * 0.035, -0.479 - long / 2], FLAT, 7) }
  for (let i = 0; i < 7; i++) g.tube(g.glow, ice, [0.0035, 0.0004, 0.014 + i % 3 * 0.012], [i % 2 * 0.012 - 0.006, 0.019 - i % 3 * 0.006, -0.23 - i * 0.03], [0, 0, 0], 7)
  // The bottle it runs on
  g.tube(g.metal, '#3e7fa8', [0.026, 0.026, 0.1], [0, -0.034, -0.12], FLAT, 26).tube(g.metal, '#3e7fa8', [0.011, 0.026, 0.02], [0, -0.034, -0.18]).tube(g.metal, '#3e7fa8', [0.026, 0.016, 0.014], [0, -0.034, -0.063]).ring(g.metal, enamel, 0.0263, 0.002, [0, -0.034, -0.1]).tube(g.metal, copper, [0.0045, 0.0045, 0.06], [0, -0.004, -0.195], [0.5, 0, 0], 12)
  g.block(g.matte, dark, [0.03, 0.09, 0.05], [0, 0.03, 0.115], undefined, 0.01).block(g.metal, chrome, [0.02, 0.014, 0.06], [0, 0.06, 0.09], undefined, 0.004)
  return g.build()
}
/** Jump leads: a car battery, a bit of worktop, and no electrician */
function jumpLeads() {
  const g = new Gunsmith(), wood = '#8a6138', black = '#17191b', copper = '#c57b3f', red = '#b52a20', lead = '#7c868c', spark = '#9db4ff', yellow = '#d8b13a'
  g.plate(g.matte, black, 0.034, GRIP, { edge: 0.008 }).trigger(copper)
  g.block(g.matte, wood, [0.05, 0.022, 0.32], [0, 0.026, -0.09], undefined, 0.004)
  for (const x of [-0.018, -0.005, 0.009, 0.02]) g.chip(g.matte, '#5f4022', [0.0012, 0.0226, 0.318], [x, 0.0262, -0.09])
  // The battery
  g.block(g.matte, black, [0.072, 0.064, 0.112], [0, 0.07, -0.02], undefined, 0.006).block(g.matte, '#23272a', [0.076, 0.014, 0.116], [0, 0.104, -0.02], undefined, 0.004).block(g.matte, yellow, [0.0735, 0.026, 0.066], [0, 0.066, -0.02], undefined, 0.001).chip(g.matte, black, [0.0742, 0.0035, 0.05], [0, 0.071, -0.02]).chip(g.matte, black, [0.0742, 0.0035, 0.034], [0, 0.062, -0.012])
  for (const side of [-1, 1]) {
    const c = side < 0 ? red : '#1d2022'
    g.tube(g.metal, lead, [0.008, 0.0095, 0.016], [side * 0.022, 0.118, -0.05], [0, 0, 0], 16).block(g.metal, copper, [0.013, 0.022, 0.03], [side * 0.022, 0.13, -0.052], [0.2, 0, 0], 0.003).block(g.matte, c, [0.015, 0.018, 0.034], [side * 0.022, 0.142, -0.03], [0.5, 0, 0], 0.005)
    g.hose(g.matte, c, 0.0056, [[side * 0.022, 0.146, -0.022], [side * 0.034, 0.166, -0.004], [side * 0.052, 0.15, -0.03], [side * 0.054, 0.098, -0.092], [side * 0.042, 0.062, -0.15], [side * 0.019, 0.05, -0.205]])
    // Prongs, on china insulators
    for (let i = 0; i < 4; i++) g.tube(g.matte, '#d9d4c4', [i % 2 ? 0.0085 : 0.0125, i % 2 ? 0.0085 : 0.0125, 0.011], [side * 0.017, 0.05, -0.215 - i * 0.011])
    g.tube(g.metal, copper, [0.0052, 0.006, 0.17], [side * 0.0185, 0.05, -0.335], [Math.PI / 2, 0, side * 0.03]).tube(g.metal, copper, [0.0042, 0.0052, 0.052], [side * 0.0135, 0.05, -0.436], [Math.PI / 2, 0, side * -0.3])
    for (let i = 0; i < 5; i++) g.ring(g.metal, copper, 0.0105, 0.0024, [side * 0.0185, 0.05, -0.28 - i * 0.0085])
    g.tube(g.glow, spark, [0.003, 0.0065, 0.008], [side * 0.0058, 0.05, -0.463], FLAT, 12)
  }
  for (let i = 0; i < 5; i++) g.chip(g.glow, i % 2 ? '#e4ebff' : spark, [0.0125, 0.0018, 0.0018], [i % 2 * 0.004 - 0.002, 0.05 + (i % 3 - 1) * 0.003, -0.445 + i * 0.013], [0, (i % 2 ? 1 : -1) * 0.7, 0.3])
  // A dial, for show
  g.tube(g.metal, lead, [0.018, 0.018, 0.012], [0, 0.112, 0.034], [0.5, 0, 0]).tube(g.glow, '#f4e6b0', [0.0145, 0.0145, 0.0125], [0, 0.1125, 0.0348], [0.5, 0, 0]).chip(g.metal, red, [0.002, 0.012, 0.014], [0.003, 0.1145, 0.0356], [-1.07, 0, 0.5])
  for (const z of [0.02, -0.058, -0.17]) g.block(g.matte, '#9a978a', [0.0535, 0.026, 0.016], [0, 0.026, z], undefined, 0.003)
  g.block(g.matte, wood, [0.03, 0.05, 0.14], [0, 0.02, 0.13], [-0.16, 0, 0], 0.006).block(g.matte, black, [0.034, 0.086, 0.014], [0, 0.006, 0.203], undefined, 0.005)
  return g.build()
}
/** Bass drop: five very large things in a very large cylinder */
function bassDrop() {
  const g = new Gunsmith(), orange = '#d8691f', gun = '#3d454b', dark = '#121517', steel = '#87929a', polymer = '#22272b'
  g.plate(g.matte, polymer, 0.038, GRIP, { edge: 0.009 }).trigger(steel)
  g.plate(g.metal, gun, 0.05, [[0.07, 0.02], [0.07, 0.07], [0.052, 0.088], [-0.02, 0.092], [-0.03, 0.084], [-0.03, 0.006], [0.052, 0.006]], { edge: 0.008 }).block(g.metal, gun, [0.03, 0.02, 0.17], [0, 0.128, -0.1], undefined, 0.005).block(g.metal, gun, [0.036, 0.022, 0.17], [0, -0.022, -0.1], undefined, 0.006)
  g.tube(g.metal, gun, [0.062, 0.062, 0.1], [0, 0.053, -0.092], FLAT, 40)
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * 0.036, y = 0.053 + Math.sin(a) * 0.036; g.tube(g.metal, steel, [0.0205, 0.0205, 0.104], [x, y, -0.092], FLAT, 22).tube(g.metal, '#c79c49', [0.0175, 0.0175, 0.108], [x, y, -0.092], FLAT, 20).tube(g.matte, orange, [0.006, 0.006, 0.11], [x, y, -0.092], FLAT, 12); const b = a + Math.PI / 5; g.block(g.metal, dark, [0.012, 0.006, 0.07], [Math.cos(b) * 0.0605, 0.053 + Math.sin(b) * 0.0605, -0.092], [0, 0, b - Math.PI / 2], 0.002) }
  // As wide as a drainpipe, and orange, so nobody can say they were not warned
  g.tube(g.metal, orange, [0.041, 0.044, 0.23], [0, 0.055, -0.3], FLAT, 36).tube(g.metal, gun, [0.05, 0.047, 0.05], [0, 0.055, -0.45], FLAT, 36).ring(g.metal, steel, 0.0485, 0.0028, [0, 0.055, -0.476]).tube(g.matte, '#040404', [0.036, 0.036, 0.0015], [0, 0.055, -0.4765], FLAT, 30)
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.block(g.metal, dark, [0.009, 0.006, 0.17], [Math.cos(a) * 0.0425, 0.055 + Math.sin(a) * 0.0425, -0.305], [0, 0, a - Math.PI / 2], 0.002) }
  for (const z of [-0.22, -0.39]) g.ring(g.metal, gun, 0.0435, 0.004, [0, 0.055, z])
  g.plate(g.matte, polymer, 0.034, [[-0.24, 0.012], [-0.27, 0.012], [-0.276, -0.03], [-0.268, -0.092], [-0.24, -0.092], [-0.236, -0.03]], { edge: 0.01 })
  g.plate(g.metal, steel, 0.004, [[-0.4, 0.09], [-0.4, 0.134], [-0.406, 0.14], [-0.412, 0.134], [-0.412, 0.09]], { edge: 0.001 }).block(g.glow, orange, [0.006, 0.004, 0.003], [0, 0.13, -0.3985], undefined, 0.001)
  // Its own loudspeaker
  g.tube(g.metal, gun, [0.03, 0.05, 0.08], [0, 0.05, 0.106], FLAT, 32).tube(g.matte, dark, [0.044, 0.044, 0.0015], [0, 0.05, 0.1458], FLAT, 30).ring(g.matte, polymer, 0.032, 0.005, [0, 0.05, 0.146]).tube(g.glow, orange, [0.012, 0.012, 0.002], [0, 0.05, 0.147], FLAT, 20)
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) g.block(g.glow, i > 2 ? '#ff3a2a' : orange, [0.0012, 0.005 + i * 0.006, 0.0055], [side * 0.0254, 0.04 + i * 0.003, 0.046 - i * 0.012], undefined, 0.0004)
  return g.build()
}
/** Blood bank: a needle, a jar, and somebody else's jawbone for a grip */
function bloodBank() {
  const g = new Gunsmith(), chrome = '#b7c1c5', dark = '#161214', bone = '#d8caa6', blood = either('#7d0610', '#0c2c94'), wet = either('#c3121f', '#1c4fd6'), brass = '#a47d3c'
  g.plate(g.matte, bone, 0.032, GRIP, { edge: 0.011 }).trigger(brass)
  for (let i = 0; i < 5; i++) g.tube(g.matte, i % 2 ? bone : '#c4b48c', [0.0065, 0.004, 0.016], [0, -0.03 - i * 0.014, 0.001 + i * 0.0045], [Math.PI / 2 + 0.2, 0, 0], 10)
  g.plate(g.metal, dark, 0.046, [[0.074, 0.03], [0.066, 0.07], [0.04, 0.086], [-0.14, 0.082], [-0.166, 0.062], [-0.166, 0.036], [-0.14, 0.014], [0.05, 0.008]], { edge: 0.013 }).screws(brass, 0.0226, [[0.044, 0.03], [-0.14, 0.05]])
  // The jar, three parts full
  g.tube(g.matte, blood, [0.034, 0.034, 0.062], [0, 0.126, -0.05], [0, 0, 0], 28).tube(g.glow, wet, [0.0325, 0.0325, 0.0015], [0, 0.1578, -0.05], [0, 0, 0], 28).tube(g.metal, brass, [0.037, 0.037, 0.012], [0, 0.092, -0.05], [0, 0, 0], 28).tube(g.metal, brass, [0.037, 0.037, 0.012], [0, 0.186, -0.05], [0, 0, 0], 28).tube(g.metal, chrome, [0.01, 0.014, 0.014], [0, 0.198, -0.05], [0, 0, 0], 16)
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.tube(g.metal, brass, [0.0026, 0.0026, 0.09], [Math.cos(a) * 0.0365, 0.139, -0.05 + Math.sin(a) * 0.0365], [0, 0, 0], 8) }
  // A syringe for a barrel
  g.tube(g.metal, chrome, [0.022, 0.022, 0.018], [0, 0.05, -0.172], FLAT, 26).tube(g.matte, blood, [0.0165, 0.0165, 0.13], [0, 0.05, -0.245], FLAT, 24).tube(g.metal, chrome, [0.0215, 0.0215, 0.012], [0, 0.05, -0.312], FLAT, 26).tube(g.metal, chrome, [0.007, 0.02, 0.036], [0, 0.05, -0.335], FLAT, 24).tube(g.metal, chrome, [0.0014, 0.0042, 0.2], [0, 0.05, -0.45], FLAT, 14)
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; g.tube(g.metal, chrome, [0.003, 0.003, 0.14], [Math.cos(a) * 0.0195, 0.05 + Math.sin(a) * 0.0195, -0.242], FLAT, 8) }
  for (let i = 0; i < 6; i++) g.ring(g.metal, brass, 0.0172, 0.0012, [0, 0.05, -0.195 - i * 0.018])
  // Drip lines, from the one to the other
  for (const side of [-1, 1]) g.hose(g.matte, wet, 0.0046, [[side * 0.03, 0.108, -0.056], [side * 0.05, 0.106, -0.074], [side * 0.052, 0.078, -0.12], [side * 0.038, 0.056, -0.158], [side * 0.016, 0.05, -0.184]])
  g.plate(g.matte, bone, 0.02, [[0.07, 0.07], [0.12, 0.074], [0.17, 0.064], [0.2, 0.03], [0.196, -0.03], [0.178, -0.036], [0.166, 0.004], [0.14, 0.036], [0.072, 0.044]], { edge: 0.008 })
  for (let i = 0; i < 5; i++) g.tube(g.matte, '#efe6cd', [0.0032, 0.0052, 0.013], [0, 0.036 - i * 0.004, 0.09 + i * 0.013], [Math.PI, 0, 0], 8)
  for (const side of [-1, 1]) g.block(g.glow, either('#ff2036', '#2f6bff'), [0.0012, 0.004, 0.07], [side * 0.0232, 0.034, -0.06], undefined, 0.0005)
  return g.build()
}

const BUILDERS: Record<GunItem, () => ReturnType<Gunsmith['build']>> = { 'gun-carbine': carbine, 'gun-shotgrip': longbarrel, 'gun-rapid': riveter, 'gun-scatter': crowdPleaser, 'gun-bounce': rubberMatch, 'gun-frost': coldShoulder, 'gun-arc': jumpLeads, 'gun-thump': bassDrop, 'gun-leech': bloodBank }
const built = new Map<GunItem, ReturnType<Gunsmith['build']>>()
const parts = (gun: GunItem) => built.get(gun) ?? built.set(gun, BUILDERS[gun]()).get(gun)!

export function GunModel({ gun }: { gun: GunItem }) {
  const { metal, matte, glow } = parts(gun)
  return <group dispose={null}>
    <mesh geometry={metal} raycast={() => {}}><meshStandardMaterial vertexColors metalness={0.42} roughness={0.34} /></mesh>
    <mesh geometry={matte} raycast={() => {}}><meshStandardMaterial vertexColors metalness={0.04} roughness={0.62} /></mesh>
    <mesh geometry={glow} raycast={() => {}}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
  </group>
}
/** One of each, for the rack */
export const RACKED: readonly GunItem[] = GUNS
