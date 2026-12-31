import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Euler, Float32BufferAttribute, Matrix4, ExtrudeGeometry, Path, Quaternion, RepeatWrapping, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { banisters, BANISTER, BUS, HATCH, LADDER, MONSTER_BOARD, PAD, RACK, RACK_WIDTH, RAILS, ROOF_BENCHES, SIGN, SOFA, STAIR_RAIL, STAIRS, STALLS, TREADS } from './bus'

type Paint = string | ((p: Vector3) => Color)
type Place = { at?: [number, number, number]; turn?: [number, number, number]; size?: [number, number, number] }

const { halfWidth: W, back: BACK, front: FRONT, nose: NOSE, floor: FLOOR, sill: SILL, windowTop: TOP, ceiling: CEILING, deck: DECK, deckSill: HIGH_SILL, deckTop: HIGH_TOP, roofUnder: UNDER, roof: ROOF, rail: RAIL } = BUS

/** The same "random" number for the same inputs, so every player sees the same wreck. */
const hash = (a: number, b = 0, c = 0) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n) }
function noise(x: number, y: number, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  const row = (r: number) => hash(ix, r, seed) * (1 - sx) + hash(ix + 1, r, seed) * sx
  return row(iy) * (1 - sy) + row(iy + 1) * sy
}
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)

/** Collects parts that share one material into a single mesh. Colours are stored per corner. */
class Parts {
  private list: BufferGeometry[] = []

  add(geometry: BufferGeometry, paint: Paint, place: Place = {}) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry
    part.applyMatrix4(new Matrix4().compose(new Vector3(...(place.at ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(place.turn ?? [0, 0, 0]))), new Vector3(...(place.size ?? [1, 1, 1]))))
    const { position, normal } = part.attributes
    const uv = new Float32Array(position.count * 2), color = new Float32Array(position.count * 3)
    const p = new Vector3(), fixed = typeof paint === 'string' ? new Color(paint) : null
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i)
      // Lay the grime on flat from whichever side the surface faces
      const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i))
      uv[i * 2] = (nx > ny && nx > nz ? p.z : p.x) * 0.42
      uv[i * 2 + 1] = (ny > nx && ny > nz ? p.z : p.y) * 0.42
      ;(fixed ?? (paint as (p: Vector3) => Color)(p)).toArray(color, i * 3)
    }
    part.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    part.setAttribute('color', new Float32BufferAttribute(color, 3))
    this.list.push(part)
  }

  box(size: [number, number, number], at: [number, number, number], paint: Paint, turn?: [number, number, number]) {
    this.add(new BoxGeometry(...size), paint, { at, turn })
  }

  /** A sheet of metal over a grid. Leaving corners out of it tears holes with ragged edges. */
  sheet(columns: number, rows: number, point: (u: number, v: number) => Vector3, paint: Paint, keep: (p: Vector3) => boolean = () => true) {
    const points: Vector3[] = [], position: number[] = [], index: number[] = []
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
      // Nudging the inner corners about keeps the tears from following straight lines
      const loose = row && column && row < rows && column < columns ? 0.55 : 0
      const p = point((column + (hash(column, row) - 0.5) * loose) / columns, (row + (hash(row, column, 9) - 0.5) * loose) / rows)
      points.push(p); position.push(p.x, p.y, p.z)
    }
    const add = (a: number, b: number, c: number) => {
      if (keep(new Vector3().add(points[a]).add(points[b]).add(points[c]).divideScalar(3))) index.push(a, b, c)
    }
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column, b = a + 1, c = a + columns + 1, d = c + 1
      if (hash(column, row, 3) > 0.5) { add(a, b, d); add(a, d, c) } else { add(a, b, c); add(b, d, c) }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3)); geometry.setIndex(index); geometry.computeVertexNormals()
    this.add(geometry, paint)
  }

  /** A tube from one place to another */
  pipe(from: [number, number, number], to: [number, number, number], r: number, paint: Paint) {
    const a = new Vector3(...from), way = new Vector3(...to).sub(a), turn = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())), at = a.addScaledVector(way, 0.5)
    this.add(new CylinderGeometry(r, r, way.length(), 8), paint, { at: [at.x, at.y, at.z], turn: [turn.x, turn.y, turn.z] })
  }

  /** Something flat cut out of a sheet, seen from above: x and z, with its top at `top` */
  plate(outline: Array<[number, number]>, top: number, thick: number, paint: Paint, hole?: { x: number; z: number; r: number }) {
    const shape = new Shape(outline.map(([x, z]) => new Vector2(x, z)))
    if (hole) shape.holes.push(new Path().absarc(hole.x, hole.z, hole.r, 0, Math.PI * 2, true))
    this.add(new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 40 }).rotateX(Math.PI / 2), paint, { at: [0, top, 0] })
  }

  merge() { return mergeGeometries(this.list) }
}

