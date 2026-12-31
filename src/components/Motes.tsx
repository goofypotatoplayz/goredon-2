import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { dice } from '@/lib/cargoTextures'
import { placeAt, type Place } from '@/lib/mallLook'

type Where = Place | 'ship' | 'cargo' | 'challenge'
/** What is floating about, wherever this is: its colour, how much of it, how big, which way it goes in metres a second, and how much it wanders */
interface Air { colour: string; many: number; size: number; goes: readonly [number, number, number]; wanders: number; bright: number; /** Lit from inside, like a spark, or not, like ash */ hot?: boolean }
const AIRS: Record<Where, readonly Air[]> = {
  ship: [{ colour: '#c8d4e0', many: 150, size: 0.008, goes: [0.02, -0.01, 0.03], wanders: 0.35, bright: 0.34 }],
  cargo: [{ colour: '#d8c89a', many: 260, size: 0.01, goes: [0.05, -0.02, 0.02], wanders: 0.4, bright: 0.5 }, { colour: '#ff8a3a', many: 26, size: 0.009, goes: [0.1, -0.5, 0.04], wanders: 0.6, bright: 1.3, hot: true }],
  challenge: [{ colour: '#ff7a2a', many: 170, size: 0.014, goes: [0.1, 0.75, 0.05], wanders: 0.8, bright: 1.5, hot: true }, { colour: '#8a8078', many: 120, size: 0.013, goes: [0.05, 0.18, 0], wanders: 0.6, bright: 0.4 }],
  mall: [{ colour: '#aebfd8', many: 170, size: 0.01, goes: [0.03, -0.03, 0.02], wanders: 0.4, bright: 0.36 }], beach: [{ colour: '#ffe2b0', many: 120, size: 0.009, goes: [0.05, 0.01, 0.02], wanders: 0.4, bright: 0.34 }],
  silo: [{ colour: '#b0c4e4', many: 170, size: 0.011, goes: [0, 0.07, 0], wanders: 0.4, bright: 0.38 }], liner: [{ colour: '#c0d0e0', many: 170, size: 0.011, goes: [0.5, -0.12, 0.2], wanders: 0.5, bright: 0.36 }], park: [{ colour: '#b8cce8', many: 170, size: 0.011, goes: [0.1, -0.05, 0.05], wanders: 0.5, bright: 0.34 }],
  arcade: [{ colour: '#e0a8d8', many: 200, size: 0.009, goes: [0.03, -0.02, 0.02], wanders: 0.4, bright: 0.42 }],
  warzone: [{ colour: '#b8a898', many: 240, size: 0.018, goes: [0.7, -0.32, 0.25], wanders: 0.9, bright: 0.55 }, { colour: '#ff6a22', many: 80, size: 0.013, goes: [0.9, 0.5, 0.3], wanders: 1.1, bright: 1.7, hot: true }],
  laboratory: [{ colour: '#b8e0c0', many: 220, size: 0.01, goes: [0.02, 0.03, 0.02], wanders: 0.5, bright: 0.45 }], sandbox: [{ colour: '#f0dcb0', many: 220, size: 0.011, goes: [0.06, -0.02, 0.05], wanders: 0.5, bright: 0.46 }],
  stripmall: [{ colour: '#9fb0d8', many: 300, size: 0.01, goes: [0.5, -0.16, 0.22], wanders: 0.6, bright: 0.42 }, { colour: '#d8c0a0', many: 120, size: 0.012, goes: [0.3, -0.04, 0.15], wanders: 0.7, bright: 0.32 }],
  manor: [{ colour: '#e8cfa0', many: 260, size: 0.01, goes: [0.03, -0.025, 0.02], wanders: 0.45, bright: 0.44 }, { colour: '#ff9a4a', many: 40, size: 0.009, goes: [0.05, 0.3, 0.03], wanders: 0.6, bright: 1.1, hot: true }],
  wildwest: [{ colour: '#ffcf94', many: 320, size: 0.013, goes: [0.75, 0.03, 0.2], wanders: 0.8, bright: 0.46 }, { colour: '#c98f58', many: 90, size: 0.022, goes: [1.1, -0.06, 0.3], wanders: 1, bright: 0.3 }],
}
/** How far across the piece of air that follows somebody about is. It is only ever the bit they are stood in, which is the only bit they can see any of. */
const ACROSS = 15
function airOf({ colour, many, size, goes, wanders, bright, hot }: Air, seed: number) {
  const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), k = dice(seed), at = new Float32Array(many * 4)
  for (let i = 0; i < many * 4; i++) at[i] = k(); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aSeed', new InstancedBufferAttribute(at, 4)); shape.instanceCount = many
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: hot || bright < 0.5 ? AdditiveBlending : NormalBlending, uniforms: { uTime: { value: 0 }, uColour: { value: new Color(colour).multiplyScalar(hot ? bright : 1) }, uSolid: { value: hot ? 0.9 : bright }, uGoes: { value: new Vector3(...goes) }, uSize: { value: size }, uWanders: { value: wanders } },
    vertexShader: /* glsl */`attribute vec4 aSeed; uniform float uTime, uSize, uWanders; uniform vec3 uGoes; varying vec2 vUv; varying float vFaint;
      void main() {
        float t = uTime * ( 0.7 + aSeed.w * 0.6 ), phase = aSeed.w * 40.0;
        vec3 at = aSeed.xyz * ${ACROSS.toFixed(1)} + uGoes * t + uWanders * vec3( sin( uTime * 0.31 + phase ), sin( uTime * 0.23 + phase * 1.7 ), cos( uTime * 0.27 + phase * 1.3 ) );
        at = mod( at - cameraPosition, ${ACROSS.toFixed(1)} ) - ${(ACROSS / 2).toFixed(1)} + cameraPosition;
        vec3 away = cameraPosition - at; float far = length( away ); vec3 right = normalize( vec3( away.z, 0.0, - away.x ) + 1e-5 ), up = normalize( cross( away, right ) );
        float big = uSize * ( 0.6 + aSeed.w ); vUv = position.xy * 2.0; vFaint = smoothstep( 0.35, 1.1, far ) * ( 1.0 - smoothstep( ${(ACROSS * 0.34).toFixed(1)}, ${(ACROSS / 2).toFixed(1)}, far ) ) * ( 0.55 + 0.45 * sin( uTime * 1.3 + phase * 3.0 ) );
        gl_Position = projectionMatrix * viewMatrix * vec4( at + right * position.x * big * 2.0 + up * position.y * big * 2.0, 1.0 ); }`,
    fragmentShader: /* glsl */`uniform vec3 uColour; uniform float uSolid; varying vec2 vUv; varying float vFaint; void main() { float soft = 1.0 - smoothstep( 0.1, 1.0, length( vUv ) ); if ( soft < 0.01 ) discard; gl_FragColor = vec4( uColour, soft * vFaint * uSolid ); 
#include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(shape, material); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; return mesh
}
/** Whatever is in the air. One small box of it, which goes wherever you do, so that a map can be as big as it likes. */
export function Motes({ map }: { map: 'ship' | 'cargo' | 'challenge' | 'btm' }) {
  const airs = useMemo(() => (Object.keys(AIRS) as Where[]).filter(where => map === 'btm' ? !['ship', 'cargo', 'challenge'].includes(where) : where === map).flatMap((where, i) => AIRS[where].map((air, n) => ({ where, mesh: airOf(air, i * 7 + n + 3) }))), [map]), head = useRef(new Vector3())
  useEffect(() => () => { for (const { mesh } of airs) { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose() } }, [airs])
  useFrame(({ camera, clock }) => { const here: Where = map === 'btm' ? placeAt(camera.getWorldPosition(head.current).z) : map; for (const { where, mesh } of airs) { mesh.visible = where === here; if (mesh.visible) (mesh.material as ShaderMaterial).uniforms.uTime.value = clock.elapsedTime } })
  return <>{airs.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)}</>
}
