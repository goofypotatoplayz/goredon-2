import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type Group } from 'three'
import { colossal } from '@/lib/colossal'
import { PITCH, PLANS, RISE, WORKING, works, type Brick, type BrickKind, type WorkKind } from '@/lib/colossalBricks'
import { workShapes, workshopShape, type WorkPart } from '@/lib/colossalModels'
import { WORK_BUTTONS, WORKSHOP } from '@/lib/colossalRoom'
import { bits, DECK, deckTilt, footOf, HOIST, levers, SPRING, springTilt } from '@/lib/colossalWorks'
import { playMotorSound } from '@/lib/gameSounds'
import { FONTS, Text } from './GameText'
import { daylight, plastic, Press, shapeOf } from './ColossalRoom'

/** EVERYTHING THAT TURNS, on the bricks that do. The frames are bricks like any other (components/ColossalBits.tsx); this is what is bolted to them. */
const nothing = () => {}, MOST = 48, UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), one = new Vector3(1, 1, 1)
const foot = new Vector3(), at = new Vector3(), to = new Vector3(), size = new Vector3(), turn = new Quaternion(), q = new Quaternion(), here = new Matrix4(), full = new Matrix4()
/** Links in each chain, and how many of each thing one of them has */
const LINKS = 11, MANY: Partial<Record<WorkPart, Partial<Record<WorkKind, number>>>> = { cog: { drawbridge: 2, gate: 2 }, link: { drawbridge: LINKS * 2 }, arm: { lift: HOIST.stages * 4 }, handle: { drawbridge: 2, gate: 2, lift: 2, turntable: 1, springboard: 1 } }
/** Where the nth of something is on one of them that has got that far, in its own terms: left in `at`, `turn` and `size` */
function pose(kind: WorkKind, part: WorkPart, n: number, k: number, on: number) {
  turn.identity(); size.copy(one); at.set(0, 0, 0)
  if (part === 'mover') { const bit = bits(kind, k); at.set(...bit.at); if (bit.spin) turn.setFromAxisAngle(UP, bit.spin); if (bit.tilt) turn.setFromAxisAngle(RIGHT, -bit.tilt) }
  else if (part === 'handle') { const l = levers(kind, k)[n]; at.set(...l.at); if (l.back) turn.setFromAxisAngle(UP, Math.PI); turn.multiply(q.setFromAxisAngle(RIGHT, 0.95 + (0.5 - on) * 1.1)) }
  else if (part === 'cog') { const s = n ? 1 : -1; if (kind === 'gate') at.set(s * (PITCH * 3 + 0.012), RISE * 4.6, 0); else at.set(s * (PITCH * 3 + 0.014), RISE * 3.3, 0.034); turn.setFromAxisAngle(RIGHT, k * (kind === 'gate' ? 11 : -9)) }
  else if (part === 'link') {
    // From the ring on the tower to the ring on the deck, hanging as much as there is chain to spare
    const side = n < LINKS ? -1 : 1, i = n % LINKS, t = deckTilt(k), far = DECK.long * DECK.hold, x = side * (DECK.wide / 2 - 0.012), y0 = DECK.eye, z0 = PITCH + 0.026, y1 = DECK.y + Math.sin(t) * far + Math.cos(t) * 0.022, z1 = DECK.z + Math.cos(t) * far - Math.sin(t) * -0.022, sag = 0.02 + 0.05 * Math.sin(Math.min(1, t / 1.4) * Math.PI) * 0.8, f = (i + 0.5) / LINKS, hang = (v: number) => -sag * 4 * v * (1 - v)
    at.set(x, y0 + (y1 - y0) * f + hang(f), z0 + (z1 - z0) * f); to.set(0, (y1 - y0) / LINKS + hang(f + 0.5 / LINKS) - hang(f - 0.5 / LINKS), (z1 - z0) / LINKS); const long = to.length(); turn.setFromUnitVectors(UP, to.divideScalar(Math.max(1e-6, long))); if (i % 2) turn.multiply(q.setFromAxisAngle(UP, Math.PI / 2)); size.y = Math.max(0.55, long / 0.0155)
  } else if (part === 'arm') {
    // Scissors, three pairs high on both sides, folded up into nothing at the bottom
    const each = Math.max(0.004, k * HOIST.rise / HOIST.stages), lean = Math.asin(Math.min(1, each / (HOIST.arm - 0.014))), stage = n >> 2, side = n & 1 ? 1 : -1, way = n & 2 ? 1 : -1; at.set(side * (0.118 + way * 0.0045), HOIST.rest + (stage + 0.5) * each, 0); turn.setFromAxisAngle(RIGHT, way * (Math.PI / 2 - lean))
  } else if (part === 'coil') { const high = SPRING.y - 0.05 + Math.sin(springTilt(k)) * 0.12; at.set(0, 0.052, SPRING.z + 0.13); turn.setFromAxisAngle(RIGHT, -springTilt(k) * 0.35); size.y = Math.max(0.008, high) }
}
export function ColossalWorks() {
  const sets = useMemo(() => { const skin = plastic({ roughness: 0.42, metalness: 0.12 }); return WORKING.map(kind => Object.entries(workShapes(kind)).map(([part, shape]) => { const each = MANY[part as WorkPart]?.[kind] ?? 1, mesh = new InstancedMesh(shape as BufferGeometry, skin, MOST * each); mesh.count = 0; mesh.visible = false; mesh.castShadow = part !== 'link'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.raycast = nothing; mesh.name = `works-${kind}-${part}`; return { part: part as WorkPart, each, mesh } })) }, []), ease = useRef(new Map<string, number>()), hum = useRef(0)
  useEffect(() => () => { for (const set of sets) for (const { mesh } of set) { mesh.geometry.dispose(); mesh.dispose() } }, [sets])
  useFrame((_, dt) => {
    const byKind = new Map<WorkKind, Brick[]>(); let loud: Brick | null = null; for (const b of colossal.bricks.all.values()) if (works(b.kind) && b.gear) { const list = byKind.get(b.kind) ?? []; if (!list.length) byKind.set(b.kind, list); if (list.length < MOST) list.push(b); if (b.set && Math.abs(b.gear.v) > 0.05 && b.kind !== 'springboard') loud = b }
    WORKING.forEach((kind, i) => {
      const list = byKind.get(kind); for (const { part, each, mesh } of sets[i]) {
        mesh.count = (list?.length ?? 0) * each; mesh.visible = mesh.count > 0; if (!list) continue; let n = 0
        for (const b of list) { const g = b.gear!; footOf(b, foot); if (b.lean) foot.add(b.lean.by); here.compose(foot, b.turn, one); let on = ease.current.get(b.id) ?? g.to; if (part === 'handle') { on += (g.to - on) * Math.min(1, dt * 14); ease.current.set(b.id, on) } for (let m = 0; m < each; m++) { pose(kind, part, m, g.k, on); mesh.setMatrixAt(n++, full.compose(at, turn, size).premultiply(here)) } } mesh.instanceMatrix.needsUpdate = true
      }
    })
    if (ease.current.size > 200) ease.current.clear()
    if (loud && (hum.current -= dt) <= 0) { hum.current = 0.23; motorHum(loud.at, playMotorSound) }
  })
  return <group name="works">{sets.flat().map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)}</group>
}
/** Filled in by whoever knows where the ears are */
let motorHum = (_at: Vector3, _sound: (volume: number) => void) => {}
export const hearMotors = (how: typeof motorHum) => { motorHum = how; return () => { motorHum = () => {} } }

