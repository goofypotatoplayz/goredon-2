import { useMemo } from 'react'
import { playPalmSound, playStep, type Ground } from '@/lib/gameSounds'
import { FEEL } from '@/lib/tuning'

/** The sound of the player's own feet and hands. Each can only land so often, however wild the movement. */
function createMetalSteps() {
  const last = new Map<string, number>()
  const ready = (channel: string, gap: number) => {
    const now = performance.now()
    if (now - (last.get(channel) ?? -Infinity) < gap) return false
    last.set(channel, now)
    return true
  }
  return {
    foot(ground: Ground, strength = 1) { if (ready('foot', 190)) playStep(ground, strength * FEEL.sound.footsteps) },
    hand(which: number, strength = 1) { if (ready(`hand-${which}`, 260)) playPalmSound(Math.min(1, strength) * FEEL.sound.footsteps) },
  }
}

export function useMetalSteps() {
  return useMemo(() => createMetalSteps(), [])
}
