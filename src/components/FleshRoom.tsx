import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Group, MathUtils, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import type { Texture, WebGLProgramParametersWithUniforms } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { area, FLESH, fleshDoor, WALLS } from '@/lib/cargoLayout'
import { dice, sheet } from '@/lib/cargoTextures'
import { from, playChewSound, playHeartSound, playThudSound } from '@/lib/gameSounds'
import { noodles } from '@/lib/noodle'
import { overhead } from '@/lib/wet'
import { FONTS, Text } from './GameText'
import { Eyeball } from './Innards'
import { FaceDrawing, HeadCosmetic } from './RobotAvatar'
import type { Cosmetic } from '@/lib/cosmetics'

/** Blunt, and round at the end */
const fang = (r: number, long: number) => noodles([{ root: new Vector3(0, -long / 2, 0), way: new Vector3(0, 1, 0), long, r, thin: 0.55 }], 8)

const nothing = () => {}
const { low, high } = FLESH, TOP = area('flesh').height, MID = (low.z + high.z) / 2, LONG = high.x - low.x, WIDE = high.z - low.z
/** Lumps, the same wherever they are asked about, so walls, floor and ceiling run into each other. 0 to 1. */
function lump(x: number, y: number, z: number) {
  const slow = Math.sin(x * 1.7 + Math.sin(z * 1.3 + y) * 1.4) * Math.sin(z * 1.9 + Math.sin(y * 1.6 + x * 0.7) * 1.3) * Math.sin(y * 1.5 + 0.8 + Math.sin(x * 1.1) * 0.8), quick = Math.sin(x * 5.3 + z * 2.1) * Math.sin(z * 4.7 - y * 3.1) * Math.sin(y * 5.9 + x * 1.3)
  return MathUtils.clamp(0.5 + slow * 0.62 + quick * 0.18, 0, 1)
}
/** A sheet of meat between four corners, pushed out along `n` by however lumpy it is there */
function meat(corner: Vector3, across: Vector3, up: Vector3, n: Vector3, thick: (x: number, y: number, z: number) => number, grain = 0.19) {
  const cols = Math.max(2, Math.ceil(across.length() / grain)), rows = Math.max(2, Math.ceil(up.length() / grain)), points: number[] = [], uvs: number[] = [], faces: number[] = [], p = new Vector3()
  const flip = new Vector3().crossVectors(across, up).dot(n) < 0
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    p.copy(corner).addScaledVector(across, c / cols).addScaledVector(up, r / rows)
    const out = thick(p.x, p.y, p.z)
    uvs.push((Math.abs(n.x) > 0.5 ? p.z : p.x) / 2.1, (Math.abs(n.y) > 0.5 ? p.z : p.y) / 2.1); p.addScaledVector(n, out); points.push(p.x, p.y, p.z)
    if (r < rows && c < cols) { const i = r * (cols + 1) + c, [a, b, d, e] = [i, i + 1, i + cols + 1, i + cols + 2]; faces.push(...flip ? [a, d, b, b, d, e] : [a, b, d, b, e, d]) }
  }
  const sheet = new BufferGeometry()
  sheet.setAttribute('position', new BufferAttribute(new Float32Array(points), 3)); sheet.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); sheet.setIndex(faces); sheet.computeVertexNormals()
  return sheet
}
const turned = (geometry: BufferGeometry, at: Vector3, way: Vector3) => geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())).translate(at.x, at.y, at.z)

