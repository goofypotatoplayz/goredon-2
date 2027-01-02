import { useContext, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, Color, DoubleSide, EquirectangularReflectionMapping, FrontSide, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, Vector3, type BufferGeometry, type DirectionalLight, type Fog, type Group, type Material, type PerspectiveCamera } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { colossal } from '@/lib/colossal'
import { BOARD, HALF, PITCH, PLANS, STUDS, TINTS, type BrickKind } from '@/lib/colossalBricks'
import { brickShape, machineShape, playroom, stud } from '@/lib/colossalModels'
import { BUTTONS, COLOUR_BUTTON, GROW, LIP, MACHINE, PIECES, ROOM, SHRINK } from '@/lib/colossalRoom'
import { roomScale, stains } from '@/lib/colossalStains'
import { ruin, RUINS } from '@/lib/ruin'
import { FONTS, Text } from './GameText'
import { TouchContext, type Touchable } from './VRLobbyBoard'

/** THE BEDROOM, as it looks: seven in the evening, 1986, the sun going down behind a video shop, and a board with a lot of studs on it */
const nothing = () => {}
export const SKY = '#c9826f', /** And what there is behind everything in somebody's stomach */ INSIDE = '#041238'
const sheet = (w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; return map }
let light: CanvasTexture | null = null, oak: CanvasTexture | null = null
/** What there is to see in anything shiny: a dim ceiling, a big orange window, two tubes of neon, and a warm floor */
export const daylight = () => light ??= Object.assign(sheet(256, 128, pen => {
  const g = pen.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#c2ad90'); g.addColorStop(0.42, '#a5876a'); g.addColorStop(0.56, '#7a5540'); g.addColorStop(1, '#5a3a26'); pen.fillStyle = g; pen.fillRect(0, 0, 256, 128); pen.filter = 'blur(2px)'
  pen.fillStyle = '#ffd9a8'; pen.fillRect(38, 30, 52, 30); pen.fillStyle = '#7a4a2a'; pen.fillRect(55, 30, 2, 30); pen.fillRect(72, 30, 2, 30); pen.fillStyle = '#ff7cc8'; pen.fillRect(120, 8, 3, 30); pen.fillStyle = '#7be6ff'; pen.fillRect(6, 8, 3, 30); pen.fillStyle = '#5b2f5e'; pen.fillRect(104, 40, 34, 26)
}), { mapping: EquirectangularReflectionMapping })
/** Four boards across, all of them from a different tree */
const planks = () => oak ??= Object.assign(sheet(512, 512, pen => {
  let n = 5; const luck = () => (n = n * 16807 % 2147483647) / 2147483647; for (let row = 0; row < 4; row++) for (let k = 0; k < 2; k++) {
    const x = (k * 256 + row * 97) % 512, y = row * 128, l = 58 + luck() * 9; for (const at of [x, x - 512]) { pen.save(); pen.beginPath(); pen.rect(at, y, 256, 128); pen.clip(); pen.fillStyle = `hsl(${31 + luck() * 4} 42% ${l}%)`; pen.fillRect(at, y, 256, 128); for (let i = 0; i < 46; i++) { const line = y + luck() * 128; pen.strokeStyle = `hsla(26, 45%, ${28 + luck() * 22}%, ${0.05 + luck() * 0.12})`; pen.lineWidth = 0.6 + luck() * 2; pen.beginPath(); pen.moveTo(at, line); pen.bezierCurveTo(at + 80, line + luck() * 10 - 5, at + 170, line + luck() * 12 - 6, at + 256, line + luck() * 6 - 3); pen.stroke() } pen.restore(); pen.fillStyle = 'rgba(60,36,16,0.55)'; pen.fillRect(at, y, 1.6, 128) }
    pen.fillStyle = 'rgba(60,36,16,0.5)'; pen.fillRect(0, y, 512, 1.6)
  }
}), { wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 8 })
/** The state of the place. The dirt is the room's, so it grows and shrinks along with it. */
const aged = <M extends Material>(m: M) => ruin(m, RUINS.colossal, roomScale), age = (m: Material | null) => { if (m) aged(m) }
const shapes = new Map<BrickKind, BufferGeometry>()
export const shapeOf = (kind: BrickKind) => { let s = shapes.get(kind); if (!s) shapes.set(kind, s = brickShape(kind)); return s }
export const plastic = (more: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}) => new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0, envMap: daylight(), envMapIntensity: 0.55, ...more })

