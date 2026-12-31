import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, DoubleSide, FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, type Texture } from 'three'
import { Cutter, EMBER, paperHat, skeleton } from '@/lib/arcadeKit'
import { noticeAt, noticeSheet } from '@/lib/arcadeSheets'
import { labCoat } from '@/lib/labParts'
import { airWith, breath, readyClouds } from '@/lib/mallLook'
import { nothing } from './MallParts'

const PUFFS = 9
/** What comes off the end of it: a few flat grey pictures, going up, getting bigger, and coming apart */
export function Smoke({ map, at }: { map: Texture; at: readonly [number, number, number] }) {
  const made = useMemo(() => {
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), [u0, u1, v0, v1] = noticeAt('puff'); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('uv', flat.getAttribute('uv')); shape.instanceCount = PUFFS; shape.setAttribute('aNo', new InstancedBufferAttribute(Float32Array.from({ length: PUFFS }, (_, i) => i / PUFFS), 1))
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, blending: NormalBlending, uniforms: { ...airWith(), uMap: { value: map } },
      vertexShader: /* glsl */`attribute float aNo; varying vec2 vUv; varying float vThin; uniform float uTime;
        void main() { float age = fract( uTime * 0.085 + aNo ), turn = aNo * 40.0 + uTime * 0.25; vec3 at = vec3( sin( age * 5.0 + aNo * 9.0 + uTime * 0.3 ) * 0.1 * age, age * 1.25, cos( age * 4.0 + aNo * 5.0 ) * 0.07 * age );
          vec4 seen = viewMatrix * modelMatrix * vec4( at, 1.0 ); vec2 p = position.xy * ( 0.035 + 0.3 * age ); seen.xy += vec2( p.x * cos( turn ) - p.y * sin( turn ), p.x * sin( turn ) + p.y * cos( turn ) );
          vUv = mix( vec2( ${u0.toFixed(5)}, ${v0.toFixed(5)} ), vec2( ${u1.toFixed(5)}, ${v1.toFixed(5)} ), uv ); vThin = min( age * 9.0, 1.0 ) * ( 1.0 - age ) * 0.42; gl_Position = projectionMatrix * seen; }`,
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vThin; void main() { float a = texture2D( uMap, vUv ).a * vThin; if ( a < 0.004 ) discard; gl_FragColor = vec4( vec3( 0.2, 0.2, 0.215 ), a ); \n#include <colorspace_fragment>\n }' })
    return { shape, material }
  }, [map])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  const lit = useRef<Mesh>(null), halo = useRef<Mesh>(null)
  // He is still drawing on it, about every six seconds, with what I could not tell you
  useFrame(({ clock, camera }) => { const t = breath.time.value = clock.elapsedTime, draw = Math.max(0, Math.sin(t * 1.05)) ** 6, k = 0.55 + 0.1 * Math.sin(t * 7) + draw * 0.9; if (lit.current) (lit.current.material as ShaderMaterial & { color: { setRGB: (r: number, g: number, b: number) => void } }).color.setRGB(2.4 * k, 0.62 * k, 0.1 * k); if (halo.current) { halo.current.quaternion.copy(camera.quaternion); halo.current.scale.setScalar(0.16 + draw * 0.12) } })
  return <group position={[...at]} name="smoke-break">
    <mesh ref={lit} raycast={nothing}><icosahedronGeometry args={[0.0105, 0]} /><meshBasicMaterial fog={false} /></mesh>
    <mesh ref={halo} raycast={nothing} renderOrder={8}><planeGeometry args={[1, 1]} onUpdate={shape => { const uv = shape.getAttribute('uv') as BufferAttribute, [u0, u1, v0, v1] = noticeAt('glow'); if (uv.getX(1) === 1) { for (let i = 0; i < 4; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); uv.needsUpdate = true } }} /><meshBasicMaterial map={map} color={[0.75, 0.2, 0.04]} transparent opacity={0.5} blending={AdditiveBlending} depthWrite={false} fog={false} /></mesh>
    <mesh geometry={made.shape} material={made.material} frustumCulled={false} raycast={nothing} renderOrder={7} position={[0, 0.02, 0]} />
  </group>
}

/** Him, wherever he has got to: sat with his back to something, facing `yaw`, and still going. There is one of him everywhere. `coat` is for the one who worked there, and `hat` is for the one who worked upstairs. */
export function SmokeBreak({ at: [x, y, z], yaw, coat = false, hat = false }: { at: readonly [number, number, number]; yaw: number; coat?: boolean; hat?: boolean }) {
  const map = useMemo(() => { readyClouds(); return noticeSheet().texture() }, []), bones = useMemo(() => { const pen = new Cutter(); skeleton(pen); if (coat) labCoat(pen); if (hat) paperHat(pen); return pen.build()[0].shape }, [coat, hat])
  useEffect(() => () => { map.dispose(); bones.dispose() }, [map, bones])
  return <group position={[x, y, z]} rotation={[0, yaw, 0]} name="skeleton">
    <mesh geometry={bones} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.95} metalness={0} side={coat ? DoubleSide : FrontSide} /></mesh>
    <Smoke map={map} at={EMBER} />
  </group>
}
