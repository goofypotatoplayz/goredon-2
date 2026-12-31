import { CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit } from './cargoKit'
import { PITCH, PLANS, RISE, type VehicleKind } from './colossalBricks'
import { GARAGE, PLANS_BOARD, TOASTER, TOWER, TOWER_PARTS, FANS, STICKS } from './extraRoom'

/**
 * WHAT THE ONES THAT GO LOOK LIKE. The body is whatever colour it came out in; everything bolted to that is what it is, and the bits that turn
 * are on their own. All from the middle of the brick, with the front towards -z.
 */
type P = [number, number, number]
const WHITE = '#ffffff', IRON = '#30363a', STEEL = '#b4bdc2', BLACK = '#1b1d1f', RED = '#d3261a', soft = (w: number, h: number, d: number, r = 0.005): BufferGeometry => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4))
const LAID: P = [0, 0, Math.PI / 2], AHEAD: P = [Math.PI / 2, 0, 0]
/** The key: where it is on the driver's seat, how far back it leans, and how big a thing it is to hit */
export const KEY = { at: [0.05, 0.02, -0.093] as const, lean: 0.75, r: 0.0145 } as const
/** Where each of the bits that move goes round, from the middle of its brick */
export const HUB = { tyre: [0, 0.078 - RISE, 0], blades: [0, 0.178 - RISE, 0], barrel: [0, RISE * 0.42, 0], flame: [0, 0, PITCH + 0.03] } as const satisfies Record<string, readonly [number, number, number]>
export const TYRE = 0.078
/** The coloured part. Studs are put on it by whoever does that for all the others. */
export function vehicleBody(kit: Kit, kind: VehicleKind, w: number, h: number, d: number) {
  const low = -h / 2
  if (kind === 'driver' || kind === 'seat') {
    const back = kind === 'driver' ? 0.0696 : 0.0556, z = d / 2 - back / 2; kit.shape(soft(w, 0.05, d), WHITE, [0, low + 0.025, 0]).shape(soft(w, h - 0.045, back), WHITE, [0, low + 0.045 + (h - 0.045) / 2, z]); for (const s of [-1, 1]) kit.shape(soft(0.014, 0.034, d - back - (kind === 'driver' ? 0.03 : 0.004), 0.004), WHITE, [s * (w / 2 - 0.007), low + 0.062, -back / 2 + (kind === 'driver' ? 0.014 : 0)])
    if (kind === 'driver') kit.shape(soft(w, 0.056, 0.034), WHITE, [0, low + 0.074, -d / 2 + 0.017])
  } else if (kind === 'wheel') { kit.shape(soft(w, 0.034, d), WHITE, [0, h / 2 - 0.017, 0]); for (const s of [-1, 1]) kit.shape(soft(0.0095, 0.108, 0.042, 0.003), WHITE, [s * (w / 2 - 0.005), low + 0.112, 0]).shape(soft(0.0095, 0.03, 0.1, 0.003), WHITE, [s * (w / 2 - 0.005), h / 2 - 0.036, 0]) }
  else if (kind === 'tnt') for (const y of [low + 0.009, h / 2 - 0.009]) kit.shape(soft(w, 0.018, d, 0.003), WHITE, [0, y, 0])
  else kit.shape(soft(w, RISE - 0.0012, d), WHITE, [0, low + RISE / 2, 0])
}
/** What is bolted onto it, and never moves */
export function vehicleFittings(kind: VehicleKind): BufferGeometry {
  const kit = new Kit(), { wide, deep, tall } = PLANS[kind], w = wide * PITCH, d = deep * PITCH, h = tall * RISE, low = -h / 2
  if (kind === 'driver' || kind === 'seat') {
    const z = kind === 'driver' ? 0.0485 : 0.023, long = kind === 'driver' ? 0.12 : 0.09; kit.shape(soft(w - 0.036, 0.012, long, 0.005), '#3b2f2b', [0, low + 0.054, z - long / 2 - 0.004]).shape(soft(w - 0.03, 0.1, 0.012, 0.005), '#3b2f2b', [0, low + 0.116, z - 0.003], [-0.03, 0, 0]); for (let i = -1; i <= 1; i++) kit.box([w - 0.05, 0.0012, 0.0016], '#5a4a44', [0, low + 0.0605, z - 0.03 - (i + 1) * 0.03])
    for (const s of [-1, 1]) kit.box([0.0075, 0.108, 0.0016], '#c9502a', [s * 0.026, low + 0.117, z - 0.0105], [-0.03, 0, s * 0.12]); kit.box([0.013, 0.01, 0.004], STEEL, [0, low + 0.07, z - 0.013])
    if (kind === 'driver') {
      kit.shape(soft(w - 0.02, 0.006, 0.024, 0.002), IRON, [0, low + 0.104, -d / 2 + 0.018]); kit.tube([0.0042, 0.0052, 0.05], IRON, [-0.02, low + 0.115, -0.092], [0.85, 0, 0], 12); kit.shape(new TorusGeometry(0.0235, 0.0036, 10, 30), BLACK, [-0.02, low + 0.132, -0.074], [0.85 - Math.PI / 2, 0, 0]); for (const a of [0, 2.1, 4.2]) kit.box([0.0035, 0.023, 0.002], IRON, [-0.02 + Math.sin(a) * 0.0115, low + 0.132 + Math.cos(a) * 0.0115 * Math.cos(0.85 - Math.PI / 2), -0.074 + Math.cos(a) * 0.0115 * Math.sin(0.85 - Math.PI / 2)], [0.85 - Math.PI / 2, 0, -a])
      const [x, y, z0] = KEY.at; kit.shape(soft(0.04, 0.03, 0.03, 0.004), '#e6c22e', [x, y - 0.013, z0 - 0.008], [KEY.lean, 0, 0]); for (let i = 0; i < 4; i++) kit.box([0.0408, 0.003, 0.005], BLACK, [x, y - 0.013 + (i - 1.5) * 0.0075 * Math.sin(KEY.lean), z0 - 0.008 + 0.0145], [KEY.lean, 0, 0.5]); for (const s of [-1, 1]) kit.ball(0.008, '#fff4c4', [s * 0.05, low + 0.072, -d / 2 - 0.0005])
    }
  } else if (kind === 'wheel') { for (const s of [-1, 1]) kit.tube([0.014, 0.014, 0.005], STEEL, [s * (w / 2 + 0.0005), HUB.tyre[1], 0], LAID, 6) }
  else if (kind === 'rotor') { const y = low + RISE; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box([0.002, 0.036, 0.012], IRON, [s * (w / 2), low + 0.05, (i - 1.5) * 0.026], [s * 0.2, 0, 0]); kit.shape(new CylinderGeometry(0.036, 0.052, 0.026, 26), IRON, [0, y + 0.012, 0]).tube([0.0105, 0.013, 0.07], STEEL, [0, y + 0.05, 0], undefined, 14); for (const a of [0, 2.1, 4.2]) kit.tube([0.0024, 0.0024, 0.05], STEEL, [Math.sin(a) * 0.022, y + 0.045, Math.cos(a) * 0.022], undefined, 6) }
  else if (kind === 'jet') {
    kit.shape(new LatheGeometry([[0.046, -0.03], [0.055, -0.018], [0.062, 0.006], [0.056, 0.03], [0.05, 0.03], [0.048, 0]].map(([x, y]) => new Vector2(x, y)), 28), STEEL, [0, -0.002, d / 2 + 0.014], AHEAD).tube([0.047, 0.047, 0.004], '#5b1405', [0, -0.002, d / 2 + 0.003], AHEAD, 26).ring(0.052, 0.0045, IRON, [0, -0.002, d / 2 + 0.003])
    kit.ring(0.04, 0.006, STEEL, [0, -0.002, -d / 2 - 0.001]).tube([0.036, 0.036, 0.003], BLACK, [0, -0.002, -d / 2 + 0.0002], AHEAD, 24); for (let i = 0; i < 8; i++) kit.box([0.007, 0.032, 0.0016], '#7c868b', [Math.sin(i * Math.PI / 4) * 0.018, -0.002 + Math.cos(i * Math.PI / 4) * 0.018, -d / 2 - 0.0016], [0, 0.4, -i * Math.PI / 4]); kit.ball(0.008, RED, [0, -0.002, -d / 2 - 0.001])
  } else if (kind === 'turret') { kit.shape(new CylinderGeometry(0.056, 0.064, 0.014, 28), IRON, [0, low + RISE + 0.006, 0]); for (let i = 0; i < 10; i++) kit.ball(0.0035, STEEL, [Math.sin(i * 0.628) * 0.0585, low + RISE + 0.011, Math.cos(i * 0.628) * 0.0585]) }
  else {
    for (let i = 0; i < 8; i++) for (const z of [-0.019, 0.019]) { const x = (i - 3.5) * 0.0385; kit.tube([0.0182, 0.0182, h - 0.03], i % 2 ? '#c8241a' : '#de3a26', [x, 0, z], undefined, 14) } for (const f of [-1, 1]) { kit.shape(soft(0.15, 0.04, 0.004, 0.002), '#f3e8cc', [0, 0, f * 0.0385]); const bar = (x: number, y: number, wide: number, high: number, lean = 0) => kit.box([wide, high, 0.0022], BLACK, [f * x, y, f * 0.0408], [0, 0, f * lean]); for (const x of [-0.045, 0.045]) { bar(x, 0.011, 0.031, 0.007); bar(x, -0.003, 0.0075, 0.028) } bar(-0.0125, 0, 0.007, 0.029); bar(0.0125, 0, 0.007, 0.029); bar(0, 0, 0.007, 0.034, -f * 0.68 * f) }
    kit.box([0.012, 0.05, 0.0805], IRON, [-0.105, 0, 0]).box([0.012, 0.05, 0.0805], IRON, [0.105, 0, 0])
  }
  return kit.build()
}
export type VehiclePart = 'tyre' | 'blades' | 'barrel' | 'cap' | 'flame'
export function vehicleParts(): Record<VehiclePart, BufferGeometry> {
  const tyre = new Kit(), R = TYRE; tyre.shape(new LatheGeometry([[0.045, -0.025], [R - 0.012, -0.026], [R - 0.003, -0.02], [R, -0.01], [R, 0.01], [R - 0.003, 0.02], [R - 0.012, 0.026], [0.045, 0.025]].map(([x, y]) => new Vector2(x, y)), 36), '#23252a', [0, 0, 0], LAID); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; for (const s of [-1, 1]) tyre.box([0.02, 0.0055, 0.008], '#17191c', [s * 0.012, Math.cos(a + s * 0.08) * R, Math.sin(a + s * 0.08) * R], [a + s * 0.08, 0, 0]) }
  tyre.tube([0.046, 0.046, 0.034], '#e9e4d6', [0, 0, 0], LAID, 28); for (const s of [-1, 1]) { tyre.shape(new TorusGeometry(0.045, 0.0035, 8, 30), STEEL, [s * 0.0195, 0, 0], [0, Math.PI / 2, 0]).tube([0.012, 0.015, 0.008], RED, [s * 0.019, 0, 0], [0, 0, -s * Math.PI / 2], 16); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; tyre.tube([0.0085, 0.0085, 0.002], '#2a2d30', [s * 0.0175, Math.cos(a) * 0.029, Math.sin(a) * 0.029], LAID, 14) } }
  const blades = new Kit(); blades.tube([0.017, 0.02, 0.016], RED, [0, 0, 0], undefined, 18); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); blades.shape(soft(0.036, 0.0045, 0.225, 0.002), '#2c3236', [s * 0.128, 0.001, c * 0.128], [0, a, 0.13]).shape(soft(0.037, 0.0048, 0.034, 0.002), '#f2c32c', [s * 0.236, 0.0012, c * 0.236], [0, a, 0.13]) }
  const barrel = new Kit(); barrel.shape(new SphereGeometry(0.04, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), '#e8842c', [0, -0.008, 0]).tube([0.017, 0.019, 0.075], IRON, [0, 0.008, -0.058], AHEAD, 18).tube([0.02, 0.02, 0.016], '#ff7a1f', [0, 0.008, -0.098], AHEAD, 18).tube([0.0125, 0.0125, 0.0172], BLACK, [0, 0.008, -0.0985], AHEAD, 14).shape(soft(0.026, 0.02, 0.04, 0.004), '#ffd23c', [0, 0.036, 0.004]); for (let i = 0; i < 3; i++) barrel.tube([0.0045, 0.0045, 0.028], '#ff5a1c', [(i - 1) * 0.0085, 0.047, 0.002], AHEAD, 8)
  const cap = new Kit(); cap.tube([KEY.r - 0.002, KEY.r, 0.009], WHITE, [0, 0, 0], undefined, 24).shape(new TorusGeometry(KEY.r + 0.0015, 0.0022, 8, 28), '#4a4a4a', [0, -0.003, 0], AHEAD)
  // A long point, hot at the near end, and pointing backwards
  const flame = new Kit(), cone = (r: number, long: number, colour: string) => flame.shape(new CylinderGeometry(0.0004, r, long, 18, 1, true), colour, [0, 0, long / 2], AHEAD); cone(0.044, 0.2, '#ff6a14'); cone(0.03, 0.14, '#ffc23a'); cone(0.018, 0.085, '#e8f4ff')
  return { tyre: tyre.build(), blades: blades.build(), barrel: barrel.build(), cap: cap.build(), flame: flame.build() }
}
/** Which of those is on which of them */
export const PART_OF: Partial<Record<VehicleKind, VehiclePart>> = { driver: 'cap', wheel: 'tyre', rotor: 'blades', turret: 'barrel', jet: 'flame' }

