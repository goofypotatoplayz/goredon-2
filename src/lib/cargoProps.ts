import { PlaneGeometry } from 'three'
import { area, AREAS, areaAt, at, GROWN, LOCKER, LOCKERS, PLASMA, PROPS, GARAGE_DOOR, SAFE_DOOR, WALLS, type Prop, type Spot } from './cargoLayout'
import { Kit } from './cargoKit'
import { BODIES, type Body } from './cargoStory'
import { dice } from './cargoTextures'
import { gore } from './fleshTone'

const STEEL = '#85816f', DARK = '#33322b', BLACK = '#161713', YELLOW = '#b98f2b', RUST = '#7a4a2c'

/** Paints one piece of furniture. `solid` gets lit surfaces, `glow` screens and lamps. Local +Z is its front. */
function furnish(p: Prop, solid: Kit, glow: Kit, random: () => number) {
  const { w, d, h } = p
  switch (p.kind) {
    case 'rack': {
      solid.box([w, h, d], BLACK, [0, h / 2, 0])
      const bays = 2
      for (let bay = 0; bay < bays; bay++) for (let row = 0; row < 8; row++) {
        const x = (bay - 0.5) * w / bays, y = 0.22 + row * 0.28
        if (random() < 0.12) continue
        solid.box([w / bays - 0.08, 0.22, 0.05], random() < 0.5 ? '#45443a' : '#535145', [x, y, d / 2 + 0.01], [0, 0, random() < 0.1 ? 0.12 : 0])
        for (let light = 0; light < 4; light++) if (random() < 0.45) glow.box([0.025, 0.025, 0.01], random() < 0.25 ? '#ff3b30' : random() < 0.6 ? '#e0a64a' : '#cfd6b0', [x - 0.3 + light * 0.06, y + 0.04, d / 2 + 0.045])
      }
      solid.box([w + 0.04, 0.06, d + 0.04], STEEL, [0, h, 0])
      break
    }
    case 'chair':
      solid.tube([0.3, 0.36, 0.08], DARK, [0, 0.04, 0]).tube([0.07, 0.07, 0.42], STEEL, [0, 0.25, 0]).box([0.62, 0.14, 0.6], '#3b2f2a', [0, 0.5, 0]).box([0.62, 0.82, 0.13], '#3b2f2a', [0, 0.94, -0.28], [-0.12, 0, 0])
        .box([0.1, 0.08, 0.5], STEEL, [-0.36, 0.7, 0]).box([0.1, 0.08, 0.5], STEEL, [0.36, 0.7, 0])
      glow.box([0.06, 0.015, 0.16], '#e0a64a', [0.36, 0.745, 0.12])
      break
    case 'console':
      solid.box([w, h * 0.72, d * 0.8], DARK, [0, h * 0.36, 0]).box([w + 0.06, 0.08, d], STEEL, [0, h * 0.76, 0.04], [0.32, 0, 0])
      for (let i = 0; i < Math.floor(w / 0.42); i++) {
        const x = -w / 2 + 0.3 + i * 0.42
        if (random() < 0.7) glow.box([0.3, 0.012, 0.2], random() < 0.3 ? '#ff5b3d' : '#c98f35', [x, h * 0.8 + 0.015, 0.05], [0.32, 0, 0])
        solid.box([0.05, 0.05, 0.05], YELLOW, [x - 0.1, h * 0.75, 0.3])
      }
      solid.box([w * 0.7, 0.5, 0.06], BLACK, [0, h + 0.22, -d * 0.3], [-0.15, 0, 0]); glow.box([w * 0.3, 0.36, 0.01], '#3d3420', [-w * 0.16, h + 0.22, -d * 0.3 + 0.045], [-0.15, 0, 0])
      break
    case 'table':
      solid.box([w, 0.07, d], STEEL, [0, h, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) solid.box([0.07, h, 0.07], DARK, [x * (w / 2 - 0.08), h / 2, z * (d / 2 - 0.08)])
      if (p.bare) { solid.box([w - 0.1, 0.02, d - 0.1], '#4b3a34', [0, h + 0.045, 0]).box([w, 0.05, 0.03], YELLOW, [0, h - 0.01, d / 2]).box([w - 0.3, 0.05, d - 0.2], DARK, [0, h * 0.35, 0]); break }
      glow.box([0.5, 0.01, 0.34], '#5c4a22', [-0.25, h + 0.045, 0]); solid.tube([0.05, 0.045, 0.11], '#b7c0c5', [0.5, h + 0.09, 0.2])
      break
    case 'turret':
      // The seat and breech stand inside; the twin barrels reach out through the hull into space
      solid.tube([0.62, 0.72, 0.35], DARK, [0, 0.175, 0]).box([0.7, 0.5, 0.9], STEEL, [0, 0.85, 0.35]).box([0.5, 0.12, 0.5], '#3b2f2a', [0, 0.55, -0.42]).box([0.5, 0.6, 0.1], '#3b2f2a', [0, 0.85, -0.66], [-0.15, 0, 0])
      for (const x of [-0.17, 0.17]) solid.tube([0.075, 0.09, 3.4], BLACK, [x, 1, 2.2], [Math.PI / 2, 0, 0], 12).tube([0.12, 0.12, 0.35], STEEL, [x, 1, 3.8], [Math.PI / 2, 0, 0], 12)
      solid.shape(new Kit().ball(0.85, STEEL, [0, 0, 0]).build(), '#6b6858', [0, 0.95, 1.55])
      glow.box([0.34, 0.2, 0.01], '#ff5b3d', [0, 1.2, -0.12], [-0.4, 0, 0])
      break
    case 'crate':
      solid.box([w, h, d], RUST, [0, h / 2, 0])
      for (const x of [-1, 1]) for (const z of [-1, 1]) solid.box([0.09, h + 0.03, 0.09], DARK, [x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.02)])
      solid.box([w + 0.03, 0.08, d + 0.03], DARK, [0, h - 0.05, 0]).box([w * 0.5, 0.16, d + 0.02], YELLOW, [0, h * 0.52, 0])
      break
    case 'container': {
      // Local +Z is the end with the doors. Each was opened differently.
      const paint = ['#a9462f', '#8f7b39', '#58684f'][Math.floor(random() * 3)]
      solid.box([w, 0.16, d], DARK, [0, 0.08, 0]).box([w, 0.12, d], paint, [0, h - 0.06, 0]).box([w, h, 0.1], paint, [0, h / 2, -d / 2 + 0.05]).box([w - 0.2, h - 0.2, 0.04], '#0b0c0a', [0, h / 2, d / 2 - 0.5])
      for (const x of [-1, 1]) { solid.box([0.09, h - 0.1, d], paint, [x * (w / 2 - 0.045), h / 2, 0]); for (let i = 0; i < 9; i++) solid.box([0.05, h - 0.3, d / 20], paint, [x * (w / 2 + 0.01), h / 2, (i / 8 - 0.5) * (d - 0.3)]); for (const z of [-1, 1]) solid.box([0.14, h, 0.14], DARK, [x * (w / 2 - 0.05), h / 2, z * (d / 2 - 0.05)]) }
      // One door hangs open, the other was folded outwards from the inside
      solid.box([w / 2, h - 0.25, 0.07], paint, [-w / 2 - w * 0.22, h / 2, d / 2 + 0.12], [0, 0.35, 0]).box([w / 2 - 0.1, h * 0.5, 0.07], paint, [w * 0.27, h * 0.76, d / 2 + 0.16], [-0.5, 0.2, 0.05]).box([w / 2 - 0.15, h * 0.4, 0.07], paint, [w * 0.29, h * 0.22, d / 2 + 0.22], [0.75, -0.25, -0.1])
      for (let i = 0; i < 9; i++) solid.box([0.05 + random() * 0.22, 0.03, 0.05 + random() * 0.3], random() < 0.5 ? paint : '#8c7a55', [(random() - 0.5) * w, 0.02, d / 2 + 0.2 + random() * 0.9], [0, random() * 3, 0])
      for (let i = 0; i < 5; i++) solid.box([w * 0.7 * random() + 0.2, 0.03, 0.05], '#8c7a55', [(random() - 0.5) * 0.6, 0.18 + i * 0.03, d / 2 - 0.3], [0, (random() - 0.5) * 1.4, 0.1])
      break
    }
    case 'treadmill':
      solid.box([w, 0.2, d], DARK, [0, 0.1, 0]).box([w * 0.66, 0.02, d * 0.9], BLACK, [0, 0.21, 0])
      for (const x of [-1, 1]) solid.tube([0.035, 0.035, 1.1], STEEL, [x * (w / 2 - 0.08), 0.7, d / 2 - 0.2], [0.12, 0, 0], 8).tube([0.03, 0.03, 0.8], STEEL, [x * (w / 2 - 0.08), 0.95, d / 2 - 0.6], [Math.PI / 2, 0, 0], 8)
      solid.box([w * 0.8, 0.32, 0.08], BLACK, [0, 1.22, d / 2 - 0.12], [-0.4, 0, 0]); if (random() < 0.7) glow.box([w * 0.45, 0.16, 0.01], '#ff5b3d', [0, 1.24, d / 2 - 0.17], [-0.4, 0, 0])
      break
    case 'bench':
      solid.box([w * 0.7, 0.12, d], '#5a2320', [0, h, 0]).box([0.1, h, 0.1], STEEL, [0, h / 2, d * 0.35]).box([0.1, h, 0.1], STEEL, [0, h / 2, -d * 0.35])
      for (const x of [-1, 1]) solid.tube([0.03, 0.03, 1.05], STEEL, [x * 0.33, 0.52, -d * 0.38], undefined, 8)
      solid.tube([0.022, 0.022, 1.7], '#aab4ba', [0, 1.02, -d * 0.38], [0, 0, Math.PI / 2], 8)
      for (const x of [-1, 1]) solid.tube([0.21, 0.21, 0.07], BLACK, [x * 0.72, 1.02, -d * 0.38], [0, 0, Math.PI / 2])
      break
    case 'weights':
      for (const y of [0.3, 0.75]) { solid.box([w, 0.07, d], DARK, [0, y, 0]); for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.25 + i * (w - 0.5) / 5, r = 0.08 + i * 0.012; solid.tube([0.025, 0.025, 0.4], STEEL, [x, y + 0.14, 0], [Math.PI / 2, 0, 0], 8); for (const z of [-0.17, 0.17]) solid.tube([r, r, 0.09], BLACK, [x, y + 0.14, z], [Math.PI / 2, 0, 0], 10) } }
      for (const x of [-1, 1]) solid.box([0.07, 0.95, d], STEEL, [x * (w / 2 - 0.03), 0.47, 0])
      break
    case 'bag':
      solid.tube([w / 2, w / 2, 1.25], '#5a2320', [0, 0.62, 0]).ring(w / 2, 0.025, BLACK, [0, 0.35, 0], [Math.PI / 2, 0, 0]).ring(w / 2, 0.025, BLACK, [0, 0.9, 0], [Math.PI / 2, 0, 0]).tube([0.02, 0.02, 2.4], STEEL, [0, 2.4, 0], undefined, 6)
      break
    case 'sofa':
      solid.box([w, 0.36, d], '#4a3a2e', [0, 0.24, 0]).box([w, 0.5, 0.2], '#4a3a2e', [0, 0.58, -d / 2 + 0.1], [-0.1, 0, 0])
      for (const x of [-1, 1]) solid.box([0.2, 0.52, d], '#3b2f26', [x * (w / 2 - 0.1), 0.34, 0])
      for (const x of [-0.5, 0.5]) solid.box([w * 0.4, 0.12, d * 0.68], '#5b4837', [x * w * 0.42, 0.47, 0.08], [0, random() * 0.2 - 0.1, 0])
      break
    case 'desk':
      solid.box([w, h, d * 0.55], '#403d33', [0, h / 2, d * 0.2]).box([w + 0.1, 0.07, d + 0.1], STEEL, [0, h, 0]).box([w, 0.14, 0.04], YELLOW, [0, h * 0.55, d * 0.2 + d * 0.28])
      solid.box([0.5, 0.36, 0.04], BLACK, [-w * 0.25, h + 0.25, -0.1], [-0.1, 0.2, 0.2]); glow.box([0.42, 0.28, 0.01], '#5c4a22', [-w * 0.25, h + 0.25, -0.125], [-0.1, 0.2, 0.2])
      break
    case 'vending':
      solid.box([w, h, d], '#6e2a26', [0, h / 2, 0]).box([w * 0.62, h * 0.6, 0.03], BLACK, [-0.1, h * 0.6, d / 2 + 0.01])
      glow.box([w * 0.9, 0.16, 0.02], '#ff8b5e', [0, h - 0.12, d / 2 + 0.02]); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (random() < 0.55) solid.tube([0.04, 0.04, 0.14], ['#3f74d8', '#a8b43c', '#b5553f'][Math.floor(random() * 3)], [-0.3 + i * 0.13, h * 0.38 + j * 0.27, d / 2 + 0.05], undefined, 8)
      glow.box([0.1, 0.16, 0.01], '#e8b93c', [w * 0.36, h * 0.62, d / 2 + 0.02])
      break
    case 'shuttle':
      // Nose to the left, fins at the back, as drawn on the map
      solid.tube([0.62, 0.72, 2.7], '#a59d86', [0.35, 0.95, 0], [0, 0, Math.PI / 2], 18).cone(0.63, 1.7, '#b7ae95', [-1.8, 0.95, 0], [0, 0, Math.PI / 2], 18).tube([0.72, 0.5, 0.55], DARK, [1.95, 0.95, 0], [0, 0, Math.PI / 2], 18)
        .shape(new Kit().ball(0.46, BLACK, [0, 0, 0]).build(), '#10283a', [-0.75, 1.32, 0])
      for (const z of [-1, 1]) solid.box([1.7, 0.09, 1.25], '#837c68', [0.75, 0.82, z * 0.95], [z * 0.1, z * 0.42, 0]).box([1, 0.8, 0.08], RUST, [1.85, 1.42, z * 0.45], [z * 0.3, 0, -0.45]).tube([0.05, 0.05, 0.4], STEEL, [0.1, 0.2, z * 0.5], undefined, 8).tube([0.17, 0.17, 0.1], BLACK, [0.1, 0.13, z * 0.5], [Math.PI / 2, 0, 0], 12)
      solid.tube([0.05, 0.05, 0.4], STEEL, [-1.5, 0.3, 0], undefined, 8).tube([0.15, 0.15, 0.1], BLACK, [-1.5, 0.14, 0], [Math.PI / 2, 0, 0], 12).box([2.4, 0.03, 0.18], YELLOW, [0.3, 1.66, 0])
      glow.tube([0.38, 0.38, 0.05], '#1b5f86', [2.24, 0.95, 0], [0, 0, Math.PI / 2], 18)
      break
    case 'engine':
      solid.box([w, h * 0.72, d], '#5a5648', [0, h * 0.36, 0]).tube([0.42, 0.42, d * 0.92], STEEL, [0, h * 0.8, 0], [Math.PI / 2, 0, 0]).box([w + 0.08, 0.1, d + 0.08], DARK, [0, 0.05, 0]).box([w + 0.05, 0.09, d + 0.05], YELLOW, [0, h * 0.7, 0])
      for (let i = 0; i < 5; i++) solid.box([0.08, h * 0.5, 0.06], BLACK, [-w * 0.36 + i * w * 0.18, h * 0.36, d / 2 + 0.02])
      for (const x of [-0.3, 0.3]) solid.tube([0.11, 0.11, 2.4], RUST, [x * w, h * 0.7 + 1.2, -d * 0.3], undefined, 10)
      glow.box([0.26, 0.1, 0.02], random() < 0.5 ? '#ff5b3d' : '#ffae3d', [w * 0.3, h * 0.58, d / 2 + 0.05])
      break
    case 'cone':
      // An exhaust bell on its side in the big one; a smaller spare stands upright in the lower room
      if (w > 4) {
        solid.tube([2.55, 1.35, 1.5], '#66614f', [0.4, 2.5, 0], [0, 0, -Math.PI / 2], 30).tube([1.35, 1.5, 1.2], DARK, [-0.95, 2.5, 0], [0, 0, -Math.PI / 2], 30).tube([0.8, 0.8, 1], STEEL, [-2, 2.5, 0], [0, 0, Math.PI / 2], 20).box([2.6, 1.1, 2.6], DARK, [-0.8, 0.55, 0])
        for (const r of [1.5, 1.95, 2.4]) solid.ring(r, 0.09, STEEL, [(r - 1.5) * 1.3 - 0.2, 2.5, 0], [0, Math.PI / 2, 0])
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; solid.tube([0.09, 0.09, 1.7], RUST, [-1.6, 2.5 + Math.sin(a) * 1.15, Math.cos(a) * 1.15], [0, 0, Math.PI / 2], 8) }
        glow.ring(1.62, 0.05, '#ff8b3d', [-0.32, 2.5, 0], [0, Math.PI / 2, 0]).ring(0.86, 0.05, '#ff8b3d', [-2.3, 2.5, 0], [0, Math.PI / 2, 0])
      } else {
        solid.tube([0.55, 1.15, 1.7], '#66614f', [0, 0.95, 0], undefined, 24).tube([0.6, 0.6, 0.9], DARK, [0, 2.2, 0], undefined, 20).ring(0.86, 0.06, STEEL, [0, 0.95, 0], [Math.PI / 2, 0, 0]).ring(1.13, 0.07, STEEL, [0, 0.15, 0], [Math.PI / 2, 0, 0])
        glow.ring(0.62, 0.035, '#ff8b3d', [0, 1.85, 0], [Math.PI / 2, 0, 0])
      }
      break
    case 'gun-rack':
      solid.box([w, h, 0.12], '#2b2a22', [0, h / 2 + 0.1, -d / 2 + 0.06]).box([w, 0.12, d], DARK, [0, 0.5, 0]).box([w, 0.1, 0.1], STEEL, [0, 1.35, -0.06])
      for (const x of [-1, 1]) solid.box([0.1, h + 0.1, d], DARK, [x * (w / 2 - 0.05), h / 2 + 0.05, 0])
      glow.box([w * 0.9, 0.05, 0.05], '#e8b93c', [0, h + 0.12, -d / 2 + 0.12])
      solid.box([0.36, 0.3, 0.26], YELLOW, [0, 0.7, 0.12])
      break
    case 'cot':
      solid.box([w, 0.1, d], STEEL, [0, h - 0.12, 0]).box([w * 0.92, 0.12, d * 0.94], '#8f8a78', [0, h - 0.02, 0]).box([w * 0.7, 0.12, 0.36], '#c8c0a8', [0, h + 0.08, -d * 0.36]); for (const x of [-1, 1]) for (const z of [-1, 1]) solid.box([0.06, h - 0.1, 0.06], DARK, [x * (w / 2 - 0.06), (h - 0.1) / 2, z * (d / 2 - 0.08)])
      break
    case 'medic':
      solid.box([w, h, d], '#c9c1a8', [0, h / 2, 0]).box([w * 0.85, 0.03, 0.02], DARK, [0, h * 0.5, d / 2 + 0.005]); glow.box([0.34, 0.1, 0.01], '#e8b93c', [0, h * 0.75, d / 2 + 0.01]).box([0.1, 0.34, 0.01], '#e8b93c', [0, h * 0.75, d / 2 + 0.012])
      break
  }
}

