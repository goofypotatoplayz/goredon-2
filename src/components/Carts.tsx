import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { toast } from 'sonner'
import { AdditiveBlending, CanvasTexture, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Quaternion, SpotLight, SRGBColorSpace, Vector3, type Material } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import { sparks } from '@/lib/burstsOf'
import { blink, jolt } from '@/lib/cameraFeel'
import { canSee, GARAGE } from '@/lib/cargoLayout'
import type { Prompt } from '@/lib/cargoRun'
import { ARRIVES, CART, DRIVER, fromCart, offCart, SEATS, stepOut, TOSS, type Ride } from '@/lib/cartMath'
import { cartBody, cartWheel, cartYoke, LIT, WHEEL, WHEELS } from '@/lib/cartModel'
import { carts, type Cart } from '@/lib/carts'
import { CartHum, from, playGrabSound, playHornSound, playPressSound, playPrintSound, playScrapeSound, playSwipeSound, playThudSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { hushMusic } from '@/lib/gameMusic'
import { isGun } from '@/lib/guns'
import { buzz, handOf } from '@/lib/haptics'
import { targets } from '@/lib/duel'
import { mallRun } from '@/lib/mallRun'
import { eyesOf } from '@/lib/limbs'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { Radios, tuneOf } from '@/lib/radio'
import { CART_PAD } from '@/lib/sandbox'
import { FONTS, Text } from './GameText'
import { HeadsetBadge, PromptBadge } from './PromptBadge'

const nothing = () => {}, spin = new Quaternion()
type Yard = typeof GARAGE | typeof CART_PAD
/** Warm, from overhead and a little from one side, and a thin edge of it round anything black, or the seats are a hole in the room */
const HALL_LIGHT = /* glsl */`{ vec3 overhead = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), across = normalize( ( viewMatrix * vec4( 0.5, 0.2, 0.86, 0.0 ) ).xyz );
  float falls = 0.3 + 0.45 * max( 0.0, dot( normal, overhead ) ) + 0.25 * max( 0.0, dot( normal, across ) ), edge = pow( 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ), 2.5 );
  gl_FragColor.rgb += vec3( 1.0, 0.86, 0.66 ) * uHall * ( ( diffuseColor.rgb + 0.02 ) * falls + 0.09 * edge ); }
`
/** What the weather has done to it: rust in blooms, running down out of itself, and dirt up from the wheels */
const MUCK = /* glsl */`float bit( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
float smudge( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( bit( i ), bit( i + vec3( 1, 0, 0 ) ), f.x ), mix( bit( i + vec3( 0, 1, 0 ) ), bit( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( bit( i + vec3( 0, 0, 1 ) ), bit( i + vec3( 1, 0, 1 ) ), f.x ), mix( bit( i + vec3( 0, 1, 1 ) ), bit( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
`
const MUCKY = /* glsl */`{ float big = smudge( vPart * 5.0 + 3.0 ), fine = smudge( vPart * 31.0 ), runs = smudge( vPart * vec3( 38.0, 3.0, 38.0 ) ), pale = smoothstep( 0.12, 0.3, dot( diffuseColor.rgb, vec3( 0.33 ) ) );
  float rust = smoothstep( 0.6, 0.76, big * 0.62 + fine * 0.26 + runs * 0.16 ) * pale; diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.09, 0.03, 0.012 ), vec3( 0.3, 0.105, 0.03 ), fine ), rust * 0.92 );
  diffuseColor.rgb *= 0.74 + 0.4 * smudge( vPart * 11.0 + 7.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.075, 0.06, 0.042 ), clamp( smoothstep( 0.62, 0.2, vPart.y ) * 0.5 * runs + ( big - 0.6 ) * 0.5, 0.0, 0.7 ) ); }
`
/** Printed from the bottom up. Above the line there is nothing yet, and along it there is a good deal of light. */
interface Print { uTop: { value: number }; uBase: { value: number }; /** How much of its shape shows by whatever light the hall has painted on its own walls, which does not fall on anything that moves */ uHall: { value: number } }
function printed<T extends Material>(material: T, print: Print, solid = false): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, print)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh; varying vec3 vPart; uniform float uBase;').replace('#include <project_vertex>', '#include <project_vertex>\nvPart = position; vHigh = (modelMatrix * vec4(transformed, 1.0)).y - uBase;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vHigh; varying vec3 vPart; uniform float uTop, uHall;\n${solid ? MUCK : ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${solid ? MUCKY : ''}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>\nif (vHigh > uTop) discard;\n${solid ? HALL_LIGHT : ''}gl_FragColor.rgb += vec3(0.25, 1.5, 1.8) * smoothstep(0.13, 0.0, uTop - vHigh) * step(uTop, 2.2);`)
  }
  material.customProgramCacheKey = () => `cart-printed-${solid}`
  return material
}
let shapes: { body: ReturnType<typeof cartBody>; wheels: ReturnType<typeof cartWheel>[]; yoke: ReturnType<typeof cartYoke> } | null = null
const shaped = () => shapes ??= { body: cartBody(), wheels: WHEELS.map((_, i) => cartWheel(i)), yoke: cartYoke() }
/** How high it hangs while it is being made */
const HUNG = 0.42, TALL = 1.95
/** Where one has got to in turning up, from its age in seconds */
export function arriving(age: number) {
  const made = MathUtils.clamp(age / 1.95, 0, 1), fall = MathUtils.clamp((age - 2.02) / 0.17, 0, 1), after = Math.max(0, age - 2.19)
  return { top: made >= 1 ? 9 : -0.05 + TALL * (made * made * (3 - 2 * made)), high: HUNG * (1 - fall * fall), squash: after > 0 && after < 0.6 ? Math.sin(after * 21) * Math.exp(-after * 7) * 0.13 : 0, landed: fall >= 1 }
}

