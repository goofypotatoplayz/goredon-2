import { useEffect, useMemo, useReducer, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Quaternion, Vector3 } from 'three'
import type { Group } from 'three'
import { cupSpot, CUPS, guestOf, into, PACE, type Guest } from '@/lib/lastCall'
import { atSeat, eyesAfter, newSeated, pose } from '@/lib/lastCallPoses'
import { LIFT, table } from '@/lib/lastCallTable'
import { from, playHeadThudSound } from '@/lib/gameSounds'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { DEADLY, dined } from '@/lib/poison'
import { Goblet } from './LastCallRoom'
import { ail, faceOf, newFace } from './PoisonFx'
import { SingleRemoteVRPlayer } from './RemoteVRPlayers'
import { heads, serving } from './TheWaiter'

const UP = new Vector3(0, 1, 0), SIDEWAYS = new Vector3(1, 0, 0), HOVERS = 0.17
/** Where a cup is, for anybody holding one */
interface Held { at: Vector3; turn: Quaternion }
export const cupHands = new Map<string, Held>()
const stranger = (id: string): NetworkPlayer => ({ id, username: 'Somebody', color: '#7d8a86', cosmetic: 'none', map: 'lastcall', head: { position: [0, 1.2, 0], rotation: [0, 0, 0, 1] }, leftHand: { position: [0, 0, 0], rotation: [0, 0, 0, 1], visible: false }, rightHand: { position: [0, 0, 0], rotation: [0, 0, 0, 1], visible: false }, speaking: 0, lastSeen: 0 })

/**
 * Somebody in their chair, for as long as the match lasts, whatever state they are in. A dead player's own game has them floating
 * about over everybody's heads by now, so nothing it says about where they are is any use: the one in the chair is kept from before.
 */
function Diner({ guest, muted }: { guest: Guest; muted: boolean }) {
  const { id, seat } = guest, me = id === vrMultiplayer.localId, looks = useRef(vrMultiplayer.players.get(id) ?? stranger(id)), body = useRef<Group>(null)
  const v = useMemo(() => ({ s: newSeated(), one: new Map<string, NetworkPlayer>(), last: { head: new Vector3(), turn: new Quaternion() }, was: -1, face: newFace(), eye: new Vector3(), held: { at: new Vector3(), turn: new Quaternion() } as Held, q: new Quaternion(), a: new Vector3(), head: new Vector3(), grip: new Quaternion() }), [])
  if (!v.one.size) v.one.set(id, looks.current)
  useEffect(() => { heads.set(id, v.head); return () => { if (heads.get(id) === v.head) heads.delete(id); cupHands.delete(id); dined.eyeless.delete(id); dined.bulging.delete(id) } }, [id, v])
  useFrame(({ camera }, delta) => {
    const now = table.supper, g = guestOf(now, id), live = vrMultiplayer.players.get(id); if (!g) return
    if (live && live.map === 'lastcall') looks.current = live
    if (body.current) body.current.visible = me || !live?.unseen
    const known = looks.current, dead = g.fate === 'poison' || g.fate === 'neck', ago = g.ago ?? 0, { s } = v, chairs = now.chairs
    if (!dead && live) { v.last.head.set(...live.head.position); v.last.turn.set(...live.head.rotation) }
    // They have only just sat down, and have not said where yet
    if (v.last.head.lengthSq() < 0.01 || v.last.head.distanceTo(atSeat(v.a, seat, chairs, 0, 0, 1.2)) > 1.1) { atSeat(v.last.head, seat, chairs, 0, 0, 1.19); v.last.turn.setFromAxisAngle(UP, Math.atan2(v.last.head.x, v.last.head.z)) }
    s.head.copy(v.last.head); s.turn.copy(v.last.turn)
    const doomed = now.phase === 'snapping' && now.doomed[now.at] === id
    pose(s, seat, chairs, dead ? { by: g.fate as 'poison' | 'neck', ago } : null, doomed ? into(now) : -1)
    v.head.copy(s.head).y += HOVERS

    // ---- Hands: their own, if anybody is tracking them. Otherwise on the table where everybody can see them.
    const cup = now.cups.findIndex(c => c.by === id), side = cup >= 0 ? now.cups[cup].hand ?? 1 : 1, up = table.lifts.get(id), drinking = up === undefined ? 0 : Math.min(1, (performance.now() - up) / 1000 / LIFT)
    const hand = (i: 0 | 1): NetworkPlayer['leftHand'] => {
      const net = i ? known.rightHand : known.leftHand
      if (net.visible && !dead && !(doomed && into(now) > 1)) return net
      if (cup >= 0 && i === side && !dead) {
        const sit = Math.atan2(v.last.head.x, v.last.head.z); atSeat(s.hands[i], seat, chairs, 0.4 - drinking * 0.06, (i ? 0.17 : -0.17) * (1 - drinking * 0.75), 1.0 + drinking * 0.26)
        s.palms[i].setFromAxisAngle(UP, sit + (i ? 0.5 : -0.5)).multiply(v.q.setFromAxisAngle(v.a.set(0, 0, 1), (i ? -1 : 1) * Math.PI / 2))
      }
      const p = s.hands[i], q = s.palms[i]; return { position: [p.x, p.y, p.z], rotation: [q.x, q.y, q.z, q.w], visible: true }
    }
    const leftHand = hand(0), rightHand = hand(1)
    v.one.set(id, { ...known, map: 'lastcall', hidden: false, down: false, hold: undefined, cart: undefined, small: undefined, hunt: undefined, ruin: undefined, gun: undefined, playing: undefined, blowing: false, tipple: undefined, speaking: dead ? 0 : known.speaking, head: { position: [s.head.x, s.head.y, s.head.z], rotation: [s.turn.x, s.turn.y, s.turn.z, s.turn.w] }, leftHand, rightHand })
    if (cup >= 0 && !me) {
      const net = side ? rightHand : leftHand, tracked = (side ? known.rightHand : known.leftHand).visible
      v.held.turn.set(...net.rotation); v.held.at.set(...net.position)
      if (tracked) v.held.at.add(v.a.set(0, -0.045, -0.075).applyQuaternion(v.held.turn)); else { v.held.at.add(v.a.set(side ? -0.055 : 0.055, -0.06, -0.075).applyQuaternion(v.q.setFromAxisAngle(UP, Math.atan2(v.last.head.x, v.last.head.z)))); v.held.turn.setFromAxisAngle(v.a.set(1, 0, 0).applyQuaternion(v.q), drinking * 1.15) }
      cupHands.set(id, v.held)
    } else if (!me) cupHands.delete(id)

    // ---- And what is happening to them
    const after = eyesAfter(g.fate, ago)
    if (after.gone) dined.eyeless.add(id); else dined.eyeless.delete(id)
    if (after.out > 0) dined.bulging.set(id, after.out); else dined.bulging.delete(id)
    const own = me && !table.away()
    if (dead) {
      const was = v.was < 0 ? ago > 0.6 ? ago : 0 : v.was, lands = g.fate === 'poison' ? DEADLY.down! : 0.67
      if (g.fate === 'poison' && ago > was && !own) ail(DEADLY, was, ago, Math.min(delta, 0.05), faceOf(v.face, s.head, s.turn, false), false)
      if (was < lands && ago >= lands) from(s.head, () => playHeadThudSound(1))
      v.was = Math.max(was, ago)
    } else v.was = -1
    if (body.current) body.current.visible = !own
    if (!me) vrMultiplayer.setVoiceDistance(id, camera.getWorldPosition(v.eye).distanceTo(v.head))
  }, -0.5)
  return <group ref={body}><SingleRemoteVRPlayer player={looks.current} players={v.one} isMuted={muted} own chair={v.s} /></group>
}