/** One of the crew: the same round body every player has, gone quiet */
function corpse(b: Body, solid: Kit) {
  const { colour } = b, JOINT = '#3b3a33', STUMP = gore('#22356f')
  const y = b.sit ? 0.62 : 0, back = b.sit ? 0 : -Math.PI / 2 + 0.12
  // Built standing, then tipped onto its back unless it is sitting up
  const cos = Math.cos(back), sin = Math.sin(back)
  const at3 = (x: number, up: number, z: number): [number, number, number] => b.sit ? [x, y + up, z] : [x, 0.22 + up * cos - z * sin, up * sin + z * cos]
  solid.stand(b.x, b.z, b.yaw)
  solid.tube([0.22, 0.24, 0.22], colour, at3(0, 0.2, 0), [back, 0, 0]).ball(0.23, colour, at3(0, 0.31, 0)).ball(0.24, colour, at3(0, 0.09, 0)).ring(0.21, 0.035, JOINT, at3(0, 0.42, 0), [Math.PI / 2 + back, 0, 0])
  if (b.head) solid.ball(0.21, colour, at3(b.sit ? 0.05 : 0.09, 0.64, b.sit ? 0.12 : 0.02)).ball(0.055, '#11120f', at3(b.sit ? -0.02 : 0.02, 0.62, b.sit ? 0.31 : 0.21)).ball(0.055, '#11120f', at3(b.sit ? 0.14 : 0.18, 0.62, b.sit ? 0.3 : 0.2))
  else solid.tube([0.09, 0.12, 0.1], STUMP, at3(0, 0.49, 0), [back, 0, 0], 12).tube([0.02, 0.03, 0.09], '#d9d0b8', at3(0.02, 0.56, 0), [back, 0, 0], 8)
  // Arms went where they fell
  for (const [side, spread] of [[-1, 0.5], [1, 1.15]] as const) {
    const x = side * (0.28 + Math.sin(spread) * 0.17), low = 0.36 - Math.cos(spread) * 0.17
    solid.ball(0.08, JOINT, at3(side * 0.28, 0.36, 0)).tube([0.065, 0.075, 0.32], colour, at3(x, low, 0.02), [back, 0, side * spread], 10).ball(0.08, colour, at3(side * (0.28 + Math.sin(spread) * 0.4), 0.36 - Math.cos(spread) * 0.4, 0.05))
  }
}