/** All that does not move by itself: the meat everything is lined with, and the bones that hold it up. */
function grow() {
  const random = dice(66), flesh: BufferGeometry[] = [], bone: BufferGeometry[] = [], UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0)
  for (const w of WALLS) if (w.area === 'flesh' || w.area === 'hall-flesh') {
    const throat = w.area !== 'flesh', a = new Vector3(w.a.x, w.bottom, w.a.z), n = new Vector3(w.nx, 0, w.nz)
    flesh.push(meat(a, new Vector3(w.b.x - w.a.x, 0, w.b.z - w.a.z), new Vector3(0, w.top - w.bottom, 0), n, (x, y, z) => 0.065 + lump(x, y, z) * (throat ? 0.13 : 0.34 * (0.45 + 0.55 * Math.abs(y / TOP - 0.45) * 2))))
  }
  const slab = (x1: number, z1: number, x2: number, z2: number, y: number, n: Vector3, thick: (x: number, y: number, z: number) => number) => flesh.push(meat(new Vector3(x1, y, z1), new Vector3(x2 - x1, 0, 0), new Vector3(0, 0, z2 - z1), n, thick))
  const throat = area('hall-flesh').points, [tx1, tx2] = [Math.min(...throat.map(p => p.x)) + 0.28, low.x + 0.1], [tz1, tz2] = [Math.min(...throat.map(p => p.z)), Math.max(...throat.map(p => p.z))]
  slab(low.x, low.z, high.x, high.z, 0.006, UP, (x, y, z) => lump(x * 1.4, y, z * 1.4) ** 2 * 0.055); slab(tx1, tz1, tx2, tz2, 0.006, UP, (x, y, z) => lump(x * 1.4, y, z * 1.4) ** 2 * 0.05 * MathUtils.smoothstep(x, tx1, tx1 + 0.5))
  slab(low.x, low.z, high.x, high.z, TOP, DOWN, (x, y, z) => 0.08 + lump(x, y, z) ** 1.5 * 0.7); slab(tx1, tz1, tx2, tz2, FLESH.door.height, DOWN, (x, y, z) => 0.04 + lump(x, y, z) * 0.14)

  // Ribs, because it had to be inside something
  for (let i = 0; i < 5; i++) {
    const x = low.x + LONG * (0.17 + i * 0.165), lean = (random() - 0.5) * 0.5, points = Array.from({ length: 11 }, (_, k) => { const a = k / 10 * Math.PI; return new Vector3(x + lean * Math.sin(a) + Math.sin(k * 1.7 + i) * 0.04, 0.05 + Math.sin(a) ** 0.7 * (TOP - 0.42), MID - Math.cos(a) * (WIDE / 2 - 0.16)) })
    const tube = new TubeGeometry(new CatmullRomCurve3(points), 44, 0.105, 9), at = tube.getAttribute('position'), v = new Vector3()
    for (let k = 0; k < at.count; k++) { v.fromBufferAttribute(at, k); const t = Math.floor(k / 10) / 44, middle = points[Math.min(10, Math.round(t * 10))], thin = 1 - Math.sin(t * Math.PI) * 0.35; at.setY(k, middle.y + (v.y - middle.y) * (0.9 + thin * 0.1)) }
    tube.computeVertexNormals(); bone.push(tube)
  }
  // A backbone along the ceiling
  for (let i = 0; i < 17; i++) { const x = low.x + 0.5 + i * (LONG - 1) / 16; bone.push(new SphereGeometry(0.17, 12, 9).scale(0.95, 0.8, 1.25).translate(x, TOP - 0.42 + Math.sin(i * 1.9) * 0.03, MID)); bone.push(turned(fang(0.06, 0.42), new Vector3(x, TOP - 0.68, MID), new Vector3(0.25, -1, Math.sin(i * 2.3) * 0.2))) }
  // Teeth round the way in. They point inwards. They always point inwards.
  const mouth = low.x + 0.04
  for (let i = 0; i < 9; i++) { const z = tz1 + 0.18 + i * (tz2 - tz1 - 0.36) / 8, long = 0.2 + random() * 0.24; bone.push(turned(fang(0.05 + random() * 0.03, long), new Vector3(mouth, FLESH.door.height - 0.12 - long / 2, z), new Vector3(0.35, -1, (random() - 0.5) * 0.3))) }
  for (const side of [-1, 1]) for (let i = 0; i < 8; i++) { const long = 0.13 + random() * 0.14; bone.push(turned(fang(0.045 + random() * 0.02, long), new Vector3(mouth, 0.35 + i * 0.35, (side < 0 ? tz1 : tz2) - side * (0.12 + long / 2)), new Vector3(0.4, (random() - 0.5) * 0.4, -side))) }
  // And everything that hangs
  for (let i = 0; i < 34; i++) {
    const x = low.x + 0.8 + random() * (LONG - 1.4), z = low.z + 0.5 + random() * (WIDE - 1), long = 0.35 + random() ** 2 * 1.15, top = TOP - 0.12, r = 0.014 + random() * 0.03
    if (Math.abs(z - MID) < 0.5 && long > 0.9) continue
    flesh.push(new TubeGeometry(new CatmullRomCurve3([0, 0.35, 0.7, 1].map(t => new Vector3(x + Math.sin(t * 4 + i) * 0.06, top - 0.4 * t - long * t, z + Math.cos(t * 3 + i) * 0.06))), 12, r, 7), new SphereGeometry(r * (1.7 + random()), 10, 8).scale(1, 1.5, 1).translate(x + Math.sin(4 + i) * 0.06, top - 0.4 - long, z + Math.cos(3 + i) * 0.06))
  }
  // Boils
  for (let i = 0; i < 40; i++) { const long = random() < 0.5, side = random() < 0.5, r = 0.05 + random() ** 2 * 0.2; flesh.push(new SphereGeometry(r, 14, 10).translate(long ? low.x + random() * LONG : side ? high.x - 0.2 : low.x + 0.2, 0.2 + random() * (TOP - 0.7), long ? side ? low.z + 0.16 : high.z - 0.16 : side ? low.z + random() * WIDE : random() < 0.5 ? low.z + random() * 1.4 : high.z - random() * 1.4)) }
  const join = (all: BufferGeometry[]) => { const plain = all.map(g => { const p = g.index ? g.toNonIndexed() : g; for (const key of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(key)) p.deleteAttribute(key); return p }); const one = mergeGeometries(plain)!; all.forEach(g => g.dispose()); return one }
  return { flesh: join(flesh), bone: join(bone) }
}
const fleshSheet = () => sheet(512, 512, pen => {
  const random = dice(91)
  pen.fillStyle = '#8c2824'; pen.fillRect(0, 0, 512, 512)
  // Drawn nine times over, so it has no edges
  const around = (draw: (x: number, y: number) => void, x: number, y: number) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) draw(x + dx, y + dy) }
  for (let i = 0; i < 170; i++) { const r = 14 + random() * 60, tone = ['130,22,22', '170,58,46', '92,14,22', '196,92,70', '70,8,18'][i % 5], strong = 0.1 + random() * 0.22, x = random() * 512, y = random() * 512; around((px, py) => { const g = pen.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${tone},${strong})`); g.addColorStop(1, `rgba(${tone},0)`); pen.fillStyle = g; pen.fillRect(px - r, py - r, r * 2, r * 2) }, x, y) }
  // Grain of the muscle
  for (let i = 0; i < 420; i++) { const x = random() * 512, y = random() * 512, long = 20 + random() * 70, a = Math.sin(x * 0.012) * 0.7 + 0.5; pen.strokeStyle = random() < 0.5 ? `rgba(224,128,100,${random() * 0.16})` : `rgba(48,2,10,${random() * 0.26})`; pen.lineWidth = 0.6 + random() * 2; around((px, py) => { pen.beginPath(); pen.moveTo(px, py); pen.lineTo(px + Math.cos(a) * long, py + Math.sin(a) * long); pen.stroke() }, x, y) }
  // Veins that fork
  const vein = (x: number, y: number, a: number, wide: number, left: number) => { while (left-- > 0 && wide > 0.5) { const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; for (const [colour, w] of [['rgba(34,4,24,.55)', wide + 2], ['rgba(96,30,70,.8)', wide]] as const) { pen.strokeStyle = colour; pen.lineWidth = w; around((px, py) => { pen.beginPath(); pen.moveTo(px, py); pen.lineTo(px + nx - x, py + ny - y); pen.stroke() }, x, y) } x = nx; y = ny; a += (random() - 0.5) * 0.9; wide *= 0.975; if (random() < 0.09) vein(x, y, a + (random() < 0.5 ? 0.9 : -0.9), wide * 0.6, left * 0.6) } }
  pen.lineCap = 'round'; for (let i = 0; i < 9; i++) vein(random() * 512, random() * 512, random() * 6.3, 3 + random() * 3.4, 40)
  // Fat
  for (let i = 0; i < 46; i++) { const x = random() * 512, y = random() * 512, r = 2 + random() ** 2 * 12; pen.fillStyle = `rgba(232,186,140,${0.16 + random() * 0.26})`; around((px, py) => { pen.beginPath(); pen.ellipse(px, py, r, r * 0.6, x, 0, 7); pen.fill() }, x, y) }
})

/** Somebody it used to be. Empty, and hung up neatly. */
function OldSkin({ x, side, color, hat }: { x: number; side: 1 | -1; color: string; hat: Cosmetic }) {
  const cloth = <meshStandardMaterial color={color} roughness={0.6} metalness={0.1} />, sway = useRef<Group>(null)
  useFrame(({ clock }) => { if (sway.current) { sway.current.rotation.z = Math.sin(clock.elapsedTime * 0.7 + x) * 0.05; sway.current.rotation.y = Math.sin(clock.elapsedTime * 0.43 + x * 2) * 0.16 } })
  return <group position={[x, 2.15, side > 0 ? high.z - 0.5 : low.z + 0.5]} rotation={[0, side > 0 ? Math.PI : 0, 0]}><group ref={sway}>
    <mesh position={[0, 0.27, -0.02]} raycast={nothing}><torusGeometry args={[0.07, 0.014, 7, 16, 4.4]} /><meshStandardMaterial color="#8a8470" metalness={0.8} roughness={0.35} /></mesh>
    <group scale={[1, 1.08, 0.34]}>
      <mesh raycast={nothing}><sphereGeometry args={[0.24, 22, 16]} />{cloth}</mesh><FaceDrawing speaking={0} radius={0.244} /><group position={[0, 0.23, 0]} scale={0.5}><HeadCosmetic item={hat} /></group>
      {/* The rest of it, let down and creased */}
      <mesh position={[0, -0.6, 0]} scale={[1, 1.35, 0.42]} raycast={nothing}><capsuleGeometry args={[0.2, 0.2, 6, 16]} />{cloth}</mesh>
      {[-1, 1].map(arm => <group key={arm} position={[arm * 0.2, -0.36, 0]} rotation={[0, 0, arm * 0.14]}><mesh position={[0, -0.36, 0]} scale={[1, 1, 0.4]} raycast={nothing}><capsuleGeometry args={[0.055, 0.62, 4, 10]} />{cloth}</mesh><mesh position={[0, -0.74, 0]} scale={[1, 1.3, 0.4]} raycast={nothing}><sphereGeometry args={[0.08, 12, 10]} />{cloth}</mesh></group>)}
    </group>
  </group></group>
}

const EYES: [x: number, y: number, side: 1 | -1 | 0, size: number][] = [[0.24, 2.5, -1, 0.13], [0.44, 0.9, -1, 0.08], [0.5, 1.1, -1, 0.055], [0.7, 2.7, -1, 0.1], [0.3, 0.75, 1, 0.1], [0.56, 2.72, 1, 0.12], [0.62, 2.45, 1, 0.06], [0.86, 1.1, 1, 0.09], [0.86, 2.4, -1, 0.07], [0, 0.8, 0, 0.12], [0, 2.9, 0, 0.09]]
/** They were not there a moment ago. They blink one at a time. */
function Eyes() {
  const nodes = useRef<Array<Group | null>>([]), lids = useRef<Array<Mesh | null>>([]), eye = useMemo(() => new Vector3(), []), s = useMemo(() => ({ goal: new Quaternion(), was: new Quaternion() }), [])
  useFrame(({ camera, clock }, delta) => {
    camera.getWorldPosition(eye)
    nodes.current.forEach((node, i) => {
      if (!node) return
      s.was.copy(node.quaternion); node.lookAt(eye); s.goal.copy(node.quaternion); node.quaternion.copy(s.was).slerp(s.goal, 1 - Math.exp(-(3 + i % 4 * 2) * Math.min(delta, 0.05)))
      const beat = (clock.elapsedTime + i * 1.37) % (3.1 + i % 5 * 0.7), shut = beat < 0.2 ? Math.sin(beat / 0.2 * Math.PI) : 0, lid = lids.current[i]
      if (lid) lid.rotation.x = -1.15 + shut * 1.5
    })
  })
  return <>{EYES.map(([along, y, side, size], i) => {
    const place: [number, number, number] = side ? [low.x + along * LONG, y, side > 0 ? high.z - 0.24 : low.z + 0.24] : [high.x - 0.26, y, MID + (y > 2 ? 1.5 : -1.7)], facing = side ? side > 0 ? Math.PI : 0 : -Math.PI / 2
    return <group key={i} position={place}>
      <group ref={node => { nodes.current[i] = node }}><Eyeball radius={size} nerve={false} /></group>
      <group rotation={[0, facing, 0]}>
        <mesh position={[0, 0, -size * 0.2]} raycast={nothing}><torusGeometry args={[size * 1.02, size * 0.34, 9, 22]} /><meshStandardMaterial color="#7a1f1c" roughness={0.3} envMap={overhead()} /></mesh>
        <mesh ref={node => { lids.current[i] = node }} raycast={nothing}><sphereGeometry args={[size * 1.07, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#8c2a26" roughness={0.3} side={2} envMap={overhead()} /></mesh>
      </group>
    </group>
  })}</>
}

const PETALS = 11
/** The way in. It closes like something swallowing. */
function FleshDoor() {
  const petals = useRef<Array<Group | null>>([]), shut = useRef(0), was = useRef(false), { door } = FLESH, tall = door.height / 2, wide = door.width / 2
  useFrame(({ clock }, delta) => {
    const closed = !fleshDoor.gone, dt = Math.min(delta, 0.05)
    if (closed !== was.current) { was.current = closed; from({ x: door.x, y: 1.5, z: door.z }, () => { playThudSound(1); playChewSound(1) }) }
    // Shuts with a snap, opens like it would rather not
    shut.current = closed ? MathUtils.damp(shut.current, 1, 13, dt) : MathUtils.damp(shut.current, 0, 2.2, dt)
    const k = shut.current, squirm = Math.sin(clock.elapsedTime * 3.1) * 0.02
    petals.current.forEach((petal, i) => {
      if (!petal) return
      const a = (i + 0.5) / PETALS * Math.PI * 2, r = MathUtils.lerp(1.08, 0.46, k) + Math.sin(clock.elapsedTime * 2.3 + i * 2) * 0.012 * (1 + k)
      petal.position.set(door.x + (i % 2 ? 0.05 : -0.05), tall + Math.cos(a) * tall * r, door.z + Math.sin(a) * wide * r)
      petal.rotation.set(Math.atan2(Math.sin(a) * wide, Math.cos(a) * tall), 0, 0)
      petal.scale.set(MathUtils.lerp(0.1, 0.24, k), MathUtils.lerp(0.16, tall * 0.62, k) + squirm, MathUtils.lerp(0.36, 0.52, k))
    })
  })
  return <>{Array.from({ length: PETALS }, (_, i) => <group key={i} ref={node => { petals.current[i] = node }}>
    <mesh raycast={nothing}><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color={i % 3 ? '#8e2723' : '#a33a30'} roughness={0.24} envMap={overhead()} envMapIntensity={0.8} emissive="#3a0505" /></mesh>
  </group>)}</>
}

/** The room that is not on the drawings. Warm, wet, and breathing. */
export function FleshRoom() {
  const { flesh, bone } = useMemo(grow, []), map = useMemo(fleshSheet, []), clock = useMemo(() => ({ value: 0 }), [])
  const room = useRef<Group>(null), heart = useRef<Group>(null), beat = useRef({ at: 0, second: false }), ear = useMemo(() => new Vector3(), [])
  const ventricles = useMemo(() => { const g = new SphereGeometry(0.42, 34, 26), at = g.getAttribute('position'), p = new Vector3(); for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); const taper = 1 + p.y * 0.75; p.x *= taper; p.z *= taper * 0.8; p.y *= 1.3; p.x += p.y * 0.2; p.multiplyScalar(1 + lump(p.x * 5, p.y * 5, p.z * 5) * 0.14); at.setXYZ(i, p.x, p.y, p.z) } g.computeVertexNormals(); return g }, [])
  const breathe = useMemo(() => (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.breath = clock
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float breath;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += objectNormal * (sin(breath * 1.5 + position.x * 0.9 + position.z * 0.6) * 0.03 + sin(breath * 4.1 + position.y * 3.0 + position.z * 2.0) * 0.007) * smoothstep(0.02, 0.4, position.y);')
  }, [clock])
  useEffect(() => () => { flesh.dispose(); bone.dispose(); ventricles.dispose(); (map as Texture).dispose() }, [flesh, bone, ventricles, map])
  useFrame(({ camera, clock: time }) => {
    clock.value = time.elapsedTime
    camera.getWorldPosition(ear)
    const away = Math.hypot(ear.x - (high.x - 0.6), ear.z - MID), since = time.elapsedTime - beat.current.at
    if (heart.current) heart.current.scale.setScalar(1 + Math.exp(-since * 7) * 0.13)
    // Faster when there is somebody in it, and faster still when they cannot leave
    if (since > (beat.current.second ? fleshDoor.gone ? 0.85 : 0.42 : 0.24)) {
      beat.current.at = time.elapsedTime; beat.current.second = !beat.current.second
      if (away < 13) from({ x: high.x - 0.6, y: 1.9, z: MID, muffled: ear.x < low.x - 0.2 }, () => playHeartSound(Math.max(0, 1 - away / 13) * (beat.current.second ? 0.9 : 0.6)))
    }
    // Past the fog there is nothing to see of it
    if (room.current) room.current.visible = Math.hypot(ear.x - (low.x + high.x) / 2, ear.z - MID) < 26
  })
  return <group ref={room} name="flesh-room">
    <mesh geometry={flesh} raycast={nothing}><meshStandardMaterial map={map} bumpMap={map} bumpScale={2.6} roughness={0.34} metalness={0} envMap={overhead()} envMapIntensity={0.75} emissive="#5c0c08" emissiveIntensity={0.42} onBeforeCompile={breathe} customProgramCacheKey={() => 'breathing-flesh'} /></mesh>
    <mesh geometry={bone} raycast={nothing}><meshStandardMaterial color="#cdb692" roughness={0.42} envMap={overhead()} envMapIntensity={0.4} emissive="#3a0c06" emissiveIntensity={0.5} /></mesh>
    <group position={[high.x - 0.62, 1.95, MID]}><group ref={heart}>
      <mesh geometry={ventricles} rotation={[0, 0, 0.3]} raycast={nothing}><meshStandardMaterial map={map} color="#ff8a7a" roughness={0.18} envMap={overhead()} emissive="#a01208" emissiveIntensity={0.55} /></mesh>
      {[[-0.2, 0.5, 0.3], [0.16, 0.62, -0.2], [0.3, 0.4, 0.5], [-0.05, 0.6, 0]].map(([z, y, lean], i) => <mesh key={i} position={[0.05, y, z]} rotation={[lean, 0, -0.4 - i * 0.12]} raycast={nothing}><cylinderGeometry args={[0.07, 0.1, 0.75, 12]} /><meshStandardMaterial color={i % 2 ? '#6a2348' : '#a3332c'} roughness={0.2} envMap={overhead()} /></mesh>)}
    </group></group>
    <Eyes />
    <OldSkin x={low.x + LONG * 0.34} side={-1} color="#39ff14" hat="party" /><OldSkin x={low.x + LONG * 0.6} side={-1} color="#ff8800" hat="cowboy" /><OldSkin x={low.x + LONG * 0.46} side={1} color="#c78bff" hat="propeller" />
    <Text font={FONTS.marker} position={[low.x + LONG * 0.42, 2.72, low.z + 0.72]} rotation={[0.16, 0, 0.03]} fontSize={0.17} color="#f0dcc0" anchorX="center" raycast={nothing}>{'my outfits.\ndo NOT touch'}</Text>
    <Text font={FONTS.marker} position={[low.x + LONG * 0.745, 1.3, high.z - 0.62]} rotation={[0, Math.PI, 0.05]} fontSize={0.2} color="#f0dcc0" anchorX="center" raycast={nothing}>{'nice of you\nto come in'}</Text>
    <FleshDoor />
  </group>
}