const YELLOW = new Color('#f0ab1c'), RED = new Color('#b3261e'), RUST = new Color('#7a3a18'), SOOT = new Color('#1d1916'), LINING = new Color('#8fa79b'), CREAM = new Color('#d8cba6')
/** Where the bottom of one bus stops and the top of another starts */
const JOIN = 2.5
/** School-bus yellow, eaten by rust from the bottom up and burnt at both ends. The top deck came off something red. */
function paintwork(p: Vector3) {
  const above = p.y > JOIN, rust = noise(p.z * 1.9 + p.x, p.y * 2.6, 1) * 0.75 + noise(p.z * 6, p.y * 7 + p.x, 2) * 0.35 + (above ? -0.14 : Math.max(0, 0.75 - p.y) * 0.5)
  const soot = Math.max(0, (p.z - BACK + 1.1) * 0.55, (FRONT + 0.7 - p.z) * 0.5) * (0.5 + noise(p.z * 3, p.y * 3, 4)) * (above ? 0.35 : 1)
  return (above ? RED : YELLOW).clone().lerp(RUST, Math.min(0.95, Math.max(0, (rust - 0.62) * 3.4))).lerp(SOOT, Math.min(0.85, soot))
}
const lining = (p: Vector3) => (p.y > JOIN ? CREAM : LINING).clone().lerp(RUST, Math.max(0, noise(p.z * 2.2, p.y * 3 + p.x, 6) - (p.y > JOIN ? 0.75 : 0.62)) * 1.7).lerp(SOOT, Math.max(0, p.z - BACK + 0.9) * (p.y > JOIN ? 0.1 : 0.4))
/** Planks, one after another along the bus, and none of them the same */
const planks = (light: string, dark: string) => { const a = new Color(light), b = new Color(dark); return (p: Vector3) => a.clone().lerp(b, hash(Math.floor(p.x / 0.22), 5) * 0.55 + noise(p.x * 9, p.z * 1.3, 8) * 0.45) }

/** How far a side panel has been pushed in (positive) or out. `side` is -1 on the hall side. */
function dent(side: number, y: number, z: number) {
  const hits = side < 0
    ? 0.13 * bump(z, y, 1.4, 0.75, 0.75, 0.35) - 0.07 * bump(z, y, -0.6, 0.6, 0.6, 0.3) + 0.1 * bump(z, y, -2.7, 0.9, 0.45, 0.4)
    : 0.1 * bump(z, y, 0.2, 0.8, 0.9, 0.4)
  const flare = y > CEILING ? 0 : Math.max(0, z - BACK + 0.65)
  return hits + (noise(z * 2.4, y * 3, side) - 0.5) * 0.035 - flare * flare * (0.35 + noise(y * 4, side, 8) * 0.5)
}
const HOLES = [[-1, 3.75, 0.5, 0.3, 0.17], [-1, -0.7, 0.36, 0.24, 0.13], [-1, -1.9, 0.85, 0.13, 0.1], [1, 1.2, 0.45, 0.25, 0.14]]
const torn = (side: number, y: number, z: number, wobble: number) => HOLES.some(([s, cz, cy, rz, ry]) => s === side && ((z - cz) / rz) ** 2 + ((y - cy) / ry) ** 2 < 0.6 + wobble)

const PILLARS = [-4.12, -3.02, -1.92, -0.82, 0.28, 1.38, 2.48, 3.58, 4.68, 5.74]
/** Upstairs there is hardly anything but glass */
const HIGH_PILLARS = [-4.12, -1.65, 0.85, 3.35, 6.12]

