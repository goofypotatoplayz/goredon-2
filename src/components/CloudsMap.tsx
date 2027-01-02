import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, Color, DirectionalLight, Fog, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { dice, sheet } from '@/lib/cargoTextures'
import { cloudStuff, farShape, isleShapes, seaShape, skyLook } from '@/lib/cloudKit'
import { DRAFTS, ISLES, SEA, SKY } from '@/lib/clouds'
import { storm } from '@/lib/skyDragon'

const nothing = () => {}
/** All the way round, and everything in it a long way further off than it is */
function useDome() {
  return useMemo(() => {
    const { fair, foul } = SKY, u = (c: Color) => ({ value: c })
    const mesh = new Mesh(new SphereGeometry(142, 32, 20), new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, uniforms: { ...skyLook, uSun: { value: SKY.sun }, a0: u(fair.high), a1: u(fair.low), a2: u(fair.under), a3: u(fair.glow), b0: u(foul.high), b1: u(foul.low), b2: u(foul.under), b3: u(foul.glow) },
      vertexShader: 'varying vec3 vWay; void main() { vWay = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */`varying vec3 vWay; uniform vec3 uSun, a0, a1, a2, a3, b0, b1, b2, b3; uniform float uStorm, uFlash, uTime;
        float soft( vec2 p ) { return sin( p.x * 1.7 + sin( p.y * 1.3 ) * 1.4 ) * sin( p.y * 2.1 + sin( p.x * 0.9 ) * 1.8 ); }
        void main() {
          vec3 w = normalize( vWay ); float h = w.y, k = smoothstep( -0.02, 0.62, h );
          vec3 fair = mix( mix( a1, a0, k ), a2, smoothstep( 0.02, -0.35, h ) ), foul = mix( mix( b1, b0, smoothstep( -0.05, 0.38, h ) ), b2, smoothstep( 0.0, -0.3, h ) );
          float sun = max( 0.0, dot( w, uSun ) ); fair = mix( fair, a3, pow( sun, 5.0 ) * 0.55 + pow( sun, 60.0 ) * 0.4 );
          // Long thin stuff, a good deal higher up, that all goes the one way
          vec2 p = w.xz / ( abs( h ) + 0.16 ) * vec2( 0.8, 2.3 ) + uTime * vec2( 0.004, 0.011 ); float streak = soft( p ) * 0.5 + soft( p * 2.3 + 4.0 ) * 0.3 + soft( p * 5.1 ) * 0.16;
          fair += smoothstep( 0.05, 0.75, streak ) * smoothstep( 0.02, 0.2, h ) * vec3( 0.085, 0.075, 0.06 );
          vec2 q = w.xz / ( abs( h ) + 0.3 ) * 1.6 + uTime * vec2( 0.03, 0.017 ); float heavy = soft( q ) * 0.5 + soft( q * 2.1 + 1.3 ) * 0.32 + soft( q * 4.7 ) * 0.14;
          foul *= 1.0 + heavy * 0.34; foul += uFlash * ( 0.25 + 0.5 * smoothstep( -0.2, 0.6, heavy ) ) * vec3( 0.42, 0.46, 0.52 );
          gl_FragColor = vec4( mix( fair, foul, uStorm ), 1.0 );
          // Or a big flat sky comes out in stripes
          gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.99, 78.23 ) ) ) * 43758.5 ) - 0.5 ) / 160.0;
          #include <colorspace_fragment>
        }`,
    })); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.raycast = nothing; mesh.name = 'cloud-sky'; return mesh
  }, [])
}
/** Mist: soft grey patches of nothing, always facing whoever is looking, all of them the one draw. Some of them hang about; some of them are on their way up. */
function useMist() {
  return useMemo(() => {
    const r = dice(53), spots: number[] = [], extra: number[] = []
    for (const [i, isle] of ISLES.entries()) { const many = isle.pads[0].hx > 4 ? 3 : i % 2; for (let k = 0; k < many; k++) { const a = r() * 6.28, far = isle.pads[0].hx * (0.7 + r() * 0.7); spots.push(isle.x + Math.cos(a) * far, isle.top - 0.5 + r() * 0.9, isle.z + Math.sin(a) * far, 4.2 + r() * 4.5); extra.push(0.2 + r() * 0.13, 0, r() * 40, r()) } }
    for (const d of DRAFTS) for (let k = 0; k < 7; k++) { spots.push(d.x + (r() - 0.5) * d.r, d.from + (d.to - d.from) * k / 7, d.z + (r() - 0.5) * d.r, 1.5 + r() * 1.5); extra.push(0.17 + r() * 0.08, d.to - d.from, r() * 40, r()) }
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('uv', flat.getAttribute('uv')); shape.setAttribute('aSpot', new InstancedBufferAttribute(Float32Array.from(spots), 4)); shape.setAttribute('aKind', new InstancedBufferAttribute(Float32Array.from(extra), 4)); shape.instanceCount = spots.length / 4
    const puff = sheet(64, 64, pen => { const g = pen.createRadialGradient(30, 34, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(255,255,255,0.5)'); g.addColorStop(0.7, 'rgba(255,255,255,0.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 64, 64) }, false)
    const mesh = new Mesh(shape, new ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { ...skyLook, uPuff: { value: puff }, uFair: { value: new Color('#e6dccb') }, uFoul: { value: new Color('#555d63') } },
      vertexShader: /* glsl */`attribute vec4 aSpot, aKind; uniform float uTime, uStorm; varying vec2 vUv; varying float vFaint;
        void main() {
          float t = uTime * ( 0.5 + aKind.w * 0.4 ); vec3 at = aSpot.xyz; float rises = step( 0.5, aKind.y );
          at += ( 1.0 - rises ) * vec3( sin( t * 0.13 + aKind.z ) * 2.6, sin( t * 0.21 + aKind.z * 1.7 ) * 0.35, cos( t * 0.11 + aKind.z * 1.3 ) * 2.6 );
          float up = fract( t * 0.11 + aKind.w ); at.y = mix( at.y, ${DRAFTS[0].from.toFixed(1)} + up * aKind.y, rises ); at.xz += rises * vec2( sin( up * 19.0 + aKind.z ), cos( up * 17.0 + aKind.z ) ) * 0.9;
          vec3 away = cameraPosition - at; float far = length( away ); vec3 right = normalize( vec3( away.z, 0.0, - away.x ) + 1e-5 ), over = normalize( cross( away, right ) ); float tall = mix( 0.42, 1.9, rises ), turn = aKind.z;
          vUv = mat2( cos( turn ), sin( turn ), -sin( turn ), cos( turn ) ) * ( uv - 0.5 ) + 0.5; vUv = mix( vUv, uv, rises );
          // Nobody wants one of these in the face, and it is never a hard edge where one goes through something
          vFaint = aKind.x * smoothstep( 1.2, 5.0, far ) * ( 1.0 - smoothstep( 62.0, 95.0, far ) ) * mix( 1.0, sin( up * 3.14159 ), rises ) * ( 1.0 + uStorm * 0.25 );
          gl_Position = projectionMatrix * viewMatrix * vec4( at + right * position.x * aSpot.w + over * position.y * aSpot.w * tall, 1.0 );
        }`,
      fragmentShader: /* glsl */`uniform sampler2D uPuff; uniform vec3 uFair, uFoul; uniform float uStorm, uFlash; varying vec2 vUv; varying float vFaint; void main() { float a = texture2D( uPuff, vUv ).a * vFaint; if ( a < 0.004 ) discard; gl_FragColor = vec4( mix( uFair, uFoul, uStorm ) + uFlash * 0.35, a );
        #include <colorspace_fragment>
        }`,
    })); mesh.frustumCulled = false; mesh.raycast = nothing; mesh.renderOrder = 6; mesh.name = 'cloud-mist'; return { mesh, puff }
  }, [])
}

/** What is underneath the ship: everything up here that does not do anything. components/CloudsPlay.tsx has the rest. */
export function CloudsMap() {
  const { scene } = useThree(), dome = useDome(), mist = useMist(), sky = useRef<HemisphereLight>(null), sun = useRef<DirectionalLight>(null)
  const shapes = useMemo(() => ({ isles: isleShapes(), far: farShape(), sea: seaShape(SEA) }), []), stuff = useMemo(() => ({ near: cloudStuff(), far: cloudStuff({ hazed: false, grain: 5 }) }), []), head = useMemo(() => new Vector3(), []), fog = useMemo(() => new Fog(SKY.fair.fog.clone(), 24, 150), [])
  useEffect(() => { const was = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = fog; return () => { scene.background = was.background; scene.fog = was.fog } }, [scene, fog])
  useEffect(() => () => { shapes.isles.forEach(s => s.dispose()); shapes.far.dispose(); shapes.sea.dispose(); stuff.near.dispose(); stuff.far.dispose(); dome.geometry.dispose(); (dome.material as ShaderMaterial).dispose(); mist.mesh.geometry.dispose(); (mist.mesh.material as ShaderMaterial).dispose(); mist.puff.dispose(); skyLook.uStorm.value = skyLook.uFlash.value = 0 }, [shapes, stuff, dome, mist])
  useFrame(({ camera, clock }, delta) => {
    const dark = storm.dark(performance.now()), flash = skyLook.uFlash.value *= Math.exp(-7.5 * Math.min(delta, 0.05))
    skyLook.uTime.value = clock.elapsedTime; skyLook.uStorm.value = dark; camera.getWorldPosition(head); dome.position.copy(head)
    fog.color.copy(SKY.fair.fog).lerp(SKY.foul.fog, dark); fog.near = 24 - dark * 14; fog.far = 150 - dark * 48
    if (sky.current) { sky.current.intensity = 1.7 - dark * 1.05 + flash * 2.4; sky.current.color.copy(SKY.fair.glow).lerp(SKY.foul.glow, dark); sky.current.groundColor.copy(SKY.belly) } if (sun.current) sun.current.intensity = 2.1 * (1 - dark * 0.9) + flash * 1.6
  })
  return <group name="clouds-map">
    <hemisphereLight ref={sky} intensity={1.7} /><directionalLight ref={sun} position={SKY.sun.clone().multiplyScalar(40)} intensity={2.1} color="#ffe6c2" />
    <primitive object={dome} />{shapes.isles.map((s, i) => <mesh key={i} name="cloud-isle" geometry={s} material={stuff.near} raycast={nothing} />)}
    <mesh name="cloud-far" geometry={shapes.far} material={stuff.far} raycast={nothing} /><mesh name="cloud-sea" geometry={shapes.sea} material={stuff.far} raycast={nothing} /><primitive object={mist.mesh} />
  </group>
}
