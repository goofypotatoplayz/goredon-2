import { ConeGeometry, IcosahedronGeometry, SphereGeometry } from 'three'
import { dice } from './cargoTextures'
import { TENDONS } from './jaw'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'
import { Pix } from './pixels'
import { PUMP } from './shotgun'

/**
 * GUNNER. He went over the top with everybody else, and something landed next to him. Everything under his ribs stayed where
 * it was. What came back has a lot of the shell still in it, one arm, a jaw hanging off by its tendons, and a trench gun
 * wired into the shoulder where the other arm used to be. Faces +Z, in real metres.
 */
type V = readonly [number, number, number]
const MEAT: V = [0.92, 0.42, 0.36], RAW: V = [0.72, 0.18, 0.15], FAT: V = [1.1, 0.86, 0.6], BONE: V = [1.02, 0.94, 0.78], SOOT: V = [0.2, 0.15, 0.13], WOOL: V = [0.4, 0.37, 0.26], STEEL: V = [0.5, 0.5, 0.52], BLACK: V = [0.03, 0.022, 0.022], WOOD: V = [0.62, 0.36, 0.2]
/** Strings of it, with holes, a dot at a time */
export function fleshSheet() {
  const p = new Pix(64, 64, '#c49088'), r = dice(808)
  for (let i = 0; i < 900; i++) p.dot(r() * 64, r() * 64, r() < 0.5 ? '#b27c74' : '#d6a79c')
  for (let i = 0; i < 46; i++) { const x = r() * 64, y = r() * 64, long = 8 + r() * 26, dark = r() < 0.6; for (let k = 0; k < long; k++) p.dot((x + Math.sin(k * 0.2 + i) * 1.4 + 64) % 64, (y + k) % 64, dark ? '#8a4a44' : '#e8c4b4') }
  for (let i = 0; i < 16; i++) { const x = r() * 64, y = r() * 64, size = 1 + r() * 3.4; for (let k = 0; k < size * size * 4; k++) { const a = r() * 6.3, d = Math.sqrt(r()) * size; p.dot((x + Math.cos(a) * d + 64) % 64, (y + Math.sin(a) * d + 64) % 64, d < size * 0.6 ? '#3c1614' : '#6e2c28') } }
  return p
}
const lump = (r: number, sx = 1, sy = 1, sz = 1, detail = 1) => { const s = new IcosahedronGeometry(r, detail); s.scale(sx, sy, sz); return s }
/** A splinter of shell case, thin end first, going in at `at` */
function splinter(kit: Joiner, at: V, turn: V, long: number, wide = 0.03) { const s = new ConeGeometry(wide, long, 4, 1); s.scale(1, 1, 0.42); s.translate(0, long * 0.3, 0); kit.shape('scrap', s, at, turn, STEEL); kit.shape('flesh', lump(wide * 1.5, 1.2, 0.5, 1.2, 0), at, turn, RAW) }