/** One of them */
function OneCart({ cart }: { cart: Cart }) {
  const root = useRef<Group>(null), tilt = useRef<Group>(null), hull = useRef<Group>(null), wheels = useRef<(Group | null)[]>([]), yoke = useRef<Group>(null), bar = useRef<Mesh>(null), stop = useRef<Mesh>(null), beam = useRef<Group>(null)
  const { body, wheels: treads, yoke: held } = shaped()
  const look = useMemo(() => {
    const print: Print = { uTop: { value: 9 }, uBase: { value: 0 }, uHall: { value: carts.map === 'sandbox' ? 0.6 : 0.16 } }
    return { print, solid: printed(new MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.22, emissive: '#ffffff', emissiveIntensity: 0 }), print, true), glow: printed(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), print) }
  }, [])
  const hum = useMemo(() => new CartHum(), []), was = useRef({ landed: true, lean: 0, dip: 0, speed: 0, sparks: 0 }), v = useMemo(() => ({ eye: new Vector3(), at: new Vector3(), up: new Vector3(0, 1, 0) }), [])
  useEffect(() => () => { look.solid.dispose(); look.glow.dispose(); hum.stop() }, [look, hum])
  // After ./carts has moved them and before anything is drawn, which is what the -1 is for
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), r = root.current, h = hull.current, w = was.current; if (!r || !h) return
    const age = (performance.now() - cart.born) / 1000, now = arriving(age), quick = Math.min(1, Math.abs(cart.speed) / CART.fast)
    r.position.set(cart.at.x, cart.at.y + now.high, cart.at.z); r.rotation.order = 'YXZ'; tilt.current?.rotation.set(cart.tip.x, 0, cart.tip.z); r.rotation.y = cart.yaw + (1 - MathUtils.smoothstep(age, 0, 1.9)) * Math.PI * 1.5
    look.print.uTop.value = now.top; look.print.uBase.value = r.position.y; r.visible = age >= 0
    // It squats when it goes, dives when it stops, and leans the wrong way round corners
    const pull = MathUtils.clamp((cart.speed - w.speed) / Math.max(dt, 0.001) / 14, -1, 1); w.speed = cart.speed
    w.dip = MathUtils.damp(w.dip, pull * 0.035, 7, dt); w.lean = MathUtils.damp(w.lean, cart.steer * quick * 0.055, 6, dt)
    h.rotation.set(w.dip + Math.sin(age * 31) * cart.knocked * 0.02, 0, w.lean + Math.sin(age * 27) * cart.knocked * 0.02); h.position.y = Math.sin(age * 19 * quick) * 0.006 * quick; h.scale.set(1 + now.squash * 0.5, 1 - now.squash, 1 + now.squash * 0.5)
    wheels.current.forEach((node, i) => { if (!node) return; node.rotation.y = WHEELS[i].steers ? -cart.steer * 0.5 : 0; node.children[0].rotation.x = -cart.rolled / WHEEL })
    if (yoke.current) yoke.current.rotation.z = -cart.steer * 1.25
    if (bar.current) { bar.current.scale.x = Math.max(0.02, quick); bar.current.position.x = -0.55 + 0.21 * quick }
    if (stop.current) stop.current.visible = now.top > 5 && (cart.speed < -0.2 || pull < -0.25 && cart.speed > 0.1)
    if (beam.current) beam.current.visible = now.landed && carts.riders(cart.id)[DRIVER] !== null
    if (now.top < 5 && now.top > 0.2 && (w.sparks -= dt) < 0) { w.sparks = 0.03; const a = Math.random() * Math.PI * 2; v.at.set(cart.at.x + Math.sin(a) * 0.66, r.position.y + now.top, cart.at.z + Math.cos(a) * 1.1); sparks(v.at, v.up, 2, 1.4) }
    if (now.landed && !w.landed) { for (const wheel of WHEELS) sparks(fromCart(cart, [wheel.x, 0.06, wheel.z], v.at), v.up, 9, 2.2); const far = camera.getWorldPosition(v.eye).distanceTo(cart.at); if (far < 9) { jolt(0.4 * (1 - far / 9)); buzz('both', 0.5 * (1 - far / 9), 90) } }
    w.landed = now.landed
    const away = camera.getWorldPosition(v.eye).distanceTo(cart.at)
    hum.update({ x: cart.at.x, y: cart.at.y + 0.4, z: cart.at.z, muffled: carts.map === 'cargo' && away > 3 && !canSee(v.eye, cart.at) }, now.landed ? Math.max(quick, carts.riders(cart.id)[DRIVER] ? 0.03 : 0) : 0, Math.max(0, 1 - away / 24) ** 2)
  }, -1)
  return <group ref={root} name="cart"><group position={[0, 0.7, 0]}><group ref={tilt}><group position={[0, -0.7, 0]}>
    <group ref={hull}>
      <mesh geometry={body.solid} material={look.solid} raycast={nothing} /><mesh geometry={body.glow} material={look.glow} raycast={nothing} />
      <group position={[-0.36, 0.95, -0.42]} rotation={[-0.5, 0, 0]}><group ref={yoke}><mesh geometry={held} material={look.solid} raycast={nothing} /></group></group>
      <mesh ref={bar} position={[-0.34, 0.97, -0.522]} rotation={[-0.5, 0, 0]} raycast={nothing}><planeGeometry args={[0.42, 0.05]} /><meshBasicMaterial color={LIT} toneMapped={false} /></mesh>
      <mesh ref={stop} position={[0, 0.7, CART.long / 2 + 0.02]} visible={false} raycast={nothing}><boxGeometry args={[0.36, 0.03, 0.02]} /><meshBasicMaterial color="#ff2a2a" toneMapped={false} /></mesh>
      <group ref={beam} visible={false}>{[-0.42, 0.42].map(x => <mesh key={x} position={[x, 0.42, -CART.long / 2 - 1.5]} rotation={[-Math.PI / 2 - 0.06, 0, 0]} raycast={nothing} renderOrder={5}><coneGeometry args={[0.72, 3, 20, 1, true]} /><meshBasicMaterial color="#bfefff" transparent opacity={0.035} depthWrite={false} side={DoubleSide} blending={AdditiveBlending} toneMapped={false} /></mesh>)}</group>
      <Lettering /><CarRadio cart={cart} />
    </group>
    {WHEELS.map((at, i) => <group key={i} ref={node => { wheels.current[i] = node }} position={[at.x, WHEEL, at.z]}><group><mesh geometry={treads[i].solid} material={look.solid} raycast={nothing} />{treads[i].glow && <mesh geometry={treads[i].glow} material={look.glow} raycast={nothing} />}</group></group>)}
  </group></group></group></group>
}
/** Where the button on the radio is, on a cart that is not going anywhere */
const KNOB = [0.075, 0.985, -0.5] as const
/** Out of a scrapyard. One button, which goes through everything there is and then goes off. */
function CarRadio({ cart }: { cart: Cart }) {
  const [on, setOn] = useState(cart.radio), knob = useRef<Mesh>(null), needle = useRef<Mesh>(null), pressed = useRef(9), tune = tuneOf(on)
  useFrame(({ clock }, dt) => { if (cart.radio !== on) { setOn(cart.radio); pressed.current = 0 } pressed.current += dt; if (knob.current) knob.current.position.z = 0.04 - 0.012 * Math.exp(-pressed.current * 9); if (needle.current) needle.current.position.x += ((on ? -0.062 + on * 0.0135 + Math.sin(clock.elapsedTime * 23) * 0.0004 : -0.066) - needle.current.position.x) * Math.min(1, dt * 7) })
  return <group position={[0, 0.985, -0.54]} rotation={[-0.45, 0, 0]} name="radio"><mesh raycast={nothing}><boxGeometry args={[0.2, 0.1, 0.07]} /><meshStandardMaterial color="#1b1e22" roughness={0.5} metalness={0.5} /></mesh>
    <mesh position={[-0.026, 0.014, 0.0355]} raycast={nothing}><planeGeometry args={[0.125, 0.052]} /><meshBasicMaterial color={on ? '#3a1d06' : '#0b0c0e'} /></mesh><mesh ref={needle} position={[-0.066, -0.001, 0.0362]} raycast={nothing}><planeGeometry args={[0.0022, 0.018]} /><meshBasicMaterial color={on ? '#ff5a2a' : '#3c1a10'} toneMapped={false} /></mesh>
    <Text raycast={nothing} position={[-0.026, 0.025, 0.0364]} fontSize={0.0135} color={on ? '#ffb23e' : '#4a4034'} anchorX="center" anchorY="middle" maxWidth={0.12}>{tune?.name ?? 'OFF'}</Text>
    {[0, 1, 2, 3].map(i => <mesh key={i} position={[-0.026, -0.024 - i * 0.0065, 0.0355]} raycast={nothing}><planeGeometry args={[0.125, 0.0026]} /><meshBasicMaterial color="#050607" /></mesh>)}
    <mesh ref={knob} position={[0.072, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.017, 0.019, 0.02, 22]} /><meshStandardMaterial color="#d8402f" emissive="#d8402f" emissiveIntensity={on ? 0.7 : 0.15} roughness={0.35} /></mesh></group>
}
/** What is written on it. Nobody reads any of it until afterwards. */
const Lettering = () => <>
  <Text raycast={nothing} font={FONTS.stencil} position={[0, 0.58, CART.long / 2 + 0.012]} fontSize={0.07} color="#23272d" anchorX="center" anchorY="middle">SEATS 4. LOSES 4</Text>
  <Text raycast={nothing} font={FONTS.marker} position={[0.34, 0.97, -0.478]} rotation={[-0.4, 0, 0]} fontSize={0.034} color="#ffb23e" anchorX="center" anchorY="middle">passengers do the shooting</Text>
  {[-1, 1].map(s => <Text key={s} raycast={nothing} font={FONTS.stencil} position={[s * (CART.wide / 2 + 0.003), 0.46, 0.02]} rotation={[0, s * Math.PI / 2, 0]} fontSize={0.06} color="#23272d" anchorX="center" anchorY="middle">KEEP ARMS INSIDE</Text>)}
