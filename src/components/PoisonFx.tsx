import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Matrix4, MeshPhysicalMaterial, Quaternion, SphereGeometry, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { jolt } from '@/lib/cameraFeel'
import { from, playEyePopSound, playSquelchSound, playVomitSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { buzz } from '@/lib/haptics'
import { vrMultiplayer } from '@/lib/multiplayer'
import { goo, Goo, heaving, MOST_DROPS, MOST_EYES, MOST_PUDDLES, PRANK, prank, prankAge, pranks, type Course, type Hue } from '@/lib/poison'
import { Eyeball } from './Innards'

const nothing = () => {}, UP = new Vector3(0, 1, 0), HUES: readonly Hue[] = ['blue', 'purple']
/** A round head drawn on somebody hovers this far over their real eyes, and is this big (components/RemoteVRPlayers.tsx) */
const LIFT = 0.17, HEAD = 0.26

const skins: Partial<Record<Hue, MeshPhysicalMaterial>> = {}
/** Bright enough to find in the dark, and wet enough to see the lamp in */
const skin = (hue: Hue) => skins[hue] ??= new MeshPhysicalMaterial({ ...(hue === 'blue' ? { color: '#0a6bff', emissive: '#0038e8', emissiveIntensity: 0.6 } : { color: '#7a1fff', emissive: '#6a12f0', emissiveIntensity: 1.1 }), roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04 })
let blob: BufferGeometry | null = null
/** A puddle: no two edges the same, and a little thicker in the middle, which is what the light catches */
function puddleShape() {
  if (blob) return blob
  const rings = 6, sides = 34, at: number[] = [], index: number[] = []
  for (let r = 0; r <= rings; r++) for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2, k = r / rings, edge = 1 + 0.13 * Math.sin(a * 3 + 0.4) + 0.08 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 9); at.push(Math.cos(a) * k * edge, 0.055 * Math.sqrt(Math.max(0, 1 - k ** 3)) * (1 + 0.16 * Math.sin(a * 4 + k * 5)), Math.sin(a) * k * edge) }
  for (let r = 0; r < rings; r++) for (let i = 0; i < sides; i++) { const a = r * sides + i, b = r * sides + (i + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides) }
  blob = new BufferGeometry(); blob.setAttribute('position', new Float32BufferAttribute(at, 3)); blob.setIndex(index); blob.computeVertexNormals(); return blob
}

export interface Face { mouth: Vector3; ahead: Vector3; eyes: [Vector3, Vector3] }
export const newFace = (): Face => ({ mouth: new Vector3(), ahead: new Vector3(), eyes: [new Vector3(), new Vector3()] })
/** Where the holes in somebody's face are. From the inside, `own`, they are all further down and closer to. */
export function faceOf(out: Face, eyes: Vector3, turn: Quaternion, own: boolean) {
  out.ahead.set(0, 0, -1).applyQuaternion(turn)
  if (own) { out.mouth.set(0, -0.12, -0.05).applyQuaternion(turn).add(eyes); out.eyes.forEach((e, i) => e.set(i ? 0.06 : -0.06, 0.02, -0.16).applyQuaternion(turn).add(eyes)); return out }
  out.mouth.set(0, -0.3 * HEAD, -0.99 * HEAD).applyQuaternion(turn).add(eyes); out.mouth.y += LIFT
  out.eyes.forEach((e, i) => { e.set((i ? 0.28 : -0.28) * HEAD, 0.12 * HEAD, -1.02 * HEAD).applyQuaternion(turn).add(eyes); e.y += LIFT })
  return out
}
const aim = new Vector3(), passed = (at: number, was: number, now: number) => was < at && now >= at
/** Everything the drink does to one person between two moments: the noise, the mess, and both eyes. */
export function ail(course: Course, was: number, now: number, dt: number, face: Face, own: boolean) {
  const heard = (sound: () => void) => { if (own) sound(); else from(face.mouth, sound) }
  // One recording, from the first gag until they have nothing left to do it with
  if (passed(course.coughs[0], was, now)) heard(() => playVomitSound(own ? 0.85 : 1, (course.slump ?? course.pop) - course.coughs[0]))
  if (own) for (const at of course.coughs) if (passed(at, was, now)) { jolt(0.4); buzz('both', 0.6, 120) }
  const sick = heaving(course, now)
  if (sick > 0) {
    goo.spew(face.mouth, aim.copy(face.ahead).multiplyScalar(0.86).addScaledVector(UP, -0.42).normalize(), sick, dt)
    if (own) jolt(dt * 1.5)
  }
  if (own) for (let at = course.sick[0]; at < course.sick[1] - 0.3; at += 0.74) if (passed(at, was, now)) buzz('both', 0.8, 420)
  if (passed(course.bulge + 0.1, was, now)) heard(() => playSquelchSound(0.8))
  if (passed(course.pop, was, now)) { goo.pop(face.eyes, face.ahead); heard(() => playEyePopSound(1)); if (own) { jolt(0.9); buzz('both', 1, 260) } }
}

