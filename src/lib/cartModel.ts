import { CylinderGeometry, ExtrudeGeometry, Shape, TorusGeometry, TubeGeometry, CatmullRomCurve3, Euler, Vector3, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit } from './cargoKit'
import { CART } from './cartMath'

/** What it is made of. Somebody ordered it from the future, and then left it out in the rain. Since then it has been mended, mostly with other carts. */
const SHELL = '#a9a898', TRIM = '#2a2825', DARK = '#121110', SEAT = '#3a332c', ORANGE = '#a8522a', STEEL = '#6d6862', /** Off a different one */ DONOR = '#4f6a5c', DOOR = '#8c7a3a', TAPE = '#9da2a4', RUST = '#6e3a1e', FOAM = '#c9ac5c', BARE = '#77736b'
export const LIT = '#5cf2ff', TAIL = '#ff3a3a', AMBER = '#ffb23e'
type P = [number, number, number]
const soft = (size: P, r = 0.05): BufferGeometry => new RoundedBoxGeometry(...size, 3, Math.min(r, ...size.map(s => s / 2 - 0.001)))
/** A shape seen from the left, nose to the left, stretched across it. Given as [how far back, how high]. */
const slab = (points: readonly (readonly [number, number])[], wide: number, bevel = 0.03): BufferGeometry => {
  const side = new Shape(); points.forEach(([z, y], i) => i ? side.lineTo(z, y) : side.moveTo(z, y)); side.closePath()
  return new ExtrudeGeometry(side, { depth: wide - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(wide - bevel * 2) / 2).rotateY(-Math.PI / 2)
}
const line = (points: readonly P[], thick: number, sides = 6) => new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p)), false, 'catmullrom', 0.3), points.length * 6, thick, sides)
const X = CART.wide / 2, Z = CART.long / 2
export const WHEELS: readonly { x: number; z: number; steers: boolean }[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ x: x * (X - 0.13), z: z * CART.base / 2, steers: z < 0 }))
export const WHEEL = 0.31

