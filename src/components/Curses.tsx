import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, MathUtils, Object3D, ShaderMaterial, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh } from 'three'
import { useFlashlight } from '@/hooks/useFlashlight'
import { jolt } from '@/lib/cameraFeel'
import { climb, CURSE_IDS, CURSES, GOLDEN, timesFor, timesText } from '@/lib/curses'
import { from, playSnarlSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { vrMultiplayer } from '@/lib/multiplayer'
import { HUNTER, ShaftHunter } from '@/lib/shaftHunter'
import { playClawSound, playLeapSound } from '@/lib/shaftSounds'
import { EYE_HEIGHT } from '@/lib/startHeight'
import { uiClick } from '@/lib/uiAudio'
import { MonsterFigure } from './TheMonster'

/** The curses, for anybody who finds a lift shaft full of melted steel a bit easy, and what three in a row looks like. The rules are in lib/curses.ts. */
const nothing = () => {}
export const useClimb = () => useSyncExternalStore(climb.subscribe, climb.get, climb.before)

/** On the page: four things to tick, and what that comes to */
export function CursePicker() {
  const { wanted, running, streak } = useClimb(), times = timesFor(wanted)
  return <fieldset className="border border-[var(--warn)]/40 bg-black/35 p-3" data-testid="curses">
    <legend className="px-1.5 font-stencil text-lg leading-none text-[var(--warn)]">Curses</legend>
    <div className="grid grid-cols-2 gap-2">
      {CURSE_IDS.map(id => <button key={id} type="button" role="switch" aria-checked={wanted.includes(id)} data-curse={id} title={CURSES[id].note} onClick={() => { uiClick(); climb.toggle(id) }}
        className={`key !min-h-0 !px-2.5 !py-2 text-left text-sm leading-tight ${wanted.includes(id) ? 'key-warn' : 'opacity-80'}`}>
        <span className="flex justify-between gap-2 font-semibold"><span>{CURSES[id].name}</span><span className="shrink-0">+{CURSES[id].bonus * 100}%</span></span>
        <span className="mt-0.5 block text-xs font-normal opacity-80">{CURSES[id].note}</span>
      </button>)}
    </div>
    <p className="mt-2 text-sm text-[var(--quiet)]"><span className="font-semibold text-[var(--text)]" data-testid="curse-times">{wanted.length ? `${timesText(times)} DNA` : 'No curses. Ordinary DNA'}</span>{running ? '. Changes count from your next start.' : wanted.length ? ', once a day for each climb, like any other.' : '.'}</p>
    <p className="mt-1 text-sm text-[var(--quiet)]" data-testid="climb-streak">{streak >= GOLDEN ? `${streak} climbs in a row. You are golden, and everybody on the ship can see it.` : streak ? `${streak} in a row. ${GOLDEN} and you glow gold on the ship.` : `${GOLDEN} climbs in a row without a burn and you glow gold on the ship.`}</p>
  </fieldset>
}

/** The lamps are out, so the torch comes on by itself, and goes back to how it was afterwards. After that it is up to them. */
export function CurseTorch() {
  const { enabled, toggle } = useFlashlight(), latest = useRef({ enabled, toggle })
  useEffect(() => { latest.current = { enabled, toggle } })
  useEffect(() => {
    if (latest.current.enabled) return
    latest.current.toggle(); latest.current.enabled = true
    return () => { if (latest.current.enabled) { latest.current.toggle(); latest.current.enabled = false } }
  }, [])
  return null
}

/** Mr. Peanut, on the wall, after you. Only ever here for people who asked. */
export function OnTheWall({ feet, ceiling, onCaught }: { feet: RefObject<Vector3>; ceiling: number; onCaught: () => void }) {
  const hunter = useMemo(() => new ShaftHunter(ceiling), [ceiling]), body = useRef<Group>(null), lean = useRef<Group>(null), s = useRef({ hand: 0, y: 0, yaw: 0 })
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __hunter?: ShaftHunter }).__hunter = hunter }, [hunter])
  useFrame(({ clock }, delta) => {
    const node = body.current, tilt = lean.current; if (!node || !tilt) return
    const dt = Math.min(delta, 0.05), news = hunter.step(dt, feet.current, climb.get().running), { at, doing, time } = hunter, x = s.current, t = clock.elapsedTime
    if (news === 'winding') { from(at, () => playSnarlSound(1)); buzz('both', 0.5, 220) }
    if (news === 'leaping') { from(at, () => playLeapSound(1)); jolt(0.12) }
    if (news === 'resting') from(at, () => playClawSound(1))
    node.visible = doing !== 'waiting'; node.position.copy(at)
    // Hand over hand, and every one of them is heard
    const climbed = Math.abs(at.y - x.y); x.y = at.y; if (doing === 'climbing' && climbed < 1 && (x.hand += climbed) > 0.72) { x.hand = 0; from(at, near => playClawSound(0.75 * near), 16) }
    const to = Math.atan2(feet.current.x - at.x, feet.current.z - at.z); x.yaw += Math.atan2(Math.sin(to - x.yaw), Math.cos(to - x.yaw)) * (1 - Math.exp(-7 * dt)); node.rotation.y = x.yaw
    // Flat to the wall while he climbs, drawn back while he thinks about it, and all the way over once he has thought
    const over = doing === 'leaping' ? 1.15 : doing === 'winding' ? -0.3 : doing === 'back' ? -0.5 : 0.12
    tilt.rotation.x = MathUtils.damp(tilt.rotation.x, over, doing === 'leaping' ? 18 : 8, dt); tilt.rotation.z = doing === 'climbing' ? Math.sin(at.y * 4.4) * 0.22 : doing === 'winding' ? Math.sin(t * 46) * 0.03 * Math.min(1, time * 2) : 0
    if (news === 'caught') onCaught()
  })
  return <group ref={body} visible={false} name="on-the-wall"><group ref={lean} scale={1.25}><MonsterFigure beast="peanut" /></group></group>
}
/** He can take his time arriving. The shaft does not wait for him. */
export const ShaftMonster = (props: Parameters<typeof OnTheWall>[0]) => <Suspense fallback={null}><OnTheWall {...props} /></Suspense>