/** Where rooms open onto hallways: the middle of each opening, its width and which way is out of the room */
export interface Doorway extends Spot { name: string; nx: number; nz: number; width: number; height: number }
export const DOORWAYS: Doorway[] = AREAS.filter(a => a.name).flatMap(room => {
  const groups = new Map<string, typeof WALLS>()
  for (const w of WALLS) {
    if (w.area !== room.id || !w.bottom) continue
    const other = areaAt((w.a.x + w.b.x) / 2 - w.nx * 0.5, (w.a.z + w.b.z) / 2 - w.nz * 0.5)
    if (other && !other.name) groups.set(other.id, [...groups.get(other.id) ?? [], w])
  }
  return [...groups.values()].map(walls => {
    const total = walls.reduce((s, w) => s + w.length, 0), mean = (f: (w: typeof WALLS[number]) => number) => walls.reduce((s, w) => s + f(w) * w.length, 0) / total
    const nx = -mean(w => w.nx), nz = -mean(w => w.nz), long = Math.hypot(nx, nz)
    return { name: room.name!, x: mean(w => (w.a.x + w.b.x) / 2), z: mean(w => (w.a.z + w.b.z) / 2), nx: nx / long, nz: nz / long, width: total, height: walls[0].bottom }
  })
})

/** Every solid thing on the ship that is not a flat wall, as one painted mesh, and everything that shines as another. */
export function buildFittings() {
  const solid = new Kit(), glow = new Kit(), random = dice(29)
  PROPS.forEach(p => { solid.stand(p.x, p.z, p.yaw, p.bottom ?? 0); glow.stand(p.x, p.z, p.yaw, p.bottom ?? 0); furnish(p, solid, glow, random) })

  LOCKERS.forEach(l => {
    solid.stand(l.x, l.z, l.yaw); glow.stand(l.x, l.z, l.yaw)
    const { width: w, depth: d, height: h } = LOCKER, front = d / 2
    solid.box([w, h, d - 0.06], '#57523f', [0, h / 2, -0.03]).shape(new PlaneGeometry(w - 0.1, h - 0.16), '#6c6650', [0, h / 2 + 0.02, front - 0.055]).box([w + 0.04, 0.06, d + 0.02], DARK, [0, h, 0]).box([w + 0.02, 0.08, d], BLACK, [0, 0.04, 0])
    for (let i = 0; i < 5; i++) solid.box([w * 0.6, 0.028, 0.03], BLACK, [0, h - 0.42 - i * 0.07, front - 0.045]).box([w * 0.6, 0.028, 0.03], BLACK, [0, 0.35 + i * 0.07, front - 0.045])
    solid.box([0.06, 0.26, 0.07], '#b7ae95', [w * 0.33, h * 0.5, front - 0.03])
    glow.box([0.09, 0.03, 0.02], '#e0a64a', [-w * 0.3, h - 0.18, front - 0.045])
  })

  // Posts where walls end at an opening, and a lintel over each doorway
  for (const w of WALLS) {
    if (w.bottom || w.glass) continue
    for (const end of [w.a, w.b]) {
      const joined = WALLS.some(o => o !== w && !o.bottom && o.area === w.area && [o.a, o.b].some(p => Math.hypot(p.x - end.x, p.z - end.z) < 0.03))
      if (joined) continue
      solid.stand(end.x, end.z, Math.atan2(w.nx, w.nz)).box([0.2, 3.2, 0.2], DARK, [0, 1.6, 0]).box([0.22, 0.12, 0.22], YELLOW, [0, 0.9, 0])
    }
  }
  for (const d of DOORWAYS) {
    solid.stand(d.x, d.z, Math.atan2(d.nx, d.nz)).box([d.width, 0.16, 0.34], DARK, [0, d.height - 0.06, 0]).box([2.06, 0.36, 0.06], BLACK, [0, d.height - 0.38, 0.12])
    for (const x of [-0.7, 0.7]) solid.box([0.04, 0.2, 0.04], STEEL, [x, d.height - 0.14, 0.12])
  }

  // Windows: sill, header and struts
  for (const w of WALLS) {
    if (!w.glass || w.bottom) continue
    const x = (w.a.x + w.b.x) / 2, z = (w.a.z + w.b.z) / 2, yaw = Math.atan2(w.nx, w.nz), panes = Math.max(1, Math.round(w.length / 2.1))
    solid.stand(x, z, yaw).box([w.length, 0.09, 0.3], STEEL, [0, SILL, -0.05]).box([w.length, 0.12, 0.26], DARK, [0, w.top - HEAD, -0.05])
    for (let i = 0; i <= panes; i++) solid.box([0.11, w.top - HEAD - SILL, 0.18], DARK, [-w.length / 2 + i * w.length / panes, (w.top - HEAD + SILL) / 2, -0.05])
    if (w.top > 5) solid.box([w.length, 0.08, 0.14], DARK, [0, 2.9, -0.05])
  }

  // Plasma core: a stepped base, the tank's metal ends, and pipes up into the dark
  solid.stand(PLASMA.x, PLASMA.z); glow.stand(PLASMA.x, PLASMA.z)
  solid.tube([PLASMA.base - 0.12, PLASMA.base, 0.45], '#3a454d', [0, 0.225, 0], undefined, 40).tube([PLASMA.tank + 0.22, PLASMA.tank + 0.3, 0.42], STEEL, [0, 0.62, 0], undefined, 40).tube([PLASMA.tank + 0.3, PLASMA.tank + 0.2, 0.7], DARK, [0, 5.9, 0], undefined, 40)
  glow.ring(PLASMA.tank + 0.27, 0.04, '#52f0ff', [0, 0.86, 0], [Math.PI / 2, 0, 0]).ring(PLASMA.tank + 0.27, 0.04, '#52f0ff', [0, 5.52, 0], [Math.PI / 2, 0, 0]).ring(PLASMA.base - 0.06, 0.03, '#2fa8c9', [0, 0.46, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; solid.tube([0.09, 0.09, 4.8], DARK, [Math.cos(a) * (PLASMA.tank + 0.12), 3.2, Math.sin(a) * (PLASMA.tank + 0.12)], undefined, 8) }
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; solid.tube([0.22, 0.22, PLASMA.radius - PLASMA.tank], RUST, [Math.cos(a) * (PLASMA.radius + PLASMA.tank) / 2, 6.35, Math.sin(a) * (PLASMA.radius + PLASMA.tank) / 2], [0, -a, Math.PI / 2], 10) }
  // Three rods, as drawn
  for (const [x, height, depth] of [[-0.75, 3.7, 0], [0, 2.7, 0.15], [0.75, 4, 0]]) glow.box([0.42, height, 0.42], '#c9fbff', [x, 0.8 + height / 2, depth])

  // Fuel pipes down the length of the lower thruster room
  for (const px of [1045, 1132]) { const from = at(px, 1655), to = at(px, 1870); solid.stand(from.x, (from.z + to.z) / 2); solid.tube([0.24, 0.24, to.z - from.z], RUST, [0, 3.6, 0], [Math.PI / 2, 0, 0], 12); for (let i = 0; i < 5; i++) solid.ring(0.27, 0.05, STEEL, [0, 3.6, (i / 4 - 0.5) * (to.z - from.z - 0.5)]) }

  // The gate into the safe zone
  for (const gate of [SAFE_DOOR, GARAGE_DOOR]) {
    solid.stand(gate.x, gate.z); glow.stand(gate.x, gate.z)
    for (const x of [-1, 1]) { solid.box([0.18, 3.2, 0.3], '#6a5620', [x * (gate.width / 2 - 0.08), 1.6, 0]); glow.box([0.03, 2.9, 0.05], '#e8b93c', [x * (gate.width / 2 - 0.19), 1.5, 0]) }
    solid.box([gate.width, 0.2, 0.3], '#6a5620', [0, 3.1, 0]); glow.box([gate.width - 0.4, 0.03, 0.05], '#e8b93c', [0, 2.98, 0]).box([gate.width - 0.4, 0.012, 0.09], '#e8b93c', [0, 0.006, 0])
  }

  // The crew
  BODIES.forEach(b => corpse(b, solid))

  // Things left lying around
  for (const a of AREAS) {
    if (a.id === 'spawn' || a.id === 'garage' || GROWN.includes(a.id)) continue
    const xs = a.points.map(p => p.x), zs = a.points.map(p => p.z), low = Math.min(...xs), wide = Math.max(...xs) - low, top = Math.min(...zs), long = Math.max(...zs) - top
    for (let i = 0; i < Math.round(wide * long / 14); i++) {
      const x = low + random() * wide, z = top + random() * long
      if (areaAt(x, z) !== a) continue
      solid.stand(x, z, random() * 6)
      const kind = random()
      if (kind < 0.35) solid.box([0.3 + random() * 0.4, 0.03, 0.2 + random() * 0.3], random() < 0.5 ? STEEL : '#4c4a3d', [0, 0.02, 0], [0, 0, 0.05])
      else if (kind < 0.6) solid.tube([0.03, 0.03, 0.5 + random() * 0.7], RUST, [0, 0.03, 0], [Math.PI / 2, 0, 0], 8)
      else if (kind < 0.8) for (let k = 0; k < 5; k++) solid.box([0.05 + random() * 0.07, 0.04, 0.05 + random() * 0.05], DARK, [random() * 0.6 - 0.3, 0.02, random() * 0.6 - 0.3], [0, random() * 3, 0])
      else solid.box([0.24, 0.09, 0.16], YELLOW, [0, 0.045, 0])
    }
  }
  return { solid: solid.build(), glow: glow.build() }
}
/** Windows start this high and stop this far below the ceiling */
export const SILL = 0.32, HEAD = 0.35