// ---- The machine they come out of ----------------------------------------------------------------------
/** A garage door, a ramp, and somebody's idea of a petrol pump. From the middle of its feet, facing +z. */
export function garageShape(): { solid: BufferGeometry; glow: BufferGeometry } {
  const kit = new Kit(), glow = new Kit(), w = GARAGE.hx * 2, d = GARAGE.hz * 2, F = d / 2, T = GARAGE.top; kit.shape(soft(w, T - 0.1, d, 0.02), '#2f6f8f', [0, T / 2 - 0.03, 0]).shape(soft(w + 0.04, 0.07, d + 0.05, 0.015), '#f1ead8', [0, T - 0.045, 0.01]).shape(soft(w + 0.03, 0.06, d + 0.03, 0.01), IRON, [0, 0.03, 0])
  kit.shape(soft(w - 0.1, 0.54, 0.02, 0.012), '#214f67', [0, 0.755, F + 0.008]); for (let i = 0; i < 15; i++) kit.box([0.06, 0.05, 0.006], i % 2 ? BLACK : '#f2c32c', [(i - 7) * 0.0605 * 2 * 0.95, 0.46, F + 0.004], [0, 0, 0.35]); for (const s of [-1, 1]) for (const y of [0.52, 0.98]) kit.ball(0.013, STEEL, [s * (w / 2 - 0.035), y, F + 0.008])
  // The way out: slats, rolled half of the way up, and a slope down to the board
  kit.box([0.62, 0.32, 0.02], '#0d1012', [0, 0.27, F + 0.001]); for (let i = 0; i < 4; i++) kit.shape(soft(0.62, 0.032, 0.018, 0.006), i % 2 ? '#c4ccd0' : '#aab3b8', [0, 0.418 - i * 0.034, F + 0.012]); for (const s of [-1, 1]) kit.shape(soft(0.05, 0.38, 0.06, 0.008), '#f1ead8', [s * 0.335, 0.25, F + 0.01]); kit.shape(soft(0.7, 0.03, 0.36, 0.006), '#8f989c', [0, 0.215, GARAGE.tray[2] - GARAGE.z], [0.1, 0, 0]); for (const s of [-1, 1]) kit.shape(soft(0.03, 0.24, 0.34, 0.006), '#214f67', [s * 0.33, 0.12, GARAGE.tray[2] - GARAGE.z]); for (let i = 0; i < 6; i++) kit.tube([0.011, 0.011, 0.6], STEEL, [0, 0.238 - (i - 2.5) * 0.0055, GARAGE.tray[2] - GARAGE.z + (i - 2.5) * 0.055], LAID, 10)
  // One of everything it makes, on the roof, in case anybody cannot read
  kit.stand(-0.6, 0, 0.5, T + 0.11); kit.shape(new TorusGeometry(0.085, 0.04, 14, 30), '#23252a', [0, 0.035, 0]).tube([0.052, 0.052, 0.05], '#e9e4d6', [0, 0.035, 0], AHEAD, 22).ball(0.022, RED, [0, 0.035, 0.024]); kit.stand(0.58, 0, 0.2, T - 0.01); kit.tube([0.05, 0.06, 0.05], IRON, [0, 0.025, 0], undefined, 16).tube([0.075, 0.075, 0.2], '#d3261a', [0, 0.15, 0], undefined, 24).ball(0.075, '#d3261a', [0, 0.25, 0]).tube([0.012, 0.012, 0.1], STEEL, [0, 0.36, 0], undefined, 8); kit.stand(0, 0)
  glow.shape(soft(w - 0.3, 0.016, 0.01, 0.004), '#ffe08a', [0, T - 0.045, F + 0.036]); for (const s of [-1, 1]) glow.ball(0.022, '#ff8a2a', [s * 0.335, 0.465, F + 0.034]); glow.box([0.56, 0.006, 0.006], '#ffd9a0', [0, 0.115, F + 0.014])
  return { solid: kit.build(), glow: glow.build() }
}
/** Blue paper, rolled down the front of a post. From the middle of its feet, facing +z. */
export function plansShape(): BufferGeometry {
  const kit = new Kit(), w = PLANS_BOARD.hz * 2, d = PLANS_BOARD.hx * 2, T = PLANS_BOARD.top; kit.shape(soft(w, T - 0.06, d - 0.03, 0.012), '#e9e2d2', [0, T / 2 + 0.01, -0.01]).shape(soft(w - 0.05, T - 0.26, 0.012, 0.004), '#1f4f9c', [0, T / 2 + 0.02, d / 2 - 0.02]).tube([0.024, 0.024, w + 0.03], '#8a5a32', [0, T - 0.03, d / 2 - 0.03], LAID, 16).tube([0.018, 0.018, w + 0.02], '#8a5a32', [0, 0.13, d / 2 - 0.022], LAID, 16).shape(soft(w + 0.04, 0.05, d + 0.05, 0.008), IRON, [0, 0.025, 0]); for (let i = 1; i < 10; i++) kit.box([w - 0.06, 0.001, 0.001], '#4f7fc6', [0, 0.14 + i * 0.112, d / 2 - 0.0135]); for (let i = -3; i <= 3; i++) kit.box([0.001, T - 0.28, 0.001], '#4f7fc6', [i * 0.075, T / 2 + 0.02, d / 2 - 0.0135]); return kit.build()
}

