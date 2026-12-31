import type { Torn } from '@/lib/btm'
import { isTorn } from '@/lib/btm'
import { beating, type Beaten, type Mark } from '@/lib/beating'
import { createWounds, TORN_AT, type Wounds } from './Gore'

/**
 * WHERE EVERYBODY ELSE BLEEDS. The dummy in the lobby has always been marked wherever he was hit, and soaked through from there.
 * This is the same skin and the same stains, on every other body in the game: it only has to be told what has happened to them.
 */
export interface Soaking { head: Wounds; torso: Wounds; bump: Wounds; uppers: [Wounds, Wounds]; fores: [Wounds, Wounds] }
export const newSoaking = (): Soaking => ({ head: createWounds(), torso: createWounds(), bump: createWounds(), uppers: [createWounds(), createWounds()], fores: [createWounds(), createWounds()] })
export interface Hurts { torn: Torn; /** Whatever somebody has hold of, and is pulling */ pulled?: Torn; health?: number; /** Shot away: the front of the head, the chest, and each arm from the elbow and from the wrist */ skull?: boolean; chest?: boolean; shot?: readonly [readonly [boolean, boolean], readonly [boolean, boolean]]; /** Died of something that does not leave a hole in the right place */ battered?: boolean; /** Wherever they have been hit */ marks?: readonly Mark[] }

/** A capsule with its middle at the middle of a chest, and the plate on the front of it, which is a ball a third as deep as it is wide */
const CHEST: readonly (readonly [number, number, number])[] = [[-0.215, 0.16, 0], [0.215, 0.16, 0], [0, 0.285, 0], [0, 0.03, -0.24], [0, -0.07, -0.235], [0.1, 0.1, -0.225]]
const PLATE = CHEST.map(([x, y, z]) => [x, y - 0.02, (z + 0.18) / 0.35] as const), HEAD: readonly (readonly [number, number, number])[] = [[-0.073, 0.03, -0.247], [0.073, 0.03, -0.247], [0, -0.09, -0.244], [0, -0.255, 0], [0.12, 0.17, -0.155], [0, 0.23, -0.12]]
/** Marks, or lets go of, one spot. It spreads by itself, as fast as the dummy's do. */
const mark = (wounds: Wounds, slot: number, [x, y, z]: readonly [number, number, number], most: number, dt: number) => { const w = wounds[slot]; if (most <= 0) { w.w = Math.max(0, w.w - dt * 0.5); return } if (w.w <= 0) w.set(x, y, z, Math.min(most, 0.4)); else { w.x = x; w.y = y; w.z = z; w.w = w.w > most ? Math.max(most, w.w - dt * 0.2) : Math.min(most, w.w + dt * 0.24) } }
/** Puts every mark where the blow landed. The plate on the front of a chest gets the same ones as the chest behind it. */
const beat = (on: Soaking, marks: readonly Mark[], dt: number) => {
  const now = performance.now(), put = (wounds: Wounds, part: Beaten, plate = false) => {
    let slot = TORN_AT; for (const m of marks) { if (m.part !== part || slot >= wounds.length) continue; const w = wounds[slot++], most = beating.showing(m, now); w.set(m.at.x, plate ? m.at.y - 0.02 : m.at.y, plate ? (m.at.z + 0.18) / 0.35 : m.at.z, w.w > most ? most : Math.min(most, Math.max(w.w, most * 0.5) + dt * 1.6)) }
    for (; slot < wounds.length; slot++) wounds[slot].w = Math.max(0, wounds[slot].w - dt * 0.5)
  }
  put(on.head, 'head'); put(on.torso, 'chest'); put(on.bump, 'chest', true); put(on.uppers[0], 'left-arm'); put(on.uppers[1], 'right-arm'); put(on.fores[0], 'left-forearm'); put(on.fores[1], 'right-forearm')
}
export function soak(on: Soaking, { torn, pulled = 0, health = 100, skull = false, chest = false, shot, battered = false, marks = [] }: Hurts, dt: number) {
  beat(on, marks, dt)
  const off = (limb: Parameters<typeof isTorn>[1]) => isTorn(torn, limb) ? 1 : isTorn(pulled, limb) ? 0.62 : 0, hurt = battered ? 1 : Math.max(0, 1 - health / 100)
  const middle = [off('left-arm'), off('right-arm'), off('head'), chest ? 1 : hurt > 0.45 ? hurt * 0.7 : 0, off('belly'), hurt > 0.15 ? 0.25 + hurt * 0.75 : 0]
  middle.forEach((most, i) => { mark(on.torso, i, CHEST[i], most, dt); mark(on.bump, i, PLATE[i], most, dt) })
  ;[off('left-eye'), off('right-eye'), off('mouth'), off('head'), hurt > 0.3 ? 0.2 + hurt * 0.6 : 0, skull ? 1 : 0].forEach((most, i) => mark(on.head, i, HEAD[i], most, dt))
  // Up an arm is towards whatever is on the end of it, and an arm is one long whatever length it is
  for (const i of [0, 1] as const) { const [elbow, wrist] = shot?.[i] ?? [false, false]; mark(on.uppers[i], 0, [i ? -0.07 : 0.07, 0.42, 0], elbow ? 1 : 0, dt); mark(on.uppers[i], 1, [i ? 0.06 : -0.06, 0.05, -0.05], hurt > 0.5 ? hurt * 0.8 : 0, dt); mark(on.fores[i], 0, [i ? -0.06 : 0.06, 0.44, 0], wrist ? 1 : 0, dt); mark(on.fores[i], 1, [0.03, -0.1, -0.06], hurt > 0.65 ? hurt * 0.8 : 0, dt) }
}
