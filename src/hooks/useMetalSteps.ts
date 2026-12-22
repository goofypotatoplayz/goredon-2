import { useEffect, useMemo } from 'react'

/** One lazy context per arena; short synthesized impacts, no fetched audio. */
function createMetalSteps() {
    let audio: AudioContext | null = null
    const last = new Map<string, number>()
    let lastAny = -Infinity
    return {
      play(channel: string, strength = 1) {
        const time = performance.now()
        if (time - (last.get(channel) ?? -Infinity) < (channel === 'foot' ? 420 : 300) || time - lastAny < 170) return
        last.set(channel, time); lastAny = time
        try {
          const ctx = audio ?? (audio = new AudioContext())
          if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
          const now = ctx.currentTime
          ;[130, 285].forEach((frequency, index) => {
            const osc = ctx.createOscillator(); const gain = ctx.createGain()
            osc.frequency.setValueAtTime(frequency, now)
            osc.frequency.exponentialRampToValueAtTime(frequency * 0.65, now + 0.14)
            gain.gain.setValueAtTime(0.009 * Math.min(1, strength) / (index + 1), now)
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
            osc.connect(gain).connect(ctx.destination); osc.start(now); osc.stop(now + 0.18)
            osc.onended = () => { osc.disconnect(); gain.disconnect() }
          })
        } catch { /* Audio is optional on unsupported/locked browsers. */ }
      },
      dispose() { if (audio) void audio.close().catch(() => {}); audio = null; last.clear() },
    }
}

export function useMetalSteps() {
  const sound = useMemo(() => createMetalSteps(), [])
  useEffect(() => () => sound.dispose(), [sound])
  return sound
}
