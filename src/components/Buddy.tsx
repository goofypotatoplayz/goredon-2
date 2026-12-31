import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CapsuleGeometry, CylinderGeometry, Float32BufferAttribute, type Group, LinearFilter, LinearMipmapLinearFilter, MathUtils, type Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, type Texture, TextureLoader, Vector2, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BUDDY, BuddyLife, BUILD, laidFlat, LOOKS, modeOf, MOODS, PERCH, tellBuddy, TINY, type Pal, type BuddyHand, type BuddyMode, type BuddyNews, type Mood } from '@/lib/buddy'
import type { GearId } from '@/lib/cosmetics'
import { firstPersonOnly } from '@/lib/filming'
import { from, playBuddySound, playGrabSound, type Chirp } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { buzz, handOf } from '@/lib/haptics'
import { hollow, loose } from '@/lib/loose'
import { knock } from '@/lib/looseWork'
import { mallRun } from '@/lib/mallRun'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { toys } from '@/lib/toys'

const nothing = () => {}, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0)
type Tint = readonly [number, number, number]
const SKIN: Tint = [1, 1, 1], JOINT: Tint = [0.32, 0.36, 0.35]
const lay = (shape: BufferGeometry, tint: Tint, at: readonly [number, number, number], size: readonly [number, number, number] = [1, 1, 1], roll = 0) => { shape.scale(...size); if (roll) shape.rotateZ(roll); shape.translate(...at); const n = shape.getAttribute('position').count; shape.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, () => tint).flat(), 3)); return shape.index ? shape.toNonIndexed() : shape }
let built: { trunk: BufferGeometry; arms: BufferGeometry[]; head: BufferGeometry } | null = null
/** The same parts as the rest of the crew, in the same places, for somebody a seventh of the height. No legs on him either. */
const parts = () => built ??= {
  trunk: mergeGeometries([lay(new CapsuleGeometry(0.052, 0.046, 6, 16), SKIN, [0, 0.098, 0], [1, 1, 0.8]), lay(new SphereGeometry(0.044, 14, 10), SKIN, [0, 0.102, 0.036], [1, 1, 0.36]), lay(new SphereGeometry(1, 14, 8), JOINT, [0, 0.042, 0], [0.047, 0.016, 0.037]), lay(new CylinderGeometry(0.019, 0.028, 0.022, 14), JOINT, [0, 0.15, 0]), ...[-1, 1].map(s => lay(new SphereGeometry(0.0185, 12, 9), JOINT, [s * 0.06, BUILD.shoulder, 0]))]),
  arms: [1, -1].map(s => mergeGeometries([lay(new CapsuleGeometry(0.0165, 0.04, 5, 12), SKIN, [0, -0.031, 0]), lay(new SphereGeometry(0.0145, 10, 8), JOINT, [0, -0.06, 0]), lay(new CapsuleGeometry(0.0148, 0.02, 5, 12), SKIN, [0, -0.078, 0]), lay(new SphereGeometry(0.0185, 12, 9), SKIN, [0, -0.103, 0], [1, 0.86, 0.72]), ...[-1, 0, 1].map(f => lay(new CapsuleGeometry(0.0058, 0.009, 3, 7), SKIN, [f * 0.0105, -0.12, 0], [1, 1, 1], 0)), lay(new CapsuleGeometry(0.0058, 0.008, 3, 7), SKIN, [s * -0.019, -0.1, 0.003], [1, 1, 1], s * -0.7)])),
  head: new SphereGeometry(BUILD.face, 28, 20),
}
/** Both pictures his face is made of: src/lib/buddy.ts says what is in them, and scripts/cut-buddy-face.mjs where they came from */
let pictures: [Texture, Texture] | null = null
const faces = () => pictures ??= (['/textures/buddy-face.png', '/textures/buddy-mouths.png'] as const).map(src => { const t = new TextureLoader().load(src); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; return t }) as [Texture, Texture]
const FACE = /* glsl */`
#include <map_fragment>
if ( vHead.z > 0.0 ) {
  vec2 f = vHead.xy / ${BUILD.face.toFixed(3)}, u = f * 0.5 + 0.5; vec3 skin = diffuseColor.rgb, pen = vec3( dot( skin, vec3( 0.3, 0.6, 0.1 ) ) < 0.045 ? 0.5 : 0.012 ); float ink = 0.0; // Chalk, on anybody black
 
  float pink = uFeel.w * ( smoothstep( 0.17, 0.02, length( ( f - vec2( -0.66, -0.2 ) ) * vec2( 1.0, 1.4 ) ) ) + smoothstep( 0.17, 0.02, length( ( f - vec2( 0.68, -0.22 ) ) * vec2( 1.0, 1.4 ) ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.22, 0.24 ), pink * 0.5 );
  float side = f.x < 0.018 ? -1.0 : 1.0; vec2 mid = side < 0.0 ? vec2( -0.322, 0.09 ) : vec2( 0.352, 0.09 ), e = f - mid; float r = side < 0.0 ? 0.33 : 0.345, d = length( e ) / r, eye = smoothstep( 1.03, 0.97, d );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.92, 0.88 ), eye );
  // His pupils are not in the middle of his eyes in the drawing, so they are put there first
  vec2 was = side < 0.0 ? vec2( -0.232, 0.116 ) : vec2( 0.423, 0.112 ), p = was + ( e - uLook ) / uFeel.z; float pupil = d < 1.0 && sign( p.x - 0.018 ) == side ? texture2D( uFace, p * 0.5 + 0.5 ).g : 0.0; ink = max( ink, pupil * eye );
  vec2 glint = e - uLook - vec2( 0.055, 0.06 ) * uFeel.z; float shine = smoothstep( 0.042, 0.026, length( glint ) ) * eye;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012 ), ink ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.95 ), shine );
  // Lids, from above and from underneath, with a line along the edge of each
  float top = r * ( 1.02 - 2.04 * uLids.x ) + e.x * e.x * 0.5 * uLids.x, low = -r * ( 1.02 - 1.2 * uLids.y ) - e.x * e.x * 0.7 * uLids.y + 0.03 * uLids.y, shut = eye * max( step( 0.01, uLids.x ) * smoothstep( top - 0.008, top + 0.008, e.y ), step( 0.01, uLids.y ) * smoothstep( low + 0.008, low - 0.008, e.y ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, skin * 0.93, shut ); ink = eye * max( step( 0.01, uLids.x ) * smoothstep( 0.028, 0.014, abs( e.y - top ) ), step( 0.01, uLids.y ) * smoothstep( 0.024, 0.012, abs( e.y - low ) ) );
  ink = max( ink, texture2D( uFace, u ).r );
  float c = cos( uFeel.y * side ), s = sin( uFeel.y * side ); vec2 hinge = vec2( mid.x, 0.5 ), b = f - hinge - vec2( 0.0, uFeel.x ); b = hinge + vec2( c * b.x - s * b.y, s * b.x + c * b.y ); if ( b.y > 0.36 && sign( b.x - 0.05 ) == side ) ink = max( ink, texture2D( uFace, b * 0.5 + 0.5 ).b );
  vec2 q = vec2( f.x / 1.3 + 0.5, ( f.y + 0.825 ) / 0.65 ); if ( q.x > 0.01 && q.x < 0.99 && q.y > 0.01 && q.y < 0.99 ) { float n = uMouth; vec3 m = texture2D( uMouths, vec2( ( mod( n, 2.0 ) + q.x ) * 0.5, 1.0 - ( floor( n * 0.5 ) + 1.0 - q.y ) * 0.25 ) ).rgb; ink = max( ink, m.r ); diffuseColor.rgb = mix( diffuseColor.rgb, pen, ink ); ink = 0.0; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.72, 0.16, 0.2 ), m.g ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.92, 0.9, 0.84 ), m.b ); }
  diffuseColor.rgb = mix( diffuseColor.rgb, pen, ink );
}`
interface FaceDials { uLook: { value: Vector2 }; /** Eyebrows up, eyebrows tipped, pupils, and pink */ uFeel: { value: { x: number; y: number; z: number; w: number } }; uLids: { value: Vector2 }; uMouth: { value: number } }
function headSkin(): MeshStandardMaterial & { dials: FaceDials } {
  const dials = { uLook: { value: new Vector2() }, uFeel: { value: { x: 0, y: 0, z: 1, w: 0.2 } as never }, uLids: { value: new Vector2() }, uMouth: { value: 0 } } as FaceDials, m = new MeshStandardMaterial({ metalness: 0.05, roughness: 0.62 }) as MeshStandardMaterial & { dials: FaceDials }
  m.dials = dials
  m.onBeforeCompile = shader => {
    const [face, mouths] = faces(); Object.assign(shader.uniforms, dials, { uFace: { value: face }, uMouths: { value: mouths } })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHead;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHead = position;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHead; uniform sampler2D uFace, uMouths; uniform vec2 uLook, uLids; uniform vec4 uFeel; uniform float uMouth;').replace('#include <map_fragment>', FACE)
  }
  m.customProgramCacheKey = () => 'buddy'
  return m
}

