import type { Vector3 } from 'three'
import type { Stick } from './brickVehicle'
import type { Prompt } from './cargoRun'

/** WHOEVER IS SAT IN SOMETHING MADE OF BRICKS, as far as anything else needs to know. Filled in by components/BrickVehicles.tsx, wherever that is. */
export const pilot = {
  /** Which seat, by which brick it is. Nobody's legs or arms are doing anything while there is one. */
  sat: null as string | null,
  /** F is for this and for nothing else just now, and whether it has been pressed */
  wants: false, asked: false,
  /** What there is to press, and where, in the metres of whoever is looking */
  prompt: null as Prompt | null, at: null as Vector3 | null,
  /** What they are doing with their hands, and where they are looking */
  stick: null as Stick | null, aim: null as Vector3 | null,
  reset() { pilot.sat = null; pilot.wants = pilot.asked = false; pilot.prompt = pilot.at = pilot.stick = pilot.aim = null },
}
const listeners = new Set<() => void>()
let shown: { prompt: Prompt | null; seat: string | null; keys: string } = { prompt: null, seat: null, keys: '' }
/** The same, for the page */
export const pilotHud = { get: () => shown, subscribe: (hear: () => void) => { listeners.add(hear); return () => { listeners.delete(hear) } }, set(next: typeof shown) { if (next.seat === shown.seat && next.keys === shown.keys && next.prompt?.text === shown.prompt?.text && next.prompt?.key === shown.prompt?.key) return; shown = next; listeners.forEach(hear => hear()) } }
