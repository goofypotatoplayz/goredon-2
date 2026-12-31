import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DoubleSide, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type Group, type Mesh } from 'three'
import { isUp } from '@/lib/btm'
import { smoke, sparks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { carts } from '@/lib/carts'
import { from } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { loose } from '@/lib/loose'
import { hurtDummy, isDummy } from '@/lib/looseWork'
import { mallContact, mallFloor } from '@/lib/mall'
import { mallRun } from '@/lib/mallRun'
import { BELL_AT, brightSpots, tolling } from '@/lib/manorWorks'
import { inManor } from '@/lib/manor'
import { playChoirHornSound, playLatchSound, playPuffSound, playRiftSound, playScuttleSound } from '@/lib/manorSounds'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { canDie } from '@/lib/sandbox'
import { Brood, strideWith, WAVE, waveReady, type Meal, type ShadeAt } from '@/lib/shades'
import { CRAWL, HAND, HEAD_AT, PULL, shadeShape } from '@/lib/shadeShape'

/**
 * What comes up when The Royal Knight slams the floor, on everybody's screen: the crack, the smoke, and eight people who are not
 * people any more, on their hands. His own game moves them (src/lib/shades.ts). Whoever has one on them loses speed and health to it on their own game, and
 * gets it off again by hitting it.
 */
const nothing = () => {}
interface Seen { id: number; at: Vector3; to: Vector3; yaw: number; turn: number; on: string; born: number; heard: number; smoked: number; clicked: number; /** When it was hit here, if his game has not agreed yet */ off: number; pace: number; /** How far it has been, in its own metres: what its arms go by */ gone: number }
interface Pack { at: Vector3; yaw: number; began: number; heard: number; shades: Map<number, Seen> }
const packs = new Map<string, Pack>(), MANY = 24, /** How big one is, next to how it was made */ BIG = 1.15
const brood = new Brood({ floor: mallFloor, solid: at => !!mallContact(at) })
const v = new Vector3(), w = new Vector3(), aim = new Vector3(), up = new Vector3(0, 0.4, 0), BLACK = [0.012, 0.01, 0.018] as const
const loudness = (at: Vector3, ear: Vector3, far: number) => Math.max(0, 1 - at.distanceTo(ear) / far) ** 1.2
const cracked = (who: string, at: Vector3, yaw: number, now: number, ear: Vector3) => {
  packs.set(who, { at: at.clone(), yaw, began: now, heard: now, shades: new Map() }); const near = Math.max(0, 1 - at.distanceTo(ear) / 26)
  from(at, () => { playChoirHornSound(0.25 + 0.75 * loudness(at, ear, 90)); playRiftSound(loudness(at, ear, 40)) }); jolt(near * 0.8); if (near > 0.2) buzz('both', near, 380)
  smoke(at, up, { many: 26, size: 0.4, grows: 1.3, life: 2.4, colour: BLACK, alpha: 0.75, wide: 1.1 }); sparks(w.copy(at).setY(at.y + 0.1), up, 26, 4)
}
/** Both claws down. Says whether anything happened: it needs a while between. */
export function slamFloor(head: Vector3, looking: Vector3, now: number): boolean {
  if (!waveReady(brood.began, now)) return false
  // In front of him, unless that is somebody's wall
  v.copy(looking).setY(0); if (v.lengthSq() < 0.01) v.set(0, 0, -1); v.normalize(); const yaw = Math.atan2(v.x, v.z), at = w.copy(head); at.y = mallFloor(at)
  for (const far of [2.6, 1.8, 1]) { aim.copy(head).addScaledVector(v, far); const y = mallFloor(aim); if (Math.abs(y - at.y) < 0.6 && !mallContact(aim.setY(y + 0.5))) { at.copy(aim).setY(y); break } }
  const spot = at.clone(); brood.open(spot, yaw, now); cracked(vrMultiplayer.localId, spot, yaw, now, head)
  vrMultiplayer.play({ kind: 'wave', what: 'open', at: [r(spot.x), r(spot.y), r(spot.z)], yaw: r(yaw) }); return true
}
const r = (n: number) => Math.round(n * 100) / 100
/** For his own screen */
export const waveSays = (now: number) => brood.live(now) ? `THEY ARE OUT  ${Math.ceil(WAVE.lasts - (now - brood.began) / 1000)}` : waveReady(brood.began, now) ? 'THE FLOOR IS READY' : `FLOOR MENDING  ${Math.ceil(WAVE.again - (now - brood.began) / 1000)}`
/** Ready again straight away, for a new match */
export const mendFloor = () => { brood.end(); packs.clear(); mallRun.slowed = 1 }

/** Everything it does with its arms is worked out here, from how far it has got: src/lib/shadeShape.ts has the same sums, and what they are for */
export const shadeSkin = () => new ShaderMaterial({
  fog: true, side: DoubleSide, uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 } }]),
  vertexShader: /* glsl */`
    attribute float aPart; attribute vec3 aWay; attribute vec2 aGone; attribute vec3 color; uniform float uTime; varying vec3 vN, vV, vAt, vInk, vUp; varying float vEye, vThere;
    #include <common>
    #include <fog_pars_vertex>
    ${HAND}
    const float U = ${CRAWL.upper.toFixed(3)}, F = ${CRAWL.fore.toFixed(3)};
    // Where the middle of it is thrown to by whichever arm is pulling, and how much further the end of it is thrown
    vec3 lurch( vec3 p, float a, float hard ) { float tail = clamp( 0.2 - p.z, 0.0, 0.8 ); p.x += sin( a - tail * 4.0 ) * ( 0.018 + tail * 0.17 ) * hard; p.y += ( abs( cos( a ) ) - 0.5 ) * 0.045 * hard * ( 1.0 - tail ); float roll = sin( a ) * 0.2 * hard; p.xy = mat2( cos( roll ), sin( roll ), - sin( roll ), cos( roll ) ) * ( p.xy - vec2( 0.0, 0.2 ) ) + vec2( 0.0, 0.2 ); return p; }
    void main() {
      vec3 p = position, n = normal; float side = sign( aPart ), part = abs( aPart ), hold = aGone.y, a = aGone.x / ${PULL.toFixed(4)} * 6.2832, hard = mix( 0.12, 1.0, aWay.x );
      if ( part > 0.5 && part < 3.5 ) {
        vec3 from = lurch( vec3( side * ${CRAWL.shoulder.x.toFixed(3)}, ${CRAWL.shoulder.y.toFixed(3)}, ${CRAWL.shoulder.z.toFixed(3)} ), a, hard ), to = handAt( aGone.x, side );
        // Not going anywhere, it feels about on the floor. Hanging on, it climbs.
        float busy = uTime * 9.0 + aWay.y * 30.0 + side * 1.6; to.xz += vec2( sin( busy * 0.7 ), cos( busy * 0.45 ) ) * 0.045 * ( 1.0 - aWay.x ) * ( 1.0 - hold ); to = mix( to, vec3( side * 0.15, - 0.02 + 0.05 * sin( busy * 1.3 ), 0.44 + 0.12 * sin( busy ) ), hold );
        vec3 wrist = to + vec3( 0.0, 0.03, - 0.02 ), way = wrist - from; float d = clamp( length( way ), 0.1, U + F - 0.004 ); way = normalize( way ); wrist = from + way * d;
        float along = ( U * U - F * F + d * d ) / ( 2.0 * d ), out_ = sqrt( max( 0.0, U * U - along * along ) ); vec3 pole = vec3( side * 0.75, 1.0, - 0.35 ); pole = normalize( pole - way * dot( pole, way ) ); vec3 elbow = from + way * along + pole * out_;
        if ( part < 2.5 ) { vec3 b = part < 1.5 ? from : elbow, y = normalize( part < 1.5 ? elbow - from : wrist - elbow ), x = normalize( cross( y, vec3( 0.13, 0.2, 1.0 ) ) ), z = cross( x, y ); mat3 m = mat3( x, y, z ); p = b + m * p; n = m * n; }
        // Flat to the floor while it has hold of it, and trailing after the wrist when it has not
        else { float up = clamp( to.y * 4.5, 0.0, 1.0 ) * ( 1.0 - hold ) - hold * 0.5, c = cos( up ), s = sin( up ), t = side * - 0.22, ct = cos( t ), st = sin( t ); mat3 m = mat3( ct, 0.0, - st, 0.0, 1.0, 0.0, st, 0.0, ct ) * mat3( 1.0, 0.0, 0.0, 0.0, c, s, 0.0, - s, c ); p = wrist - vec3( 0.0, 0.03, - 0.02 ) + m * p; n = m * n; }
      } else {
        if ( part > 4.5 && part < 5.5 || part > 8.5 ) {
          // It never takes its eyes off anybody, if it had any; and every so often it goes the wrong way very fast
          float jerk = step( 0.86, sin( uTime * 3.1 + aWay.y * 40.0 ) ) * sin( uTime * 61.0 ), look = sin( a ) * - 0.16 * hard + jerk * 0.22, nod = - 0.1 + sin( a * 2.0 ) * 0.09 * hard + hold * 1.15 + jerk * 0.1; mat3 m = mat3( cos( look ), 0.0, - sin( look ), 0.0, 1.0, 0.0, sin( look ), 0.0, cos( look ) ) * mat3( 1.0, 0.0, 0.0, 0.0, cos( nod ), sin( nod ), 0.0, - sin( nod ), cos( nod ) );
          p = m * p + vec3( ${HEAD_AT.x.toFixed(3)}, ${HEAD_AT.y.toFixed(3)}, ${HEAD_AT.z.toFixed(3)} ); n = m * n;
        }
        p = lurch( p, a, hard ); if ( part > 5.5 && part < 6.5 ) { float loose_ = clamp( - 0.1 - position.z, 0.0, 0.6 ); p.y += max( 0.0, sin( uTime * 23.0 + position.z * 31.0 + position.x * 60.0 ) ) * loose_ * 0.13 * hard; p.x += sin( uTime * 17.0 + position.z * 22.0 ) * loose_ * 0.09 * hard; }
        if ( hold < 0.5 ) p.y = max( p.y, 0.006 );
      }
      vEye = step( 8.5, part ); vThere = aWay.z; vAt = position; vInk = color; vUp = mat3( modelMatrix ) * mat3( instanceMatrix ) * n;
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( p, 1.0 ); vV = - mvPosition.xyz; vN = normalMatrix * mat3( instanceMatrix ) * n; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform float uTime; varying vec3 vN, vV, vAt, vInk, vUp; varying float vEye, vThere;
    #include <common>
    #include <fog_pars_fragment>
    float grain( vec3 p ) { return fract( sin( dot( floor( p * 46.0 ), vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
    float h3( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
    float blotch( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); vec2 o = vec2( 0.0, 1.0 ); return mix( mix( mix( h3( i ), h3( i + o.yxx ), f.x ), mix( h3( i + o.xyx ), h3( i + o.yyx ), f.x ), f.y ), mix( mix( h3( i + o.xxy ), h3( i + o.yxy ), f.x ), mix( h3( i + o.xyy ), h3( i + 1.0 ), f.x ), f.y ), f.z ); }
    void main() {
      if ( grain( vAt ) > vThere * 1.02 ) discard;
      vec3 n = normalize( vN ) * ( gl_FrontFacing ? 1.0 : - 1.0 ); float up = normalize( vUp ).y * ( gl_FrontFacing ? 1.0 : - 1.0 ), face = clamp( dot( n, normalize( vV ) ), 0.0, 1.0 ), rim = pow( 1.0 - face, 3.0 ), damp_ = pow( face, 24.0 );
      // Nothing down there lights it, so it brings a bit of cold with it, and keeps its own shadow underneath
      vec3 c = vInk * ( vec3( 0.085, 0.09, 0.12 ) + vec3( 0.36, 0.37, 0.43 ) * smoothstep( - 0.55, 1.0, up ) + 0.2 * face ) + vInk * damp_ * 0.12 + vec3( 0.05, 0.045, 0.1 ) * rim;
      { float sore = blotch( vAt * 27.0 ), dirt = blotch( vAt * 150.0 ); c *= mix( vec3( 1.12, 1.1, 1.08 ), vec3( 0.74, 0.6, 0.72 ), smoothstep( 0.35, 0.95, sore ) ) * ( 0.8 + 0.32 * dirt ); }
      // Going, or coming, it is lit along the edge of what is left
      c += vec3( 0.5, 0.16, 0.7 ) * smoothstep( 0.16, 0.0, vThere - grain( vAt ) ) * step( vThere, 0.98 ) * 0.7;
      gl_FragColor = vec4( mix( c, vec3( 0.3, 0.36, 0.5 ), vEye ), 1.0 );
      #include <colorspace_fragment>
      if ( vEye < 0.5 ) {
        #include <fog_fragment>
      }
    }`,
})
const FLOOR = /* glsl */`
  uniform float uTime, uOpen; varying vec2 vUv;
  #include <common>
  #include <fog_pars_fragment>
  float h1( float n ) { return fract( sin( n * 91.17 ) * 4375.85 ); } float line( float x ) { float i = floor( x ), f = fract( x ); return mix( h1( i ), h1( i + 1.0 ), f ) - 0.5; }
  float h2( vec2 p ) { return fract( sin( dot( p, vec2( 12.99, 78.23 ) ) ) * 43758.55 ); } float soft( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + 1.0 ), f.x ), f.y ); }
  void main() {
    // The main crack, and the ones it started. Metres, from the middle of it.
    vec2 p = ( vUv - 0.5 ) * vec2( 6.4, 3.4 ); float reach = clamp( 1.0 - abs( p.x ) / ( 2.9 * max( uOpen, 0.05 ) ), 0.0, 1.0 ), jag = line( p.x * 2.6 ) * 0.42 + line( p.x * 7.1 + 9.0 ) * 0.15, wide = ( 0.12 + 0.34 * sqrt( reach ) ) * uOpen * step( 0.001, reach ), d = abs( p.y - jag ) - wide * ( 0.75 + 0.6 * h1( floor( p.x * 5.0 ) ) );
    for ( int i = 0; i < 6; i ++ ) { float k = float( i ), x = ( h1( k + 3.0 ) - 0.5 ) * 4.0, way = i % 2 == 0 ? 1.0 : - 1.0, t = clamp( p.y * way / 1.5, 0.0, 1.0 ), at = x + line( t * 5.0 + k * 7.0 ) * 0.6 + t * ( h1( k ) - 0.5 ) * 1.4; d = min( d, abs( p.x - at ) - 0.05 * uOpen * ( 1.0 - t / max( 0.05, uOpen * ( 0.55 + 0.4 * h1( k + 20.0 ) ) ) ) + step( p.y * way, 0.0 ) * 9.0 ); }
    float in_ = smoothstep( 0.012, - 0.012, d ), edge = exp( - max( d, 0.0 ) * 9.0 ) * uOpen, deep = smoothstep( 0.0, - 0.1, d );
    vec3 fire = vec3( 0.62, 0.035, 0.02 ) * ( 0.35 + soft( p * 4.0 + vec2( 0.0, uTime * 1.3 ) ) ) * ( 1.0 - deep ) * 1.2 + vec3( 0.03, 0.002, 0.035 ) * deep * soft( p * 3.0 - uTime * 0.8 ), glow = vec3( 0.42, 0.012, 0.02 ) * edge * ( 0.7 + 0.3 * sin( uTime * 9.0 ) );
    float a = max( in_, edge * 0.62 ) * smoothstep( 0.0, 0.08, uOpen ); if ( a < 0.004 ) discard;
    gl_FragColor = vec4( mix( glow, fire, in_ ), a );
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`
const rift = () => new ShaderMaterial({ fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uOpen: { value: 0 } }]), fragmentShader: FLOOR, vertexShader: `varying vec2 vUv;\n#include <fog_pars_vertex>\nvoid main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}` })
const RIFTS = 3
/** How far open it is, that long after it went */
export const gaping = (age: number) => age < 0.12 ? 0 : age < WAVE.lasts - 1.2 ? Math.min(1, (age - 0.12) / 0.45) ** 0.6 : Math.max(0, (WAVE.lasts - age) / 1.2)

