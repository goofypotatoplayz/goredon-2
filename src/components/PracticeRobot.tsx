import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { BufferGeometry, Euler, Group, MathUtils, Mesh, MeshStandardMaterial, Plane, Quaternion, Vector3 } from 'three'
import { sliceConvex } from '@/lib/sliceGeometry'
import { useBelt } from '@/hooks/useBeltItems'
import { FaceDrawing } from './RobotAvatar'
import { BlueInteriorMaterial, SyntheticGuts } from './SyntheticInterior'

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
}
type Props = { color: string; active: boolean; onHit: (point: Vector3) => void; onRip: () => void; onDefeat: () => void }
const anchors = [new Vector3(-0.23, 0.22, 0), new Vector3(0.23, 0.22, 0), new Vector3(0, 0.59, 0)]
const up = new Vector3(0, 1, 0)
const POOL = 36
type Fragment = { geometry: BufferGeometry; position: Vector3; velocity: Vector3 }
const createSimulation = () => ({
  time: 0, cursor: 0,
  parts: anchors.map(() => ({ detached: false, position: new Vector3(), velocity: new Vector3(), spin: new Vector3(), orientation: new Quaternion(), goo: 0, broken: false, flop: 0, flopSpeed: 0 })),
  hands: [0, 1].map(() => ({ part: -1, held: false, position: new Vector3(), offset: new Vector3(), velocity: new Vector3() })),
  drops: Array.from({ length: POOL }, () => ({ position: new Vector3(), velocity: new Vector3(), life: 0, size: 0.02 })),
})

function Fragments({ pieces, color }: { pieces: Fragment[]; color: string }) {
  const nodes = useRef<Array<Mesh | null>>([])
  const physics = useRef(new Map<Fragment, { position: Vector3; velocity: Vector3 }>())
  const { scene } = useThree()
  useEffect(() => () => pieces.forEach(piece => piece.geometry.dispose()), [pieces])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.033)
    pieces.forEach((piece, i) => {
      const node = nodes.current[i]
      if (!node) return
      let body = physics.current.get(piece)
      if (!body) { body = { position: piece.position.clone(), velocity: piece.velocity.clone() }; physics.current.set(piece, body) }
      body.velocity.y -= 9.81 * dt
      body.position.addScaledVector(body.velocity, dt)
      if (body.position.y < 0.2) { body.position.y = 0.2; body.velocity.set(0, 0, 0) }
      node.position.copy(body.position)
      if (body.velocity.lengthSq() > 0) { node.rotation.x += dt * 0.8; node.rotation.z += dt * (i % 2 ? 1 : -1) }
    })
  })
  return createPortal(<group>{pieces.map((piece, i) => <mesh key={i} ref={node => { nodes.current[i] = node }} geometry={piece.geometry} position={piece.position}>
    <meshStandardMaterial attach="material-0" color={color} metalness={0.4} roughness={0.5} />
    <BlueInteriorMaterial attach="material-1" />
  </mesh>)}</group>, scene)
}