/** What there is to know about him this frame. All of it is in the world, except when he is only on show. */
export interface BuddyPose { at: Vector3; turn: Quaternion; look: Vector3; reach: readonly [Vector3 | null, Vector3 | null]; mood: Mood; mode: BuddyMode; stride: number; pace: number; resting: boolean; /** Metres a second he is being swung about at */ going?: Vector3 }
const v = { way: new Vector3(), eye: new Vector3(), side: new Vector3(), undo: new Quaternion(), aim: new Quaternion(), rest: new Quaternion(), out: new Vector3() }
/** Him. `pose` is asked every frame, and says nothing when he is not there. */
export function BuddyFigure({ color, pose, loud }: { color: string; pose: (dt: number) => BuddyPose | null; /** Whether whoever he belongs to is talking, 0 to 1. He joins in. */ loud?: () => number }) {
  const root = useRef<Group>(null), sway = useRef<Group>(null), head = useRef<Group>(null), arms = useRef<Array<Mesh | null>>([]), made = useMemo(parts, [])
  const [skin] = useState(headSkin), [cloth] = useState(() => new MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.58 })), [s] = useState(() => ({ yaw: 0, pitch: 0, blink: 1 + Math.random() * 3, brow: 0, tip: 0, pupil: 1, lid: 0, under: 0, blush: 0.2, look: new Vector2(), sit: 0, tilt: 0 }))
  useEffect(() => { skin.color.set(color); cloth.color.set(color) }, [color, skin, cloth])
  useEffect(() => () => { skin.dispose(); cloth.dispose() }, [skin, cloth])
  useFrame(({ clock }, delta) => {
    const n = root.current, h = head.current, w = sway.current; if (!n || !h || !w) return
    const dt = Math.min(delta, 0.05), p = pose(dt), t = clock.elapsedTime; n.visible = !!p; if (!p) return
    n.position.copy(p.at); n.quaternion.copy(p.turn); v.undo.copy(p.turn).invert()
    const walks = p.mode === 'walk' || p.mode === 'hand' && p.pace > 0.02, seated = p.mode === 'shoulder' || p.resting || p.mode === 'hand' && !walks, loosely = p.mode === 'held' || p.mode === 'air'; s.sit = MathUtils.damp(s.sit, seated ? 1 : 0, 12, dt)
    // Both arms down, and swing through between them, the way anybody gets about with no legs
    const step = p.stride * 17, going = Math.min(1, p.pace * 5), bob = walks ? Math.abs(Math.cos(step)) * 0.026 * going : p.mood === 'excited' && !loosely ? Math.abs(Math.sin(t * 10)) * 0.014 : seated ? Math.sin(t * 2.1) * 0.0018 : 0, shake = p.mood === 'scared' ? Math.sin(t * 71) * 0.0022 : 0
    w.position.set(shake, bob - 0.026 * s.sit, 0); w.rotation.set(walks ? p.pace * 0.16 - Math.sin(step) * 0.3 * going : seated ? -0.05 : 0, 0, 0)
    // His head goes most of the way, and his eyes go first
    v.eye.set(0, BUDDY.head, 0).applyQuaternion(p.turn).add(p.at); v.way.copy(p.look).sub(v.eye).applyQuaternion(v.undo); const yaw = Math.atan2(v.way.x, v.way.z), pitch = Math.atan2(v.way.y, Math.hypot(v.way.x, v.way.z)), behind = Math.abs(yaw) > 2.3
    const wantYaw = behind ? 0 : MathUtils.clamp(yaw, -1.35, 1.35), wantPitch = MathUtils.clamp(pitch, -0.6, 0.85) - (p.mood === 'sad' ? 0.42 : 0); s.yaw = MathUtils.damp(s.yaw, wantYaw * 0.86, 7, dt); s.pitch = MathUtils.damp(s.pitch, wantPitch * 0.8, 7, dt)
    s.tilt = MathUtils.damp(s.tilt, p.mood === 'happy' || p.mood === 'cheeky' ? 0.16 : p.mood === 'worried' ? -0.14 : p.mood === 'curious' ? 0.34 * (Math.sin(t * 0.9) > 0 ? 1 : -1) : p.mood === 'excited' ? Math.sin(t * 12) * 0.12 : p.mood === 'sad' ? -0.1 : p.mood === 'dizzy' ? Math.sin(t * 5) * 0.3 : Math.sin(t * 0.7) * 0.03, 6, dt)
    h.rotation.set(-s.pitch, s.yaw, s.tilt + (loosely ? MathUtils.clamp(-(p.going?.x ?? 0) * 0.05, -0.3, 0.3) : 0), 'YXZ')
    const { dials } = skin, want = LOOKS[p.mood], k = 1 - Math.exp(-14 * dt), dart = Math.sin(t * 1.3) > 0.94 ? 0.03 : 0
    const ex = p.mood === 'dizzy' ? Math.cos(t * 9) * 0.12 : MathUtils.clamp((yaw - s.yaw) * 0.42 + dart, -0.15, 0.15), ey = p.mood === 'dizzy' ? Math.sin(t * 9) * 0.12 : MathUtils.clamp((pitch - s.pitch) * 0.42, -0.13, 0.13); s.look.x += (ex - s.look.x) * (1 - Math.exp(-20 * dt)); s.look.y += (ey - s.look.y) * (1 - Math.exp(-20 * dt)); dials.uLook.value.copy(s.look)
    s.brow += (want.brow - s.brow) * k; s.tip += (want.tip - s.tip) * k; s.pupil += (want.pupil - s.pupil) * k; s.lid += (want.lid - s.lid) * k; s.under += (want.under - s.under) * k; s.blush += (want.blush - s.blush) * k * 0.4
    s.blink -= dt; if (s.blink < -0.13) s.blink = 1.4 + Math.random() * 3.6; const wink = s.blink < 0 ? 1 - Math.abs(s.blink + 0.065) / 0.065 : 0
    const feel = dials.uFeel.value; feel.x = s.brow; feel.y = s.tip; feel.z = s.pupil; feel.w = s.blush; dials.uLids.value.set(Math.max(s.lid, wink > 0 ? 0.35 + wink * 0.65 : 0), s.under)
    const talking = loud?.() ?? 0; dials.uMouth.value = talking > 0.12 && p.mood === 'calm' ? (Math.sin(t * 19) > 0.2 ? 2 : 5) : want.mouth
    for (const i of [0, 1] as const) {
      const arm = arms.current[i], side = i ? -1 : 1, to = p.reach[i]; if (!arm) continue
      let long = 1
      if (to) { v.out.copy(to).sub(p.at).applyQuaternion(v.undo).divideScalar(TINY).sub(v.side.copy(arm.position).add(w.position)); const d = v.out.length(); long = MathUtils.clamp((d - 0.006) / (BUILD.reach + 0.015), 0.7, BUDDY.stretch); v.aim.setFromUnitVectors(DOWN, v.out.normalize()) }
      else {
        const wave = walks ? Math.sin(step + i * 0.35) * going * 0.85 : 0, up = p.mode === 'air' ? 2.5 + Math.sin(t * 21 + i * 2) * 0.4 : p.mode === 'held' ? 0.5 + Math.sin(t * 5 + i) * 0.14 : p.mode === 'down' ? 1.2 : p.mood === 'scared' ? 0.25 : p.mood === 'excited' ? 1.5 + Math.sin(t * 15 + i * 2) * 0.5 : p.mood === 'sad' ? 0.06 : p.mood === 'happy' ? 0.5 + Math.sin(t * 9) * 0.2 : 0.2 + Math.sin(t * 1.7 + i) * 0.03
        v.out.set(Math.sin(up) * side, -Math.cos(up), 0).applyAxisAngle(v.side.set(1, 0, 0), wave - 0.12 - (p.mood === 'scared' ? 1.5 : 0) - s.sit * 0.35); v.aim.setFromUnitVectors(DOWN, v.out.normalize())
      }
      arm.quaternion.slerp(v.aim, 1 - Math.exp(-(to ? 26 : 15) * dt)); arm.scale.y = MathUtils.damp(arm.scale.y, long, 22, dt)
    }
  })
  return <group ref={root} visible={false} scale={TINY}>
    <group ref={sway}>
      <mesh geometry={made.trunk} material={cloth} dispose={null} castShadow raycast={nothing} />
      <group ref={head} position={[0, BUILD.neck, 0]}><mesh geometry={made.head} material={skin} position={[0, BUILD.head - BUILD.neck, 0]} scale={[1, 0.945, 0.96]} dispose={null} castShadow raycast={nothing} /></group>
      {[0, 1].map(i => <mesh key={i} ref={m => { arms.current[i] = m }} geometry={made.arms[i]} material={cloth} position={[(i ? -1 : 1) * BUILD.wide * 0.93, BUILD.shoulder, 0]} dispose={null} castShadow raycast={nothing} />)}
    </group>
  </group>
}

