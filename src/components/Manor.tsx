import { ruin, RUINS } from '@/lib/ruin'
import { useContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, type BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, CanvasTexture, PlaneGeometry, RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { dice } from '@/lib/cargoTextures'
import { smoke, sparks } from '@/lib/burstsOf'
import { from } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { BRAZIERS, books, CASES, FLAMES, GATES, GLOOM, MANOR, MANOR_BREAK, MANOR_ROOMS, MANOR_SIGNS, manorYard, TOWER } from '@/lib/manor'
import { isPortrait, pictureAt, pictures, PORTRAIT_SHEET } from '@/lib/manorArt'
import type { Work } from '@/lib/manorNews'
import { playBookcaseSound, playBrazierSound, playPortcullisSound, playTowerBellSound, playWinchUpSound } from '@/lib/manorSounds'
import { burning, caseOpen, gateDown, HOLY, ready, rested, rung, settle, setWorks, SWING, work } from '@/lib/manorWorks'
import { breath } from '@/lib/mallLook'
import { mallRun } from '@/lib/mallRun'
import { softSheet } from '@/lib/mallSheets'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { YARD_REPEATS, type YardSkin } from '@/lib/yard'
import { yardSheet } from '@/lib/yardSheets'
import { Cards, nothing, type Card } from './MallParts'
import { SmokeBreak } from './SmokeBreak'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { lightShape, YardMesh } from './YardMesh'

type Triple = readonly [number, number, number]
const v = new Vector3(), w = new Vector3(), E = Math.PI / 2
const skins = () => { const all = new Map<string, MeshBasicMaterial>(); return { wear: (skin: YardSkin) => { let m = all.get(skin); if (!m) all.set(skin, m = ruin(new MeshBasicMaterial({ map: yardSheet(skin).texture(true), vertexColors: true }), RUINS.manor)); return m }, dispose: () => { for (const m of all.values()) { m.map?.dispose(); m.dispose() } } } }
/** Draws something off to one side, with the light it would have had where it is going to be */
function cutAt([x, y, z]: Triple, yaw: number, draw: (pen: Cutter<YardSkin>) => void) {
  const pen = new Cutter<YardSkin>(YARD_REPEATS); draw(pen); const c = Math.cos(yaw), s = Math.sin(yaw)
  return pen.build().map(({ skin, shape }) => { shape.rotateY(yaw).translate(x, y, z); lightShape(shape, manorYard, GLOOM); shape.translate(-x, -y, -z); const at = shape.getAttribute('position'); for (let i = 0; i < at.count; i++) { const a = at.getX(i), b = at.getZ(i); at.setXYZ(i, a * c - b * s, at.getY(i), a * s + b * c) } return { skin, shape } })
}
type Parts = ReturnType<typeof cutAt>
const drop = (all: Parts[]) => { for (const parts of all) for (const p of parts) p.shape.dispose() }

// ---- Pictures ------------------------------------------------------------------------------------
/** What is hung up, and what the moon is coming through */
function Pictures() {
  const made = useMemo(() => {
    const pen = new Cutter<'glass' | 'sign' | 'oil'>({}), frames = new Cutter<YardSkin>(YARD_REPEATS)
    for (const { id, at: [x, y, z], yaw, wide, tall, glass, frame, roll = 0 } of MANOR_SIGNS) {
      pen.stand(x, y, z, yaw).tip([0, 0, roll]).sheet(glass ? 'glass' : isPortrait(id) ? 'oil' : 'sign', [-wide / 2, -tall / 2, frame ? 0.06 : 0.015], [wide, 0, 0], [0, tall, 0], '#ffffff', pictureAt(id), 0.9)
      if (id === 'fall') pen.stand(x, y, z - 0.32, yaw + Math.PI).sheet('glass', [-wide / 2, -tall / 2, 0.015], [wide, 0, 0], [0, tall, 0], '#ffffff', [pictureAt(id)[1], pictureAt(id)[0], pictureAt(id)[2], pictureAt(id)[3]])
      if (!glass && !frame) continue
      // Gilt round one, and stone round the other, coming to a point
      frames.stand(x, y, z, yaw).tip([0, 0, roll]); const k = glass ? 0.16 : 0.09, skin: YardSkin = glass ? 'ashlar' : 'iron', tint = glass ? '#8c857a' : '#8d6f34'
      for (const s of [-1, 1]) frames.box(skin, [k, tall + k * 2, glass ? 0.3 : 0.12], [s * (wide / 2 + k / 2), 0, 0.03], tint).box(skin, [wide, k, glass ? 0.3 : 0.12], [0, s * (tall / 2 + k / 2), 0.03], tint)
      if (glass) for (const s of [-1, 1]) frames.box(skin, [Math.hypot(wide / 2, wide * 0.4) + 0.2, k, 0.3], [s * wide / 4, tall / 2 + wide * 0.2 + k, 0.03], tint, [0, 0, -s * Math.atan2(wide * 0.4, wide / 2)])
    }
    const built = pen.build(), glass = built.find(b => b.skin === 'glass')!.shape, sign = lightShape(built.find(b => b.skin === 'sign')!.shape, manorYard, GLOOM), oil = lightShape(built.find(b => b.skin === 'oil')!.shape, manorYard, GLOOM), sat = new TextureLoader().load(PORTRAIT_SHEET); sat.colorSpace = SRGBColorSpace; sat.anisotropy = 8; glass.deleteAttribute('normal')
    return { glass, sign, oil, sat, frames: frames.build().map(({ skin, shape }) => ({ skin, shape: lightShape(shape, manorYard, GLOOM) })), map: pictures(), skins: skins() }
  }, [])
  useEffect(() => () => { made.glass.dispose(); made.sign.dispose(); made.oil.dispose(); made.sat.dispose(); drop([made.frames]); made.map.dispose(); made.skins.dispose() }, [made])
  return <>
    <mesh geometry={made.glass} raycast={nothing} name="glass"><meshBasicMaterial map={made.map} color={[1.35, 1.35, 1.5]} side={DoubleSide} /></mesh>
    <mesh geometry={made.sign} raycast={nothing}><meshBasicMaterial map={made.map} vertexColors alphaTest={0.4} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
    <mesh geometry={made.oil} raycast={nothing} name="portraits"><meshBasicMaterial map={made.sat} color={[1.7, 1.7, 1.7]} vertexColors polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
    {made.frames.map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}
  </>
}
/** Colour, coming down through the air on its way to the floor */
function Beams() {
  const made = useMemo(() => {
    const pos: number[] = [], tint: number[] = [], index: number[] = []
    for (const s of MANOR_SIGNS) if (s.glass && s.at[1] > 3) {
      const c = s.id === 'saint' ? [0.1, 0.17, 0.4] : s.id === 'sinner' ? [0.38, 0.08, 0.07] : s.id === 'eye' ? [0.26, 0.14, 0.36] : [0.34, 0.2, 0.14], sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), long = Math.min(7, s.at[1] * 0.9)
      for (const a of [-0.32, 0, 0.32]) { const first = pos.length / 3, half = s.wide * 0.15, put = (x: number, y: number, out: number, k: number) => { pos.push(s.at[0] + x * cs + out * sn, s.at[1] + y, s.at[2] - x * sn + out * cs); tint.push(c[0] * k, c[1] * k, c[2] * k) }; for (const [k, spread] of [[0, 1], [1, 1.7]] as const) for (const e of [-1, 1]) put(a * s.wide * spread + e * half * spread, (k ? -long : s.tall * 0.3), k ? long * 0.62 : 0.1, k ? 0 : 0.5); index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3) }
    }
    const shape = new PlaneGeometry(1, 1) as BufferGeometry; shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(tint), 3)); shape.deleteAttribute('uv'); shape.deleteAttribute('normal'); shape.setIndex(index); shape.computeBoundingSphere(); return shape
  }, [])
  useEffect(() => () => made.dispose(), [made])
  return <mesh geometry={made} raycast={nothing} renderOrder={6}><meshBasicMaterial vertexColors transparent blending={AdditiveBlending} depthWrite={false} side={DoubleSide} fog={false} opacity={0.8} /></mesh>
}