</>

/** Black and yellow, going round and round */
function padSheet() { const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 32; const pen = canvas.getContext('2d')!; pen.fillStyle = '#d9a521'; pen.fillRect(0, 0, 256, 32); pen.fillStyle = '#15171a'; for (let i = -1; i < 9; i++) { pen.beginPath(); pen.moveTo(i * 32, 32); pen.lineTo(i * 32 + 16, 32); pen.lineTo(i * 32 + 48, 0); pen.lineTo(i * 32 + 32, 0); pen.fill() } const sheet = new CanvasTexture(canvas); sheet.colorSpace = SRGBColorSpace; return sheet }
/** Where they are made: something to stand clear of, a ring to come out of, and a button nobody has ever pressed only once */
function CartStation({ yard, controllers, active }: { yard: Yard; controllers: Group[]; active: boolean }) {
  const ring = useRef<Group>(null), cap = useRef<Mesh>(null), glow = useRef<MeshBasicMaterial>(null), beams = useRef<Group>(null), light = useRef<Mesh>(null), s = useRef({ pressed: 0, next: 0, touching: false }), v = useMemo(() => ({ head: new Vector3(), hand: new Vector3(), button: new Vector3() }), [])
  const stripes = useMemo(padSheet, []), { pad, yaw, button } = yard
  useEffect(() => () => stripes.dispose(), [stripes])
  const press = () => {
    const now = performance.now(), x = s.current; if (now < x.next) return
    x.next = now + 1100; x.pressed = 1; from({ x: button.x, y: 1.05, z: button.z }, () => playPressSound(0.7))
    const did = carts.make(new Vector3(pad.x, 0, pad.z), yaw, now)
    if (did === 'made') toast('One cart, coming up.', { description: 'Stand clear of the ring. It does not know you are there.', duration: 2600 })
    else toast(did === 'blocked' ? 'There is already a cart on there.' : 'All three carts are out, with people in them.', { description: did === 'blocked' ? 'Move it. That is what the wheels are for.' : 'Wait for one of them to stop somewhere.', duration: 2600 })
  }
  useFrame(({ camera, gl, clock }, delta) => {
    const x = s.current, dt = Math.min(delta, 0.05), t = clock.elapsedTime; eyesOf(camera, v.head); v.button.set(button.x, 1.06, button.z)
    const able = active && carts.welcome !== 'busy' && !carts.mine
    carts.atButton = able && !gl.xr.isPresenting && !carts.near && Math.hypot(v.head.x - button.x, v.head.z - button.z) < 1.7 && Math.abs(v.head.y - 1.5) < 1.6
    if (carts.atButton && carts.asked) { carts.asked = false; press() }
    const touching = able && gl.xr.isPresenting && controllers.some(c => c.visible && c.getWorldPosition(v.hand).distanceTo(v.button) < 0.17)
    if (touching && !x.touching) { press(); buzz('both', 0.7, 60) } x.touching = touching
    x.pressed = Math.max(0, x.pressed - dt * 3.2); if (cap.current) cap.current.position.y = 0.045 - Math.sin(Math.min(1, x.pressed * 1.6) * Math.PI / 2) * 0.035
    // ---- The ring goes up as whatever is in it does, and comes down again a good deal quicker
    let making: Cart | null = null; for (const cart of carts.all.values()) if (performance.now() - cart.born < ARRIVES * 1000 && Math.hypot(cart.at.x - pad.x, cart.at.z - pad.z) < 1) making = cart
    const age = making ? (performance.now() - making.born) / 1000 : 9, up = making ? arriving(age).top : 0, high = age < 1.95 ? HUNG + Math.max(0, up) : Math.max(0.05, (HUNG + TALL) * (1 - (age - 1.95) / 0.4))
    if (ring.current) { ring.current.position.y = high; ring.current.rotation.y += dt * (making ? 5.5 : 0.35) }
    if (glow.current) glow.current.color.setRGB(0.36, 0.95, 1).multiplyScalar(making ? 1.5 + Math.sin(t * 47) * 0.4 : 0.32 + Math.sin(t * 1.7) * 0.1)
    if (beams.current) { beams.current.visible = age < 1.95; beams.current.position.y = high; beams.current.rotation.y -= dt * 3 }
    if (light.current) light.current.visible = making ? t * 6 % 1 < 0.5 : true
  })
  return <group>
    <group position={[pad.x, 0, pad.z]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing} receiveShadow><ringGeometry args={[0, 1.72, 48]} /><meshStandardMaterial color="#2a2e33" roughness={0.6} metalness={0.6} /></mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><ringGeometry args={[1.56, 1.72, 48]} /><meshBasicMaterial color="#c98f1c" toneMapped={false} /></mesh>
      <group ref={ring} position={[0, 0.05, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[1.62, 0.05, 10, 60]} /><meshStandardMaterial color="#3a4048" roughness={0.35} metalness={0.8} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[1.565, 0.016, 6, 60]} /><meshBasicMaterial ref={glow} color={LIT} toneMapped={false} /></mesh>
        {[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 1.6, 0, Math.cos(a) * 1.6]} rotation={[0, a, 0]} raycast={nothing}><boxGeometry args={[0.2, 0.14, 0.16]} /><meshStandardMaterial color="#d9dee2" roughness={0.4} metalness={0.4} /></mesh> })}
      </group>
      <group ref={beams} visible={false}>
        {[0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.8, 0, Math.cos(a) * 0.8]} rotation={[Math.PI / 2, 0, -a]} raycast={nothing} renderOrder={6}><cylinderGeometry args={[0.03, 0.006, 1.6, 6, 1, true]} /><meshBasicMaterial color="#8ff6ff" transparent opacity={0.7} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh> })}
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing} renderOrder={6}><circleGeometry args={[1.54, 40]} /><meshBasicMaterial color="#2fd8f0" transparent opacity={0.13} depthWrite={false} side={DoubleSide} blending={AdditiveBlending} toneMapped={false} /></mesh>
      </group>
    </group>
    <group position={[button.x, 0, button.z]} rotation={[0, button.yaw, 0]}>
      <mesh position={[0, 0.48, 0]} raycast={nothing} castShadow><cylinderGeometry args={[0.13, 0.22, 0.96, 20]} /><meshStandardMaterial color="#c7ccd1" roughness={0.45} metalness={0.4} /></mesh>
      <mesh position={[0, 0.03, 0]} raycast={nothing}><cylinderGeometry args={[0.3, 0.33, 0.06, 24]} /><meshBasicMaterial map={stripes} toneMapped={false} /></mesh>
      <group position={[0, 0.99, 0]} rotation={[0.35, 0, 0]}>
        <mesh onClick={event => { event.stopPropagation(); if (event.distance < 3 && active) press() }}><cylinderGeometry args={[0.2, 0.17, 0.07, 28]} /><meshStandardMaterial color="#23272d" roughness={0.5} metalness={0.6} /></mesh>
        <mesh ref={cap} position={[0, 0.045, 0]} raycast={nothing}><cylinderGeometry args={[0.115, 0.125, 0.07, 28]} /><meshStandardMaterial color="#ff5a1f" emissive="#ff4a10" emissiveIntensity={0.7} roughness={0.35} /></mesh>
      </group>
      <group position={[0, 1.42, -0.12]} rotation={[-0.1, 0, 0]}>
        <mesh raycast={nothing}><boxGeometry args={[0.74, 0.4, 0.04]} /><meshStandardMaterial color="#15181c" roughness={0.6} metalness={0.5} /></mesh>
        <mesh position={[0, -0.36, -0.01]} raycast={nothing}><boxGeometry args={[0.06, 0.4, 0.03]} /><meshStandardMaterial color="#5b6369" roughness={0.5} metalness={0.7} /></mesh>
        <mesh ref={light} position={[0.31, 0.14, 0.024]} raycast={nothing}><circleGeometry args={[0.02, 12]} /><meshBasicMaterial color="#ff5a1f" toneMapped={false} /></mesh>
        <Text raycast={nothing} font={FONTS.stencil} position={[0, 0.09, 0.024]} fontSize={0.115} color={LIT} anchorX="center" anchorY="middle">NEW CART</Text>
        <Text raycast={nothing} font={FONTS.marker} position={[0, -0.02, 0.024]} fontSize={0.055} color="#e6dfcb" anchorX="center" anchorY="middle">one drives. three regret it</Text>
        <Text raycast={nothing} position={[0, -0.12, 0.024]} fontSize={0.034} color="#9fb0b8" anchorX="center" anchorY="middle">keep moving. they get you when you stop</Text>
      </group>
    </group>
  </group>
}

