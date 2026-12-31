import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three'
import type { InstancedMesh } from 'three'
import { BEASTS, runs, type Beast } from '@/lib/beasts'
import { beastHere, beastPart, type BeastPart } from '@/lib/beastShapes'
import { blood } from '@/lib/blood'
import { flyAt, Palm, Stain, Trail, wetness } from '@/lib/gore'
import { MANNERS } from '@/lib/goreShapes'
import { SPOTS, spots, stainable } from '@/lib/goreStains'
import { mallRun } from '@/lib/mallRun'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { wear } from './TheMonster'

/** What everybody does to a mess once it has been made: walks it about, gets it on their hands, and leaves it for the flies. */
export const GoreMess = () => <><Trodden /><Flies /></>

const nothing = () => {}, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0)
/** Everything about one of them that can have blood on it */
class Wader { hem = new Trail(); palms = [new Palm(), new Palm()] as const; hands = [new Stain(), new Stain()] as const; face = new Stain(); at = new Vector3(); grips: [Vector3, Vector3] = [new Vector3(), new Vector3()]; turns: [Quaternion, Quaternion] = [new Quaternion(), new Quaternion()]; there: [boolean, boolean] = [false, false]; beast: Beast | null = null; tall = 1; seen = 0 }
const PARTS: readonly BeastPart[] = ['shell', 'works', 'jaw', 'trunk', 'tail', 'upper', 'fore', 'elbow', 'palm', 'finger', 'claw', 'half', 'knuckle', 'brace', 'gun', 'pump', 'wrist', 'thigh', 'shin', 'foot']
/** What somebody is, if they are not a person at the moment */
function beastOf(p: NetworkPlayer, own: boolean): Beast | null { return own ? mallRun.shape : mallRun.match.phase !== 'waiting' && mallRun.match.monster === p.id ? mallRun.match.beast : p.hunt?.as ?? null }

