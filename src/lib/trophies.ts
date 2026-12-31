import { Vector3 } from 'three'
import { AREAS } from './cargoLayout'
import { isLimb, isSpoils, type Spoils } from './limbs'
import type { Trophy } from './playNews'

/** The wall in the cargo ship's lobby where bits of monsters end up. Six hooks. Nobody expected to need that many. */
const lobby = AREAS.find(a => a.id === 'lobby')!.points, wall = Math.max(...lobby.map(p => p.z))
/** Against the far wall, between the locker and the way out, with its back to it */
export const BOARD = { x: 10.28, y: 1.15, z: wall - 0.03, wide: 2.56, tall: 1.6 } as const
export const HOOKS = [0, 1].flatMap(row => [0, 1, 2].map(i => new Vector3(BOARD.x + (1 - i) * 0.83, BOARD.y + 0.44 - row * 0.8, BOARD.z - 0.12)))
class Wall {
  readonly hung: (Trophy | null)[] = HOOKS.map(() => null)
  revision = 0
  private readonly listeners = new Set<() => void>()
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  /** The first one up stays up */
  hang(t: Trophy) { if (!(t.hook in this.hung) || this.hung[t.hook]) return false; this.hung[t.hook] = t; this.revision++; this.listeners.forEach(l => l()); return true }
  /** The nearest hook with nothing on it, if there is one that near */
  nearest(at: Vector3, reach: number) { let best = -1, close = reach; HOOKS.forEach((h, i) => { const far = h.distanceTo(at); if (!this.hung[i] && far < close) { close = far; best = i } }); return best }
  clear() { this.hung.fill(null); this.revision++; this.listeners.forEach(l => l()) }
}
export const trophies = new Wall()
/** Only what came off a monster. Nobody wants to look at Dave's arm all night. */
export const canHang = (kind: string): kind is Spoils => isLimb(kind as 'arm') && isSpoils(kind as 'arm')
