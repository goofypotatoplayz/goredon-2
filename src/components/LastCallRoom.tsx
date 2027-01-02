import { ruined, RUINS } from '@/lib/ruin'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, Color, DoubleSide, Fog, LatheGeometry, MathUtils, Matrix4, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector2, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial, PointLight, SpotLight } from 'three'
import { Kit } from '@/lib/cargoKit'
import { CHAIRS, CUPS, guestOf, lastTwo, pointedAt, ROOM, seatRing, seatSpot, TABLE, tableRadius } from '@/lib/lastCall'
import { table } from '@/lib/lastCallTable'

const nothing = () => {}
/** The same splinters every time */
const rolls = (seed: number) => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }

function boards(size: number, across: number, tones: readonly string[], draw?: (pen: CanvasRenderingContext2D, roll: () => number) => void) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size
  const pen = canvas.getContext('2d')!, roll = rolls(911), wide = size / across
  for (let i = 0; i < across; i++) {
    pen.fillStyle = tones[Math.floor(roll() * tones.length)]; pen.fillRect(0, i * wide, size, wide)
    for (let k = 0; k < 46; k++) { const y = i * wide + roll() * wide, sway = (roll() - 0.5) * 9; pen.strokeStyle = roll() < 0.7 ? `rgba(12,6,3,${0.05 + roll() * 0.2})` : `rgba(214,160,104,${0.03 + roll() * 0.07})`; pen.lineWidth = 0.6 + roll() * 1.8; pen.beginPath(); pen.moveTo(0, y); pen.bezierCurveTo(size * 0.3, y + sway, size * 0.6, y - sway, size, y + sway * 0.4); pen.stroke() }
    pen.fillStyle = 'rgba(4,2,1,0.85)'; pen.fillRect(0, i * wide - 1.6, size, 3.2)
  }
  draw?.(pen, roll)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return map
}
/** A long time of people putting glasses down on it, and a few other things */
const tableTop = () => boards(1024, 9, ['#4c2b18', '#54301b', '#442514', '#5b3620', '#4a2a19'], (pen, roll) => {
  for (let i = 0; i < 15; i++) { const x = 140 + roll() * 740, y = 140 + roll() * 740, r = 24 + roll() * 14; pen.strokeStyle = `rgba(20,8,4,${0.22 + roll() * 0.3})`; pen.lineWidth = 3 + roll() * 4; pen.beginPath(); pen.arc(x, y, r, roll() * 2, 4 + roll() * 2.3); pen.stroke() }
  for (let i = 0; i < 9; i++) { const x = 150 + roll() * 720, y = 150 + roll() * 720, r = 30 + roll() * 85, stain = pen.createRadialGradient(x, y, 2, x, y, r); stain.addColorStop(0, `rgba(28,6,8,${0.3 + roll() * 0.3})`); stain.addColorStop(0.8, 'rgba(28,6,8,0.22)'); stain.addColorStop(1, 'rgba(28,6,8,0)'); pen.fillStyle = stain; pen.fillRect(x - r, y - r, r * 2, r * 2) }
  // Four at a time, and close together. Somebody was not ready to leave.
  for (const [x, y, a] of [[250, 330, 0.5], [760, 640, -0.8], [540, 850, 1.4]] as const) for (let k = 0; k < 4; k++) { pen.save(); pen.translate(x, y); pen.rotate(a); pen.strokeStyle = 'rgba(190,140,92,0.45)'; pen.lineWidth = 2.4; pen.beginPath(); pen.moveTo(k * 13, roll() * 9); pen.quadraticCurveTo(k * 13 + 5, 55, k * 13 - 3 + roll() * 6, 96 + roll() * 34); pen.stroke(); pen.restore() }
})
const OAK = '#3a2215', DARK = '#26150d'
/** Its back is to +Z, so that turning it by somebody's yaw has them facing the table. High, because it has to be got hold of from behind. */
const chairShape = () => {
  const kit = new Kit().box([0.44, 0.045, 0.42], OAK, [0, TABLE.seat - 0.01, 0.02]).box([0.4, 0.03, 0.38], '#5c1f1d', [0, TABLE.seat + 0.022, 0.02])
  for (const x of [-0.19, 0.19]) { kit.tube([0.018, 0.024, TABLE.seat], DARK, [x, TABLE.seat / 2 - 0.02, -0.15], undefined, 8).box([0.042, 1.02, 0.042], DARK, [x, 0.5, 0.235], [0.07, 0, 0]).ball(0.032, OAK, [x, 1.035, 0.275]) }
  for (const x of [-0.105, -0.035, 0.035, 0.105]) kit.box([0.026, 0.5, 0.016], OAK, [x, 0.66, 0.245], [0.07, 0, 0])
  return kit.box([0.37, 0.09, 0.03], OAK, [0, 0.94, 0.265], [0.07, 0, 0]).box([0.37, 0.05, 0.03], OAK, [0, 0.42, 0.23], [0.07, 0, 0]).build()
}
let goblet: BufferGeometry | null = null
const cupShape = () => goblet ??= new LatheGeometry([[0, 0], [0.034, 0], [0.036, 0.004], [0.03, 0.009], [0.01, 0.018], [0.008, 0.034], [0.012, 0.042], [0.028, 0.052], [0.038, 0.072], [0.041, 0.1], [0.0415, 0.122], [0.0385, 0.122], [0.0375, 0.1], [0.034, 0.074], [0.022, 0.058], [0, 0.056]].map(([x, y]) => new Vector2(x, y)), 28)
let pewter: MeshStandardMaterial | null = null, lit: MeshStandardMaterial | null = null
const pewterSkin = () => pewter ??= new MeshStandardMaterial({ color: '#a29b8c', roughness: 0.34, metalness: 0.42, side: DoubleSide })
const litSkin = () => lit ??= new MeshStandardMaterial({ color: '#d8c8a2', emissive: '#c98a2c', emissiveIntensity: 0.55, roughness: 0.34, metalness: 0.42, side: DoubleSide })
/** Stands on the origin. `full` is 0 to 1. */
export function Goblet({ full = 0.8, tint = '#1c0409', glows = 0, scale = 1, shine }: { full?: number | (() => number); tint?: string; glows?: number; scale?: number; /** Somebody is reaching for it */ shine?: () => boolean }) {
  const drink = useRef<Mesh>(null), cup = useRef<Mesh>(null)
  useFrame(() => { if (cup.current) cup.current.material = shine?.() ? litSkin() : pewterSkin(); const k = typeof full === 'number' ? full : full(), d = drink.current; if (!d) return; d.visible = k > 0.02; d.position.y = 0.06 + k * 0.054; d.scale.setScalar(0.66 + Math.min(1, k * 1.7) * 0.34) })
  return <group scale={scale}>
    <mesh ref={cup} geometry={cupShape()} material={pewterSkin()} dispose={null} castShadow receiveShadow raycast={nothing} />
    <mesh ref={drink} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><circleGeometry args={[0.0375, 24]} /><meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={glows} roughness={0.06} /></mesh>
  </group>
}