// ---- Three in a row -------------------------------------------------------------------------------
const GOLD = { shell: { value: new Vector3(1, 0.66, 0.16) } }
const flame = () => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { tint: GOLD.shell, time: { value: 0 }, loud: { value: 1 } },
  vertexShader: 'varying vec2 vAt; varying vec3 vOut, vEye; void main() { vAt = uv; vec4 at = modelViewMatrix * vec4( position, 1.0 ); vOut = normalize( normalMatrix * normal ); vEye = normalize( -at.xyz ); gl_Position = projectionMatrix * at; }',
  fragmentShader: 'uniform vec3 tint; uniform float time, loud; varying vec2 vAt; varying vec3 vOut, vEye; void main() { float a = vAt.x * 6.2832, lick = 0.55 + 0.25 * sin( a * 5.0 + time * 2.1 - vAt.y * 7.0 ) + 0.2 * sin( a * 9.0 - time * 3.3 - vAt.y * 11.0 ), side = 1.0 - 0.55 * abs( dot( normalize( vOut ), vEye ) ); gl_FragColor = vec4( tint * loud * lick * side * pow( 1.0 - vAt.y, 1.7 ), 1.0 ); }' })
const pool = () => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { tint: GOLD.shell, time: { value: 0 }, loud: { value: 1 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'uniform vec3 tint; uniform float time, loud; varying vec2 vAt; void main() { float r = length( vAt ), ring = exp( -pow( ( r - 0.62 ) * 9.0, 2.0 ) ), glow = max( 0.0, 1.0 - r ); gl_FragColor = vec4( tint * loud * ( ring * ( 0.75 + 0.2 * sin( time * 2.6 ) ) + glow * 0.4 ), 1.0 ); }' })
const SPARKS = 16
/** `own` is the wearer's side of it: kept low, so that being magnificent does not get in the way of seeing. */
function Aura({ own = false, put }: { own?: boolean; /** Feet. False when there is nobody to put it on */ put: (at: Vector3) => boolean }) {
  const root = useRef<Group>(null), sparks = useRef<InstancedMesh>(null), shell = useRef<Mesh>(null), [skins] = useState(() => ({ shell: flame(), floor: pool() })), v = useMemo(() => ({ at: new Vector3(), one: new Object3D() }), []), tall = own ? 0.5 : 1.4
  useEffect(() => () => { skins.shell.dispose(); skins.floor.dispose() }, [skins])
  useFrame(({ clock }) => {
    const node = root.current, all = sparks.current; if (!node || !all) return
    node.visible = put(v.at); if (!node.visible) return
    const t = clock.elapsedTime; node.position.copy(v.at); skins.shell.uniforms.time.value = skins.floor.uniforms.time.value = t; skins.shell.uniforms.loud.value = own ? 0.3 : 0.62
    for (let i = 0; i < SPARKS; i++) { const up = (t * (0.32 + i % 5 * 0.07) + i * 0.37) % 1, a = i * 2.4 + t * 0.7, r = 0.42 + Math.sin(i * 1.7 + t) * 0.08; v.one.position.set(Math.sin(a) * r, up * tall * 1.1, Math.cos(a) * r); v.one.rotation.set(t * 2 + i, t * 3, 0); v.one.scale.setScalar(0.017 * Math.sin(up * Math.PI)); v.one.updateMatrix(); all.setMatrixAt(i, v.one.matrix) }
    all.instanceMatrix.needsUpdate = true
  })
  return <group ref={root} name="golden-aura" visible={false}>
    <mesh ref={shell} material={skins.shell} position={[0, tall / 2, 0]} raycast={nothing}><cylinderGeometry args={[own ? 0.62 : 0.5, 0.42, tall, 36, 1, true]} /></mesh>
    <mesh material={skins.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} raycast={nothing}><planeGeometry args={[1.7, 1.7]} /></mesh>
    <instancedMesh ref={sparks} args={[undefined, undefined, SPARKS]} frustumCulled={false} raycast={nothing}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color="#ffd976" toneMapped={false} /></instancedMesh>
  </group>
}
/** Everybody on the ship who has earned one, and this player if they have */
export function GoldenAuras({ feet }: { feet: RefObject<Vector3> }) {
  const { streak } = useClimb(), [theirs, setTheirs] = useState<readonly string[]>([])
  useFrame(() => {
    const now = [...vrMultiplayer.players.values()].filter(p => p.aura && p.map === 'ship' && p.id !== vrMultiplayer.localId && !p.unseen && !vrMultiplayer.blocked.has(p.id)).map(p => p.id)
    if (now.join() !== theirs.join()) setTheirs(now)
  })
  const eye = useMemo(() => new Vector3(), []), camera = useRef<Object3D>(null)
  useFrame(({ camera: now }) => { camera.current = now })
  return <>
    {streak >= GOLDEN && <Aura own put={at => { if (!camera.current) return false; camera.current.getWorldPosition(eye); at.set(eye.x, feet.current.y, eye.z); return true }} />}
    {theirs.map(id => <Aura key={id} put={at => { const them = vrMultiplayer.players.get(id); if (!them) return false; const [x, y, z] = them.head.position; at.set(x, Math.max(0, y - EYE_HEIGHT * (them.small ? 0.1 : 1)), z); return true }} />)}
  </>
}
