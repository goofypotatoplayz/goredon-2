import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { BufferGeometry, Euler, Group, MathUtils, Mesh, MeshStandardMaterial, Plane, Quaternion, Vector3 } from 'three'
import { sliceConvex } from '@/lib/sliceGeometry'
import { useBelt } from '@/hooks/useBeltItems'
import { isKnife } from '@/lib/knives'
import { ARM_COAT, BODY_COAT, GlitterBurst, GlitterCoat, HEAD_COAT } from './KillGlitter'
import { FaceDrawing } from './RobotAvatar'
import { FleshMaterial, SyntheticGuts } from './SyntheticInterior'
import { BloodySkin, createWounds, Stump } from './Gore'
import { BrokenSkull, OpenChest } from './Innards'
import { FEEL } from '@/lib/tuning'
import { NameTag } from './NameTag'
import { blood, type OrganKind } from '@/lib/blood'
import { ripApart, slain } from '@/lib/playerGore'
import { playPlasticHitSound, playSpurtSound, playTearSound } from '@/lib/gameSounds'
import { gore } from '@/lib/fleshTone'

export type PracticeRobotHandle = {
  hit: (point?: Vector3) => void
  detach: (part: number) => void
  reset: () => void
  hand: (index: number, position: Vector3, gripping: boolean, velocity: Vector3) => boolean
  releaseHands: () => void
  touching: (point: Vector3) => boolean
  isHeld: () => boolean
  mobility: () => number
  slash: (point: Vector3, normal: Vector3) => void
  defeated: () => boolean
  /** The goose tears a piece off a dead dummy. */
  bite: () => void
  /** Nothing left but the stains */
  eaten: () => boolean
}
type Props = { color: string; active: boolean; onHit: (point: Vector3) => void; onRip: () => void; onDefeat: () => void }
const anchors = [new Vector3(-0.23, 0.22, 0), new Vector3(0.23, 0.22, 0), new Vector3(0, 0.59, 0)]
const up = new Vector3(0, 1, 0)
/** Bites it takes to eat a whole dummy: arms, head, guts, then the body */
const BITES = 8
/** Which way each wound faces, in the dummy's own space: left shoulder, right shoulder, neck */
const outward = [new Vector3(-1, 0.25, 0.1), new Vector3(1, 0.25, 0.1), new Vector3(0, 1, 0.1)]
const BLEED_SECONDS = 17
/** What drops out of him when his belly opens */
const SPILLED: OrganKind[] = ['liver', 'kidney', 'kidney', 'heart', 'lung', 'rib', 'rib']
type Fragment = { geometry: BufferGeometry; position: Vector3; velocity: Vector3; wounds: ReturnType<typeof createWounds> }
const createSimulation = () => ({
  time: 0,
  parts: anchors.map(() => ({ detached: false, position: new Vector3(), velocity: new Vector3(), spin: new Vector3(), orientation: new Quaternion(), goo: 0, broken: false, bleed: 0, spill: 0, flop: 0, flopSpeed: 0 })),
  hands: [0, 1].map(() => ({ part: -1, held: false, position: new Vector3(), offset: new Vector3(), velocity: new Vector3() })),
})

function Fragments({ pieces, color, glitter, eaten }: { eaten: number; pieces: Fragment[]; color: string; glitter: boolean }) {
  const nodes = useRef<Array<Mesh | null>>([])
  const physics = useRef(new Map<Fragment, { position: Vector3; velocity: Vector3 }>())
  const { scene } = useThree()
  useEffect(() => () => pieces.forEach(piece => piece.geometry.dispose()), [pieces])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.033)
    pieces.forEach((piece, i) => {
      const node = nodes.current[i]
      if (!node) return
      node.visible = i >= eaten
      let body = physics.current.get(piece)
      if (!body) { body = { position: piece.position.clone(), velocity: piece.velocity.clone() }; physics.current.set(piece, body) }
      body.velocity.y -= 9.81 * dt
      body.position.addScaledVector(body.velocity, dt)
      if (body.position.y < 0.2) { body.position.y = 0.2; body.velocity.set(0, 0, 0) }
      node.position.copy(body.position)
      if (body.velocity.lengthSq() > 0) { if (Math.random() < 0.5) blood.burst(body.position, 1, 1.2); node.rotation.x += dt * 0.8; node.rotation.z += dt * (i % 2 ? 1 : -1) }
    })
  })
  return createPortal(<group>{pieces.map((piece, i) => <mesh key={i} ref={node => { nodes.current[i] = node }} geometry={piece.geometry} position={piece.position}>
    <BloodySkin attach="material-0" color={color} wounds={piece.wounds} />
    <FleshMaterial attach="material-1" wet />
    {glitter && <GlitterCoat geometry={piece.geometry} />}
  </mesh>)}</group>, scene)
}