// ---- Lamps -------------------------------------------------------------------------------------
export interface Lamp extends Spot { y: number; yaw: number; colour: string; power: number; /** Flickers when above 0, is out for good when power is 0 */ flicker: number; phase: number; reach: number }
/** What each room is lit with: its usual lamps, and whatever was in the stores when one of them failed. Hallways get tired green-white tubes. */
const TUBES: Record<string, readonly [string, string]> = {
  server: ['#b7cfd6', '#d6dcc0'], captain: ['#ffc98a', '#ffc98a'], gun: ['#d6dcc0', '#ff8a5c'], gym: ['#dfe6c8', '#c4d6a8'], lobby: ['#ffd9a0', '#d6dcc0'], dock: ['#ffc78c', '#e9dcb4'],
  engine: ['#ff9d4a', '#f0b468'], 'thruster-bay': ['#ff9446', '#d6dcc0'], thruster: ['#f0b468', '#ff9446'],
}
export const LAMPS: Lamp[] = (() => {
  const random = dice(61), lamps: Lamp[] = []
  for (const a of AREAS) {
    if (a.id === 'plasma') continue
    const xs = a.points.map(p => p.x), zs = a.points.map(p => p.z), low = Math.min(...xs), high = Math.max(...xs), top = Math.min(...zs), bottom = Math.max(...zs), hall = !a.name
    const spots: Spot[] = [], walls = WALLS.filter(w => w.area === a.id)
    for (let x = low + 0.25; x < high; x += 0.5) for (let z = top + 0.25; z < bottom; z += 0.5) {
      if (areaAt(x, z)?.id !== a.id) continue
      const clear = Math.min(...walls.map(w => { const t = Math.min(1, Math.max(0, ((x - w.a.x) * (w.b.x - w.a.x) + (z - w.a.z) * (w.b.z - w.a.z)) / w.length ** 2)); return Math.hypot(x - w.a.x - (w.b.x - w.a.x) * t, z - w.a.z - (w.b.z - w.a.z) * t) }))
      if (clear > (hall ? 1.05 : 1.8)) spots.push({ x, z })
    }
    const mine: Spot[] = []
    for (;;) {
      const best = spots.map(s => ({ s, far: Math.min(99, ...mine.map(m => Math.hypot(m.x - s.x, m.z - s.z))) })).sort((p, q) => q.far - p.far)[0]
      if (!best || mine.length && best.far < (hall ? 5.4 : 6)) break
      mine.push(best.s)
      if (GROWN.includes(a.id)) { if (a.id === 'flesh') lamps.push({ ...best.s, y: 2.9, yaw: 0, colour: '#ff3a22', power: 13, flicker: 0.4, phase: random() * 100, reach: 10 }); continue } // It glows by itself
      const safe = a.id === 'spawn' || a.id === 'garage' || a.id === 'hall-spawn' && best.s.z > SAFE_DOOR.z, dead = !safe && random() < 0.2, alarm = !safe && !dead && random() < 0.16
      lamps.push({ ...best.s, y: a.height - 0.05, yaw: bottom - top > high - low ? 0 : Math.PI / 2, colour: safe ? '#ffe2a8' : alarm ? '#ff4a36' : (random() < 0.62 ? TUBES[a.id]?.[0] ?? '#d6dcc0' : TUBES[a.id]?.[1] ?? '#f0b468'), power: (dead ? 0 : safe ? 20 : alarm ? 11 : 15) * (a.height > 5 ? 2 : 1), flicker: safe || dead ? 0 : random() < 0.42 ? 1 : 0.12, phase: random() * 100, reach: a.height > 5 ? 14 : 10.5 })
    }
  }
  for (const [dx, dz] of [[0, 5], [0, -5], [5, 0], [-5, 0]]) lamps.push({ x: PLASMA.x + dx, z: PLASMA.z + dz, y: 2.6, yaw: 0, colour: '#4ce3ff', power: 22, flicker: 0.12, phase: dx + dz, reach: 13 })
  return lamps
})()
export const lampLevel = (l: Lamp, t: number) => {
  if (!l.power) return 0
  const hum = 1 - l.flicker * 0.25 * (0.5 + 0.5 * Math.sin(t * 13 + l.phase))
  if (l.flicker < 0.5) return hum
  // Bad lamps cut out in bursts
  const burst = Math.sin(t * 0.7 + l.phase) + Math.sin(t * 1.93 + l.phase * 2.1)
  return burst > 0.6 ? Math.sin(t * 37 + l.phase) * Math.sin(t * 23.7) > -0.15 ? hum : 0.06 : hum
}
export const SAFE_AREA = area('spawn')