/** On his own, stood still, for shops and mirrors. Faces +Z, on his knuckles, on the origin. */
export function BuddyShow({ color = '#fefefe', seated = false }: { color?: string; seated?: boolean }) {
  const [p] = useState((): BuddyPose => ({ at: new Vector3(), turn: new Quaternion(), look: new Vector3(0, 0.3, 2), reach: [null, null], mood: 'calm', mode: seated ? 'shoulder' : 'walk', stride: 0, pace: 0, resting: false })), s = useRef({ mood: 0 })
  return <BuddyFigure color={color} pose={() => { const t = performance.now() / 1000; p.look.set(Math.sin(t * 0.8) * 1.2, 0.3 + Math.sin(t * 0.5) * 0.3, 1.6); if (t > s.current.mood) { s.current.mood = t + 2.2; p.mood = (['calm', 'happy', 'cheeky', 'curious', 'excited', 'sad', 'proud'] as const)[Math.floor(Math.random() * 7)] } return p }} />
}

const SAYS: Partial<Record<BuddyNews, Chirp>> = { lifted: 'what', seated: 'happy', thrown: 'whee', bump: 'oof', landed: 'oof', up: 'happy', touch: 'happy', five: 'slap', poked: 'what', gasp: 'gasp', lost: 'happy', petted: 'purr', aboard: 'happy', step: 'step' }
/** A shoulder, near enough: the left one */
const SEAT = { vr: [-0.235, -0.215, -0.05], flat: [-0.43, -0.4, -0.66] } as const
/**
 * This player's own. In a headset: get hold of either of his arms to lift him off, swing him, throw him, or put him back up on
 * your shoulder. Hold a hand out to him, open, and he comes and puts his in it. On a keyboard L puts him down and calls him
 * back, I picks him up by an arm and then throws him, and holding O is a hand held out.
 */
