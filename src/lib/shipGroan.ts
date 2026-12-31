/** Odd length, so it never lines up with the machines */
export const GROAN_SECONDS = 37.3
const TAU = Math.PI * 2

/**
 * Turns one second of cracking metal into the sound of a whole ship under strain. The recording is cut into hundreds of
 * soft-edged slices, slowed right down and laid over each other, wrapping round the end so the loop has no seam.
 */
export async function stretchCrack(channels: readonly Float32Array[], rate: number, outRate: number, seconds = GROAN_SECONDS, random: () => number = Math.random, rest: () => Promise<void> = async () => {}): Promise<Float32Array<ArrayBuffer>[]> {
  const count = Math.floor(seconds * outRate), out = [new Float32Array(count), new Float32Array(count)]
  const slice = (at: number, long: number, speed: number, from: number, level: number, side: number, dull: number, shape: (p: number) => number) => {
    const first = Math.floor(at * outRate), length = Math.floor(long * outRate), stride = speed * rate / outRate, start = from * rate
    out.forEach((to, ear) => {
      const data = channels[Math.min(ear, channels.length - 1)], loud = level * (ear ? 0.5 + side * 0.5 : 1 - side * 0.5)
      let low = 0, lower = 0
      for (let i = 0; i < length; i++) {
        const place = start + i * stride, whole = Math.floor(place), part = place - whole
        const v = (data[whole] ?? 0) * (1 - part) + (data[whole + 1] ?? 0) * part
        low += (v - low) * dull; lower += (low - lower) * dull
        to[(first + i) % count] += lower * loud * shape(i / length)
      }
    })
  }
  const swell = (p: number) => 0.5 - 0.5 * Math.cos(TAU * p), spread = (from: number, to: number) => from + random() * (to - from)
  let work = 0
  const breathe = async () => { if (++work % 24 === 0) await rest() }
  // The hull: far below the original pitch, always there
  for (let at = 0; at < seconds; at += 0.16) { slice(at + random() * 0.1, 1.9, spread(0.19, 0.24), spread(0.04, 0.4), 0.55 * (0.7 + 0.3 * Math.sin(TAU * at / seconds * 3)), random(), 0.16, swell); await breathe() }
  // Plates above it, coming and going
  for (let at = 0; at < seconds; at += 0.24) { const tide = Math.max(0, Math.sin(TAU * at / seconds * 2 + 1)) ** 2; if (tide > 0.05) slice(at, 1.1, spread(0.4, 0.47), spread(0.05, 0.45), 0.3 * tide, random(), 0.3, swell); await breathe() }
  // And now and then something gives, a long way off
  for (const [at, speed, level] of [[3.2, 0.42, 0.5], [11.6, 0.3, 0.62], [19.9, 0.52, 0.36], [20.7, 0.46, 0.3], [30.4, 0.34, 0.55]]) for (let echo = 0; echo < 5; echo++) {
    slice(at + echo * 0.31 + spread(0, 0.05), 0.95 / speed, speed, 0, level * 0.55 ** echo, random(), 0.2 * 0.8 ** echo, p => Math.min(1, p * 60) * (1 - p) ** 1.5); await breathe()
  }
  let peak = 0
  for (const side of out) for (const v of side) peak = Math.max(peak, Math.abs(v))
  if (peak > 0) for (const side of out) for (let i = 0; i < count; i++) side[i] *= 0.8 / peak
  return out
}
