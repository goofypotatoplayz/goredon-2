import { MathUtils, Vector3 } from 'three'
import type { Beast } from './beasts'
import { enters, targets, type PartShape } from './duel'
import type { Ground } from './ground'
import type { Spoils } from './limbs'
import { isMonsterNow, mallRun } from './mallRun'
import { BEASTS } from './beasts'
import { vrMultiplayer, type NetworkPlayer } from './multiplayer'

/**
 * What one of a monster's arms does to people. Nobody can pull anything off another player, whatever either of them is dressed as: an
 * arm or a head is for whoever it belongs to to take off. Whoever is doing it says so, and the game of whoever it is
 * being done to decides whether they could have, exactly as it does for bullets and for the Monster.
 */
/** Seconds of pulling it takes to have one off something in the cargo hold */
export const YANK = 0.6
/** Where anybody can do anything to anybody with one. The other places have their own rules about who gets hurt, and these are not in them. */
export const fights = (map: NetworkPlayer['map']) => map === 'ship' || map === 'cargo' || map === 'mall' || map === 'sandbox' || map === 'clouds'
/** Which of a monster's arms come off, and what somebody gets for it. The rest are not on a joint that lets go. */
export const ARM_OF: Partial<Record<Beast, { kind: Spoils; sides: readonly (0 | 1)[] }>> = {
  subject09: { kind: 'saw', sides: [1] }, gunner: { kind: 'shotgun', sides: [1] }, gantry: { kind: 'claw', sides: [0, 1] }, enforcer: { kind: 'hook', sides: [0, 1] }, peanut: { kind: 'glove', sides: [0, 1] },
}
/** Milliseconds before a monster has another one */
export const REGROWS = 20000
/** Metres each of them works over, on somebody, with a bit on top for how late everything is */
export const REACHES: Record<Spoils, number> = { saw: 1.1, glove: 1.3, claw: 4.6, hook: 11, shotgun: 24 }
const LATE = 1.8
/** Seconds of the Gantry's wires, the same as when he does it */
export const COOKS = 1.5
/** What a player loses to each of them, and what a monster does. Milliseconds before the same arm can do it to them again. */
const HURTS: Record<Spoils, { player: number; monster: number; again: number }> = {
  saw: { player: 38, monster: 5, again: 100 }, glove: { player: 27, monster: 8, again: 380 }, claw: { player: 100, monster: 26, again: 1200 }, hook: { player: 34, monster: 12, again: 600 }, shotgun: { player: 110, monster: 22, again: 800 },
}
export function hurts(kind: Spoils, metres: number, monster: boolean) {
  const h = HURTS[kind], full = monster ? h.monster : h.player
  // Buckshot spreads. Up close it is the end of the conversation.
  return kind === 'shotgun' ? full * MathUtils.clamp(1.25 - metres / 20, 0.18, 1) : full
}

/** The victim's half of it: whether somebody was near enough to hit them, and not too soon after the last time */
export class Assault {
  private hits = new Map<string, { n: number; at: number }>()
  /** Milliseconds: nothing counts until then. They have only just got up. */
  graceUntil = 0
  hit(who: string, kind: Spoils, n: number, now: number, metres: number): boolean {
    const key = `${who}|${kind}`, last = this.hits.get(key)
    if (now < this.graceUntil || metres > REACHES[kind] + LATE || last && (n <= last.n || now - last.at < HURTS[kind].again * 0.8)) return false
    this.hits.set(key, { n, at: now }); return true
  }
  forget(ms = 0, now = 0) { this.graceUntil = now + ms }
}

/** What to do about somebody, wherever they are, when whatever map they are on has no idea of its own */
export const fate = {
  /** Nothing left of them, by whoever. False if they were gone already. */
  end: (_by: string, _how: 'burst' | Spoils, _aim: Vector3): boolean => false,
  /** Health, where nothing else is counting it */
  health: 100, hurtAt: 0,
}

export const beastOf = (p: NetworkPlayer): Beast | null => p.hunt?.as ?? (isMonsterNow(p.id) ? mallRun.match.beast : null)
export const sizeOf = (p: NetworkPlayer) => p.hunt?.as ? p.hunt.tall ?? 1 : isMonsterNow(p.id) ? BEASTS[mallRun.match.beast].size : 1
const bulk = (p: NetworkPlayer): PartShape => { const [x, y, z] = p.head.position, k = sizeOf(p); return { part: 'chest', a: new Vector3(x, y - 0.1 * k, z), b: new Vector3(x, y - 1.1 * k, z), r: 0.34 * k } }
/** Everybody else here who could be got at, and where they are drawn. A monster is one big lump. */
export function people(map: NetworkPlayer['map']): [NetworkPlayer, readonly PartShape[]][] {
  const all: [NetworkPlayer, readonly PartShape[]][] = []
  for (const p of vrMultiplayer.players.values()) {
    if (p.id === vrMultiplayer.localId || p.map !== map || vrMultiplayer.blocked.has(p.id) || p.hunt?.dead || p.hunt?.burst || p.limbs?.out || p.hold || p.hidden) continue
    const shapes = beastOf(p) ? [bulk(p)] : targets.get(p.id); if (shapes) all.push([p, shapes])
  }
  return all
}
const ab = new Vector3(), ap = new Vector3()
export function gapTo(at: Vector3, { a, b, r }: PartShape) { ab.copy(b).sub(a); const k = MathUtils.clamp(ap.copy(at).sub(a).dot(ab) / (ab.lengthSq() || 1), 0, 1); return ap.copy(a).addScaledVector(ab, k).distanceTo(at) - r }
/** Metres to the first thing in the way */
export function wallAt(ground: Ground, from: Vector3, aim: Vector3, most: number) { const at = new Vector3(); for (let far = 0.2; far < most; far += 0.18) if (ground.contact(at.copy(from).addScaledVector(aim, far)) || at.y < ground.floor(at) - 0.05) return far; return most }
/** Whoever is first along a line, if there is nothing in the way */
export function along(map: NetworkPlayer['map'], ground: Ground, from: Vector3, aim: Vector3, reach: number, fat = 0): { them: NetworkPlayer; at: Vector3; far: number; part: PartShape['part'] } | null {
  let them: NetworkPlayer | null = null, far = reach, part: PartShape['part'] = 'chest'
  for (const [p, shapes] of people(map)) for (const s of shapes) { const d = gapTo(from, s) < 0 ? 0 : enters(from, aim, fat ? { ...s, r: s.r + fat } : s); if (d < far) { far = d; them = p; part = s.part } }
  return them && wallAt(ground, from, aim, far) >= far - 0.2 ? { them, far, part, at: from.clone().addScaledVector(aim, far) } : null
}
/** And everybody something swung about would touch */
export const touched = (map: NetworkPlayer['map'], at: Vector3, reach: number) => people(map).filter(([, shapes]) => shapes.some(s => gapTo(at, s) < reach)).map(([p]) => p)
let told = Date.now() % 1e9
/** Tells them. What it did is up to their game. */
export function land(them: NetworkPlayer, kind: Spoils, at: Vector3, aim: Vector3) { vrMultiplayer.play({ kind: 'armed', with: kind, n: ++told, at: [at.x, at.y, at.z].map(n => Math.round(n * 100) / 100) as [number, number, number], aim: [aim.x, aim.y, aim.z].map(n => Math.round(n * 1000) / 1000) as [number, number, number] }, them.id) }