function head() {
  const shell = new Joiner(701), works = new Joiner(709), jaw = new Joiner(719)
  const pan = new SphereGeometry(0.135, 10, 8); pan.scale(0.96, 1.04, 1.18); shell.shape('flesh', pan, [0, 0.085, -0.02], undefined, BONE)
  shell.box('flesh', [0.225, 0.046, 0.05], [0, 0.066, 0.105], [-0.15, 0, 0], BONE).box('flesh', [0.03, 0.06, 0.045], [0, 0.03, 0.128], [0.12, 0, 0], BONE)
  for (const s of [-1, 1]) {
    shell.box('flesh', [0.036, 0.09, 0.07], [s * 0.108, 0.01, 0.082], [0, s * 0.35, s * 0.12], BONE).box('flesh', [0.085, 0.032, 0.05], [s * 0.066, -0.044, 0.108], [0, s * 0.3, s * -0.12], BONE)
    // Nothing in there at all. Not even a light.
    works.shape('plain', lump(0.041, 1, 1.05, 0.6), [s * 0.057, 0.018, 0.112], undefined, BLACK).ring('flesh', 0.043, 0.008, [s * 0.057, 0.018, 0.127], undefined, 9, RAW)
    // Where each tendon starts
    works.shape('flesh', lump(0.022, 1, 1.4, 1, 0), [s * 0.112, -0.045, 0.02], undefined, RAW)
  }
  works.shape('flesh', lump(0.02, 1, 1.4, 1, 0), [...TENDONS[1].from], undefined, RAW).box('plain', [0.026, 0.034, 0.012], [0, -0.022, 0.142], [0, 0, 0.785], BLACK)
  // The top row, what is behind where the bottom row went, and a tongue with nothing to lie on
  shell.box('flesh', [0.15, 0.03, 0.05], [0, -0.07, 0.1], undefined, BONE); for (let i = 0; i < 8; i++) if (i !== 1 && i !== 6) { const x = (i - 3.5) * 0.0185; shell.box('plain', [0.0145, 0.03, 0.012], [x, -0.095, 0.12 - Math.abs(x) * 0.3], [0, x * -3, (i % 3 - 1) * 0.1], FAT) }
  works.shape('flesh', lump(0.06, 1.2, 0.8, 1), [0, -0.1, 0.02], undefined, RAW).cord('flesh', [[0, -0.1, 0.05], [0.012, -0.14, 0.09], [0.03, -0.21, 0.085], [0.036, -0.27, 0.06]], 0.017, MEAT, 6)
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; works.between('flesh', [Math.sin(a) * 0.05, -0.1, -0.03 + Math.cos(a) * 0.04], [Math.sin(a) * 0.075, -0.35, -0.05 + Math.cos(a) * 0.06], 0.015, 5, 0.021, i % 3 ? MEAT : RAW) }
  // What is left of his face is on the left, and what is left of his helmet is on top
  shell.shape('flesh', lump(0.085, 0.45, 1.05, 0.9), [-0.1, 0.0, 0.05], [0, 0.3, 0], MEAT)
  const tin = new SphereGeometry(0.17, 12, 4, 0, Math.PI * 1.45, 0, Math.PI * 0.42); tin.scale(1, 0.72, 1.12); shell.shape('scrap', tin, [0, 0.1, -0.02], [0.05, 2.2, 0.12], WOOL); const under = tin.clone(); under.scale(0.96, 0.96, 0.96); const index = under.index!; for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 2)); index.setX(i + 2, a) } under.computeVertexNormals(); shell.shape('scrap', under, [0, 0.1, -0.02], [0.05, 2.2, 0.12], SOOT)
  splinter(works, [0.09, 0.16, 0.03], [0.4, 0, -0.9], 0.17, 0.02)
  // His jaw. It is not on the end of anything (src/lib/jaw.ts).
  for (const s of [-1, 1]) jaw.box('flesh', [0.02, 0.05, 0.03], [s * 0.1, 0.008, 0.002], [0.2, 0, 0], BONE).box('flesh', [0.018, 0.03, 0.14], [s * 0.084, -0.022, 0.066], [0.2, s * -0.3, 0], BONE).shape('flesh', lump(0.02, 1, 1.2, 1, 0), [s * 0.1, 0.03, 0], undefined, RAW)
  jaw.box('flesh', [0.12, 0.034, 0.03], [0, -0.036, 0.13], [-0.1, 0, 0], BONE).box('flesh', [0.06, 0.03, 0.02], [0, -0.056, 0.134], undefined, BONE); for (let i = 0; i < 7; i++) if (i !== 2) { const x = (i - 3) * 0.019; jaw.box('plain', [0.0145, 0.026, 0.012], [x, -0.008, 0.135 - Math.abs(x) * 0.42], [0, x * -4, 0], FAT) }
  return { shell: shell.build(), works: works.build(), jaw: jaw.build() }
}