export function buildBus() {
  const painted = new Parts(), plain = new Parts(), glass = new Parts(), /** Upstairs, where somebody has been round with a cloth */ clear = new Parts()

  for (const side of [-1, 1]) {
    const panel = (bottom: number, top: number, rows: number, inset: number, paint: Paint, on = painted) => on.sheet(80, rows, (u, v) => {
      const z = FRONT + (BACK - FRONT) * u, y = bottom + (top - bottom) * v
      return new Vector3(side * (W - inset - (y > JOIN ? 0.25 : 1) * dent(side, y, z)), y, z)
    }, paint, p => {
      const ragged = noise(p.y * 5, side * 3, 11) * 0.5
      if (p.y < CEILING && p.z > BACK - ragged) return false
      if (bottom < 0.3 && p.y < 0.1 + noise(p.z * 4, side, 12) * 0.16) return false
      return !torn(side, p.y, p.z, noise(p.z * 8, p.y * 8, 13) * 0.8)
    })
    panel(0.08, SILL, 11, 0, paintwork)
    panel(TOP, HIGH_SILL, 9, 0, paintwork)
    panel(HIGH_TOP, ROOF + 0.02, 5, 0, paintwork)
    panel(FLOOR, SILL, 8, 0.07, lining)
    panel(TOP, CEILING, 3, 0.07, lining)
    panel(DECK, HIGH_SILL, 4, 0.07, lining, plain)
    panel(HIGH_TOP, UNDER, 3, 0.07, lining, plain)
    // Black rub rails, one of them hanging off
    plain.box([0.035, 0.055, 5.6], [side * (W + 0.012), 0.98, -0.75], '#17181a')
    plain.box([0.035, 0.055, 2.6], [side * (W + 0.05), 0.8, 4.3], '#17181a', [-0.16, side * 0.03, 0])
    plain.box([0.035, 0.055, 9.2], [side * (W + 0.005), 0.45, 0.8], '#17181a')
    // Sills and window pillars, bent more towards the torn back
    plain.box([0.13, 0.05, 9.7], [side * (W - 0.05), SILL + 0.01, 0.8], '#2b2f31')
    plain.box([0.13, 0.05, 9.6], [side * (W - 0.05), TOP - 0.01, 0.75], '#2b2f31')
    PILLARS.forEach((z, i) => {
      const lean = i > 7 ? (hash(i, side) - 0.3) * 0.22 : 0
      painted.box([0.1, TOP - SILL, 0.1], [side * (W - 0.05), (TOP + SILL) / 2, z], paintwork, [lean, 0, 0])
    })
    // Windows: some cracked, some only jagged teeth left in the frame
    PILLARS.slice(0, -1).forEach((z, i) => {
      const from = z + 0.05, to = PILLARS[i + 1] - 0.05, x = side * (W - 0.05), state = hash(i, side, 21)
      const boarded = side < 0 && i === 7
      if (boarded) {
        plain.box([0.04, 0.2, 1.24], [x + side * 0.07, 1.42, (from + to) / 2], '#7d5b3a', [0.12, 0, 0])
        plain.box([0.04, 0.2, 1.24], [x + side * 0.08, 1.76, (from + to) / 2], '#6b4c30', [-0.07, 0, 0])
        return
      }
      const triangle = (a: [number, number], b: [number, number], c: [number, number]) => {
        const g = new BufferGeometry()
        g.setAttribute('position', new Float32BufferAttribute([a, b, c].flatMap(([tz, ty]) => [x, ty, tz]), 3)); g.computeVertexNormals()
        glass.add(g, '#d5f2f5')
      }
      if (state > 0.62) {
        // Struck once: long cracks run out from the hit to the frame
        const hz = from + (to - from) * (0.3 + hash(i, 5) * 0.4), hy = SILL + 0.45
        const rim: Array<[number, number]> = [[from, SILL], [(from * 2 + to) / 3, SILL], [(from + to * 2) / 3, SILL], [to, SILL], [to, (SILL + TOP) / 2], [to, TOP], [(from + to) / 2, TOP], [from, TOP], [from, (SILL + TOP) / 2]]
        rim.forEach((p, k) => { if (hash(k, i, 30) > 0.22) triangle([hz + (p[0] - hz) * 0.04, hy + (p[1] - hy) * 0.04], p, rim[(k + 1) % rim.length]) })
        rim.forEach(p => {
          const dz = p[0] - hz, dy = p[1] - hy, length = Math.hypot(dz, dy)
          plain.box([0.006, 0.007, length], [x, hy + dy / 2, hz + dz / 2], '#e9fbff', [-Math.atan2(dy, dz), 0, 0])
        })
      } else for (let k = 0; k < 9; k++) {
        const low = k % 3 !== 0, base = from + (to - from) * hash(k, i, 31 + side), wide = 0.09 + hash(k, i, 32) * 0.13, tall = 0.1 + hash(k, i, 33) * 0.26
        const y = low ? SILL : TOP
        triangle([Math.max(from, base - wide), y], [Math.min(to, base + wide), y], [base + (hash(k, i, 34) - 0.5) * 0.12, y + (low ? tall : -tall * 0.7)])
      }
    })
  }

  // ---- The top deck -----------------------------------------------------------------------------
  const pane = (w: number, h: number, at: [number, number, number], turned = false) => { clear.box(turned ? [0.012, h, w] : [w, h, 0.012], at, '#bfe6ee') }
  for (const side of [-1, 1]) {
    // A gutter round the join, with every bolt Jerry could find in it
    plain.box([0.07, 0.09, BACK - FRONT], [side * (W + 0.015), JOIN, (BACK + FRONT) / 2], '#23272a')
    for (let z = FRONT + 0.15; z < BACK; z += 0.42) plain.box([0.03, 0.045, 0.045], [side * (W + 0.06), JOIN, z], '#aeb6ba', [hash(z) * 3, 0, 0])
    for (const y of [HIGH_SILL, HIGH_TOP]) plain.box([0.11, 0.045, BACK - FRONT - 0.04], [side * (W - 0.045), y, (BACK + FRONT) / 2], '#e4e0d4')
    for (const z of HIGH_PILLARS) painted.box([0.09, HIGH_TOP - HIGH_SILL, 0.07], [side * (W - 0.045), (HIGH_TOP + HIGH_SILL) / 2, z], paintwork)
    HIGH_PILLARS.slice(0, -1).forEach((z, i) => pane(HIGH_PILLARS[i + 1] - z - 0.06, HIGH_TOP - HIGH_SILL - 0.04, [side * (W - 0.04), (HIGH_TOP + HIGH_SILL) / 2, (z + HIGH_PILLARS[i + 1]) / 2], true))
  }
  // Glass right across both ends of it
  for (const [z, inside] of [[FRONT + 0.03, 1], [BACK - 0.03, -1]] as const) {
    painted.box([W * 2, HIGH_SILL - CEILING, 0.06], [0, (HIGH_SILL + CEILING) / 2, z], paintwork); painted.box([W * 2, ROOF - HIGH_TOP, 0.06], [0, (ROOF + HIGH_TOP) / 2, z], paintwork)
    plain.box([W * 2 - 0.16, HIGH_SILL - DECK, 0.02], [0, (HIGH_SILL + DECK) / 2, z + inside * 0.05], lining); plain.box([W * 2 - 0.16, UNDER - HIGH_TOP, 0.02], [0, (UNDER + HIGH_TOP) / 2, z + inside * 0.05], lining)
    for (const y of [HIGH_SILL, HIGH_TOP]) plain.box([W * 2 - 0.08, 0.045, 0.1], [0, y, z], '#e4e0d4')
    for (const x of [-W + 0.05, 0.55 * -inside, W - 0.05]) painted.box([0.07, HIGH_TOP - HIGH_SILL, 0.07], [x, (HIGH_TOP + HIGH_SILL) / 2, z], paintwork)
    pane(W * 2 - 0.1, HIGH_TOP - HIGH_SILL - 0.04, [0, (HIGH_TOP + HIGH_SILL) / 2, z])
  }
  // Both floors, each with a hole in it: planks on top and tin underneath
  const edge: Array<[number, number]> = [[-W + 0.06, FRONT + 0.06], [W - 0.06, FRONT + 0.06], [W - 0.06, BACK - 0.06], [-W + 0.06, BACK - 0.06]], over: Array<[number, number]> = [[-W - 0.03, FRONT - 0.05], [W + 0.03, FRONT - 0.05], [W + 0.03, BACK + 0.05], [-W - 0.03, BACK + 0.05]]
  plain.plate(edge, DECK, 0.05, planks('#a2754a', '#5f3f25'), STAIRS); plain.plate(edge, DECK - 0.05, 0.1, '#b9b39c', STAIRS)
  plain.plate(over, ROOF, 0.05, planks('#8d8574', '#57503f'), HATCH); plain.plate(over, ROOF - 0.05, 0.1, '#c9bd9c', HATCH)
  for (let z = FRONT + 0.6; z < BACK; z += 1.12) {
    if (Math.abs(z - STAIRS.z) > STAIRS.r + 0.1) plain.box([W * 2 - 0.16, 0.05, 0.06], [0, CEILING - 0.02, z], '#5a6163')
    if (Math.abs(z - HATCH.z) > HATCH.r + 0.1) plain.box([W * 2 - 0.16, 0.05, 0.06], [0, UNDER - 0.02, z], '#8b2a22')
  }
  // A strip of carpet, from the stairs to the back
  plain.box([1.05, 0.012, 6.4], [0.55, DECK + 0.006, 1.9], '#6d1630'); for (const x of [0.06, 1.04]) plain.box([0.035, 0.014, 6.4], [x, DECK + 0.007, 1.9], '#c99a3c')

  // ---- Stairs -----------------------------------------------------------------------------------
  const BRASS = '#c79a45', IRON = '#2a2d31', on = (a: number, r: number, y: number): [number, number, number] => [STAIRS.x + Math.sin(a) * r, y, STAIRS.z + Math.cos(a) * r]
  const wedge = ([from, to]: readonly [number, number], r0: number, r1: number) => { const n = 8, at = (r: number) => (_: unknown, i: number) => { const [x, , z] = on(from + (to - from) * i / n, r, 0); return [x, z] as [number, number] }; return [...Array.from({ length: n + 1 }, at(r0)), ...Array.from({ length: n + 1 }, at(r1)).reverse()] }
  plain.pipe(on(0, 0, FLOOR), on(0, 0, DECK + 0.8), STAIRS.pole, IRON); plain.add(new SphereGeometry(0.13, 14, 10), BRASS, { at: on(0, 0, DECK + 0.86) })
  TREADS.forEach(({ top, arc }, i) => {
    plain.plate(wedge(arc, STAIRS.pole - 0.02, STAIRS.r + (i === STAIRS.treads ? 0.03 : -0.01)), top, i === STAIRS.treads ? 0.15 : 0.05, i === STAIRS.treads ? planks('#a2754a', '#5f3f25') : '#6d4a2c')
    // A brass edge, so nobody misses one
    if (i < STAIRS.treads) plain.pipe(on(arc[1], STAIRS.pole, top - 0.01), on(arc[1], STAIRS.r - 0.02, top - 0.01), 0.014, BRASS)
  })
  const R = STAIRS.r + 0.025, rounded = (from: number, to: number, y0: number, y1: number, r: number, paint: Paint) => { const n = Math.max(1, Math.ceil(Math.abs(to - from) / 0.16)); for (let i = 0; i < n; i++) plain.pipe(on(from + (to - from) * i / n, R, y0 + (y1 - y0) * i / n), on(from + (to - from) * (i + 1) / n, R, y0 + (y1 - y0) * (i + 1) / n), r, paint) }
  banisters.forEach(({ arc, bottom }) => { const y = Math.min(bottom + BANISTER, CEILING - 0.03), before = Math.min(bottom - (TREADS[1].top - TREADS[0].top) + BANISTER, CEILING - 0.03); plain.pipe(on(arc[1], R, bottom - 0.05), on(arc[1], R, before), 0.014, IRON); rounded(arc[1], arc[0], before, y, 0.024, BRASS) })
  rounded(STAIR_RAIL[0], STAIR_RAIL[1], DECK + 0.72, DECK + 0.72, 0.026, BRASS); rounded(STAIR_RAIL[0], STAIR_RAIL[1], DECK + 0.38, DECK + 0.38, 0.014, IRON)
  for (let i = 0; i <= 14; i++) { const a = STAIR_RAIL[0] + (STAIR_RAIL[1] - STAIR_RAIL[0]) * i / 14; plain.pipe(on(a, R, DECK - 0.1), on(a, R, DECK + 0.72), 0.014, IRON) }

  // The ladder, and a coaming round the hole it goes up through
  for (const side of [-1, 1]) plain.pipe([LADDER.x + side * LADDER.half, DECK, LADDER.z], [LADDER.x + side * LADDER.half, ROOF + 0.02, LADDER.z], 0.028, '#e5b52c')
  for (let y = DECK + 0.24; y < ROOF; y += 0.25) plain.pipe([LADDER.x - LADDER.half, y, LADDER.z], [LADDER.x + LADDER.half, y, LADDER.z], 0.022, '#d9dfe1')
  for (let i = 0; i < 32; i++) { const at = (n: number): [number, number, number] => [HATCH.x + Math.sin(n / 16 * Math.PI) * HATCH.r, ROOF + 0.008, HATCH.z + Math.cos(n / 16 * Math.PI) * HATCH.r]; plain.pipe(at(i), at(i + 1), 0.02, i % 4 < 2 ? '#e5b52c' : '#1b1c1e') }

  // Rails round the roof
  for (const [x0, x1, z0, z1] of RAILS) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, along = x1 - x0 > z1 - z0, long = along ? x1 - x0 : z1 - z0, posts = Math.max(1, Math.round(long / 1.1)), spot = (t: number, y: number): [number, number, number] => along ? [x0 + long * t, y, z] : [x, y, z0 + long * t]
    plain.pipe(spot(0, RAIL - 0.035), spot(1, RAIL - 0.035), 0.03, '#d9dfe1'); plain.pipe(spot(0, ROOF + 0.33), spot(1, ROOF + 0.33), 0.018, '#aeb6ba')
    for (let i = 0; i <= posts; i++) plain.pipe(spot(i / posts, ROOF - 0.04), spot(i / posts, RAIL - 0.03), 0.022, '#e5b52c')
  }

  // Somewhere to sit: buttoned leather by the window, a seat right at the front, and two bus benches on the roof
  const seat = (x: number, y: number, z: number, long: number, yaw: number, colour: string, trim: string) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), put = (size: [number, number, number], [a, b, d]: [number, number, number], paint: string, lean = 0) => plain.add(new BoxGeometry(...size).rotateX(lean), paint, { at: [x + a * c + d * s, y + b, z - a * s + d * c], turn: [0, yaw, 0] })
    put([long, 0.2, 0.5], [0, 0.24, 0.02], colour); put([long - 0.04, 0.14, 0.42], [0, 0.07, 0], trim); put([long, 0.42, 0.13], [0, 0.5, -0.22], colour, -0.14)
    for (const side of [-1, 1]) put([0.09, 0.3, 0.52], [side * long / 2, 0.29, 0.02], trim)
    for (let i = 1; i < long / 0.3; i++) put([0.025, 0.025, 0.02], [-long / 2 + i * 0.3, 0.55, -0.15], '#d9b45a')
  }
  seat(SOFA.x, DECK, SOFA.z, SOFA.half * 2, Math.PI / 2, '#7a1f3d', '#2a1418'); seat(-1.25, DECK, -3.1, 0.84, Math.PI, '#7a1f3d', '#2a1418')
  for (const { x, z } of ROOF_BENCHES) seat(x, ROOF, z, 1.2, -Math.PI / 2, '#2f6b63', '#20292b')
  // A table made of a steering wheel, with last night's still on it
  plain.pipe([-0.72, DECK, SOFA.z], [-0.72, DECK + 0.28, SOFA.z], 0.03, IRON); plain.add(new TorusGeometry(0.2, 0.022, 10, 28), '#17181a', { at: [-0.72, DECK + 0.29, SOFA.z], turn: [Math.PI / 2, 0, 0] })
  glass.add(new CylinderGeometry(0.2, 0.2, 0.012, 28), '#d5f2f5', { at: [-0.72, DECK + 0.3, SOFA.z] })
  for (const [x, z, c] of [[-0.8, -0.42, '#d94f30'], [-0.65, -0.28, '#3a8fd1'], [-0.7, -0.45, '#e8b93a']] as const) plain.add(new CylinderGeometry(0.03, 0.026, 0.085, 10), c, { at: [x, DECK + 0.35, z] })
  // Racks up both walls, out of whatever was holding the crates together
  const wood = (p: Vector3) => new Color('#7d5a3a').lerp(new Color('#4e3420'), noise(p.z * 1.6, p.y * 14 + p.x * 9, 7) * 0.8), mid = (RACK.from + RACK.to) / 2, run = RACK.to - RACK.from + RACK_WIDTH + 0.08
  for (const side of [-1, 1]) {
    for (const y of RACK.shelves) plain.box([RACK.deep * 2, 0.04, run], [side * RACK.x, FLOOR + y - 0.02, mid], wood)
    plain.box([0.12, 0.035, run], [side * (W - 0.13), FLOOR + RACK.top - 0.02, mid], wood)
    const columns = [...new Set(STALLS.map(s => s.z))], half = (RACK_WIDTH + 0.03) / 2
    for (const z of [...columns.map(z => z + half), Math.min(...columns) - half]) plain.box([0.035, RACK.top, 0.03], [side * (RACK.x - RACK.deep + 0.03), FLOOR + RACK.top / 2, z], '#3a3f42')
  }
  for (const { x, y, z } of STALLS) {
    const side = Math.sign(x), high = y === RACK.shelves[1], tilt = SIGN.tilt[high ? 1 : 0]
    plain.box([0.025, SIGN.tall, RACK_WIDTH - 0.03], [x - side * (SIGN.z - 0.016), FLOOR + y + SIGN.y, z], '#0c0e12', [0, 0, side * tilt])
    plain.add(new CylinderGeometry(0.15, 0.17, 0.025, 24), '#dfe5ea', { at: [x + side * 0.07, FLOOR + y + 0.43, z] }); plain.box([0.1, 0.4, 0.1], [x + side * 0.07, FLOOR + y + 0.21, z], '#232833')
  }
  // Behind the Monsters there is no window, there is a wall
  plain.box([0.06, UNDER - DECK, MONSTER_BOARD.width + 0.1], [MONSTER_BOARD.x + 0.04, (UNDER + DECK) / 2, MONSTER_BOARD.z], '#1a1216')
  // The pad: something to stand on that is plainly for standing on
  plain.add(new CylinderGeometry(PAD.r, PAD.r + 0.03, 0.02, 40), '#1d2126', { at: [PAD.x, DECK + 0.01, PAD.z] })

  // Wall behind Jerry, with a smashed windscreen
  for (const inset of [0, 0.07]) painted.sheet(24, 8, (u, v) => new Vector3((u * 2 - 1) * (W - 0.03), 0.1 + (SILL - 0.1) * v, FRONT + inset + (noise(u * 5, v * 4, 50) - 0.5) * 0.05), inset ? lining : paintwork)
  for (const inset of [0, 0.07]) painted.sheet(24, 3, (u, v) => new Vector3((u * 2 - 1) * (W - 0.03), TOP + (CEILING + 0.05 - TOP) * v, FRONT + inset), inset ? lining : paintwork)
  for (const x of [-W + 0.05, 0, W - 0.05]) painted.box([0.1, TOP - SILL, 0.1], [x, (TOP + SILL) / 2, FRONT + 0.03], paintwork)
  for (let k = 0; k < 20; k++) {
    const x = -W + 0.15 + hash(k, 1, 51) * (W * 2 - 0.3), low = k % 2, y = low ? SILL : TOP, tall = 0.12 + hash(k, 2, 51) * 0.34
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute([x - 0.16, y, FRONT + 0.03, x + 0.16, y, FRONT + 0.03, x + hash(k, 3) * 0.1, y + (low ? tall : -tall), FRONT + 0.03], 3)); g.computeVertexNormals()
    glass.add(g, '#d5f2f5')
  }

  // Bonnet, crumpled into a peak where the bus hit something
  const HOOD = 1.3
  painted.sheet(16, 14, (u, v) => {
    const across = u * 2 - 1, z = NOSE + (FRONT - NOSE) * v
    return new Vector3(across * HOOD, 1.0 + 0.27 * Math.max(0, 1 - Math.abs(v - 0.45) * 2.6) + (noise(u * 5, v * 5, 60) - 0.5) * 0.12 - across * across * 0.07, z)
  }, paintwork)
  for (const side of [-1, 1]) {
    painted.sheet(10, 7, (u, v) => new Vector3(side * (HOOD + (noise(u * 4, v * 4, 61 + side) - 0.5) * 0.12), 0.25 + 0.72 * v, NOSE + (FRONT - NOSE) * u), paintwork)
    painted.add(new CylinderGeometry(0.52, 0.52, 0.34, 18, 1, true, -Math.PI / 2, Math.PI), paintwork, { at: [side * 1.47, 0.36, NOSE + 0.58], turn: [Math.PI / 2, Math.PI / 2, 0] })
  }
  plain.box([2.4, 0.72, 0.08], [0, 0.6, NOSE + 0.03], '#24282a')
  for (let i = 0; i < 7; i++) plain.box([1.6, 0.035, 0.05], [(hash(i, 70) - 0.5) * 0.08, 0.36 + i * 0.085, NOSE - 0.03], '#8d979b', [0, 0, (hash(i, 71) - 0.5) * 0.14])
  plain.box([1.5, 0.16, 0.12], [-0.5, 0.2, NOSE - 0.1], '#9aa3a6', [0, 0.06, 0.12])

  // Floor, chassis and what is left of the back
  plain.box([W * 2 - 0.08, 0.08, BACK - FRONT - 0.05], [0, FLOOR - 0.045, (BACK + FRONT) / 2], '#3a3f40')
  plain.box([1.3, 0.012, BACK - FRONT - 0.5], [-0.1, FLOOR + 0.002, (BACK + FRONT) / 2 + 0.05], '#22272b')
  for (const x of [-0.7, 0.7]) plain.box([0.16, 0.12, 10.6], [x, 0.08, 0.5], '#1c1f21')
  for (const side of [-1, 1]) painted.box([0.13, CEILING - FLOOR, 0.13], [side * (W - 0.07), (CEILING + FLOOR) / 2, BACK - 0.35], paintwork, [side < 0 ? 0.05 : -0.04, 0, side * 0.03])
  plain.box([1.5, 0.15, 0.11], [-0.95, 0.1, BACK + 0.12], '#8f989b', [0, 0.18, -0.05])
  // The back door, lying on the deck as a ramp
  painted.box([1.25, 0.05, 0.85], [0.15, 0.115, BACK + 0.36], paintwork, [0.27, 0.05, 0])
  for (const x of [-0.28, 0.02, 0.32, 0.58]) plain.box([0.035, 0.02, 0.75], [x, 0.147, BACK + 0.36], '#2b2f31', [0.27, 0.05, 0])

  // Wheels: flat, except one that is gone and replaced by cinder blocks
  const wheel = (x: number, y: number, z: number, turn: [number, number, number], flat: number) => {
    plain.add(new TorusGeometry(0.29, 0.125, 12, 26), '#15161a', { at: [x, y, z], turn: [0, Math.PI / 2 + turn[1], turn[2]], size: [1, flat, 1.05] })
    plain.add(new CylinderGeometry(0.2, 0.2, 0.13, 16), '#7c6a58', { at: [x, y, z], turn: [0, turn[1], Math.PI / 2 + turn[2]] })
    plain.add(new CylinderGeometry(0.07, 0.07, 0.18, 8), '#b7bfc2', { at: [x, y, z], turn: [0, turn[1], Math.PI / 2 + turn[2]] })
  }
  wheel(-1.5, 0.35, NOSE + 0.58, [0, 0.2, 0], 0.86); wheel(1.5, 0.35, NOSE + 0.58, [0, 0.2, 0], 0.86)
  wheel(W - 0.13, 0.35, 3.6, [0, 0, 0], 0.84); wheel(-W - 0.28, 0.4, 1.2, [0, 0.05, -0.27], 1)
  for (const [x, y, turn] of [[-W + 0.11, 0.09, 0.1], [-W + 0.09, 0.27, -0.15]]) plain.box([0.36, 0.17, 0.24], [x, y, 3.6], '#8c8f8d', [0, turn, 0])

  // Patches bolted over the worst of it
  for (const [z, y, w, h, turn, color] of [[0.35, 0.72, 0.62, 0.42, 0.07, '#7f8f92'], [-3.0, 0.55, 0.42, 0.5, -0.1, '#8a5a3c'], [4.6, 0.68, 0.4, 0.34, 0.2, '#66757a']] as const) {
    const x = -W - 0.03 + dent(-1, y, z)
    plain.box([0.025, h, w], [x, y, z], color, [turn, 0, 0])
    for (const a of [-1, 1]) for (const b of [-1, 1]) plain.box([0.02, 0.035, 0.035], [x - 0.018, y + a * (h / 2 - 0.05), z + b * (w / 2 - 0.05)], '#cfd6d8', [turn, 0, 0])
  }
  // Bent mirror, and glass swept off the ramp
  plain.box([0.4, 0.03, 0.03], [-W - 0.15, 1.75, FRONT + 0.1], '#2b2f31', [0, 0.4, 0.5])
  plain.box([0.05, 0.3, 0.18], [-W - 0.32, 1.72, FRONT + 0.02], '#2b2f31', [0.3, 0.4, 0.2])
  for (let k = 0; k < 26; k++) {
    const g = new BufferGeometry(), x = -W - 0.6 + hash(k, 80) * 0.6, z = 2 + hash(k, 81) * 4.6, s = 0.03 + hash(k, 82) * 0.06
    g.setAttribute('position', new Float32BufferAttribute([x, 0.012, z, x + s, 0.012, z + s * 0.4, x + s * 0.2, 0.03, z + s], 3)); g.computeVertexNormals()
    glass.add(g, '#d5f2f5')
  }
  return { painted: painted.merge(), plain: plain.merge(), glass: glass.merge(), clear: clear.merge() }
}