/** Ten times a second is often enough to notice where anybody has been */
const EVERY = 0.1
function Trodden() {
  const s = useRef({ due: 0, round: 0, patched: new Set<Beast>(), waders: new Map<string, Wader>() }), v = useMemo(() => ({ head: new Vector3(), low: new Vector3(), a: new Vector3(), b: new Vector3(), n: new Vector3(), face: new Vector3(), way: new Vector3(), turn: new Quaternion() }), [])
  useEffect(() => {
    const { waders } = s.current
    /** Somebody has come apart, and somebody else was standing next to it. It has to go somewhere. */
    const tell = (at: Vector3, much: number) => {
      if (blood.room !== 'mall') return
      for (const w of waders.values()) if (w.beast) {
        const k = w.tall / 2.2, splash = (stain: Stain, on: Vector3, wide: number) => { const far = on.distanceTo(at) / (wide * k); if (far < 1) stain.add(Math.min(0.75, much * 0.32) * (1 - far * far)) }
        splash(w.hands[0], w.grips[0], 1.5); splash(w.hands[1], w.grips[1], 1.5); splash(w.face, w.at, 2)
      }
    }
    blood.near.add(tell)
    return () => { blood.near.delete(tell); waders.clear(); spots.much.value.forEach(m => m.set(0, 0, 0, 0)) }
  }, [])
  useFrame((_, delta) => {
    const x = s.current, me = vrMultiplayer.localId
    // Somebody ten times the size, or sat at a table, is not walking it about
    const mall = blood.room === 'mall'; if (blood.map === 'colossal' || blood.map === 'lastcall') return
    x.due -= delta; const look = x.due <= 0; if (look) { x.due = EVERY; x.round++ }
    let spot = 0
    for (const [id, p] of vrMultiplayer.players) {
      if (mall ? p.map !== 'mall' && p.map !== 'sandbox' : p.map !== blood.map) continue
      let w = x.waders.get(id); if (!w) x.waders.set(id, w = new Wader())
      w.seen = x.round
      if (look) { w.beast = mall ? beastOf(p, id === me) : null; w.tall = w.beast ? id === me ? mallRun.size : p.hunt?.tall ?? BEASTS[w.beast].size : 1 }
      w.at.set(...p.head.position)
      for (const i of [0, 1] as const) {
        const net = i ? p.rightHand : p.leftHand, claws = w.beast ? id === me ? mallRun.hands : mallRun.grips.get(id) ?? null : null
        w.there[i] = !!claws || net.visible !== false; if (claws) w.grips[i].copy(claws[i]); else w.grips[i].set(...net.position)
        w.turns[i].set(...(net.visible === false ? p.head.rotation : net.rotation))
      }
      if (w.beast) {
        for (const stain of [...w.hands, w.face]) stain.step(delta)
        // Whatever has not dried yet comes off the ends of their fingers
        for (const i of [0, 1] as const) { const wet = w.hands[i].much * (1 - w.hands[i].dry); if (wet > 0.2 && Math.random() < delta * 5 * wet) blood.spray(v.a.copy(w.grips[i]).setY(w.grips[i].y - 0.1), DOWN, { count: 1, speed: 0.3, size: 0.016 }) }
        if (w.hands[0].much + w.hands[1].much + w.face.much > 0 && spot + 3 <= SPOTS) {
          const k = w.tall / 2.2; v.way.set(0, -0.12, -0.3 * k).applyQuaternion(v.turn.set(...p.head.rotation)).add(w.at)
          for (const [stain, at, wide] of [[w.hands[0], w.grips[0], 0.62], [w.hands[1], w.grips[1], 0.62], [w.face, v.way, 0.5]] as const) { spots.at.value[spot].set(at.x, at.y, at.z, wide * k); spots.much.value[spot++].set(stain.much, stain.dry, 0, 0) }
          if (!x.patched.has(w.beast) && beastHere(w.beast)) { x.patched.add(w.beast); for (const of of PARTS) for (const { skin } of beastPart(w.beast, of)) stainable(wear(skin)) }
        }
      }
      if (look && !p.hunt?.dead && !p.hunt?.burst) tread(w, v)
    }
    for (; spot < SPOTS; spot++) spots.much.value[spot].set(0, 0, 0, 0)
    if (look && !(x.round % 40)) for (const [id, w] of x.waders) if (w.seen < x.round - 1) x.waders.delete(id)
  })
  return null
}
function tread(w: Wader, v: { low: Vector3; a: Vector3; b: Vector3; n: Vector3; face: Vector3; way: Vector3 }) {
  const ground = blood.deck(w.at.x, w.at.y, w.at.z) + 0.031, legs = runs(w.beast), size = w.beast ? w.tall : 1.35
  v.low.set(w.at.x, ground, w.at.z)
  const down = w.at.y - ground < size * 1.32
  w.hem.step(v.low, down ? blood.wetAt(v.low.x, ground, v.low.z) : 0, down, legs ? 0.72 : 0.26, (from, to, strength, left) => {
    v.way.copy(to).sub(from)
    if (!legs) { blood.smear(from, v.b.copy(to).addScaledVector(v.way, 0.25), UP, w.beast ? 0.36 : 0.23, 0.45 + strength * 0.55); return }
    v.a.set(-v.way.z, 0, v.way.x).normalize().multiplyScalar(left ? -0.2 : 0.2).add(to); blood.print(v.a, UP, v.way, 'foot', 0.24, 0.35 + strength * 0.65, left)
  })
  for (const i of [0, 1] as const) {
    if (!w.there[i]) continue
    const at = w.grips[i], palm = w.palms[i], stain = w.hands[i], under = at.y - ground < 0.24 ? blood.wetAt(at.x, ground, at.z) : 0
    if (w.beast) palm.wet = Math.max(palm.wet, stain.much * (1 - stain.dry) * 0.8)
    if (under > 0 && w.beast) stain.much = Math.max(stain.much, 0.35 * under)
    const on = palm.wet > 0.06 && blood.front(at, v.face, v.n), k = w.beast ? 0.13 * w.tall : 0.13
    palm.step(at, on ? v.n : null, under,
      strength => { v.way.set(0, 0, -1).applyQuaternion(w.turns[i]); blood.print(v.face, v.n, v.way, w.beast ? 'claw' : 'hand', k, 0.3 + strength * 0.7, !i) },
      (from, strength) => { v.a.copy(from).sub(at).addScaledVector(v.n, -v.way.copy(from).sub(at).dot(v.n)).add(v.face); blood.smear(v.a, v.face, v.n, k * 0.62, 0.4 + strength * 0.6) })
  }
}

