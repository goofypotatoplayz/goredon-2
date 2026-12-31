import { FLESH, inFlesh, type Spot } from './cargoLayout'
import { CLOTHES_IDS, GEAR_IDS, HAT_IDS, HEADWEAR, OUTFITS, type Cosmetic, type GearId, type Outfit } from './cosmetics'

/** Whose skin the Mimic has on: everything there is to see of a player */
export interface Look {
  /** The player it was copied from, or null for somebody who never existed */
  id: string | null
  name: string
  color: string
  cosmetic: Cosmetic
  outfit: Outfit
  plushie: boolean
  gear?: GearId[]
  glow: number
}

/** Bullets it takes, whichever gun they come from */
export const MIMIC_SHOTS = 60
/** The skin bursts this long into coming out, and it is on its feet and hungry by the end */
export const SHED_AT = 1.15, REVEAL = 3.5
/** How close somebody has to come before it talks, and how long that takes */
export const GREET_REACH = 2.5, GREETING = 2.7
/** It notices company from here. It gets impatient, too. */
export const BECKON_REACH = 12, PATIENCE = 15
/** Further behind than the first and it waits; closer than the second and it walks on */
export const LAGGING = 5.5, FOLLOWING = 3.4
/** Seconds it goes about skinless, with nobody looking, before it puts something on */
export const REGROW = 30
/** The victim's skin is on this long after the end of the last one who wore it */
export const DRESSED = 1.1
export const CLIPS = 3

/** People who sound as if they have a headset and a bedtime */
const NAMES = ['Tyler', 'jordan_vr', 'Mason07', 'emma.k', 'BigDave', 'Liam', 'sophieee', 'Marcus', 'xX_Kev_Xx', 'NotAaron', 'chloe', 'Dylan2', 'josh from work', 'Riley', 'abby', 'Noah_', 'gregory', 'Isaac', 'MeganPlays', 'Ethan', 'tim (real)', 'Hannah B', 'Lucas', 'zoe99', 'just matt', 'Caleb', 'ur mom', 'Olly', 'Priya', 'Dan']
const PAINTS = ['#05cdff', '#39ff14', '#ff007f', '#ffd700', '#8a2be2', '#ff8800', '#f0f4f8', '#1a1f24', '#ff2233', '#10b981', '#3d6bff', '#c78bff', '#ff9ecb', '#7a5230']
const one = <T>(from: readonly T[], random: () => number) => from[Math.min(from.length - 1, Math.floor(random() * from.length))]
/** Somebody believable who does not exist */
export function stranger(random: () => number): Look {
  return { id: null, name: one(NAMES, random), color: one(PAINTS, random), cosmetic: random() < 0.3 ? 'none' : one(HAT_IDS, random), outfit: random() < 0.45 ? 'none' : one(CLOTHES_IDS, random), plushie: random() < 0.25, glow: random() < 0.2 ? 0.6 : 0 }
}
/** Whom to be. Anybody in the room will do, but not whoever is about to meet it: people know their own face. */
export function pickLook(looks: readonly Look[], meeting: string | null, random: () => number): Look {
  if (looks.length < 2) return stranger(random)
  const others = looks.filter(look => look.id !== meeting)
  return { ...one(others.length ? others : looks, random) }
}

/** Other browsers send this, so all of it is checked. */
export function readLook(value: unknown): Look | null {
  const v = value as Partial<Record<keyof Look, unknown>> | null | undefined
  if (!v || typeof v.name !== 'string') return null
  return {
    id: typeof v.id === 'string' ? v.id.slice(0, 64) : null, name: v.name.trim().slice(0, 24) || 'Tyler', color: typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#05cdff',
    cosmetic: HEADWEAR.find(hat => hat === v.cosmetic) ?? 'none', outfit: OUTFITS.find(item => item === v.outfit) ?? 'none', plushie: v.plushie === true, gear: Array.isArray(v.gear) ? GEAR_IDS.filter(id => (v.gear as unknown[]).includes(id)) : [], glow: Math.min(1, Math.max(0, Number(v.glow) || 0)),
  }
}

/** Whether the flesh room is shut: from the moment it drops the act in there until it has finished eating */
export const doorShut = (s: (Spot & { kind: string; mode: string; time: number }) | undefined, burst: number) =>
  !!s && s.kind === 'mimic' && inFlesh(s.x, s.z) && (s.mode === 'reveal' || s.mode === 'grapple' || s.mode === 'crush' && s.time < burst + 1.6)
/** How far in somebody has to come before there is no getting back to the door */
export const TRAPPED = 1.5
export const DEN = FLESH.den