// ---- The toaster ---------------------------------------------------------------------------------------
/** Chrome, two slots, a dial nobody has ever turned, and a flight of stairs made of what comes out of it */
export function toasterShape(): { chrome: BufferGeometry; plain: BufferGeometry; coils: BufferGeometry; bread: BufferGeometry } {
  const { hx, hz, top, slots, wide, long } = TOASTER, chrome = new Kit(), plain = new Kit(), coils = new Kit(), bread = new Kit(), C = '#e4e8ea', high = top - 0.02
  for (const s of [-1, 1]) chrome.shape(soft(hx - slots[1] - wide, high, hz * 2, 0.012), C, [s * (slots[1] + wide + (hx - slots[1] - wide) / 2), 0.02 + high / 2, 0]).shape(soft(hx * 2 - 0.01, high, hz - long, 0.012), C, [0, 0.02 + high / 2, s * (hz + long) / 2]); chrome.shape(soft((slots[1] - wide) * 2, high, long * 2 + 0.01, 0.006), C, [0, 0.02 + high / 2, 0])
  for (const s of [-1, 1]) { plain.shape(soft(0.02, 0.05, hz * 2 + 0.015, 0.008), '#2a2320', [s * hx, 0.045, 0]).shape(soft(hx * 2 + 0.02, 0.05, 0.02, 0.008), '#2a2320', [0, 0.045, s * hz]); for (const z of [-1, 1]) plain.tube([0.016, 0.02, 0.022], BLACK, [s * (hx - 0.04), 0.011, z * (hz - 0.05)], undefined, 14) } plain.box([hx * 2 - 0.02, 0.012, hz * 2 - 0.02], '#1a1512', [0, 0.1, 0])
  plain.box([0.014, 0.17, 0.004], BLACK, [0, 0.17, hz + 0.0005]).shape(soft(0.02, 0.09, 0.008, 0.003), '#2a2320', [0.09, 0.15, hz + 0.003]).tube([0.026, 0.028, 0.014], '#2a2320', [-0.1, 0.13, hz + 0.006], AHEAD, 26).box([0.004, 0.02, 0.003], '#f1ead8', [-0.1, 0.143, hz + 0.0135]); for (let i = 0; i < 7; i++) plain.box([0.002, 0.007, 0.001], IRON, [-0.1 + Math.sin(i * 0.7 - 2.1) * 0.038, 0.13 + Math.cos(i * 0.7 - 2.1) * 0.038, hz + 0.0008], [0, 0, 2.1 - i * 0.7])
  for (const x of slots) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) coils.tube([0.0022, 0.0022, long * 2 - 0.02], WHITE, [x + s * (wide - 0.004), 0.13 + i * 0.03, 0], AHEAD, 6)
  // One slice, lying on its side in there, with the crusts on
  slice(bread, 0, 0, 0, wide - 0.004, TOASTER.thick, long - 0.006); return { chrome: chrome.build(), plain: plain.build(), coils: coils.build(), bread: bread.build() }
}
function slice(kit: Kit, x: number, y: number, z: number, hx: number, thick: number, hz: number, turn = 0) { kit.shape(soft(hx * 2, thick, hz * 2, 0.01), '#a8662c', [x, y, z], [0, turn, 0]).shape(soft(hx * 2 - 0.014, thick + 0.0016, hz * 2 - 0.014, 0.008), '#e8c183', [x, y, z], [0, turn, 0]) }
export function toastStairs(): BufferGeometry { const kit = new Kit(); for (let i = 0; i < 7; i++) { const top = 0.055 + i * 0.034, z = -0.31 + i * 0.056; for (let y = top; y > 0.004; y -= 0.024) { const k = Math.round((top - y) / 0.024), thick = Math.min(0.0232, y); const x = (k * 7 + i * 3) % 5 * 0.0016 - 0.003, turn = ((k + i) % 3 - 1) * 0.03; if (k < 2) slice(kit, x, y - thick / 2, z, 0.082, thick, 0.0275, k ? turn : 0); else kit.box([0.164, thick - 0.001, 0.055], k % 2 ? '#a8662c' : '#c08a4c', [x, y - thick / 2, z], [0, turn, 0]) } } return kit.build() }