/** The colour the next one comes out in */
export const machine = { tint: 0 }
export interface Knob { id: string; at: Vector3; text: string; press: () => void; /** Only for people this size */ tiny: boolean; pushed: number }
/** Everything in here with a button on it. In room metres, for anybody pointing at one from across it. */
export const knobs = new Map<string, Knob>()
const FACE = MACHINE.hx + 0.03
const onMachine = (x: number, y: number) => new Vector3(MACHINE.x + FACE, y, MACHINE.z - x)
/** One button: a fingertip in a headset, or F from anywhere it can be seen. `units` is how long a metre is where the finger is. */
export function Press({ id, at, text, tiny = false, size, units = 1, press, children }: { id: string; at: Vector3; text: string; tiny?: boolean; size: number; units?: number; press: () => void; children: (cap: RefObject<Group | null>) => ReactNode }) {
  const touch = useRef<Group>(null), cap = useRef<Group>(null), all = useContext(TouchContext), go = useRef(press); useEffect(() => { go.current = press })
  useEffect(() => { const knob: Knob = { id, at, text, tiny, pushed: 0, press: () => { knob.pushed = 1; go.current() } }, t: Touchable = { group: touch, width: size / units, height: size / units, press: () => { if (colossal.tiny === tiny) knob.press() } }; knobs.set(id, knob); all.add(t); return () => { knobs.delete(id); all.delete(t) } }, [all, at, id, size, text, tiny, units])
  useFrame((_, dt) => { const k = knobs.get(id); if (!k || !cap.current) return; k.pushed = Math.max(0, k.pushed - dt * 4); cap.current.position.z = -0.014 * Math.sin(k.pushed * Math.PI) })
  return <><group ref={touch} scale={units} />{children(cap)}</>
}
function Machine({ onMake }: { onMake: (kind: BrickKind) => void }) {
  const parts = useMemo(machineShape, []), skin = useMemo(() => plastic({ roughness: 0.38 }), []), tints = useMemo(() => TINTS.map(t => plastic({ color: t })), []), minis = useRef<Array<Mesh | null>>([]), pot = useRef<Mesh>(null), shown = useRef(-1)
  useFrame(({ clock }) => { minis.current.forEach((m, i) => { if (m) m.rotation.y = 0.6 + Math.sin(clock.elapsedTime * 0.7 + i) * 0.5 }); if (shown.current === machine.tint) return; shown.current = machine.tint; for (const m of [...minis.current, pot.current]) if (m) m.material = tints[machine.tint] })
  return <group position={[MACHINE.x, 0, MACHINE.z]} rotation={[0, MACHINE.yaw, 0]} name="brick-machine">
    <mesh geometry={parts.solid} material={skin} castShadow receiveShadow raycast={nothing} /><mesh geometry={parts.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    <mesh geometry={parts.dome} position={[0, MACHINE.top, 0]} raycast={nothing}><meshStandardMaterial color="#e8f4fa" transparent opacity={0.2} roughness={0.04} envMap={daylight()} envMapIntensity={1.4} depthWrite={false} /></mesh>
    <Text raycast={nothing} font={FONTS.stencil} position={[0, 0.565, FACE - 0.01]} fontSize={0.062} color="#b01418" anchorX="center" anchorY="middle">BRICKS. NO REFUNDS</Text>
    {BUTTONS.map(({ kind, x, y }, i) => <group key={kind} position={[x, y, FACE]}><Press id={`make-${kind}`} at={onMachine(x, y)} size={0.16} text={`for a ${PLANS[kind].name.toLowerCase()}`} press={() => onMake(kind)}>{cap => <group ref={cap}>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.06, 0.062, 0.02, 30]} /><meshStandardMaterial color="#f7f4ec" roughness={0.3} envMap={daylight()} envMapIntensity={0.5} /></mesh>
      <mesh ref={m => { minis.current[i] = m }} geometry={shapeOf(kind)} position={[0, 0.006, 0.042]} rotation={[0.32, 0.6, 0]} scale={0.084 / Math.max(PLANS[kind].wide * PITCH, PLANS[kind].tall * 0.096 * 1.15, PLANS[kind].deep * PITCH * 0.9)} castShadow raycast={nothing} />
      <Text raycast={nothing} position={[0, -0.089, -0.012]} fontSize={0.026} color="#fff6d8" anchorX="center" anchorY="middle">{PLANS[kind].name.toUpperCase()}</Text></group>}</Press></group>)}
    <group position={[COLOUR_BUTTON.x, COLOUR_BUTTON.y, FACE]}><Press id="colour" at={onMachine(COLOUR_BUTTON.x, COLOUR_BUTTON.y)} size={0.16} text="for the next colour" press={() => { machine.tint = (machine.tint + 1) % TINTS.length }}>{cap => <group ref={cap}>
      <mesh ref={pot} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.058, 0.062, 0.036, 30]} /></mesh><Text raycast={nothing} position={[0, -0.089, -0.012]} fontSize={0.026} color="#fff6d8" anchorX="center" anchorY="middle">COLOUR</Text></group>}</Press></group>
  </group>
}
/** Two of them, and they do the same thing to people in opposite directions */
function Sizers({ onShrink, onGrow }: { onShrink: () => void; onGrow: () => void }) {
  const shrink = useMemo(() => new Vector3(SHRINK.x, SHRINK.top + 0.05, SHRINK.z), []), grow = useMemo(() => new Vector3(GROW.x, BOARD + GROW.top + 0.008, GROW.z), [])
  return <>
    <group position={[SHRINK.x, 0, SHRINK.z]} name="shrink">
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow raycast={nothing}><cylinderGeometry args={[0.24, 0.26, 0.04, 40]} /><meshStandardMaterial color="#26292b" roughness={0.6} /></mesh>
      <mesh position={[0, SHRINK.top / 2, 0]} castShadow receiveShadow raycast={nothing}><cylinderGeometry args={[0.15, 0.19, SHRINK.top - 0.03, 40]} /><meshStandardMaterial color="#f2efe8" roughness={0.35} envMap={daylight()} envMapIntensity={0.5} /></mesh>
      <mesh position={[0, SHRINK.top - 0.02, 0]} raycast={nothing}><cylinderGeometry args={[0.185, 0.185, 0.04, 40]} /><meshStandardMaterial color="#f5cd2f" roughness={0.4} /></mesh>
      <group position={[0, SHRINK.top + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><Press id="shrink" at={shrink} size={0.26} text="to be a tenth of the size" press={onShrink}>{cap => <group ref={cap}><mesh rotation={[Math.PI / 2, 0, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.11, 0.12, 0.06, 40]} /><meshStandardMaterial color="#c4281c" emissive="#c4281c" emissiveIntensity={0.25} roughness={0.22} envMap={daylight()} envMapIntensity={0.7} /></mesh></group>}</Press></group>
      {[0, Math.PI * 1.5].map(a => <group key={a} rotation={[0, a, 0]}><Text raycast={nothing} font={FONTS.stencil} position={[0, 0.62, 0.178]} fontSize={0.082} color="#c4281c" anchorX="center" anchorY="middle">SHRINK</Text><Text raycast={nothing} position={[0, 0.545, 0.182]} fontSize={0.026} color="#26292b" anchorX="center" anchorY="middle">HANDS WASHED FIRST</Text></group>)}
    </group>
    <group position={[GROW.x, BOARD, GROW.z]} name="grow">
      <mesh position={[0, GROW.top / 2, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.02, 0.028, GROW.top, 24]} /><meshStandardMaterial color="#f2efe8" roughness={0.35} /></mesh>
      <group position={[0, GROW.top + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}><Press id="grow" at={grow} tiny size={0.05} units={0.1} text="to be your proper size" press={onGrow}>{cap => <group ref={cap} scale={0.2}><mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.09, 0.1, 0.05, 30]} /><meshStandardMaterial color="#3fae52" emissive="#3fae52" emissiveIntensity={0.4} roughness={0.25} /></mesh></group>}</Press></group>
      {[Math.PI, Math.PI * 1.25, Math.PI * 1.5].map(a => <Text key={a} raycast={nothing} font={FONTS.stencil} position={[Math.sin(a) * 0.029, GROW.top * 0.62, Math.cos(a) * 0.029]} rotation={[0, a, 0]} fontSize={0.015} color="#287f46" anchorX="center" anchorY="middle">GROW</Text>)}
    </group>
  </>
}
const RULES = PIECES.find(p => p.what === 'rules')!
/** What there is to know, on a board, for people who cannot see a keyboard */
function Rules() {
  return <group position={[RULES.x, 0, RULES.z]} rotation={[0, RULES.yaw!, 0]} name="rules">
    {[-0.3, 0.3].map(x => <mesh key={x} position={[x, 0.45, -0.045]} rotation={[0.045, 0, 0]} castShadow raycast={nothing}><boxGeometry args={[0.035, 0.9, 0.035]} /><meshStandardMaterial color="#c79a63" roughness={0.6} /></mesh>)}
    <mesh position={[0, 0.95, 0]} castShadow receiveShadow raycast={nothing}><boxGeometry args={[0.86, 0.74, 0.025]} /><meshStandardMaterial color="#26302e" roughness={0.85} /></mesh>
    <mesh position={[0, 0.95, -0.002]} raycast={nothing}><boxGeometry args={[0.92, 0.8, 0.018]} /><meshStandardMaterial color="#c79a63" roughness={0.6} /></mesh>
    <Text raycast={nothing} font={FONTS.stencil} position={[0, 1.24, 0.016]} fontSize={0.066} color="#fff6d8" anchorX="center" anchorY="middle">HOUSE RULES</Text>
    <Text raycast={nothing} position={[-0.38, 1.185, 0.016]} fontSize={0.0262} lineHeight={1.3} maxWidth={0.77} color="#f2efe8" anchorX="left" anchorY="top">{'Grip a brick to hold it. Let go over a stud.\nGrip one that is on, and pull, and it comes off.\nBoth triggers, both grips and a swing: off comes the lot.\nAnything with a lever: grip the lever.\nGrip a car to pick it up. Let go to throw it.\nGrip somebody small. Swing and let go, and they fly.\nOr hold them up to your mouth. Or pull bits off.\nBoth grips for three seconds is a squeeze.\nBricks and cars can be eaten as well. They will come back.\nThe red box does robots. They only shoot small people.\nSmall people: giants can be climbed. Hold on.\nKnives and guns are on the racks. Eight stabs is a way in.\nLeft stick drives, right is up and down, trigger fires.\nTop button, sat in anything: the radio.\nBeing eaten: get hold of the teeth, and pull.\nBricks left on the floor for half a minute are gone.\nDo not lie down in front of the hoover.'}</Text>
  </group>
}
export function ColossalRoom({ onMake, onShrink, onGrow, children }: { onMake: (kind: BrickKind) => void; onShrink: () => void; onGrow: () => void; children?: ReactNode }) {
  const { scene, camera } = useThree(), sun = useRef<DirectionalLight>(null), aim = useMemo(() => new Object3D(), []), was = useRef(0), room = useRef<Group>(null), parts = useMemo(playroom, [])
  const board = useMemo(() => new RoundedBoxGeometry(HALF * 2, BOARD, HALF * 2, 2, 0.01), []), lip = useMemo(() => new RoundedBoxGeometry((HALF + LIP) * 2, BOARD / 2, (HALF + LIP) * 2, 2, 0.008), [])
  const studs = useMemo(() => { const mesh = new InstancedMesh(stud(9), aged(stains.soak(new MeshStandardMaterial({ color: '#3f9b46', roughness: 0.3, envMap: daylight(), envMapIntensity: 0.45 }), 'board')), STUDS * STUDS), at = new Matrix4(); for (let i = 0; i < STUDS; i++) for (let j = 0; j < STUDS; j++) mesh.setMatrixAt(i * STUDS + j, at.makeTranslation((i + 0.5) * PITCH - HALF, BOARD - 0.0005, (j + 0.5) * PITCH - HALF)); mesh.receiveShadow = true; mesh.raycast = nothing; mesh.frustumCulled = false; return mesh }, [])
  const floor = useMemo(() => { const map = planks(); map.repeat.set(ROOM.x * 2 / 2.2, ROOM.z * 2 / 0.9); return map }, [])
  useEffect(() => {
    const fog = scene.fog as Fog | null, back = scene.background as Color | null, before = fog && { near: fog.near, far: fog.far, colour: fog.color.getHex() }, old = back?.getHex(), cam = camera as PerspectiveCamera, far = cam.far
    if (fog) fog.color.set(SKY); back?.set(SKY)
    return () => { if (fog && before) { fog.near = before.near; fog.far = before.far; fog.color.setHex(before.colour) } if (back && old !== undefined) back.setHex(old); cam.far = far; cam.updateProjectionMatrix(); studs.geometry.dispose(); studs.dispose() }
  }, [scene, camera, studs])
  // ---- The same afternoon, whatever size anybody is
  useFrame(() => {
    // None of this can be seen from inside of anybody. The sun stays where it is, or everything made of anything has to be worked out again.
    const out = !colossal.gut; if (room.current) room.current.visible = out; if (sun.current) { sun.current.intensity = out ? 3.1 : 0 }
    const { K } = colossal, how = out ? K : -1; if (was.current === how) return; was.current = how; const s = sun.current, cam = camera as PerspectiveCamera, fog = scene.fog as Fog | null, tone = out ? SKY : INSIDE
    if (fog) { fog.near = out ? 11 * K : 5; fog.far = out ? 46 * K : 42; fog.color.set(tone) } (scene.background as Color | null)?.set(tone); cam.far = K > 1 ? 330 : 160; cam.updateProjectionMatrix()
    if (s) { const c = s.shadow.camera; c.left = c.bottom = -4.7 * K; c.right = c.top = 4.7 * K; c.near = 0.5 * K; c.far = 18 * K; c.updateProjectionMatrix(); s.shadow.normalBias = 0.012 * K; s.shadow.bias = -0.0006 }
  })
  return <group name="playroom">
    <primitive object={aim} /><directionalLight ref={sun} target={aim} position={[2.2, 4.1, -8.4]} intensity={3.1} color="#ffb876" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
    <group ref={room}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={nothing}><planeGeometry args={[ROOM.x * 2, ROOM.z * 2]} /><meshStandardMaterial ref={m => { if (m) age(stains.soak(m, 'floor')) }} map={floor} color="#c08a62" roughness={0.5} envMap={daylight()} envMapIntensity={0.28} /></mesh>
    <mesh geometry={parts.paint} castShadow receiveShadow raycast={nothing}><meshStandardMaterial ref={age} vertexColors roughness={0.82} shadowSide={FrontSide} /></mesh>
    <mesh geometry={parts.wood} castShadow receiveShadow raycast={nothing}><meshStandardMaterial ref={age} vertexColors roughness={0.55} envMap={daylight()} envMapIntensity={0.25} shadowSide={FrontSide} /></mesh>
    <mesh geometry={parts.leaf} castShadow receiveShadow raycast={nothing}><meshStandardMaterial vertexColors roughness={0.5} side={DoubleSide} envMap={daylight()} envMapIntensity={0.3} /></mesh>
    <mesh geometry={parts.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} fog={false} /></mesh>
    <mesh geometry={lip} position={[0, BOARD / 4, 0]} receiveShadow castShadow raycast={nothing}><meshStandardMaterial ref={age} color="#c79a63" roughness={0.5} /></mesh>
    <mesh geometry={board} position={[0, BOARD / 2, 0]} receiveShadow castShadow raycast={nothing}><meshStandardMaterial ref={m => { if (m) age(stains.soak(m, 'board')) }} color="#38913f" roughness={0.34} envMap={daylight()} envMapIntensity={0.4} /></mesh>
    <primitive object={studs} />
    <Machine onMake={onMake} /><Sizers onShrink={onShrink} onGrow={onGrow} /><Rules />{children}
    </group>
  </group>
}
