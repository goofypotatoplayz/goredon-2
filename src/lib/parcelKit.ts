import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three'
import { Cutter } from './arcadeKit'
import { dice } from './cargoTextures'
import { groundOf } from './ground'
import { getChallengePlatforms } from './challengeWorld'
import { TABLE, seatSpot } from './lastCall'
import type { NetworkPlayer } from './multiplayer'

/** The machine that puts DNA in boxes, and where there is one. There is one everywhere. */
type GameMap = NetworkPlayer['map']
export interface Stand { /** Its number, which is how everybody says which one they mean */ n: number; x: number; y: number; z: number; yaw: number; /** How far in front of the middle of it a box stops */ throws: number; /** In Colossal, which size of person it is for */ size?: 'big' | 'tiny' }
/** Half its width, half its depth, and how high it is. Nobody in here is very tall. */
export const MACHINE = { hx: 0.58, hz: 0.3, tall: 1.72 } as const
export const BOX = { w: 0.33, h: 0.22, d: 0.25 } as const
/** Half out of the hatch, which is where one starts from */
export const HATCH = { y: 0.2, z: 0.3 } as const
const AWAY = Math.PI, LEFT = Math.PI / 2, RIGHT = -Math.PI / 2
const at = (x: number, y: number, z: number, yaw: number, size?: Stand['size']): Omit<Stand, 'n'> => ({ x, y, z, yaw, throws: 1.2, ...(size && { size }) })
/** There is no room on the first step of a shaft for a machine and a player, so it is bolted on behind */
const shaft = (level: 'easy' | 'hard' | 'impossible'): Omit<Stand, 'n'> => { const s = getChallengePlatforms(level).solids[0]; return { x: 0, y: s.top, z: -s.hz - MACHINE.hz - 0.02, yaw: 0, throws: MACHINE.hz + 0.42 } }
const PLACES: Partial<Record<GameMap, Omit<Stand, 'n'>[]>> = {
  ship: [at(4.9, 0, 8.2, -1.81)],
  // In with the lockers, where it is safe
  cargo: [at(3.4, 0, 36.6, RIGHT)],
  // Where everybody waits, and then one wherever it is they get taken
  mall: [at(-2.76, 0, 144.98, AWAY), at(-11.25, 5, -45.68, 0), at(20.2, 29, -184.1, 0), at(3.18, 21.5, -432.58, LEFT), at(-41.27, 0, -671.27, RIGHT), at(30.93, 0, -791.33, 0), at(12.1, 16.5, -1075.12, RIGHT), at(11.1, 0, -1125, RIGHT), at(-1.97, 0.15, -1442.66, AWAY), at(36.35, 0.3, -1911.89, RIGHT), at(78.23, 0, -2116.63, AWAY)],
  sandbox: [at(5.37, 0, -1266.63, AWAY)],
  colossal: [at(3.1, 0, 2.75, RIGHT, 'big'), at(2, 0.5, 18.6, AWAY, 'tiny'), at(2, 0.5, -18.6, 0, 'tiny')],
  clouds: [at(-2.7, 0, 4.6, LEFT)],
  'challenge-easy': [shaft('easy')], 'challenge-hard': [shaft('hard')], 'challenge-impossible': [shaft('impossible')],
}
let count = 0
const STANDS = Object.fromEntries(Object.entries(PLACES).map(([map, all]) => [map, all.map(s => ({ ...s, n: count++ }))])) as Partial<Record<GameMap, Stand[]>>
/** His own machine is behind each chair. Nobody is allowed to get up. */
const BEHIND = count
export const standsOf = (map: GameMap, tiny = false): readonly Stand[] => { const all = STANDS[map] ?? []; return map === 'colossal' ? all.filter(s => s.size === (tiny ? 'tiny' : 'big')) : all }
export function standBehind(seat: number, chairs: number): Stand { const yaw = seatSpot(seat, chairs).yaw + 0.42, { x, z } = seatSpot(seat, chairs, 0.95), a = Math.atan2(x, z) + 0.34, r = Math.hypot(x, z); return { n: BEHIND + seat, x: Math.sin(a) * r, y: TABLE.seat - 0.06, z: Math.cos(a) * r, yaw: yaw + Math.PI, throws: 1 } }
/** In front of somebody at the table */
export const placeAt = (seat: number, chairs: number) => { const { x, z } = seatSpot(seat, chairs, -TABLE.gap - 0.22); return new Vector3(x, TABLE.top, z) }
/** From the machine's own inches to the world's */
export const beside = (s: Stand, x: number, y: number, z: number, out = new Vector3()) => { const c = Math.cos(s.yaw), k = Math.sin(s.yaw); return out.set(s.x + x * c + z * k, s.y + y, s.z - x * k + z * c) }
/** Is there room for one, and for somebody to stand at it, and for a box to come out? */
export function fits(map: GameMap, s: Stand): boolean {
  const g = groundOf(map), v = new Vector3(), level = (x: number, z: number) => Math.abs(g.floor(beside(s, x, 0.3, z, v)) - s.y) < 0.07, open = (x: number, y: number, z: number) => !g.contact(beside(s, x, y, z, v))
  for (const x of [-0.58, 0, 0.58]) for (const z of [-0.28, 0, 0.28]) { if (!level(x, z)) return false; for (const y of [0.25, 0.9, 1.5]) if (!open(x, y, z)) return false }
  for (const x of [-0.5, 0, 0.5]) for (const z of [0.7, 1.05, 1.4]) { if (!level(x, z)) return false; for (const y of [0.3, 0.8]) if (!open(x, y, z)) return false }
  return true
}

