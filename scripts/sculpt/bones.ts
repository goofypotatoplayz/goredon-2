import { ball, Clay, drum, egg, noise, rod, rope, rough, smooth, turned, type Lump, type V } from './clay'
import type { Cast, Model } from '../sculpt-monsters'

/**
 * BONES: what is inside everybody. The skeleton costume, whatever Molten leaves behind him, what is flying about after the
 * anchor, and the half of a face that is missing off anybody who lived through it. Built to the size of a player: a head is
 * 26 cm across the wrong way round, and nobody has legs.
 *   skull, jaw, face   round the middle of a head, looking along +Z
 *   trunk              round the middle of a body, looking along +Z, its neck at the top
 *   upper, fore        30 cm, along +Y, away from the shoulder
 *   palm, digit        like a controller: fingers down -Z, back of the hand up
 */
const BONE: V = [0.93, 0.87, 0.73], OLD: V = [0.7, 0.6, 0.44], DEEP: V = [0.16, 0.12, 0.08], TOOTH: V = [0.98, 0.93, 0.78], GRISTLE: V = [0.62, 0.55, 0.5]
const SIDES = [-1, 1] as const
/** Pits, sutures, and years of being inside somebody */
const worn = (most = 0.0022, size = 26) => (x: number, y: number, z: number) => (rough(x * size, y * size, z * size) * 0.7 + noise(x * size * 4, y * size * 4, z * size * 4) * 0.3) * most
const grime = (x: number, y: number, z: number): V => { const d = 1 - 0.24 * smooth(0.05, 0.6, rough(x * 9 + 4, y * 9, z * 9 + 2)); return [d, d * (0.98 - 0.02 * (1 - d)), d * (0.95 - 0.12 * (1 - d))] }
const bone = (clay: Clay, fine: number, keep: number): Cast => ({ skin: 'bone', clay, fine, keep, stain: grime, span: 0.5 })
/** Where along a row of teeth something is: 0 in the middle, 1.3 round the back */
const arch = (a: number, y: number, wide = 0.083, long = 0.082, z = 0.132): V => [Math.sin(a) * wide, y, z + Math.cos(a) * long]

/** The bit of somebody's head that came away: over their left eye, down past the corner of their mouth */
const PATCH: Lump = (() => {
  const main = egg([0.176, -0.02, 0.2], [0.168, 0.186, 0.22]), low = egg([0.12, -0.17, 0.19], [0.13, 0.1, 0.18])
  return { at: [0.15, -0.05, 0.19], r: 0.42, d: (x, y, z) => Math.min(main.d(x, y, z), low.d(x, y, z)) + rough(x * 13 + 3, y * 13, z * 13) * 0.034 + noise(x * 46, y * 46, z * 46) * 0.007 }
})()
const grown = (lump: Lump, by: number): Lump => ({ at: lump.at, r: lump.r + Math.max(0, by), d: (x, y, z) => lump.d(x, y, z) - by })

