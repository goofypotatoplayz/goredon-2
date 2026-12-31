import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, EquirectangularReflectionMapping, type Group, LatheGeometry, type Mesh, MeshStandardMaterial, SRGBColorSpace, Vector2, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { shape } from '@/lib/cloth'
import type { FaceFrames } from '@/lib/facePaint'
import { FaceDrawing } from './RobotAvatar'

// What came out of the toy box: a head, a crown, a suit of armour that something was delivered in, and a watch that is not a toy.

const nothing = () => {}
const sheet = (w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; return map }
let glint: CanvasTexture | null = null
/** Something for shiny things to be shiny about, wherever they are */
const shine = () => glint ??= Object.assign(sheet(128, 64, pen => { const g = pen.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.45, '#c9c2b4'); g.addColorStop(0.55, '#5f564a'); g.addColorStop(1, '#8b7a5e'); pen.fillStyle = g; pen.fillRect(0, 0, 128, 64); pen.filter = 'blur(1.5px)'; pen.fillStyle = '#ffffff'; for (const x of [14, 60, 98]) pen.fillRect(x, 8, 12, 18) }), { mapping: EquirectangularReflectionMapping })

/** Studs down one side of it. There is only the one size. */
const STUD = 0.29, BLOCK = { half: 0.6, tall: 1.02, y: -0.46 } as const
const studShape = () => new LatheGeometry([[0, 0.15], [0.165, 0.15], [0.182, 0.144], [0.19, 0.13], [0.19, 0]].map(([x, y]) => new Vector2(x, y)), 34)
/** Goes on over a head, and then there is no telling there was ever anything else. In the terms of a hat: a head is 0.48 across the radius and 0.46 down. */
export function BrickHead({ paint, speaking = 0, color = '#f5cd2f' }: { paint?: FaceFrames | null; speaking?: number; color?: string }) {
  const skin = useMemo(() => new MeshStandardMaterial({ color, roughness: 0.22, metalness: 0, envMap: shine(), envMapIntensity: 0.32 }), [color])
  return <group>
    <mesh castShadow receiveShadow raycast={nothing} position={[0, BLOCK.y, 0]} geometry={shape('brick-head', () => new RoundedBoxGeometry(BLOCK.half * 2, BLOCK.tall, BLOCK.half * 2, 4, 0.05))} material={skin} dispose={null} />
    {[-1, 1].flatMap(x => [-1, 1].map(z => <group key={`${x}${z}`} position={[x * STUD, BLOCK.y + BLOCK.tall / 2, z * STUD]}><mesh castShadow raycast={nothing} geometry={shape('brick-head-stud', studShape)} material={skin} dispose={null} /></group>))}
    {/* The same face as ever, pressed flat */}
    <group position={[0, BLOCK.y + 0.02, BLOCK.half - 0.026]} scale={[1.06, 1.06, 0.14]}><FaceDrawing speaking={speaking} radius={0.5} paint={paint} /></group>
  </group>
}

