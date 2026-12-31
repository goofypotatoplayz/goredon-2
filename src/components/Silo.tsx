import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from '@/lib/cargoTextures'
import { groundFog, lightAt, airWith, lookLike, readyClouds } from '@/lib/mallLook'
import { softSheet } from '@/lib/mallSheets'
import { GAP, LEVEL, round, SILO, SILO_BEAM, SILO_LAMPS, TUNNELS } from '@/lib/silo'
import { siloParts } from '@/lib/siloKit'
import { markPlace, markSheet, PLACED } from '@/lib/siloSheets'
import { Building, Bulbs, Cards, Dust, NightSky, nothing, Props, Shafts, Traced, type Card, type Shaft } from './MallParts'
import { BREAKS } from '@/lib/breaks'
import { SmokeBreak } from './SmokeBreak'

/** Rails, ladders, doors, cables and what is left of the missile */
const Ironwork = () => <Traced from={siloParts} place="silo" at={[SILO.x, 0, SILO.z]} />

const tone = new Color()
/** Stencils on the concrete and on the missile, bent to whatever they were sprayed on */
function Marks() {
  const made = useMemo(() => {
    const quads = PLACED.map(mark => {
      const curved = 'r' in mark, quad = new PlaneGeometry(mark.wide, mark.tall, curved ? 8 : 3, 2), at = quad.getAttribute('position'), uv = quad.getAttribute('uv'), nor = quad.getAttribute('normal'), tint = new Float32Array(at.count * 3), [u0, u1, v0, v1] = markPlace(mark.id), a = mark.deg * Math.PI / 180
      for (let i = 0; i < at.count; i++) {
        const u = at.getX(i), y = mark.y + at.getY(i), k = uv.getX(i)
        uv.setXY(i, u0 + (u1 - u0) * (mark.mirror ? 1 - k : k), v0 + (v1 - v0) * uv.getY(i))
        let x: number, z: number, nx: number, nz: number
        // On the shaft's wall it is read from inside, so left and right change over. On the missile, from outside.
        if ('r' in mark) { const r = Math.abs(mark.r), way = mark.r > 0 ? -1 : 1, t = a + way * u / r; nx = Math.sin(t) * way; nz = Math.cos(t) * way; x = Math.sin(t) * r; z = Math.cos(t) * r }
        else { nx = Math.sin(a); nz = Math.cos(a); x = mark.x + nz * u; z = mark.z - nx * u }
        at.setXYZ(i, x + SILO.x, y, z + SILO.z); nor.setXYZ(i, nx, 0, nz)
        lightAt(x + nx * 0.8 + SILO.x, y - 0.3, z + nz * 0.8 + SILO.z, tone, 5).toArray(tint, i * 3)
      }
      quad.setAttribute('color', new BufferAttribute(tint, 3))
      return quad
    }), shape = mergeGeometries(quads), map = markSheet()
    quads.forEach(q => q.dispose())
    return { shape, map, material: lookLike({ kind: 'kept', place: 'silo', map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.92 }) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.map.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} raycast={nothing} renderOrder={2} />
}

/** What has been running down the walls since anybody pumped it out: over anybody's head everywhere, and a good deal deeper under the missile. Oil on it, and whatever light there is. */
function Water() {
  const { shape, material } = useMemo(() => {
    readyClouds()
    const pit = new CircleGeometry(SILO.r - 0.02, 48), pieces: BufferGeometry[] = [pit]
    pit.rotateX(-Math.PI / 2)
    const flat = (x0: number, x1: number, z0: number, z1: number) => { const p = new PlaneGeometry(x1 - x0, z1 - z0); p.rotateX(-Math.PI / 2); p.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); pieces.push(p) }
    for (const t of TUNNELS) if (t.big) { const w = 2.58; if (t.along === 'x') flat(...(t.from > 0 ? [10.8, t.to + 0.45] : [t.from - 0.45, -10.8]) as [number, number], t.at - w, t.at + w); else flat(t.at - w, t.at + w, t.from - 0.45, t.to + 0.45) }
    flat(20, 24, -2.4, 2.4); flat(20, 24, -21.2, -17); flat(-35, -31, -2.2, 5.6); flat(12.6, 20.2, -20.2, -17.8); flat(-31.2, -24, 3.2, 5.6)
    const near = SILO_LAMPS.filter(l => l.y < 9 && !l.flicker).slice(0, 8), shape = mergeGeometries(pieces); pieces.forEach(p => p.dispose())
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...airWith(), uLamp: { value: near.map(l => new Vector3(l.x, l.y, l.z)) }, uLit: { value: near.map(l => { const c = new Color(l.colour).multiplyScalar(l.power * 0.11); return new Vector3(c.r, c.g, c.b) }) }, uGap: { value: new Vector3(SILO.x + (GAP[0] + GAP[1]) / 2, SILO.doors, SILO.z) }, uWide: { value: (GAP[1] - GAP[0]) / 2 } },
      vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`varying vec3 vAt; uniform vec3 uLamp[${near.length}]; uniform vec3 uLit[${near.length}]; uniform vec3 uGap; uniform float uWide;
        ${groundFog('silo')}
        float lap( vec2 p ) { return texture2D( uCloud, p * 0.21 + vec2( uTime * 0.011, uTime * 0.007 ) ).r + 0.5 * texture2D( uCloud, p * 0.63 - vec2( uTime * 0.017, - uTime * 0.012 ) ).r; }
        void main() {
          vec3 way = normalize( vAt - cameraPosition ); float e = 0.05, h = lap( vAt.xz );
          vec3 n = normalize( vec3( ( h - lap( vAt.xz + vec2( e, 0.0 ) ) ) * 0.11, e, ( h - lap( vAt.xz + vec2( 0.0, e ) ) ) * 0.11 ) );
          float under = step( cameraPosition.y, vAt.y ), slick = smoothstep( 0.42, 0.7, texture2D( uCloud, vAt.xz * 0.055 + 0.3 ).r ), glance = 0.03 + 0.97 * pow( 1.0 - abs( dot( way, n ) ), 5.0 );
          vec3 back = reflect( way, n ), seen = vec3( 0.006, 0.0065, 0.006 );
          // The gap in the doors, forty metres up, and every lamp down here that works
          if ( back.y > 0.05 ) { vec2 up = ( vAt + back * ( ( uGap.y - vAt.y ) / back.y ) - uGap ).xz; seen += vec3( 0.26, 0.33, 0.46 ) * smoothstep( uWide + 1.2, uWide - 0.6, abs( up.x ) ) * smoothstep( 12.5, 9.0, length( up ) ); }
          for ( int i = 0; i < ${near.length}; i ++ ) { vec3 to = uLamp[i] - vAt; float far = length( to ), on = max( 0.0, dot( back, to / far ) ); seen += uLit[i] * ( pow( on, 420.0 ) * 16.0 + pow( on, 24.0 ) * 0.3 ) / ( 1.0 + far * far * 0.02 ); }
          vec3 murk = mix( vec3( 0.0065, 0.0072, 0.0052 ), vec3( 0.003, 0.0028, 0.0026 ), slick );
          gl_FragColor = vec4( murk + seen * ( glance + 0.05 + slick * 0.05 ), clamp( 0.68 + glance + slick * 0.2, 0.0, 0.97 ) );
          // From below, the only light is wherever the doors are
          if ( under > 0.5 ) gl_FragColor = vec4( vec3( 0.016, 0.026, 0.03 ) * ( 0.5 + 2.4 * pow( abs( way.y ), 4.0 ) ) * ( 0.5 + 0.8 * h ) * ( 1.0 - 0.7 * slick ) + vec3( 0.05, 0.07, 0.09 ) * smoothstep( 6.0, 0.0, length( vAt.xz - uGap.xz ) ) * h, 0.9 );
          gl_FragColor.rgb = groundFog( gl_FragColor.rgb, vAt, vec3( 0.0 ) );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })
    return { shape, material }
  }, [])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  return <mesh geometry={shape} material={material} position={[SILO.x, SILO.water, SILO.z]} raycast={nothing} renderOrder={4} />
}

/** Moonlight with forty metres of dust in it, a slice at a time along the gap */
const BEAMS: Shaft[] = [[-1.2, -7.6, 1.5, 0.05], [0.1, -5.4, 2, 0.07], [-0.9, -2.9, 1.8, 0.075], [0.5, -0.7, 1.4, 0.06], [-0.5, 1.4, 2.4, 0.085], [0.4, 3.9, 1.6, 0.06], [-1, 6.1, 2, 0.06], [0.1, 8.2, 1.3, 0.05]].map(([x, z, wide, power]) => ({ from: [SILO.x + x, SILO.top + 0.4, SILO.z + z], way: SILO_BEAM, long: 41, wide, power: power * 2 }))
/** Cold air falling in at the top and lying at the bottom */
const MIST: Card[] = (() => {
  const r = dice(818), out: Card[] = []
  for (let i = 0; i < 26; i++) { const p = round(r() * 360, r() ** 0.6 * 9.4), s = 5 + r() * 4; out.push({ at: [SILO.x + p.x, SILO.water + 0.25 + r() * 0.9, SILO.z + p.z], wide: s, tall: s, flat: true, colour: i % 3 ? '#343b3a' : '#49545b', power: 0.26 }) }
  for (const t of TUNNELS) if (t.big) for (let a = t.from; a < t.to; a += 3) out.push({ at: t.along === 'x' ? [SILO.x + a, SILO.water + 0.35, SILO.z + t.at] : [SILO.x + t.at, SILO.water + 0.35, SILO.z + a], wide: 4.4, tall: 4.4, flat: true, colour: '#262b29', power: 0.2 })
  for (let i = 0; i < 16; i++) out.push({ at: [SILO.x - 0.6 + (r() - 0.5) * 7, 31 + r() * 8, SILO.z + (r() - 0.5) * 17], wide: 5 + r() * 4, tall: 4 + r() * 4, colour: '#5c6b7c', power: 0.13 + r() * 0.1 })
  for (let i = 0; i < 9; i++) { const p = round(r() * 360, 3 + r() * 5); out.push({ at: [SILO.x + p.x, LEVEL.b + r() * 14, SILO.z + p.z], wide: 7, tall: 5, colour: '#4b5560', power: 0.09 }) }
  return out
})()

/** THE MISSILE SILO. Only drawn while somebody is down it. */
export function Silo() {
  const soft = useMemo(softSheet, [])
  useEffect(() => () => soft.dispose(), [soft])
  return <group name="silo">
    <NightSky place="silo" /><Building place="silo" /><Props place="silo" /><Ironwork /><Marks /><Bulbs lamps={SILO_LAMPS} /><Water />
    <Shafts shafts={BEAMS} colour="#a3b8de" /><Cards cards={MIST} map={soft} add={false} drift /><Dust place="silo" /><SmokeBreak {...BREAKS.silo} />
  </group>
}
