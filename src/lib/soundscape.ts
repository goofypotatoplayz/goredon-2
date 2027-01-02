import { FIRES, WARZONE } from './warzone'
import { LAB, LAB_LAMPS } from './laboratory'
import { SANDBOX } from './sandbox'
import { ROOF_UNITS, STREET, STREET_LAMPS } from './stripmall'
import { WEST } from './wildwest'
import { FLAMES, MANOR } from './manor'
import { airOf, AIR_LOUD } from './airs'
import { AREAS, areaAt, canSee, centreOf, PLASMA, SHAFT } from './cargoLayout'
import { DRAFTS } from './clouds'
import { LAMPS, lampLevel } from './cargoProps'
import { getAudio, speakers } from './audioOutput'
import { from, playBubblesSound, playChainSound, playCoinSound, playCreakSound, playDripSound, playFarStepSound, playGroanSound, playKnockSound, playPlateSound, playSlamSound, playTubeSound, playVentSound, playWaveHitSound, playTelegraphSound, playTumbleSound, playVultureSound, setEcho, spot, warmSounds } from './gameSounds'
import { ARCADE, ARCADE_LAMPS } from './arcade'
import { LAMPS as MALL_LAMPS, WAITING } from './mall'
import { LINER, LINER_LAMPS } from './liner'
import { HALL, LIGHTS, PARK, PARK_LAMPS, SLIDES } from './park'
import { waterAt } from './water'
import { round, SILO, SILO_LAMPS } from './silo'
import { colossal } from './colossal'
import { home, WINDOW } from './colossalHome'
import { MACHINE, ROOM } from './colossalRoom'
import { FAN, roomba } from './colossalRoomba'
import { FEEL } from './tuning'

// ---- Machines that never stop ------------------------------------------------------------------
export type Bed = 'room' | 'engine' | 'fans' | 'plasma' | 'thruster' | 'spark' | 'lava' | 'surf' | 'wind' | 'rain' | 'steam'
/** Odd lengths, so no two of them ever line up and the ear never finds the seam */
const SECONDS: Record<Bed, number> = { room: 13.1, engine: 7.3, fans: 5.9, plasma: 11.7, thruster: 8.9, spark: 3.7, lava: 9.7, surf: 17.3, wind: 19.7, rain: 9.1, steam: 7.9 }
const RATE = 24000

