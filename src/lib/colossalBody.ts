import { Quaternion, Vector3, type Object3D } from 'three'
import { colossal } from './colossal'
import { game, VACUUM } from './colossalGame'
import { FLOATS, gut, inAcid, lifted } from './colossalGut'
import { LAND } from './colossalLimp'
import { comfort } from './comfort'

/**
 * WHAT BEING THAT SIZE DOES TO A BODY. Air that pushes, acid that holds people up, a leg that is not doing what it is told, and a floor
 * that arrives all at once. In the metres of whoever it is happening to. Whoever moves the player asks here (routes/index.tsx).
 */
const v = new Vector3(), head = new Vector3(), turn = new Quaternion(), none = new Quaternion(), shook = new Quaternion(), AXIS = new Vector3(0.3, 0.2, 1).normalize()
/** Metres a second somebody with a limp can manage, how fast anybody swims in that, and how much of a stroke is worth having */
export const LIMPS = 4.6 * LAND.slow, SWIMS = 2.1, STROKE = 2.6
/** How deep in it they are, in their own metres. Nobody in the Roomba, or in a chest, or on their way anywhere, is in any. */
export const wadingIn = (feet: Vector3) => { const g = colossal.gut; return colossal.tiny && g && g.who !== VACUUM && !g.chest && !g.way && !g.ends ? inAcid(feet, gut.clock) : 0 }
/** Before anything is moved. `way` is wherever they would like to go, if they are asking. Hands are how fast each of those is going, if it is free. */
export function pushes(going: Vector3, feet: Vector3, dt: number, way: Vector3 | null, hands: readonly Vector3[]): number {
  going.add(colossal.wind); colossal.wind.set(0, 0, 0); const deep = wadingIn(feet)
  if (deep > 0) {
    const share = Math.min(1, deep / FLOATS.at); going.y += lifted(deep) * dt; going.multiplyScalar(Math.exp(-FLOATS.drag * share * dt))
    if (deep > FLOATS.at * 0.55) { if (way?.lengthSq()) { going.x += (way.x * SWIMS - going.x) * Math.min(1, dt * 3); going.z += (way.z * SWIMS - going.z) * Math.min(1, dt * 3) } for (const hand of hands) going.addScaledVector(v.copy(hand).setY(hand.y * 0.4).clampLength(0, 4), -STROKE * dt) }
  }
  if (colossal.lame && !colossal.aloft && !colossal.limp) { const fast = Math.hypot(going.x, going.z); if (fast > LIMPS) { going.x *= LIMPS / fast; going.z *= LIMPS / fast } }
  colossal.speed.copy(going).divideScalar(colossal.K); return deep
}
/** And after. What it hit, going by how much of its speed it has not got any more. A long way along is not as bad as a long way down. */
export function impact(was: Readonly<Vector3>, is: Vector3, floor: boolean, now: number) {
  if (!colossal.tiny || colossal.gut) { if (colossal.limp && floor) colossal.limp.land(); return } const flying = colossal.aloft || !!colossal.limp && colossal.limp.down < 0
  // Nobody lands on their feet after that. They go off the walls and along the floor like anything else would.
  const rag = flying && !!colossal.limp
  if (rag && floor && was.y < -LAND.springs) { game.landed(Math.hypot(was.y, Math.hypot(was.x, was.z) * 0.6) * LAND.loose, colossal.at, now, false); is.set(was.x * 0.72, -was.y * LAND.floor, was.z * 0.72); return }
  if (rag && floor) { is.x = was.x * 0.8; is.z = was.z * 0.8 }
  if (floor && was.y < 0) { const hard = Math.hypot(was.y, flying ? Math.hypot(was.x, was.z) * 0.6 : 0) * (rag ? LAND.loose : 1); if (hard > LAND.hurts || flying) game.landed(hard, colossal.at, now) }
  else if (flying) { const lost = Math.hypot(was.x - is.x, was.z - is.z); if (lost > 7) { if (rag) { is.x += (is.x - was.x) * LAND.wall; is.z += (is.z - was.z) * LAND.wall } game.landed(lost * (rag ? LAND.loose : 1), colossal.at, now, false) } }
}
/** How hard everything is shaking, in a headset as well. Only for things that went off. */
export const shock = { quake: 0, time: 0, shake(hard: number) { shock.quake = Math.min(1, Math.max(shock.quake, hard)) } }
/** Whoever is in there sees out of the head, and the head is going round. It turns about itself, so it stays wherever it was. Turned down with the rest of the shaking. */
export function headOf(node: Object3D, eyes: Readonly<Vector3>, dt: number, headset: boolean) {
  const { limp } = colossal, { shake } = comfort.get(); shock.quake *= Math.exp(-2.4 * dt); if (shock.quake < 0.004) shock.quake = 0; shock.time += dt
  const spins = !!limp && limp.step(dt); if (limp && !spins) colossal.limp = null; if (!shake || !spins && !(headset && shock.quake)) return
  const t = shock.time, k = headset ? shock.quake ** 2 * shake : 0; turn.copy(none); if (spins) turn.slerp(limp!.head, shake); if (k) turn.multiply(shook.setFromAxisAngle(AXIS, Math.sin(t * 43) * 0.012 * k))
  head.copy(eyes); node.quaternion.copy(turn); node.position.copy(head).sub(v.copy(head).applyQuaternion(turn)); if (k) node.position.add(v.set(Math.sin(t * 57) * 0.016, Math.sin(t * 71 + 1) * 0.016, Math.sin(t * 49 + 2) * 0.01).multiplyScalar(k))
}
