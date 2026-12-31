import { bloody } from './beastFinish'
import { Vector3 } from 'three'
import { blood, type OrganKind } from './blood'
import type { Part } from './duel'
import { from, playBlowApartSound, playMeltSound, playCrunchSound, playFleshHitSound, playSnapSound, playSpurtSound, playTearSound } from './gameSounds'

const LIMB = { drops: 130, jet: 95, gibs: 16, pool: 0.55, organs: ['rib'] as OrganKind[] }
/** What comes out of each part when it goes. People have far more in them than monsters do. */
const INSIDES: Record<Part, { drops: number; jet: number; gibs: number; pool: number; organs: OrganKind[] }> = {
  head: { drops: 190, jet: 130, gibs: 24, pool: 0.7, organs: ['brain', 'eye', 'tooth', 'tooth', 'tooth', 'tooth'] },
  chest: { drops: 210, jet: 130, gibs: 28, pool: 0.85, organs: ['lung', 'liver', 'kidney', 'gut', 'gut', 'rib', 'rib'] },
  'left-arm': LIMB, 'right-arm': LIMB, 'left-forearm': LIMB, 'right-forearm': LIMB,
  'left-hand': { drops: 90, jet: 60, gibs: 11, pool: 0.4, organs: [] }, 'right-hand': { drops: 90, jet: 60, gibs: 11, pool: 0.4, organs: [] },
}
const EVERYTHING: OrganKind[] = ['heart', 'brain', 'lung', 'lung', 'liver', 'kidney', 'kidney', 'gut', 'gut', 'gut', 'eye', 'eye', 'rib', 'rib', 'tooth', 'tooth']
const along = new Vector3(), up = new Vector3(), back = new Vector3()

/** Blows one part of a player open. `fresh` is false when there was not much of it left to blow. */
export function blowApart(part: Part, at: Vector3, aim: Vector3, { fresh, dead, loud, muffled }: { fresh: boolean; dead: boolean; /** 1 next to it, 0 out of earshot */ loud: number; muffled: boolean }) {
  const { drops, jet, gibs, pool, organs } = INSIDES[part], much = fresh ? 1 : 0.4
  along.copy(aim).normalize(); back.copy(along).negate().setY(0.35)
  blood.burst(at, drops * much, 4.2, 0.021)
  // Out of the far side with the bullet, and some of it back at whoever fired
  blood.spray(at, up.copy(along).setY(along.y + 0.15), { count: jet * much, speed: 6.4, spread: 0.42, size: 0.023 })
  blood.spray(at, back, { count: jet * much * 0.4, speed: 3.4, spread: 0.6, size: 0.015 })
  blood.gibs(at, Math.ceil(gibs * much), 3.2); blood.pool(at, pool * (0.6 + 0.4 * much))
  if (fresh) for (const organ of organs) blood.organ(at, organ, 2.4)
  // What it was hanging by does not go with it, and whatever is behind them gets the shape of it
  if (fresh) for (const far of [0.5, 1, 1.6]) blood.slap(back.copy(at).addScaledVector(along, far), along, 0.03 + 0.02 * much)
  if (dead) {
    // There is nothing keeping the rest of it in either
    blood.burst(at, 330, 5.6, 0.027); blood.gibs(at, 55, 4.4)
    for (const organ of EVERYTHING) blood.organ(at, organ, 3.1)
    for (const size of [1.25, 0.95, 0.7]) blood.pool(at, size)
  }
  from({ x: at.x, y: at.y, z: at.z, muffled }, () => {
    playFleshHitSound(loud); playCrunchSound(loud * (dead ? 1 : 0.75))
    if (fresh || dead) { playTearSound(loud * (dead ? 1 : 0.7)); playSnapSound(loud) }
    if (dead) playSpurtSound(loud)
  })
}

/** Something comes off that is not a whole part of anybody: an eye, what was in their belly, or most of their mouth */
export function pullOut(what: 'eye' | 'belly' | 'mouth', at: Vector3, aim: Vector3, loud: number) {
  along.copy(aim).normalize()
  if (what === 'belly') {
    blood.burst(at, 120, 2.6, 0.02); blood.spray(at, along, { count: 80, speed: 3.2, spread: 0.6, size: 0.022 })
    blood.gibs(at, 14, 2); blood.pool(at, 0.7)
    for (const organ of ['gut', 'gut', 'kidney', 'liver'] as const) blood.organ(at, organ, 1.5)
  } else if (what === 'eye') { blood.burst(at, 40, 2, 0.013); blood.spray(at, along, { count: 60, speed: 3.6, spread: 0.3, size: 0.014 }) }
  else {
    blood.burst(at, 34, 2.4, 0.013); blood.spray(at, along, { count: 44, speed: 4, spread: 0.45, size: 0.014 }); blood.gibs(at, 5, 1.8)
    for (let i = 0; i < 4; i++) blood.organ(at, 'tooth', 2.2)
  }
  from({ x: at.x, y: at.y, z: at.z }, () => {
    playFleshHitSound(loud * (what === 'eye' ? 0.6 : 0.9))
    if (what === 'mouth') playCrunchSound(loud * 0.8); else playTearSound(loud * (what === 'eye' ? 0.6 : 1))
    if (what === 'belly') playSpurtSound(loud); if (what === 'eye') playSnapSound(loud * 0.5)
  })
}

