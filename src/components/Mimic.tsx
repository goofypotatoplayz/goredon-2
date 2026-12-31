import { robbed, wrench } from '@/lib/limbWork'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Object3D, Quaternion, SphereGeometry, SRGBColorSpace, Vector3 } from 'three'
import type { MeshStandardMaterial } from 'three'
import { cargoFloor } from '@/lib/cargoLayout'
import { dice } from '@/lib/cargoTextures'
import { SHED_AT, type Look } from '@/lib/mimic'
import type { MonsterState } from '@/lib/monster'
import { PEEL } from '@/lib/monsterGrip'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { EYE_HEIGHT } from '@/lib/startHeight'
import { Strands } from './Gore'
import { SingleRemoteVRPlayer } from './RemoteVRPlayers'
import { HeadCosmetic } from './RobotAvatar'
import { gore } from '@/lib/fleshTone'

/** What the ship's monsters tell the parts of the Mimic that are not its own body. Filled in every frame. */
export interface MimicStage {
  state: MonsterState | null
  /** What it is looking at, in the world */
  gaze: Vector3 | null
  /** How loudly it is talking right now */
  talk: number
  /** Counts the skins it has burst out of, and where the last one was */
  shed: number
  shedAt: Vector3
  shedColor: string
  /** The face it is taking off somebody: how long it has been at it, whose, where their eyes are, and which way it stands from there */
  peel: { t: number; look: Look; eyes: Vector3; yaw: number } | null
  hands: readonly Vector3[]
  /** Middle of its own face */
  face: Vector3
}
export const newStage = (): MimicStage => ({ state: null, gaze: null, talk: 0, shed: 0, shedAt: new Vector3(), shedColor: '#05cdff', peel: null, hands: [new Vector3(), new Vector3()], face: new Vector3() })
export const wearing = (s: MonsterState | null): Look | null => s?.skin && s.mode !== 'dead' && !(s.mode === 'reveal' && s.time >= SHED_AT) ? s.skin : null

/** Skinless players still have a shape, just not a colour of their own */
export const RAW = gore('#24479f')

