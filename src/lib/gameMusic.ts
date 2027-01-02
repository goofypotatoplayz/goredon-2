import type { GameMap } from '@/components/MapTravel'
import { getAudio, speakers, tape } from './audioOutput'
import { loadSample } from './samples'
import { stretchCrack } from './shipGroan'

type Song = { src: string; volume: number }
/** The cargo ship has no tune. It groans, and that comes from `groan` below. */
const TRACKS: Record<GameMap, Song | null> = {
  ship: { src: '/audio/ship-ambient.mp3', volume: 0.55 },
  cargo: null,
  /** The only thing there is to hear between one round and the next */
  lastcall: { src: '/audio/last-call-ambience.mp3', volume: 0.6 },
  mall: null,
  /** There is only the wind */
  clouds: null,
  sandbox: { src: '/audio/synth-kobra.mp3', volume: 0.34 },
  /** An empty head, to have on while other people are being trodden on. Not to be heard from inside anybody: see `hushMusic`. */
  colossal: { src: '/audio/brain-empty.mp3', volume: 0.42 },
  'challenge-easy': { src: '/audio/challenge-easy.mp3', volume: 0.55 },
  'challenge-hard': { src: '/audio/challenge-hard.mp3', volume: 0.55 },
  'challenge-impossible': { src: '/audio/challenge-impossible.mp3', volume: 0.55 },
}
const GROAN_VOLUME = 0.6
/** A song dips over its last and first moments, so nobody hears the join when it starts again */
const SEAM = 1.6
const TICK = 40

// Every map shares one audio element, so two tracks can never overlap. It also means the
// first click unlocks playback for all later tracks, including ones started from inside VR.
let player: HTMLAudioElement | null = null
let current: GameMap | null = null
let muted = false
let duck = 1
let duckedUntil = 0
/** Somewhere music does not get to: the inside of a stomach. Not at all, or as good as. */
let hush = 1
let restore: ReturnType<typeof setTimeout> | null = null
let fader: ReturnType<typeof setInterval> | null = null
/** How loud the music is in a video being recorded: the copy taken from the player ignores its volume. */
let taped: GainNode | null = null

/** 0 at the very ends of a song, 1 everywhere else */
export const seam = (at: number, length: number) => Number.isFinite(length) && length > SEAM * 3 ? Math.min(1, Math.max(0.02, at / SEAM), Math.max(0.02, (length - at) / SEAM)) : 1
/** Moves part of the way to where it should be. Straight jumps in volume are heard as clicks. */
export const ease = (from: number, to: number) => Math.abs(to - from) < 0.004 ? to : from + (to - from) * (to < from ? 0.45 : 0.14)

const wanted = () => player && current ? (TRACKS[current]?.volume ?? 0) * duck * hush * seam(player.currentTime, player.duration) : 0
function follow() {
  if (player) player.volume = Math.min(1, Math.max(0, ease(player.volume, wanted())))
  if (taped && player) taped.gain.setTargetAtTime(muted ? 0 : player.volume, taped.context.currentTime, 0.03)
  if (!player || player.paused) { if (fader) clearInterval(fader); fader = null }
}