/** Streaks, chips and grime that are multiplied over the paint. */
export function grimeTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, 512, 512)
  for (let patch = 0; patch < 46; patch++) {
    const x = hash(patch, 1, 90) * 512, y = hash(patch, 2, 90) * 512, spread = 10 + hash(patch, 3, 90) ** 2 * 58, burnt = patch % 5 === 0
    // Each patch is a cluster of small soft blots, which gives it a crusty outline instead of a round one
    for (let blot = 0; blot < 34; blot++) {
      const turn = hash(blot, patch, 92) * Math.PI * 2, away = Math.sqrt(hash(blot, patch, 93)) * spread, r = 2 + hash(blot, patch, 94) * spread * 0.3
      const bx = x + Math.cos(turn) * away * 1.5, by = y + Math.sin(turn) * away * 0.8
      // Drawn on every side of the tile, so it repeats without seams
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        if (bx + dx < -r || bx + dx > 512 + r || by + dy < -r || by + dy > 512 + r) continue
        const fade = pen.createRadialGradient(bx + dx, by + dy, 0, bx + dx, by + dy, r)
        fade.addColorStop(0, burnt ? 'rgba(74,66,60,0.3)' : 'rgba(136,80,44,0.34)'); fade.addColorStop(0.7, burnt ? 'rgba(90,80,72,0.2)' : 'rgba(150,94,54,0.24)'); fade.addColorStop(1, 'rgba(160,110,70,0)')
        pen.fillStyle = fade; pen.fillRect(bx + dx - r, by + dy - r, r * 2, r * 2)
      }
    }
  }
  for (let i = 0; i < 150; i++) {
    pen.strokeStyle = i % 2 ? 'rgba(70,40,24,0.35)' : 'rgba(30,28,28,0.25)'; pen.lineWidth = 0.6 + hash(i, 4, 91) * 1.6
    const x = hash(i, 1, 91) * 512, y = hash(i, 2, 91) * 512
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (hash(i, 5, 91) - 0.5) * 26, y + 12 + hash(i, 3, 91) * 70); pen.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