/** All simulation positions are WORLD space; only render transforms are converted to robot local space. */
export const PracticeRobot = forwardRef<PracticeRobotHandle, Props>(function PracticeRobot({ active, onHit, onRip, onDefeat }, ref) {
  const color = '#ffffff'
  const root = useRef<Group>(null)
  const parts = useRef<Array<Group | null>>([])
  const shells = useRef<Array<Mesh | null>>([])
  const neck = useRef<Mesh>(null)
  const joints = useRef<Array<Mesh | null>>([])
  const stumps = useRef<Array<Group | null>>([])
  const torso = useRef<Group>(null)
  const tag = useRef<Group>(null)
  const [wounds] = useState(() => Array.from({ length: 5 }, createWounds))
  const hitWound = useRef(0)
  const [bites, setBites] = useState(0)
  const bitten = useRef(0)
  const strands = useRef<Array<Mesh | null>>([])
  const sockets = useRef<Array<Group | null>>([])
  const spine = useRef<Array<Mesh | null>>([])
  const [fragments, setFragments] = useState<Fragment[]>([])
  const sliced = useRef(false)
  const defeated = useRef(false)
  const hits = useRef(0)
  const [opened, setOpened] = useState(false)
  const [surprised, setSurprised] = useState(false)
  /** Killed, rather than only missing an arm: his skull is caved in */
  const [smashed, setSmashed] = useState(false)
  /** His insides are on the deck instead of inside him */
  const [emptied, setEmptied] = useState(false)
  /** Where his body last left a mark while being dragged */
  const smear = useRef(new Vector3())
  const surpriseUntil = useRef(0)
  const elbows = useRef<Array<Group | null>>([])
  const belt = useBelt()
  const armed = belt.held !== null && isKnife(belt.heldItem)
  const [glitter, setGlitter] = useState<Vector3 | null>(null)
  const dragStart = useRef<Vector3 | null>(null)
  const { camera, scene } = useThree()
  function surprise() { surpriseUntil.current = getSim().time + 3; setSurprised(true) }
  function defeat() { if (defeated.current) return; defeated.current = true; setOpened(true); setSmashed(true); onDefeat()
    const head = getSim().parts[2].detached ? getSim().parts[2].position.clone() : world(anchors[2]), chest = world(new Vector3(0, 0.1, 0.2))
    // The skull goes first, then the belly gives way
    blood.burst(head, 90, 3.6, 0.018); blood.gibs(head, 14, 2.6)
    for (let i = 0; i < 6; i++) blood.organ(head, 'tooth', 2.4)
    slain(chest, new Vector3(0, 0.4, 1).applyQuaternion(root.current!.getWorldQuaternion(new Quaternion())))
    playTearSound()
  }
  /** Everything inside him slides out onto the deck. */
  function spill(at: Vector3) {
    if (emptied) return
    setEmptied(true)
    SPILLED.forEach(kind => blood.organ(at, kind)); blood.pool(at, 0.55)
  }
  const simulation = useRef<ReturnType<typeof createSimulation> | null>(null)
  function getSim() { return simulation.current ??= createSimulation() }

  const sound = (rip: boolean) => rip ? playTearSound(0.85) : playPlasticHitSound(0.6)
  function world(local: Vector3) {
    root.current?.updateWorldMatrix(true, false)
    return root.current ? root.current.localToWorld(local.clone()) : local.clone()
  }
  const inside = new Vector3()
  /** Marks a shell as bleeding from a world-space point; the stain then spreads by itself. */
  function wound(shell: number, slot: number, point: Vector3, start = 0.12) {
    const mesh = shells.current[shell]
    if (!mesh) return
    mesh.updateWorldMatrix(true, false)
    mesh.worldToLocal(inside.copy(point))
    wounds[shell][slot].set(inside.x, inside.y, inside.z, start)
  }
  function dent(point: Vector3) {
    // Deform real vertices in each shell's local space; repeated hits accumulate, but displacement is capped.
    shells.current.forEach(mesh => {
      if (!mesh) return
      mesh.updateWorldMatrix(true, false)
      const local = mesh.worldToLocal(point.clone())
      const attr = mesh.geometry.getAttribute('position')
      const base = (mesh.userData.rest ??= new Float32Array(attr.array)) as Float32Array
      const v = new Vector3()
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i)
        const distance = v.distanceTo(local)
        if (distance > 0.17) continue
        const amount = 0.032 * (1 - distance / 0.17) ** 2
        const normal = new Vector3(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]).normalize()
        const rest = new Vector3(base[i * 3], base[i * 3 + 1], base[i * 3 + 2])
        v.addScaledVector(normal, -amount)
        if (v.distanceTo(rest) > 0.065) v.sub(rest).clampLength(0, 0.065).add(rest)
        attr.setXYZ(i, v.x, v.y, v.z)
      }
      attr.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere()
    })
  }
  function hit(point?: Vector3) {
    if (defeated.current) return
    surprise(); hits.current += 1
    if (hits.current >= 5) defeat()
    const impact = point ?? world(new Vector3((Math.random() - 0.5) * 0.15, 0.12 + Math.random() * 0.16, 0.15))
    getSim().parts.forEach((part, i) => { part.flopSpeed += (i % 2 ? -1 : 1) * 5 })
    dent(impact); sound(false)
    // Every punch does more damage than the last
    const force = Math.min(5, hits.current)
    blood.burst(impact, 26 + force * 12, 2.4 + force * 0.35, 0.013 + force * 0.0012); blood.gibs(impact, 2 + force * 2, 1.8); blood.pool(impact, 0.12 + force * 0.04)
    if (force >= 3) blood.organ(impact, 'tooth', 2.2)
    if (defeated.current) spill(world(new Vector3(0, 0.1, 0.22)))
    const slot = 3 + hitWound.current++ % 3
    shells.current.forEach((mesh, shell) => { if (mesh && mesh.getWorldPosition(new Vector3()).distanceTo(impact) < 0.35) wound(shell, slot, impact, 0.5) })
  }
  function detach(index: number) {
    const part = getSim().parts[index]; const node = parts.current[index]
    if (!part || part.detached || !node) return
    node.updateWorldMatrix(true, false)
    node.getWorldPosition(part.position)
    part.detached = true; part.goo = 1; part.broken = false
    surprise(); setOpened(true)
    if (index === 2) defeat()
    node.getWorldQuaternion(part.orientation)
    part.velocity.set(index === 0 ? -0.7 : 0.7, 1.2, 0.3); part.spin.set(2, 1, -2)
    
    const socket = world(anchors[index])
    part.bleed = 1; part.spill = 0
    // Where the torn joint meets the body, rather than the joint's own centre
    const rim = world(index === 2 ? new Vector3(0, 0.35, 0.03) : new Vector3(anchors[index].x * 0.72, 0.22, 0.03))
    wound(0, index, rim, 0.4); wound(1, index, rim, 0.4)
    wound(index === 2 ? 2 : 3 + index, 0, index === 2 ? node.localToWorld(new Vector3(0, -0.19, 0)) : node.getWorldPosition(new Vector3()), 0.4)
    ripApart(index === 2 ? 'head' : 'arm', socket, new Vector3(index === 2 ? 0 : index ? 1 : -1, index === 2 ? 1 : 0.25, 0.2).applyQuaternion(root.current!.getWorldQuaternion(new Quaternion())))
    playTearSound(); sound(true); onRip()
  }
  function reset() {
    bitten.current = 0; setBites(0); blood.clear()
    wounds.forEach(shell => shell.forEach(spot => { spot.w = 0 }))
    defeated.current = false; hits.current = 0; setGlitter(null); setOpened(false); setSmashed(false); setEmptied(false); setSurprised(false); surpriseUntil.current = 0
    sliced.current = false; setFragments([])
    shells.current.forEach(mesh => { if (mesh) mesh.visible = true })
    getSim().parts.forEach((part, i) => {
      part.detached = false; part.goo = 0; part.bleed = 0; part.flop = 0; part.flopSpeed = 0; part.velocity.set(0, 0, 0)
      const node = parts.current[i]
      if (node) { node.position.copy(anchors[i]); node.rotation.set(0, 0, 0) }
    })
    getSim().hands.forEach(hand => { hand.part = -1; hand.held = false })
    shells.current.forEach(mesh => {
      if (!mesh || !mesh.userData.rest) return
      const attr = mesh.geometry.getAttribute('position'); attr.array.set(mesh.userData.rest)
      attr.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere()
    })
  }
  function slash(point: Vector3, normal: Vector3) {
    const alive = !defeated.current
    cut(point, normal)
    if (alive && defeated.current && belt.heldItem === 'knife-kitty') setGlitter(point.clone())
  }
  function cut(point: Vector3, normal: Vector3) {
      if (sliced.current || defeated.current || normal.lengthSq() < 0.001) return
      surprise()
      // Head and arms retain their existing mechanical detachment interactions.
      const nearby = getSim().parts.findIndex((part, i) => !part.detached && point.distanceTo(world(anchors[i])) < (i === 2 ? 0.20 : 0.16))
      if (nearby >= 0) { detach(nearby); return }
      const plane = new Plane().setFromNormalAndCoplanarPoint(normal.clone().normalize(), point)
      const pieces: Fragment[] = []
      shells.current.slice(0, 2).forEach(mesh => {
        if (!mesh) return
        mesh.updateWorldMatrix(true, false)
        const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
        const halves = [true, false].map(positive => sliceConvex(geometry, plane, positive))
        geometry.dispose()
        if (halves.some(half => !half)) { halves.forEach(half => half?.dispose()); return }
        mesh.visible = false
        halves.forEach((half, i) => {
          if (!half) return
          half.computeBoundingBox()
          const center = half.boundingBox!.getCenter(new Vector3())
          half.translate(-center.x, -center.y, -center.z)
          const cut = createWounds()
          ;[[0, 0], [0.09, 0.04], [-0.09, -0.03]].forEach(([x, z], k) => cut[k].set(point.x - center.x + x, point.y - center.y, point.z - center.z + z, 0.9))
          pieces.push({ wounds: cut, geometry: half, position: center, velocity: normal.clone().normalize().multiplyScalar(i ? -0.6 : 0.6).add(new Vector3(0, 0.8, 0)) })
        })
      })
      if (pieces.length) { sliced.current = true; defeat(); setFragments(pieces); blood.burst(point, 190, 4.3, 0.021); blood.gibs(point, 30, 3); blood.pool(point, 0.62); spill(point); sound(true); onRip(); getSim().parts.forEach((_, i) => detach(i)) }
  }
  function bite() {
    if (!defeated.current || bitten.current >= BITES) return
    const count = ++bitten.current
    setBites(count)
    // A limb still attached is ripped off as it goes
    if (count <= 3 && !getSim().parts[count - 1].detached) detach(count - 1)
    const from = count <= 3 ? getSim().parts[count - 1].position.clone() : world(new Vector3(0, 0.1, 0))
    if (count <= 3) { getSim().parts[count - 1].bleed = 0; getSim().hands.forEach(hand => { if (hand.part === count - 1) { hand.part = -1; hand.held = false } }) }
    blood.burst(from, 60, 3, 0.018); blood.gibs(from, 9, 2); blood.pool(from, 0.36)
    if (count === 3) { blood.organ(from, 'brain'); blood.organ(from, 'eye', 2.2) }
    if (count === 4) spill(from)
  }
  useImperativeHandle(ref, () => ({
    hit, detach, reset, slash, bite, defeated: () => defeated.current, eaten: () => bitten.current >= BITES,
    mobility: () => defeated.current ? 0 : getSim().parts[0].detached && getSim().parts[1].detached ? 0.12 : getSim().parts[0].detached || getSim().parts[1].detached ? 0.35 : 1,
    touching: point => {
      if (bitten.current >= BITES) return false
      const local = root.current?.worldToLocal(point.clone())
      return !!local && (local.distanceTo(new Vector3(0, 0.12, 0)) < 0.3 || getSim().parts.some((part, i) => point.distanceTo(part.detached ? part.position : world(anchors[i])) < (i === 2 ? 0.25 : 0.18)))
    },
    isHeld: () => getSim().hands.some(hand => hand.part >= 0),
    releaseHands: () => { getSim().hands.forEach(hand => { hand.part = -1; hand.held = false }) },
    hand: (index, position, gripping, velocity) => {
      const hand = getSim().hands[index]
      if (!gripping) {
        if (hand.part >= 0) getSim().parts[hand.part].velocity.copy(velocity).clampLength(0, 4)
        hand.part = -1; hand.held = false; return false
      }
      // A held grip that missed (or met an occupied limb) may acquire a different free limb later.
      // Existing ownership is never reassigned until that hand releases.
      if (hand.part < 0) {
        let nearest = 0.28
        getSim().parts.forEach((part, i) => {
          if (i < bitten.current) return
          if (getSim().hands.some(other => other !== hand && other.part === i)) return
          const p = part.detached ? part.position : world(anchors[i])
          const distance = p.distanceTo(position)
          if (distance < nearest) { nearest = distance; hand.part = i; hand.offset.copy(p).sub(position) }
        })
      }
      hand.held = true; hand.position.copy(position).add(hand.offset); hand.velocity.copy(velocity)
      if (hand.part < 0) return false
      const part = getSim().parts[hand.part]
      if (!part.detached && hand.position.distanceTo(world(anchors[hand.part])) > 0.11) detach(hand.part)
      return true
    },
  }))

  useFrame(({ camera }, delta) => {
    if (!root.current) return
    const dt = Math.min(delta, 0.033); getSim().time += dt
    wounds.forEach(shell => shell.forEach(spot => { if (spot.w > 0) spot.w = Math.min(1, spot.w + dt * 0.24) }))
    if (tag.current) { tag.current.visible = active && bitten.current < BITES; 
      // Held low and out in front of him like a sign round his neck: any higher and it lands on the screens behind
      const at = root.current.getWorldPosition(new Vector3()), towards = camera.getWorldPosition(new Vector3()).sub(at).setY(0).normalize().multiplyScalar(FEEL.look.bobPlateReach)
      tag.current.position.copy(root.current.worldToLocal(at.add(towards).setY(at.y + FEEL.look.bobPlateHeight)))
    }
    if (surprised && getSim().time > surpriseUntil.current) setSurprised(false)
    elbows.current.forEach((elbow, i) => { if (elbow) elbow.rotation.x = getSim().parts[i].detached || defeated.current ? -0.35 : -0.45 - (Math.sin(getSim().time * 1.2 + i * Math.PI) + 1) * 0.06 })
    root.current.updateWorldMatrix(true, true)
    // Dragging him leaves a trail
    if (opened && bitten.current < BITES) {
      const at = root.current.getWorldPosition(new Vector3())
      if (smear.current.distanceTo(at) > 0.13) { if (at.y < 0.6) blood.pool(at, 0.2); else blood.spray(at, new Vector3(0, -1, 0), { count: 5, speed: 0.4, size: 0.014 }); smear.current.copy(at) }
    }
    getSim().parts.forEach((part, i) => {
      const node = parts.current[i]
      if (!node) return
      const anchor = world(anchors[i])
      const gone = i < bitten.current
      node.visible = !gone
      if (sockets.current[i]) sockets.current[i]!.visible = part.detached && !sliced.current
      if (stumps.current[i]) stumps.current[i]!.visible = part.detached
      if (joints.current[i]) joints.current[i]!.visible = !part.detached
      if (i === 2 && neck.current) neck.current.visible = !part.detached
      if (part.bleed > 0) {
        // Arteries pump: hard spurts on each heartbeat that weaken as he empties
        const beat = Math.max(0, Math.sin(getSim().time * 9.5 + i * 0.7)) ** 3, before = part.bleed
        part.bleed = Math.max(0, part.bleed - dt / BLEED_SECONDS)
        part.spill += beat * part.bleed * 330 * dt
        const count = Math.floor(part.spill); part.spill -= count
        const turn = root.current!.getWorldQuaternion(new Quaternion())
        const jet = outward[i].clone().applyQuaternion(turn); jet.y += 0.35
        if (count && !sliced.current) blood.spray(anchor.clone().addScaledVector(jet, 0.05), jet, { count, speed: 1 + 4 * part.bleed * beat, spread: 0.2, size: 0.015 })
        if (beat > 0.8 && part.bleed > 0.35 && !sliced.current && Math.random() < dt * 5) blood.gibs(anchor, 1, 2.2 * part.bleed + 0.6)
        if (count && !gone) blood.spray(node.localToWorld(new Vector3(0, i === 2 ? -0.2 : 0.05, 0)), new Vector3(0, i === 2 ? -1 : 1, 0).applyQuaternion(node.getWorldQuaternion(new Quaternion())), { count: Math.ceil(count / 2), speed: 0.7 + 1.3 * part.bleed * beat, spread: 0.4, size: 0.01 })
        if (Math.floor(before * 9) !== Math.floor(part.bleed * 9)) blood.pool(i % 2 && !gone ? part.position : anchor, 0.17 + (1 - part.bleed) * 0.27)
        if (beat > 0.9 && Math.random() < dt * 14) playSpurtSound(part.bleed * Math.max(0, 1 - camera.getWorldPosition(new Vector3()).distanceTo(anchor) / 9))
      }
      if (i === 2) spine.current.forEach((vertebra, segment) => {
        if (!vertebra) return
        vertebra.visible = part.detached && !gone
        if (!vertebra.visible) return
        const base = new Vector3(0, 0.29, 0)
        const tip = root.current!.worldToLocal(part.position.clone())
        const point = base.clone().lerp(tip, (segment + 0.5) / 9)
        point.z += Math.sin(segment / 8 * Math.PI) * Math.sin(getSim().time * 4) * 0.025
        vertebra.position.copy(point)
        vertebra.quaternion.setFromUnitVectors(up, tip.sub(base).normalize())
      })
      if (part.detached) {
        const holder = getSim().hands.find(hand => hand.part === i)
        if (holder) {
          part.position.copy(holder.position); part.velocity.copy(holder.velocity)
        } else {
          // Substeps stabilize the spring, even at headset frame-rate dips.
          for (let step = 0; step < 3; step++) {
            const h = dt / 3; const offset = part.position.clone().sub(anchor); const length = offset.length()
            if (length > 0.42) part.velocity.addScaledVector(offset.normalize(), -(length - 0.42) * 65 * h)
            part.velocity.y -= 9.81 * h; part.velocity.multiplyScalar(Math.exp(-1.8 * h)); part.position.addScaledVector(part.velocity, h)
          }
          part.orientation.multiply(new Quaternion().setFromEuler(new Euler(part.spin.x * dt, part.spin.y * dt, part.spin.z * dt)))
          part.spin.multiplyScalar(Math.exp(-dt * 1.5))
        }
        // Unbreakable mechanical cable: project to max length even while dragging.
        const offset = part.position.clone().sub(anchor)
        if (offset.length() > 0.95) {
          offset.normalize(); part.position.copy(anchor).addScaledVector(offset, 0.95)
          const outward = part.velocity.dot(offset)
          if (outward > 0) part.velocity.addScaledVector(offset, -outward)
        }
        const tip = new Vector3(0, -0.365, 0).applyQuaternion(part.orientation)
        const floor = i === 2 ? 0.205 : Math.max(0.065, -tip.y + 0.05)
        if (part.position.y < floor) {
          part.position.y = floor; part.velocity.y = Math.abs(part.velocity.y) > 0.4 ? Math.abs(part.velocity.y) * 0.17 : 0
          part.velocity.x *= Math.exp(-dt * 8); part.velocity.z *= Math.exp(-dt * 8)
        }
        node.position.copy(root.current!.worldToLocal(part.position.clone()))
        node.quaternion.copy(root.current!.getWorldQuaternion(new Quaternion()).invert().multiply(part.orientation))
        const length = part.position.distanceTo(anchor)
        if (length > 0.7 || part.goo < 0.05) part.broken = true
        part.goo = Math.max(0, part.goo - dt * (part.broken ? 2 : 0.22))
        // A vein, a tendon and a string of clotted blood, each an 8-segment sagging curve.
        for (let cable = 0; cable < 3; cable++) {
          const start = anchor.clone().add(new Vector3((cable - 1) * 0.018, 0, 0))
          const end = part.position.clone().add(new Vector3((cable - 1) * 0.018, 0, 0))
          const sag = cable === 2 ? 0.035 : Math.max(0.015, (0.98 - length) * 0.32)
          for (let segment = 0; segment < 8; segment++) {
            const mesh = strands.current[i * 24 + cable * 8 + segment]
            if (!mesh) continue
            mesh.visible = !gone && (cable !== 2 || part.goo > 0)
            if (!mesh.visible) continue
            const curve = (t: number) => {
              if (cable === 2 && part.broken) t = segment < 4 ? t * part.goo : 1 - (1 - t) * part.goo
              const p = start.clone().lerp(end, t)
              p.y = Math.max(0.012, p.y - Math.sin(t * Math.PI) * sag)
              p.z += Math.sin(t * Math.PI) * Math.sin(getSim().time * 5 + cable) * 0.012
              return root.current!.worldToLocal(p)
            }
            const a = curve(segment / 8); const b = curve((segment + 1) / 8); const direction = b.clone().sub(a)
            mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(up, direction.clone().normalize())
            const radius = cable === 2 ? Math.max(0.001, 0.013 * part.goo * (1 - Math.min(0.9, length))) : 0.004
            mesh.scale.set(radius, direction.length(), radius)
            if (cable === 2) (mesh.material as MeshStandardMaterial).opacity = part.goo
          }
        }
      } else {
        const target = active && !defeated.current ? Math.sin(getSim().time * 1.2 + i * Math.PI) * (i === 2 ? 0.015 : 0.045) : 0
        part.flopSpeed += (target - part.flop) * 18 * dt; part.flopSpeed *= Math.exp(-3 * dt)
        part.flop = MathUtils.clamp(part.flop + part.flopSpeed * dt, -1.3, 1.3)
        node.position.copy(anchors[i]); node.rotation.set(part.flop, 0, i === 2 ? part.flop * 0.25 : part.flop * (i ? -0.5 : 0.5))
        if (i === 2 && active && !defeated.current) node.rotation.y = Math.sin(getSim().time * 0.43) * 0.24 * Math.max(0, Math.sin(getSim().time * 0.19))
        node.position.y += active && !defeated.current ? Math.sin(getSim().time * 1.2) * 0.003 : 0
        for (let j = 0; j < 24; j++) { const mesh = strands.current[i * 24 + j]; if (mesh) mesh.visible = false }
      }
    })
  })

  return <group ref={root}
    onPointerDown={event => { if (armed && active) { event.stopPropagation(); dragStart.current = event.point.clone() } }}
    onPointerUp={event => {
      if (!active || !armed || !dragStart.current || camera.getWorldPosition(new Vector3()).distanceTo(event.point) > 2.8) return
      event.stopPropagation()
      const movement = event.point.clone().sub(dragStart.current)
      // A simple click cuts in the camera's horizontal plane; a drag uses its actual plane.
      if (movement.lengthSq() < 0.0001) movement.set(1, 0, 0).applyQuaternion(camera.quaternion)
      const normal = new Vector3().crossVectors(movement, camera.getWorldDirection(new Vector3())).normalize()
      slash(event.point.clone().lerp(dragStart.current, 0.5), normal)
      dragStart.current = null
    }}
    onClick={event => { event.stopPropagation(); if (active && !armed) onHit(event.point.clone()) }}>
    <group ref={tag} scale={0.36}><NameTag name="BOB the dummy" /></group>
    <Fragments pieces={fragments} color={color} glitter={!!glitter} eaten={Math.max(0, bites - 4)} />
    {glitter && createPortal(<GlitterBurst origin={glitter} />, scene)}
    {createPortal(<>{[-1, -0.35, 0.4, 1].map((side, i) => <SyntheticGuts key={side} side={side} open={bites < 4 && (i % 3 === 0 ? opened : emptied)} origin={() => world(new Vector3(side * 0.04, 0.06 + side * 0.02, 0.17))} />)}</>, scene)}
    <group ref={torso} visible={bites < BITES} scale={bites < 5 ? 1 : 1 - (bites - 4) * 0.17}>
    {opened && !fragments.length && <group position={[0, 0.11, 0.178]}><OpenChest emptied={emptied} /></group>}
    <mesh ref={node => { shells.current[0] = node }} position={[0, 0.08, 0]} scale={[1, 1, 0.78]} castShadow><capsuleGeometry args={[0.164, 0.26, 16, 40]} /><BloodySkin color={color} metalness={0.38} spread={1.45} wounds={wounds[0]} />{glitter && <GlitterCoat geometry={BODY_COAT} count={90} />}</mesh>
    <mesh ref={node => { shells.current[1] = node }} position={[0, 0.11, 0.127]} scale={[1, 1, 0.35]}><sphereGeometry args={[0.134, 40, 28]} /><BloodySkin color={color} metalness={0.45} spread={1.45} wounds={wounds[1]} /></mesh>
    <mesh position={[0, -0.102, 0]} scale={[0.193, 0.055, 0.143]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#2b3434" metalness={0.7} /></mesh>
    <mesh ref={neck} position={[0, 0.35, 0]}><cylinderGeometry args={[0.092, 0.113, 0.06, 24]} /><meshStandardMaterial color="#485351" metalness={0.75} /></mesh>
    {anchors.map((anchor, i) => <group key={`socket-${i}`} ref={node => { sockets.current[i] = node }} position={i === 2 ? [0, 0.335, 0] : [anchor.x * 0.62, anchor.y - 0.02, 0]} rotation={[0, 0, i === 2 ? 0 : i ? -1.25 : 1.25]} visible={false}>
      <Stump radius={i === 2 ? 0.105 : 0.078} skinColor={color} />
    </group>)}
    </group>
    {Array.from({ length: 9 }, (_, i) => <mesh key={`spine-${i}`} ref={node => { spine.current[i] = node }} visible={false}><cylinderGeometry args={[0.035, 0.042, 0.045, 8]} /><meshStandardMaterial color={i % 2 ? '#d6e4f0' : gore('#8fb4dc')} roughness={0.2} metalness={0.05} /><mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.014, 0.08, 3, 8]} /><meshStandardMaterial color="#c3d6ea" roughness={0.22} /></mesh></mesh>)}
    {anchors.map((anchor, i) => <group key={i} ref={node => { parts.current[i] = node }} position={anchor} onDoubleClick={event => { event.stopPropagation(); if (active) detach(i) }}>
      <group ref={node => { stumps.current[i] = node }} visible={false} position={[0, i === 2 ? -0.165 : -0.015, 0]} rotation={[i === 2 ? Math.PI : 0, 0, 0]}><Stump radius={i === 2 ? 0.1 : 0.058} skinColor={color} /></group>
      {i === 2 ? <><mesh ref={node => { shells.current[2] = node }} castShadow><sphereGeometry args={[0.202, 48, 36]} /><BloodySkin color={color} metalness={0.18} wounds={wounds[2]} />{glitter && <GlitterCoat geometry={HEAD_COAT} count={80} />}</mesh><FaceDrawing speaking={0} surprised={surprised} radius={0.204} followPlayer />{smashed && <BrokenSkull radius={0.204} />}</> : <>
        <mesh ref={node => { joints.current[i] = node }}><sphereGeometry args={[0.063, 18, 14]} /><meshStandardMaterial color="#687471" metalness={0.8} /></mesh>
        <mesh ref={node => { shells.current[3 + i] = node }} position={[0, -0.105, 0]} castShadow><capsuleGeometry args={[0.055, 0.143, 12, 28]} /><BloodySkin color={color} trickles={3} wounds={wounds[3 + i]} />{glitter && <GlitterCoat geometry={ARM_COAT} count={35} />}</mesh>
        <group position={[0, -0.223, 0]} ref={node => { elbows.current[i] = node }}>
          <mesh><sphereGeometry args={[0.044, 16, 12]} /><meshStandardMaterial color="#53605e" metalness={0.8} /></mesh>
          <mesh position={[0, -0.067, 0]}><capsuleGeometry args={[0.046, 0.084, 8, 16]} /><meshStandardMaterial color={color} metalness={0.4} /></mesh>
          <group position={[0, -0.155, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[i === 0 ? -0.46 : 0.46, 0.46, 0.46]}>
            <mesh scale={[1.08, 0.5, 0.9]}><sphereGeometry args={[0.07, 20, 16]} /><meshStandardMaterial color="#ffffff" roughness={0.6} /></mesh>
            <mesh position={[0, 0.034, -0.005]} scale={[1, 0.18, 0.8]}><sphereGeometry args={[0.057, 16, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.3} /></mesh>
            {[-0.035, 0.035].map(x => <mesh key={x} position={[x, 0, -0.08]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.027, 0.08, 4, 10]} /><meshStandardMaterial color="#ffffff" roughness={0.6} /></mesh>)}
            <mesh position={[0.09, 0, -0.007]} rotation={[0, 0.25, -Math.PI / 2]}><capsuleGeometry args={[0.025, 0.05, 4, 10]} /><meshStandardMaterial color="#ffffff" roughness={0.6} /></mesh>
          </group>
        </group>
      </>}
    </group>)}
    {Array.from({ length: 72 }, (_, i) => <mesh key={`cable-${i}`} raycast={() => {}} ref={node => { strands.current[i] = node }} visible={false}><cylinderGeometry args={[1, 1, 1, 6]} /><meshStandardMaterial color={i % 24 >= 16 ? gore('#0e3fc8') : i % 24 < 8 ? gore('#123a9a') : gore('#9dbfe2')} metalness={0.05} roughness={0.14} transparent={i % 24 >= 16} /></mesh>)}
  </group>
})