// ---- Fire ----------------------------------------------------------------------------------------
/** A tongue of it for every wick there is, always side on to whoever is looking, in one draw */
function flames(spots: readonly { at: Triple; size: number }[], colours: readonly [string, string]) {
  const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), at = new Float32Array(spots.length * 4); spots.forEach((f, i) => at.set([...f.at, f.size], i * 4)); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); shape.instanceCount = spots.length
  const material = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: breath.time, uUp: { value: 1 } },
    vertexShader: 'attribute vec4 aAt; uniform float uTime, uUp; varying vec2 vUv; varying float vSeed; void main() { vUv = position.xy * 2.0; vSeed = fract( dot( aAt.xyz, vec3( 12.9, 78.2, 37.7 ) ) ) * 40.0; vec3 at = aAt.xyz, away = cameraPosition - ( modelMatrix * vec4( at, 1.0 ) ).xyz; vec3 right = normalize( vec3( away.z, 0.0, - away.x ) + 1e-5 ); float sway = sin( uTime * 5.0 + vSeed ) * 0.012 + sin( uTime * 11.0 + vSeed * 2.0 ) * 0.006; vec3 p = at + right * ( position.x * 0.085 + sway * ( position.y + 0.5 ) ) * aAt.w * uUp + vec3( 0.0, ( position.y + 0.3 ) * 0.17 * aAt.w * uUp * ( 0.92 + 0.16 * sin( uTime * 9.0 + vSeed ) ), 0.0 ); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( p, 1.0 ); }',
    fragmentShader: `varying vec2 vUv; varying float vSeed; uniform float uTime, uUp; void main() { float y = vUv.y * 0.5 + 0.5, wide = 0.9 * sqrt( max( y, 0.0 ) + 0.02 ) * ( 1.0 - y ) * 1.7, d = abs( vUv.x + sin( y * 7.0 - uTime * 8.0 + vSeed ) * 0.12 * y ) / max( wide, 0.001 ); float a = smoothstep( 1.0, 0.25, d ) * smoothstep( 0.0, 0.08, y ) * uUp; if ( a < 0.01 ) discard; vec3 c = mix( ${colours[0]}, ${colours[1]}, smoothstep( 0.6, 0.0, d ) * ( 1.0 - y * 0.6 ) ); gl_FragColor = vec4( c * a * 1.5, a ); \n#include <colorspace_fragment>\n }` })
  return { shape, material }
}
function Candles() {
  const made = useMemo(() => ({ ...flames(FLAMES, ['vec3( 1.0, 0.32, 0.05 )', 'vec3( 1.0, 0.86, 0.5 )']), soft: softSheet(), glow: FLAMES.filter((f, i) => f.size > 1.1 ? i % 3 === 0 : i % 4 === 0).map((f): Card => ({ at: [MANOR.x + f.at[0], f.at[1], MANOR.z + f.at[2]], wide: 0.8 * f.size, tall: 0.8 * f.size, colour: '#ff9a4a', power: f.size > 2 ? 0.3 : 0.2 })) }), [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose(); made.soft.dispose() }, [made])
  return <><mesh geometry={made.shape} material={made.material} frustumCulled={false} raycast={nothing} renderOrder={7} /><group position={[-MANOR.x, 0, -MANOR.z]}><Cards cards={made.glow} map={made.soft} add /></group></>
}