/** Draws one machine as a loop whose end runs into its beginning */
export function drawBed(bed: Bed, rate = RATE, random: () => number = Math.random): Float32Array<ArrayBuffer> {
  const length = Math.floor(SECONDS[bed] * rate), overlap = Math.floor(rate * 0.8), raw = new Float32Array(length + overlap)
  let low = 0, lower = 0, mid = 0, band = 0, body = 0, thin = 0, reed = 0, pop = 0, gate = 0, popping = 0
  const wave = (hz: number, t: number, drift = 0) => Math.sin(Math.PI * 2 * hz * t + drift)
  for (let i = 0; i < raw.length; i++) {
    const t = i / rate, white = random() * 2 - 1
    low += (white - low) * 0.02; lower += (low - lower) * 0.02; mid += (white - mid) * 0.18
    const slow = 0.5 + 0.5 * wave(0.17, t), wobble = Math.sin(t * 0.9) * 1.3
    if (bed === 'wind') {
      // Air across a gap: two notes it hunts about between, each only as steady as the wind is
      const gust = 0.35 + 0.65 * Math.max(0, wave(1 / 9.7, t) * 0.6 + wave(1 / 4.1, t, 1.3) * 0.4 + 0.25), f = 2 * Math.sin(Math.PI * (330 + 150 * wave(1 / 11, t) + 210 * gust) / rate), g = 2 * Math.sin(Math.PI * (790 + 260 * wave(1 / 7.3, t, 2) + 240 * gust) / rate)
      body += f * band; band += f * (white * 0.4 - body - band * 0.07); reed += g * thin; thin += g * (white * 0.3 - reed - thin * 0.045)
      raw[i] = (band * 0.13 + thin * 0.05 * gust) * gust * gust + low * 0.9 * gust + lower * 3
    } else raw[i] = bed === 'room' ? lower * 7 + low * 0.5 * slow + wave(41, t, wobble) * 0.05
      : bed === 'engine' ? (wave(38, t) * 0.3 + wave(57.4, t, wobble) * 0.2 + wave(114, t) * 0.05) * (0.8 + 0.2 * wave(4.3, t)) + low * (0.9 + wave(7.1, t) * 0.5)
      : bed === 'fans' ? (mid - low) * 0.3 * (0.8 + 0.2 * wave(11, t)) + wave(238, t) * 0.03 + wave(1124, t, wobble * 2) * 0.008
      : bed === 'plasma' ? wave(55, t, Math.sin(t * 1.7) * 3) * 0.24 + wave(82.6, t, Math.sin(t * 0.7) * 5) * 0.14 + wave(331, t, Math.sin(t * 2.3) * 6) * 0.03 * slow + low * 0.7
      : bed === 'thruster' ? lower * 9 + low * 1.4 * (0.7 + 0.3 * wave(2.9, t)) + wave(29, t) * 0.24
      // Waves: one coming in as the last one is pulled back over the sand
      : bed === 'surf' ? (mid - low) * 0.22 * (0.12 + Math.max(0, wave(1 / 7.3, t)) ** 2 + 0.5 * Math.max(0, wave(1 / 5.1, t, 2)) ** 3) + low * 0.5 * (0.25 + Math.max(0, wave(1 / 7.3, t, 0.6)) ** 2)
      // On boards and canvas: one long hiss with ten thousand separate knocks in it
      : bed === 'rain' ? (white - mid) * 0.05 + (mid - low) * 0.12 * (0.8 + 0.2 * wave(1 / 4.55, t)) + pop * 0.16
      : bed === 'steam' ? (white - mid) * 0.16 * (0.35 + 0.65 * Math.max(0, wave(1 / 7.9, t)) + 0.2 * wave(6.3, t)) + (mid - low) * 0.05
      : bed === 'lava' ? lower * 8 + low * 0.8 + pop * 0.4 : pop * 0.7 + wave(100, t) * 0.07 * Math.sign(wave(50, t))
    // Arcs come in flurries; lava only plops
    if (gate-- <= 0) { gate = rate * (0.03 + random() * 0.4); popping = random() < 0.5 ? 1 : 0 }
    if (bed === 'spark' && popping && random() < 0.004) pop = random() * 2 - 1
    else if (bed === 'lava' && random() < 0.0001) pop = 1
    else if (bed === 'rain' && random() < 0.012) pop = random() * 2 - 1
    pop *= bed === 'spark' ? 0.93 : bed === 'rain' ? 0.86 : 0.9985
  }
  const loop = new Float32Array(length)
  for (let i = 0; i < length; i++) { const blend = Math.min(1, i / overlap); loop[i] = i < overlap ? raw[i] * Math.sqrt(blend) + raw[length + i] * Math.sqrt(1 - blend) : raw[i] }
  // Rumble wanders. Pull the odd high crest back so it never crackles.
  const crest = loop.reduce((most, v) => Math.max(most, Math.abs(v)), 1)
  return crest > 1 ? loop.map(v => v / crest) : loop
}
const drawn = new Map<Bed, AudioBuffer>()
function bedBuffer(ctx: AudioContext, bed: Bed) {
  let buffer = drawn.get(bed)
  if (!buffer) { const data = drawBed(bed); buffer = ctx.createBuffer(1, data.length, RATE); buffer.copyToChannel(data, 0); drawn.set(bed, buffer) }
  return buffer
}