const FLIES = 22, EACH = 5
/** A body and two wings. Nobody is ever going to look at one closely, because it will not let them. */
function flyShape() {
  const at: number[] = [], paint: number[] = [], tri = (points: number[][], shade: number) => { for (const p of points) { at.push(...p); paint.push(shade, shade, shade * 1.1) } }
  const nose = [0, 0, 1], tail = [0, 0, -1.2], ring = [[0.5, 0, 0], [0, 0.55, 0], [-0.5, 0, 0], [0, -0.45, 0]]
  ring.forEach((p, i) => { const q = ring[(i + 1) % 4]; tri([nose, p, q], 0.012); tri([tail, q, p], 0.02) })
  for (const side of [-1, 1]) { const wing = [[0, 0.3, 0.3], [side * 1.7, 0.75, -0.2], [side * 0.7, 0.4, -1.5]]; tri(wing, 0.22); tri([wing[0], wing[2], wing[1]], 0.22) }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(paint), 3)); shape.computeVertexNormals(); return shape
}
/** They always know. It takes them about three quarters of a minute. */
function Flies() {
  const mesh = useRef<InstancedMesh>(null), shape = useMemo(flyShape, []), skin = useMemo(() => new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), []), pose = useMemo(() => new Object3D(), [])
  const s = useRef({ due: 0, found: [] as Vector3[], put: new Vector3(), was: new Vector3(), flies: Array.from({ length: FLIES }, () => ({ at: new Vector3(), here: false, up: 1, rest: 0 })) })
  useEffect(() => () => { shape.dispose(); skin.dispose() }, [shape, skin])
  useFrame(({ clock, camera }, delta) => {
    const node = mesh.current, x = s.current, t = clock.elapsedTime; if (!node) return
    if ((x.due -= delta) <= 0) {
      x.due = 1.5; x.found.length = 0
      const add = (at: Vector3) => { if (x.found.length * EACH < FLIES && !x.found.some(f => f.distanceToSquared(at) < 0.8)) x.found.push(at.clone()) }
      if (blood.map !== 'colossal') { for (const o of blood.organs) if (o.alive && o.resting && o.age > 42 && MANNERS[o.kind].wet > 0.65) add(o.position); for (const p of blood.splats) if (p.alive && p.full > 0.45 && p.far === 0 && p.age > 45 && wetness(p.age, p.full) < 0.97) add(p.position) }
    }
    let n = 0
    camera.getWorldPosition(x.was)
    if (x.found.length) x.flies.forEach((fly, i) => {
      const home = x.found[i % x.found.length]; if (i >= x.found.length * EACH) { fly.here = false; return }
      const bothered = home.distanceToSquared(x.was) < 1.4
      fly.rest -= delta; if (fly.rest < 0) { fly.rest = 1.2 + Math.random() * 5; fly.up = Math.random() < 0.45 ? 0.04 : 1 } if (bothered) { fly.up = 1.8; fly.rest = Math.max(fly.rest, 0.8) }
      flyAt(t, i, fly.up, x.put).add(home); if (fly.up < 0.1) x.put.y = home.y + 0.02
      if (!fly.here) { fly.here = true; fly.at.copy(x.put).setY(x.put.y + 1.5) }
      pose.position.copy(fly.at); fly.at.lerp(x.put, 1 - Math.exp(-(fly.up < 0.1 ? 5 : 9) * delta)); const quick = fly.at.distanceTo(pose.position) > 0.0006
      if (quick) pose.lookAt(fly.at.x * 2 - pose.position.x, fly.at.y * 2 - pose.position.y, fly.at.z * 2 - pose.position.z)
      pose.position.copy(fly.at); pose.scale.set(0.0085, 0.0085 * (quick ? 0.4 + Math.random() * 1.7 : 0.7), 0.0085); pose.updateMatrix(); node.setMatrixAt(n++, pose.matrix)
    })
    node.count = n; node.visible = n > 0; if (n) node.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} name="flies" args={[shape, skin, FLIES]} frustumCulled={false} raycast={nothing} visible={false} />
}
