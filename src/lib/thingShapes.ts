import type { BufferGeometry } from 'three'
import { Cutter } from './arcadeKit'
import { THINGS, type ThingKind } from './playNews'

type Pen = Cutter<'flat'>
/** Each of them standing the way `SORTS` thinks of it: long things along whichever way it says they are long */
const DRAWN: Partial<Record<ThingKind, (pen: Pen) => void>> = {
  cup: p => { p.rod('flat', [0, -0.05, 0], [0, 0.05, 0], 0.036, '#ffffff', 9, 0.044, false).rod('flat', [0, -0.05, 0], [0, -0.046, 0], 0.036, '#ffffff', 9).rod('flat', [0, 0.03, 0], [0, 0.034, 0], 0.04, '#4a2f20', 9); p.wire([[0.038, 0.03, 0], [0.068, 0.026, 0], [0.068, -0.018, 0], [0.036, -0.024, 0]], 0.0065, '#ffffff', 4) },
  bottle: p => { p.rod('flat', [0, -0.12, 0], [0, 0.03, 0], 0.036, '#6f8a5c', 9).rod('flat', [0, 0.03, 0], [0, 0.07, 0], 0.036, '#6f8a5c', 9, 0.014).rod('flat', [0, 0.07, 0], [0, 0.13, 0], 0.014, '#6f8a5c', 8).rod('flat', [0, -0.07, 0], [0, -0.005, 0], 0.0375, '#efe6c8', 9) },
  can: p => { p.rod('flat', [0, -0.055, 0], [0, 0.055, 0], 0.032, '#ffffff', 10).rod('flat', [0, -0.02, 0], [0, 0.02, 0], 0.0328, '#efe9da', 10).rod('flat', [0, 0.055, 0], [0, 0.059, 0], 0.028, '#b4b8ba', 10) },
  tin: p => { p.box('flat', [0.2, 0.1, 0.13], [0, 0, 0], '#ffffff').box('flat', [0.206, 0.025, 0.136], [0, 0.045, 0], '#8f959a').box('flat', [0.12, 0.05, 0.004], [0, -0.012, 0.067], '#e8dfc4') },
  brick: p => { p.box('flat', [0.21, 0.07, 0.1], [0, 0, 0], '#a4563f').box('flat', [0.13, 0.004, 0.05], [0, 0.036, 0], '#7e4030') },
  spanner: p => { p.box('flat', [0.2, 0.014, 0.024], [0, 0, 0], '#8d9499'); for (const s of [-1, 1]) p.box('flat', [0.03, 0.016, 0.05], [s * 0.105, 0, 0], '#a3aab0').box('flat', [0.03, 0.016, 0.014], [s * 0.132, 0, 0.018], '#a3aab0').box('flat', [0.03, 0.016, 0.014], [s * 0.132, 0, -0.018], '#a3aab0') },
  plank: p => { p.box('flat', [0.86, 0.03, 0.12], [0, 0, 0], '#a5835a').box('flat', [0.84, 0.032, 0.03], [0, 0, 0.02], '#937148'); for (const s of [-1, 1]) p.rod('flat', [s * 0.36, 0.01, 0], [s * 0.36, 0.045, 0], 0.005, '#55534e', 4) },
  crate: p => { p.box('flat', [0.66, 0.66, 0.66], [0, 0, 0], '#a88150'); for (const s of [-1, 1]) for (const t of [-1, 1]) p.box('flat', [0.7, 0.09, 0.09], [0, s * 0.305, t * 0.305], '#8a6638').box('flat', [0.09, 0.7, 0.09], [s * 0.305, 0, t * 0.305], '#8a6638').box('flat', [0.09, 0.09, 0.7], [s * 0.305, t * 0.305, 0], '#8a6638'); for (const s of [-1, 1]) p.box('flat', [0.74, 0.07, 0.02], [0, 0, s * 0.336], '#94703f', [0, 0, 0.78]).box('flat', [0.02, 0.07, 0.74], [s * 0.336, 0, 0], '#94703f', [0.78, 0, 0]) },
  barrel: p => keg(p, '#5f7f8f', '#4d6a78'),
  boomer: p => { keg(p, '#c8321e', '#a02616'); p.rod('flat', [0, -0.1, 0], [0, 0.1, 0], 0.306, '#f0c02c', 12, 0.306, false); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); p.box('flat', [0.03, 0.09, 0.03], [s * 0.304, 0.02, c * 0.304], '#1c1a18', [0, a, 0]).box('flat', [0.03, 0.026, 0.03], [s * 0.304, -0.058, c * 0.304], '#1c1a18', [0, a, 0]) } },
  shell: p => { p.rod('flat', [0, -0.3, 0], [0, 0.1, 0], 0.09, '#77804f', 10).rod('flat', [0, 0.1, 0], [0, 0.3, 0], 0.09, '#77804f', 10, 0.034).rod('flat', [0, 0.3, 0], [0, 0.36, 0], 0.034, '#c8a44a', 8, 0.012).rod('flat', [0, -0.25, 0], [0, -0.21, 0], 0.096, '#b8863a', 10).rod('flat', [0, 0.04, 0], [0, 0.075, 0], 0.094, '#d8b02c', 10) },
  fries: p => { p.box('flat', [0.085, 0.07, 0.035], [0, -0.01, 0], '#c22a1c').box('flat', [0.05, 0.03, 0.004], [0, -0.012, 0.019], '#f0b83a'); for (let i = 0; i < 9; i++) p.box('flat', [0.009, 0.07 + i * 37 % 5 * 0.007, 0.009], [-0.034 + i * 0.0085, 0.04, (i % 3 - 1) * 0.009], i % 2 ? '#e6b34a' : '#d99c34', [(i % 3 - 1) * 0.12, 0, (4 - i) * 0.045]) },
  burger: p => { p.rod('flat', [0, -0.045, 0], [0, -0.02, 0], 0.052, '#b9793a', 11, 0.056).rod('flat', [0, -0.02, 0], [0, -0.012, 0], 0.062, '#5f8a35', 9, 0.06).rod('flat', [0, -0.012, 0], [0, 0.008, 0], 0.056, '#4a2618', 11).box('flat', [0.1, 0.005, 0.1], [0, 0.011, 0], '#e8a92c', [0, 0.5, 0]).rod('flat', [0, 0.014, 0], [0, 0.032, 0], 0.057, '#c98a45', 11, 0.05).rod('flat', [0, 0.032, 0], [0, 0.046, 0], 0.05, '#c98a45', 11, 0.026) },
  soda: p => { p.rod('flat', [0, -0.075, 0], [0, 0.06, 0], 0.032, '#e9dfc6', 11, 0.042).rod('flat', [0, -0.035, 0], [0, 0.02, 0], 0.0365, '#c22a1c', 11, 0.0405, false).rod('flat', [0, 0.06, 0], [0, 0.068, 0], 0.045, '#f3efe4', 11).rod('flat', [0.01, 0.068, 0], [0.024, 0.13, 0], 0.0045, '#c22a1c', 5) },
  tray: p => { p.box('flat', [0.36, 0.01, 0.26], [0, -0.006, 0], '#8e3524'); for (const s of [-1, 1]) p.box('flat', [0.38, 0.022, 0.012], [0, 0.002, s * 0.134], '#7c2c1e').box('flat', [0.012, 0.022, 0.256], [s * 0.184, 0.002, 0], '#7c2c1e'); p.box('flat', [0.2, 0.002, 0.15], [0.03, 0.001, 0.01], '#e9e0c8', [0, 0.2, 0]) },
  standee: standee,
}
function keg(p: Pen, tint: string, dark: string) { p.rod('flat', [0, -0.44, 0], [0, 0.44, 0], 0.3, tint, 12); for (const y of [-0.43, -0.15, 0.15, 0.43]) p.rod('flat', [0, y - 0.018, 0], [0, y + 0.018, 0], 0.315, dark, 12, 0.315, y > 0.4 || y < -0.4); p.rod('flat', [0.14, 0.44, 0.08], [0.14, 0.465, 0.08], 0.045, dark, 7) }
/** Every kind that is one solid piece, and what it looks like */
export const thingShapes = (): [ThingKind, BufferGeometry][] => THINGS.filter(kind => DRAWN[kind]).map(kind => { const pen: Pen = new Cutter<'flat'>(); DRAWN[kind]!(pen); return [kind, pen.build()[0].shape] })
/** The only ones anybody has bothered to make in more than one colour */
export const PAINTED = new Set<ThingKind>(['cup', 'can', 'tin'])