const UP = new Vector3(0, 1, 0), LEFT = new Vector3(1, 0, 0), AHEAD = new Vector3(0, 0, 1)
/** Somebody you know. Drawn exactly like any other player, name and all, because that is the whole idea. */
export function Disguise({ stage }: { stage: RefObject<MimicStage> }) {
  const [look, setLook] = useState<Look | null>(null), worn = useRef(''), shell = useRef<Group>(null)
  const crowd = useMemo(() => new Map<string, NetworkPlayer>(), [])
  const s = useMemo(() => ({ turn: new Quaternion(), tilt: new Quaternion(), at: new Vector3(), hand: new Vector3(), last: new Vector3(), pace: 0, stride: 0, pitch: 0, slipped: 0, until: 3 }), [])
  useFrame(({ clock }, delta) => {
    const { state, gaze, talk } = stage.current, skin = wearing(state), stamp = skin ? JSON.stringify(skin) : ''
    if (stamp !== worn.current) { worn.current = stamp; setLook(skin ? { ...skin } : null) }
    if (!state || !skin || !shell.current) return
    const t = clock.elapsedTime, dt = Math.min(delta, 0.05), { mode, time, yaw } = state, moved = Math.hypot(state.x - s.last.x, state.z - s.last.z)
    s.pace = MathUtils.damp(s.pace, moved > 2 ? 0 : moved / Math.max(dt, 0.001), 6, dt); s.stride += Math.min(moved, 0.3) * 4.2; s.last.set(state.x, state.y, state.z)

    // ---- Head: a person's, most of the time. Now and then it forgets how far a neck goes.
    const coming = mode === 'reveal' ? MathUtils.smoothstep(time, 0, SHED_AT) : 0
    if (t > s.until) { s.slipped = t; s.until = t + 5 + Math.random() * 8 }
    // Only ever standing still. It has the walking worked out.
    const slip = s.pace < 0.25 && t - s.slipped < 0.42 ? Math.sin((t - s.slipped) / 0.42 * Math.PI) : 0
    s.at.set(state.x, state.y + EYE_HEIGHT + Math.abs(Math.sin(s.stride)) * Math.min(0.05, s.pace * 0.03), state.z)
    const pitch = gaze ? MathUtils.clamp(Math.atan2(gaze.y - s.at.y, Math.max(0.4, Math.hypot(gaze.x - s.at.x, gaze.z - s.at.z))), -0.5, 0.5) : Math.sin(t * 0.4) * 0.06
    s.pitch = MathUtils.damp(s.pitch, pitch + (mode === 'greet' ? Math.sin(t * 5) * 0.09 : 0), 7, dt)
    s.turn.setFromAxisAngle(UP, yaw + Math.PI + coming * coming * 9 + (mode === 'patrol' ? Math.sin(t * 0.6) * 0.2 : 0))
      .multiply(s.tilt.setFromAxisAngle(LEFT, s.pitch + coming * 0.6 * Math.sin(t * 31))).multiply(s.tilt.setFromAxisAngle(AHEAD, slip * 1.15 + coming * Math.sin(t * 23) * 1.3))

    // ---- Hands: waving, waving people on, or just hanging there
    const hand = (side: 1 | -1) => {
      let shown = true
      const wave = Math.sin(t * 9)
      if (coming > 0.05) s.hand.set(side * (0.4 + coming * 0.55), -0.1 + Math.sin(t * 37 + side) * 0.2 * coming + coming * 0.3, -0.1)
      else if (mode === 'beckon' && side > 0 && time % 3.4 < 2.2) s.hand.set(0.36 + wave * 0.09, 0.16, -0.2)
      else if (mode === 'greet') s.hand.set(side * (0.3 + Math.sin(t * 3.1 + side) * 0.05), -0.24 + Math.sin(t * 4.3 + side * 2) * 0.08, -0.36)
      else if (mode === 'lead' && side > 0 && s.pace < 0.4) s.hand.set(0.3, -0.05 + Math.max(0, Math.sin(t * 5)) * 0.16, -0.42 + Math.max(0, Math.sin(t * 5)) * 0.2)
      else if (mode === 'lure') s.hand.set(side * 0.62, -0.12 + Math.sin(t * 2) * 0.05, -0.22)
      else shown = false
      // Measured from the head, turned only as far as the body is
      s.hand.applyAxisAngle(UP, yaw + Math.PI).add(s.at); s.tilt.setFromAxisAngle(UP, yaw + Math.PI + (mode === 'beckon' ? wave * 0.4 : 0))
      const up = new Quaternion().setFromAxisAngle(LEFT, mode === 'lead' ? 0.4 + Math.sin(t * 5) * 0.7 : mode === 'lure' ? 0.3 : 1.2)
      return { position: s.hand.toArray() as [number, number, number], rotation: s.tilt.multiply(up).toArray() as [number, number, number, number], visible: shown }
    }
    // An arm off this is an arm off what is inside it, and there is nobody else's in there to put in its place
    const lost = robbed.of('mimic', state.life) | (wrench.kind === 'mimic' && wrench.k > 0.12 ? 1 << wrench.limb : 0), arms: [string, string, string, string] = [lost & 1 ? '' : 'own', lost & 2 ? '' : 'own', '', '']
    crowd.set('mimic', {
      id: 'mimic', username: skin.name, color: skin.color, cosmetic: skin.cosmetic, outfit: skin.outfit, plushie: skin.plushie, gear: skin.gear, face: undefined, faceOf: skin.id, neonGlow: skin.glow, map: 'cargo', speaking: talk, lastSeen: 0,
      head: { position: s.at.toArray() as [number, number, number], rotation: s.turn.toArray() as [number, number, number, number] }, leftHand: hand(-1), rightHand: hand(1), ...(lost & 3 && { limbs: { arms } }),
    })
    // It gets too big for it, in lumps
    const swell = 1 + coming ** 2 * 0.5 + coming * Math.sin(t * 29) * 0.09, tall = 1 + coming ** 3 * 0.3 - coming * Math.sin(t * 29) * 0.07
    shell.current.scale.set(swell, tall, swell); shell.current.position.set(state.x * (1 - swell), state.y * (1 - tall), state.z * (1 - swell))
  })
  const me = look && crowd.get('mimic')
  return <group ref={shell} name="mimic-disguise">{me && <SingleRemoteVRPlayer key={JSON.stringify(look)} player={me} players={crowd} isMuted={!!look.id && vrMultiplayer.muted.has(look.id)} />}</group>
}