/** Everybody with a chair */
export function Diners() {
  const [, again] = useReducer((n: number) => n + 1, 0), seated = useRef('')
  useEffect(() => vrMultiplayer.subscribe(again), [])
  useFrame(() => { const now = table.supper.guests.map(g => `${g.id}:${g.seat}:${g.fate === 'left'}`).join() + table.supper.chairs; if (now !== seated.current) { seated.current = now; again() } })
  return <>{table.supper.guests.filter(g => g.fate !== 'left' && !vrMultiplayer.blocked.has(g.id)).map(g => <Diner key={g.id} guest={g} muted={vrMultiplayer.muted.has(g.id)} />)}</>
}

/** The three of them: on his tray, on the table, in somebody's hand, or on their side with nothing in them */
export function Cups({ target }: { target: () => number }) {
  const cups = useRef<Array<Group | null>>([]), v = useMemo(() => ({ at: new Vector3(), turn: new Quaternion(), fall: new Quaternion(), had: [false, false, false], his: [false, false, false] }), [])
  useFrame((_, delta) => cups.current.forEach((node, i) => {
    const now = table.supper, c = now.cups[i]; if (!node) return
    const gone = !c || now.phase === 'waiting' || now.phase === 'over' || now.phase === 'dealing' && into(now) > PACE.deal
    node.visible = !gone; if (gone) { v.had[i] = false; return }
    const held = c.by ? cupHands.get(c.by) : undefined, spot = cupSpot(i); let quick = 16
    if (held) { v.at.copy(held.at); v.turn.copy(held.turn); quick = 24 }
    else if (serving.his[i]) { v.at.copy(serving.at[i]); v.turn.identity(); quick = 60 }
    else { v.at.set(spot.x, spot.y, spot.z); v.turn.setFromAxisAngle(UP, i * 2); if (c.empty) { v.turn.multiply(v.fall.setFromAxisAngle(SIDEWAYS, Math.PI / 2 - 0.16)); v.at.y += 0.036 } }
    // The moment he lets go of two he has swapped, each is the other one, stood exactly where it already was. Nothing is seen to move.
    const k = v.had[i] && (held || !v.his[i] || serving.his[i]) ? 1 - Math.exp(-quick * delta) : 1; v.had[i] = true; v.his[i] = serving.his[i]
    node.position.lerp(v.at, k); node.quaternion.slerp(v.turn, k)
  }))
  return <>{Array.from({ length: CUPS }, (_, i) => <group key={i} ref={n => { cups.current[i] = n }} visible={false}><Goblet full={() => table.supper.cups[i]?.empty ? 0 : 0.8} shine={() => target() === i} /></group>)}</>
}