/** Everything somebody was, in every direction there is, with a bit more of it going the way the anchor went */
export function burstApart(at: Vector3, aim: Vector3, floor: number, loud: number) {
  along.copy(aim).setY(0.05).normalize()
  blood.burst(at, 420, 7.4, 0.03)
  // Fans of it, low, and then up at whatever is overhead
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3; blood.spray(at, up.set(Math.sin(a), i % 3 ? 0.25 : 1.1, Math.cos(a)), { count: 44, speed: 7.5 + i % 3 * 1.4, spread: 0.3, size: 0.024 }) }
  blood.spray(at, along, { count: 170, speed: 10, spread: 0.45, size: 0.03 }); blood.gibs(at, 80, 6.2)
  for (const organ of EVERYTHING) blood.organ(at, organ, 5.4)
  back.set(at.x, floor + 0.05, at.z); for (const size of [1.5, 1.15, 0.8]) blood.pool(back, size)
  from({ x: at.x, y: at.y, z: at.z }, () => { playBlowApartSound(loud); playFleshHitSound(loud); playCrunchSound(loud); playSpurtSound(loud); playSnapSound(loud) })
}
/** Runs down off their own bones. It is a slow one, so most of the mess is made by whatever draws it. */
export function melt(at: Vector3, floor: number, loud: number) {
  for (const tell of blood.near) tell(at, 1.5)
  blood.burst(at, 26, 1.8, 0.014); back.set(at.x, floor + 0.05, at.z); blood.pool(back, 0.7)
  from({ x: at.x, y: at.y, z: at.z }, () => { playMeltSound(Math.min(1, loud * 1.25)); playFleshHitSound(loud * 0.5) })
}

const pulling = new Vector3(), hole = new Vector3()
/** An arm or a head, right off: what was in it, what it was hanging by, and what was behind it, and all of it up the walls */
export function ripApart(what: 'arm' | 'head', at: Vector3, aim: Vector3, /** How big whoever it was looks from here. Giants and people in their hands have a mess of their own. */ k = 1) {
  if (k > 2 || k < 0.5) return
  bloody(); const head = what === 'head'; hole.copy(at); pulling.copy(aim); if (pulling.lengthSq() < 1e-6) pulling.set(0, 1, 0); pulling.normalize()
  blood.burst(hole, head ? 230 : 170, 4.8, 0.022)
  // After whatever has just gone, as hard as a heart can push it, and then straight up
  blood.spray(hole, up.copy(pulling).setY(pulling.y + 0.2), { count: head ? 110 : 150, speed: 7.6, spread: 0.32, size: 0.023 })
  blood.spray(hole, up.set(0, 1, 0), { count: head ? 160 : 60, speed: head ? 7.4 : 5.2, spread: 0.24, size: 0.021 })
  blood.gibs(hole, head ? 30 : 24, 3.6); blood.pool(hole, head ? 0.95 : 0.75); blood.pool(hole, 0.5)
  for (const organ of head ? ['gut', 'gut', 'tooth', 'tooth', 'tooth'] as const : ['rib', 'gut'] as const) blood.organ(hole, organ, 2.6)
  for (const far of [0.6, 1.1, 1.7]) blood.slap(back.copy(hole).addScaledVector(pulling, far), pulling, 0.045)
}
/** While it is still on: more and more of it for as long as somebody keeps pulling. Call it every frame. `strain` is 0 to 1, and off at 1. */
export function strainGore(at: Vector3, aim: Vector3, strain: number, dt: number) {
  // Skin holds for the first bit of it
  const open = (strain - 0.12) / 0.88; if (open <= 0) return
  const beat = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 11), owed = dt * open * (26 + 120 * beat * open), count = Math.floor(owed) + (Math.random() < owed % 1 ? 1 : 0)
  if (count) blood.spray(at, aim, { count, speed: 0.7 + 3.4 * open * beat, spread: 0.55, size: 0.013 + 0.006 * open })
  if (Math.random() < dt * open * 2.2) blood.pool(at, 0.12 + 0.2 * open)
}
/** Another lot of it gives way, all at once */
export function ripsMore(at: Vector3, aim: Vector3, strain: number, loud = 1) {
  blood.burst(at, Math.round(14 + strain * 44), 2 + strain * 1.6, 0.016); blood.spray(at, aim, { count: Math.round(10 + strain * 30), speed: 3 + strain * 2, spread: 0.4, size: 0.017 }); blood.gibs(at, Math.round(1 + strain * 6), 2)
  from({ x: at.x, y: at.y, z: at.z }, near => { playTearSound(near * loud * (0.25 + strain * 0.4)); playFleshHitSound(near * loud * (0.2 + strain * 0.35)) }, 20)
}
/** Something out of the cargo hold has stopped getting up */
export function slain(at: Vector3, aim: Vector3) {
  blood.burst(at, 260, 5.4, 0.024); blood.spray(at, aim, { count: 120, speed: 7.2, spread: 0.45, size: 0.024 }); blood.gibs(at, 42, 4)
  for (const organ of ['heart', 'liver', 'lung', 'kidney', 'gut', 'gut', 'gut', 'rib', 'rib', 'eye', 'tooth', 'tooth'] as const) blood.organ(at, organ, 3)
  for (const size of [1.2, 0.8]) blood.pool(at, size)
}
/** A bullet in something with a good deal of meat on it: some back at whoever fired, and more out of the other side */
export function shotGore(at: Vector3, aim: Vector3, /** One of nine pellets, or a whole bullet */ share = 1) {
  blood.spray(at, back.copy(aim).negate().setY(0.35), { count: Math.round(12 * share) + 3, speed: 3.2, spread: 0.6, size: 0.015 })
  blood.spray(at, along.copy(aim).normalize(), { count: Math.round(24 * share) + 3, speed: 6.2, spread: 0.35, size: 0.019 })
  if (Math.random() < 0.35 + share * 0.65) blood.gibs(at, Math.ceil(2 * share), 2.4)
  for (const far of [0.7, 1.4]) blood.slap(back.copy(at).addScaledVector(along, far), along, 0.018 + 0.02 * share)
}

