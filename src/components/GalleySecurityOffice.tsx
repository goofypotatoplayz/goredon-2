import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, PerspectiveCamera, SRGBColorSpace, ShaderMaterial, Vector3, WebGLRenderTarget } from 'three'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import { firstPersonOnly } from '@/lib/filming'
import { LURE } from '@/lib/galleySecurityOffice'
import { from, playBlastDoorSound, playLureSound, playOfficeKeySound, playPowerDownSound, playStaticSound, playStripLightSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { nightShift } from '@/lib/nightShift'
import { CAMS, DOORS, HOUSE_LAMPS, roomUp, UP } from '@/lib/nuthouse'
import type { OfficeButton } from '@/lib/nutNews'
import { FONTS, Text } from './GameText'
import { useFingertips, type Touchable } from './VRLobbyBoard'

const nothing = () => {}
type V = readonly [number, number, number]
/** Every button in there: where it is, which way it faces, and what somebody has written on it */
const KEYS: readonly { id: OfficeButton; at: V; yaw: number; wide: number; words: string; lit: string }[] = [
  { id: 'door-0', at: [-1.95, UP + 0.98, 18.72], yaw: 0, wide: 0.2, words: 'DOOR', lit: '#ff3b24' }, { id: 'light-0', at: [-1.95, UP + 0.7, 18.72], yaw: 0, wide: 0.2, words: 'LIGHT', lit: '#fff1b8' },
  { id: 'door-1', at: [-1.95, UP + 0.98, 23.28], yaw: Math.PI, wide: 0.2, words: 'DOOR', lit: '#ff3b24' }, { id: 'light-1', at: [-1.95, UP + 0.7, 23.28], yaw: Math.PI, wide: 0.2, words: 'LIGHT', lit: '#fff1b8' },
  ...CAMS.map((c, i) => ({ id: `cam-${i + 1}` as OfficeButton, at: [-0.5, UP + 0.69, 19.16 + i * 0.25] as V, yaw: -Math.PI / 2, wide: 0.2, words: `${i + 1}`, lit: '#7dffa0' })), { id: 'lure', at: [-0.5, UP + 0.69, 20.29], yaw: -Math.PI / 2, wide: 0.34, words: 'TAPE', lit: '#ffb03a' },
]
const HIGH = 0.17
/** The monitor: where the middle of the glass is, and its size */
const GLASS = { at: [-0.2, UP + 1.2, 19.75] as V, wide: 1.36, tall: 0.765 }, PICTURE = { width: 384, height: 216, every: 0.15, reach: 5.5 }
const isDown = (id: OfficeButton) => { const { office } = nightShift, n = Number(id.slice(-1)); return id.startsWith('door') ? office.doors[n] : id.startsWith('light') ? office.lights[n] : id === 'lure' ? office.lure.left > 0 : office.cam === n }

/** A rubber button in a steel box. A fingertip in a headset; F or the mouse for anybody looking straight at it. */
function Key({ spec, touchables }: { spec: typeof KEYS[number]; touchables: Set<Touchable> }) {
  const group = useRef<Group>(null), cap = useRef<Mesh>(null), sunk = useRef(0)
  useEffect(() => { const item = { group, width: spec.wide + 0.04, height: HIGH + 0.03, press: () => { nightShift.press(spec.id); buzz('both', 0.5, 45) } }; touchables.add(item); return () => { touchables.delete(item) } }, [spec, touchables])
  useFrame((_, delta) => {
    if (!cap.current) return
    const on = nightShift.office.dark < 0 && isDown(spec.id), glow = cap.current.material as MeshStandardMaterial; sunk.current = MathUtils.damp(sunk.current, on ? 1 : 0, 18, delta); cap.current.position.z = 0.036 - sunk.current * 0.014
    glow.emissive.set(spec.lit); glow.emissiveIntensity = nightShift.office.dark >= 0 ? 0 : on ? 1.5 : nightShift.aimed === spec.id ? 0.55 : 0.12
  })
  return <group ref={group} position={[...spec.at]} rotation={[0, spec.yaw, 0]}>
    <mesh raycast={nothing}><boxGeometry args={[spec.wide + 0.05, HIGH + 0.05, 0.05]} /><meshStandardMaterial color="#2b2e28" roughness={0.6} metalness={0.4} /></mesh>
    <mesh ref={cap} raycast={nothing}><boxGeometry args={[spec.wide, HIGH, 0.035]} /><meshStandardMaterial color="#6b6a5c" roughness={0.75} /></mesh>
    <Text raycast={nothing} position={[0, 0, 0.0575]} font={FONTS.stencil} fontSize={spec.words.length > 1 ? 0.058 : 0.1} color="#14150f" anchorX="center" anchorY="middle">{spec.words}</Text>
  </group>
}

/** Two of them, up in the wall over the way through until somebody wants them down */
function BlastDoors() {
  const doors = useRef<Array<Group | null>>([]), drop = useRef([0, 0])
  useFrame((_, delta) => doors.current.forEach((n, i) => { if (!n) return; const to = nightShift.office.doors[i] ? 1 : 0, now = drop.current[i]; drop.current[i] = to > now ? Math.min(1, now + delta * 5.5) : Math.max(0, now - delta * 2.6); const k = drop.current[i]; n.visible = k > 0.001; n.position.y = UP + DOORS[i].high * (1 - k) / 2; n.scale.y = Math.max(0.001, k) }))
  return <>{DOORS.map((d, i) => <group key={d.side} ref={n => { doors.current[i] = n }} position={[d.x, UP, d.z]}><group position={[0, d.high / 2, 0]}>
    <mesh raycast={nothing}><boxGeometry args={[d.wide, d.high, 0.13]} /><meshStandardMaterial color="#6d7168" roughness={0.45} metalness={0.7} /></mesh>
    {[-0.72, -0.24, 0.24, 0.72].map(y => <mesh key={y} position={[0, y, 0]} raycast={nothing}><boxGeometry args={[d.wide - 0.02, 0.06, 0.17]} /><meshStandardMaterial color="#4d5049" roughness={0.5} metalness={0.7} /></mesh>)}
    {[1, -1].map(s => <Text key={s} raycast={nothing} position={[0, 0.48, s * 0.068]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} font={FONTS.stencil} fontSize={0.2} color="#c9a02c" anchorX="center" anchorY="middle">{i ? 'RIGHT' : 'LEFT'}</Text>)}
  </group></group>)}</>
}

function makeTarget() {
  const target = new WebGLRenderTarget(PICTURE.width, PICTURE.height, { samples: 0 }) as WebGLRenderTarget & { isXRRenderTarget: boolean }
  // Tells three to finish the colours the way it does for a screen, even though this one is on a wall
  target.texture.colorSpace = SRGBColorSpace; target.texture.internalFormat = 'RGBA8'; target.isXRRenderTarget = true; return target
}
/** One screen for all four, a few pictures a second, and only for as long as there is anybody in front of it. Everything it shows is really going on. */
function Monitor() {
  const { gl, scene } = useThree(), target = useMemo(makeTarget, []), lens = useMemo(() => new PerspectiveCamera(66, PICTURE.width / PICTURE.height, 0.08, 26), []), s = useRef({ next: 0, cam: -1, fuzz: 0 }), eye = useMemo(() => new Vector3(), []), look = useMemo(() => new Vector3(), []), [cam, setCam] = useState(0), dot = useRef<Mesh>(null)
  const glass = useMemo(() => new ShaderMaterial({
    uniforms: { map: { value: target.texture }, time: { value: 0 }, on: { value: 0 }, fuzz: { value: 0 } }, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */`uniform sampler2D map; uniform float time, on, fuzz; varying vec2 vUv;
      float noise( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
      void main() {
        vec2 p = vUv - 0.5; float bulge = dot( p, p ); vec2 uv = 0.5 + p * ( 1.0 + bulge * 0.12 );
        uv.x += ( noise( vec2( floor( uv.y * 90.0 ), floor( time * 14.0 ) ) ) - 0.5 ) * ( 0.003 + fuzz * 0.16 );
        float grain = noise( floor( uv * vec2( 192.0, 108.0 ) ) + floor( time * 20.0 ) ), lit = dot( texture2D( map, uv ).rgb, vec3( 0.4, 0.45, 0.15 ) );
        // It was not built to see in this, and somebody has turned everything up
        lit = pow( lit, 0.72 ) * 1.7; float line = 0.8 + 0.2 * sin( uv.y * 680.0 ), roll = smoothstep( 0.06, 0.0, abs( fract( uv.y + time * 0.11 ) - 0.5 ) ) * 0.05;
        vec3 seen = mix( vec3( 0.02, 0.05, 0.03 ), vec3( 0.66, 1.0, 0.74 ), clamp( lit + roll, 0.0, 1.0 ) ) * line + ( grain - 0.5 ) * ( 0.09 + fuzz * 0.9 );
        seen *= smoothstep( 0.36, 0.1, bulge ); gl_FragColor = vec4( mix( vec3( 0.006, 0.009, 0.007 ), seen, on ), 1.0 );
        #include <colorspace_fragment>
      }`,
  }), [target])
  useEffect(() => () => { glass.dispose(); target.dispose() }, [glass, target])
  useFrame(({ camera, clock }, delta) => {
    const now = s.current, t = clock.elapsedTime, showing = nightShift.office.dark < 0 ? nightShift.office.cam : 0
    if (showing !== now.cam) { now.cam = showing; now.fuzz = 1; now.next = 0; setCam(showing) }
    now.fuzz = Math.max(0, now.fuzz - delta * 3.2); glass.uniforms.time.value = t % 100; glass.uniforms.on.value = showing ? 1 : 0; glass.uniforms.fuzz.value = now.fuzz; if (dot.current) dot.current.visible = !!showing && t % 1.4 < 0.8
    if (!showing || t < now.next && now.next - t < 1) return
    camera.getWorldPosition(eye); camera.getWorldDirection(look); const [gx, gy, gz] = GLASS.at, away = Math.hypot(gx - eye.x, gy - eye.y, gz - eye.z)
    if (away > PICTURE.reach || eye.x > gx || look.x * (gx - eye.x) + look.y * (gy - eye.y) + look.z * (gz - eye.z) < away * 0.3) return
    now.next = t + PICTURE.every; const { at, look: to } = CAMS[showing - 1]; lens.position.set(at[0], at[1], at[2]); lens.lookAt(to[0], to[1], to[2]); lens.updateMatrixWorld()
    const { xr, shadowMap } = gl, before = { target: gl.getRenderTarget(), xr: xr.enabled, shadows: shadowMap.autoUpdate }, hidden = [...firstPersonOnly].filter(item => item.visible)
    hidden.forEach(item => { item.visible = false }); xr.enabled = false; shadowMap.autoUpdate = false; nightShift.light({ x: (at[0] + to[0]) / 2, y: UP + 1.5, z: (at[2] + to[2]) / 2 })
    try { gl.setRenderTarget(target); gl.render(scene, lens) } finally { gl.setRenderTarget(before.target); xr.enabled = before.xr; shadowMap.autoUpdate = before.shadows; hidden.forEach(item => { item.visible = true }); nightShift.light(eye) }
  })
  return <group position={[...GLASS.at]} rotation={[0, -Math.PI / 2, 0]}>
    <mesh position={[0, 0, -0.06]} raycast={nothing}><boxGeometry args={[GLASS.wide + 0.14, GLASS.tall + 0.13, 0.1]} /><meshStandardMaterial color="#26281f" roughness={0.7} /></mesh>
    <mesh material={glass} raycast={nothing}><planeGeometry args={[GLASS.wide, GLASS.tall]} /></mesh>
    {cam > 0 && <><Text raycast={nothing} position={[-GLASS.wide / 2 + 0.05, GLASS.tall / 2 - 0.05, 0.004]} font={FONTS.stencil} fontSize={0.055} color="#d6ffe0" anchorX="left" anchorY="middle">{`CAM ${cam}  ${CAMS[cam - 1].name}`}</Text><mesh ref={dot} position={[GLASS.wide / 2 - 0.07, GLASS.tall / 2 - 0.05, 0.004]} raycast={nothing}><circleGeometry args={[0.014, 12]} /><meshBasicMaterial color="#ff3020" toneMapped={false} /></mesh></>}
    {cam === 0 && <Text raycast={nothing} position={[0, 0, 0.004]} font={FONTS.stencil} fontSize={0.06} color="#3f5a46" anchorX="center" anchorY="middle">PRESS A CAMERA</Text>}
  </group>
}

/** What is left, in figures, and how fast it is going, in bars */
function Meter() {
  const [read, setRead] = useState({ power: 100, bars: 1, tape: 0 }), bars = ['#7dffa0', '#c8f06a', '#ffd04a', '#ff8a3a', '#ff3b24']
  useFrame(() => { const { office } = nightShift, power = Math.ceil(office.power), on = +office.doors[0] + +office.doors[1] + +office.lights[0] + +office.lights[1] + +(office.cam > 0), n = office.dark >= 0 ? 0 : Math.min(5, 1 + on), tape = Math.ceil(office.lure.left > 0 ? -office.lure.left : office.lure.wait); if (power !== read.power || n !== read.bars || tape !== read.tape) setRead({ power, bars: n, tape }) })
  const dead = read.bars === 0, low = read.power <= 20
  return <group position={[-0.12, UP + 1.86, 19.75]} rotation={[0, -Math.PI / 2, 0]}>
    <mesh position={[0, 0, -0.02]} raycast={nothing}><boxGeometry args={[1.5, 0.34, 0.05]} /><meshStandardMaterial color="#1b1d17" roughness={0.6} /></mesh>
    {!dead && <><Text raycast={nothing} position={[-0.68, 0.055, 0.008]} font={FONTS.stencil} fontSize={0.075} color="#c9c2a4" anchorX="left" anchorY="middle">POWER LEFT</Text>
      <Text raycast={nothing} position={[0.68, 0.01, 0.008]} font={FONTS.stencil} fontSize={0.2} color={low ? '#ff5a3a' : '#d6ffe0'} anchorX="right" anchorY="middle">{`${read.power}%`}</Text>
      {Array.from({ length: read.bars }, (_, i) => <mesh key={i} position={[-0.64 + i * 0.105, -0.07, 0.008]} raycast={nothing}><planeGeometry args={[0.08, 0.09]} /><meshBasicMaterial color={bars[i]} toneMapped={false} /></mesh>)}</>}
    <Text raycast={nothing} position={[0.54, -1.33, 0.492]} font={FONTS.marker} fontSize={0.045} color="#c9c2a4" anchorX="center" anchorY="middle" visible={read.tape !== 0 && !dead}>{read.tape < 0 ? 'playing' : `rewinding ${Math.min(LURE.wait, read.tape)}s`}</Text>
  </group>
}

/**
 * The office at the back: two blast doors, two hall lights, four cameras, one tape and one battery. lib/galleySecurityOffice.ts has
 * what it all costs. This is what it looks like, what it sounds like, and what pressing it does.
 */
export function GalleySecurityOffice({ active, controllers, fingerVisuals }: { active: boolean; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []), v = useMemo(() => ({ eye: new Vector3(), look: new Vector3(), to: new Vector3() }), []), was = useRef(structuredClone(nightShift.office)), used = useRef(false)
  useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => {
    const press = () => { if (nightShift.aimed) used.current = true }, key = (event: KeyboardEvent) => { if (event.key.toLowerCase() === 'f' && !event.repeat && !(event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) press() }, mouse = (event: PointerEvent) => { if (event.button === 0) press() }
    window.addEventListener('keydown', key); window.addEventListener('pointerdown', mouse); return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', mouse); nightShift.aimed = null }
  }, [])
  useFrame(({ camera, gl }) => {
    // ---- What they are looking at, near enough to lean over and press
    nightShift.aimed = null; camera.getWorldPosition(v.eye)
    if (active && !gl.xr.isPresenting && nightShift.office.dark < 0 && roomUp(v.eye.x, v.eye.z)?.id === 'office' && nightShift.upstairs) {
      camera.getWorldDirection(v.look); let least = 0
      for (const k of KEYS) { v.to.set(...k.at).sub(v.eye); const along = v.to.dot(v.look); if (along < 0.05 || along > 2.5) continue; const miss = v.to.addScaledVector(v.look, -along).length() - Math.max(k.wide / 2, HIGH / 2) - 0.03; if (miss < least) { least = miss; nightShift.aimed = k.id } }
    }
    if (used.current) { used.current = false; if (nightShift.aimed) nightShift.press(nightShift.aimed) }
    // ---- Everything it does makes a noise, whoever did it
    const now = nightShift.office, old = was.current, near = nightShift.upstairs ? 1 : 0.25
    for (const i of [0, 1] as const) {
      const at = { x: DOORS[i].x, y: UP + 1, z: DOORS[i].z }
      if (now.doors[i] !== old.doors[i]) from(at, () => { playOfficeKeySound(near * 0.6); playBlastDoorSound(near) })
      if (now.lights[i] !== old.lights[i]) from(at, () => { playOfficeKeySound(near * 0.6); if (now.lights[i]) playStripLightSound(near) })
    }
    const screen = { x: GLASS.at[0], y: GLASS.at[1], z: GLASS.at[2] }
    if (now.cam !== old.cam && now.dark < 0) from(screen, () => { playOfficeKeySound(near * 0.6); playStaticSound(near * 0.6) })
    if (now.lure.left > old.lure.left) { const c = CAMS[now.lure.cam - 1]; from(screen, () => playLureSound(near * 0.35)); if (c) for (const wait of [0.3, 3.6, 6.9]) setTimeout(() => { if (nightShift.office.lure.left > 0) from({ x: c.lure.x, y: UP + 2.6, z: c.lure.z, muffled: roomUp(v.eye.x, v.eye.z)?.id !== c.room }, () => playLureSound(near)) }, wait * 1000) }
    if (now.dark >= 0 && old.dark < 0) from({ x: HOUSE_LAMPS[6].x, y: UP + 2, z: HOUSE_LAMPS[6].z }, () => playPowerDownSound(near))
    if (now.dark < 0 && old.dark >= 0) from({ x: HOUSE_LAMPS[6].x, y: UP + 2, z: HOUSE_LAMPS[6].z }, () => playStripLightSound(near))
    was.current = { ...now, doors: [...now.doors], lights: [...now.lights], lure: { ...now.lure } }
  })
  return <group name="galley-security-office">
    {KEYS.map(k => <Key key={k.id} spec={k} touchables={touchables} />)}
    <BlastDoors /><Monitor /><Meter />
  </group>
}