/** Light you can see: thin at the top, gone by the bottom */
const haze = (colour: string) => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { tint: { value: new Vector3(...[1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255)) }, loud: { value: 0 } },
  vertexShader: 'varying float vDown; varying vec3 vOut, vEye; void main() { vDown = uv.y; vec4 at = modelViewMatrix * vec4( position, 1.0 ); vOut = normalize( normalMatrix * normal ); vEye = normalize( -at.xyz ); gl_Position = projectionMatrix * at; }',
  fragmentShader: 'uniform vec3 tint; uniform float loud; varying float vDown; varying vec3 vOut, vEye; void main() { float edge = pow( abs( dot( normalize( vOut ), vEye ) ), 1.6 ); gl_FragColor = vec4( tint * loud * edge * pow( vDown, 1.4 ), 1.0 ); }' })

/** The lamp as it always is, and as it is once there are two of them. Nobody changes the bulb. */
const BULB = { lamp: ['#ffd9a0', '#ff1206'], haze: ['#ffcf8a', '#ff1a0c'], bounce: ['#d98a4c', '#e01408'], inside: ['#c98b45', '#a80d06'], wire: ['#fff1cf', '#ff5a40'] } as const
const shades = Object.fromEntries(Object.entries(BULB).map(([part, pair]) => [part, pair.map(colour => new Color(colour))])) as unknown as Record<keyof typeof BULB, [Color, Color]>
/** The haze does its own sums, with no idea what a colour space is */
const plain = BULB.haze.map(colour => new Vector3(...[1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255)))