interface CartsProps {
  map: NetworkPlayer['map']; active: boolean; ground: Ground
  rig: RefObject<Group | null>; player: RefObject<Vector3>; camera: RefObject<PerspectiveCamera | null>; controllers: Group[]; keys: RefObject<Set<string>>
  /** Whether that hand has something in it already */
  busyHand: (index: number) => boolean
}
const near = (key: string, text: string, button: Prompt['button'] = 'key'): Prompt => ({ button, key, text })
/** Every cart there is on this map, the thing that makes them, and everything about sitting in one. */
export function Carts({ map, active, ground, rig, player, camera: screen, controllers, keys, busyHand }: CartsProps) {
  const yard: Yard = map === 'cargo' ? GARAGE : CART_PAD, { gl } = useThree(), belt = useBelt()
  useSyncExternalStore(carts.subscribe, () => carts.revision, () => 0)
  const radios = useMemo(() => new Radios(), []), dial = useRef({ key: true, buttons: [true, true], poked: [true, true] })
  const badge = useRef<Group>(null), lamp = useRef<SpotLight>(null), aim = useMemo(() => new Object3D(), []), v = useMemo(() => ({ head: new Vector3(), eye: new Vector3(), local: new Vector3(), way: new Vector3(), at: new Vector3() }), [])
  const seat = useRef<{ ride: Ride | null; yaw: number; /** Where in the play space their head was when they sat down, and which way that was facing against the way the cart was */ head: Vector3; turn: number; hands: boolean[]; face: boolean[]; honked: number; stick: boolean; scolded: number; /** Where each of a monster's hands was, and how fast it is going */ was: Vector3[]; going: Vector3[] }>({ was: [new Vector3(), new Vector3()], going: [new Vector3(), new Vector3()], ride: null, yaw: 0, head: new Vector3(), turn: 0, hands: [true, true], face: [true, true], honked: 0, stick: true, scolded: 0 })
  useEffect(() => {
    carts.arrive(map)
    const hear = (who: string, play: Play) => { const now = performance.now(), had = play.kind === 'cart' && carts.all.has(play.id); carts.hear(who, play, now); if (play.kind === 'cart' && !had && play.fresh) from({ x: play.at[0], y: 0.8, z: play.at[2] }, () => playPrintSound(0.7)) }
    vrMultiplayer.onPlay.add(hear); const ask = setTimeout(() => vrMultiplayer.play({ kind: 'carts' }), 1000)
    carts.onHonk = cart => from({ x: cart.at.x, y: 0.6, z: cart.at.z }, () => playHornSound(0.8))
    ;(window as unknown as { __carts?: unknown }).__carts = carts
    return () => { radios.stop(); hushMusic(false); clearTimeout(ask); vrMultiplayer.onPlay.delete(hear); carts.arrive(''); carts.welcome = 'busy' }
  }, [map, radios])
  const count = carts.all.size, printing = useRef(0)
  useEffect(() => { for (const cart of carts.all.values()) if (cart.born > printing.current && performance.now() - cart.born < 400) { printing.current = cart.born; if (cart.id.includes(vrMultiplayer.localId.slice(0, 40).replace(/[^\w.-]/g, ''))) from({ x: cart.at.x, y: 0.8, z: cart.at.z }, () => playPrintSound(0.8)) } }, [count])

  // Before anything else looks at where anybody is, or where the view is
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), now = performance.now(), vr = gl.xr.isPresenting, space = rig.current, x = seat.current; if (!space) return
    eyesOf(camera, v.head)
    // ---- What is being asked of it
    // ---- Whoever has one in their fist
    carts.handOf = (who, hand, at, eyes) => {
      const p = vrMultiplayer.players.get(who), mine = who === vrMultiplayer.localId; if (!mine && (!p || p.map !== map || !p.hunt?.as)) return false
      if (mine) { if (!mallRun.form || !active || mallRun.burstUntil) return false; eyes.copy(v.head); if (vr) { const c = controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === (hand ? 'right' : 'left')); if (!c) return false; c.getWorldPosition(at) } else { camera.getWorldDirection(v.way); at.copy(v.head).addScaledVector(v.way, 1.15 * mallRun.size * 0.6); at.y -= 0.1 * mallRun.size } return true }
      const from = hand ? p!.rightHand : p!.leftHand; eyes.set(...p!.head.position); if (from.visible) at.set(...from.position); else { const big = (p!.hunt?.tall ?? 1) * 0.6; at.set(0, 0, -1.15 * big).applyQuaternion(spin.set(...p!.head.rotation)).add(eyes); at.y -= 0.1 * big / 0.6 } return true
    }
    const pads = controllers.map(c => (c.visible ? c.userData.inputSource as XRInputSource | undefined : undefined)), left = pads.find(p => p?.handedness === 'left')?.gamepad, right = pads.find(p => p?.handedness === 'right')?.gamepad
    let horn = false
    if (carts.driving) {
      const on = (...names: string[]) => Number(names.some(name => keys.current.has(name)))
      if (vr) {
        const sx = left?.axes[2] ?? left?.axes[0] ?? 0, sy = left?.axes[3] ?? left?.axes[1] ?? 0, dead = (n: number) => Math.abs(n) < 0.14 ? 0 : n, trigger = (right?.buttons[0]?.value ?? 0) - (left?.buttons[0]?.value ?? 0)
        carts.drive = { go: Math.abs(trigger) > 0.08 ? trigger : -dead(sy), steer: dead(sx), stop: false }; const down = !!left?.buttons[3]?.pressed; horn = down && !x.stick; x.stick = down
      } else { carts.drive = { go: on('w', 'arrowup') - on('s', 'arrowdown'), steer: on('d', 'arrowright') - on('a', 'arrowleft'), stop: keys.current.has(' ') }; const down = keys.current.has('g'); horn = down && !x.stick; x.stick = down }
    } else carts.drive = null
    if (!active || carts.mine && carts.welcome !== 'yes') carts.leave()
    carts.step(dt, now, ground, v.head)

    // ---- In
    let ask = carts.asked && !carts.atButton; if (!carts.atButton) carts.asked = false
    let out = carts.mine && ask
    const beast = carts.welcome === 'monster' && !!mallRun.form && map === 'sandbox', grabs = (hand: 0 | 1, at: Vector3, near: number) => {
      // Somebody in it is a better handful than it is
      if (mallRun.busy[hand] || carts.lifting(hand) || [...targets.values()].some(shapes => shapes.some(p => p.a.distanceTo(at) < p.r + 0.3))) return false
      for (const cart of carts.all.values()) if (!cart.held && now - cart.born > ARRIVES * 1000 && !carts.moving(cart.id) && offCart(cart, at.x, at.z) < near && at.y - cart.at.y > -0.3 && at.y - cart.at.y < 2.2) { if (!carts.lift(cart.id, hand, cart.yaw - Math.atan2(-(at.x - v.head.x), -(at.z - v.head.z)), now)) continue; playGrabSound(true); from({ x: cart.at.x, y: 0.8, z: cart.at.z }, () => playScrapeSound(0.7)); jolt(0.3); return true }
      return false
    }
    if (beast && !vr && ask) {
      if (carts.lifting(1)) { camera.getWorldDirection(v.way); carts.toss(1, v.way.multiplyScalar(TOSS * 0.9).setY(v.way.y + 3.4).clone(), now); playSwipeSound(1); jolt(0.4); ask = false } else if (carts.near && grabs(1, v.at.copy(carts.all.get(carts.near.id)!.at).setY(carts.all.get(carts.near.id)!.at.y + 0.7), 0.5)) ask = false
    }
    if (vr) controllers.forEach((c, i) => {
      const side = pads[i]?.handedness, hand: 0 | 1 = side === 'left' ? 0 : 1
      if (beast && c.visible && side) {
        const grip = (pads[i]?.gamepad?.buttons[1]?.value ?? 0) > (carts.lifting(hand) ? 0.35 : 0.65); c.getWorldPosition(v.at)
        x.going[hand].lerp(v.local.copy(v.at).sub(x.was[hand]).divideScalar(Math.max(delta, 1e-3)).clampLength(0, 20), 0.4); x.was[hand].copy(v.at)
        if (grip && !x.hands[i] && !busyHand(i) && grabs(hand, v.at, 0.42)) buzz(handOf(c), 1, 200)
        else if (!grip && carts.lifting(hand)) { const hard = x.going[hand].length(); carts.toss(hand, x.going[hand].clone().multiplyScalar(1.15), now); if (hard > 2) playSwipeSound(Math.min(1, hard / 7)); buzz(handOf(c), 0.6, 90) }
        x.hands[i] = grip; x.face[i] = true; return
      }
      const pad = pads[i]?.gamepad, grip = (pad?.buttons[1]?.value ?? 0) > 0.65, face = !!pad?.buttons[4]?.pressed
      if (carts.mine && face && !x.face[i]) out = true
      if (!carts.mine && carts.near && grip && !x.hands[i] && !busyHand(i)) { const cart = carts.all.get(carts.near.id)!; c.getWorldPosition(v.at); if (offCart(cart, v.at.x, v.at.z) < 0.22 && v.at.y - cart.at.y < 1.9) { ask = true; buzz(handOf(c), 0.6, 60) } }
      x.hands[i] = grip; x.face[i] = face
    })
    if (out) { carts.leave(); playGrabSound(false) }
    else if (ask && !carts.mine && carts.near) {
      const { id, seat: free } = carts.near
      if (carts.welcome === 'monster') { if (!beast && now - x.scolded > 2500) { x.scolded = now; toast('Monsters cannot drive.', { description: 'No licence, no thumbs, no neck. You can throw one, though.', duration: 2800 }) } }
      else if (free === null) toast('All four seats are taken.', { duration: 1800 })
      else {
        const cart = carts.all.get(id)!; carts.sit(id, free); playGrabSound(true); if (vr) blink()
        if (free === DRIVER && isGun(belt.heldItem)) { belt.store(); toast('Gun away. Both hands on the wheel.', { description: 'Shooting is for passengers.', duration: 2600 }) }
        space.updateMatrixWorld(); space.worldToLocal(x.head.copy(v.head)); camera.getWorldDirection(v.way); x.turn = Math.atan2(-v.way.x, -v.way.z) - space.rotation.y; x.yaw = cart.yaw
        if (!vr && screen.current) { screen.current.rotation.y = cart.yaw; screen.current.rotation.x = 0 }
      }
    }
    if (horn && carts.cart) { if (now - x.honked > 450) { x.honked = now; vrMultiplayer.play({ kind: 'honk', id: carts.cart.id }); carts.onHonk(carts.cart) } }

    // ---- The radio: a finger on it, or the top button on either hand, or R. Not R for somebody with a gun out, who needs it.
    { const d = dial.current, sat = carts.cart; let turn = false; const key = keys.current.has('r'); if (key && !d.key && sat && !vr && (carts.driving || !isGun(belt.heldItem))) turn = true; d.key = key
      if (vr) controllers.forEach((c, i) => { const down = !!pads[i]?.gamepad?.buttons[5]?.pressed; if (down && !d.buttons[i] && sat) turn = true; d.buttons[i] = down; const poked = !!sat && c.visible && c.getWorldPosition(v.at).distanceTo(fromCart(sat, KNOB, v.local)) < (d.poked[i] ? 0.13 : 0.08); if (poked && !d.poked[i] && !busyHand(i)) { turn = true; buzz(handOf(c), 0.6, 50) } d.poked[i] = poked })
      if (turn) { const on = tuneOf(carts.tune()!.radio); playPressSound(0.4); toast(on ? on.name : 'Off.', { description: on ? `Now: ${on.what}.` : 'Listen to that. Nothing.', duration: 1700, id: 'radio' }) }
      const sets = new Map<string, { at: Vector3; on: number; loud: number }>(); if (active) for (const one of carts.all.values()) if (one.radio && now - one.born > ARRIVES * 1000) { const own = one === carts.cart, away = one.at.distanceTo(v.head); sets.set(one.id, { at: fromCart(one, KNOB, new Vector3()), on: one.radio, loud: own ? 0.75 : 0.6 / (1 + away * 0.3) * Math.max(0, 1 - away / 32) * (map === 'cargo' && away > 3 && !canSee(v.head, one.at) ? 0.35 : 1) }) } radios.update(sets); hushMusic(!!carts.cart?.radio && active) }

    // ---- Sitting down. The seat goes where the cart goes, the play space goes with the seat, and a head can still look round in it.
    const cart = carts.cart
    if (cart && carts.mine) {
      if (x.ride && (x.ride.id !== carts.mine.id || x.ride.seat !== carts.mine.seat) && vr) blink()
      fromCart(cart, SEATS[carts.mine.seat], v.eye); v.eye.y += cart.knocked * 0.02 * Math.sin(now * 0.03)
      if (vr) { space.rotation.y = cart.yaw - x.turn; v.local.copy(x.head).applyAxisAngle(space.up, space.rotation.y); space.position.copy(v.eye).sub(v.local) }
      else { if (screen.current) screen.current.rotation.y += cart.yaw - x.yaw; space.rotation.y = 0; space.position.copy(v.eye); space.position.y -= screen.current?.position.y ?? 1.6 }
      x.yaw = cart.yaw; player.current.copy(space.position); space.updateMatrixWorld(true)
      if (cart.knocked > 0.93) { jolt(0.35); buzz('both', 0.7, 90) }
    } else if (x.ride) {
      const last = carts.all.get(x.ride.id)
      // Turned back the way the world is, without their eyes going anywhere
      if (vr && space.rotation.y) { space.worldToLocal(v.local.copy(v.head)); space.rotation.y = 0; space.position.copy(v.head).sub(v.local); player.current.copy(space.position); space.updateMatrixWorld(true) }
      if (!snatched.current && last && active) carts.out = stepOut(last, x.ride.seat, ground, new Vector3())
      snatched.current = false
    }
    x.ride = carts.mine && { ...carts.mine }
    // ---- Whoever is stood in the way of one is moved out of it
    if (!carts.mine && active && carts.welcome === 'yes' && !carts.out) for (const one of carts.all.values()) {
      const off = offCart(one, v.head.x, v.head.z); if (off > 0.22 || v.head.y - one.at.y > 2.6 || v.head.y < one.at.y) continue
      v.way.copy(v.head).sub(one.at).setY(0); if (v.way.lengthSq() < 0.01) v.way.set(1, 0, 0)
      const s = Math.sin(one.yaw), c = Math.cos(one.yaw), side = v.way.x * c - v.way.z * s, along = v.way.x * s + v.way.z * c
      if (Math.abs(side) - CART.wide / 2 > Math.abs(along) - CART.long / 2) v.way.set(Math.sign(side) * c, 0, -Math.sign(side) * s); else v.way.set(Math.sign(along) * s, 0, Math.sign(along) * c)
      const step = Math.min(0.22 - off, dt * (2.4 + Math.abs(one.speed) * 1.3)), clear = [0.5, 1.2].every(y => !ground.contact(v.at.copy(v.head).addScaledVector(v.way, step + 0.25).setY(one.at.y + y)))
      if (clear) player.current.addScaledVector(v.way, step)
    }
    // ---- What there is to press
    const say = carts.mine ? null : carts.lifting(1) && !vr ? near('F', 'to throw it') : carts.near ? carts.near.seat === null ? near(vr ? 'GRIP' : 'F', carts.welcome === 'monster' ? 'to pick it up, and whoever is in it' : 'does nothing. It is full', vr ? 'grip' : 'key') : near(vr ? 'GRIP' : 'F', carts.near.seat === DRIVER ? 'to drive' : 'to get in. You can shoot from here', vr ? 'grip' : 'key') : carts.atButton ? near('F', 'for a new cart') : null
    carts.say(carts.welcome === 'busy' ? null : say)
    if (badge.current) { const c = carts.near && carts.all.get(carts.near.id); badge.current.visible = vr && !!c && !!carts.prompt; if (c) { fromCart(c, SEATS[carts.near!.seat ?? 0], badge.current.position).setY(c.at.y + 1.62); badge.current.lookAt(v.head) } }
    // ---- One pair of headlamps between the lot of them, for whichever has somebody in it and is nearest
    let lit: Cart | null = null, close = 30; for (const one of carts.all.values()) if (carts.riders(one.id)[DRIVER]) { const d = one.at.distanceTo(v.head); if (d < close) { close = d; lit = one } }
    if (lamp.current) { lamp.current.intensity = MathUtils.damp(lamp.current.intensity, lit ? 46 : 0, 8, dt); if (lit) { fromCart(lit, [0, 0.62, -CART.long / 2 + 0.1], lamp.current.position); fromCart(lit, [0, 0.3, -9], aim.position); aim.updateMatrixWorld() } }
    for (const one of carts.all.values()) { const was = hits.current.get(one.id) ?? 0; if (one.knocked > was + 0.15 && one.knocked > 0.3) from({ x: one.at.x, y: 0.5, z: one.at.z }, () => { playThudSound(one.knocked * 0.8); playScrapeSound(one.knocked * 0.4) }); hits.current.set(one.id, one.knocked) }
  }, -2)
  const snatched = useRef(false), hits = useRef(new Map<string, number>())
  useEffect(() => { carts.onSnatched = () => { snatched.current = true; jolt(0.8); toast('Out of the cart you come.', { description: 'You stopped. That was the only rule.', duration: 2400 }) }; return () => { carts.onSnatched = nothing } }, [])
  return <group name="carts">
    <CartStation yard={yard} controllers={controllers} active={active} />
    {[...carts.all.values()].map(cart => <OneCart key={cart.id} cart={cart} />)}
    <primitive object={aim} /><spotLight ref={lamp} target={aim} intensity={0} color="#dff6ff" angle={0.62} penumbra={0.7} distance={17} decay={1.4} />
    <group ref={badge} visible={false} scale={1.5}>{carts.prompt && <HeadsetBadge prompt={carts.prompt} />}</group>
  </group>
}
/** The same thing on the page */
export function CartPrompt() {
  useSyncExternalStore(carts.subscribe, () => carts.revision, () => 0)
  return carts.prompt ? <div className="pointer-events-none absolute inset-x-0 top-[62%] z-20 px-4"><PromptBadge prompt={carts.prompt} /></div> : null
}
