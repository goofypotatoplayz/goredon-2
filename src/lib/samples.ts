import { getAudio } from './audioOutput'

/** Recordings the game plays from memory */
const FILES = {
  gun: '/audio/gun-shot.mp3',
  groan: '/audio/creature-groan.mp3',
  rip: '/audio/gore-rip.mp3',
  crack: '/audio/metal-crack.mp3',
  scream: '/audio/jumpscare.mp3',
  mimic0: '/audio/mimic-1.mp3',
  mimic1: '/audio/mimic-2.mp3',
  mimic2: '/audio/mimic-3.mp3',
  // What six of the Monsters' things really sound like
  saw: '/audio/saw-run.mp3',
  wire: '/audio/live-wire.mp3',
  running: '/audio/subject-run.mp3',
  spring: '/audio/spring-launch.mp3',
  pump: '/audio/shotgun-pump.mp3',
  shotgun: '/audio/shotgun-fire.mp3',
  // Last Call
  vomit: '/audio/last-call-vomit.mp3',
  cup: '/audio/last-call-cup.mp3',
  headfall: '/audio/last-call-head.mp3',
  // The Clouds
  thunder: '/audio/sky-thunder.mp3',
  faraway: '/audio/sky-thunder-far.mp3',
  dragon: '/audio/sky-dragon.mp3',
} as const
export type SampleId = keyof typeof FILES

const loaded = new Map<SampleId, AudioBuffer>(), loading = new Map<SampleId, Promise<AudioBuffer | null>>()

/** How many samples of nothing a recording starts with. MP3s always carry some, and a gun that is late feels broken. */
export function leadIn(channels: readonly Float32Array[], rate: number) {
  let peak = 0
  for (const data of channels) for (const v of data) peak = Math.max(peak, Math.abs(v))
  let first = channels[0]?.length ?? 0
  for (const data of channels) for (let i = 0; i < first; i++) if (Math.abs(data[i]) > peak * 0.025) { first = i; break }
  return { start: Math.max(0, first - Math.round(rate * 0.002)), peak }
}
/** Starts on the first real sound, at a known loudness, with both ends eased to nothing so neither can click */
function tidy(ctx: AudioContext, raw: AudioBuffer) {
  const channels = Array.from({ length: raw.numberOfChannels }, (_, i) => raw.getChannelData(i)), { start, peak } = leadIn(channels, raw.sampleRate)
  const length = Math.max(1, raw.length - start), clean = ctx.createBuffer(channels.length, length, raw.sampleRate), gain = peak > 0 ? 0.9 / peak : 1, into = raw.sampleRate * 0.0015, out = raw.sampleRate * 0.02
  channels.forEach((data, n) => { const to = clean.getChannelData(n); for (let i = 0; i < length; i++) to[i] = data[start + i] * gain * Math.min(1, i / into, (length - i) / out) })
  return clean
}
export function loadSample(id: SampleId): Promise<AudioBuffer | null> {
  let job = loading.get(id)
  if (job) return job
  const ctx = getAudio()
  if (!ctx) return Promise.resolve(null)
  job = fetch(FILES[id])
    .then(reply => { if (!reply.ok) throw new Error(String(reply.status)); return reply.arrayBuffer() })
    .then(bytes => ctx.decodeAudioData(bytes))
    .then(raw => { const clean = tidy(ctx, raw); loaded.set(id, clean); return clean })
    .catch(() => { loading.delete(id); return null }) // The made-up sound stands in, and the next one tries again
  loading.set(id, job)
  return job
}
/** The recording if it has arrived. Asks for it if not. */
export function getSample(id: SampleId): AudioBuffer | null {
  const ready = loaded.get(id)
  if (!ready) void loadSample(id)
  return ready ?? null
}
/** Only ever heard in the one place, and a good deal of them for anybody who never goes there. They are asked for on the way in (components/CloudsPlay.tsx). */
const LATER: readonly SampleId[] = ['thunder', 'faraway', 'dragon']
export function loadSamples(which: readonly SampleId[] = (Object.keys(FILES) as SampleId[]).filter(id => !LATER.includes(id))) { for (const id of which) void loadSample(id) }
export const loadSky = () => loadSamples(LATER)