const PIECES = 46
/** What is left of the last skin: curved bits of player, painted on one side and raw on the other, all over the room */
export function SkinShreds({ stage }: { stage: RefObject<MimicStage> }) {
  const outer = useRef<InstancedMesh>(null), inner = useRef<InstancedMesh>(null), done = useRef(0)
  const shape = useMemo(() => { const g = new SphereGeometry(0.25, 7, 6, 0, 0.62, 1.1, 0.66), p = g.getAttribute('position'), random = dice(4); g.center(); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.8 + random() * 0.45), p.getY(i) * (0.8 + random() * 0.45), p.getZ(i)); g.computeVertexNormals(); return g }, [])
  const s = useMemo(() => ({ bits: Array.from({ length: PIECES }, () => ({ at: new Vector3(), speed: new Vector3(), turn: new Quaternion(), axis: new Vector3(1, 0, 0), spin: 0, size: 0, age: 1e9, still: false })), dummy: new Object3D(), q: new Quaternion(), flat: new Quaternion().setFromAxisAngle(LEFT, -Math.PI / 2), none: new Matrix4().makeScale(0, 0, 0) }), [])
  useEffect(() => () => shape.dispose(), [shape])
  useFrame((_, delta) => {
    const { shed, shedAt, shedColor } = stage.current, dt = Math.min(delta, 0.05)
    if (shed !== done.current) {
      done.current = shed
      const paint = new Color(shedColor)
      s.bits.forEach((bit, i) => {
        const a = Math.random() * Math.PI * 2, up = Math.random()
        bit.at.set(shedAt.x + Math.sin(a) * 0.18, shedAt.y + 0.2 + up * 0.8, shedAt.z + Math.cos(a) * 0.18); bit.speed.set(Math.sin(a) * (1.4 + Math.random() * 4), 1 + up * 3.4, Math.cos(a) * (1.4 + Math.random() * 4))
        bit.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); bit.spin = 6 + Math.random() * 14; bit.size = 0.5 + Math.random() ** 2 * 1.1; bit.age = 0; bit.still = false; bit.turn.random()
        outer.current?.setColorAt(i, paint)
      })
      if (outer.current?.instanceColor) outer.current.instanceColor.needsUpdate = true
    }
    const mesh = outer.current
    if (!mesh || !inner.current) return
    mesh.visible = inner.current.visible = s.bits[0].age < 45
    if (!mesh.visible) return
    s.bits.forEach((bit, i) => {
      bit.age += dt
      if (!bit.still) {
        bit.speed.y -= 9.81 * dt; bit.at.addScaledVector(bit.speed, dt); bit.turn.premultiply(s.q.setFromAxisAngle(bit.axis, bit.spin * dt))
        const floor = cargoFloor(s.dummy.position.copy(bit.at).setY(bit.at.y + 0.2)) + 0.02
        if (bit.at.y < floor) { bit.at.y = floor; bit.speed.set(bit.speed.x * 0.3, Math.abs(bit.speed.y) > 1.4 ? -bit.speed.y * 0.2 : 0, bit.speed.z * 0.3); bit.spin *= 0.3; if (!bit.speed.y) bit.still = true }
      } else bit.turn.slerp(s.flat, 1 - Math.exp(-4 * dt))
      s.dummy.position.copy(bit.at); s.dummy.quaternion.copy(bit.turn); s.dummy.scale.setScalar(bit.size * (1 - MathUtils.smoothstep(bit.age, 38, 44)))
      s.dummy.updateMatrix(); mesh.setMatrixAt(i, s.dummy.matrix); inner.current!.setMatrixAt(i, s.dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = inner.current.instanceMatrix.needsUpdate = true
  })
  return <>
    <instancedMesh ref={outer} args={[shape, undefined, PIECES]} visible={false} frustumCulled={false} raycast={() => {}}><meshStandardMaterial roughness={0.45} metalness={0.2} /></instancedMesh>
    <instancedMesh ref={inner} args={[shape, undefined, PIECES]} visible={false} frustumCulled={false} raycast={() => {}}><meshStandardMaterial color={gore('#123a9c')} roughness={0.12} side={1} emissive={gore('#04124a')} emissiveIntensity={0.4} /></instancedMesh>
  </>
}

const MASK = 0.268
/** A face with nobody behind it: holes where the eyes and mouth were, ragged all round, and wet on the inside */
function hide() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 384
  const pen = canvas.getContext('2d')!, random = dice(23)
  pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, 512, 384)
  pen.lineCap = 'round'
  for (let i = 0; i < 70; i++) { pen.strokeStyle = `rgba(190,205,240,${0.2 + random() * 0.4})`; pen.lineWidth = 1 + random() * 3; pen.beginPath(); let x = random() * 512, y = random() * 384, a = random() * 6; pen.moveTo(x, y); for (let k = 0; k < 9; k++) { a += random() - 0.5; x += Math.cos(a) * 15; y += Math.sin(a) * 15; pen.lineTo(x, y) } pen.stroke() }
  // Bruised where it was pulled hardest
  for (const [x, y, r] of [[213, 158, 58], [299, 158, 58], [256, 238, 62]]) { const dark = pen.createRadialGradient(x, y, 12, x, y, r); dark.addColorStop(0, 'rgba(18,24,70,.95)'); dark.addColorStop(0.55, 'rgba(40,52,120,.5)'); dark.addColorStop(1, 'rgba(40,52,120,0)'); pen.fillStyle = dark; pen.fillRect(x - r, y - r, r * 2, r * 2) }
  pen.globalCompositeOperation = 'destination-out'; pen.fillStyle = '#000'
  const hole = (x: number, y: number, w: number, h: number) => { pen.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, r = 0.86 + random() * 0.26; pen.lineTo(x + Math.cos(a) * w * r, y + Math.sin(a) * h * r) } pen.fill() }
  for (const side of [-1, 1]) hole(256 + side * 43, 158, 25, 25)
  hole(256, 238, 30, 15)
  // The edge it was torn off at
  for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, deep = random() ** 2 * 44; hole(256 + Math.cos(a) * (262 - deep), 192 + Math.sin(a) * (200 - deep), 12 + random() * 12, 9 + random() * 12) }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace
  return map
}
/** Somebody's face coming off, being held up, and going on again over another one */
export function StolenFace({ stage }: { stage: RefObject<MimicStage> }) {
  const [look, setLook] = useState<Look | null>(null), worn = useRef(''), root = useRef<Group>(null), skin = useRef<Mesh>(null)
  const map = useMemo(hide, []), s = useMemo(() => ({ mid: new Vector3(), home: new Vector3(), at: new Vector3(), shown: false }), [])
  // Nobody looks as bright as they used to with nobody inside
  const paint = useMemo(() => new Color(look?.color ?? '#ffffff').multiplyScalar(0.62), [look?.color])
  useEffect(() => () => map.dispose(), [map])
  useFrame(({ clock }) => {
    const { peel, hands, face } = stage.current, node = root.current, stamp = peel ? JSON.stringify(peel.look) : ''
    if (stamp !== worn.current) { worn.current = stamp; setLook(peel ? peel.look : null) }
    s.shown = !!peel && peel.t >= PEEL.from
    if (!node) return
    node.visible = s.shown
    if (!peel || !s.shown) return
    const { t, eyes, yaw } = peel, ax = Math.sin(yaw), az = Math.cos(yaw), off = MathUtils.smoothstep(t, PEEL.from, PEEL.off), up = MathUtils.smoothstep(t, PEEL.off, PEEL.off + 0.6), on = MathUtils.smoothstep(t, PEEL.off + 0.6, PEEL.worn)
    // From their head, by way of its hands, onto its own
    s.mid.copy(hands[0]).add(hands[1]).multiplyScalar(0.5); s.home.copy(face).sub(s.at.copy(eyes).sub(face).normalize().multiplyScalar(0.085))
    node.position.copy(eyes).add(s.at.set(-ax * 0.03, 0.02, -az * 0.03)).lerp(s.mid, off).lerp(s.home, on)
    // It has to be turned round to face whoever it used to belong to
    const down = Math.atan2(face.y - eyes.y, Math.max(0.2, Math.hypot(face.x - eyes.x, face.z - eyes.z)))
    node.rotation.set(Math.sin(t * 7) * 0.12 * (1 - on) + down * on, yaw + Math.PI * MathUtils.smoothstep(up * 0.5 + on * 0.5, 0.1, 0.95), Math.sin(t * 5.3) * 0.16 * (1 - on), 'YXZ')
    const flap = Math.sin(clock.elapsedTime * 17) * 0.05 * off * (1 - on), slack = off * (1 - up)
    node.scale.set(1 + slack * 0.6 + flap, 1 + slack * 0.32 - flap, 1 - slack * 0.45).multiplyScalar(MathUtils.lerp(1, 0.66, on))
    const wet = skin.current?.material as MeshStandardMaterial | undefined
    if (wet) wet.roughness = 0.12 + on * 0.1
  })
  return <>
    <group ref={root} visible={false} name="stolen-face">{look && <>
      <mesh raycast={() => {}} renderOrder={1}><sphereGeometry args={[MASK, 40, 28, Math.PI / 2 - 1.75, 3.5, 0.22, 2.35]} /><meshStandardMaterial color={paint} map={map} alphaTest={0.5} roughness={0.72} metalness={0} /></mesh>
      <mesh ref={skin} raycast={() => {}}><sphereGeometry args={[MASK - 0.004, 40, 28, Math.PI / 2 - 1.75, 3.5, 0.22, 2.35]} /><meshStandardMaterial color={gore('#2b56c0')} map={map} alphaTest={0.5} side={1} roughness={0.12} emissive={gore('#0a2a90')} emissiveIntensity={0.35} /></mesh>
      <group position={[0, 0.46 * MASK / 0.48, 0]} scale={MASK / 0.48}><HeadCosmetic item={look.cosmetic} /></group>
    </>}</group>
    <Strands count={14} loud={0.8} ends={(from, to) => { const { peel } = stage.current; if (!peel || !root.current || peel.t < PEEL.from || peel.t > PEEL.off + 0.5) return null; from.copy(peel.eyes); from.y -= 0.12; to.copy(root.current.position); to.y -= 0.1; return 0.62 }} />
  </>
}