function trunk() {
  const kit = new Joiner(727), tail = new Joiner(733), r = dice(739)
  // Chest, in slabs, with the ribs showing where the coat and everything under it has gone
  kit.shape('flesh', lump(0.3, 1.18, 0.95, 0.72, 2), [0, 0.12, -0.02], undefined, MEAT).shape('flesh', lump(0.24, 1.05, 0.95, 0.72, 2), [0.01, -0.2, -0.02], undefined, RAW)
  for (const s of [-1, 1]) kit.shape('flesh', lump(0.15, 1.15, 0.8, 0.75), [s * 0.15, 0.2, 0.12], [0, s * 0.3, s * 0.2], MEAT).shape('flesh', lump(0.16, 1.1, 0.9, 1), [s * 0.36, 0.24, -0.03], undefined, s > 0 ? MEAT : RAW)
  for (let i = 0; i < 6; i++) { const y = 0.1 - i * 0.072, w = 0.27 - i * 0.012; for (const s of i === 2 ? [-1] : [-1, 1]) kit.cord('flesh', [[s * 0.03, y, 0.222 - i * 0.006], [s * w * 0.62, y - 0.018, 0.2], [s * w, y - 0.03, 0.09], [s * w * 0.94, y + 0.01, -0.08]], 0.0165, BONE, 5) }
  kit.box('flesh', [0.05, 0.34, 0.026], [0, 0.0, 0.225], [0.03, 0, 0.02], BONE)
  // The coat, or the back and one lapel of it, webbing, and a pouch
  kit.shape('scrap', lump(0.31, 1.2, 1.1, 0.62, 1), [0, 0.04, -0.085], undefined, WOOL).box('scrap', [0.13, 0.42, 0.02], [-0.2, 0.06, 0.2], [0, -0.35, 0.16], WOOL).box('scrap', [0.09, 0.3, 0.016], [0.24, 0.0, 0.17], [0, 0.5, -0.24], WOOL)
  kit.between('scrap', [-0.26, 0.34, 0.12], [0.2, -0.26, 0.22], 0.019, 4, 0.019, [0.5, 0.36, 0.2]).box('scrap', [0.11, 0.1, 0.06], [0.14, -0.24, 0.215], [0, 0.2, 0.1], WOOL); for (let i = 0; i < 3; i++) kit.rod('scrap', [0.012, 0.012, 0.06], [0.108 + i * 0.03, -0.17, 0.225], undefined, 6, [0.9, 0.2, 0.14])
  // Everything that came with him
  for (const [at, turn, long, wide] of [[[-0.1, 0.27, 0.16], [0.9, 0.2, 0.5], 0.34, 0.034], [[0.17, 0.05, 0.19], [1.25, 0, -0.5], 0.4, 0.042], [[-0.2, -0.1, 0.14], [1.1, 0, 1.0], 0.26, 0.03], [[0.05, -0.22, 0.18], [1.5, 0, 0.1], 0.3, 0.036], [[0.24, 0.32, -0.14], [-0.7, 0, -0.6], 0.42, 0.046], [[-0.22, 0.24, -0.2], [-1.1, 0, 0.5], 0.32, 0.036], [[0.02, 0.05, -0.27], [-1.5, 0, 0.1], 0.38, 0.04]] as const) splinter(kit, at, turn, long, wide)
  // Where the rest of him was. The end of a spine, and strips.
  for (let i = 0; i < 6; i++) tail.shape('flesh', lump(0.05 - i * 0.004, 1.15, 0.62, 1, 0), [Math.sin(i * 0.7) * 0.014, 0.16 - i * 0.062, 0.1 - i * 0.006], [0, 0, i * 0.12], BONE)
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283 + r() * 0.3, long = 0.24 + r() * 0.42, x = Math.sin(a) * 0.2, z = 0.12 + Math.cos(a) * 0.12, y = 0.18; tail.cord(i % 4 === 3 ? 'scrap' : 'flesh', [[x, y, z], [x * 1.12, y - long * 0.4, z * 1.05], [x * 1.05 + (r() - 0.5) * 0.08, y - long * 0.75, z + (r() - 0.5) * 0.06], [x * 0.95 + (r() - 0.5) * 0.16, y - long, z + (r() - 0.5) * 0.1]], 0.013 + r() * 0.016, i % 4 === 3 ? WOOL : i % 3 ? RAW : MEAT, 4) }
  for (const s of [-1, 1]) tail.cord('flesh', [[s * 0.06, 0.16, 0.16], [s * 0.13, -0.06, 0.22], [s * 0.02, -0.2, 0.2], [s * 0.1, -0.36, 0.14], [s * 0.05, -0.5, 0.17]], 0.026, FAT, 6)
  return { trunk: kit.build(), tail: tail.build() }
}