export function OwnBuddy({ gear, color, active, hidden, controllers, ground, speaking, busy }: { gear: readonly GearId[]; color: string; active: boolean; hidden: boolean; controllers: Group[]; ground: Ground; speaking: number; /** Hands that have something else in them */ busy: (index: number) => boolean }) {
  const has = gear.includes('babyap3x'), gl = useThree(s => s.gl), [life] = useState(() => new BuddyLife()), keys = useRef({ down: false, lift: false, offer: false, flatHold: false, palm: false, up: 0 }), palm = useRef<Group>(null), says = useRef(speaking)
  const hands = useMemo((): (BuddyHand & { was: Vector3; seen: boolean })[] => Array.from({ length: 6 }, () => ({ at: new Vector3(), grip: false, going: new Vector3(), was: new Vector3(), seen: false })), []), w = useMemo(() => ({ back: new Quaternion(),  eye: new Vector3(), look: new Vector3(), turn: new Quaternion(), seat: new Vector3(), at: new Vector3(), frights: [] as Vector3[], pals: [] as Pal[], others: [] as Vector3[], hands: [] as BuddyHand[], near: 0, things: [] as { id: string; at: Vector3 }[] }), []), p = useRef<BuddyPose | null>(null), wrap = useRef<Group>(null)
  useEffect(() => { says.current = speaking }, [speaking])
  useEffect(() => {
    if (!has) return
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)), k = keys.current
    const down = (e: KeyboardEvent) => { if (e.repeat || typing(e.target)) return; const key = e.key.toLowerCase(); if (key === 'l') k.down = true; if (key === 'i') k.lift = true; if (key === 'o') k.offer = true; if (key === 'm') k.palm = true }, up = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'o') k.offer = false; if (e.key.toLowerCase() === 'm') k.palm = false }, blur = () => { k.offer = k.palm = false }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    const mine = wrap.current
    return () => { if (mine) firstPersonOnly.delete(mine); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); toys.buddy = undefined; toys.cuddling = [false, false]; life.home() }
  }, [has, life])
  // Somewhere else, or somebody else: he starts again from the shoulder
  useEffect(() => { life.home(); keys.current.flatHold = false }, [ground, hidden, life])
  const pose = (dt: number): BuddyPose | null => { if (!has || !active || hidden) return null; void dt; return p.current }
  useFrame(({ camera }, delta) => {
    const k = keys.current; if (!has || !active || hidden) { toys.buddy = undefined; toys.cuddling = [false, false]; k.down = k.lift = false; return }
    const dt = Math.min(delta, 0.05), vr = gl.xr.isPresenting; camera.getWorldPosition(w.eye); camera.getWorldDirection(w.look); camera.getWorldQuaternion(w.turn); const yaw = Math.atan2(-w.look.x, -w.look.z)
    w.seat.fromArray(vr ? SEAT.vr : SEAT.flat).applyAxisAngle(UP, yaw).add(w.eye)
    w.hands.length = 0
    const move = (h: typeof hands[number]) => { if (h.seen) h.going.lerp(w.at.copy(h.at).sub(h.was).divideScalar(Math.max(delta, 0.001)).clampLength(0, 16), 1 - Math.exp(-24 * dt)); else h.going.set(0, 0, 0); h.was.copy(h.at); h.seen = true; w.hands.push(h) }
    if (vr) controllers.forEach((c, i) => { const h = hands[i], pad = (c.userData.inputSource as XRInputSource | undefined)?.gamepad; if (!c.visible || !pad) { h.seen = false; h.grip = false; h.at.set(0, -999, 0); w.hands.push(h); return } c.getWorldPosition(h.at); h.grip = (pad.buttons[1]?.value ?? 0) > (h.grip ? 0.35 : 0.6) && (h.grip || !busy(i)); h.flat = !h.grip && (pad.buttons[0]?.value ?? 0) < 0.35 && !busy(i) ? laidFlat(w.at.set(0, 1, 0).applyQuaternion(c.getWorldQuaternion(w.back)).y) : undefined; move(h) })
    else {
      // One hand, in front of the middle of the screen, for picking him up with, and the same one lower down for holding out
      const h = hands[0]; h.called = false; h.flat = undefined; if (!k.palm) k.up = 0
      if (k.down) { if (life.mode === 'shoulder') { life.putDown({ ...world(yaw, vr) }); playGrabSound(true) } else { life.sit(); k.flatHold = false; playBuddySound('happy', 0.7) } }
      if (k.lift) { if (k.flatHold) k.flatHold = false; else if (life.at.distanceTo(w.eye) < 4.5) { k.flatHold = true; life.holds = []; life.lift(0, 1, h.at.set(0.12, -0.1, -0.6).applyQuaternion(w.turn).add(w.eye)); playGrabSound(true); playBuddySound('what', 0.8) } }
      if (k.flatHold) { h.at.set(0.14, -0.08, -0.62).applyQuaternion(w.turn).add(w.eye); h.grip = true; move(h) }
      else if (life.holds.length) { h.grip = false; h.going.copy(w.look).multiplyScalar(6.5).setY(w.look.y * 6.5 + 2.2); w.hands.push(h) }
      else if (k.palm) {
        // Down on the floor for him to get onto, and then up to where they can look at each other
        const aboard = life.aboard === 0; k.up = MathUtils.damp(k.up, aboard && life.pace === 0 ? 1 : 0, 3.2, dt)
        const low = life.mode === 'shoulder' ? w.at.lerpVectors(w.seat, w.eye, 0.2).setY(w.seat.y + 0.02) : w.at.set(w.eye.x - Math.sin(yaw) * 0.85, 0, w.eye.z - Math.cos(yaw) * 0.85); if (life.mode !== 'shoulder' && !aboard) low.y = ground.floor(v.out.set(low.x, Math.min(w.eye.y, life.at.y + 0.6), low.z)) + 0.05; if (aboard) { if (k.up < 0.02) low.copy(h.at); else low.y = Math.min(h.at.y, w.eye.y - 0.3) }
        h.at.copy(low).lerp(v.side.set(-Math.sin(yaw) * 0.62, -0.24, -Math.cos(yaw) * 0.62).add(w.eye), k.up); h.grip = false; h.flat = 'up'; move(h); h.going.clampLength(0, 1)
      }
      else if (k.offer) { h.at.set(0, 0, 0).add(w.eye).addScaledVector(w.at.set(-Math.sin(yaw), 0, -Math.cos(yaw)), 0.62); h.at.y = life.mode === 'shoulder' ? life.at.y + 0.16 : Math.min(w.eye.y - 0.35, life.at.y + 0.2); if (life.mode === 'shoulder') h.at.lerpVectors(w.seat, w.eye, 0.25).setY(w.seat.y + 0.16); h.grip = false; h.called = true; move(h) }
      else { h.seen = false; h.grip = false; h.at.set(0, -999, 0); w.hands.push(h) }
    }
    k.down = k.lift = false
    w.near -= dt; w.frights.length = w.others.length = w.pals.length = 0
    for (const o of vrMultiplayer.players.values()) {
      if (o.id === vrMultiplayer.localId || o.map !== vrMultiplayer.players.get(vrMultiplayer.localId)?.map) continue
      w.at.set(...o.head.position); const d = w.at.distanceTo(life.at); if (d > 14) continue
      if (o.hunt?.as || mallRun.match.phase === 'hunt' && mallRun.match.monster === o.id) { w.frights.push(w.at.clone()); continue }
      // And whoever they have brought with them
      if (o.gear?.includes('babyap3x') && !vrMultiplayer.blocked.has(o.id)) w.pals.push({ id: o.id, at: o.buddy ? new Vector3(...o.buddy.at) : w.at.clone().setY(w.at.y - 0.2), up: !o.buddy || o.buddy.mode !== 4, first: o.id < vrMultiplayer.localId })
      w.others.push(w.at.clone()); if (d < 2.4 && w.hands.length < 6) for (const hand of [o.leftHand, o.rightHand]) if (hand.visible && w.hands.length < 6) { const h = hands[w.hands.length]; h.at.set(...hand.position); if (h.at.distanceTo(life.at) > 0.9) continue; h.grip = false; h.theirs = true; h.going.set(0, 0, 0); w.hands.push(h) }
    }
    if (w.near < 0) { w.near = 0.5; w.things = life.mode !== 'walk' ? [] : [...loose.things.values()].filter(t => !t.held && !hollow(t.kind) && t.sort.heavy < 1.5 && t.kind !== 'shell' && t.kind !== 'boomer' && t.at.distanceTo(life.at) < 3).map(t => ({ id: t.id, at: t.at })) }
    const news = life.step(dt, world(yaw, vr)), near = Math.max(0, 1 - life.at.distanceTo(w.eye) / 14)
    if (news) {
      const what = SAYS[news]; if (what) from(life.at, () => playBuddySound(what, near * (news === 'step' ? 0.8 : 1)))
      const holding = life.holds[0]?.hand, hand = holding ?? w.hands.findIndex(h => !h.theirs && h.at.distanceTo(life.at) < 0.5), c = vr && hand >= 0 && hand < 2 ? controllers[hand] : undefined
      if (c && news === 'aboard') buzz(handOf(c), 0.5, 90); if (news === 'lifted') { playGrabSound(true); if (c) buzz(handOf(c), 0.7, 70) } else if (news === 'thrown' || news === 'seated') playGrabSound(false)
      if (c && (news === 'touch' || news === 'petted')) buzz(handOf(c), 0.3, 60); if (c && news === 'five') buzz(handOf(c), 1, 90)
      if (news === 'poked' && life.thing) { const t = loose.things.get(life.thing); if (t && !t.held) knock(t, w.at.copy(t.at).sub(life.at).setY(0).normalize().multiplyScalar(0.9).setY(0.7).clone()) }
    }
    for (const i of [0, 1] as const) toys.cuddling[i] = vr && life.holds.some(h => h.hand === i)
    toys.buddy = tellBuddy(life)
    if (palm.current) { const shown = !vr && k.palm && !life.holds.length; palm.current.visible = shown; if (shown) { palm.current.position.copy(hands[0].at); palm.current.rotation.set(0, yaw, 0) } }
    // The video camera draws the whole of whoever is holding it, and him on their shoulder with them. Off it, this is the only one there is.
    if (wrap.current) { if (life.mode === 'shoulder') firstPersonOnly.add(wrap.current); else { firstPersonOnly.delete(wrap.current); wrap.current.visible = true } }
    p.current = { at: life.at, turn: life.turn, look: life.look, reach: life.reach, mood: life.mood, mode: life.mode, stride: life.stride, pace: life.pace, resting: life.resting, going: life.going }
  })
  const world = (yaw: number, vr: boolean) => ({ ground, eye: w.eye, yaw, seat: w.seat, inward: vr ? 0.75 : 1.85, hands: w.hands, frights: w.frights, others: w.others, pals: w.pals, when: Date.now() / 1000, things: w.things })
  return has ? <><group ref={wrap}><BuddyFigure color={color} pose={pose} loud={() => says.current} /></group><group ref={palm} visible={false} name="open-palm"><OpenPalm color={color} /></group></> : null
}

