import { comfort } from './comfort'

export type Hand = 'left' | 'right' | 'both'
interface Buzzable { handedness: string; gamepad?: { hapticActuators?: readonly unknown[] } | null }

let sources: () => Iterable<Buzzable> = () => []
/** Where the controllers are found. The game sets this once, when its headset session can be reached. */
export function connectHaptics(find: () => Iterable<Buzzable>) { sources = find }

/** What each hand is feeling. A new pulse replaces the one playing, so a footstep must not cut gunfire short. */
const feeling: Record<string, { strength: number; until: number }> = {}

export function buzz(hand: Hand, strength: number, ms: number, now = performance.now()) {
  const level = Math.min(1, strength * comfort.get().haptics)
  if (level < 0.01) return
  for (const source of sources()) {
    if (hand !== 'both' && source.handedness !== hand) continue
    const already = feeling[source.handedness]
    if (already && now < already.until && already.strength > level) continue
    const motor = source.gamepad?.hapticActuators?.[0] as { pulse?: (strength: number, ms: number) => Promise<unknown> } | undefined
    if (!motor?.pulse) continue
    feeling[source.handedness] = { strength: level, until: now + ms }
    try { void motor.pulse(level, ms)?.catch?.(() => {}) } catch { /* Some controllers have no motor */ }
  }
}
/** Which hand a controller is in */
export const handOf = (controller?: { userData: Record<string, unknown> }): Hand => {
  const side = (controller?.userData.inputSource as { handedness?: string } | null | undefined)?.handedness
  return side === 'left' || side === 'right' ? side : 'both'
}