/** Everything that has been done to it since. None of it by anybody who was paid. */
function mended(solid: Kit, glow: Kit) {
  const tape = (at: P, turn: P, long: number, wide = 0.055) => solid.box([long, 0.004, wide], TAPE, at, turn), patch = (at: P, turn: P, w: number, d: number, tint: string) => { solid.box([w, 0.008, d], tint, at, turn); for (const a of [-1, 1]) for (const b of [-1, 1]) { const o = new Vector3(a * (w / 2 - 0.018), 0.006, b * (d / 2 - 0.018)).applyEuler(new Euler(...turn)); solid.shape(new CylinderGeometry(0.008, 0.008, 0.006, 6), BARE, [at[0] + o.x, at[1] + o.y, at[2] + o.z], turn) } }
  // The bonnet, which is a sheet of something with corners bolted over a hole, and then taped
  const slope = -0.5; patch([-0.27, 0.765, -0.8], [slope * 1.14, 0.08, 0], 0.3, 0.26, RUST); patch([0.3, 0.688, -0.99], [slope, -0.13, 0.02], 0.24, 0.2, DONOR); tape([0.12, 0.71, -0.93], [slope, 0.7, 0], 0.5); tape([0.16, 0.717, -0.92], [slope, -0.6, 0], 0.42); tape([-0.33, 0.58, -1.18], [slope + 0.04, 0.2, 0], 0.3)
  // The eye that does not work, held in with a cross
  solid.shape(soft([0.36, 0.1, 0.03], 0.012), '#26292a', [0.44, 0.52, -Z + 0.02], [0, -0.16, 0.16]); for (const r of [0.75, -0.6]) solid.box([0.3, 0.036, 0.004], TAPE, [0.44, 0.52, -Z - 0.003], [0, -0.16, r])
  // A bumper made out of a scaffold pole and hope
  solid.tube([0.032, 0.032, 1.36], RUST, [0.02, 0.36, -Z - 0.045], [0, 0.03, Math.PI / 2 + 0.045], 10); for (const x of [-0.42, 0.4]) solid.box([0.05, 0.05, 0.14], BARE, [x, 0.36, -Z + 0.02]); for (const x of [-0.42, 0.4]) for (let i = 0; i < 3; i++) solid.shape(new TorusGeometry(0.036, 0.007, 5, 12), i % 2 ? '#3d6f8e' : '#b0a78e', [x + (i - 1) * 0.014, 0.36 - x * 0.045, -Z - 0.045], [0, Math.PI / 2, 0])
  // Wires, which used to be behind something
  for (const [i, tint] of ['#a8281e', '#c8a040', '#2c5a8a', '#3a7a46'].entries()) solid.shape(line([[0.14 + i * 0.05, 0.92, -0.5], [0.1 + i * 0.07, 0.8 - i * 0.03, -0.43], [0.2 + i * 0.05, 0.64, -0.46 + i * 0.012], [0.1 + i * 0.09, 0.45, -0.52]], 0.007, 5), tint, [0, 0, 0]); solid.shape(line([[0.52, 0.9, -0.5], [0.57, 0.78, -0.42], [0.53, 0.72, -0.38]], 0.007, 5), '#a8281e', [0, 0, 0]); glow.box([0.012, 0.012, 0.012], '#ffd27a', [0.53, 0.715, -0.378])
  // A battery off a lorry, strapped down in the passenger's way, with somebody's jump leads on it
  solid.shape(soft([0.3, 0.17, 0.18], 0.012), '#1b1d22', [0.36, 0.5, -0.4]).box([0.31, 0.012, 0.04], '#c8762a', [0.36, 0.592, -0.4], [0, 0.05, 0]); for (const [x, tint] of [[0.27, '#a8281e'], [0.45, '#15161a']] as const) solid.tube([0.013, 0.015, 0.03], BARE, [x, 0.6, -0.43], [0, 0, 0], 8).shape(line([[x, 0.615, -0.43], [x * 0.6, 0.68, -0.36], [0.02, 0.44, -0.4], [0, 0.42, 0.2]], 0.011, 6), tint, [0, 0, 0])
  // Seats that have been sat in by worse than you
  for (const [x, y, z, w, d, turn] of [[-0.3, 0.609, -0.02, 0.12, 0.09, 0.4], [0.42, 0.748, 0.78, 0.17, 0.12, -0.3], [0.31, 0.609, -0.15, 0.08, 0.13, 0.9]] as const) solid.shape(soft([w, 0.03, d], 0.013), FOAM, [x, y, z], [0, turn, 0]); solid.shape(soft([0.1, 0.17, 0.03], 0.013), FOAM, [0.3, 0.9, 0.137], [0.16, 0, 0.3]).shape(soft([0.14, 0.09, 0.03], 0.013), FOAM, [-0.42, 1.08, 1.035], [0.16, 0, -0.2]); tape([0.36, 0.609, -0.1], [0, 0.5, 0], 0.42); tape([-0.36, 0.749, 0.86], [0, -0.35, 0], 0.46); tape([-0.36, 0.606, 0.1], [0, 0.1, 0], 0.47)
  // A spring that has had enough
  solid.shape(line(Array.from({ length: 22 }, (_, i): P => [-0.3 + Math.sin(i * 1.1) * 0.022 + i * 0.0016, 0.61 + i * 0.006, -0.02 + Math.cos(i * 1.1) * 0.022]), 0.0035, 4), STEEL, [0, 0, 0])
  // Out of the back: two pipes that do not match, and a crate of whatever fell off last time
  solid.shape(line([[-0.34, 0.42, 1.1], [-0.36, 0.38, Z + 0.02], [-0.37, 0.5, Z + 0.1], [-0.37, 0.98, Z + 0.09], [-0.4, 1.07, Z + 0.13]], 0.036, 10), RUST, [0, 0, 0]).shape(line([[0.36, 0.4, 1.1], [0.37, 0.34, Z + 0.04], [0.42, 0.31, Z + 0.13]], 0.044, 10), BARE, [0, 0, 0]); for (const y of [0.6, 0.86]) solid.shape(new TorusGeometry(0.04, 0.008, 5, 14), STEEL, [-0.37, y, Z + 0.095], [Math.PI / 2, 0, 0])
  const C: P = [0.12, 0.88, 1.2]; for (const s of [-1, 1]) { for (const y of [0, 0.09, 0.18]) solid.box([0.44, 0.045, 0.014], '#8a3a2c', [C[0], C[1] + y, C[2] + s * 0.14], [0, 0, s * 0.01]).box([0.014, 0.045, 0.28], '#8a3a2c', [C[0] + s * 0.215, C[1] + y, C[2]]); for (const t of [-1, 1]) solid.box([0.03, 0.24, 0.03], '#8a3a2c', [C[0] + s * 0.205, C[1] + 0.09, C[2] + t * 0.13]) } solid.box([0.42, 0.012, 0.27], '#5c281e', [C[0], C[1] - 0.02, C[2]])
  solid.tube([0.05, 0.05, 0.22], '#3f5f4c', [C[0] - 0.12, C[1] + 0.12, C[2]], [0.2, 0, 0.12], 12).tube([0.016, 0.016, 0.42], RUST, [C[0] + 0.06, C[1] + 0.16, C[2] + 0.02], [0.3, 0, -0.5], 8).shape(new TorusGeometry(0.075, 0.018, 6, 16), DARK, [C[0] + 0.12, C[1] + 0.06, C[2] - 0.03], [1.2, 0.3, 0]).shape(soft([0.13, 0.1, 0.09], 0.02), DOOR, [C[0] + 0.02, C[1] + 0.04, C[2] - 0.06], [0.2, 0.5, 0])
  // String. There is always string.
  for (const z of [1.1, 1.3]) solid.shape(line([[-0.16, 0.8, z], [-0.12, 1.12, z], [0.12, 1.15, z + 0.01], [0.36, 1.12, z], [0.4, 0.8, z]], 0.007, 5), '#b0a78e', [0, 0, 0])
  // The sill on the good side has been hit, and pulled out again with a hook
  patch([X - 0.008, 0.45, -0.24], [0, 0, -Math.PI / 2], 0.1, 0.3, BARE); tape([X - 0.004, 0.37, 0.24], [0.3, 0, -Math.PI / 2], 0.05, 0.36); patch([-X + 0.008, 0.42, -0.16], [0, 0, Math.PI / 2], 0.14, 0.26, RUST)
  // An aerial. It is a coat hanger.
  solid.shape(line([[-0.5, 0.7, -0.7], [-0.53, 1.02, -0.66], [-0.5, 1.2, -0.7]], 0.004, 4), STEEL, [0, 0, 0]).shape(line([[-0.5, 1.2, -0.7], [-0.58, 1.28, -0.7], [-0.5, 1.36, -0.7], [-0.42, 1.28, -0.7], [-0.5, 1.2, -0.7]], 0.004, 4), STEEL, [0, 0, 0])
}
/** The whole of it but the wheels and whatever the driver has hold of */
export function cartBody() {
  const solid = new Kit(), glow = new Kit()
  // A flat battery, and a floor to put your feet on, for whoever has any
  solid.shape(soft([X * 2 - 0.34, 0.13, Z * 2 - 0.3], 0.05), DARK, [0, 0.3, 0]).shape(soft([X * 2 - 0.3, 0.05, 1.9], 0.02), TRIM, [0, 0.385, 0.12])
  // The nose: one piece, folded down to a point
  solid.shape(slab([[-Z + 0.03, 0.36], [-Z + 0.05, 0.47], [-Z + 0.42, 0.66], [-0.72, 0.8], [-0.56, 0.8], [-0.56, 0.32], [-Z + 0.2, 0.3]], 0.92), SHELL, [0, 0, 0], [0, 0, 0.018])
    .shape(slab([[-Z + 0.12, 0.535], [-Z + 0.44, 0.692], [-0.74, 0.828], [-0.62, 0.82], [-0.62, 0.72], [-Z + 0.3, 0.5]], 0.34, 0.015), ORANGE, [0, 0, 0])
    .shape(slab([[-0.7, 0.8], [-0.6, 0.98], [-0.52, 0.98], [-0.48, 0.74], [-0.56, 0.62]], 1.16, 0.02), TRIM, [0, 0, 0])
  // Over each wheel, and the sill between them, low enough to fall out over
  for (const s of [-1, 1]) {
    solid.shape(slab([[-Z + 0.08, 0.4], [-Z + 0.14, 0.58], [-Z + 0.36, 0.72], [-0.62, 0.72], [-0.44, 0.56], [-0.42, 0.5], [-0.5, 0.5], [-0.62, 0.64], [-Z + 0.4, 0.65], [-Z + 0.2, 0.52]], 0.24), SHELL, [s * (X - 0.13), 0, 0])
      .shape(slab([[0.4, 0.5], [0.52, 0.66], [0.66, 0.76], [1.06, 0.78], [Z - 0.06, 0.66], [Z - 0.02, 0.42], [Z - 0.1, 0.42], [Z - 0.16, 0.6], [1.02, 0.67], [0.7, 0.66], [0.52, 0.5]], 0.24), s > 0 ? DONOR : SHELL, [s * (X - 0.13), s > 0 ? 0.012 : 0, 0], [0, 0, s > 0 ? -0.05 : 0])
      .shape(slab([[-0.5, 0.28], [-0.46, 0.5], [0.44, 0.5], [0.5, 0.28]], 0.17), s < 0 ? DOOR : SHELL, [s * (X - 0.1), 0, 0]).shape(soft([0.06, 0.07, s > 0 ? 0.86 : 0.4], 0.03), ORANGE, [s * (X - 0.05), 0.4, s > 0 ? 0 : 0.22], [s > 0 ? 0 : 0.05, 0, 0])
    // Half of the strip lights still work, and one of its eyes. A cross one.
    if (s > 0) glow.shape(line([[s * (X - 0.02), 0.34, -0.42], [s * (X - 0.01), 0.34, -0.2], [s * (X - 0.01), 0.34, 0.02]], 0.012), LIT, [0, 0, 0])
    if (s < 0) glow.shape(line([[s * 0.2, 0.47, -Z + 0.005], [s * 0.4, 0.5, -Z + 0.015], [s * (X - 0.06), 0.57, -Z + 0.11]], 0.021), '#f4fdff', [0, 0, 0]); solid.shape(line([[s * 0.17, 0.5, -Z + 0.02], [s * 0.4, 0.535, -Z + 0.03], [s * (X - 0.05), 0.61, -Z + 0.13]], 0.022), DARK, [0, 0, 0])
    if (s > 0) glow.shape(line([[s * (X - 0.03), 0.62, Z - 0.03], [s * 0.42, 0.66, Z + 0.012], [s * 0.2, 0.66, Z + 0.014]], 0.019), TAIL, [0, 0, 0])
    // Something to hang on to
    solid.shape(line([[s * (X - 0.09), 0.72, 0.62], [s * (X - 0.03), 0.94, 0.66], [s * (X - 0.03), 0.95, 1], [s * (X - 0.09), 0.74, 1.08]], 0.022, 8), STEEL, [0, 0, 0])
  }
  // The back of it, with the motors in
  solid.shape(slab([[1.02, 0.36], [1.02, 0.86], [Z - 0.08, 0.8], [Z, 0.62], [Z - 0.02, 0.36]], 0.96), SHELL, [0, 0, 0]).shape(soft([0.7, 0.16, 0.05], 0.02), DARK, [0, 0.5, Z + 0.005])
  for (let i = -2; i <= 2; i++) solid.box([0.018, 0.12, 0.03], STEEL, [i * 0.12, 0.5, Z + 0.03])
  // Seats: two, and two more a bit higher, so that everybody can see what is about to happen
  for (const x of [-0.36, 0.36]) for (const [z, y] of [[-0.06, 0.55], [0.84, 0.69]] as const) {
    solid.shape(soft([0.52, y - 0.36, 0.44], 0.05), TRIM, [x, (y + 0.36) / 2 - 0.02, z]).shape(soft([0.5, 0.11, 0.48], 0.05), SEAT, [x, y, z]).shape(soft([0.12, 0.13, 0.44], 0.05), SEAT, [x - 0.22, y + 0.03, z]).shape(soft([0.12, 0.13, 0.44], 0.05), SEAT, [x + 0.22, y + 0.03, z])
      .shape(soft([0.48, 0.56, 0.11], 0.05), SEAT, [x, y + 0.31, z + 0.25], [0.16, 0, 0]).shape(soft([0.1, 0.5, 0.15], 0.045), SEAT, [x - 0.21, y + 0.29, z + 0.22], [0.16, 0, 0]).shape(soft([0.1, 0.5, 0.15], 0.045), SEAT, [x + 0.21, y + 0.29, z + 0.22], [0.16, 0, 0])
      .shape(soft([0.26, 0.15, 0.1], 0.045), SEAT, [x, y + 0.66, z + 0.31], [0.16, 0, 0]).shape(soft([0.05, 0.44, 0.012], 0.005), ORANGE, [x, y + 0.3, z + 0.186], [0.16, 0, 0])
    if (x < 0 && z < 0) glow.shape(soft([0.14, 0.012, 0.012], 0.005), LIT, [x, y + 0.69, z + 0.262], [0.16, 0, 0])
  }
  // A hoop over the lot of them, for show
  solid.shape(line([[-X + 0.1, 0.74, 1.14], [-X + 0.13, 1.35, 1.2], [-0.42, 1.77, 1.17], [-0.05, 1.8, 1.15], [0.2, 1.66, 1.22], [0.46, 1.72, 1.2], [X - 0.1, 1.3, 1.21], [X - 0.1, 0.74, 1.14]], 0.03, 10), RUST, [0, 0, 0])
  // Two lamps off something bigger, wired to the hoop. One of them went in the same accident as the hoop did.
  for (const [x, y, on] of [[-0.3, 1.86, true], [0.28, 1.74, false]] as const) { solid.shape(new CylinderGeometry(0.085, 0.06, 0.09, 16), DARK, [x, y, 1.1], [-Math.PI / 2 - 0.1, 0, on ? 0 : 0.5]).shape(line([[x, y - 0.02, 1.13], [x + 0.03, y - 0.09, 1.17], [x - 0.02, y - 0.12, 1.18]], 0.008, 5), '#a8281e', [0, 0, 0]); if (on) glow.shape(new CylinderGeometry(0.07, 0.07, 0.006, 16), '#ffe2a0', [x, y - 0.006, 1.052], [-Math.PI / 2 - 0.1, 0, 0]); else solid.shape(new CylinderGeometry(0.07, 0.07, 0.006, 16), '#3a3d3e', [x, y - 0.006, 1.052], [-Math.PI / 2 - 0.1, 0, 0]) }
  for (const s of [-1, 1]) solid.shape(line([[s * (X - 0.13), 1.35, 1.2], [s * (X - 0.12), 1.05, 1.29], [s * (X - 0.16), 0.76, 1.3]], 0.022, 8), TRIM, [0, 0, 0])
  // The dashboard, which has one thing on it, and a windscreen that would not stop a sneeze
  solid.shape(soft([0.5, 0.2, 0.04], 0.018), DARK, [-0.34, 0.95, -0.55], [-0.5, 0, 0]).shape(soft([0.42, 0.1, 0.03], 0.012), DARK, [0.34, 0.9, -0.525], [-0.4, 0, 0])
  glow.box([0.16, 0.008, 0.012], AMBER, [0.24, 0.905, -0.505])
  mended(solid, glow)
  return { solid: solid.build(), glow: glow.build() }
}
/** What a wheel is: a tyre that has been a good many places, on whatever rim fitted. Its axle runs across. No two of them came off the same thing. */
export function cartWheel(which = 0) {
  const solid = new Kit(), glow = new Kit(), turn: P = [0, Math.PI / 2, 0], flat: P = [0, 0, Math.PI / 2]
  solid.shape(new TorusGeometry(WHEEL - 0.075, 0.075, 12, 30).scale(1, 1, 1.35), DARK, [0, 0, 0], turn).shape(new CylinderGeometry(0.17, 0.17, 0.13, 24), TRIM, [0, 0, 0], flat)
  for (let i = 0; i < 22; i++) { if ((i * 7 + which * 5) % 9 < 2) continue; const a = i / 22 * Math.PI * 2; solid.box([0.17, 0.018, 0.035], TRIM, [0, Math.cos(a) * WHEEL * 0.985, Math.sin(a) * WHEEL * 0.985], [a, 0, 0]) }
  const spokes = [5, 0, 7, 3][which % 4], rim = [SHELL, RUST, STEEL, DOOR][which % 4]; for (const s of [-1, 1]) { if (!spokes) { solid.shape(new CylinderGeometry(0.17, 0.12, 0.02, 20), rim, [s * 0.07, 0, 0], [0, 0, s * -Math.PI / 2]); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; if (i !== 2) solid.shape(new CylinderGeometry(0.011, 0.011, 0.016, 6), BARE, [s * 0.083, Math.cos(a) * 0.055, Math.sin(a) * 0.055], flat) } } for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; solid.shape(soft([0.03, 0.15, 0.05], 0.012), rim, [s * 0.066, Math.cos(a) * 0.09, Math.sin(a) * 0.09], [a, 0, 0]) } if (which % 4 === 0) glow.shape(new TorusGeometry(0.178, 0.01, 6, 30), LIT, [s * 0.075, 0, 0], turn) }
  return { solid: solid.build(), glow: which % 4 === 0 ? glow.build() : null }
}
/** Not a wheel. Wheels are for the past. Turns about its own z. */
export function cartYoke() {
  const solid = new Kit(); solid.shape(line([[-0.15, 0.09, 0], [-0.17, 0, 0], [-0.12, -0.05, 0], [0, -0.045, 0], [0.12, -0.05, 0], [0.17, 0, 0], [0.15, 0.09, 0]], 0.019, 8), TRIM, [0, 0, 0]).shape(soft([0.13, 0.08, 0.05], 0.02), DARK, [0, -0.03, 0]).tube([0.022, 0.03, 0.24], STEEL, [0, -0.03, -0.12], [Math.PI / 2, 0, 0], 10).box([0.05, 0.022, 0.006], ORANGE, [0, -0.03, 0.028])
  return solid.build()
}