// ---- The ship itself ---------------------------------------------------------------------------
let groanLoop: Promise<AudioBuffer | null> | null = null
let groan: { gain: GainNode; source: AudioBufferSourceNode | null } | null = null
const pause = () => new Promise<void>(resolve => { setTimeout(resolve, 0) })
/** Worked out once, a little at a time so the picture never stutters */
function drawGroan(ctx: AudioContext) {
  return groanLoop ??= loadSample('crack').then(async crack => {
    if (!crack) { groanLoop = null; return null }
    const rate = 22050, sides = await stretchCrack(Array.from({ length: crack.numberOfChannels }, (_, i) => crack.getChannelData(i)), crack.sampleRate, rate, undefined, undefined, pause)
    const buffer = ctx.createBuffer(2, sides[0].length, rate)
    sides.forEach((side, i) => buffer.copyToChannel(side, i))
    return buffer
  })
}
/** Somewhere with nothing in it to groan: the beach shop, where people wait for a hunt */
let outdoors = false
export const groanLevel = () => muted || outdoors ? 0 : GROAN_VOLUME * duck
/** Whoever is out of earshot of it hears none of it, however long it has been going */
export function setOutdoors(value: boolean) { if (outdoors !== value) { outdoors = value; setVolume() } }
function startGroan() {
  const ctx = getAudio()
  if (!ctx || groan) return
  const mine = groan = { gain: ctx.createGain(), source: null as AudioBufferSourceNode | null }
  mine.gain.gain.value = 0; mine.gain.connect(speakers(ctx))
  void drawGroan(ctx).then(buffer => {
    if (!buffer || groan !== mine) return
    const source = mine.source = ctx.createBufferSource()
    source.buffer = buffer; source.loop = true; source.connect(mine.gain); source.start(0, Math.random() * buffer.duration)
    mine.gain.gain.setTargetAtTime(groanLevel(), ctx.currentTime, 0.9)
  })
}
function stopGroan() {
  const old = groan
  groan = null
  if (!old) return
  const now = old.gain.context.currentTime
  old.gain.gain.cancelScheduledValues(now); old.gain.gain.setTargetAtTime(0, now, 0.12)
  setTimeout(() => { try { old.source?.stop() } catch { /* Never started */ } old.gain.disconnect() }, 900)
}

function setVolume() {
  if (groan) groan.gain.gain.setTargetAtTime(groanLevel(), groan.gain.context.currentTime, duck < 1 ? 0.05 : 0.5)
  if (player && !player.paused) fader ??= setInterval(follow, TICK)
}

/** Turn the music down for a moment, so something more important is heard over it. */
export function duckMusic(level: number, ms: number) {
  const until = Date.now() + ms
  // A deeper dip already under way is left alone
  if (duck < level && until < duckedUntil) return
  duckedUntil = Math.max(until, duckedUntil)
  if (duck !== level) { duck = level; setVolume() }
  if (restore) clearTimeout(restore)
  restore = setTimeout(() => { restore = null; duck = 1; setVolume() }, duckedUntil - Date.now())
}

/** Off, for as long as somebody is somewhere it cannot be heard, and then back to where it had got to. It goes on without them. */
export function hushMusic(quiet: boolean, level = 0) { const next = quiet ? level : 1; if (hush === next) return; hush = next; setVolume() }

export function stopMusic() {
  current = null
  stopGroan()
  if (!player) return
  player.pause()
  player.currentTime = 0
}

/** Loop the track for a map. Safe to call repeatedly: a track already playing is left alone. */
export function playMusic(map: GameMap) {
  const song = TRACKS[map]
  if (current === map && (song ? player && !player.paused : groan)) return
  if (current !== map) { stopMusic(); hush = 1 }
  const changed = current !== map
  current = map
  if (!song) { startGroan(); return }
  player ??= new Audio()
  if (changed || !player.src) { player.src = song.src; player.volume = 0 }
  player.loop = true
  player.muted = muted
  // Rejects when a newer track replaces this one mid-load, or when audio is unavailable.
  void player.play().then(setVolume).catch(() => {})
}

export function setMusicMuted(value: boolean) {
  muted = value
  if (player) player.muted = value
  setVolume()
}

/**
 * Puts the music on the video's soundtrack without touching how it plays: it keeps its own smooth
 * output instead of being routed through the effects. Returns a function that stops the copy.
 */
export function tapeMusic(): () => void {
  const ctx = getAudio()
  const copy = (player as (HTMLAudioElement & { captureStream?: () => MediaStream }) | null)?.captureStream?.()
  if (!ctx || !copy) return () => {}
  const gain = taped = ctx.createGain()
  gain.gain.value = player && !muted && !player.paused ? player.volume : 0
  gain.connect(tape(ctx))
  setVolume()
  let source: MediaStreamAudioSourceNode | null = null
  // Travelling changes the song, which brings a new track along
  const plug = () => {
    source?.disconnect()
    source = copy.getAudioTracks().length ? ctx.createMediaStreamSource(new MediaStream(copy.getAudioTracks().slice(-1))) : null
    source?.connect(gain)
  }
  plug()
  copy.addEventListener('addtrack', plug)
  return () => {
    copy.removeEventListener('addtrack', plug)
    source?.disconnect(); gain.disconnect()
    if (taped === gain) taped = null
  }
}