function arm() {
  const upper = new Joiner(743), fore = new Joiner(751), elbow = new Joiner(757), stub = new Joiner(761), brace = new Joiner(769), knuckle = new Joiner(773)
  upper.shape('flesh', lump(0.105, 1, 3.6, 1), [0, 0.2, 0], undefined, MEAT).shape('flesh', lump(0.09, 0.95, 3.6, 1), [0.014, -0.18, 0.012], undefined, RAW).box('scrap', [0.2, 0.3, 0.2], [0, -0.32, 0], [0, 0.4, 0], WOOL)
  fore.shape('flesh', lump(0.09, 1, 4, 0.95), [0, -0.12, 0], undefined, MEAT).shape('flesh', lump(0.068, 1, 3.8, 1), [0, 0.22, 0], undefined, MEAT); for (let i = 0; i < 5; i++) fore.between('plain', [-0.05 + i * 0.02, -0.2 + i * 0.1, 0.082], [0.03 - i * 0.012, -0.08 + i * 0.1, 0.088], 0.0055, 4, 0.0055, [0.3, 0.05, 0.05])
  splinter(fore, [0.05, 0.05, -0.05], [-0.4, 0, -1.2], 0.2, 0.024)
  elbow.shape('flesh', lump(0.095, 1, 1, 1), [0, 0, 0], undefined, RAW).box('flesh', [0.05, 0.06, 0.05], [0, 0, -0.075], [0.3, 0, 0], BONE)
  // The other side: what is left of the arm, the bone out of the end of it, and what has been bolted to that
  stub.shape('flesh', lump(0.115, 1, 2.6, 1), [0, -0.3, 0], undefined, MEAT).shape('flesh', lump(0.1, 1.1, 0.8, 1.1), [0, -0.04, 0], undefined, RAW).rod('flesh', [0.03, 0.036, 0.62], [0, 0.18, 0], undefined, 6, BONE)
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; stub.cord('flesh', [[Math.sin(a) * 0.09, -0.06, Math.cos(a) * 0.09], [Math.sin(a) * 0.115, 0.06, Math.cos(a) * 0.115], [Math.sin(a) * 0.09, 0.15 + (i % 3) * 0.04, Math.cos(a) * 0.09]], 0.014, RAW, 4) }
  for (const y of [0.12, 0.3, 0.44]) stub.ring('plain', 0.045, 0.009, [0, y, 0], [Math.PI / 2, 0, 0], 8, STEEL)
  for (const s of [-1, 1]) brace.box('scrap', [0.018, 0.96, 0.04], [s * 0.044, 0, 0], undefined, STEEL).cord('plain', [[s * 0.05, -0.45, 0.02], [s * 0.085, -0.1, 0.03], [s * 0.06, 0.25, 0.03], [s * 0.04, 0.46, 0.02]], 0.01, s > 0 ? [0.3, 0.24, 0.16] : RAW, 4); for (const y of [-0.36, -0.1, 0.16, 0.4]) brace.rod('scrap', [0.012, 0.012, 0.13], [0, y, 0], [0, 0, Math.PI / 2], 5, SOOT); brace.rod('flesh', [0.022, 0.03, 0.5], [0, -0.22, 0], undefined, 6, BONE)
  knuckle.rod('scrap', [0.075, 0.075, 0.09], [0, 0, 0], [0, 0, Math.PI / 2], 8, STEEL).rod('scrap', [0.03, 0.03, 0.13], [0, 0, 0], [0, 0, Math.PI / 2], 6, SOOT)
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build(), stub: stub.build(), brace: brace.build(), knuckle: knuckle.build() }
}