// ---- Things to touch -----------------------------------------------------------------------------
/** How near you have to be to do it without a hand to do it with */
const ARM = 2.8
/** What each of them needs saying about it, and where to hear it from */
const WHERE: Record<Work, (which: number) => Triple> = { case: i => [CASES[i].line, 1.2, CASES[i].at], gate: i => { const g = GATES[i]; return g.on === 'x' ? [g.at, 1.4, g.line] : [g.line, 1.4, g.at] }, fire: i => BRAZIERS[i].at, bell: () => [TOWER.x, TOWER.bell, TOWER.z] }
/** Sets one off, here and in everybody else's game. Gold is only for people. */
export function setOff(what: Work, which: number, mine: boolean) {
  const now = performance.now(); if (mine && what === 'fire' && mallRun.isMonster) { buzz('both', 0.4, 90); return }
  if (!work(what, which, now)) { if (mine) buzz('both', 0.15, 40); return }
  setWorks(now); const [x, y, z] = WHERE[what](which); v.set(MANOR.x + x, y, MANOR.z + z)
  // A bell in a tower is heard from wherever anybody is. Everything else has to be near.
  if (what === 'bell') { for (const wait of [0, 1700, 3400]) setTimeout(() => playTowerBellSound(0.85), wait) } else from({ x: v.x, y: v.y, z: v.z }, () => what === 'case' ? playBookcaseSound(1) : what === 'gate' ? playPortcullisSound(1) : playBrazierSound(1))
  if (what === 'fire') { const { at, yaw } = BRAZIERS[which]; v.set(MANOR.x + at[0] + Math.sin(yaw) * 0.42, at[1] + 0.2, MANOR.z + at[2] + Math.cos(yaw) * 0.42); sparks(v, w.set(0, 1, 0), 24, 3.2) }
  if (mine) { buzz('both', 0.5, 110); vrMultiplayer.play({ kind: 'manor', what, which }) }
}
/** Somewhere a finger goes. Drawn by somebody else. */
function Spot({ at, yaw = 0, wide, tall, what, which }: { at: Triple; yaw?: number; wide: number; tall: number; what: Work; which: number }) {
  const group = useRef<Group>(null), touchables = useContext(TouchContext)
  useEffect(() => { const t: Touchable = { group, width: wide, height: tall, press: () => setOff(what, which, true) }; touchables.add(t); return () => { touchables.delete(t) } }, [touchables, wide, tall, what, which])
  return <group ref={group} position={[...at]} rotation={[0, yaw, 0]} name={`${what}-${which}`} onPointerDown={(e: ThreeEvent<PointerEvent>) => { if (e.distance > ARM * Math.max(1, mallRun.size * 0.7)) return; e.stopPropagation(); setOff(what, which, true) }}><mesh><boxGeometry args={[wide, tall, 0.16]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh></group>
}

/** Books, on a pin down one side. There is one with a red spine that is not a book. */
function Bookcases() {
  const leaves = useRef<(Group | null)[]>([]), made = useMemo(() => ({ skins: skins(), kits: CASES.map((g, i) => cutAt([g.line, 0, g.at], E, pen => {
    const wide = g.half * 2 - 0.04, high = g.high - 0.03; for (const s of [0, Math.PI]) { pen.stand(0, 0, 0, s).tip([0, 0, 0], [0, 0, 0.12]); books(pen, wide, high, 700 + i * 13 + (s ? 5 : 0), 0.22); pen.box('flat', [0.075, 0.27, 0.16], [0.36, 1.32, 0.06], '#b3202c').box('flat', [0.078, 0.02, 0.165], [0.36, 1.38, 0.06], '#d6a83c').box('flat', [0.078, 0.02, 0.165], [0.36, 1.24, 0.06], '#d6a83c') }
  })) }), [])
  useEffect(() => () => { drop(made.kits); made.skins.dispose() }, [made])
  useFrame(() => { const now = performance.now(); CASES.forEach((_, i) => { const n = leaves.current[i]; if (n) n.rotation.y = -caseOpen(i, now) * SWING.turn }) })
  // The pin is at one edge of the hole, so it swings clear of whoever is on their way through
  return <>{CASES.map((g, i) => <group key={i} position={[g.line, 0, g.at + g.half]} name={`books-${i}`}><group ref={n => { leaves.current[i] = n }}><group position={[0, 0, -g.half]} rotation={[0, E, 0]}>{made.kits[i].map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}</group></group>
    {[1, -1].map(s => <Spot key={s} at={[s * 0.32, 1.32, -g.half]} yaw={s * E} wide={1.3} tall={1} what="case" which={i} />)}</group>)}</>
}

/** How far up the wall a chain comes down beside each gate, and which side of it */
const pulls = GATES.flatMap((g, which) => [1, -1].map(s => ({ which, at: (g.on === 'x' ? [g.at + (g.half + 0.75) * s, 1.45, g.line + s * 0.32] : [g.line + s * 0.32, 1.45, g.at + (g.half + 0.75) * s]) as Triple, yaw: g.on === 'x' ? (s > 0 ? 0 : Math.PI) : s * E })))
/** Iron, with points on the bottom, and something to pull at either side */
function Portcullises() {
  const falls = useRef<(Group | null)[]>([]), hangs = useRef<(Group | null)[]>([]), was = useRef(GATES.map(() => 0)), made = useMemo(() => ({ skins: skins(), chain: cutAt([0, 2, 0], 0, pen => {
    pen.stand(0, 0, 0); for (let i = 0; i < 26; i++) pen.stand(0, i * 0.085, 0, i % 2 ? E : 0).box('iron', [0.05, 0.1, 0.014], [0, 0, 0], '#7a736a').box('flat', [0.022, 0.066, 0.016], [0, 0, 0], '#171513'); pen.stand(0, -0.14, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = a + Math.PI / 4; pen.rod('iron', [Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0], [Math.sin(b) * 0.1, Math.cos(b) * 0.1, 0], 0.019, '#a5823c', 5) }
  }), kits: GATES.map(g => cutAt([g.on === 'x' ? g.at : g.line, 0, g.on === 'x' ? g.line : g.at], g.on === 'x' ? 0 : E, pen => {
    pen.stand(0, 0, 0); const wide = g.half * 2, high = g.high, n = 9; for (let i = 0; i <= n; i++) { const x = -wide / 2 + 0.06 + i * (wide - 0.12) / n; pen.box('iron', [0.075, high - 0.12, 0.09], [x, high / 2 + 0.1, 0], '#4d4844', [0, 0, 0], '', 1.2).rod('iron', [x, 0.17, 0], [x, 0, 0], 0.05, '#6d665e', 4, 0.004) } for (let y = 0.5; y < high; y += 0.55) pen.box('iron', [wide, 0.075, 0.07], [0, y, 0.012], '#56504a', [0, 0, 0], '', 1.2)
  })) }), [])
  useEffect(() => () => { drop([...made.kits, made.chain]); made.skins.dispose() }, [made])
  useFrame(() => {
    const now = performance.now()
    GATES.forEach((g, i) => {
      const down = gateDown(i, now), n = falls.current[i], before = was.current[i], [x, , z] = WHERE.gate(i); if (n) { n.position.y = g.y + (1 - down) * (g.high - 0.35) }
      if (down === 1 && before !== 1) for (let k = 0; k < 7; k++) { const s = (k / 6 - 0.5) * g.half * 1.8; v.set(MANOR.x + x + (g.on === 'x' ? s : 0), 0.06, MANOR.z + z + (g.on === 'z' ? s : 0)); sparks(v, w.set(0, 1, 0), 3, 2.2); smoke(v, w.set(0, 0.5, 0), { many: 1, size: 0.18, grows: 0.7, life: 1.3, colour: [0.3, 0.28, 0.26], alpha: 0.32, wide: 0.25 }) }
      if (down < 1 && before === 1) from({ x: MANOR.x + x, y: 3, z: MANOR.z + z }, () => playWinchUpSound(0.8)); was.current[i] = down
    })
    pulls.forEach(({ which }, i) => { const n = hangs.current[i]; if (n) n.position.y = 1.45 - Math.sin(Math.min(1, rested('gate', which, now) * 14) * Math.PI) * 0.3 })
  })
  return <>
    {GATES.map((g, i) => <group key={i} ref={n => { falls.current[i] = n }} position={[g.on === 'x' ? g.at : g.line, g.y, g.on === 'x' ? g.line : g.at]} rotation={[0, g.on === 'x' ? 0 : E, 0]} name={`gate-${i}`}>{made.kits[i].map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}</group>)}
    {pulls.map(({ which, at, yaw }, i) => <group key={i} position={[at[0], 0, at[2]]} rotation={[0, yaw, 0]}><group ref={n => { hangs.current[i] = n }}>{made.chain.map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}</group><Spot at={[0, 1.45, 0]} wide={0.6} tall={0.85} what="gate" which={which} /></group>)}
  </>
}

/** Where the light off one gets to, on the floor, on the walls, and in the air */
const POOL = 'varying vec3 vAt; varying vec2 vUv; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }'
/** Gold, with a lid nobody remembers taking off. It wants touching, and then it wants leaving alone for a while. */
function Braziers() {
  const lit = useRef<(Group | null)[]>([]), embers = useRef<(Mesh | null)[]>([]), made = useMemo(() => {
    const kits = BRAZIERS.map(({ at, yaw }) => cutAt(at, yaw, pen => {
      const GOLD = '#d9a83e', OLD = '#a67a2a'; pen.stand(0, 0, 0).box('iron', [0.34, 0.62, 0.05], [0, -0.1, 0.025], OLD).box('iron', [0.24, 0.5, 0.05], [0, -0.1, 0.05], GOLD).wire([[0, -0.3, 0.06], [0, -0.34, 0.28], [0, -0.16, 0.42]], 0.03, GOLD, 5).rod('iron', [0, -0.16, 0.42], [0, 0.02, 0.42], 0.07, GOLD, 10, 0.24).rod('iron', [0, 0.02, 0.42], [0, 0.07, 0.42], 0.26, OLD, 10, 0.26).rod('flat', [0, 0.05, 0.42], [0, 0.075, 0.42], 0.215, '#2a1c12', 10)
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; pen.rod('iron', [Math.sin(a) * 0.24, 0.06, 0.42 + Math.cos(a) * 0.24], [Math.sin(a) * 0.27, 0.2, 0.42 + Math.cos(a) * 0.27], 0.016, GOLD, 4, 0.002) } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) pen.box('iron', [0.2 - i * 0.03, 0.05, 0.02], [s * (0.2 + i * 0.025), 0.1 + i * 0.07, 0.05], GOLD, [0, 0, s * (0.5 + i * 0.2)])
    })), fire = flames([{ at: [0, 0.2, 0], size: 4.4 }, { at: [-0.09, 0.16, 0.05], size: 3.2 }, { at: [0.1, 0.16, -0.04], size: 3 }], ['vec3( 1.0, 0.72, 0.22 )', 'vec3( 1.0, 0.98, 0.86 )'])
    const pool = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: breath.time }, vertexShader: POOL, fragmentShader: 'varying vec2 vUv; uniform float uTime; void main() { vec2 p = vUv * 2.0 - 1.0; float d = length( p ); if ( d > 1.0 ) discard; float a = atan( p.y, p.x ), rays = 0.5 + 0.5 * sin( a * 12.0 + uTime * 0.6 ); float edge = smoothstep( 0.93, 0.97, d ) * smoothstep( 1.0, 0.985, d ); float k = pow( 1.0 - d, 1.4 ) * 0.62 + rays * smoothstep( 1.0, 0.4, d ) * 0.12 + edge * 0.6; gl_FragColor = vec4( vec3( 1.0, 0.78, 0.36 ) * k, k ); \n#include <colorspace_fragment>\n }' })
    const dome = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: breath.time }, vertexShader: 'varying vec3 vN, vEye; void main() { vec4 at = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vEye = - at.xyz; gl_Position = projectionMatrix * at; }', fragmentShader: 'varying vec3 vN, vEye; uniform float uTime; void main() { float k = pow( 1.0 - abs( dot( normalize( vN ), normalize( vEye ) ) ), 3.0 ) * 0.2 * ( 0.9 + 0.1 * sin( uTime * 3.0 ) ); gl_FragColor = vec4( vec3( 1.0, 0.82, 0.46 ) * k, k ); \n#include <colorspace_fragment>\n }' })
    return { kits, fire, pool, dome, skins: skins(), soft: softSheet() }
  }, [])
  useEffect(() => () => { drop(made.kits); made.fire.shape.dispose(); made.fire.material.dispose(); made.pool.dispose(); made.dome.dispose(); made.skins.dispose(); made.soft.dispose() }, [made])
  useFrame(() => { const now = performance.now(); BRAZIERS.forEach((_, i) => { const k = burning(i, now), n = lit.current[i], e = embers.current[i]; if (n) { n.visible = k > 0.01; n.scale.setScalar(0.35 + 0.65 * k) } if (e) { const r = ready('fire', i, now), m = e.material as MeshBasicMaterial; m.color.setRGB(r ? 2.2 + Math.sin(now * 0.004 + i) * 0.5 : 0.2 + rested('fire', i, now) * 0.5, r ? 1.05 : 0.1, r ? 0.3 : 0.03) } }) })
  return <>{BRAZIERS.map(({ at, yaw }, i) => <group key={i} position={[...at]} rotation={[0, yaw, 0]} name={`brazier-${i}`}>
    {made.kits[i].map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}
    <mesh ref={n => { embers.current[i] = n }} position={[0, 0.085, 0.42]} rotation={[-E, 0, 0]} raycast={nothing}><circleGeometry args={[0.2, 12]} /><meshBasicMaterial color="#ff8a2a" fog={false} /></mesh>
    <Spot at={[0, 0.02, 0.36]} wide={0.75} tall={0.8} what="fire" which={i} />
    <group ref={n => { lit.current[i] = n }} visible={false} position={[0, 0, 0.42]}>
      <mesh geometry={made.fire.shape} material={made.fire.material} frustumCulled={false} raycast={nothing} renderOrder={9} />
      <mesh position={[0, -1.32, 0]} rotation={[-E, 0, 0]} material={made.pool} raycast={nothing} renderOrder={5}><planeGeometry args={[HOLY.reach * 2, HOLY.reach * 2]} /></mesh>
      <mesh position={[0, -1.3, 0]} material={made.dome} raycast={nothing} renderOrder={8}><sphereGeometry args={[HOLY.reach, 32, 12, 0, Math.PI * 2, 0, E]} /></mesh>
      <sprite scale={[3.4, 3.4, 1]} position={[0, 0.3, 0]} raycast={nothing} renderOrder={9}><spriteMaterial map={made.soft} color="#ffcf7a" transparent opacity={0.7} blending={AdditiveBlending} depthWrite={false} fog={false} /></sprite>
    </group>
  </group>)}</>
}