// ---- The PC --------------------------------------------------------------------------------------------
/** From the middle of its floor. Everything that lights up is left out, for whoever knows what colour it is today. */
export function towerShape(): { solid: BufferGeometry; glass: BufferGeometry; strips: BufferGeometry; blades: BufferGeometry } {
  const { x: X, z: Z, hx, hz, top: T, wall: W, door, high, hole } = TOWER, kit = new Kit(), glass = new Kit(), strips = new Kit(), blades = new Kit(), CASE = '#202429', at = (s: { x: number; z: number; bottom: number; top: number }): P => [s.x - X, (s.bottom + s.top) / 2, s.z - Z], size = (s: { hx: number; hz: number; bottom: number; top: number }): P => [s.hx * 2, s.top - s.bottom, s.hz * 2]
  kit.box([hx * 2, 0.022, hz * 2], CASE, [0, 0.011, 0]).box([W, T, hz * 2], CASE, [hx - W / 2, T / 2, 0]).box([hx * 2, T, W], CASE, [0, T / 2, -hz + W / 2]).box([hx * 2, T, W], CASE, [0, T / 2, hz - W / 2])
  kit.box([hole.x - hole.half + hx, W, hz * 2], CASE, [(hole.x - hole.half - hx) / 2, T - W / 2, 0]).box([hx - hole.x - hole.half, W, hz * 2], CASE, [(hole.x + hole.half + hx) / 2, T - W / 2, 0]).box([hole.half * 2, W, hole.z - hole.half + hz], CASE, [hole.x, T - W / 2, (hole.z - hole.half - hz) / 2]).box([hole.half * 2, W, hz - hole.z - hole.half], CASE, [hole.x, T - W / 2, (hole.z + hole.half + hz) / 2])
  // The board everything is plugged into, and the lines on it that go to nothing in particular
  kit.box([0.01, 0.92, 1.0], '#12303a', [hx - W - 0.006, 0.74, -0.04]); let n = 7; const luck = () => (n = n * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const up = luck() < 0.5, long = 0.04 + luck() * 0.16; kit.box([0.002, up ? long : 0.003, up ? 0.003 : long], i % 3 ? '#2c7480' : '#d8b65a', [hx - W - 0.012, 0.36 + luck() * 0.78, -0.48 + luck() * 0.9]) } for (let i = 0; i < 22; i++) { const s = 0.012 + luck() * 0.03; kit.shape(soft(0.012 + luck() * 0.02, s, s, 0.002), i % 4 ? '#1a1d20' : '#b9c1c6', [hx - W - 0.018, 0.36 + luck() * 0.76, -0.48 + luck() * 0.88]) }
  const { power, card, cooler, drive, pump } = TOWER_PARTS; kit.shape(soft(...size(power), 0.008), '#2b3036', at(power)); kit.shape(soft(0.16, 0.05, 0.003, 0.001), '#e8b21c', [power.x - X - 0.03, 0.14, power.z - Z + power.hz + 0.001]); for (let i = 0; i < 12; i++) kit.box([0.004, 0.003, 0.32], '#14171a', [power.x - X - 0.2 + i * 0.034, power.top + 0.0005, power.z - Z]); kit.shape(soft(...size(card), 0.012), '#3a4149', at(card)); for (let i = 0; i < 22; i++) kit.box([card.hx * 2 - 0.03, 0.03, 0.004], '#99a4ab', [card.x - X, card.bottom - 0.014, card.z - Z - card.hz + 0.03 + i * 0.031]); kit.shape(soft(card.hx * 2 + 0.004, 0.012, 0.07, 0.004), '#c8281c', [card.x - X, card.bottom + 0.032, card.z - Z + card.hz - 0.06])
  kit.shape(soft(...size(cooler), 0.01), '#343b42', at(cooler)); for (let i = 0; i < 9; i++) kit.box([cooler.hx * 2 - 0.05, 0.006, cooler.hz * 2 - 0.05], '#b9c3c9', [cooler.x - X, cooler.bottom - 0.012 - i * 0.014, cooler.z - Z]); for (const s of [-1, 0, 1]) kit.tube([0.009, 0.009, 0.2], '#c87a3a', [cooler.x - X + s * 0.05, cooler.bottom - 0.08, cooler.z - Z + 0.05], undefined, 10)
  kit.shape(soft(...size(drive), 0.006), '#8d979d', at(drive)); for (let i = 0; i < 4; i++) kit.box([0.142, 0.004, 0.242], '#1d2226', [drive.x - X, 0.08 + i * 0.06, drive.z - Z]); kit.shape(new CylinderGeometry(pump.hx, pump.hx, 0.06, 30), '#2b3036', at(pump)); for (const s of STICKS) kit.shape(soft(...size(s), 0.004), '#d9dee2', at(s))
  // Cables. Somebody meant to tidy these up.
  for (const [a, b, c, tint] of [[-0.05, 0.3, 0.2, '#d3261a'], [0.02, 0.36, 0.24, '#f2c32c'], [0.1, 0.28, 0.27, '#2b2f33']] as const) kit.shape(new TorusGeometry(0.16, 0.012, 8, 24, Math.PI * 0.9), tint, [0.16, b, a * 0.5 - 0.1], [0, Math.PI / 2 + c, 0.4])
  for (const f of FANS) { kit.shape(new TorusGeometry(f.r, 0.013, 10, 40), '#15181b', [f.x, f.y - 0.008, f.z], AHEAD); for (const a of [0, 1.57]) kit.box([f.r * 2, 0.006, 0.012], '#15181b', [f.x, f.y - 0.024, f.z], [0, a + 0.4, 0]); strips.shape(new TorusGeometry(f.r - 0.004, 0.0045, 8, 44), WHITE, [f.x, f.y + 0.004, f.z], AHEAD) }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.shape(soft(0.05, 0.03, 0.09, 0.008), BLACK, [s * (hx - 0.05), -0.0001, (i - 1.5) * 0.36])
  glass.box([0.006, T - 0.02, hz * 2 - door - 0.01], '#bcd6e4', [-hx + 0.006, T / 2, -door / 2]).box([0.006, T - high, door], '#bcd6e4', [-hx + 0.006, high + (T - high) / 2, hz - door / 2]); kit.box([0.012, 0.012, door], STEEL, [-hx + 0.006, high, hz - door / 2]).box([0.012, high, 0.012], STEEL, [-hx + 0.006, high / 2, hz - door])
  strips.box([0.01, 0.008, hz * 2 - 0.06], WHITE, [hx - W - 0.012, T - 0.04, 0]).box([hx * 2 - 0.1, 0.008, 0.008], WHITE, [0, T - 0.04, hz - W - 0.006]).box([0.008, T - 0.12, 0.008], WHITE, [-hx + 0.03, T / 2, hz - W - 0.008]).box([0.008, 0.006, 0.7], WHITE, [card.x - X - card.hx - 0.003, card.bottom + 0.03, card.z - Z]); for (const s of STICKS) strips.shape(soft(0.064, 0.02, 0.0186, 0.004), WHITE, [s.x - X, s.top + 0.008, s.z - Z]); strips.shape(new TorusGeometry(0.05, 0.005, 8, 36), WHITE, [pump.x - X, pump.top + 0.002, pump.z - Z], AHEAD)
  // Nine blades, a unit across, leaning the way that goes up
  blades.tube([0.26, 0.28, 0.1], '#22272b', [0, 0, 0], undefined, 22); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; blades.shape(soft(0.3, 0.03, 0.66, 0.012), '#586168', [Math.sin(a) * 0.58, 0, Math.cos(a) * 0.58], [0, a, 0.5]) } return { solid: kit.build(), glass: glass.build(), strips: strips.build(), blades: blades.build() }
}
/** A drawing pin, from where it is held, with the point going away */
export function tackShape(): BufferGeometry { const kit = new Kit(); kit.shape(new LatheGeometry([[0.0001, 0.0042], [0.0045, 0.0042], [0.0056, 0.003], [0.0036, 0.0012], [0.003, -0.0018], [0.0046, -0.0034], [0.0046, -0.0042], [0.0001, -0.0042]].map(([x, y]) => new Vector2(x, y)).reverse(), 22), '#e0402c', [0, 0, 0], [Math.PI / 2, 0, 0]).tube([0.0006, 0.00008, 0.017], '#dfe6ea', [0, 0, -0.0125], [-Math.PI / 2, 0, 0], 8); return kit.build() }
export function tinShape(): BufferGeometry { const kit = new Kit(), C = '#c9ced1'; kit.tube([0.032, 0.032, 0.024], '#2f6f8f', [0, 0.012, 0], undefined, 28).shape(new TorusGeometry(0.0315, 0.0014, 6, 30), C, [0, 0.0245, 0], AHEAD).tube([0.0318, 0.0318, 0.002], C, [0, 0.001, 0], undefined, 28); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = Math.sqrt(i / 11) * 0.025, tint = ['#e0402c', '#f2c32c', '#3a8fd0', '#58a84a', '#f1ead8'][i % 5]; kit.shape(new CylinderGeometry(0.0044, 0.0052, 0.003, 12), tint, [Math.sin(a) * r, 0.026 + (i % 3) * 0.0012, Math.cos(a) * r], [(i % 4 - 1.5) * 0.2, 0, (i % 3 - 1) * 0.24]) } return kit.build() }