/** The gun, in its own metres, pointing down -Z, with the middle of its grip where a controller is. The pump comes separately. */
export const MUZZLE: V = [0, 0.045, -0.93]
function gun() {
  const g = new Joiner(787), pump = new Joiner(797)
  g.rod('scrap', [0.021, 0.021, 0.8], [0, 0.045, -0.53], [Math.PI / 2, 0, 0], 8, STEEL).rod('scrap', [0.019, 0.019, 0.62], [0, -0.004, -0.44], [Math.PI / 2, 0, 0], 8, SOOT).rod('scrap', [0.024, 0.024, 0.03], [0, -0.004, -0.755], [Math.PI / 2, 0, 0], 8, STEEL).rod('plain', [0.015, 0.015, 0.012], [0, 0.045, -0.927], [Math.PI / 2, 0, 0], 8, BLACK)
  // A shield over the barrel, full of holes, so nobody burns his hand. He only has the one.
  g.box('scrap', [0.05, 0.008, 0.52], [0, 0.079, -0.58], undefined, SOOT); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box('plain', [0.012, 0.0095, 0.028], [s * 0.012, 0.08, -0.36 - i * 0.055], undefined, BLACK)
  for (const z of [-0.34, -0.58, -0.82]) for (const s of [-1, 1]) g.box('scrap', [0.007, 0.05, 0.016], [s * 0.026, 0.056, z], [0, 0, s * -0.12], STEEL)
  g.box('scrap', [0.052, 0.1, 0.25], [0, 0.02, -0.05], undefined, STEEL).box('plain', [0.006, 0.03, 0.1], [0.027, 0.03, -0.06], undefined, BLACK).box('scrap', [0.01, 0.014, 0.012], [0, 0.092, -0.91], undefined, [0.9, 0.7, 0.3])
  // A lug for a bayonet, and what is left of the bayonet
  g.box('scrap', [0.026, 0.03, 0.06], [0, -0.03, -0.8], undefined, SOOT); const blade = new ConeGeometry(0.02, 0.34, 4, 1); blade.scale(0.35, 1, 1); g.shape('scrap', blade, [0, -0.032, -0.99], [-Math.PI / 2, 0, 0], STEEL)
  // Where it is wired in: no stock and no trigger, only a good deal of him
  g.box('scrap', [0.06, 0.085, 0.12], [0, 0.0, 0.12], [-0.12, 0, 0], WOOD).shape('flesh', lump(0.078, 1, 1, 1.35), [0, -0.005, 0.2], undefined, RAW); for (let i = 0; i < 5; i++) g.ring('plain', 0.062 - i * 0.002, 0.0055, [0, 0.0, 0.08 + i * 0.026], [0, 0, i], 8, i % 2 ? STEEL : [0.42, 0.3, 0.18])
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.cord('flesh', [[Math.sin(a) * 0.05, Math.cos(a) * 0.05, 0.2], [Math.sin(a) * 0.058, Math.cos(a) * 0.062, 0.06], [Math.sin(a) * 0.03, 0.01 + Math.cos(a) * 0.045, -0.06 - (i % 3) * 0.05]], 0.0095, i % 2 ? RAW : MEAT, 4) }
  // The pump. The same shape all the way along, with grooves somebody has worn smooth.
  pump.rod('scrap', [0.034, 0.034, 0.17], [0, 0.041, 0], [Math.PI / 2, 0, 0], 8, WOOD); for (let i = 0; i < 6; i++) pump.ring('scrap', 0.0345, 0.004, [0, 0.041, -0.065 + i * 0.026], undefined, 8, [0.32, 0.17, 0.09]); for (const s of [-1, 1]) pump.box('scrap', [0.006, 0.01, 0.2], [s * 0.022, 0.05, 0.16], undefined, STEEL)
  return { gun: g.build(), pump: pump.build() }
}

/** The one he has. Big, and most of the skin is somebody else's. */
export const STUBBY = [{ x: -0.09, z: -0.08, turn: 0.24, size: 0.95 }, { x: -0.032, z: -0.11, turn: 0.07, size: 1.12 }, { x: 0.032, z: -0.11, turn: -0.07, size: 1.15 }, { x: 0.088, z: -0.082, turn: -0.24, size: 1.02 }] as const
function hand() {
  const palm = new Joiner(809), finger = new Joiner(811), claw = new Joiner(821)
  palm.shape('flesh', lump(0.1, 1.05, 0.42, 1.08), [0, 0, -0.01], undefined, MEAT).shape('flesh', lump(0.06, 1.1, 0.9, 1.2), [0, 0, 0.08], undefined, MEAT).shape('flesh', lump(0.045, 1, 0.7, 1.2), [0.075, -0.012, 0.03], undefined, RAW)
  for (const { x, z } of STUBBY) palm.shape('flesh', lump(0.024, 1, 0.9, 1, 0), [x, 0.016, z + 0.008], undefined, BONE); for (const y of [0.05, 0.085, 0.12]) palm.ring('scrap', 0.066, 0.012, [0, 0, y], undefined, 9, [0.92, 0.86, 0.7])
  splinter(palm, [-0.02, 0.03, 0.0], [0.5, 0, 0.3], 0.13, 0.018)
  finger.shape('flesh', lump(0.024, 1, 0.92, 3.2), [0, 0, -0.074], undefined, MEAT).shape('flesh', lump(0.022, 1.05, 1, 1, 0), [0, 0.003, -0.15], undefined, RAW)
  claw.shape('flesh', lump(0.021, 1, 0.9, 2.4), [0, 0, -0.045], undefined, MEAT); const nail = new ConeGeometry(0.013, 0.07, 4, 1); nail.rotateX(-Math.PI / 2); nail.scale(1, 0.6, 1); claw.shape('plain', nail, [0, 0.007, -0.115], [-0.15, 0, 0], [0.34, 0.27, 0.17])
  return { palm: palm.build(), finger: finger.build(), claw: claw.build() }
}
type GunnerPart = MonsterPart | 'gun' | 'pump' | 'stub' | 'brace' | 'knuckle'
let built: Record<GunnerPart, Parts> | null = null
export const gunnerParts = () => built ??= { ...head(), ...trunk(), ...arm(), ...gun(), ...hand() }
export { PUMP }