/** BTM has ten: the mall, the silo, the arcade, the liner, the waterpark, the war, the laboratory, the strip mall, the castle, and the beach shop outside all of them */
export type Level = 'ship' | 'cargo' | 'mall' | 'silo' | 'arcade' | 'liner' | 'park' | 'warzone' | 'laboratory' | 'sandbox' | 'shop' | 'challenge' | 'stripmall' | 'wildwest' | 'manor' | 'colossal' | 'lastcall' | 'clouds'
/** Dinner has one recording, and nothing else is allowed to make a sound in there unless somebody is doing something to somebody */
export type Noisy = Exclude<Level, 'lastcall'>
interface Source { bed: Bed; x: number; y: number; z: number; /** Silent beyond this many metres */ reach: number; level: number; /** Follows a bad lamp */ lamp?: number }
const middle = (id: string, y = 1.2) => ({ ...centreOf(AREAS.find(a => a.id === id)!), y })
/** The only thing in Colossal that goes anywhere on its own, or the back end of it, for anybody who is inside */
const hoovered = () => colossal.gut?.who === 'roomba', hoover = (bed: Bed, inside: number, outside: number, reach: number): Source => ({ bed, get x() { return hoovered() ? 0 : roomba.at.x * colossal.K }, get y() { return hoovered() ? FAN.y : 0.06 * colossal.K }, get z() { return hoovered() ? FAN.z : roomba.at.z * colossal.K }, get reach() { return hoovered() ? 26 : reach * colossal.K }, get level() { return (hoovered() ? inside : outside) * (roomba.mode === 'sulk' ? 0.12 : 1) } })
/** The machines on each level. Only the nearest of each kind is ever playing. */
export const MACHINES: Record<Noisy, Source[]> = {
  // Nothing up here runs off anything. There is the wind, and it is stronger the nearer the edge anybody gets.
  clouds: [...DRAFTS.map((d): Source => ({ bed: 'wind', x: d.x, y: 2, z: d.z, reach: 20, level: 0.5 })), { bed: 'wind', x: 0, y: -14, z: 0, reach: 90, level: 0.34 }],
  cargo: [
    // It can be heard before it can be seen
    { bed: 'wind', x: SHAFT.x, y: -2, z: SHAFT.z, reach: 11, level: 0.8 },
    { bed: 'plasma', x: PLASMA.x, y: 3, z: PLASMA.z, reach: 24, level: 0.5 },
    { bed: 'engine', ...middle('engine'), reach: 19, level: 0.55 }, { bed: 'fans', ...middle('server', 1.6), reach: 16, level: 0.5 }, { bed: 'fans', ...middle('captain', 3), reach: 9, level: 0.16 },
    { bed: 'thruster', ...middle('thruster-bay', 2.5), reach: 22, level: 0.6 }, { bed: 'thruster', ...middle('thruster', 2), reach: 17, level: 0.4 },
    ...LAMPS.flatMap((lamp, i): Source[] => lamp.power && lamp.flicker >= 0.5 ? [{ bed: 'spark', x: lamp.x, y: lamp.y, z: lamp.z, reach: 9, level: 0.24, lamp: i }] : []),
  ],
  ship: [{ bed: 'engine', x: 0, y: 3.8, z: 15.6, reach: 26, level: 0.4 }, { bed: 'fans', x: -4.2, y: 0.2, z: 2, reach: 9, level: 0.2 }, { bed: 'fans', x: 5.5, y: 0.2, z: -8, reach: 9, level: 0.2 }, { bed: 'fans', x: -5.5, y: 0.2, z: -14, reach: 9, level: 0.2 }],
  // Only the tubes that are failing, and a pump in a fountain that has been dry for years
  mall: [...MALL_LAMPS.flatMap((lamp): Source[] => lamp.flicker >= 0.5 ? [{ bed: 'spark', x: lamp.x, y: lamp.y, z: lamp.z, reach: 10, level: 0.2 }] : []), { bed: 'fans', x: 0, y: 0.4, z: 0, reach: 12, level: 0.18 }],
  // The sea, and nothing else. What is waiting in the mall can wait in the mall.
  shop: [{ bed: 'surf', x: WAITING.x - 9, y: 1, z: WAITING.z + 5, reach: 22, level: 0.6 }],
  // Wind, coming down through the gap in the doors, and pulled away along the tunnels at the bottom
  silo: [...SILO_LAMPS.flatMap((lamp): Source[] => lamp.flicker >= 0.5 ? [{ bed: 'spark', x: lamp.x, y: lamp.y, z: lamp.z, reach: 9, level: 0.2 }] : []), { bed: 'wind', x: SILO.x - 0.4, y: SILO.doors, z: SILO.z, reach: 70, level: 0.85 }, { bed: 'fans', x: SILO.x - 2.6, y: 18.4, z: SILO.z - 22, reach: 11, level: 0.14 }],
  // Every machine that is still on, and every tube that very nearly is not
  arcade: [...ARCADE_LAMPS.flatMap((lamp): Source[] => lamp.flicker >= 0.5 ? [{ bed: 'spark', x: lamp.x, y: lamp.y, z: lamp.z, reach: 8, level: 0.2 }] : []),
    { bed: 'fans', x: ARCADE.x + 18, y: 2.6, z: ARCADE.z - 12, reach: 12, level: 0.2 }, { bed: 'fans', x: ARCADE.x - 12, y: 3.4, z: ARCADE.z + 4, reach: 12, level: 0.16 },
    // The kitchen, what is left of the cold store, the boiler, and a projector nobody turned off
    ...([[-29.7, 2.5, -4.2, 11, 0.16], [-28, 2.4, -16.5, 10, 0.2], [1.5, 3.8, -18.6, 11, 0.18], [22.2, 3, -31, 12, 0.18]] as const).map(([x, y, z, reach, level]): Source => ({ bed: 'fans', x: ARCADE.x + x, y, z: ARCADE.z + z, reach, level })), { bed: 'engine', x: ARCADE.x + 20.4, y: 1, z: ARCADE.z - 38.6, reach: 13, level: 0.2 }],
  // The weather, wherever it can get in; the sea, along both sides and in at the bow; and what the boilers are still doing
  liner: [...LINER_LAMPS.flatMap((lamp): Source[] => lamp.flicker >= 0.5 ? [{ bed: 'spark', x: lamp.x, y: lamp.y, z: lamp.z, reach: 7, level: 0.16 }] : []),
    ...[-34, -14, 14, 34].map((z): Source => ({ bed: 'wind', x: LINER.x, y: 27, z: LINER.z + z, reach: 24, level: 0.95 })), { bed: 'wind', x: LINER.x, y: 23, z: LINER.z + 1.5, reach: 30, level: 0.7 },
    ...[-52, -30, -10, 10, 30, 50].flatMap(z => [-1, 1].map((side): Source => ({ bed: 'surf', x: LINER.x + side * 13, y: 12, z: LINER.z + z, reach: 21, level: 0.9 }))),
    ...[-52, -36, -22, 18, 34, 52].map((z): Source => ({ bed: 'rain', x: LINER.x, y: Math.abs(z) > 43 ? 18 : 23, z: LINER.z + z, reach: 13, level: 0.6 })), { bed: 'rain', x: LINER.x, y: 10, z: LINER.z + 1, reach: 14, level: 0.34 },
    { bed: 'rain', x: LINER.x, y: 2, z: LINER.z + 15, reach: 17, level: 0.85 }, { bed: 'steam', x: LINER.x - 3.4, y: 5.6, z: LINER.z + 25.2, reach: 12, level: 0.5 }, { bed: 'steam', x: LINER.x + 8.9, y: 5.2, z: LINER.z + 27.4, reach: 10, level: 0.4 }, { bed: 'steam', x: LINER.x - 1.6, y: 2.4, z: LINER.z + 41.6, reach: 10, level: 0.4 }, { bed: 'engine', x: LINER.x, y: 2, z: LINER.z + 25, reach: 18, level: 0.2 }],
  // Wind over the top of the tower and in at both ends of every tube, and water that has never been turned off
  park: [...PARK_LAMPS.flatMap((lamp): Source[] => lamp.flicker >= 0.5 ? [{ bed: 'spark', x: lamp.x, y: lamp.y, z: lamp.z, reach: 8, level: 0.18 }] : []),
    ...LIGHTS.at.map((x): Source => ({ bed: 'wind', x: PARK.x + x, y: PARK.roof, z: PARK.z + 14, reach: 30, level: 0.42 })), { bed: 'wind', x: PARK.x, y: HALL.dome.foot, z: PARK.z + HALL.dome.z, reach: 22, level: 0.5 }, ...SLIDES.filter(s => s.tube).flatMap(s => [s.at[0], s.at[s.at.length - 1]].map((p): Source => ({ bed: 'wind', x: PARK.x + p.x, y: p.y + s.r, z: PARK.z + p.z, reach: 13, level: 0.9 }))),
    { bed: 'surf', x: PARK.x, y: 0, z: PARK.z + HALL.dome.z, reach: 16, level: 0.3 }],
  // Wind over the top of the trench, and whatever is still burning. The guns are somebody else's job.
  warzone: [...[-24, 0, 24].map((x): Source => ({ bed: 'wind', x: WARZONE.x + x, y: 7, z: WARZONE.z, reach: 34, level: 0.8 })), ...FIRES.map(([x, y, z]): Source => ({ bed: 'lava', x: WARZONE.x + x, y, z: WARZONE.z + z, reach: 13, level: 0.4 }))],
  // Tubes that are failing, the machines nobody turned off, and what is keeping the tanks warm
  laboratory: [...LAB_LAMPS.flatMap((l): Source[] => l.flicker >= 0.5 ? [{ bed: 'spark', x: LAB.x + l.x, y: l.y, z: LAB.z + l.z, reach: 8, level: 0.2 }] : []), ...([[20.2, 1.5, 5, 0.3], [-1, 6, 0, 0.16], [6, 1, 22, 0.14]] as const).map(([x, y, z, level]): Source => ({ bed: 'fans', x: LAB.x + x, y, z: LAB.z + z, reach: 13, level })), { bed: 'engine', x: LAB.x + 4, y: 1, z: LAB.z + 22, reach: 17, level: 0.42 }, ...([[-20.8, 2.6, 21.6, 0.42], [-14, 2.9, -24, 0.24], [13, 2.9, 17, 0.24]] as const).map(([x, y, z, level]): Source => ({ bed: 'steam', x: LAB.x + x, y, z: LAB.z + z, reach: 10, level }))],
  // Whatever is keeping the air moving under a roof that size
  sandbox: [{ bed: 'fans', x: SANDBOX.x, y: 13, z: SANDBOX.z, reach: 60, level: 0.2 }],
  // Signs, buzzing, and the only air conditioner on the street that anybody still pays for
  stripmall: [...STREET_LAMPS.flatMap((l): Source[] => l.flicker >= 0.5 ? [{ bed: 'spark', x: STREET.x + l.x, y: l.y, z: STREET.z + l.z, reach: 10, level: 0.22 }] : []), ...ROOF_UNITS.map(([x, y, z]): Source => ({ bed: 'fans', x: STREET.x + x, y, z: STREET.z + z, reach: 12, level: 0.26 })), ...[-22, 22].map((x): Source => ({ bed: 'wind', x: STREET.x + x, y: 9, z: STREET.z + 12, reach: 30, level: 0.34 }))],
  // Wind in both ends of the canyon, up the wash and through the arch, a boiler that nobody has let go out, and a forge that is still warm. Nobody has asked who is seeing to either.
  wildwest: [...([[-98, 12, 0, 40, 0.6], [77, 1, -20, 30, 0.7], [77, 1, 60, 34, 0.6], [0, 14, -70, 36, 0.44], [50, 9, -84, 24, 0.6], [-97, 2, -42, 14, 0.9], [112, 3, 63, 20, 0.8], [-112, 3, 63, 20, 0.8]] as const).map(([x, y, z, reach, level]): Source => ({ bed: 'wind', x: WEST.x + x, y, z: WEST.z + z, reach, level })), { bed: 'steam', x: WEST.x + 21.4, y: 2.4, z: WEST.z + 60, reach: 15, level: 0.4 }, { bed: 'lava', x: WEST.x + 14, y: 2, z: WEST.z + 60, reach: 9, level: 0.34 }, { bed: 'lava', x: WEST.x - 6, y: 1.2, z: WEST.z + 20, reach: 11, level: 0.36 }],
  // Fires in the grates, and wind down the tower, along the rafters and in at both ends of the cloister
  manor: [...FLAMES.filter(f => f.size > 4).map(({ at: [x, y, z] }): Source => ({ bed: 'lava', x: MANOR.x + x, y, z: MANOR.z + z, reach: 11, level: 0.3 })), ...([[16, 15, 18, 24, 0.9], [-32, 11, -16, 26, 0.45], [-42, 2, 34, 18, 0.5], [42, 2, 34, 18, 0.5], [0, 10, 0, 24, 0.24]] as const).map(([x, y, z, reach, level]): Source => ({ bed: 'wind', x: MANOR.x + x, y, z: MANOR.z + z, reach, level }))],
  // A nice quiet room, and one brick machine, humming. It is ten times further off, and carries ten times as far, to anybody that size.
  colossal: [{ bed: 'fans', get x() { return MACHINE.x * colossal.K }, get y() { return 0.7 * colossal.K }, get z() { return MACHINE.z * colossal.K }, get reach() { return 3.4 * colossal.K }, level: 0.09 }, hoover('engine', 0.42, 0.24, 2.6), hoover('steam', 0.5, 0.1, 1.5),
    // Whatever gets in, wherever it is getting in
    ...WINDOW.x.map((x, i): Source => ({ bed: 'wind', get x() { return x * colossal.K }, get y() { return 1.6 * colossal.K }, get z() { return -ROOM.z * colossal.K }, get reach() { return 5.5 * colossal.K }, get level() { const p = home.panes[i]; return (p.broken ? 1 : p.slid) * 0.6 } }))],
  challenge: [{ bed: 'lava', x: 0, y: -3, z: 0, reach: 30, level: 0.55 }],
}