const gold = (tint = '#ffc83a', rough = 0.14) => <meshStandardMaterial color={tint} metalness={0.95} roughness={rough} envMap={shine()} envMapIntensity={1.5} emissive="#7a4a00" emissiveIntensity={0.28} />
/** Belongs to somebody four inches tall, who would like it back */
export function ToyCrown() {
  const POINTS = 6
  return <group position={[0.06, 0.012, 0.03]} rotation={[0.1, 0.2, -0.15]}>
    <mesh castShadow raycast={nothing} geometry={shape('toy-crown', () => new LatheGeometry([[0.158, 0], [0.176, 0.004], [0.18, 0.02], [0.17, 0.034], [0.172, 0.075], [0.182, 0.085], [0.176, 0.098], [0.158, 0.098], [0.158, 0]].map(([x, y]) => new Vector2(x, y)), 48))} dispose={null}>{gold()}</mesh>
    {Array.from({ length: POINTS }, (_, i) => { const a = i / POINTS * Math.PI * 2; return <group key={i} rotation={[0, a, 0]}><group position={[0, 0.09, 0.17]} rotation={[0.12, 0, 0]}>
      <mesh castShadow raycast={nothing} position={[0, 0.062, 0]} scale={[1, 1, 0.34]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.062, 0.14, 4]} />{gold('#ffd257')}</mesh>
      <mesh castShadow raycast={nothing} position={[0, 0.142, 0]}><sphereGeometry args={[0.022, 16, 12]} />{gold('#ffe08a', 0.08)}</mesh>
      <mesh raycast={nothing} position={[0, -0.038, 0.011]} scale={[1, 1, 0.5]}><icosahedronGeometry args={[0.02, 1]} /><meshStandardMaterial color={['#e0213c', '#1f7be0', '#22b05a'][i % 3]} emissive={['#e0213c', '#1f7be0', '#22b05a'][i % 3]} emissiveIntensity={0.35} roughness={0.08} envMap={shine()} /></mesh>
    </group></group> })}
    <mesh raycast={nothing} position={[0, 0.05, 0]}><sphereGeometry args={[0.152, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#a3182e" roughness={0.85} /></mesh>
  </group>
}

/** The side of a box, and what somebody has done to it with a marker and an afternoon */
const PANEL = 512
function card(pen: CanvasRenderingContext2D, seed: number) {
  let n = seed; const luck = () => (n = n * 16807 % 2147483647) / 2147483647
  pen.fillStyle = '#c08e58'; pen.fillRect(0, 0, PANEL, PANEL); for (let x = 0; x < PANEL; x += 7) { pen.fillStyle = `rgba(${luck() < 0.5 ? '80,48,18' : '255,226,176'},${0.05 + luck() * 0.06})`; pen.fillRect(x, 0, 3, PANEL) }
  for (let i = 0; i < 900; i++) { pen.fillStyle = `rgba(${luck() < 0.6 ? '86,54,24' : '240,206,156'},${luck() * 0.22})`; pen.fillRect(luck() * PANEL, luck() * PANEL, 1 + luck() * 5, 1) }
  for (let i = 0; i < 4; i++) { const x = luck() * PANEL, y = luck() * PANEL; pen.strokeStyle = 'rgba(74,44,18,0.28)'; pen.lineWidth = 1.5; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + luck() * 150 - 75, y + luck() * 110 - 55); pen.stroke() }
  const g = pen.createLinearGradient(0, 0, 0, PANEL); g.addColorStop(0, 'rgba(255,230,190,0.12)'); g.addColorStop(1, 'rgba(60,34,12,0.26)'); pen.fillStyle = g; pen.fillRect(0, 0, PANEL, PANEL)
}
/** Every line of it wobbles. He is seven. */
function marker(pen: CanvasRenderingContext2D, colour: string, wide: number, points: readonly (readonly [number, number])[], shut = false) { pen.strokeStyle = colour; pen.lineWidth = wide; pen.lineCap = pen.lineJoin = 'round'; for (let pass = 0; pass < 2; pass++) { pen.globalAlpha = pass ? 0.55 : 0.92; pen.beginPath(); points.forEach(([x, y], i) => { const a = x + Math.sin(i * 4.1 + pass * 2) * 2.6, b = y + Math.cos(i * 3.3 + pass) * 2.6; if (i) pen.lineTo(a, b); else pen.moveTo(a, b) }); if (shut) pen.closePath(); pen.stroke() } pen.globalAlpha = 1 }
const ringOf = (x: number, y: number, r: number, many = 18) => Array.from({ length: many + 1 }, (_, i) => [x + Math.cos(i / many * 6.4) * r, y + Math.sin(i / many * 6.4) * r] as const), boxOf = (x: number, y: number, w: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]] as const
const front = () => sheet(PANEL, PANEL, pen => {
  card(pen, 11); const ink = '#1d1b22'
  marker(pen, ink, 8, boxOf(58, 74, 396, 262)); marker(pen, ink, 6, boxOf(92, 106, 150, 92)); marker(pen, '#1a7a36', 5, [[100, 162], [118, 160], [128, 126], [142, 186], [156, 146], [170, 160], [232, 158]])
  for (const [x, y, r, fill] of [[296, 134, 25, '#d42a24'], [360, 134, 25, '#2360c4'], [420, 134, 21, '#e7b416'], [296, 200, 21, '#2d9c4a'], [360, 200, 21, '#d42a24']] as const) { pen.globalAlpha = 0.86; pen.fillStyle = fill; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); pen.globalAlpha = 0.4; pen.strokeStyle = '#ffffff'; pen.lineWidth = 3; for (let i = -3; i < 4; i++) { pen.beginPath(); pen.moveTo(x + i * 6 - 5, y - r * 0.7); pen.lineTo(x + i * 6 + 5, y + r * 0.7); pen.stroke() } pen.globalAlpha = 1; marker(pen, ink, 5, ringOf(x, y, r)) }
  marker(pen, ink, 5, ringOf(420, 200, 26)); marker(pen, '#d42a24', 6, [[420, 200], [436, 184]]); for (const [i, colour] of ['#d42a24', '#e7b416', '#2d9c4a', '#2360c4', '#1d1b22'].entries()) { marker(pen, ink, 4, boxOf(94 + i * 31, 226, 22, 80)); pen.globalAlpha = 0.8; pen.fillStyle = colour; pen.fillRect(97 + i * 31, 250 + i * 9 % 30, 16, 53 - i * 9 % 30); pen.globalAlpha = 1 }
  pen.save(); pen.translate(352, 276); pen.rotate(-0.04); pen.fillStyle = ink; pen.font = '700 44px "Comic Sans MS", "Chalkboard SE", cursive'; pen.textAlign = 'center'; pen.fillText('ROBOT', 0, 8); pen.font = '700 21px "Comic Sans MS", "Chalkboard SE", cursive'; pen.fillText('do not touch', 0, 38); pen.restore()
  // It had something in it first
  pen.globalAlpha = 0.5; pen.fillStyle = '#5a3414'; pen.font = '700 30px monospace'; pen.textAlign = 'left'; pen.fillText('THIS WAY UP', 66, 442); pen.fillText('↓ ↓', 366, 442); pen.font = '700 17px monospace'; pen.fillText('1 x MICROWAVE OVEN', 68, 468); pen.globalAlpha = 1
})
const side = () => sheet(PANEL, PANEL, pen => { card(pen, 29); marker(pen, '#1d1b22', 6, ringOf(256, 300, 66)); for (let i = -2; i < 3; i++) marker(pen, '#1d1b22', 5, [[210, 300 + i * 22], [302, 300 + i * 22]]); marker(pen, '#d42a24', 8, [[256, 196], [230, 160], [270, 156], [246, 118]]) })
const back = () => sheet(PANEL, PANEL, pen => { card(pen, 47); marker(pen, '#1d1b22', 7, boxOf(136, 130, 240, 190)); for (const [x, y] of [[176, 178], [256, 178], [336, 178], [176, 262], [256, 262], [336, 262]]) marker(pen, '#1d1b22', 5, ringOf(x, y, 21)); pen.fillStyle = '#1d1b22'; pen.font = '700 34px "Comic Sans MS", cursive'; pen.textAlign = 'center'; pen.fillText('BATERIES', 256, 366) })
const top = () => sheet(PANEL, PANEL, pen => card(pen, 83))
let panels: MeshStandardMaterial[] | null = null
const cardboard = () => panels ??= (() => { const [f, s, b, t] = [front(), side(), back(), top()], of = (map: CanvasTexture) => new MeshStandardMaterial({ map, roughness: 0.96, side: DoubleSide }); const [F, S, B, T] = [f, s, b, t].map(of); return [S, S, T, T, F, B] })()
/** Has been sat on once, at one corner */
const boxShape = () => { const g = new BoxGeometry(0.96, 0.86, 0.86, 6, 6, 6), at = g.getAttribute('position'); for (let i = 0; i < at.count; i++) { const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)], sag = Math.sin(y * 3.4 + 1) * 0.012, crush = Math.max(0, x + z + y - 1) * 0.14; at.setXYZ(i, x * (1 + sag) - crush, y - crush * 0.8, z * (1 - sag) - crush * 0.6 + Math.sin(x * 5) * 0.004) } g.computeVertexNormals(); return g }
const TAPE = <meshStandardMaterial color="#d9c48f" transparent opacity={0.72} roughness={0.16} side={DoubleSide} />, FOIL = <meshStandardMaterial color="#b9bec4" roughness={0.34} metalness={0.7} />
/** Two thousand five hundred, and it does not keep anything out. Cut for the body everything else in the shop is cut for. */
export function BoxArmor() {
  const skins = useMemo(cardboard, []), dial = useRef<Group>(null)
  useFrame(({ clock }) => { if (dial.current) dial.current.rotation.z = Math.sin(clock.elapsedTime * 0.9) * 0.7 })
  return <group>
    <mesh castShadow receiveShadow raycast={nothing} position={[0, 0.77, 0]} geometry={shape('box-armor', boxShape)} material={skins} dispose={null} />
    {/* The lid, which was in the way of a head, and has been folded back */}
    {([[0, 1.21, 0.47, -0.5, 0], [0, 1.21, -0.47, 0.5, Math.PI]] as const).map(([x, y, z, tip, turn]) => <mesh key={z} castShadow raycast={nothing} position={[x, y, z]} rotation={[tip + (turn ? 0.1 : -0.1), 0, 0]} material={skins[2]}><boxGeometry args={[0.92, 0.012, 0.24]} /></mesh>)}
    {[-1, 1].map(s => <mesh key={s} castShadow raycast={nothing} position={[s * 0.53, 1.18, 0]} rotation={[0, 0, s * -0.62]} material={skins[2]}><boxGeometry args={[0.22, 0.012, 0.8]} /></mesh>)}
    {/* A great deal of tape */}
    {[-1, 1].flatMap(x => [-1, 1].map(z => <group key={`${x}${z}`} position={[x * 0.486, 0.74, z * 0.436]} rotation={[0, x * z * Math.PI / 4, 0]}><mesh raycast={nothing} rotation={[0, 0, 0.03 * x]}><boxGeometry args={[0.13, 0.8, 0.004]} />{TAPE}</mesh></group>))}
    <mesh raycast={nothing} position={[-0.27, 1.05, 0.438]} rotation={[0, 0, 0.5]}><planeGeometry args={[0.34, 0.075]} />{TAPE}</mesh><mesh raycast={nothing} position={[0.31, 0.42, 0.44]} rotation={[0, 0, -0.22]}><planeGeometry args={[0.3, 0.075]} />{TAPE}</mesh><mesh raycast={nothing} position={[0, 0.72, -0.438]} rotation={[0, Math.PI, 0]}><planeGeometry args={[0.96, 0.085]} />{TAPE}</mesh>
    {/* Two bottle tops, and a yoghurt pot */}
    {[-0.34, 0.36].map((x, i) => <mesh key={x} castShadow raycast={nothing} position={[x, 0.485 + i * 0.02, 0.442]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.042, 0.046, 0.024, 20]} /><meshStandardMaterial color={i ? '#2360c4' : '#d42a24'} roughness={0.4} metalness={0.3} /></mesh>)}
    <group ref={dial} position={[0.02, 0.485, 0.45]}><mesh castShadow raycast={nothing} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.06, 0.068, 0.04, 24]} /><meshStandardMaterial color="#f3efe4" roughness={0.5} /></mesh><mesh raycast={nothing} position={[0, 0.028, 0.024]}><boxGeometry args={[0.012, 0.045, 0.006]} /><meshStandardMaterial color="#d42a24" /></mesh></group>
    {[-1, 1].map(s => <group key={s} position={[s * 0.485, 0.98, 0]} rotation={[0, 0, Math.PI / 2]}><mesh castShadow raycast={nothing}><torusGeometry args={[0.19, 0.022, 8, 26]} />{FOIL}</mesh></group>)}
  </group>
}