/** Mr. Peanut, a metre and three quarters of him, printed on something that used to be a box. He is looking along +z. */
function standee(p: Pen) {
  const card = (points: [number, number][], z: number, tint: string) => p.plate('flat', points.map(([x, y]) => [x, y, z] as const), tint, () => [0, 0])
  const round = (x: number, y: number, a: number, b: number, n = 20): [number, number][] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * a, y + Math.sin(i / n * Math.PI * 2) * b])
  const edge: [number, number][] = [[-0.36, -0.88], [0.36, -0.88], [0.4, -0.3], [0.42, 0.1], [0.32, 0.34], [0.3, 0.56], [0.36, 0.6], [0.22, 0.66], [0.2, 0.88], [-0.2, 0.88], [-0.22, 0.66], [-0.36, 0.6], [-0.3, 0.56], [-0.32, 0.34], [-0.42, 0.1], [-0.4, -0.3]]
  card(edge, 0.006, '#efe2bd'); card([...edge].reverse().map(([x, y]) => [x, y] as [number, number]), -0.006, '#8d7049')
  edge.forEach(([x, y], i) => { const [a, b] = edge[(i + 1) % edge.length]; p.rod('flat', [x, y, 0], [a, b, 0], 0.007, '#a2835a', 4) })
  card(round(0, -0.2, 0.31, 0.34), 0.008, '#d29a4a'); card(round(0, 0.3, 0.24, 0.29), 0.0095, '#d8a453')
  for (let i = -3; i <= 3; i++) p.box('flat', [0.007, 0.5, 0.001], [i * 0.075, -0.2, 0.011], '#a87531')
  card([[-0.3, 0.52], [0.3, 0.52], [0.3, 0.57], [-0.3, 0.57]], 0.012, '#171513'); card([[-0.17, 0.57], [0.17, 0.57], [0.16, 0.84], [-0.16, 0.84]], 0.012, '#171513'); card([[-0.17, 0.59], [0.17, 0.59], [0.17, 0.64], [-0.17, 0.64]], 0.0135, '#b2281c')
  for (const s of [-1, 1]) { card(round(s * 0.09, 0.36, 0.052, 0.062, 14), 0.0125, '#f7f2e2'); card(round(s * 0.09 + 0.012, 0.35, 0.02, 0.026, 10), 0.014, '#131211'); card([[s * 0.12 - 0.05, -0.88], [s * 0.12 + 0.05, -0.88], [s * 0.12 + 0.05, -0.5], [s * 0.12 - 0.05, -0.5]], 0.007, '#171513') }
  card([[-0.13, 0.22], [0.13, 0.22], [0.09, 0.15], [-0.09, 0.15]], 0.0125, '#5e1712'); card([[-0.11, 0.218], [0.11, 0.218], [0.1, 0.196], [-0.1, 0.196]], 0.014, '#f7f2e2')
  // The leg he leans on
  p.box('flat', [0.2, 0.9, 0.012], [0, -0.44, -0.12], '#8d7049', [0.25, 0, 0])
}