/** A flat screen has no hand to lay flat, so it gets lent one. Palm up, with a wrist going off towards whoever is asking. */
function OpenPalm({ color }: { color: string }) {
  const skin = <meshStandardMaterial color={color} roughness={0.55} metalness={0.1} />
  return <group position={[0, PERCH.on - 0.052, 0]}>
    <mesh scale={[1.05, 0.34, 1]} castShadow raycast={nothing}><sphereGeometry args={[0.095, 20, 14]} />{skin}</mesh>
    {[-0.048, 0, 0.048].map(x => <mesh key={x} position={[x, 0.004, -0.115]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow raycast={nothing}><capsuleGeometry args={[0.022, 0.075, 5, 10]} />{skin}</mesh>)}
    <mesh position={[0.1, 0.004, -0.02]} rotation={[Math.PI / 2, 0, -0.9]} castShadow raycast={nothing}><capsuleGeometry args={[0.021, 0.055, 5, 10]} />{skin}</mesh>
    <mesh position={[0, -0.006, 0.2]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.05, 0.062, 0.26, 14]} />{skin}</mesh>
  </group>
}

/** Somebody else's. He is where they say he is, and it is you he looks at if you are near enough to be worth it. */
export function TheirBuddy({ player, players, seat, loud }: { player: NetworkPlayer; players: ReadonlyMap<string, NetworkPlayer>; /** Writes where he sits, and says whether there is anybody there for him to sit on */ seat: (at: Vector3, turn: Quaternion) => boolean; loud: () => number }) {
  const [s] = useState(() => ({ p: { at: new Vector3(), turn: new Quaternion(), look: new Vector3(), reach: [null, null] as [Vector3 | null, Vector3 | null], mood: 'calm' as Mood, mode: 'shoulder' as BuddyMode, stride: 0, pace: 0, resting: false }, hands: [new Vector3(), new Vector3()], at: new Vector3(), turn: new Quaternion(), eye: new Vector3(), there: false })), camera = useThree(x => x.camera)
  return <BuddyFigure color={player.color} loud={loud} pose={dt => {
    const live = players.get(player.id), now = live?.buddy, { p } = s; if (!live || !seat(s.at, s.turn)) { s.there = false; return null }
    camera.getWorldPosition(s.eye); const mood = p.mood
    if (!now) { p.mode = 'shoulder'; p.reach[0] = p.reach[1] = null; p.pace = 0; p.resting = false; p.at.copy(s.at); p.turn.copy(s.turn).multiply(INWARD); p.look.set(...live.head.position); p.mood = p.at.distanceTo(s.eye) < 2 ? 'happy' : 'calm' }
    else {
      s.at.set(...now.at); s.turn.set(...now.turn); if (!s.there || s.at.distanceToSquared(p.at) > 9) { p.at.copy(s.at); p.turn.copy(s.turn) } else { p.at.lerp(s.at, 1 - Math.exp(-15 * dt)); p.turn.slerp(s.turn, 1 - Math.exp(-15 * dt)) }
      p.mode = modeOf(now.mode); p.mood = MOODS[now.mood]; p.stride = Math.abs(now.stride - p.stride) > 3 ? now.stride : MathUtils.damp(p.stride, now.stride, 15, dt); p.resting = now.pace < 0; p.pace = Math.max(0, now.pace); p.look.set(...now.look)
      for (const i of [0, 1] as const) p.reach[i] = now.reach?.[i] ? s.hands[i].lerp(v.out.set(...now.reach[i]!), p.reach[i] ? 1 - Math.exp(-18 * dt) : 1) : null
      if (!p.reach[0] && !p.reach[1] && p.mood !== 'scared' && p.at.distanceTo(s.eye) < 2.6) p.look.copy(s.eye)
    }
    s.there = true
    if (p.mood !== mood && p.at.distanceTo(s.eye) < 6 && now) { const what: Chirp | null = p.mood === 'happy' ? 'happy' : p.mood === 'scared' ? 'gasp' : p.mood === 'dizzy' ? 'oof' : p.mood === 'wow' && now.mode === 2 ? 'whee' : null; if (what) from(p.at, () => playBuddySound(what, 0.7 * Math.max(0, 1 - p.at.distanceTo(s.eye) / 8))) }
    return p
  }} />
}
const INWARD = new Quaternion().setFromAxisAngle(UP, Math.PI - 0.75)