export function bones(): Model {
  // ---- A skull
  const skull = new Clay(BONE).add(egg([0, 0.062, -0.032], [0.194, 0.186, 0.222])).add(egg([0, 0.075, 0.055], [0.164, 0.142, 0.16]), 0.06).add(egg([0, -0.03, 0.105], [0.12, 0.09, 0.085]), 0.05).add(egg([0, -0.098, 0.125], [0.083, 0.062, 0.088]), 0.035).add(egg([0, -0.07, -0.02], [0.105, 0.06, 0.12]), 0.04)
  skull.add(rope([[-0.148, 0.044, 0.142], [-0.082, 0.072, 0.192], [-0.024, 0.052, 0.207], [0.024, 0.052, 0.207], [0.082, 0.072, 0.192], [0.148, 0.044, 0.142]], t => 0.0165 + 0.004 * Math.abs(t - 0.5)), 0.026)
  for (const s of SIDES) {
    skull.add(rope([[s * 0.052, -0.062, 0.184], [s * 0.112, -0.052, 0.168], [s * 0.158, -0.036, 0.12], [s * 0.188, -0.018, 0.055], [s * 0.192, -0.006, -0.018]], t => 0.03 - t * 0.017), 0.024).add(rod([s * 0.146, 0.052, 0.14], [s * 0.15, -0.034, 0.128], 0.017, 0.019), 0.018)
    // The hole the jaw hangs from, and the lump behind the ear
    skull.add(rod([s * 0.158, -0.03, -0.03], [s * 0.142, -0.088, -0.04], 0.03, 0.017), 0.03)
  }
  skull.add(rod([0, 0.034, 0.204], [0, -0.006, 0.231], 0.0155, 0.012), 0.016)
  skull.add(rope([-1.32, -0.9, -0.45, 0, 0.45, 0.9, 1.32].map(a => arch(a, -0.128)), () => 0.0165), 0.018)
  for (const s of SIDES) skull.cut(turned(egg([s * 0.078, 0.008, 0.196], [0.055, 0.047, 0.105]), [s * 0.078, 0.008, 0.196], [0, 0, s * -0.16]), 0.014, DEEP).cut(egg([s * 0.206, 0.03, 0.075], [0.042, 0.07, 0.082]), 0.035)
  for (const s of SIDES) skull.cut(turned(egg([s * 0.0145, -0.048, 0.222], [0.0155, 0.032, 0.06]), [s * 0.0145, -0.048, 0.222], [0, 0, s * 0.2]), 0.007, DEEP)
  for (let i = 0; i < 12; i++) { const a = (i - 5.5) * 0.224, big = Math.abs(i - 5.5) < 1.6 ? 1.25 : Math.abs(i - 5.5) < 3 ? 1.02 : 1.16, long = 0.024 + 0.003 * Math.sin(i * 7.3); skull.add(turned(egg(arch(a, -0.15), [0.0076 * big, long, 0.0088]), arch(a, -0.15), [0, a, 0.05 * Math.sin(i * 3.1)]), 0.0035, TOOTH) }
  // It has been knocked about: a crack from over one eye to the back
  skull.cut(rope([[-0.07, 0.115, 0.168], [-0.092, 0.156, 0.112], [-0.07, 0.196, 0.062], [-0.096, 0.216, 0.0], [-0.074, 0.23, -0.05]], t => 0.0042 - t * 0.0022), 0.003, DEEP)
  skull.work(0.0032, worn(0.0034, 19))

  const jaw = new Clay(BONE)
  for (const s of SIDES) jaw.add(rope([[s * 0.168, -0.034, -0.012], [s * 0.166, -0.09, -0.004], [s * 0.152, -0.158, 0.02], [s * 0.112, -0.194, 0.1], [s * 0.066, -0.212, 0.168], [0, -0.219, 0.197]], t => 0.0185 + 0.006 * Math.sin(t * 3.1)), 0.022).add(rod([s * 0.162, -0.115, 0.02], [s * 0.154, -0.05, 0.05], 0.018, 0.0095), 0.022).add(egg([s * 0.158, -0.135, 0.014], [0.012, 0.042, 0.035]), 0.02)
  jaw.add(egg([0, -0.222, 0.2], [0.042, 0.025, 0.02]), 0.018).add(rope([-1.28, -0.85, -0.4, 0, 0.4, 0.85, 1.28].map(a => arch(a, -0.196, 0.079, 0.074, 0.127)), () => 0.0145), 0.016)
  for (let i = 0; i < 12; i++) { const a = (i - 5.5) * 0.226, at = arch(a, -0.178, 0.0785, 0.0735, 0.127), big = Math.abs(i - 5.5) < 1.6 ? 0.95 : 1.12; if (i === 8) continue; jaw.add(turned(egg(at, [0.0072 * big, 0.0195, 0.0082]), at, [0, a, -0.06 * Math.sin(i * 2.7)]), 0.0035, TOOTH) }
  jaw.work(0.0026, worn())

  // ---- Everything else that is not an arm
  const trunk = new Clay(BONE), back = (y: number) => -0.105 - 0.022 * Math.sin((y - 0.1) * 6.2)
  for (let i = 0; i < 17; i++) {
    const y = -0.045 + i * 0.0345, z = back(y), k = 1.12 - i * 0.022
    trunk.add(drum([0, y, z + 0.012], 0.0255 * k, 0.0118, 0.007), 0.006).add(rod([0, y, z - 0.012], [0, y - 0.018, z - 0.052 * k], 0.0085, 0.0052), 0.008).add(rod([-0.046 * k, y + 0.004, z - 0.014], [0.046 * k, y + 0.004, z - 0.014], 0.0062), 0.006).add(drum([0, y + 0.0172, z + 0.012], 0.0205 * k, 0.0062, 0.004), 0.004, GRISTLE)
  }
  // Ribs: out from the back, round, and down to the front. The last two never get there.
  const WIDE = [0.098, 0.139, 0.168, 0.187, 0.199, 0.204, 0.2, 0.188, 0.168]
  for (let i = 0; i < 9; i++) for (const s of SIDES) {
    const y = 0.412 - i * 0.0355, w = WIDE[i], front = 0.105 + 0.052 * Math.sin((i + 1) * 0.36), drop = 0.036 + i * 0.005, short = i > 6 ? 0.62 : 1, points: V[] = []
    for (let k = 0; k <= 11; k++) { const t = k / 11 * short, a = -2.72 + t * 2.5; points.push([s * Math.max(0.016, -Math.sin(a) * w * (1 - 0.06 * noise(i * 3 + k * 0.4, s, 4))), y + 0.012 * Math.sin(t * 3) - drop * t ** 1.3, (Math.cos(a) > 0 ? front : -back(y) + 0.004) * Math.cos(a) * (Math.cos(a) > 0 ? 1.12 : 1.02)]) }
    trunk.add(rope(points, t => (0.0104 - 0.0022 * t) * (i > 6 ? 1 - 0.4 * t : 1)), 0.006)
    if (i < 7) trunk.add(rope([points[10], points[11], [s * 0.017, y - drop - 0.002 + (i > 4 ? 0.02 * (i - 4) : 0), front * 1.13]], () => 0.0072), 0.008, GRISTLE)
  }
  trunk.add(rope([[0, 0.4, 0.106], [0, 0.35, 0.145], [0, 0.26, 0.173], [0, 0.18, 0.17]], t => 0.021 - 0.006 * Math.abs(t - 0.4)), 0.012).add(rod([0, 0.18, 0.168], [0, 0.142, 0.156], 0.0095, 0.005), 0.008)
  for (const s of SIDES) {
    trunk.add(rope([[s * 0.018, 0.4, 0.108], [s * 0.09, 0.424, 0.104], [s * 0.17, 0.43, 0.056], [s * 0.252, 0.41, 0.004]], t => 0.0115 + 0.003 * Math.abs(t - 0.5)), 0.012)
    const blade = turned(egg([0, 0, 0], [0.068, 0.088, 0.0085]), [0, 0, 0], [0.14, s * -0.42, s * 0.2], [s * 0.15, 0.308, -0.128]); trunk.add(blade, 0.01).add(rope([[s * 0.09, 0.352, -0.155], [s * 0.17, 0.376, -0.142], [s * 0.24, 0.402, -0.07], [s * 0.256, 0.408, -0.012]], () => 0.0115), 0.014).add(ball([s * 0.242, 0.372, -0.028], 0.023), 0.02)
    // Hips, which nobody here has ever had a use for
    const wing = turned(egg([0, 0, 0], [0.07, 0.066, 0.013]), [0, 0, 0], [-0.3, s * -0.66, s * -0.3], [s * 0.09, -0.03, -0.044]); trunk.add(wing, 0.014).add(rope([[s * 0.098, -0.07, -0.02], [s * 0.076, -0.103, 0.03], [s * 0.03, -0.106, 0.064], [0, -0.1, 0.07]], t => 0.021 - 0.007 * t), 0.016).add(rope([[s * 0.09, -0.088, -0.03], [s * 0.062, -0.134, -0.004], [s * 0.03, -0.112, 0.056]], () => 0.0115), 0.012).add(ball([s * 0.11, -0.074, -0.004], 0.028), 0.014).cut(ball([s * 0.137, -0.078, 0.004], 0.021), 0.006, OLD)
  }
  trunk.add(egg([0, -0.05, -0.085], [0.045, 0.05, 0.022]), 0.02).add(rope([[0, -0.09, -0.095], [0, -0.122, -0.088], [0, -0.14, -0.07]], t => 0.0135 - 0.008 * t), 0.012)
  trunk.work(0.0024, worn(0.0024, 30))

  // ---- Arms
  const upper = new Clay(BONE).add(rope([[0, -0.13, 0], [0.004, -0.06, 0.004], [0, 0.03, 0.004], [0, 0.11, 0]], t => 0.021 - 0.004 * Math.sin(t * 3.14)), 0.01).add(ball([-0.008, -0.136, 0], 0.036), 0.014).add(egg([0.024, -0.12, 0.008], [0.019, 0.026, 0.021]), 0.012)
    .add(rod([-0.034, 0.132, 0], [0.034, 0.132, 0], 0.0205, 0.0185), 0.02).add(ball([0.036, 0.122, 0], 0.017), 0.012).add(ball([-0.038, 0.12, 0], 0.0165), 0.012).cut(egg([0, 0.114, -0.021], [0.015, 0.014, 0.012]), 0.006, OLD).work(0.002, worn(0.0022, 34))
  const fore = new Clay(BONE).add(rope([[-0.014, -0.155, -0.02], [-0.014, -0.12, -0.008], [-0.021, -0.04, -0.004], [-0.022, 0.05, 0], [-0.018, 0.13, 0]], t => 0.0205 - 0.0105 * t), 0.01).add(ball([-0.018, 0.134, 0], 0.0125), 0.008).cut(ball([-0.01, -0.143, 0.016], 0.0175), 0.006, OLD)
    .add(rope([[0.02, -0.112, 0.006], [0.014, -0.075, 0.006], [0.026, 0.01, 0.004], [0.021, 0.09, 0.002], [0.013, 0.133, 0]], t => 0.0108 + 0.0065 * t ** 2), 0.008).add(drum([0.021, -0.119, 0.006], 0.017, 0.008, 0.005), 0.006).add(egg([0.013, 0.137, 0], [0.024, 0.013, 0.015]), 0.01).work(0.0018, worn(0.002, 34))
  const palm = new Clay(BONE), PEBBLES: [number, number, number, number][] = [[-0.03, 0.002, 0.022, 0.0135], [-0.008, 0.005, 0.026, 0.0145], [0.015, 0.003, 0.024, 0.0135], [-0.033, 0.002, 0.002, 0.0125], [-0.012, 0.005, 0.005, 0.0135], [0.01, 0.005, 0.003, 0.0135], [0.031, 0.001, 0.007, 0.0135]]
  for (const [x, y, z, r] of PEBBLES) palm.add(egg([x, y, z], [r, r * 0.86, r]), 0.0028)
  for (const [i, x] of [-0.051, -0.018, 0.017, 0.05].entries()) { const root: V = [x * 0.66, 0.004, -0.012], tip: V = [x, 0.001, -0.058 - (i === 1 || i === 2 ? 0.005 : 0)]; palm.add(rope([root, [(root[0] + tip[0]) / 2, 0.0065, (root[2] + tip[2]) / 2], tip], t => 0.0082 - 0.0022 * Math.sin(t * 3.14)), 0.003).add(ball(tip, 0.0098), 0.004) }
  palm.add(rope([[0.034, -0.002, 0.004], [0.047, -0.006, -0.004], [0.062, -0.008, -0.012]], t => 0.0092 - 0.002 * Math.sin(t * 3.14)), 0.003).work(0.001, worn(0.0011, 60))
  const digit = new Clay(BONE)
  for (const [a, b, r] of [[0.0, -0.044, 0.0082], [-0.049, -0.078, 0.0072], [-0.0825, -0.104, 0.0062]] as const) digit.add(rope([[0, 0, a], [0, 0.0016, (a + b) / 2], [0, 0, b]], t => r * (1 - 0.27 * Math.sin(t * 3.14))), 0.002).add(ball([0, 0, a], r * 1.16), 0.003).add(ball([0, 0, b], r * (b < -0.1 ? 0.85 : 1.1)), 0.003)
  digit.work(0.0008, worn(0.0009, 70))

  // ---- Somebody's face, minus most of one side of it
  const skin = new Clay([1, 1, 1]).add(ball([0, 0, 0], 0.26)).cut(ball([0, 0, 0], 0.2465), 0.004, [0.12, 0.16, 0.5]).cut(PATCH, 0.006, [0.2, 0.24, 0.62])
  // Flaps of it that never quite let go
  const flap = (points: V[], wide: number, thin: number) => { for (let i = 0; i < points.length - 1; i++) { const a = points[i], b = points[i + 1], n = 6; for (let k = 0; k < n; k++) { const t = k / n, at: V = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], w = wide * (1 - (i + t) / (points.length - 1) * 0.7); skin.add(egg(at, [w, wide * 0.7, thin]), 0.012, t + i > points.length - 2.2 ? [0.4, 0.44, 0.8] : undefined) } } }
  flap([[0.03, -0.226, 0.13], [0.036, -0.252, 0.158], [0.044, -0.292, 0.174], [0.046, -0.327, 0.168]], 0.027, 0.0068)
  flap([[0.158, -0.176, 0.106], [0.172, -0.196, 0.124], [0.178, -0.226, 0.128]], 0.02, 0.0062)
  skin.work(0.0022, (x, y, z) => { const e = PATCH.d(x, y, z); return rough(x * 40, y * 40, z * 40) * 0.0021 * smooth(0.05, 0.0, e) })
  const flesh = new Clay([0.5, 0.56, 1]).add(ball([0, 0, 0], 0.2425)).cut(grown(PATCH, -0.017), 0.02, [0.32, 0.4, 0.95])
  // What the muscle was doing before: a few strands of it still are
  const strand = (a: V, b: V, r: number, bow = 0.012) => { const m: V = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], l = Math.hypot(...m) || 1; flesh.add(rope([a, [m[0] * (1 + bow / l), m[1] * (1 + bow / l), m[2] * (1 + bow / l)], b], t => r * (1 - 0.45 * Math.sin(t * 3.14))), 0.012, [0.62, 0.66, 1]) }
  strand([0.066, -0.062, 0.19], [0.03, -0.21, 0.138], 0.0085); strand([0.1, -0.052, 0.176], [0.1, -0.206, 0.122], 0.0105); strand([0.12, -0.05, 0.165], [0.132, -0.196, 0.1], 0.009); strand([0.15, -0.04, 0.13], [0.168, -0.156, 0.06], 0.013); strand([0.152, 0.038, 0.14], [0.206, 0.04, 0.104], 0.008); strand([0.088, 0.078, 0.192], [0.1, 0.18, 0.13], 0.0075); strand([0.03, -0.01, 0.222], [-0.012, 0.03, 0.238], 0.008); strand([0.018, -0.1, 0.206], [-0.02, -0.12, 0.21], 0.0085)
  flesh.work(0.004, (x, y, z) => noise(x * 22 + y * 9, y * 70, z * 22) * 0.0026 + rough(x * 34, y * 34, z * 34) * 0.0024)

  return {
    skull: { cast: [bone(skull, 0.0046, 7600)] }, jaw: { cast: [bone(jaw, 0.0042, 3400)] }, trunk: { cast: [bone(trunk, 0.0039, 17000)] },
    upper: { cast: [bone(upper, 0.0036, 1300)] }, fore: { cast: [bone(fore, 0.0032, 1600)] }, palm: { cast: [bone(palm, 0.0018, 2600)] }, digit: { cast: [bone(digit, 0.0014, 620)] },
    skin: { cast: [{ skin: 'porcelain', clay: skin, fine: 0.0046, keep: 9000 }] }, flesh: { cast: [{ skin: 'flesh', clay: flesh, fine: 0.0046, keep: 7000 }] },
  }
}