const FACE = WORKSHOP.hx + 0.03, onFront = (x: number, y: number) => new Vector3(WORKSHOP.x + FACE, y, WORKSHOP.z - x)
/** Where they come out. It never stops, and it has never once been asked to. */
export function Workshop({ onMake, tint }: { onMake: (kind: BrickKind) => void; tint: () => string }) {
  const parts = useMemo(workshopShape, []), skin = useMemo(() => plastic({ roughness: 0.45, metalness: 0.15 }), []), white = useMemo(() => plastic(), []), models = useMemo(() => WORKING.map(kind => workShapes(kind)), []), wheels = useRef<Array<Mesh | null>>([]), minis = useRef<Array<Group | null>>([])
  useFrame(({ clock }, dt) => { const t = clock.elapsedTime; if (wheels.current[0]) wheels.current[0].rotation.x += dt * 0.55; if (wheels.current[1]) wheels.current[1].rotation.x -= dt * 0.55 * 18 / 11; white.color.set(tint()); minis.current.forEach((m, i) => { if (!m) return; m.rotation.y = 0.55 + Math.sin(t * 0.7 + i) * 0.45; const mover = m.getObjectByName('mover'); if (!mover) return; const k = (Math.sin(t * 0.9 + i * 1.7) + 1) / 2; pose(WORKING[i], 'mover', 0, WORKING[i] === 'turntable' ? t * 0.2 % 1 : WORKING[i] === 'lift' ? k * 0.3 : k, 0); mover.position.copy(at); mover.quaternion.copy(turn) }) })
  return <group position={[WORKSHOP.x, 0, WORKSHOP.z]} rotation={[0, WORKSHOP.yaw, 0]} name="workshop-machine">
    <mesh geometry={parts.solid} material={skin} castShadow receiveShadow raycast={nothing} /><mesh geometry={parts.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    <mesh ref={m => { wheels.current[0] = m }} geometry={parts.big} material={skin} position={[-0.42, WORKSHOP.top + 0.17, 0.02]} rotation={[0, 0, 0]} castShadow raycast={nothing} /><mesh ref={m => { wheels.current[1] = m }} geometry={parts.small} material={skin} position={[-0.42, WORKSHOP.top + 0.09, 0.27]} castShadow raycast={nothing} />
    {(['MOVING\nPARTS', 'MIND\nTHEM'] as const).map((words, i) => <Text key={words} raycast={nothing} font={FONTS.stencil} position={[i ? 0.5 : -0.5, 0.3, FACE - 0.01]} fontSize={0.1} lineHeight={1} textAlign="center" color="#23282b" anchorX="center" anchorY="middle">{words}</Text>)}
    {WORK_BUTTONS.map(({ kind, x, y }, i) => { const p = PLANS[kind], tall = kind === 'lift' ? 4 : p.tall, scale = 0.092 / Math.max(p.wide * PITCH, p.deep * PITCH * 0.75, tall * RISE * 1.1); return <group key={kind} position={[x, y, FACE]}><Press id={`make-${kind}`} at={onFront(x, y)} size={0.17} text={`for a ${p.name.toLowerCase()}`} press={() => onMake(kind)}>{cap => <group ref={cap}>
      <mesh rotation={[Math.PI / 2, Math.PI / 6, 0]} raycast={nothing}><cylinderGeometry args={[0.064, 0.066, 0.02, 6]} /><meshStandardMaterial color="#f7f4ec" roughness={0.3} envMap={daylight()} envMapIntensity={0.5} /></mesh>
      <group ref={m => { minis.current[i] = m }} position={[0, -tall * RISE * scale * 0.45, 0.046]} rotation={[0.3, 0.55, 0]} scale={scale}><mesh geometry={shapeOf(kind)} material={white} position={[0, p.tall * RISE / 2, 0]} raycast={nothing} /><mesh geometry={models[i].fittings} material={skin} raycast={nothing} /><mesh name="mover" geometry={models[i].mover} material={skin} raycast={nothing} /></group>
      <Text raycast={nothing} position={[0, -0.092, -0.012]} fontSize={0.025} color="#ffe2a8" anchorX="center" anchorY="middle">{p.name.toUpperCase()}</Text></group>}</Press></group> })}
  </group>
}
