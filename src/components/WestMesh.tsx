import { ruin as age, RUINS } from '@/lib/ruin'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, DataArrayTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, NearestFilter, NearestMipmapLinearFilter, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import { yardSheet } from '@/lib/yardSheets'
import { BRIGHTEST, SKINS, type Piece } from '@/lib/westPieces'
import { posed } from '@/lib/westPoses'
import { STUMP } from '@/lib/westRuin'
import { ruin, WEST } from '@/lib/wildwest'
import { nothing } from './MallParts'

const S = 64, /** Metres: how far off anything small is worth drawing from, and what is left of anything */ REACH = 34, LEFT = 60
/** Every surface in the place, one behind another, so that all of it can be drawn with the same brush */
function sheets() {
  const data = new Uint8Array(S * S * 4 * SKINS.length)
  SKINS.forEach((skin, n) => { const p = yardSheet(skin); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (Math.floor((S - 1 - y) * p.h / S) * p.w + Math.floor(x * p.w / S)) * 4; for (let k = 0; k < 4; k++) data[((n * S + y) * S + x) * 4 + k] = p.data[i + k] } })
  const t = new DataArrayTexture(data, S, S, SKINS.length); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.minFilter = NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t
}
/** One brush for all of it, and a thinner one for glass: the picture comes out of the stack, and `posed` says where it has got to */
function brushes() {
  const map = sheets(), mix = (clear: boolean) => posed(new MeshBasicMaterial(clear ? { transparent: true, depthWrite: false, side: DoubleSide } : {}), shader => {
    shader.uniforms.uSheets = { value: map }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec3 vTint; varying float vLayer; varying vec2 vSheet;').replace('#include <begin_vertex>', `vTint = aTint.rgb * aTint.rgb * ${(BRIGHTEST / 65025).toFixed(9)}; vLayer = aTint.a; vSheet = uv;\n#include <begin_vertex>`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uSheets; varying vec3 vTint; varying float vLayer; varying vec2 vSheet;').replace('#include <map_fragment>', `vec4 seen = texture( uSheets, vec3( vSheet, floor( vLayer + 0.5 ) ) ); diffuseColor.rgb *= vTint * seen.rgb;${clear ? ' diffuseColor.a *= 0.16 + seen.a * 0.34;' : ''}`)
  }), solid = mix(false), glass = mix(true); glass.customProgramCacheKey = () => 'west-glass'; solid.customProgramCacheKey = () => 'west'; age(solid, RUINS.wildwest); return { map, solid, glass }
}
let ready: Promise<Piece[]> | null = null
/** Put together on another thread, a good while before anybody gets here. Old headsets that cannot do that wait for it. */
export const westReady = () => ready ??= new Promise<Piece[]>((done, fail) => {
  const worker = new Worker(new URL('../lib/westWorker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<Piece[]>) => { done(data); worker.terminate() }
  worker.onerror = event => { event.preventDefault(); worker.terminate(); fail(new Error('No worker')) }
}).catch(() => import('@/lib/westPieces').then(m => m.westPieces()))
const eye = new Vector3()
/** All of it, a square at a time: big things from anywhere, small ones only while somebody is near enough to trip over them, and wreckage only where there is any */
export function WestMesh() {
  const root = useRef<Group>(null), near = useRef<{ mesh: Mesh; parts: Uint16Array | null; seen: number; any: boolean; reach: number }[]>([]), { map, solid, glass } = useMemo(brushes, [])
  useEffect(() => {
    let gone = false; const made: Mesh[] = []
    void westReady().then(pieces => {
      if (gone || !root.current) return
      for (const p of pieces) {
        const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(p.position, 3)); shape.setAttribute('uv', new BufferAttribute(p.uv, 2)); shape.setAttribute('aTint', new BufferAttribute(p.tint, 4)); shape.setAttribute('aPart', new BufferAttribute(p.part, 1)); shape.setIndex(new BufferAttribute(p.index, 1)); shape.computeBoundingSphere()
        const mesh = new Mesh(shape, p.sort === 'pane' ? glass : solid); if (p.sort === 'pane') mesh.renderOrder = 5; /* What has fallen off it may be a good way outside where it was */ shape.boundingSphere!.radius += p.sort === 'big' ? 5 : 1; mesh.raycast = nothing; mesh.name = p.sort; mesh.matrixAutoUpdate = false; made.push(mesh); root.current.add(mesh); if (p.sort === 'small' || p.sort === 'rest') near.current.push({ mesh, parts: p.sort === 'rest' ? p.parts : null, seen: -1, any: false, reach: p.sort === 'rest' ? LEFT : REACH })
      }
    })
    return () => { gone = true; near.current = []; for (const m of made) { m.removeFromParent(); m.geometry.dispose() } }
  }, [solid, glass])
  useEffect(() => () => { solid.dispose(); glass.dispose(); map.dispose() }, [solid, glass, map])
  useFrame(({ camera }) => {
    camera.getWorldPosition(eye)
    for (const n of near.current) { const { center: c, radius } = n.mesh.geometry.boundingSphere!; if (n.parts && n.seen !== ruin.revision) { n.seen = ruin.revision; n.any = n.parts.some(p => ruin.state[p] === STUMP) } n.mesh.visible = (!n.parts || n.any) && Math.hypot(c.x + WEST.x - eye.x, c.z + WEST.z - eye.z) - Math.min(14, radius) < n.reach }
  })
  return <group ref={root} position={[WEST.x, 0, WEST.z]} name="west-mesh" />
}