// ---- Things that happen now and then -----------------------------------------------------------
type Event = readonly [weight: number, sound: (volume: number) => void]
const walk = (_volume: number) => {} // Handled below: it takes several sounds
const EVENTS: Record<Noisy, readonly Event[]> = {
  cargo: [[4, playPlateSound], [3, playCreakSound], [2.4, playKnockSound], [2, playVentSound], [2, playDripSound], [1.4, playSlamSound], [1.4, playChainSound], [2.4, walk]],
  ship: [[4, playCreakSound], [2, playVentSound], [2, playKnockSound], [1.5, playDripSound], [0.4, playSlamSound]],
  mall: [[4, playCreakSound], [3, playDripSound], [2.4, playKnockSound], [2, playSlamSound], [1.6, playChainSound], [1.4, playVentSound], [2.6, walk]],
  shop: [],
  silo: [[4.4, playGroanSound], [2.6, playCreakSound], [3, playDripSound], [1.8, playChainSound], [1.6, playKnockSound], [0.9, playSlamSound], [1.8, walk]],
  arcade: [[2.6, playCoinSound], [2.6, playCreakSound], [2, playKnockSound], [1.8, playVentSound], [1.4, playSlamSound], [1.4, playChainSound], [2.6, walk]],
  liner: [[4.6, playGroanSound], [3.4, playCreakSound], [2, playDripSound], [1.8, playChainSound], [1.4, playKnockSound], [1.4, playSlamSound], [2.6, playWaveHitSound], [1.4, walk]],
  park: [[4.6, playTubeSound], [4, playCreakSound], [4.4, playDripSound], [2.4, playGroanSound], [1.6, playKnockSound], [1.2, playChainSound], [0.7, playSlamSound], [1.4, walk]],
  warzone: [[2, playCreakSound], [1.4, playPlateSound], [1, playChainSound], [1, walk]],
  laboratory: [[3.4, playKnockSound], [3, playVentSound], [2.6, playDripSound], [2.4, playCreakSound], [2, playBubblesSound], [1.6, playSlamSound], [1.4, playGroanSound], [1.2, playPlateSound], [2.6, walk]],
  sandbox: [],
  colossal: [],
  clouds: [],
  stripmall: [[3, playDripSound], [2.4, playPlateSound], [2, playChainSound], [1.6, playCreakSound], [1.4, playKnockSound], [0.8, playSlamSound], [2, walk]],
  manor: [[4, playCreakSound], [3, playKnockSound], [2.4, playGroanSound], [2, playDripSound], [1.8, playChainSound], [1.4, playSlamSound], [2.8, walk]],
  wildwest: [[4, playCreakSound], [2.4, playTumbleSound], [2, playVultureSound], [1.8, playKnockSound], [1.4, playSlamSound], [1.4, playChainSound], [0.9, playTelegraphSound], [2, walk]],
  challenge: [[4, playCreakSound], [3, playChainSound], [1.5, playKnockSound], [0.8, playSlamSound]],
}
/** Picks what is heard next: by weight, and never the same thing twice running */
export function nextEvent<T>(events: readonly (readonly [number, T])[], last: T | null, random: () => number): T {
  const open = events.filter(([, sound]) => sound !== last), total = open.reduce((sum, [weight]) => sum + weight, 0)
  let left = random() * total
  for (const [weight, sound] of open) if ((left -= weight) <= 0) return sound
  return open[open.length - 1][1]
}