export function Shadows({ sandbox, controllers, pressing }: { sandbox: boolean; controllers: readonly Group[]; pressing: () => boolean }) {
  const gl = useThree(s => s.gl), cracks = useRef<(Mesh | null)[]>([])
  const kit = useMemo(() => {
    const shape = shadeShape(), way = new InstancedBufferAttribute(new Float32Array(MANY * 3), 3).setUsage(DynamicDrawUsage), gone = new InstancedBufferAttribute(new Float32Array(MANY * 2), 2).setUsage(DynamicDrawUsage), body = new InstancedMesh(shape, shadeSkin(), MANY)
    shape.setAttribute('aWay', way); shape.setAttribute('aGone', gone); body.frustumCulled = false; body.raycast = nothing; body.count = 0; body.name = 'shades';
    return { body, way, gone, rifts: Array.from({ length: RIFTS }, rift) }
  }, [])
  const s = useRef({ told: 0, pressed: false, struck: 0, last: [new Vector3(), new Vector3()], ready: [false, false], m: new Matrix4(), q: new Quaternion(), e: new Euler(0, 0, 0, 'YXZ'), size: new Vector3(), head: new Vector3(), ear: new Vector3(), aim: new Vector3(), many: 0, stung: 0 })
  useEffect(() => () => { kit.body.geometry.dispose(); (kit.body.material as ShaderMaterial).dispose(); kit.body.dispose(); kit.rifts.forEach(m => m.dispose()) }, [kit])
  useEffect(() => {
    const hear = (who: string, play: Play) => {
      if (play.kind !== 'wave') return; const now = performance.now(), me = vrMultiplayer.localId
      if (play.what === 'off') { if (play.of === me) { const told = { went: [], caught: [] } as Parameters<Brood['off']>[1]; brood.off(play.id, told); s.current.told = 0 } return }
      // Only whoever is him
      if (sandbox ? vrMultiplayer.players.get(who)?.hunt?.as !== 'guard' : mallRun.match.monster !== who || mallRun.match.beast !== 'guard') return
      if (play.what === 'open') return cracked(who, w.set(...play.at).clone(), play.yaw, now, s.current.ear)
      const pack = packs.get(who); if (!pack) return; pack.heard = now
      for (const [id, x, y, z, yaw, on] of play.all) { const seen = pack.shades.get(id); if (seen) { seen.to.set(x, y, z); seen.turn = yaw; seen.on = on; seen.heard = now } else arrive(pack, id, v.set(x, y, z), yaw, on, now) }
      for (const seen of [...pack.shades.values()]) if (!play.all.some(one => one[0] === seen.id)) leave(pack, seen, s.current.ear, now)
    }
    vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear); mendFloor() }
  }, [sandbox])
  const arrive = (pack: Pack, id: number, at: Vector3, yaw: number, on: string, now: number) => { pack.shades.set(id, { id, at: at.clone(), to: at.clone(), yaw, turn: yaw, on, born: now, heard: now, smoked: 0, clicked: now + Math.random() * 400, off: 0, pace: 1, gone: id * 0.37 }); smoke(at, up, { many: 5, size: 0.22, grows: 0.7, life: 1, colour: BLACK, alpha: 0.7, wide: 0.2 }) }
  /** Into smoke, and out of the way */
  const leave = (pack: Pack, seen: Seen, ear: Vector3, now: number) => {
    pack.shades.delete(seen.id); const burnt = brightSpots(now).some(b => Math.hypot(b.x - seen.at.x, b.z - seen.at.z) < b.r + 0.8); w.copy(seen.at).y += 0.3
    smoke(w, up, { many: 13, size: 0.2, grows: 0.9, life: 1.5, colour: BLACK, alpha: 0.8, wide: 0.24 }); if (burnt) sparks(w, up, 22, 3.4); from(w.clone(), () => playPuffSound(loudness(seen.at, ear, 26), burnt))
  }
  useFrame(({ camera, clock }, delta) => {
    const x = s.current, now = performance.now(), dt = Math.min(delta, 0.1), { match, me } = mallRun, vr = gl.xr.isPresenting
    camera.getWorldPosition(x.head); x.ear.copy(x.head); camera.getWorldQuaternion(x.q); x.aim.set(0, 0, -1).applyQuaternion(x.q)
    // ---- His own game does the thinking
    if (brood.live(now) || brood.up) {
      if (!(mallRun.isMonster && match.beast === 'guard' && match.phase === 'hunt' && !mallRun.burstUntil)) { brood.end(); x.told = 0; packs.delete(me); vrMultiplayer.play({ kind: 'wave', what: 'run', all: [] }) }
      else {
        const meals: Meal[] = []
        for (const p of vrMultiplayer.players.values()) if (p.id !== me && isUp(match, p.id) && !p.hunt?.dead && !p.hunt?.burst && (!sandbox || !p.hunt?.as && p.map === 'sandbox' && canDie({ x: p.head.position[0], z: p.head.position[2] })) && !carts.safe(p)) { const feet = new Vector3(...p.head.position); feet.y = mallFloor(feet); meals.push({ id: p.id, feet }) }
        // A Bob will do, if there is one standing about
        if (sandbox) for (const [id, t] of loose.things) if (isDummy(id) && t.up && !t.held && canDie(t.at)) { const feet = t.at.clone(); feet.y = mallFloor(feet); meals.push({ id, feet }) }
        const told = brood.update(dt, now, meals, brightSpots(now), inManor(brood.rift.z) && tolling(now) ? v.set(BELL_AT.x, mallFloor(v.set(BELL_AT.x, 1.6, BELL_AT.z)), BELL_AT.z).clone() : null), pack = packs.get(me)
        if (pack) {
          pack.heard = now
          for (const one of brood.shades) { const seen = pack.shades.get(one.id); if (seen) { seen.to.copy(one.at); seen.turn = one.yaw; seen.on = one.on ?? ''; seen.heard = now } else arrive(pack, one.id, one.at, one.yaw, one.on ?? '', now) }
          for (const seen of [...pack.shades.values()]) if (!brood.shades.some(one => one.id === seen.id)) { if (seen.on && isDummy(seen.on)) hurtDummy(seen.on, 'snap', v.copy(seen.at).addScaledVector(x.aim, -0.5)); leave(pack, seen, x.ear, now) }
        }
        if (told.went.length || told.caught.length || now - x.told > 125) { x.told = now; vrMultiplayer.play({ kind: 'wave', what: 'run', all: brood.shades.map((one): ShadeAt => [one.id, r(one.at.x), r(one.at.y), r(one.at.z), r(Math.atan2(Math.sin(one.yaw), Math.cos(one.yaw))), one.on ?? '']) }) }
      }
    }
    // ---- And whoever is in the way of them does the suffering
    const open = !mallRun.burstUntil && !mallRun.victim.dead && (sandbox ? !mallRun.form && canDie(x.head) : mallRun.role === 'survivor'), mine: { who: string; seen: Seen }[] = []
    let n = 0
    for (const [who, pack] of packs) {
      const age = (now - pack.began) / 1000
      if (who !== me && now - pack.heard > 1500 && age > 3 || age > WAVE.lasts + 1) { for (const seen of [...pack.shades.values()]) leave(pack, seen, x.ear, now); if (age > WAVE.lasts) { packs.delete(who); continue } }
      if (age < WAVE.lasts - 1 && Math.random() < dt * 14) smoke(v.copy(pack.at).add(w.set(Math.cos(pack.yaw), 0, -Math.sin(pack.yaw)).multiplyScalar((Math.random() - 0.5) * 4)), up, { size: 0.3, grows: 1, life: 2.2, colour: BLACK, alpha: 0.55, wide: 0.2 })
      for (const seen of pack.shades.values()) {
        if (seen.off && now - seen.off > 900) seen.off = 0
        const holding = seen.on && !seen.off, live = holding ? seen.on === me ? null : vrMultiplayer.players.get(seen.on) ?? null : null
        if (holding && seen.on === me) mine.push({ who, seen })
        if (holding && (live || seen.on === me)) {
          // Round their middle, one behind another, all facing in
          if (live) v.set(...live.head.position); else v.copy(x.head); const a = seen.id * 2.4 + Math.sin(now / 900 + seen.id) * 0.3; v.x += Math.sin(a) * 0.3; v.z += Math.cos(a) * 0.3; v.y -= 0.62 + (seen.id * 7 % 5) * 0.13
          seen.at.lerp(v, 1 - Math.exp(-16 * dt)); seen.yaw = a + Math.PI; seen.pace = 0.35; seen.gone += dt * 0.9
        } else {
          const was = v.copy(seen.at); seen.at.lerp(seen.to, 1 - Math.exp(-13 * dt)); const far = was.distanceTo(seen.at), going = far / Math.max(dt, 0.001); seen.gone = (seen.gone + far / BIG) % (PULL * 1000); seen.pace += (Math.min(1, going / 3.2) - seen.pace) * Math.min(1, dt * 9); seen.yaw += Math.atan2(Math.sin(seen.turn - seen.yaw), Math.cos(seen.turn - seen.yaw)) * Math.min(1, dt * 12)
          const near = loudness(seen.at, x.ear, 15); if (near > 0.02 && seen.pace > 0.3 && now > seen.clicked) { seen.clicked = now + 260 + Math.random() * 120; from(seen.at, () => playScuttleSound(near * 0.6)) }
        }
        if (now - seen.smoked > (seen.pace > 0.3 ? 70 : 170)) { seen.smoked = now; smoke(w.copy(seen.at).setY(seen.at.y + (holding ? 0 : 0.25)), v.set(0, 0.25, 0), { size: 0.13, grows: 0.5, life: 0.95, colour: BLACK, alpha: 0.6, wide: 0.07 }) }
      }
    }
    // ---- Off, by hand
    const hit = (one: { who: string; seen: Seen }) => { const { who, seen } = one; seen.off = now; sparks(seen.at, up, 8, 2.4); if (who === me) return; vrMultiplayer.play({ kind: 'wave', what: 'off', id: seen.id, of: who }) }
    if (!mallRun.isMonster && packs.size) {
      if (vr) controllers.forEach((controller, i) => {
        if (i > 1 || !controller.visible) { if (i < 2) x.ready[i] = false; return } controller.getWorldPosition(v); const speed = x.ready[i] ? v.distanceTo(x.last[i]) / Math.max(delta, 0.001) : 0; x.last[i].copy(v); x.ready[i] = true
        if (speed > 1.9) for (const [who, pack] of packs) for (const seen of pack.shades.values()) if (!seen.off && now - x.struck > 90 && (Math.hypot(seen.at.x - v.x, seen.at.z - v.z) < 0.42 && Math.abs(seen.at.y + (seen.on ? 0 : 0.25) - v.y) < 0.45)) { x.struck = now; hit({ who, seen }); buzz(i ? 'right' : 'left', 0.9, 90) }
      })
      else {
        const press = pressing(), fresh = press && !x.pressed; x.pressed = press
        if (fresh && now - x.struck > 260) {
          const got = mine.find(one => !one.seen.off) ?? [...packs].flatMap(([who, pack]) => [...pack.shades.values()].map(seen => ({ who, seen }))).find(({ seen }) => { v.copy(seen.at).sub(x.head); const far = v.length(); return !seen.off && far < 2.4 && v.y < 0.4 && (v.setY(0).normalize().dot(w.copy(x.aim).setY(0).normalize()) > 0.75) })
          if (got) { x.struck = now; hit(got); jolt(0.2) }
        }
      }
    }
    if (open) n = mine.filter(one => !one.seen.off).length
    if (n > x.many) { playLatchSound(1); jolt(0.5); buzz('both', 0.9, 260) }
    if (n && now - x.stung > 600) { x.stung = now; buzz('both', 0.4 + 0.1 * n, 90) }
    x.many = n; mallRun.slowed = n ? strideWith(n) : 1; if (n) mallRun.smother(WAVE.drains * n * dt)
    // ---- Drawn
    let i = 0; const { body, way, gone } = kit
    for (const pack of packs.values()) for (const seen of pack.shades.values()) {
      if (i >= MANY || seen.off) continue; const age = (now - seen.born) / 1000, holding = !!seen.on
      // Up out of the floor to begin with, and upright once it has hold of somebody
      x.e.set(holding ? -1.25 : 0, seen.yaw, holding ? Math.sin(now / 70 + seen.id) * 0.12 : 0); x.q.setFromEuler(x.e); x.size.setScalar((holding ? 0.8 : BIG) * Math.min(1, 0.3 + age * 2)); v.copy(seen.at); v.y -= Math.max(0, 0.35 - age); x.m.compose(v, x.q, x.size); body.setMatrixAt(i, x.m)
      way.setXYZ(i, seen.pace, seen.id * 0.37 % 1, Math.min(1, age * 2.2)); gone.setXY(i, seen.gone, holding ? 1 : 0); i++
    }
    body.count = i; body.visible = i > 0; if (i) { body.instanceMatrix.needsUpdate = way.needsUpdate = gone.needsUpdate = true; (body.material as ShaderMaterial).uniforms.uTime.value = clock.elapsedTime }
    const list = [...packs.values()]; cracks.current.forEach((mesh, k) => { if (!mesh) return; const pack = list[k], gap = pack ? gaping((now - pack.began) / 1000) : 0; mesh.visible = gap > 0; if (!gap) return; mesh.position.copy(pack.at).y += 0.02; mesh.rotation.set(-Math.PI / 2, 0, pack.yaw, 'YXZ'); const u = kit.rifts[k].uniforms; u.uOpen.value = gap; u.uTime.value = clock.elapsedTime })
  })
  return <group name="shadows"><primitive object={kit.body} />{kit.rifts.map((material, k) => <mesh key={k} ref={node => { cracks.current[k] = node }} material={material} visible={false} renderOrder={3} raycast={nothing}><planeGeometry args={[6.4, 3.4]} /></mesh>)}</group>
}