/** Two tons of it, and a rope anybody can reach */
function Bell() {
  const bell = useRef<Group>(null), rope = useRef<Group>(null), made = useMemo(() => ({ skins: skins(), bell: cutAt([TOWER.x, TOWER.bell, TOWER.z], 0, pen => {
    const B = '#8a7440', D = '#6a5628'; pen.stand(0, 0, 0); for (const [y0, y1, r0, r1] of [[-1.25, -1.1, 1.02, 0.96], [-1.1, -0.6, 0.96, 0.7], [-0.6, 0.1, 0.7, 0.56], [0.1, 0.4, 0.56, 0.4], [0.4, 0.55, 0.4, 0.14]]) pen.rod('iron', [0, y0, 0], [0, y1, 0], r0, y0 < -1.2 ? D : B, 16, r1, false); pen.rod('flat', [0, -1.2, 0], [0, -1.18, 0], 0.98, '#0a0806', 16).rod('iron', [0, -0.4, 0], [0, -1.35, 0], 0.04, D, 6).ball('iron', [0.14, 0.16, 0.14], [0, -1.4, 0], D, 1).rod('iron', [0, 0.5, 0], [0, 1.5, 0], 0.12, '#3a352e', 6).wire([[0.55, -0.2, 0.42], [0.62, -0.6, 0.38], [0.7, -0.75, 0.5], [0.76, -1.24, 0.6]], 0.012, '#0c0a08', 3)
  }), rope: cutAt([TOWER.x, 2, TOWER.z], 0, pen => { pen.stand(0, 0, 0).rod('straw', [0, 0.3, 0], [0, TOWER.bell - 1.6, 0], 0.026, '#b89a68', 6, 0.026, false).rod('paper', [0, 0, 0], [0, 0.75, 0], 0.052, '#8e2430', 8).rod('straw', [0, -0.22, 0], [0, 0, 0], 0.07, '#b89a68', 8, 0.04).ball('straw', [0.06, 0.06, 0.06], [0, 0.82, 0], '#b89a68', 1) }) }), [])
  useEffect(() => () => { drop([made.bell, made.rope]); made.skins.dispose() }, [made])
  useFrame(() => { const t = rung(performance.now()), k = t < 9 ? Math.exp(-t * 0.42) : 0; if (bell.current) bell.current.rotation.z = Math.sin(t * 3.7) * 0.62 * k; if (rope.current) rope.current.position.y = TOWER.rope - 0.25 - (k ? Math.max(0, Math.sin(t * 3.7 + 0.5)) * 0.42 * k : 0) })
  return <group position={[TOWER.x, 0, TOWER.z]} name="bell"><group position={[0, TOWER.bell + 1.6, 0]}><group ref={bell}><group position={[0, -1.6, 0]}>{made.bell.map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}</group></group></group>
    <group ref={rope} position={[0, TOWER.rope - 0.25, 0]}>{made.rope.map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.skins.wear(skin)} raycast={nothing} />)}</group>
    {[0, E].map(yaw => <Spot key={yaw} at={[0, TOWER.rope, 0]} yaw={yaw} wide={0.6} tall={1.2} what="bell" which={0} />)}</group>
}