// ---- The watch ----------------------------------------------------------------------------------------
export type WatchState = 'ready' | 'small' | 'locked'
const LIT: Record<WatchState, string> = { ready: '#36e6ff', small: '#ffb02e', locked: '#ff3b3b' }
let casing: BufferGeometry | null = null
const strapShape = () => new CylinderGeometry(1, 1, 1, 40, 1, true)
/** Along the forearm is Y, and the face of it looks along +Z. In metres, for an arm about seven centimetres across. */
export function ShrinkWatchModel({ state = 'ready', r = 0.066, cap }: { state?: WatchState | (() => WatchState); /** How thick an arm it is on */ r?: number; cap?: (g: Group | null) => void }) {
  const lit = useRef<Array<Mesh | null>>([]), rings = useRef<Array<Mesh | null>>([]), man = useRef<Group>(null), tone = useMemo(() => new Color(), []), metal = useMemo(() => new MeshStandardMaterial({ color: '#c6d0d8', roughness: 0.24, metalness: 0.85, envMap: shine(), envMapIntensity: 1.1 }), []), dark = useMemo(() => new MeshStandardMaterial({ color: '#12171d', roughness: 0.42, metalness: 0.35 }), [])
  useFrame(({ clock }) => {
    const now = typeof state === 'function' ? state() : state, t = clock.elapsedTime; tone.set(LIT[now]); lit.current.forEach((m, i) => { if (!m) return; const skin = m.material as MeshStandardMaterial; skin.color.copy(tone); skin.emissive.copy(tone); skin.emissiveIntensity = now === 'locked' ? 0.6 + 0.6 * Number(Math.sin(t * 6) > 0) : 1.1 + Math.sin(t * 3 + i) * 0.35 })
    // Rings going in, or coming out, depending on what it would do next
    rings.current.forEach((m, i) => { if (!m) return; const k = ((t * 0.55 + i / 3) % 1 + 1) % 1, far = now === 'small' ? k : 1 - k; m.scale.setScalar(0.35 + far * 0.75); m.visible = now !== 'locked'; (m.material as MeshStandardMaterial).opacity = Math.sin(k * Math.PI) * 0.8; (m.material as MeshStandardMaterial).color.copy(tone) }); man.current?.scale.setScalar(now === 'small' ? 0.45 : 1)
  })
  const wide = 0.074
  return <group>
    <mesh raycast={nothing} geometry={shape('watch-strap', strapShape)} dispose={null} scale={[r + 0.006, 0.042, r + 0.006]} material={dark} castShadow />{[-1, 1].map(s => <mesh key={s} raycast={nothing} position={[0, s * 0.021, 0]} rotation={[Math.PI / 2, 0, 0]} material={metal}><torusGeometry args={[r + 0.006, 0.0032, 8, 36]} /></mesh>)}
    {Array.from({ length: 5 }, (_, i) => { const a = Math.PI * (0.42 + i * 0.29); return <mesh key={i} raycast={nothing} position={[Math.sin(a) * (r + 0.007), 0, Math.cos(a) * (r + 0.007)]} rotation={[0, a, 0]} material={metal}><boxGeometry args={[0.02, 0.03, 0.006]} /></mesh> })}
    <group position={[0, 0, r + 0.013]}>
      <mesh castShadow raycast={nothing} geometry={casing ??= new RoundedBoxGeometry(wide, 0.066, 0.022, 4, 0.009)} dispose={null} material={metal} /><mesh raycast={nothing} position={[0, 0, 0.0085]} material={dark}><boxGeometry args={[wide - 0.01, 0.056, 0.008]} /></mesh>
      {/* A small person, and rings */}
      <group position={[-0.013, 0.001, 0.0132]}>{[0, 1, 2].map(i => <mesh key={i} ref={m => { rings.current[i] = m }} raycast={nothing}><ringGeometry args={[0.0165, 0.0182, 34]} /><meshBasicMaterial transparent toneMapped={false} depthWrite={false} /></mesh>)}
        <group ref={man}><mesh ref={m => { lit.current[0] = m }} position={[0, 0.0075, 0.0004]} raycast={nothing}><circleGeometry args={[0.0036, 18]} /><meshStandardMaterial toneMapped={false} /></mesh><mesh ref={m => { lit.current[1] = m }} position={[0, -0.0035, 0.0004]} raycast={nothing}><planeGeometry args={[0.0062, 0.0135]} /><meshStandardMaterial toneMapped={false} /></mesh></group></group>
      {/* The button. There is only the one. */}
      <group position={[0.0215, 0, 0.012]}><mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing} material={metal}><cylinderGeometry args={[0.0145, 0.0155, 0.006, 28]} /></mesh><group ref={cap}><mesh ref={m => { lit.current[2] = m }} position={[0, 0, 0.0055]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.0108, 0.0118, 0.008, 28]} /><meshStandardMaterial roughness={0.2} toneMapped={false} /></mesh></group></group>
      {[-1, 1].map(s => <mesh key={s} ref={m => { lit.current[3 + (s + 1) / 2] = m }} position={[s * wide * 0.485, 0, 0.004]} raycast={nothing}><boxGeometry args={[0.0024, 0.038, 0.004]} /><meshStandardMaterial toneMapped={false} /></mesh>)}
      <group position={[-0.03, 0.036, -0.002]} rotation={[0, 0, 0.2]}><mesh position={[0, 0.011, 0]} raycast={nothing} material={metal}><cylinderGeometry args={[0.0013, 0.0016, 0.024, 8]} /></mesh><mesh ref={m => { lit.current[5] = m }} position={[0, 0.025, 0]} raycast={nothing}><sphereGeometry args={[0.0034, 12, 10]} /><meshStandardMaterial toneMapped={false} /></mesh></group>
    </group>
  </group>
}
