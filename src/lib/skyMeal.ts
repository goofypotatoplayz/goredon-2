import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { SEA } from './clouds'
import { DRAGON, newPose, onIt, type Pose } from './skyDragon'

/**
 * WHAT HAPPENS TO ANYBODY WHO FALLS IN. It has been down there the whole time. Up it comes out of the cloud, shuts its mouth, goes over the top and goes back in, and
 * whoever it was goes with it. There is no getting out of this one: it starts, and it finishes. It is all by the clock, so everybody watching sees the same thing.
 * What it looks like is in components/DragonMeal.tsx. Seconds.
 */
export const MEAL = { /** Something very big goes by underneath */ stirs: 0.15, /** Out of the cloud */ bursts: 1.15, /** Shut */ snaps: 1.72, /** And down it goes */ swallows: 2.5, /** As high as it gets */ top: 3.05, /** Back in, head first, and then all of it */ dives: 4.85, gone: 5.7, over: 6.3 } as const
/** Metres: how high the top of it is, and how far along it gets */
const TOP = -7, LONG = 30
const ROUND = MEAL.dives - MEAL.top
export interface Meal { /** Where they were when they went past the point of it */ from: Vector3; /** Which way it goes over */ yaw: number }
/** Goes across whichever way is clearest: away from the middle of everything and round a bit, so that there is nothing in the way */
export const mealAt = (at: Vector3): Meal => ({ from: at.clone(), yaw: Math.atan2(at.x, at.z) + Math.PI + 0.9 })
const s01 = MathUtils.smoothstep, flat = new Vector3(), lip = new Vector3(), euler = new Euler(0, 0, 0, 'YXZ'), turn = new Quaternion()
const highAt = (t: number) => TOP + (SEA - 5 - TOP) * ((t - MEAL.top) / ROUND) ** 2
/** Where somebody falling is, until something happens about it. It takes them a good deal longer than it should. */
export function fallAt(m: Meal, t: number, out: Vector3) { const k = Math.min(1, t / MEAL.snaps); return out.copy(m.from).setY(MathUtils.lerp(m.from.y, highAt(MEAL.snaps), 1 - (1 - k) ** 1.6)) }
/** Where its mouth is. It is where they are at the moment it shuts, and that is the whole idea. */
export function jawsAt(m: Meal, t: number, out: Vector3) {
  const along = (t - MEAL.snaps) / (MEAL.dives - MEAL.snaps) * LONG; out.set(-Math.sin(m.yaw) * along, 0, -Math.cos(m.yaw) * along); out.x += m.from.x; out.z += m.from.z; out.y = highAt(t); return out
}
/** All of it. `bend` is how far its back is arched over, which is a lot. */
export function mealPose(m: Meal, t: number, out: Pose & { bend: number }) {
  const slope = 2 * (SEA - 5 - TOP) * (t - MEAL.top) / ROUND ** 2, pitch = Math.atan2(slope, LONG / (MEAL.dives - MEAL.snaps)); out.t = t * 1.6; out.flat = 0.25; out.yaw = m.yaw; out.pitch = pitch; out.turn.copy(turn.setFromEuler(euler.set(pitch, m.yaw, Math.sin(t * 2.1) * 0.16)))
  out.at.set(0, 0, 0); onIt(out, 0, JAWS.y, JAWS.up, lip); jawsAt(m, t, out.at).sub(lip); out.bend = 0.05 + 0.085 * s01(t, MEAL.bursts, MEAL.top) ; return out
}
/** The middle of its mouth, in what it was modelled in */
export const JAWS = { y: 0.66, up: -0.3 } as const
export const newMealPose = () => ({ ...newPose(), bend: 0 })
/** Whether there is anything left of them to see */
export const swallowed = (t: number) => t > MEAL.swallows
/** Somewhere to watch it from: off to one side, and a bit below the top. In a headset it stays put. On a screen it starts right over them and swings out. */
export function seatAt(m: Meal, t: number, still: boolean, out: Vector3) {
  const k = still ? 1 : s01(t, MEAL.bursts - 0.5, MEAL.snaps + 0.1), drift = still ? 0 : (t - MEAL.snaps) * 1.1, near = still ? 1 : s01(t, MEAL.snaps + 0.25, MEAL.top), side = MathUtils.lerp(8.5, 16.5, near) + Math.max(0, drift); flat.set(Math.cos(m.yaw), 0, -Math.sin(m.yaw))
  const ahead = MathUtils.lerp(0, LONG * MathUtils.lerp(0.12, 0.42, near), k); out.copy(m.from).addScaledVector(flat, MathUtils.lerp(3.4, side, k)); out.x -= Math.sin(m.yaw) * ahead; out.z -= Math.cos(m.yaw) * ahead; out.y = MathUtils.lerp(m.from.y + 5.2, MathUtils.lerp(-17.5, -15, near) + Math.max(0, drift) * 0.4, k); return out
}
/** And what to look at */
export function gazeAt(m: Meal, t: number, out: Vector3) { const k = s01(t, MEAL.bursts, MEAL.snaps + 0.15); fallAt(m, Math.min(t, MEAL.snaps), out); return out.lerp(jawsAt(m, Math.min(t, MEAL.dives + 0.1), lip), k).add(flat.set(0, k * 1.2 - (1 - k) * 2.2, 0)) }
export const LENGTH = (1 - DRAGON.tail) * DRAGON.size