const spot = new Vector3(), last = new Vector3(), out = new Vector3(), LAYERS = [[0.34, 0.2, 0.8], [0.05, 0.38, 1], [-0.27, 0.27, 0.9]] as const
/** Somebody has just been dragged from here to there along a wall, and it has kept some of them. `raw` is how little of them there is left to keep. */
export function wallGore(from0: Vector3, to: Vector3, facing: Vector3, raw: number, loud = 1) {
  bloody(0.05); const far = from0.distanceTo(to); along.copy(to).sub(from0).normalize(); out.copy(facing)
  // As wide as they are: their head, the middle of them, and whatever is underneath that
  for (const [up0, wide, strong] of LAYERS) {
    last.copy(from0).addScaledVector(along, -0.06); last.y += up0; spot.copy(to).addScaledVector(along, 0.06); spot.y += up0 + (Math.random() - 0.5) * 0.05
    if (blood.front(last, last, out) && blood.front(spot, spot, back)) blood.smear(last, spot, out, wide * (0.85 + Math.random() * 0.3), strong)
  }
  // And it runs down, and it comes off the back of them, and some of it is not blood
  spot.copy(to); spot.y += (Math.random() - 0.5) * 0.5; blood.slap(spot, up.copy(along).multiplyScalar(2.4).addScaledVector(facing, -2), 0.03 + Math.random() * 0.02)
  spot.copy(to).addScaledVector(facing, 0.16); blood.spray(spot, up.copy(facing).addScaledVector(along, -0.9).setY(0.35), { count: Math.round(7 + far * 26), speed: 3.1, spread: 0.5, size: 0.015 })
  if (Math.random() < 0.55) blood.gibs(spot, 1 + Math.round(raw * 2), 2); if (Math.random() < 0.2) blood.pool(spot, 0.22 + raw * 0.2)
  if (raw > 0.6 && Math.random() < 0.05) blood.organ(spot, Math.random() < 0.6 ? 'gut' : 'rib', 1.4)
  from({ x: to.x, y: to.y, z: to.z }, near => { if (Math.random() < 0.6) playFleshHitSound(near * loud * 0.4); playTearSound(near * loud * (0.16 + Math.random() * 0.2)); if (Math.random() < raw * 0.6) playCrunchSound(near * loud * 0.35) }, 26)
}
/** And that was the last of it */
export function toTheBone(at: Vector3, aim: Vector3, loud: number) {
  blood.burst(at, 190, 4.2, 0.022); blood.spray(at, aim, { count: 70, speed: 5, spread: 0.5, size: 0.02 }); blood.gibs(at, 34, 3.2); blood.pool(at, 1.1); blood.pool(at, 0.7)
  for (const organ of ['liver', 'lung', 'kidney', 'gut', 'gut', 'heart', 'eye'] as const) blood.organ(at, organ, 2.2)
  from({ x: at.x, y: at.y, z: at.z }, () => { playTearSound(loud); playCrunchSound(loud); playSpurtSound(loud * 0.8); playSnapSound(loud * 0.6) })
}