/** Metres to look each way for water */
const WET = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]] as const
interface Voice { bed: Bed; source: Source | null; gain: GainNode; node: AudioBufferSourceNode; place: ReturnType<typeof spot> }
/** Everything a level sounds like when nothing is happening. */
export class Soundscape {
  private ctx = getAudio()
  private voices: Voice[] = []
  private master: GainNode | null = null
  private wait = 3
  private last: ((volume: number) => void) | null = null
  private steps: { left: number; next: number; x: number; y: number; z: number; dx: number; dz: number } | null = null
  private choose = 0
  private air: { gain: GainNode; node: AudioBufferSourceNode } | null = null
  private near = 0.5

  constructor(private level: Noisy) {
    const { ctx } = this
    if (!ctx) return
    warmSounds()
    this.master = ctx.createGain(); this.master.gain.value = 0
    this.master.connect(speakers(ctx))
    // Indoors, everything hums a little. A shop with its windows open does not.
    if (level !== 'shop' && level !== 'clouds') { const room = this.room = ctx.createBufferSource(); room.buffer = bedBuffer(ctx, 'room'); room.loop = true; room.connect(this.master); room.start() }
    void airOf(ctx, level).then(buffer => {
      if (!buffer || this.ctx !== ctx) return // Gone somewhere else already
      const gain = ctx.createGain(), node = ctx.createBufferSource(); gain.gain.value = 0; node.buffer = buffer; node.loop = true; node.connect(gain).connect(speakers(ctx)); node.start(0, Math.random() * buffer.duration); this.air = { gain, node }
    })
    for (const bed of new Set(MACHINES[level].map(m => m.bed))) {
      const gain = ctx.createGain(), node = ctx.createBufferSource(), place = spot(ctx, { x: 0, y: 0, z: 0 }, true)
      gain.gain.value = 0; node.buffer = bedBuffer(ctx, bed); node.loop = true
      node.connect(gain).connect(place.input); node.start(0, Math.random() * 3)
      this.voices.push({ bed, source: null, gain, node, place })
    }
    setEcho((level === 'ship' ? 0.35 : level === 'cargo' ? 0.75 : level === 'mall' ? 1.15 : level === 'shop' ? 0.12 : level === 'silo' ? 1.5 : level === 'arcade' ? 0.4 : level === 'liner' ? 0.85 : level === 'park' ? 1.35 : level === 'warzone' ? 0.5 : level === 'laboratory' ? 0.95 : level === 'sandbox' ? 0.95 : level === 'stripmall' ? 0.4 : level === 'wildwest' ? 0.55 : level === 'manor' ? 1.45 : level === 'colossal' ? 0.3 : level === 'clouds' ? 0.16 : 1) * FEEL.sound.echo, level === 'silo')
  }
  private room: AudioBufferSourceNode | null = null