/** All simulation positions are WORLD space; only render transforms are converted to robot local space. */
export const PracticeRobot = forwardRef<PracticeRobotHandle, Props>(function PracticeRobot({ active, onHit, onRip, onDefeat }, ref) {
  const color = '#ffffff'
  const root = useRef<Group>(null)
  const parts = useRef<Array<Group | null>>([])
  const shells = useRef<Array<Mesh | null>>([])
  const dropMeshes = useRef<Array<Mesh | null>>([])
  const strands = useRef<Array<Mesh | null>>([])
  const sockets = useRef<Array<Group | null>>([])
  const spine = useRef<Array<Mesh | null>>([])
  const audio = useRef<AudioContext | null>(null)
  const [fragments, setFragments] = useState<Fragment[]>([])
  const sliced = useRef(false)
  const defeated = useRef(false)
  const hits = useRef(0)
  const [opened, setOpened] = useState(false)
  const [surprised, setSurprised] = useState(false)
  const surpriseUntil = useRef(0)
  const elbows = useRef<Array<Group | null>>([])
  const belt = useBelt()
  const dragStart = useRef<Vector3 | null>(null)
  const { camera, scene } = useThree()
  function surprise() { surpriseUntil.current = getSim().time + 3; setSurprised(true) }
  function defeat() { if (defeated.current) return; defeated.current = true; setOpened(true); onDefeat() }
  const simulation = useRef<ReturnType<typeof createSimulation> | null>(null)
  function getSim() { return simulation.current ??= createSimulation() }

  useEffect(() => () => { if (audio.current?.state !== 'closed') void audio.current?.close().catch(() => {}) }, [])
  function sound(rip: boolean) {
    try {
      const ctx = audio.current ?? (audio.current = new AudioContext())
      if (ctx.state === 'suspended') void ctx.resume()
      const now = ctx.currentTime
      const duration = rip ? 0.65 : 0.28
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) {
        const t = i / ctx.sampleRate
        samples[i] = (Math.random() * 2 - 1) * (rip ? 0.5 + 0.5 * Math.sin(t * 125) ** 2 : 1)
      }
      const noise = ctx.createBufferSource(); noise.buffer = buffer
      const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = rip ? 1.8 : 0.6
      filter.frequency.setValueAtTime(rip ? 520 : 700, now)
      filter.frequency.exponentialRampToValueAtTime(rip ? 110 : 160, now + duration)
      const gain = ctx.createGain(); gain.gain.setValueAtTime(0.001, now)
      gain.gain.linearRampToValueAtTime(0.18, now + 0.012); gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
      noise.connect(filter).connect(gain).connect(ctx.destination); noise.start(now); noise.stop(now + duration)
      // Metallic partials over a descending, wet noise envelope. No network audio assets.
      ;[1, 2.73, 4.16].forEach((partial, i) => {
        const osc = ctx.createOscillator(); const env = ctx.createGain()
        osc.type = rip || i ? 'sine' : 'triangle'
        osc.frequency.setValueAtTime((rip ? 240 : 155) * partial, now)
        osc.frequency.exponentialRampToValueAtTime(43 * partial, now + duration)
        env.gain.setValueAtTime(0.055 / (i + 1), now); env.gain.exponentialRampToValueAtTime(0.001, now + duration)
        osc.connect(env).connect(ctx.destination); osc.start(now); osc.stop(now + duration)
        osc.onended = () => { osc.disconnect(); env.disconnect() }
      })
      noise.onended = () => { noise.disconnect(); filter.disconnect(); gain.disconnect() }
    } catch { /* Silent fallback when Web Audio is unavailable. */ }
  }
  function world(local: Vector3) {
    root.current?.updateWorldMatrix(true, false)
    return root.current ? root.current.localToWorld(local.clone()) : local.clone()
  }
  function spray(point: Vector3, count: number) {
    for (let i = 0; i < count; i++) {
      const drop = getSim().drops[getSim().cursor++ % POOL]
      drop.position.copy(point)
      drop.velocity.set((Math.random() - 0.5) * 2.4, 0.5 + Math.random() * 2, (Math.random() - 0.5) * 2.4)
      drop.life = 1.8 + Math.random() * 1.5; drop.size = 0.009 + Math.random() * 0.018
    }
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
    dent(impact); spray(impact, 18); sound(false)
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
    spray(world(anchors[index]), 28); sound(true); onRip()
  }
  function reset() {
    defeated.current = false; hits.current = 0; setOpened(false); setSurprised(false); surpriseUntil.current = 0
    sliced.current = false; setFragments([])
    shells.current.forEach(mesh => { if (mesh) mesh.visible = true })
    getSim().parts.forEach((part, i) => {
      part.detached = false; part.goo = 0; part.flop = 0; part.flopSpeed = 0; part.velocity.set(0, 0, 0)
      const node = parts.current[i]
      if (node) { node.position.copy(anchors[i]); node.rotation.set(0, 0, 0) }
    })
    getSim().hands.forEach(hand => { hand.part = -1; hand.held = false })
    getSim().drops.forEach(drop => { drop.life = 0 })
    shells.current.forEach(mesh => {
      if (!mesh || !mesh.userData.rest) return
      const attr = mesh.geometry.getAttribute('position'); attr.array.set(mesh.userData.rest)
      attr.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere()
    })
  }
  function slash(point: Vector3, normal: Vector3) {
      if (sliced.current || defeated.current || normal.lengthSq() < 0.001) return
      surprise()
      // Head and arms retain their existing mechanical detachment interactions.
      const nearby = getSim().parts.findIndex((part, i) => !part.detached && point.distanceTo(world(anchors[i])) < (i === 2 ? 0.20 : 0.13))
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
          pieces.push({ geometry: half, position: center, velocity: normal.clone().normalize().multiplyScalar(i ? -0.6 : 0.6).add(new Vector3(0, 0.8, 0)) })
        })
      })
      if (pieces.length) { sliced.current = true; defeat(); setFragments(pieces); spray(point, 20); sound(true); onRip(); getSim().parts.forEach((_, i) => detach(i)) }
  }
  useImperativeHandle(ref, () => ({
    hit, detach, reset, slash, defeated: () => defeated.current,
    mobility: () => defeated.current ? 0 : getSim().parts[0].detached && getSim().parts[1].detached ? 0.12 : getSim().parts[0].detached || getSim().parts[1].detached ? 0.35 : 1,
    touching: point => {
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
        let nearest = 0.23
        getSim().parts.forEach((part, i) => {
          if (getSim().hands.some(other => other !== hand && other.part === i)) return
          const p = part.detached ? part.position : world(anchors[i])
          const distance = p.distanceTo(position)
          if (distance < nearest) { nearest = distance; hand.part = i; hand.offset.copy(p).sub(position) }
        })
      }
      hand.held = true; hand.position.copy(position).add(hand.offset); hand.velocity.copy(velocity)
      if (hand.part < 0) return false
      const part = getSim().parts[hand.part]
      if (!part.detached && hand.position.distanceTo(world(anchors[hand.part])) > 0.18) detach(hand.part)
      return true
    },
  }))

  useFrame((_, delta) => {
    if (!root.current) return
    const dt = Math.min(delta, 0.033); getSim().time += dt
    if (surprised && getSim().time > surpriseUntil.current) setSurprised(false)
    elbows.current.forEach((elbow, i) => { if (elbow) elbow.rotation.x = getSim().parts[i].detached || defeated.current ? -0.35 : -0.45 - (Math.sin(getSim().time * 1.2 + i * Math.PI) + 1) * 0.06 })
    root.current.updateWorldMatrix(true, true)
    getSim().parts.forEach((part, i) => {
      const node = parts.current[i]
      if (!node) return
      const anchor = world(anchors[i])
      if (sockets.current[i]) sockets.current[i]!.visible = part.detached
      if (i === 2) spine.current.forEach((vertebra, segment) => {
        if (!vertebra) return
        vertebra.visible = part.detached
        if (!part.detached) return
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
        // Two insulated wires and a temporary coolant filament, each an 8-segment sagging curve.
        for (let cable = 0; cable < 3; cable++) {
          const start = anchor.clone().add(new Vector3((cable - 1) * 0.018, 0, 0))
          const end = part.position.clone().add(new Vector3((cable - 1) * 0.018, 0, 0))
          const sag = cable === 2 ? 0.035 : Math.max(0.015, (0.98 - length) * 0.32)
          for (let segment = 0; segment < 8; segment++) {
            const mesh = strands.current[i * 24 + cable * 8 + segment]
            if (!mesh) continue
            mesh.visible = cable !== 2 || part.goo > 0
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
    getSim().drops.forEach((drop, i) => {
      const mesh = dropMeshes.current[i]
      if (!mesh) return
      drop.life = Math.max(0, drop.life - dt); mesh.visible = drop.life > 0
      if (!mesh.visible) return
      drop.velocity.y -= 6 * dt; drop.position.addScaledVector(drop.velocity, dt)
      const onFloor = drop.position.y < 0.014
      if (onFloor) { drop.position.y = 0.014; drop.velocity.set(0, 0, 0) }
      mesh.position.copy(root.current!.worldToLocal(drop.position.clone()))
      mesh.quaternion.copy(root.current!.getWorldQuaternion(new Quaternion()).invert())
      const size = drop.size * Math.min(1, drop.life)
      mesh.scale.set(size * (onFloor ? 2.8 : 1), size * (onFloor ? 0.15 : 1.5), size * (onFloor ? 2.8 : 1))
      ;(mesh.material as MeshStandardMaterial).opacity = Math.min(0.85, drop.life * 0.65)
    })
  })

  return <group ref={root}
    onPointerDown={event => { if (belt.held !== null && active) { event.stopPropagation(); dragStart.current = event.point.clone() } }}
    onPointerUp={event => {
      if (!active || belt.held === null || !dragStart.current || camera.getWorldPosition(new Vector3()).distanceTo(event.point) > 2.8) return
      event.stopPropagation()
      const movement = event.point.clone().sub(dragStart.current)
      // A simple click cuts in the camera's horizontal plane; a drag uses its actual plane.
      if (movement.lengthSq() < 0.0001) movement.set(1, 0, 0).applyQuaternion(camera.quaternion)
      const normal = new Vector3().crossVectors(movement, camera.getWorldDirection(new Vector3())).normalize()
      slash(event.point.clone().lerp(dragStart.current, 0.5), normal)
      dragStart.current = null
    }}
    onClick={event => { event.stopPropagation(); if (active && belt.held === null) onHit(event.point.clone()) }}>
    <Fragments pieces={fragments} color={color} />
    {createPortal(<SyntheticGuts open={opened} origin={() => world(new Vector3(0, 0.1, 0.19))} />, scene)}
    {opened && <mesh position={[0, 0.11, 0.182]} scale={[1, 1.2, 1]}><circleGeometry args={[0.09, 24]} /><BlueInteriorMaterial /></mesh>}
    <mesh ref={node => { shells.current[0] = node }} position={[0, 0.08, 0]} scale={[1, 1, 0.78]} castShadow><capsuleGeometry args={[0.164, 0.26, 16, 40]} /><meshStandardMaterial color={color} metalness={0.38} roughness={0.48} /></mesh>
    <mesh ref={node => { shells.current[1] = node }} position={[0, 0.11, 0.127]} scale={[1, 1, 0.35]}><sphereGeometry args={[0.134, 40, 28]} /><meshStandardMaterial color={color} metalness={0.45} roughness={0.46} /></mesh>
    <mesh position={[0, -0.102, 0]} scale={[0.193, 0.055, 0.143]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#2b3434" metalness={0.7} /></mesh>
    <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.092, 0.113, 0.06, 24]} /><meshStandardMaterial color="#485351" metalness={0.75} /></mesh>
    {anchors.map((anchor, i) => <group key={`socket-${i}`} ref={node => { sockets.current[i] = node }} position={i === 2 ? [0, 0.37, 0] : anchor} visible={false}>
      <mesh scale={i === 2 ? [1, 0.45, 1] : [0.5, 1, 1]}><sphereGeometry args={[i === 2 ? 0.09 : 0.07, 18, 12]} /><BlueInteriorMaterial /></mesh>
      {Array.from({ length: 6 }, (_, j) => <mesh key={j} position={[Math.cos(j * Math.PI / 3) * 0.045, Math.sin(j * Math.PI / 3) * 0.045, 0.028]} scale={[1, 1.4, 0.65]}><sphereGeometry args={[0.025, 10, 8]} /><meshStandardMaterial color={j % 2 ? '#398fe7' : '#66b6e9'} roughness={0.12} metalness={0.05} /></mesh>)}
    </group>)}
    {Array.from({ length: 9 }, (_, i) => <mesh key={`spine-${i}`} ref={node => { spine.current[i] = node }} visible={false}><cylinderGeometry args={[0.035, 0.042, 0.045, 8]} /><meshStandardMaterial color={i % 2 ? '#96c7e8' : '#2477c8'} roughness={0.26} metalness={0.25} /><mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.014, 0.08, 3, 8]} /><meshStandardMaterial color="#438fd1" roughness={0.3} /></mesh></mesh>)}
    {anchors.map((anchor, i) => <group key={i} ref={node => { parts.current[i] = node }} position={anchor} onDoubleClick={event => { event.stopPropagation(); if (active) detach(i) }}>
      <mesh position={[0, i === 2 ? -0.17 : 0, 0]} scale={[1, 0.4, 1]}><sphereGeometry args={[i === 2 ? 0.09 : 0.06, 16, 10]} /><BlueInteriorMaterial /></mesh>
      {i === 2 ? <><mesh ref={node => { shells.current[2] = node }} castShadow><sphereGeometry args={[0.202, 48, 36]} /><meshStandardMaterial color={color} metalness={0.18} roughness={0.5} /></mesh><FaceDrawing speaking={0} surprised={surprised} radius={0.204} followPlayer /></> : <>
        <mesh><sphereGeometry args={[0.063, 18, 14]} /><meshStandardMaterial color="#687471" metalness={0.8} /></mesh>
        <mesh ref={node => { shells.current[3 + i] = node }} position={[0, -0.105, 0]} castShadow><capsuleGeometry args={[0.055, 0.143, 12, 28]} /><meshStandardMaterial color={color} metalness={0.4} roughness={0.48} /></mesh>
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
    {Array.from({ length: 72 }, (_, i) => <mesh key={`cable-${i}`} raycast={() => {}} ref={node => { strands.current[i] = node }} visible={false}><cylinderGeometry args={[1, 1, 1, 6]} /><meshStandardMaterial color={i % 24 >= 16 ? '#21b9ff' : i % 24 < 8 ? '#273c43' : '#c18a55'} metalness={0.55} roughness={0.3} transparent={i % 24 >= 16} /></mesh>)}
    {Array.from({ length: POOL }, (_, i) => <mesh key={`coolant-${i}`} raycast={() => {}} ref={node => { dropMeshes.current[i] = node }} visible={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#21b9ff" emissive="#0877ad" emissiveIntensity={0.6} transparent depthWrite={false} roughness={0.2} /></mesh>)}
  </group>
})