/** One lamp over the middle, a thin one for whoever it is about to be, and nothing else at all. */
function Lights({ chairs }: { chairs: number }) {
  const lamp = useRef<SpotLight>(null), finger = useRef<SpotLight>(null), swing = useRef<Group>(null), beams = useRef<Array<Mesh | null>>([]), middle = useMemo(() => new Object3D(), []), them = useMemo(() => new Object3D(), []), ring = seatRing(chairs)
  const [glow, thin] = useMemo(() => [haze('#ffcf8a'), Array.from({ length: CUPS }, () => haze('#cfe2d4'))], []), s = useRef({ dim: 1, on: 0, red: 0 }), bounce = useRef<PointLight>(null), inside = useRef<MeshBasicMaterial>(null), wire = useRef<MeshBasicMaterial>(null)
  useEffect(() => () => { glow.dispose(); thin.forEach(t => t.dispose()) }, [glow, thin])
  useFrame(({ clock }, delta) => {
    const now = table.supper, t = clock.elapsedTime, at = pointedAt(now), snapping = now.phase === 'snapping', who = guestOf(now, at)
    // It does not go out. It thinks about it, every time he has been somewhere he should not have been.
    const dip = snapping && (PACE_IN < now.left && now.left < PACE_IN + 0.16 || Math.random() < 0.05) ? 0.12 : Math.sin(t * 13) * Math.sin(t * 7.3) > 0.93 ? 0.8 : 1
    s.current.dim = MathUtils.damp(s.current.dim, dip, dip < 1 ? 60 : 9, delta)
    // Down to two of them, and it goes the colour of a warning, in time with something
    const red = s.current.red = MathUtils.damp(s.current.red, lastTwo(now) ? 1 : 0, 1.6, delta), throb = 1 + red * Math.sin(t * 5) * 0.09
    if (lamp.current) { lamp.current.intensity = 52 * s.current.dim * (ring / 1.2) ** 0.6 * (1 + red * 1.1) * throb; lamp.current.color.lerpColors(...shades.lamp, red) }
    bounce.current?.color.lerpColors(...shades.bounce, red); inside.current?.color.lerpColors(...shades.inside, red); wire.current?.color.lerpColors(...shades.wire, red)
    glow.uniforms.loud.value = (0.075 + red * 0.05) * s.current.dim * throb; glow.uniforms.tint.value.lerpVectors(plain[0], plain[1], red)
    if (swing.current) { swing.current.rotation.x = Math.sin(t * 0.7) * 0.022; swing.current.rotation.z = Math.sin(t * 0.53 + 1) * 0.026; middle.position.set(Math.sin(t * 0.53 + 1) * 0.05, 0, -Math.sin(t * 0.7) * 0.05) }
    s.current.on = MathUtils.damp(s.current.on, who ? 1 : 0, 7, delta)
    if (finger.current) { finger.current.intensity = s.current.on * 46; if (who) { const p = seatSpot(who.seat, now.chairs); finger.current.position.set(p.x * 0.72, ROOM.tall - 0.1, p.z * 0.72); them.position.set(p.x, 1.2, p.z) } }
    beams.current.forEach((beam, i) => {
      const id = now.drinkers[i], g = guestOf(now, id), reached = now.phase === 'pointing' ? i <= now.at : now.phase === 'drinking', on = !!g && !g.fate && reached && !now.drunk.includes(id), m = thin[i].uniforms.loud
      m.value = MathUtils.damp(m.value, on ? now.phase === 'pointing' && i === now.at ? 0.3 : 0.13 : 0, on ? 6 : 4, delta)
      if (!beam) return; beam.visible = m.value > 0.004; if (g) { const p = seatSpot(g.seat, now.chairs); beam.position.set(p.x, ROOM.tall / 2 + 0.2, p.z) }
    })
  })
  return <>
    <primitive object={middle} /><primitive object={them} />
    <spotLight ref={lamp} target={middle} position={[0, ROOM.lamp - 0.06, 0]} color="#ffd9a0" angle={Math.min(1.1, Math.atan((ring + 0.12) / (ROOM.lamp - 1.2)))} penumbra={0.7} distance={7} decay={1.7} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-near={0.2} shadow-camera-far={5} shadow-bias={-0.0006} shadow-normalBias={0.012} />
    <spotLight ref={finger} target={them} color="#dff0e2" angle={0.2} penumbra={0.7} distance={6} decay={1.4} intensity={0} />
    {/* What comes back up off the table, which is all there is on anybody's face */}
    <pointLight ref={bounce} position={[0, TABLE.top + 0.16, 0]} color="#d98a4c" intensity={0.34 * ring} distance={ring * 1.7} decay={1.5} />
    <group ref={swing} position={[0, ROOM.tall, 0]}>
      <mesh position={[0, (ROOM.lamp - ROOM.tall) / 2 + 0.1, 0]} raycast={nothing}><cylinderGeometry args={[0.008, 0.008, ROOM.tall - ROOM.lamp - 0.1, 6]} /><meshStandardMaterial color="#0c0a08" /></mesh>
      <group position={[0, ROOM.lamp - ROOM.tall, 0]}>
        <mesh raycast={nothing} position={[0, 0.07, 0]}><coneGeometry args={[0.26, 0.2, 28, 1, true]} /><meshStandardMaterial color="#1b2420" roughness={0.5} metalness={0.4} side={DoubleSide} /></mesh>
        <mesh raycast={nothing} position={[0, 0.069, 0]}><coneGeometry args={[0.254, 0.195, 28, 1, true]} /><meshBasicMaterial ref={inside} color="#c98b45" side={BackSide} /></mesh>
        <mesh raycast={nothing} position={[0, 0.02, 0]}><sphereGeometry args={[0.042, 16, 12]} /><meshBasicMaterial ref={wire} color="#fff1cf" toneMapped={false} /></mesh>
        <mesh raycast={nothing} material={glow} position={[0, -0.86, 0]}><cylinderGeometry args={[0.24, ring * 0.86, 1.72, 40, 1, true]} /></mesh>
      </group>
    </group>
    {thin.map((m, i) => <mesh key={i} ref={n => { beams.current[i] = n }} material={m} raycast={nothing} visible={false}><cylinderGeometry args={[0.05, 0.4, ROOM.tall - 0.4, 28, 1, true]} /></mesh>)}
  </>
}
/** Seconds left of a neck when he is suddenly behind it */
const PACE_IN = 4.05