/** All of the goo there is, wherever it came from, and everybody who has been drinking out of a novelty bottle. Mount once. */
export function PoisonFx({ ground, map }: { ground: Ground; map: string }) {
  const { camera } = useThree(), drops = useRef<Record<Hue, InstancedMesh | null>>({ blue: null, purple: null }), puddles = useRef<Record<Hue, InstancedMesh | null>>({ blue: null, purple: null }), eyes = useRef<Array<Group | null>>([])
  const s = useMemo(() => ({ at: new Vector3(), way: new Vector3(), size: new Vector3(), turn: new Quaternion(), spin: new Quaternion(), put: new Matrix4(), was: new Map<string, number>(), face: newFace(), drop: new SphereGeometry(1, 10, 8), rolled: Array.from({ length: MOST_EYES }, () => new Quaternion()) }), [])
  useEffect(() => { goo.clear(); if (map !== 'lastcall') { goo.floor = at => { const y = ground.floor(at); return Number.isFinite(y) ? y : 0 }; goo.lasts = 14 } goo.onDrip = (at, hard) => from(at, () => playSquelchSound(0.35 * hard)) }, [ground, map])
  useEffect(() => { const hear = (who: string, play: { kind: string }) => { if (play.kind === 'prank') prank(who) }; vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear) } }, [])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    for (const id of pranks.keys()) {
      const age = prankAge(id), was = s.was.get(id) ?? 0, own = id === vrMultiplayer.localId, who = vrMultiplayer.players.get(id)
      if (age > PRANK.done || !who) { pranks.delete(id); s.was.delete(id); continue }
      // Drunk again before the last one had finished
      s.was.set(id, age); const before = was > age ? 0 : was
      if (own) { camera.getWorldPosition(s.at); camera.getWorldQuaternion(s.turn) } else { if (who.map !== map) continue; s.at.set(...who.head.position); s.turn.set(...who.head.rotation) }
      ail(PRANK, before, age, dt, faceOf(s.face, s.at, s.turn, own), own)
    }
    goo.step(dt)
    for (const hue of HUES) {
      const wet = drops.current[hue], flat = puddles.current[hue]; let n = 0
      if (wet) { for (const d of goo.drops) if (d.hue === hue) { const fast = d.going.length(), long = 1 + Math.min(2.4, fast * 0.42); s.turn.setFromUnitVectors(UP, s.way.copy(d.going).divideScalar(fast || 1)); wet.setMatrixAt(n++, s.put.compose(d.at, s.turn, s.size.set(d.size, d.size * long, d.size))) } wet.count = n; wet.visible = n > 0; if (n) wet.instanceMatrix.needsUpdate = true }
      n = 0
      if (flat) { for (const p of goo.puddles) if (p.hue === hue) { const size = p.size * Math.sqrt(Goo.left(p)); flat.setMatrixAt(n++, s.put.compose(p.at, s.turn.setFromAxisAngle(UP, p.turn), s.size.set(size, Math.max(0.05, size), size))) } flat.count = n; flat.visible = n > 0; if (n) flat.instanceMatrix.needsUpdate = true }
    }
    eyes.current.forEach((node, i) => {
      const e = goo.eyes[i]; if (!node) return; node.visible = !!e; if (!e) return
      const fast = e.roll.length(), turned = s.rolled[i]; if (e.age < dt * 2) turned.identity(); if (fast > 0.01) turned.premultiply(s.spin.setFromAxisAngle(s.way.copy(e.roll).divideScalar(fast), fast * dt)); node.position.copy(e.at); node.quaternion.copy(turned); node.scale.setScalar(Math.min(1, (e.lasts - e.age) * 2))
    })
  })
  return <group name="poison">
    {HUES.map(hue => <group key={hue}>
      <instancedMesh ref={n => { drops.current[hue] = n; n?.instanceMatrix.setUsage(DynamicDrawUsage) }} args={[s.drop, skin(hue), MOST_DROPS]} frustumCulled={false} raycast={nothing} dispose={null} visible={false} />
      <instancedMesh ref={n => { puddles.current[hue] = n }} args={[puddleShape(), skin(hue), MOST_PUDDLES]} frustumCulled={false} receiveShadow raycast={nothing} dispose={null} visible={false} />
    </group>)}
    <Suspense fallback={null}>{Array.from({ length: MOST_EYES }, (_, i) => <group key={i} ref={n => { eyes.current[i] = n }} visible={false}><Eyeball radius={0.05} /></group>)}</Suspense>
  </group>
}