  /** `ear` is the player's head. `quiet` holds the odd noises back while something more important is going on. */
  update(dt: number, ear: { x: number; y: number; z: number }, time: number, { muted, quiet }: { muted: boolean; quiet: boolean }) {
    const { ctx, master } = this
    if (!ctx || !master) return
    const now = ctx.currentTime, loud = muted ? 0 : FEEL.sound.ambience
    master.gain.setTargetAtTime(loud * 0.09, now, 0.3)
    const pick = (this.choose -= dt) <= 0
    if (pick) this.choose = 0.25
    // The water is everywhere in the park, and a good deal more of it beside a pool
    if (pick && this.level === 'park') this.near = WET.some(([x, z]) => waterAt(ear.x + x, ear.y, ear.z + z) > -4) ? 1 : 0.5
    this.air?.gain.gain.setTargetAtTime(loud * AIR_LOUD[this.level] * (this.level === 'park' ? this.near : 1) * (quiet ? 0.5 : 1), now, 1.1)
    for (const voice of this.voices) {
      const far = (m: Source) => Math.hypot(m.x - ear.x, m.y - ear.y, m.z - ear.z)
      if (pick) {
        const kin = MACHINES[this.level].filter(m => m.bed === voice.bed), on = kin.filter(m => m.level > 0), best = (on.length ? on : kin).sort((a, b) => far(a) - far(b))[0]
        // Fades out where it was before moving anywhere else
        if (best !== voice.source && voice.gain.gain.value < 0.004) {
          voice.source = best
          voice.place.panner.positionX.value = best.x; voice.place.panner.positionY.value = best.y; voice.place.panner.positionZ.value = best.z
        } else if (best !== voice.source) { voice.gain.gain.setTargetAtTime(0, now, 0.08); continue }
        if (this.level === 'cargo') voice.place.wall.frequency.setTargetAtTime(canSee(ear, best) ? 16000 : 480, now, 0.35)
      }
      const s = voice.source
      if (!s || pick && voice.gain.gain.value > 0 && MACHINES[this.level].indexOf(s) < 0) continue
      // The lava climbs, and the hoover goes wherever it likes
      const { panner } = voice.place; if (Math.abs(panner.positionX.value - s.x) + Math.abs(panner.positionY.value - s.y) + Math.abs(panner.positionZ.value - s.z) > 0.05) { panner.positionX.value = s.x; panner.positionY.value = s.y; panner.positionZ.value = s.z }
      const near = Math.max(0, 1 - far(s) / s.reach) ** 1.6
      // A failing lamp only spits while it is dropping out
      const alive = s.lamp === undefined ? 1 : lampLevel(LAMPS[s.lamp], time) < 0.3 ? 1 : 0.12
      voice.gain.gain.setTargetAtTime(near * s.level * alive * loud, now, s.lamp === undefined ? 0.2 : 0.03)
    }
    if (this.steps) {
      const walker = this.steps
      if ((walker.next -= dt) <= 0) {
        walker.next = 0.52 + Math.random() * 0.12; walker.x += walker.dx; walker.z += walker.dz
        if (!muted && !quiet) from({ x: walker.x, y: walker.y, z: walker.z, muffled: true }, () => playFarStepSound(FEEL.sound.ambience * 0.75))
        if (--walker.left <= 0 || quiet) this.steps = null
      }
    }
    if (!EVENTS[this.level].length) return
    if (quiet) { this.wait = Math.max(this.wait, 2.5); return }
    if ((this.wait -= dt) > 0) return
    const { quietLeast, quietMost } = FEEL.sound
    // Mostly the short end, with the odd long hush
    this.wait = quietLeast + Math.max(0, quietMost - quietLeast) * Math.random() ** 1.7
    const sound = this.last = nextEvent(EVENTS[this.level], this.last, Math.random), turn = Math.random() * Math.PI * 2, away = 6 + Math.random() * 9
    const shaft = this.level === 'silo', ring = round(turn * 180 / Math.PI, 3 + Math.random() * 7)
    // In the silo it is always the shaft that is making the noise, somewhere above or below, wherever it is heard from
    // On the liner most of it is coming from below, and what the sea does it does to the side of her
    const at = this.level === 'liner' ? sound === playWaveHitSound ? { x: LINER.x + (Math.random() < 0.5 ? -12 : 12), y: 12, z: ear.z + (Math.random() - 0.5) * 24 } : { x: ear.x + Math.sin(turn) * away, y: Math.max(0.3, ear.y + (sound === playGroanSound ? -7 : (Math.random() - 0.6) * 6)), z: ear.z + Math.cos(turn) * away } : this.level === 'park' ? { x: ear.x + Math.sin(turn) * away, y: sound === playDripSound ? 0.2 : sound === playTubeSound || sound === playGroanSound ? 6 + Math.random() * 9 : 1 + Math.random() * 6, z: ear.z + Math.cos(turn) * away } : shaft ? { x: SILO.x + ring.x, y: sound === playDripSound ? 0.2 : Math.min(38, Math.max(1, ear.y + (Math.random() - 0.4) * 20)), z: SILO.z + ring.z } : { x: ear.x + Math.sin(turn) * away, y: sound === playDripSound ? 0.2 : 0.5 + Math.random() * 3, z: ear.z + Math.cos(turn) * away }
    if (muted) return
    if (sound === walk) { const heading = turn + (Math.random() - 0.5) * 1.6; this.steps = { left: 4 + Math.floor(Math.random() * 5), next: 0, x: at.x, y: shaft || this.level === 'liner' ? at.y : 0.1, z: at.z, dx: Math.sin(heading) * 0.8, dz: Math.cos(heading) * 0.8 }; return }
    from({ ...at, muffled: this.level === 'liner' && sound !== playWaveHitSound || shaft && Math.hypot(ear.x - SILO.x, ear.z - SILO.z) > SILO.r + 1.5 || this.level === 'cargo' && (!areaAt(at.x, at.z) || !canSee(ear, at)) }, () => sound(FEEL.sound.ambience * (0.5 + Math.random() * 0.45)))
  }
  stop() {
    const { ctx, voices, room, master, air } = this
    this.voices = []; this.air = null; this.ctx = null; this.master = null; this.room = null
    if (!ctx) return
    // Down to nothing first. A machine cut off mid-hum is a loud click.
    for (const gain of [master, air?.gain, ...voices.map(voice => voice.gain)]) { gain?.gain.cancelScheduledValues(ctx.currentTime); gain?.gain.setTargetAtTime(0, ctx.currentTime, 0.06) }
    setTimeout(() => {
      voices.forEach(voice => { try { voice.node.stop() } catch { /* Never started */ } voice.gain.disconnect(); voice.place.panner.disconnect(); voice.place.wall.disconnect() })
      try { air?.node.stop() } catch { /* Never started */ } air?.gain.disconnect()
      try { room?.stop() } catch { /* Never started */ }
      master?.disconnect()
    }, 500)
  }
}