/** How many chairs there are, for whoever has to be drawn again when that changes */
export function useChairs() {
  const [chairs, setChairs] = useState<number>(table.supper.chairs)
  useFrame(() => { if (table.supper.chairs !== chairs) setChairs(table.supper.chairs) })
  return chairs
}
/** Black in every direction, whatever the page behind the game is painted */
function Dark() {
  const scene = useThree(s => s.scene)
  useEffect(() => { const before = { background: scene.background, fog: scene.fog }; scene.background = new Color('#000000'); scene.fog = new Fog('#000000', 2.6, 6.5); return () => { scene.background = before.background; scene.fog = before.fog } }, [scene])
  return null
}
export function LastCallRoom() {
  const chairs = useChairs(), radius = tableRadius(chairs), seats = useRef<InstancedMesh>(null)
  const look = useMemo(() => { const floor = boards(512, 7, ['#2a1c14', '#241710', '#31211a', '#1f140e']); floor.wrapS = floor.wrapT = RepeatWrapping; floor.repeat.set(4, 4); return { top: tableTop(), floor, chair: chairShape() } }, [])
  useEffect(() => () => { look.top.dispose(); look.floor.dispose(); look.chair.dispose() }, [look])
  useEffect(() => {
    const m = seats.current; if (!m) return; const put = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1)
    for (let i = 0; i < chairs; i++) { const p = seatSpot(i, chairs, 0.03); m.setMatrixAt(i, put.compose(new Vector3(p.x, 0, p.z), turn.setFromAxisAngle(up, p.yaw), one)) }
    m.count = chairs; m.instanceMatrix.needsUpdate = true
  }, [chairs])
  return <group name="last-call">
    <Dark />
    <Lights chairs={chairs} />
    {/* There are no walls to see. The floor is the only thing at this height, and it stops where the lamp does. */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={nothing}><planeGeometry args={[ROOM.half * 2, ROOM.half * 2]} /><meshStandardMaterial ref={ruined(RUINS.lastcall)} map={look.floor} roughness={0.78} /></mesh>
    <group>
      <mesh position={[0, TABLE.top - TABLE.thick / 2, 0]} castShadow receiveShadow raycast={nothing}><cylinderGeometry args={[radius, radius - 0.015, TABLE.thick, 72]} />{['side', 'top', 'under'].map((part, i) => <meshStandardMaterial key={part} ref={ruined(RUINS.lastcall)} attach={`material-${i}`} color={i === 1 ? '#ffffff' : '#3b2013'} map={i === 1 ? look.top : null} roughness={i === 1 ? 0.46 : 0.7} />)}</mesh>
      <mesh position={[0, 0.4, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.1, 0.17, 0.72, 14]} /><meshStandardMaterial color={DARK} roughness={0.7} /></mesh>
      <mesh position={[0, 0.05, 0]} castShadow raycast={nothing}><cylinderGeometry args={[radius * 0.36, radius * 0.46, 0.1, 28]} /><meshStandardMaterial color={DARK} roughness={0.7} /></mesh>
    </group>
    <instancedMesh ref={seats} args={[look.chair, undefined, CHAIRS[CHAIRS.length - 1]]} castShadow receiveShadow frustumCulled={false} raycast={nothing}><meshStandardMaterial ref={ruined(RUINS.lastcall)} vertexColors roughness={0.6} /></instancedMesh>
  </group>
}
