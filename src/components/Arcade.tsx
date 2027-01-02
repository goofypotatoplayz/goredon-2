import { ruinSums, RUINS } from '@/lib/ruin'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, DataArrayTexture, DoubleSide, FileLoader, Group, Mesh, NearestFilter, NearestMipmapLinearFilter, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector3, type Texture } from 'three'
import { ARCADE, ROOMS, roomsSeen } from '@/lib/arcade'
import { arcadeParts, emberAt, takesLight, type Part, type Skin } from '@/lib/arcadeKit'
import { FLIP, machineSheet, noticeSheet, pattern, REPEATS, SHEET, type Pattern } from '@/lib/arcadeSheets'
import { cornerLight } from '@/lib/cornerLight'
import type { Pix } from '@/lib/pixels'
import { airWith, EXPOSURE, groundFog, readyClouds, scrap } from '@/lib/mallLook'
import BAKED from '@/lib/bakedLight.json'
import { nothing } from './MallParts'
import { Smoke } from './SmokeBreak'

/** All the lamps that are on their way out are on the one circuit, so they go together: 0 is off */
export function circuit(t: number) {
  const mood = Math.sin(t * 0.61) + Math.sin(t * 1.37 + 2) + Math.sin(t * 0.23 + 1)
  return mood < -1.5 ? 0.06 : mood < -0.7 ? Math.sin(t * 61) * Math.sin(t * 17.3) > -0.05 ? 0.9 : 0.12 : 0.92 + 0.08 * Math.sin(t * 43)
}
const fail = { value: 1 }
const OUT = /* glsl */`gl_FragColor.rgb = groundFog( gl_FragColor.rgb, vAt, vec3( 0.0 ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`
/** Every pattern on one pile, so a whole room of them is drawn at one go. They are 16, 32, 48, 64 and 96 dots across: all of them go into 192 without splitting a dot. */
const PATTERNS = Object.keys(REPEATS) as Pattern[], SHARED = 192
/** Which of its pile each skin is. What is printed on a machine and what is stuck to a wall go on the other one. */
const layerOf = (skin: Skin) => skin === 'machine' || skin === 'screen' ? 0 : skin === 'notice' || skin === 'sign' ? 1 : Math.max(0, PATTERNS.indexOf(skin as Pattern))
function pile(pictures: readonly Pix[], size: number, repeat: boolean) {
  const data = new Uint8Array(size * size * 4 * pictures.length)
  pictures.forEach((p, n) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const from = ((p.h - 1 - Math.floor(y * p.h / size)) * p.w + Math.floor(x * p.w / size)) * 4, to = ((n * size + y) * size + x) * 4; for (let c = 0; c < 4; c++) data[to + c] = p.data[from + c] } })
  const t = new DataArrayTexture(data, size, size, pictures.length); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.minFilter = NearestMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.needsUpdate = true
  return t
}
/** Its own colour times whatever light falls on its corners, and not one thing more: no shine, no bumps, no shadows that move */
const matte = (map: Texture) => new ShaderMaterial({ uniforms: { ...airWith(), uMap: { value: map }, uFail: fail, uBright: { value: BAKED.arcade.top * EXPOSURE.arcade } },
  vertexShader: 'attribute vec3 color, aLight, aFail; attribute float aLayer; varying vec3 vLit, vAt, vUv; uniform float uFail, uBright; void main() { vUv = vec3( uv, aLayer ); vLit = color * ( ( aLight * aLight + aFail * aFail * uFail ) * uBright + vec3( 0.085, 0.072, 0.105 ) ); vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform highp sampler2DArray uMap; varying vec3 vLit, vAt, vUv; ${groundFog('arcade')}\n${ruinSums(RUINS.arcade, true)}\nvoid main() { vec4 c = texture( uMap, vUv ); if ( c.a < 0.5 ) discard; gl_FragColor = vec4( ruinOf( c.rgb * vLit, vAt ), 1.0 ); ${OUT} }` })
/** Lit from behind. What each is doing about it is in `aBlink`. */
const glowing = (map: Texture) => new ShaderMaterial({ uniforms: { ...airWith(), uMap: { value: map }, uFail: fail },
  vertexShader: /* glsl */`attribute vec3 color; attribute vec2 aBlink; attribute float aLayer; varying vec3 vLit, vAt, vUv; varying vec2 vBlink; uniform float uTime, uFail;
    void main() { vUv = vec3( uv, aLayer ); vBlink = aBlink; float t = uTime + aBlink.y * 31.0, on = 1.0;
      if ( abs( aBlink.x - 1.0 ) < 0.1 ) on = aBlink.y < -0.5 ? uFail : sin( t * 1.1 ) + sin( t * 2.7 ) > 1.2 ? step( -0.1, sin( t * 57.0 ) * sin( t * 21.0 ) ) * 0.9 + 0.06 : 0.9;
      vLit = color * on; vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`uniform highp sampler2DArray uMap; varying vec3 vLit, vAt, vUv; varying vec2 vBlink; ${groundFog('arcade')}
    void main() { vec3 at = vUv; float dim = 1.0;
      if ( vBlink.x > 1.5 ) {
        // Two pictures, turn about. A line rolls up the tube, and static never sits still.
        float t = uTime + vBlink.y * 9.0; at.y -= step( 0.5, fract( t * ( vBlink.x > 2.5 ? 8.7 : 0.9 ) ) ) * ${FLIP.toFixed(5)};
        dim = 0.9 + 0.1 * step( 0.5, fract( vUv.y * 256.0 ) ) - 0.12 * smoothstep( 0.1, 0.0, abs( fract( vUv.y * ${(1 / FLIP).toFixed(1)} - t * 0.23 ) - 0.5 ) ); }
      vec4 c = texture( uMap, at ); if ( c.a < 0.5 ) discard; gl_FragColor = vec4( c.rgb * vLit * dim * 1.25, 1.0 ); ${OUT} }` })
/** Dirt, with a window behind it */
const pane = () => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, vertexShader: 'attribute vec3 color; varying vec3 vTint; void main() { vTint = color; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec3 vTint; void main() { gl_FragColor = vec4( vTint * 0.35, 0.13 ); \n#include <colorspace_fragment>\n }' })

/** What each pile of pieces in a room is drawn with */
type Sort = 'pattern' | 'sheet' | 'glow' | 'glass'
const sortOf = (skin: Skin): Sort => skin === 'glass' ? 'glass' : !takesLight(skin) ? 'glow' : skin === 'machine' || skin === 'notice' ? 'sheet' : 'pattern'
/** One piece out of several, and which of them each corner came from. `starts` is where each of them begins. */
function together(parts: readonly Part[]) {
  const count = parts.reduce((n, p) => n + p.shape.getAttribute('position').count, 0), shape = new BufferGeometry(), starts: number[] = [], layer = new Uint8Array(count), index: number[] = []
  let at = 0; for (const p of parts) { starts.push(at); const n = p.shape.getAttribute('position').count; layer.fill(layerOf(p.skin), at, at + n); for (const i of p.shape.index!.array) index.push(i + at); at += n }
  for (const name of Object.keys(parts[0].shape.attributes)) if (name !== 'normal') { const size = parts[0].shape.getAttribute(name).itemSize, all = new Float32Array(count * size); parts.forEach((p, i) => all.set(p.shape.getAttribute(name).array as Float32Array, starts[i] * size)); shape.setAttribute(name, new BufferAttribute(all, size)) }
  shape.setAttribute('aLayer', new BufferAttribute(layer, 1)); shape.setIndex(index); return { shape, starts }
}
/** The building and everything in it, a room at a time, and never more than four draws to a room. A room nobody could see into from here is not drawn at all. */
function Machines() {
  const { root, rooms, lit, piles } = useMemo(() => {
    readyClouds(); const root = new Group(), rooms = ROOMS.map(r => { const g = new Group(); g.name = r.id; g.matrixAutoUpdate = false; root.add(g); return g }), piles = [pile(PATTERNS.map(pattern), SHARED, true), pile([machineSheet(), noticeSheet()], SHEET, false)] as const
    const looks: Record<Sort, ShaderMaterial> = { pattern: matte(piles[0]), sheet: matte(piles[1]), glow: glowing(piles[1]), glass: pane() }, all = arcadeParts(), lit = new Map<Part, readonly [shape: BufferGeometry, start: number]>()
    for (const [i, room] of rooms.entries()) for (const sort of Object.keys(looks) as Sort[]) {
      const parts = all.filter(p => p.room === i && sortOf(p.skin) === sort); if (!parts.length) continue
      const { shape, starts } = together(parts), dim = (v: number) => new BufferAttribute(new Uint8Array(shape.getAttribute('position').count * 3).fill(v), 3, true)
      if (sort === 'pattern' || sort === 'sheet') { shape.setAttribute('aLight', dim(60)); shape.setAttribute('aFail', dim(0)); parts.forEach((p, k) => lit.set(p, [shape, starts[k]])) }
      const mesh = new Mesh(shape, looks[sort]); mesh.raycast = nothing; mesh.name = sort; mesh.matrixAutoUpdate = false; if (sort === 'glass') mesh.renderOrder = 6; room.add(mesh)
    }
    return { root, rooms, lit, piles }
  }, [])
  useEffect(() => {
    let gone = false
    new FileLoader().setResponseType('arraybuffer').load('/textures/btm/arcade-light.bin', data => {
      // Written down in the order the parts come in, whatever has been done with them since
      const takes = arcadeParts().filter(p => takesLight(p.skin)), light = cornerLight(new Uint8Array(data as ArrayBuffer), takes.reduce((n, p) => n + p.shape.getAttribute('position').count * 6, 0)); if (gone || !light) return
      let at = 0; for (const p of takes) { const [shape, start] = lit.get(p)!, a = shape.getAttribute('aLight') as BufferAttribute, b = shape.getAttribute('aFail') as BufferAttribute, n = p.shape.getAttribute('position').count; for (let i = start; i < start + n; i++, at += 6) { a.array.set(light.subarray(at, at + 3), i * 3); b.array.set(light.subarray(at + 3, at + 6), i * 3) } a.needsUpdate = b.needsUpdate = true }
    }, undefined, nothing)
    return () => { gone = true }
  }, [lit])
  useEffect(() => () => { for (const p of piles) p.dispose(); scrap(root) }, [root, piles])
  const eye = useRef({ at: new Vector3(), was: new Vector3(1e9, 0, 0), seen: new Uint8Array(ROOMS.length) })
  useFrame(({ camera }) => {
    const e = eye.current; camera.getWorldPosition(e.at); if (Math.hypot(e.at.x - e.was.x, e.at.z - e.was.z) < 0.05) return
    e.was.copy(e.at); roomsSeen(e.at.x, e.at.z, e.seen); rooms.forEach((g, i) => { g.visible = !!e.seen[i] })
  })
  return <primitive object={root} position={[ARCADE.x, 0, ARCADE.z]} />
}

const EMBER_AT = (([x, y, z]) => [ARCADE.x + x, y, ARCADE.z + z] as const)(emberAt())
/** THE LAST QUARTER: a retro arcade, still switched on. Only drawn while somebody is in it. */
export function Arcade() {
  const smoke = useMemo(() => noticeSheet().texture(), [])
  useEffect(() => () => smoke.dispose(), [smoke])
  useFrame(({ clock }) => { fail.value = circuit(clock.elapsedTime) })
  return <group name="arcade"><Machines /><Smoke map={smoke} at={EMBER_AT} /></group>
}
