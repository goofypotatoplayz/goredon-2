import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { FONTS, Text } from './GameText'
import { AdditiveBlending, Fog, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { RefObject } from 'react'
import { HUNT_SECONDS } from '@/lib/btm'
import { dice } from '@/lib/cargoTextures'
import { from, playLeverSound, playSmokeSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { breath } from '@/lib/mallLook'
import { mallRun } from '@/lib/mallRun'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { CRATER } from '@/lib/warPlaces'
import { BEAMS, BUTTONS, FIRES, letSmoke, SIREN_FROM, smokeReady, smokeThick, TRENCH, WAR_BREAK, warSmoke, WARZONE } from '@/lib/warzone'
import { nothing } from './MallParts'
import { SmokeBreak } from './SmokeBreak'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { Flames, WarSky } from './WarSky'
import { Puddle, WarAir } from './WarAir'
import { WarMesh } from './WarMesh'

/** What one of the buttons lets off: enough of it to fill the trench from one end to the other */
function SmokeScreen() {
  const mesh = useRef<Mesh>(null), made = useMemo(() => {
    const r = dice(29), spots: number[] = []; for (const { x, z } of TRENCH) for (let a = x[0]; a < x[1]; a += 2.7) for (let b = z[0]; b < z[1]; b += 2.7) spots.push(a + r() * 2, WARZONE.deep + 1 + r() * 3.6, b + r() * 2, r())
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.instanceCount = spots.length / 4; shape.setAttribute('aAt', new InstancedBufferAttribute(Float32Array.from(spots), 4))
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uThick: { value: 0 }, uTime: breath.time, uCloud: breath.cloud }, vertexShader: 'attribute vec4 aAt; uniform float uTime, uThick; varying vec2 vUv; varying float vSeed, vNear; void main() { vUv = position.xy; vSeed = aAt.w; float turn = aAt.w * 6.0 + uTime * 0.22 * ( aAt.w - 0.5 ); vec3 at = aAt.xyz + vec3( sin( uTime * 0.4 + aAt.w * 30.0 ) * 0.5, ( uThick - 1.0 ) * 1.6, 0.0 ); vec4 p = viewMatrix * modelMatrix * vec4( at, 1.0 ); vNear = smoothstep( 0.2, 1.8, -p.z ); p.xy += mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) ) * position.xy * ( 4.0 + aAt.w * 2.0 ) * ( 0.5 + 0.5 * uThick ); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uThick; uniform sampler2D uCloud; varying vec2 vUv; varying float vSeed, vNear; void main() { float n = texture2D( uCloud, vUv * 0.5 + vSeed * 5.0 ).r, a = smoothstep( 0.52, 0.06, length( vUv ) + ( n - 0.5 ) * 0.34 ) * uThick * ( 0.35 + 0.65 * vNear ) * 0.8; if ( a < 0.01 ) discard; gl_FragColor = vec4( vec3( 0.42, 0.4, 0.38 ) * ( 0.75 + 0.5 * n ), a ); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })
    return { shape, material }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  useFrame(() => { const k = made.material.uniforms.uThick.value = smokeThick(performance.now()); if (mesh.current) mesh.current.visible = k > 0 })
  return <mesh ref={mesh} geometry={made.shape} material={made.material} frustumCulled={false} raycast={nothing} renderOrder={9} visible={false} />
}
const v = new Vector3()
/** Presses one, here and in everybody else's game */
function press(which: 0 | 1, mine: boolean) {
  const now = performance.now(), [x, y, z] = BUTTONS[which].at; v.set(WARZONE.x + x, y, WARZONE.z + z)
  if (!smokeReady(which, now)) { if (mine) from(v, near => playLeverSound(0.25 * near), 18); return }
  letSmoke(which, now); from(v, near => playLeverSound(0.8 * near), 26); from(v.set(WARZONE.x, 0, WARZONE.z), () => playSmokeSound(1)); if (mine) { buzz('both', 0.5, 90); vrMultiplayer.play({ kind: 'smoke', which }) }
}
/** A red button in a yellow box, and a lamp over it that is green for as long as it is worth pressing */
function SmokeButton({ which }: { which: 0 | 1 }) {
  const { at, yaw } = BUTTONS[which], lamp = useRef<Mesh<never, MeshBasicMaterial>>(null)
  useFrame(() => { const ready = smokeReady(which, performance.now()); lamp.current?.material.color.setRGB(ready ? 0.3 : 1.6, ready ? 2.2 : 0.2, ready ? 0.5 : 0.1) })
  return <group position={[...at]} rotation={[0, yaw, 0]} name="smoke-button">
    <mesh raycast={nothing} position={[0, 0.03, -0.07]}><boxGeometry args={[0.56, 0.66, 0.1]} /><meshStandardMaterial color="#b98a1c" roughness={0.75} metalness={0.3} /></mesh>
    <mesh raycast={nothing} position={[0, 0.03, -0.018]}><boxGeometry args={[0.46, 0.56, 0.02]} /><meshStandardMaterial color="#2a2a26" roughness={0.9} /></mesh>
    <mesh ref={lamp} raycast={nothing} position={[0, 0.27, 0.006]}><sphereGeometry args={[0.024, 10, 8]} /><meshBasicMaterial fog={false} /></mesh>
    <Text font={FONTS.stencil} position={[0, 0.195, 0]} fontSize={0.082} color="#efe2b4" anchorX="center" anchorY="middle" raycast={nothing}>SMOKE</Text>
    <Text position={[0, -0.2, 0]} fontSize={0.03} color="#cfc6a4" anchorX="center" anchorY="middle" raycast={nothing}>FILLS THE TRENCH FOR 6 SECONDS</Text>
    <group position={[0, 0, 0.03]}><BoardButton y={0} width={0.24} height={0.24} label="" color="#b3180f" onPress={() => press(which, true)} /></group>
  </group>
}
/** Metres: far enough to see the other end of it from the top of a tower. Everywhere else in the building stops a good deal sooner. */
const FAR = 330, /** Where the haze starts, and where there is nothing else */ NEAR = 34, HAZE = 300
function LongSight() {
  const root = useRef<Group>(null), was = useRef(0), camera = useThree(s => s.camera) as PerspectiveCamera
  useEffect(() => () => { if (was.current) { camera.far = was.current; camera.updateProjectionMatrix(); was.current = 0 } }, [camera])
  useFrame(({ scene }) => { let here = true; for (let up: Group['parent'] = root.current; up; up = up.parent) here &&= up.visible; if (here && scene.fog instanceof Fog) { scene.fog.near = NEAR; scene.fog.far = HAZE } if (here === was.current > 0) return; if (here) { was.current = camera.far; camera.far = FAR } else { camera.far = was.current; was.current = 0 } camera.updateProjectionMatrix() })
  return <group ref={root} />
}
/** THE WAR ZONE. Only drawn, or heard, while somebody is in it. */
export function WarZone({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []); useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => { const hear = (_: string, play: Play) => { if (play.kind === 'smoke') press(play.which as 0 | 1, false) }; vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear); warSmoke.since = -1e9; warSmoke.pressed = [-1e9, -1e9] } }, [])
  // `left` only changes when the match says so. In between, it is counted.
  const told = useRef({ left: -1, at: 0 }), seconds = () => { const { match } = mallRun, x = told.current, now = performance.now(); if (match.phase !== 'hunt') return now / 1000 % 6000; if (match.left !== x.left) { x.left = match.left; x.at = now } return HUNT_SECONDS - match.left + Math.min(1, (now - x.at) / 1000) }
  return <TouchContext.Provider value={touchables}>
    <WarMesh /><LongSight />
    <WarSky x={WARZONE.x} z={WARZONE.z} half={HALF} beams={BEAMS} clock={seconds} seed={seed} siren={() => mallRun.match.phase === 'hunt' && mallRun.match.left > 0 && mallRun.match.left <= SIREN_FROM} />
    <group position={[WARZONE.x, 0, WARZONE.z]}><Puddle {...CRATER} r={CRATER.r - 0.6} y={CRATER.water} /><WarAir clock={seconds} seed={seed} /><Flames fires={FIRES} /><SmokeScreen /><Suspense fallback={null}><SmokeButton which={0} /><SmokeButton which={1} /></Suspense>
      {BUTTONS.map(({ yaw }, i) => <mesh key={yaw} position={[i ? 19 : -19, 2.28, i ? 25.2 : -25.2]} raycast={nothing} renderOrder={5}><sphereGeometry args={[0.09, 10, 8]} /><meshBasicMaterial color={[1.4, 0.8, 0.35]} transparent opacity={0.6} blending={AdditiveBlending} depthWrite={false} fog={false} /></mesh>)}
    </group>
    <SmokeBreak {...WAR_BREAK} />
  </TouchContext.Provider>
}
const seed = () => mallRun.match.n, HALF = [WARZONE.east, WARZONE.south] as const