const CREAM = '#cfc6ae', STEEL = '#59646a', DARK = '#2b3236', YELLOW = '#d6a21f', BLACK = '#131617'
/** Everything on it that does not move. It was a sandwich machine, in a better life. */
export function machineShape() {
  const p = new Cutter<'flat'>(), { hx } = MACHINE, r = dice(41)
  // The bottom: a hatch with a tongue, and stripes, because something comes out of it
  p.box('flat', [hx * 2, 0.05, 0.6], [0, 0.025, 0], BLACK)
  for (const s of [-1, 1]) p.box('flat', [0.31, 0.3, 0.56], [s * 0.425, 0.2, 0], STEEL)
  p.box('flat', [0.54, 0.3, 0.1], [0, 0.2, -0.23], STEEL).box('flat', [0.54, 0.02, 0.5], [0, 0.055, -0.02], DARK).box('flat', [0.54, 0.012, 0.44], [0, 0.345, 0.03], BLACK)
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.box('flat', [0.05, 0.058, 0.012], [s * 0.3, 0.085 + i * 0.058, 0.286], i % 2 ? BLACK : YELLOW)
  for (let i = 0; i < 9; i++) p.box('flat', [0.062, 0.04, 0.012], [-0.248 + i * 0.062, 0.335, 0.286], i % 2 ? BLACK : YELLOW)
  p.plate('flat', [[-0.25, 0.02, 0.46], [0.25, 0.02, 0.46], [0.25, 0.075, 0.27], [-0.25, 0.075, 0.27]], '#87929a', q => [q[0], q[2]]); for (const s of [-1, 1]) p.box('flat', [0.015, 0.05, 0.2], [s * 0.25, 0.055, 0.365], STEEL, [0.28, 0, 0])
  // Where the buttons are
  p.box('flat', [hx * 2, 0.4, 0.5], [0, 0.55, -0.03], CREAM).box('flat', [1.08, 0.36, 0.02], [0, 0.55, 0.225], DARK).box('flat', [0.012, 0.3, 0.012], [0, 0.57, 0.238], STEEL)
  // A window, and behind it a belt with a light over it
  p.box('flat', [hx * 2, 0.07, 0.56], [0, 0.785, 0], CREAM).box('flat', [hx * 2, 0.6, 0.04], [0, 1.1, -0.26], '#dfe5e2').box('flat', [hx * 2, 0.1, 0.56], [0, 1.37, 0], CREAM)
  for (const s of [-1, 1]) p.box('flat', [0.07, 0.56, 0.56], [s * (hx - 0.035), 1.08, 0], CREAM).box('flat', [0.03, 0.5, 0.02], [s * (hx - 0.085), 1.08, 0.255], STEEL)
  p.box('flat', [1, 0.03, 0.02], [0, 0.832, 0.262], STEEL).box('flat', [1, 0.03, 0.02], [0, 1.312, 0.262], STEEL)
  p.box('flat', [1.02, 0.03, 0.36], [0, 0.845, -0.04], '#22272a'); for (let i = 0; i < 12; i++) p.box('flat', [0.014, 0.006, 0.36], [-0.48 + i * 0.087, 0.862, -0.04], '#3a4145'); for (const z of [-0.23, 0.15]) p.box('flat', [1.02, 0.045, 0.018], [0, 0.858, z], YELLOW)
  // What it drops out of, and what it came out of before that
  p.rod('flat', [-0.14, 1.33, -0.04], [-0.14, 1.22, -0.04], 0.085, STEEL, 12, 0.045).rod('flat', [-0.14, 1.22, -0.04], [-0.14, 1.19, -0.04], 0.045, DARK, 12)
  p.rod('flat', [-0.14, 1.42, -0.04], [-0.14, 1.46, -0.04], 0.15, STEEL, 14).rod('flat', [-0.14, 1.68, -0.04], [-0.14, 1.72, -0.04], 0.15, STEEL, 14); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.6; p.rod('flat', [-0.14 + Math.cos(a) * 0.145, 1.44, -0.04 + Math.sin(a) * 0.145], [-0.14 + Math.cos(a) * 0.145, 1.7, -0.04 + Math.sin(a) * 0.145], 0.009, STEEL, 5) }
  p.wire([[0, 1.7, -0.06], [0.16, 1.76, -0.1], [0.34, 1.66, -0.14], [0.4, 1.42, -0.16]], 0.018, '#7c3226', 7).rod('flat', [0.4, 1.42, -0.16], [0.4, 1.46, -0.16], 0.035, STEEL, 8)
  // A lamp on a stalk, and something somebody put a cup down on
  p.rod('flat', [0.46, 1.42, 0.12], [0.46, 1.5, 0.12], 0.012, STEEL, 6).rod('flat', [0.24, 1.421, 0.1], [0.24, 1.43, 0.1], 0.05, '#8d7a55', 12)
  for (const s of [-1, 1]) for (const y of [0.4, 0.7, 1.37]) for (const z of [-0.2, 0, 0.18]) p.box('flat', [0.01, 0.018, 0.018], [s * (hx + 0.002), y, z], '#8f887a')
  for (let i = 0; i < 16; i++) { const s = r() < 0.5 ? -1 : 1; p.box('flat', [0.004, 0.02 + r() * 0.05, 0.015 + r() * 0.05], [s * (hx + 0.001), 0.38 + r() * 0.34, (r() - 0.5) * 0.44], '#8a6a48') }
  for (const s of [-1, 1]) p.box('flat', [0.06, 0.02, 0.6], [s * 0.5, 0.005, 0], DARK)
  return p.build()[0].shape
}
/** What is written on the tag: who, and how much */
export function tagSheet(name: string, dna: number) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 200; const g = c.getContext('2d')!
  g.fillStyle = '#e9dcb8'; g.beginPath(); g.moveTo(34, 0); g.lineTo(94, 0); g.lineTo(128, 36); g.lineTo(128, 200); g.lineTo(0, 200); g.lineTo(0, 36); g.closePath(); g.fill()
  g.strokeStyle = '#b3402c'; g.lineWidth = 4; g.strokeRect(9, 46, 110, 145); g.beginPath(); g.arc(64, 20, 11, 0, 7); g.lineWidth = 6; g.stroke(); g.fillStyle = '#4a3a24'; g.beginPath(); g.arc(64, 20, 7, 0, 7); g.fill()
  g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.font = '600 20px "Saira Condensed", Impact, sans-serif'; g.fillText('ONLY FOR', 64, 72); let size = 34; do { g.font = `700 ${size}px "Saira Condensed", Impact, sans-serif` } while (g.measureText(name).width > 100 && --size > 12); g.fillText(name, 64, 108)
  g.fillStyle = '#b3402c'; size = 40; do { g.font = `700 ${size}px "Saira Condensed", Impact, sans-serif` } while (g.measureText(`${dna}`).width > 100 && --size > 16); g.fillText(`${dna}`, 64, 152); g.font = '600 22px "Saira Condensed", Impact, sans-serif'; g.fillText('DNA', 64, 178)
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t
}
