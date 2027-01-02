import { ruin, RUINS } from '@/lib/ruin'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, DataArrayTexture, Group, Mesh, MeshBasicMaterial, NearestFilter, NearestMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Vector3, Vector4 } from 'three'
import { WARZONE } from '@/lib/warGround'
import { BRIGHTEST, SKINS, type Piece } from '@/lib/warPieces'
import { yardSheet } from '@/lib/yardSheets'
import { nothing } from './MallParts'

const S = 64, /** Metres: how far off anything small is worth drawing from */ REACH = 36
/** Which building is shaking (x and z), how wide it is, and how hard */
export const shaking = { value: new Vector4(0, 0, 9, 0) }
const now = { value: 0 }
/** Every surface in the place, one behind another, so that all of it can be drawn with the same brush */
function sheets() {
  const data = new Uint8Array(S * S * 4 * SKINS.length)
  // Pictures are drawn from the top, and the graphics card starts at the bottom
  SKINS.forEach((skin, n) => { const p = yardSheet(skin); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (Math.floor((S - 1 - y) * p.h / S) * p.w + Math.floor(x * p.w / S)) * 4; for (let k = 0; k < 4; k++) data[((n * S + y) * S + x) * 4 + k] = p.data[i + k] } })
  const t = new DataArrayTexture(data, S, S, SKINS.length); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.minFilter = NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t
}
/** One material for all of it: the picture comes out of the stack, and a tower that is thinking about falling over sways more the higher up it is looked at */
function brush() {
  const map = sheets(), material = new MeshBasicMaterial()
  material.onBeforeCompile = shader => {
    shader.uniforms.uSheets = { value: map }; shader.uniforms.uShaking = shaking; shader.uniforms.uNow = now
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec3 vTint; varying float vLayer; varying vec2 vSheet; uniform vec4 uShaking; uniform float uNow;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vTint = aTint.rgb * aTint.rgb * ${(BRIGHTEST / 65025).toFixed(9)}; vLayer = aTint.a; vSheet = uv; transformed.xz += step( length( position.xz - uShaking.xy ), uShaking.z ) * uShaking.w * max( 0.0, position.y ) * 0.012 * vec2( sin( uNow * 31.0 + position.y * 0.3 ), sin( uNow * 23.0 + 1.0 ) );`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uSheets; varying vec3 vTint; varying float vLayer; varying vec2 vSheet;').replace('#include <map_fragment>', 'diffuseColor.rgb *= vTint * texture( uSheets, vec3( vSheet, floor( vLayer + 0.5 ) ) ).rgb;')
  }
  return { map, material: ruin(material, RUINS.warzone) }
}
/** Put together on another thread, a good while before anybody gets here. Old headsets that cannot do that wait for it. */
function fetchPieces(): Promise<Piece[]> {
  return new Promise<Piece[]>((done, fail) => {
    const worker = new Worker(new URL('../lib/warWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Piece[]>) => { done(data); worker.terminate() }
    worker.onerror = event => { event.preventDefault(); worker.terminate(); fail(new Error('No worker')) }
  }).catch(() => import('@/lib/warPieces').then(m => m.warPieces()))
}
const eye = new Vector3()
/** The whole of the war, a square at a time: big things from anywhere, and small ones only while somebody is near enough to trip over them */
export function WarMesh() {
  const root = useRef<Group>(null), near = useRef<Mesh[]>([]), { map, material } = useMemo(brush, [])
  useEffect(() => {
    let gone = false; const made: Mesh[] = []
    void fetchPieces().then(pieces => {
      if (gone || !root.current) return
      for (const p of pieces) { const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(p.position, 3)); shape.setAttribute('uv', new BufferAttribute(p.uv, 2)); shape.setAttribute('aTint', new BufferAttribute(p.tint, 4)); shape.setIndex(new BufferAttribute(p.index, 1)); shape.computeBoundingSphere(); const mesh = new Mesh(shape, material); mesh.raycast = nothing; mesh.name = p.small ? 'small' : 'big'; made.push(mesh); root.current.add(mesh); if (p.small) near.current.push(mesh) }
    })
    return () => { gone = true; near.current = []; for (const m of made) { m.removeFromParent(); m.geometry.dispose() } }
  }, [material])
  useEffect(() => () => { material.dispose(); map.dispose() }, [material, map])
  useFrame(({ camera, clock }) => { now.value = clock.elapsedTime; camera.getWorldPosition(eye); for (const m of near.current) { const { center: c, radius } = m.geometry.boundingSphere!; m.visible = Math.hypot(c.x + WARZONE.x - eye.x, c.z + WARZONE.z - eye.z) - Math.min(14, radius) < REACH } })
  return <group ref={root} position={[WARZONE.x, 0, WARZONE.z]} name="war-mesh" />
}
