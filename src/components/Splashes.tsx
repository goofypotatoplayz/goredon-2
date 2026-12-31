import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { setDrowned } from '@/lib/audioOutput'
import { from, playBubblesSound, playPaddleSound, playSplashSound } from '@/lib/gameSounds'
import { breath, lightAt } from '@/lib/mallLook'
import { isMonsterNow, mallRun } from '@/lib/mallRun'
import { vrMultiplayer } from '@/lib/multiplayer'
import { MURK, splash, takeSplashes, waterAt, wetnessAt } from '@/lib/water'

const nothing = () => {}
const RINGS = 56, DROPS = 320, AIR = 90
/** Somebody who might be getting wet */
interface Wader { at: Vector3; under: boolean; mine: boolean; size: number; hands: Vector3[]; seen: number; ring: number; paddled: number }

/**
 * WHAT HAPPENS TO THE TOP OF THE WATER: rings going out from whoever is in it, drops when somebody arrives, and air coming up
 * from anybody with their head under. Then what it looks and sounds like from underneath, which is only for whoever is there.
 */
export function Splashes({ muted }: { muted: boolean }) {
  const made = useMemo(() => {
    const rings = new InstancedBufferGeometry(), flat = new PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2)
    rings.index = flat.index; rings.setAttribute('position', flat.getAttribute('position'))
    // Where, when it started, how wide it gets, and how much light there is on it
    const spot = new InstancedBufferAttribute(new Float32Array(RINGS * 4).fill(-99), 4), kind = new InstancedBufferAttribute(new Float32Array(RINGS * 3), 3); rings.setAttribute('aSpot', spot); rings.setAttribute('aKind', kind); rings.instanceCount = RINGS
    const ripples = new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, uniforms: { uNow: { value: 0 } },
      vertexShader: 'attribute vec4 aSpot; attribute vec3 aKind; uniform float uNow; varying vec2 vUv; varying vec3 vKind; void main() { float age = ( uNow - aSpot.w ) / aKind.y; vUv = position.xz; vKind = vec3( aKind.x, clamp( age, 0.0, 1.0 ), aKind.z ); float wide = aKind.x * ( 0.12 + 0.88 * sqrt( clamp( age, 0.0, 1.0 ) ) ); gl_Position = age < 0.0 || age > 1.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * vec4( aSpot.xyz + position * wide, 1.0 ); }',
      // Two or three lines, the outside one the tallest, each lit on the side that leans towards the light
      fragmentShader: 'varying vec2 vUv; varying vec3 vKind; void main() { float r = length( vUv ); if ( r > 1.0 ) discard; float line = exp( - pow( ( r - 0.9 ) * 15.0, 2.0 ) ) + 0.55 * exp( - pow( ( r - 0.68 ) * 13.0, 2.0 ) ) + 0.28 * exp( - pow( ( r - 0.44 ) * 11.0, 2.0 ) ); float lean = 0.35 + 0.65 * smoothstep( -0.4, 1.0, dot( normalize( vUv + 1e-4 ), vec2( 0.6, -0.8 ) ) ); gl_FragColor = vec4( vec3( 0.62, 0.74, 0.8 ) * vKind.z * line * lean * pow( 1.0 - vKind.y, 1.6 ), 1.0 ); }' })
    const dots = (n: number) => { const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(new Float32Array(n * 3).fill(-99), 3)); shape.setAttribute('aSize', new BufferAttribute(new Float32Array(n * 2), 2)); return shape }
    const wet = (air: boolean) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: air ? AdditiveBlending : NormalBlending, uniforms: { uTall: { value: 800 } },
      vertexShader: 'attribute vec2 aSize; uniform float uTall; varying float vLight; void main() { vec4 at = modelViewMatrix * vec4( position, 1.0 ); vLight = aSize.y; gl_Position = aSize.x <= 0.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * at; gl_PointSize = clamp( aSize.x * uTall / max( 0.1, - at.z ), 0.0, 48.0 ); }',
      fragmentShader: air ? 'varying float vLight; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length( p ); if ( r > 1.0 ) discard; float rim = smoothstep( 0.55, 0.95, r ) * smoothstep( 1.0, 0.92, r ), spark = smoothstep( 0.3, 0.05, length( p + vec2( 0.35, 0.4 ) ) ); gl_FragColor = vec4( vec3( 0.42, 0.62, 0.66 ) * ( rim * 0.5 + spark * 0.8 ) * vLight, 1.0 ); }'
        : 'varying float vLight; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length( p * vec2( 1.5, 1.0 ) ); if ( r > 1.0 ) discard; float spark = smoothstep( 0.5, 0.0, length( p + vec2( 0.2, 0.35 ) ) ); gl_FragColor = vec4( vec3( 0.34, 0.44, 0.47 ) * vLight * ( 0.45 + 1.5 * spark ), 0.32 + 0.5 * spark ); }' })
    // Laid over everything, in both eyes, wherever they are pointing
    const veil = new PlaneGeometry(2, 2), over = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uColour: { value: new Color() }, uOver: { value: 0 }, uTime: breath.time, uCloud: breath.cloud },
      vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uColour; uniform float uOver, uTime; uniform sampler2D uCloud; void main() { float moves = texture2D( uCloud, vUv * 0.23 + vec2( uTime * 0.021, uTime * 0.033 ) ).r + texture2D( uCloud, vUv * 0.41 - vec2( uTime * 0.027, uTime * 0.012 ) ).r, edge = smoothstep( 0.5, 1.5, length( vUv ) ); gl_FragColor = vec4( uColour * ( 0.55 + 0.6 * moves ) * ( 1.0 - 0.6 * edge ), uOver * ( 0.8 + 0.2 * moves ) + edge * 0.34 * step( 0.01, uOver ) ); }' })
    return { rings, spot, kind, ripples, drops: dots(DROPS), air: dots(AIR), water: wet(false), bubbles: wet(true), veil, over }
  }, [])
  useEffect(() => () => { for (const one of [made.rings, made.ripples, made.drops, made.air, made.water, made.bubbles, made.veil, made.over]) one.dispose(); setDrowned(false); breath.wet.value = 0 }, [made])
  const s = useRef({ ring: 0, drop: 0, bubble: 0, waders: new Map<string, Wader>(), going: new Float32Array(DROPS * 3), left: new Float32Array(DROPS), rise: new Float32Array(AIR), air: 0, under: false }), sheet = useRef<Mesh>(null), v = useMemo(() => ({ head: new Vector3(), at: new Vector3() }), []), light = useMemo(() => new Color(), [])

  useFrame(({ camera, clock, size }, delta) => {
    const now = clock.elapsedTime, dt = Math.min(delta, 0.05), x = s.current
    camera.getWorldPosition(v.head)
    // ---- Underneath
    const level = waterAt(v.head.x, v.head.y, v.head.z), under = v.head.y < level - 0.015
    if (under !== x.under) { x.under = under; setDrowned(under && !muted); breath.wet.value = under ? 1 : 0; if (under) { const murk = MURK[wetnessAt(v.head.z)]; (breath.murk.value as Color).copy(murk.deep); (made.over.uniforms.uColour.value as Color).set(murk.veil); x.air = 7; if (!muted) playBubblesSound(0.7) } }
    made.over.uniforms.uOver.value = under ? MURK[wetnessAt(v.head.z)].over : 0
    if (sheet.current) sheet.current.visible = under
    const ring = (px: number, py: number, pz: number, wide: number, long: number, strong: number) => { const i = x.ring = (x.ring + 1) % RINGS; lightAt(px, py + 0.4, pz, light, 3); const lit = Math.min(1, 0.05 + (light.r + light.g + light.b) * 1.3); made.spot.setXYZW(i, px, py + 0.012, pz, now); made.kind.setXYZ(i, wide, long, strong * lit); made.spot.needsUpdate = made.kind.needsUpdate = true }
    const bubble = (px: number, py: number, pz: number) => { const i = x.bubble = (x.bubble + 1) % AIR; made.air.getAttribute('position').setXYZ(i, px, py, pz); made.air.getAttribute('aSize').setXY(i, 0.012 + Math.random() * 0.03, 0.4 + Math.random() * 0.5); x.rise[i] = 0.5 + Math.random() * 0.7 }
    // ---- Everybody in it
    const wade = (id: string, at: Vector3, tall: number, size: number, hands: Vector3[], mine: boolean) => {
      const top = waterAt(at.x, at.y - tall * 0.5, at.z)
      let w = x.waders.get(id)
      if (!w) x.waders.set(id, w = { at: at.clone(), under: at.y - tall < top, mine, size, hands: hands.map(h => h.clone()), seen: now, ring: 0, paddled: 0 })
      const wet = at.y - tall < top - 0.05 && Number.isFinite(top), speed = w.at.distanceTo(at) / Math.max(dt, 0.004), fall = (w.at.y - at.y) / Math.max(dt, 0.004), crossing = at.y > top - 0.35 && at.y - tall < top
      // Everybody else only says where they are, so how hard they went in is worked out from that
      if (!mine && wet && !w.under && fall > 1.5) splash(at.x, top, at.z, Math.min(1, fall / 9 * Math.min(1.6, size)))
      w.under = wet
      if (wet && crossing && now - w.ring > (speed > 0.6 ? 0.22 : 1.1)) { w.ring = now; ring(at.x + (Math.random() - 0.5) * 0.2, top, at.z + (Math.random() - 0.5) * 0.2, (0.7 + Math.min(1.4, speed * 0.4)) * size, 1.5 + Math.random() * 0.5, 0.25 + Math.min(0.6, speed * 0.2)) }
      hands.forEach((hand, i) => {
        const was = w!.hands[i] ??= hand.clone(), quick = was.distanceTo(hand) / Math.max(dt, 0.004), deep = top - hand.y
        if (Number.isFinite(top) && was.y > top !== hand.y > top && quick > 0.7) { ring(hand.x, top, hand.z, 0.5 * size, 0.9, 0.55); drip(hand.x, top, hand.z, 7, Math.min(1, quick / 6) * 0.45) }
        if (deep > 0.05 && quick / size > 1.6 && now - w!.paddled > 0.42) { w!.paddled = now; if (!muted) from({ x: hand.x, y: hand.y, z: hand.z }, () => playPaddleSound(Math.min(0.9, 0.3 + quick / size * 0.12))); for (let k = 0; k < 4; k++) bubble(hand.x + (Math.random() - 0.5) * 0.2, hand.y, hand.z + (Math.random() - 0.5) * 0.2) }
        was.copy(hand)
      })
      if (at.y < top - 0.1 && Math.random() < dt * 3.2) bubble(at.x + (Math.random() - 0.5) * 0.16, at.y - 0.12, at.z + (Math.random() - 0.5) * 0.16)
      w.at.copy(at); w.seen = now; w.size = size
    }
    const drip = (px: number, py: number, pz: number, n: number, hard: number) => {
      lightAt(px, py + 0.5, pz, light, 3); const lit = 0.12 + Math.min(1.4, (light.r + light.g + light.b) * 1.4), at = made.drops.getAttribute('position'), big = made.drops.getAttribute('aSize')
      for (let k = 0; k < n; k++) { const i = x.drop = (x.drop + 1) % DROPS, a = Math.random() * Math.PI * 2, out = (0.4 + Math.random() * 2.2) * (0.4 + hard); at.setXYZ(i, px + Math.sin(a) * 0.12, py + 0.02, pz + Math.cos(a) * 0.12); big.setXY(i, 0.012 + Math.random() * 0.03 * (0.6 + hard), lit); x.going.set([Math.sin(a) * out, (1 + Math.random() * 3.6) * (0.35 + hard), Math.cos(a) * out], i * 3); x.left[i] = 1.6 }
    }
    if (Number.isFinite(level) || x.waders.has('me')) wade('me', v.head, 1.6 * (mallRun.isMonster ? mallRun.beast.size : 1), mallRun.isMonster ? mallRun.beast.size : 1, mallRun.isMonster ? mallRun.hands : [], true)
    for (const p of vrMultiplayer.players.values()) { if (p.map !== 'mall') continue; v.at.set(...p.head.position); if (v.at.distanceToSquared(v.head) > 3600) continue; const size = isMonsterNow(p.id) ? mallRun.beast.size : p.hunt?.as ? p.hunt.tall ?? 1 : 1; wade(p.id, v.at, 1.6 * size, size, [p.leftHand, p.rightHand].filter(h => h.visible).map(h => new Vector3(...h.position)), false) }
    for (const [id, w] of x.waders) if (now - w.seen > 2) x.waders.delete(id)
    for (const one of takeSplashes()) {
      if (Math.hypot(one.x - v.head.x, one.z - v.head.z) > 70) continue
      drip(one.x, one.y, one.z, Math.round(18 + one.hard * 80), 0.25 + one.hard)
      ring(one.x, one.y, one.z, 1.2 + one.hard * 2.4, 1.6, 0.9); ring(one.x, one.y, one.z, 0.7 + one.hard * 1.5, 1.1, 1)
      if (!muted) from({ x: one.x, y: one.y, z: one.z }, () => playSplashSound(0.25 + one.hard * 0.75))
    }
    if (under && x.air > 0) { x.air -= dt * 9; bubble(v.head.x + (Math.random() - 0.5) * 0.5, v.head.y - 0.1 + Math.random() * 0.2, v.head.z + (Math.random() - 0.5) * 0.5) }
    // ---- Down again, and up
    made.ripples.uniforms.uNow.value = now; made.water.uniforms.uTall.value = made.bubbles.uniforms.uTall.value = size.height * 0.9
    const at = made.drops.getAttribute('position'), big = made.drops.getAttribute('aSize'); let moved = false
    for (let i = 0; i < DROPS; i++) { if (x.left[i] <= 0) continue; moved = true; x.left[i] -= dt; x.going[i * 3 + 1] -= 9.81 * dt; at.setXYZ(i, at.getX(i) + x.going[i * 3] * dt, at.getY(i) + x.going[i * 3 + 1] * dt, at.getZ(i) + x.going[i * 3 + 2] * dt); if (x.left[i] <= 0 || x.going[i * 3 + 1] < 0 && at.getY(i) < waterAt(at.getX(i), at.getY(i), at.getZ(i))) { x.left[i] = 0; big.setX(i, 0) } }
    if (moved) at.needsUpdate = big.needsUpdate = true
    const up = made.air.getAttribute('position'), round = made.air.getAttribute('aSize'); let rising = false
    for (let i = 0; i < AIR; i++) { if (x.rise[i] <= 0) continue; rising = true; const y = up.getY(i) + x.rise[i] * dt; up.setXYZ(i, up.getX(i) + Math.sin(now * 7 + i) * dt * 0.12, y, up.getZ(i) + Math.cos(now * 6 + i * 2) * dt * 0.12); if (y > waterAt(up.getX(i), y, up.getZ(i)) - 0.02) { x.rise[i] = 0; round.setX(i, 0) } }
    if (rising) up.needsUpdate = round.needsUpdate = true
  })
  return <group name="splashes">
    <mesh geometry={made.rings} material={made.ripples} frustumCulled={false} raycast={nothing} renderOrder={6} />
    <points geometry={made.drops} material={made.water} frustumCulled={false} raycast={nothing} renderOrder={7} />
    <points geometry={made.air} material={made.bubbles} frustumCulled={false} raycast={nothing} renderOrder={7} />
    <mesh ref={sheet} geometry={made.veil} material={made.over} visible={false} frustumCulled={false} raycast={nothing} renderOrder={900} name="under-water" />
  </group>
}