/** His own, a long time ago. Half of it is still there, and it will not sit straight. */
function CrookedHalo() {
  return <group position={[...MANOR_BREAK.at]} rotation={[0, MANOR_BREAK.yaw, 0]}><group position={[0.03, 0.99, 0]} rotation={[0.28, 0, -0.42]}><mesh rotation={[E, 0, 0.7]} raycast={nothing}><torusGeometry args={[0.15, 0.013, 6, 26, Math.PI * 1.72]} /><meshBasicMaterial color={[1.5, 1.1, 0.42]} fog={false} /></mesh><mesh position={[0.02, -0.09, -0.12]} rotation={[0.5, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.005, 0.005, 0.2, 4]} /><meshBasicMaterial color="#6a5228" /></mesh></group></group>
}
const HAZE: Card[] = [[0, 0.5, -26, 7, 1.7], [-32, 0.5, -8, 7, 1.7], [-34, 0.5, -26, 6, 1.5], [0, 0.4, 4, 6, 1.4], [20, 0.5, 34, 6, 1.5], [-20, 0.5, 34, 6, 1.5], [16, 0.4, 18, 3, 1.2], [-32, 9.6, -36, 5, 1.6], [34, 0.4, 4, 5, 1.2], [-62, 0.5, -60, 9, 1.7], [-80, 0.4, -48, 7, 1.4], [0, 0.4, -62, 9, 1.3], [62, 0.5, -70, 9, 1.6], [80, 0.4, -46, 6, 1.4], [-68, 0.5, -8, 6, 1.6], [-84, 0.5, 18, 6, 1.5], [-20, 0.6, 58, 12, 2], [24, 0.6, 66, 12, 2], [-64, 0.6, 70, 12, 2], [66, 0.6, 52, 12, 2], [66, 0.4, 20, 7, 1.3]].map(([x, y, z, wide, tall]) => ({ at: [MANOR.x + x, y, MANOR.z + z], wide, tall, colour: '#5a5068', power: 0.17 }))
/** What there is over the yard and the garden instead of a ceiling: a good deal of nothing, some stars, and a moon with something the matter with it */
function Night() {
  const made = useMemo(() => {
    const map = softSky(), over = new SphereGeometry(138, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, -4, 0), at = over.getAttribute('position'), uv = over.getAttribute('uv') as BufferAttribute; for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / 96, at.getZ(i) / 96)
    return { map, over, halo: softSheet() }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.halo.dispose(); made.over.dispose() }, [made])
  // It is as far off from one end of the yard as it is from the other, the way a sky is
  const root = useRef<Group>(null); useFrame(({ camera }) => { const g = root.current; if (!g) return; camera.getWorldPosition(v); g.position.set(v.x - MANOR.x, 0, v.z - MANOR.z); g.visible = MANOR_ROOMS.some(r => r.sky && g.position.x > r.x[0] - 5 && g.position.x < r.x[1] + 5 && g.position.z > r.z[0] - 5 && g.position.z < r.z[1] + 5) || v.y > 14 })
  return <group ref={root}><mesh geometry={made.over} raycast={nothing} name="night"><meshBasicMaterial map={made.map} fog={false} side={DoubleSide} /></mesh>
    <group position={[-38, 46, -76]} rotation={[0.52, 0.42, 0]}><mesh raycast={nothing}><circleGeometry args={[6.6, 56]} /><meshBasicMaterial color="#e9b48a" fog={false} toneMapped={false} /></mesh>{([[-2, 1.5, 1.6], [2, -1.3, 2], [0.8, 3.7, 1], [-3, -2.5, 1.2], [3.7, 2.3, 0.7]] as const).map(([x, y, r]) => <mesh key={x} position={[x, y, 0.05]} raycast={nothing}><circleGeometry args={[r, 26]} /><meshBasicMaterial color="#c98a66" fog={false} toneMapped={false} /></mesh>)}
      <mesh position={[0, 0, -0.1]} raycast={nothing}><planeGeometry args={[44, 44]} /><meshBasicMaterial map={made.halo} color="#c8603c" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh></group></group>
}
/** Clouds, mostly, and holes in them with stars in. It repeats, and nobody has ever stood still under it for long enough to notice. */
function softSky() {
  const canvas = document.createElement('canvas'), S = canvas.width = canvas.height = 1024, pen = canvas.getContext('2d')!, r = dice(2027); pen.fillStyle = '#0a0b18'; pen.fillRect(0, 0, S, S)
  for (let i = 0; i < 520; i++) { const k = r(); pen.fillStyle = `rgba(${k < 0.2 ? '255,214,190' : '214,224,255'},${0.35 + r() * 0.65})`; pen.fillRect(r() * S, r() * S, k > 0.94 ? 3 : 1.6, k > 0.94 ? 3 : 1.6) }
  for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, w = 60 + r() * 170; for (const X of [x - S, x, x + S]) for (const Y of [y - S, y, y + S]) { if (X + w < 0 || X - w > S || Y + w < 0 || Y - w > S) continue; const g = pen.createRadialGradient(X, Y, 0, X, Y, w); g.addColorStop(0, i % 3 ? 'rgba(32,34,58,0.4)' : 'rgba(58,34,60,0.34)'); g.addColorStop(1, 'rgba(20,20,40,0)'); pen.fillStyle = g; pen.fillRect(X - w, Y - w, w * 2, w * 2) } }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.wrapS = map.wrapT = RepeatWrapping; map.anisotropy = 4; return map
}
function Haze() { const map = useMemo(softSheet, []); useEffect(() => () => map.dispose(), [map]); return <Cards cards={HAZE} map={map} add={false} drift /> }
const CELLS = [22, 19] as const
/** ABADDON'S EVIL MANOR CASTLE. Only drawn, or heard, while somebody is in it. */
export function Manor({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []); useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => { const hear = (_: string, play: Play) => { if (play.kind === 'manor') setOff(play.what, play.which, false) }; vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear); settle() } }, [])
  useFrame(() => setWorks(performance.now()))
  return <TouchContext.Provider value={touchables}>
    <YardMesh yard={manorYard} mood={GLOOM} cells={CELLS} far={98} />
    <group position={[MANOR.x, 0, MANOR.z]}><Night /><Pictures /><Candles /><Bookcases /><Portcullises /><Braziers /><Bell /><Beams /></group>
    <Haze />
    <SmokeBreak {...MANOR_BREAK} /><CrookedHalo />
  </TouchContext.Provider>
}
