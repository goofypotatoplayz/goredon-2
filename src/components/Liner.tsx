import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, FileLoader, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3, type WebGLRenderer } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from '@/lib/cargoTextures'
import { cornerLight } from '@/lib/cornerLight'
import { DECK, DOME, FLOOD, HOLES, inLiner, LEAN, LINER, LINER_BEAM, LINER_LAMPS, linerZone, onDome, PORTHOLES, SEA, seaAt, TORN } from '@/lib/liner'
import type { Piece } from '@/lib/linerPieces'
import { PARTS, partAt, SEEN, type Part } from '@/lib/linerParts'
import { edgeAt, linerMarks, markAt, PLACED } from '@/lib/linerSheets'
import { airWith, breath, flashAt, groundFog, lightAt, lookLike, readyClouds, scrap, surface, type Surface } from '@/lib/mallLook'
import { softSheet } from '@/lib/mallSheets'
import { boltPath, calm, COVER, HULL, storm, STORM_SKY, SWELLS, weather } from '@/lib/storm'
import { Building, Bulbs, Cards, Dust, nothing, Props, Shafts, type Card, type Shaft } from './MallParts'
import { BREAKS } from '@/lib/breaks'
import { SmokeBreak } from './SmokeBreak'

const AT: [number, number, number] = [LINER.x, 0, LINER.z]
/** Put together on another thread, because it is half a million corners. Old headsets that cannot do that wait for it. */
function fetchPieces(): Promise<Piece[]> {
  const here = () => import('@/lib/linerPieces').then(m => m.linerPieces())
  return new Promise<Piece[]>((done, fail) => {
    const worker = new Worker(new URL('../lib/linerWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Piece[]>) => { done(data); worker.terminate() }
    worker.onerror = event => { event.preventDefault(); worker.terminate(); fail(new Error('No worker')) }
  }).catch(here)
}
/** Rails, stairs, columns, boilers, boats and rope. How the light falls on each corner of it was worked out beforehand (scripts/bake-mall.ts), and how the lightning does. */
function Fittings() {
  const root = useRef<Group>(null), rooms = useRef(new Map<Part, Group>()), eye = useMemo(() => new Vector3(), []), wait = useRef(0)
  useEffect(() => {
    let gone = false
    const made: Group[] = [], groups = rooms.current
    void Promise.all([fetchPieces(), new Promise<Uint8Array | null>(done => { new FileLoader().setResponseType('arraybuffer').load('/textures/btm/liner-light.bin', data => done(new Uint8Array(data as ArrayBuffer)), undefined, () => done(null)) })]).then(([pieces, file]) => {
      if (gone || !root.current) return
      const light = file && cornerLight(file, pieces.reduce((n, p) => n + p.position.length / 3 * 4, 0))
      let from = 0
      for (const part of PARTS) { const group = new Group(); group.name = part; groups.set(part, group); made.push(group); root.current.add(group) }
      for (const p of pieces) {
        const n = p.position.length / 3, material = surface(p.skin as Surface, 'traced', 'liner', { vertexColors: true, ...(p.skin === 'weed' && { side: DoubleSide }), fine: p.skin === 'plain' }), shared = { position: new BufferAttribute(p.position, 3), normal: new BufferAttribute(p.normal, 4, true), uv: new BufferAttribute(p.uv, 2), color: new BufferAttribute(p.color, 3), aLight: new BufferAttribute(light ? light.slice(from, from + n * 4) : new Uint8Array(n * 4).fill(30), 4, true) }
        from += n * 4
        // One set of corners on the graphics card, and a different handful of triangles for each part of the ship
        for (const { part, start, count } of p.runs) { const shape = new BufferGeometry(); for (const [name, attribute] of Object.entries(shared)) shape.setAttribute(name, attribute); shape.setIndex(new BufferAttribute(p.index.slice(start, start + count), 1)); shape.computeBoundingSphere(); const mesh = new Mesh(shape, material); mesh.raycast = nothing; mesh.name = p.skin; groups.get(part)!.add(mesh) }
      }
      wait.current = 0
    })
    return () => { gone = true; for (const group of made) { group.removeFromParent(); scrap(group) } groups.clear() }
  }, [])
  useFrame(({ camera }, delta) => {
    if ((wait.current -= delta) > 0) return
    wait.current = 0.15; camera.getWorldPosition(eye)
    if (!inLiner(eye.z)) return
    const seen = SEEN[partAt(eye.x - LINER.x, eye.y, eye.z - LINER.z)]
    for (const [part, group] of rooms.current) group.visible = seen.includes(part)
  })
  return <group ref={root} position={AT} name="fittings" />
}

const tone = new Color()
/** Her name, the numbers on the doors, and what somebody wrote by the rail */
function Marks() {
  const made = useMemo(() => {
    const quads = PLACED.map(mark => {
      const bent = 'along' in mark, quad = new PlaneGeometry(mark.wide, mark.tall, bent ? 24 : 2, 1), at = quad.getAttribute('position'), uv = quad.getAttribute('uv'), nor = quad.getAttribute('normal'), tint = new Float32Array(at.count * 4), [u0, u1, v0, v1] = markAt(mark.id), tilt = mark.tilt ?? 0
      for (let i = 0; i < at.count; i++) {
        const px = at.getX(i), py = at.getY(i), u = px * Math.cos(tilt) - py * Math.sin(tilt), y = mark.y + px * Math.sin(tilt) + py * Math.cos(tilt)
        uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i))
        let x: number, z: number, nx: number, nz: number
        if ('along' in mark) { const e = edgeAt(mark.along + u * mark.side, mark.side); nx = e.nx; nz = e.nz; x = e.x + nx * 0.2; z = e.z + nz * 0.2 }
        else { const a = mark.deg * Math.PI / 180; nx = Math.sin(a); nz = Math.cos(a); x = mark.x + nz * u; z = mark.z - nx * u }
        at.setXYZ(i, x + LINER.x, y, z + LINER.z); nor.setXYZ(i, nx, 0, nz)
        lightAt(x + nx * 0.7 + LINER.x, y - 0.3, z + nz * 0.7 + LINER.z, tone, 5).toArray(tint, i * 4); tint[i * 4 + 3] = flashAt(x + nx * 0.7 + LINER.x, y - 0.3, z + nz * 0.7 + LINER.z, 5)
      }
      quad.setAttribute('color', new BufferAttribute(tint, 4))
      return quad
    }), shape = mergeGeometries(quads), map = linerMarks()
    quads.forEach(q => q.dispose())
    return { shape, map, material: lookLike({ kind: 'kept', place: 'liner', sky: true, map, vertexColors: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.7 }) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.map.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} raycast={nothing} />
}

const strikeWay = { value: new Vector2(0, 1) }
const skyWith = () => ({ ...airWith(), uStrike: strikeWay })
/** Cloud from one side to the other, going over fast, and every so often lit from inside */
function StormSky() {
  const root = useRef<Mesh>(null), made = useMemo(() => {
    readyClouds()
    return { shape: new SphereGeometry(70, 32, 18), material: new ShaderMaterial({ side: BackSide, depthWrite: false, depthTest: false, uniforms: skyWith(),
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4( position + cameraPosition, 1.0 ); }',
      fragmentShader: /* glsl */`varying vec3 vWay; uniform float uTime, uFlash; uniform sampler2D uCloud; ${STORM_SKY}
        void main() { gl_FragColor = vec4( stormSky( normalize( vWay ), 1.0 ), 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh ref={root} geometry={made.shape} material={made.material} raycast={nothing} renderOrder={-20} frustumCulled={false} />
}

/** The sea. It is the sea that leans: turning the whole ship over would only make people ill. */
function Ocean() {
  const made = useMemo(() => {
    readyClouds()
    // Rings that start at her side and get wider apart the further out they go
    const round = 168, rings = 44, at = new Float32Array((round + 1) * (rings + 1) * 3), index: number[] = []
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= round; i++) { const a = i / round * Math.PI * 2, far = -3.5 + 142 * (j / rings) ** 2.1, c = Math.cos(a), s = Math.sin(a), n = (j * (round + 1) + i) * 3; at[n] = Math.sign(s) * Math.abs(s) ** 0.8 * (LINER.beam + far); at[n + 2] = Math.sign(c) * Math.abs(c) ** 0.8 * (64 + far); if (j < rings && i < round) { const k = j * (round + 1) + i; index.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2) } }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(at, 3)); shape.setIndex(index)
    const swell = SWELLS.map(([dx, dz, long, high, fast]) => { const k = Math.PI * 2 / long; return `{ float p = dot( at, vec2( ${dx}, ${dz} ) ) * ${k.toFixed(5)} - uTime * ${(k * fast * 1.6).toFixed(5)}, big = ${high.toFixed(3)} * grow; h.x += sin( p ) * big; h.yz += vec2( ${dx}, ${dz} ) * cos( p ) * big * ${k.toFixed(5)}; }` }).join('\n')
    const material = new ShaderMaterial({ side: DoubleSide, uniforms: skyWith(),
      vertexShader: /* glsl */`uniform float uTime; varying vec3 vAt; varying vec4 vSwell; ${HULL}
        void main() { vec2 at = position.xz; float off = max( 0.0, length( vec2( at.x * 0.9, max( 0.0, abs( at.y ) - 50.0 ) ) ) - 10.0 ), grow = 0.72 + min( 1.6, off * 0.02 ); vec3 h = vec3( 0.0 );
          ${swell}
          vec4 w = modelMatrix * vec4( at.x, ${SEA.toFixed(2)} + at.x * ${LEAN.x} + at.y * ${LEAN.z} + h.x, at.y, 1.0 ); vAt = w.xyz; vSwell = vec4( h, grow ); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`varying vec3 vAt; varying vec4 vSwell; ${groundFog('liner')} ${STORM_SKY} ${HULL}
        float chop( vec2 p, float fine ) { vec2 w = vec2( uTime * 0.018, uTime * 0.05 ); return texture2D( uCloud, p * 0.031 + w * 0.5 ).r * 2.2 + texture2D( uCloud, p * vec2( 0.11, 0.075 ) - w ).r + fine * 0.42 * texture2D( uCloud, p * vec2( 0.34, 0.22 ) + w * 2.1 ).r; }
        void main() {
          vec2 at = vAt.xz - vec2( ${LINER.x.toFixed(1)}, ${LINER.z.toFixed(1)} ); float side = hullAt( at.y ), beyond = max( abs( at.y + 3.5 ) - 62.5, 0.0 ), out_ = beyond > 0.0 ? beyond : abs( at.x ) - side;
          if ( beyond <= 0.0 && out_ < 0.02 ) discard;
          vec3 way = vAt - cameraPosition; float far = length( way ); way /= far; float fine = 1.0 - smoothstep( 18.0, 70.0, far ), e = 0.35;
          float h = chop( at, fine ), hx = chop( at + vec2( e, 0.0 ), fine ), hz = chop( at + vec2( 0.0, e ), fine );
          vec3 n = normalize( vec3( - vSwell.y - ${LEAN.x} - ( hx - h ) / e * 0.34, 1.0, - vSwell.z - ${LEAN.z} - ( hz - h ) / e * 0.34 ) );
          float glance = 0.02 + 0.98 * pow( 1.0 - max( 0.0, dot( - way, n ) ), 5.0 ); vec3 back = reflect( way, n ); back.y = abs( back.y );
          // Black, with a bit of green in the tops where the light gets through
          vec3 water = vec3( 0.0022, 0.0042, 0.0045 ) + vec3( 0.003, 0.009, 0.0078 ) * smoothstep( 0.1, 1.5, vSwell.x ) + vec3( 0.012, 0.03, 0.03 ) * uFlash * ( 0.35 + smoothstep( 0.0, 1.5, vSwell.x ) );
          vec3 colour = mix( water, stormSky( normalize( back ), 0.0 ) * 0.86, min( glance, 0.72 ) );
          // Torn off the tops, dragged down the backs in streaks, and boiling along the side of her
          vec2 along = vec2( dot( at, vec2( 0.95, -0.31 ) ), dot( at, vec2( 0.31, 0.95 ) ) ); float lace = texture2D( uCloud, along * vec2( 0.19, 0.045 ) - vec2( 0.0, uTime * 0.03 ) ).r, crumb = texture2D( uCloud, along * vec2( 0.62, 0.31 ) + vec2( uTime * 0.02, 0.0 ) ).r;
          float top = smoothstep( 0.55, 1.5, vSwell.x / vSwell.w + ( h - 1.8 ) * 0.5 ), froth = top * smoothstep( 0.5, 0.72, lace * 0.62 + crumb * 0.5 ) + 0.4 * smoothstep( 0.7, 0.86, lace + crumb * 0.22 ) * smoothstep( -0.6, 0.6, vSwell.x );
          float slap = exp( - out_ * 0.55 ) * smoothstep( 0.34, 0.75, crumb * 0.6 + lace * 0.34 + 0.24 * sin( uTime * 1.1 + at.y * 0.21 ) ); froth = clamp( froth * ( 0.35 + 0.65 * fine ) + slap, 0.0, 1.0 );
          colour = mix( colour, ( vec3( 0.036, 0.043, 0.046 ) + vec3( 0.3, 0.345, 0.4 ) * uFlash ) * ( 0.45 + 0.7 * crumb ), froth * 0.85 );
          gl_FragColor = vec4( groundFog( colour, vAt, vec3( 0.0 ) ), 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })
    return { shape, material }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} position={AT} raycast={nothing} frustumCulled={false} renderOrder={-10} />
}

const MOST = 260
/** Lightning. A different one every time, and it goes where it likes. */
function Bolt() {
  const { shape, material } = useMemo(() => {
    const shape = new BufferGeometry(), index: number[] = []
    for (let i = 0; i < MOST; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
    shape.setIndex(index); for (const [name, n] of [['position', 3], ['aEdge', 3]] as const) shape.setAttribute(name, new BufferAttribute(new Float32Array(MOST * 4 * n), n).setUsage(DynamicDrawUsage)); shape.setDrawRange(0, 0)
    return { shape, material: new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uOn: { value: 0 } },
      vertexShader: 'attribute vec3 aEdge; varying vec3 vEdge; void main() { vEdge = aEdge; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
      // A thread of white too bright to look at, and a lot of wet air round it
      fragmentShader: 'varying vec3 vEdge; uniform float uOn; void main() { float d = abs( vEdge.x ), core = smoothstep( 0.16, 0.05, d ), glow = pow( max( 0.0, 1.0 - d ), 3.0 ); gl_FragColor = vec4( ( vec3( 1.0, 0.97, 0.93 ) * core + vec3( 0.32, 0.38, 0.52 ) * glow * 0.34 ) * vEdge.y * uOn, 1.0 ); }' }) }
  }, [])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  const drawn = useRef(-1), eye = useMemo(() => new Vector3(), []), mesh = useRef<Mesh>(null)
  useFrame(({ camera }) => {
    const s = storm.strike
    if (mesh.current) mesh.current.visible = !!s && breath.flash.value > 0.02
    if (!s) return
    strikeWay.value.set(Math.sin(s.way), Math.cos(s.way))
    if (drawn.current !== s.seed) {
      drawn.current = s.seed; camera.getWorldPosition(eye)
      const at = shape.getAttribute('position'), edge = shape.getAttribute('aEdge'), x = LINER.x + Math.sin(s.way) * s.far * 0.8, z = LINER.z + Math.cos(s.way) * s.far, dx = eye.x - x, dz = eye.z - z, l = Math.hypot(dx, dz) || 1, rx = dz / l, rz = -dx / l, foot = seaAt(x - LINER.x, z - LINER.z) - 1, tall = 88 - foot, path = boltPath(dice(s.seed % 2147483000 + 1))
      path.forEach((p, i) => { const vx = p.b[0] - p.a[0], vy = p.b[1] - p.a[1], v = Math.hypot(vx, vy) || 1, w = (0.7 + 1.1 * p.wide), ox = -vy / v * w, oy = vx / v * w; ([[p.a, -1], [p.a, 1], [p.b, -1], [p.b, 1]] as const).forEach(([q, e], k) => { const u = q[0] * tall + ox * e; at.setXYZ(i * 4 + k, x + rx * u, foot + q[1] * tall + oy * e, z + rz * u); edge.setXYZ(i * 4 + k, e, p.dim, 0) }) })
      at.needsUpdate = edge.needsUpdate = true; shape.setDrawRange(0, path.length * 6)
    }
    // It has gone before the clouds have finished with it
    material.uniforms.uOn.value = storm.gentle ? breath.flash.value : Math.min(1, breath.flash.value ** 1.5 * 1.8)
  })
  return <mesh ref={mesh} geometry={shape} material={material} raycast={nothing} frustumCulled={false} visible={false} renderOrder={-5} />
}

/** Rain: a box of it round whoever is looking, with everything taken out that a roof would have stopped */
function Rain() {
  const mesh = useRef<Mesh>(null), splash = useRef<Mesh>(null), eye = useMemo(() => new Vector3(), []), made = useMemo(() => {
    const r = dice(4711), strip = new BufferGeometry(); strip.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); strip.setIndex([0, 1, 2, 1, 3, 2])
    const many = (n: number) => { const shape = new InstancedBufferGeometry(); shape.index = strip.index; shape.setAttribute('position', strip.getAttribute('position')); shape.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, r), 4)); shape.instanceCount = n; return shape }
    const uniforms = { uTime: breath.time, uFlash: breath.flash }, blend = { transparent: true, depthWrite: false, side: DoubleSide, uniforms } as const
    const fall = new Vector3(LEAN.x * 16 + 2.6, -16, LEAN.z * 16 + 6.4)
    const drops = new ShaderMaterial({ ...blend, vertexShader: /* glsl */`attribute vec4 aSeed; uniform float uTime; varying vec2 vUv; varying float vNear; ${COVER}
      void main() { vec3 fall = vec3( ${fall.toArray().map(v => v.toFixed(2)).join(', ')} ) * ( 0.85 + 0.3 * aSeed.w ), size = vec3( 24.0, 17.0, 24.0 ), p = aSeed.xyz * size + fall * uTime; p = mod( p - cameraPosition + size * 0.5, size ) - size * 0.5 + cameraPosition;
        vec3 along = normalize( fall ), across = normalize( cross( along, cameraPosition - p ) ); float near = distance( p, cameraPosition ); vNear = smoothstep( 0.5, 1.6, near ) * smoothstep( 12.0, 7.0, near ); if ( dry( p ) || dry( p + along * 0.4 ) ) vNear = 0.0;
        vUv = position.xy; p += across * position.x * ( 0.0035 + near * 0.0005 ) + along * position.y * ( 0.34 + aSeed.w * 0.3 ); gl_Position = vNear > 0.0 ? projectionMatrix * viewMatrix * vec4( p, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
      fragmentShader: 'varying vec2 vUv; varying float vNear; uniform float uFlash; void main() { gl_FragColor = vec4( vec3( 0.42, 0.48, 0.54 ) + 0.5 * uFlash, ( 1.0 - vUv.x * vUv.x ) * vUv.y * ( 0.27 + 0.34 * uFlash ) * vNear ); }' })
    // Where it lands: a crown of drops, there and gone
    const crowns = new ShaderMaterial({ ...blend, vertexShader: /* glsl */`attribute vec4 aSeed; uniform float uTime; varying vec3 vUv; ${COVER}
      void main() { float t = uTime * ( 2.4 + aSeed.w ) + aSeed.z * 9.0, turn = floor( t ); vec2 size = vec2( 15.0 ), at = fract( aSeed.xy + turn * vec2( 0.7548, 0.5698 ) ) * size; at = mod( at - cameraPosition.xz + size * 0.5, size ) - size * 0.5 + cameraPosition.xz;
        float z = at.y - ${LINER.z.toFixed(1)}, y = abs( z ) < 43.0 && cameraPosition.y > ${(DECK.boat - 0.5).toFixed(1)} ? ${DECK.boat.toFixed(2)} : ${DECK.a.toFixed(2)}; vec3 p = vec3( at.x, y + 0.01, at.y ); bool lost = dry( p + vec3( 0.0, 0.3, 0.0 ) ) || length( vec2( at.x, z - ${DOME.z.toFixed(1)} ) ) < ${(DOME.r + 0.4).toFixed(1)} || abs( at.x ) > 9.9;
        vUv = vec3( position.xy, fract( t ) ); float grow = 0.02 + 0.05 * vUv.z; vec3 away = cameraPosition - p, right = normalize( vec3( away.z, 0.0, - away.x ) ); p += right * position.x * grow + vec3( 0.0, position.y * grow * 1.3, 0.0 ); gl_Position = lost ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
      fragmentShader: 'varying vec3 vUv; uniform float uFlash; void main() { float r = length( vec2( vUv.x, vUv.y ) ), ring = smoothstep( 0.25, 0.0, abs( r - 0.35 - vUv.z * 0.6 ) ) * step( 0.35, fract( vUv.x * 3.1 + 0.2 ) ); gl_FragColor = vec4( vec3( 0.4, 0.46, 0.5 ) + 0.5 * uFlash, ring * ( 1.0 - vUv.z ) * ( 0.3 + 0.4 * uFlash ) ); }' })
    return { fall: many(1500), land: many(340), drops, crowns }
  }, [])
  useEffect(() => () => { made.fall.dispose(); made.land.dispose(); made.drops.dispose(); made.crowns.dispose() }, [made])
  useFrame(({ camera }) => { camera.getWorldPosition(eye); const below = eye.y < 12 && eye.z > LINER.z + 13; if (mesh.current) mesh.current.visible = !below; if (splash.current) splash.current.visible = eye.y > DECK.a - 0.5 })
  return <><mesh ref={mesh} geometry={made.fall} material={made.drops} raycast={nothing} frustumCulled={false} renderOrder={8} /><mesh ref={splash} geometry={made.land} material={made.crowns} raycast={nothing} frustumCulled={false} renderOrder={5} /></>
}

/** What has got in. Up the bottom steps in the hall, over the top of the deep end in the baths, and down through the crew's door on to the boilers. */
function Flood() {
  const { shape, material } = useMemo(() => {
    readyClouds()
    const pieces: BufferGeometry[] = [], flat = (x0: number, x1: number, z0: number, z1: number, level: (z: number) => number, steps = 1) => { const p = new PlaneGeometry(x1 - x0, z1 - z0, 1, steps); p.rotateX(-Math.PI / 2); p.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const at = p.getAttribute('position'); for (let i = 0; i < at.count; i++) at.setY(i, level(at.getZ(i)) + at.getX(i) * LEAN.x + at.getZ(i) * LEAN.z); pieces.push(p) }
    const hall = () => FLOOD.hall, boiler = () => FLOOD.boiler
    flat(-7.6, 7.6, -8, 11, hall); flat(-6, 6, -24, -8.5, hall); flat(-4.5, -2.7, -8.5, -8, hall)
    // Over the sill, getting shallower and faster
    flat(-0.9, 0.9, 11, 14.05, z => FLOOD.hall - (FLOOD.hall + 11 * LEAN.z - DECK.d - 0.04) * Math.min(1, Math.max(0, (z - 11) / 2.7)) ** 1.6 - (z - 11) * LEAN.z * Math.min(1, (z - 11) / 1.5), 10)
    flat(-9.4, 9.4, 18, 42, boiler); flat(2.4, 4.8, 42, 44.9, boiler)
    const near = LINER_LAMPS.filter(l => !l.flicker && (l.y < 12.4 || l.y < 19 && l.z > LINER.z - 8 && l.z < LINER.z + 11)).sort((a, b) => b.power - a.power).slice(0, 12), shape = mergeGeometries(pieces); pieces.forEach(p => p.dispose())
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...skyWith(), uLamp: { value: near.map(l => new Vector3(l.x, l.y, l.z)) }, uLit: { value: near.map(l => { const c = new Color(l.colour).multiplyScalar(l.power * 0.16); return new Vector3(c.r, c.g, c.b) }) } },
      vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`varying vec3 vAt; uniform vec3 uLamp[${near.length}]; uniform vec3 uLit[${near.length}]; ${groundFog('liner')} ${STORM_SKY}
        float lap( vec2 p ) { return texture2D( uCloud, p * 0.19 + vec2( uTime * 0.013, uTime * 0.021 ) ).r + 0.5 * texture2D( uCloud, p * 0.57 - vec2( uTime * 0.021, uTime * 0.034 ) ).r + 0.2 * texture2D( uCloud, p * 1.7 + uTime * 0.05 ).r; }
        void main() {
          vec3 way = normalize( vAt - cameraPosition ); float e = 0.05, h = lap( vAt.xz ), pour = smoothstep( ${(LINER.z + 11).toFixed(1)}, ${(LINER.z + 13).toFixed(1)}, vAt.z ) * step( 6.0, vAt.y );
          vec3 n = normalize( vec3( ( h - lap( vAt.xz + vec2( e, 0.0 ) ) ) * 0.13 - e * ${LEAN.x}, e, ( h - lap( vAt.xz + vec2( 0.0, e ) ) ) * 0.13 - e * ${LEAN.z} ) );
          float glance = 0.03 + 0.97 * pow( 1.0 - abs( dot( way, n ) ), 5.0 ); vec3 back = reflect( way, n ), seen = vec3( 0.009, 0.0092, 0.0078 );
          // What is left of the glass, a long way up, and the weather on the other side of it
          if ( back.y > 0.05 && vAt.y > 6.0 ) { vec3 roof = vAt + back * ( ( 23.0 - vAt.y ) / back.y ) - vec3( ${LINER.x.toFixed(1)}, 0.0, ${(LINER.z + DOME.z).toFixed(1)} ); float r = length( roof.xz ), spoke = smoothstep( 0.0, 0.05, abs( fract( atan( roof.x, roof.z ) / 6.2832 * 16.0 + 0.5 ) - 0.5 ) * r * 0.39 ), hoop = smoothstep( 0.0, 0.12, abs( fract( r / 1.6 ) - 0.5 ) ); seen += ( stormSky( normalize( back ), 0.0 ) * 2.4 + vec3( 0.03, 0.035, 0.042 ) ) * smoothstep( ${(DOME.r + 0.1).toFixed(1)}, ${(DOME.r - 0.2).toFixed(1)}, r ) * ( 0.25 + 0.75 * spoke * hoop ); }
          for ( int i = 0; i < ${near.length}; i ++ ) { vec3 to = uLamp[i] - vAt; float far = length( to ), on = max( 0.0, dot( back, to / far ) ); seen += uLit[i] * ( pow( on, 380.0 ) * 15.0 + pow( on, 22.0 ) * 0.34 ) / ( 1.0 + far * far * 0.03 ); }
          // Plaster dust, soot, and things that used to be curtains
          float scum = smoothstep( 0.52, 0.78, texture2D( uCloud, vAt.xz * 0.083 + vec2( uTime * 0.002, 0.0 ) ).r + 0.25 * texture2D( uCloud, vAt.xz * 0.9 ).r - 0.12 ) * ( 1.0 - pour );
          vec3 murk = mix( vec3( 0.0062, 0.0088, 0.0068 ), vec3( 0.0195, 0.0185, 0.0145 ), scum ) + vec3( 0.03 ) * pour * smoothstep( 0.35, 0.7, texture2D( uCloud, vAt.xz * vec2( 2.2, 0.5 ) - vec2( 0.0, uTime * 1.1 ) ).r );
          murk *= 1.0 + 7.0 * uFlash * step( 6.0, vAt.y );
          gl_FragColor = vec4( murk + seen * ( glance + 0.04 ) * ( 1.0 - 0.6 * scum ), clamp( 0.7 + glance + scum * 0.22, 0.0, 0.97 ) );
          // From below, a cold blue skin with whatever is floating on it black against that
          if ( cameraPosition.y < vAt.y ) gl_FragColor = vec4( mix( vec3( 0.022, 0.056, 0.085 ) * ( 0.6 + 1.8 * pow( abs( way.y ), 3.0 ) ) * ( 0.6 + 0.6 * h ) * ( vAt.y > 6.0 ? 1.0 : 0.5 ), vec3( 0.004, 0.006, 0.007 ), scum ) * ( 1.0 + 4.0 * uFlash * step( 6.0, vAt.y ) ), 0.9 );
          gl_FragColor.rgb = groundFog( gl_FragColor.rgb, vAt, vec3( 0.0 ) );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })
    return { shape, material }
  }, [])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  return <mesh geometry={shape} material={material} position={AT} raycast={nothing} renderOrder={4} />
}

/** Things that never stop moving: water coming down eight metres into the stokehold, and steam getting out of what is left of the pipes */
const LEAKS = [[-3.4, 5.6, 25.2, 0.5], [3.1, 6.1, 18.2, -0.4], [-9, 7.4, 33.5, 0.9], [8.9, 5.2, 27.4, -0.9], [-1.6, 2.4, 41.6, 0.2], [5.2, 6.4, 32.8, 0.3]] as const
function Falls() {
  const made = useMemo(() => {
    readyClouds()
    const sheet = new PlaneGeometry(1.76, 1, 6, 14), uniforms = { uTime: breath.time, uCloud: breath.cloud }, pour = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms,
      vertexShader: `varying vec2 vUv; varying vec3 vAt; uniform float uTime; void main() { vUv = uv; float down = 1.0 - uv.y, d = down * 8.0; vec3 p = vec3( position.x * ( 1.0 - 0.22 * down ) + d * ${LEAN.x} + sin( uTime * 5.0 + d * 1.3 ) * 0.03 * down, 8.03 - d, 14.05 + 0.9 * sqrt( down ) + d * ${LEAN.z} ); vec4 w = modelMatrix * vec4( p, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vAt; uniform float uTime; uniform sampler2D uCloud; void main() { float down = 1.0 - vUv.y, fast = sqrt( down + 0.02 ) * 1.9 - uTime * 1.25, a = texture2D( uCloud, vec2( vUv.x * 0.75, fast * 0.42 ) ).r, b = texture2D( uCloud, vec2( vUv.x * 2.6 + 0.3, fast * 0.9 ) ).r, side = smoothstep( 0.0, 0.14, vUv.x ) * smoothstep( 1.0, 0.86, vUv.x ), o = side * smoothstep( 0.24 + down * 0.28, 0.86, a * 0.6 + b * 0.55 ); gl_FragColor = vec4( vec3( 0.14, 0.15, 0.14 ) * ( 0.5 + b ), o * 0.62 ); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })
    const puffs = 14, plane = new PlaneGeometry(1, 1), many = new InstancedBufferGeometry(), at = new Float32Array(LEAKS.length * puffs * 4), way = new Float32Array(LEAKS.length * puffs * 2); many.index = plane.index; many.setAttribute('position', plane.getAttribute('position')); many.setAttribute('uv', plane.getAttribute('uv')); many.instanceCount = LEAKS.length * puffs
    LEAKS.forEach(([x, y, z, out], i) => { for (let k = 0; k < puffs; k++) { at.set([x, y, z, k / puffs], (i * puffs + k) * 4); way.set([out, i * 1.7], (i * puffs + k) * 2) } }); many.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); many.setAttribute('aWay', new InstancedBufferAttribute(way, 2))
    const soft = softSheet(), steam = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uniforms, uMap: { value: soft } },
      vertexShader: /* glsl */`attribute vec4 aAt; attribute vec2 aWay; varying vec2 vUv; varying float vA; uniform float uTime;
        void main() { float gust = 0.35 + 0.65 * smoothstep( -0.3, 0.6, sin( uTime * 0.7 + aWay.y * 2.0 ) + 0.5 * sin( uTime * 1.9 + aWay.y ) ), t = fract( aAt.w + uTime * 0.62 ), s = 0.12 + t * 1.15; vec3 p = ( modelMatrix * vec4( aAt.xyz + vec3( aWay.x * 2.2 * t, 0.25 * t + 0.95 * t * t, sin( aAt.w * 40.0 ) * 0.2 * t ), 1.0 ) ).xyz; float a = aAt.w * 30.0 + t; vec2 q = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * position.xy; vec4 v = viewMatrix * vec4( p, 1.0 ); v.xy += q * s; vUv = uv; vA = gust * ( 1.0 - t ) * ( 1.0 - t ) * smoothstep( 0.0, 0.06, t ) * smoothstep( 0.4, 1.4, - v.z ); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vA; void main() { gl_FragColor = vec4( vec3( 0.36, 0.35, 0.32 ), texture2D( uMap, vUv ).a * vA * 0.42 ); }' })
    return { sheet, pour, many, steam, soft }
  }, [])
  useEffect(() => () => { made.sheet.dispose(); made.pour.dispose(); made.many.dispose(); made.steam.dispose(); made.soft.dispose() }, [made])
  const root = useRef<Group>(null), eye = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => { camera.getWorldPosition(eye); if (root.current) root.current.visible = eye.y < 14 && eye.z > LINER.z + 6 })
  return <group ref={root} position={AT}><mesh geometry={made.sheet} material={made.pour} raycast={nothing} frustumCulled={false} renderOrder={5} /><mesh geometry={made.many} material={made.steam} raycast={nothing} frustumCulled={false} renderOrder={7} /></group>
}

/** Glass: what is still in the skylight, the windows and the portholes, all of it salted over */
function Panes() {
  const made = useMemo(() => {
    readyClouds()
    const r = dice(1912), at: number[] = [], uv: number[] = [], index: number[] = [], tri = (points: readonly (readonly [number, number, number])[], u: number, v: number) => { const n = at.length / 3; points.forEach(([x, y, z], i) => { at.push(x, y, z); uv.push(u + (i % 2) * 0.4, v + (i > 1 ? 0.4 : 0)) }); for (let i = 1; i < points.length - 1; i++) index.push(n, n + i, n + i + 1) }
    // The skylight: a pane to every gap in the iron, most of them bitten, some of them gone
    const { ribs, rings } = DOME, round = (a: number, up: number): [number, number, number] => { const p = onDome(a, up); return [p.x, p.y, p.z] }
    for (let i = 0; i < ribs; i++) for (let k = 0; k < rings; k++) {
      const a0 = i / ribs * Math.PI * 2 + 0.008, a1 = (i + 1) / ribs * Math.PI * 2 - 0.008, u0 = 0.02 + k / rings * 0.88, u1 = (k + 1) / rings * 0.88, torn = Math.min(TORN.get(i) ?? 1, TORN.get((i + 1) % ribs) ?? 1)
      if (u1 > torn || r() < 0.3) continue
      const bite = r()
      if (bite < 0.45) tri([round(a0, u0), round(a1, u0), round(a1, u1), round(a0, u1)], r(), r())
      // Teeth left standing in the putty
      else { const teeth = 2 + Math.floor(r() * 3); for (let t = 0; t < teeth; t++) { const side = Math.floor(r() * 3), c = r() * 0.7, w = 0.2 + r() * 0.3, deep = 0.25 + r() * 0.6, m = (p: number, q: number) => round(a0 + (a1 - a0) * Math.min(1, Math.max(0, p)), u0 + (u1 - u0) * Math.min(1, Math.max(0, q))); tri(side === 0 ? [m(c, 0), m(c + w, 0), m(c + w * r(), deep)] : side === 1 ? [m(0, c), m(0, c + w), m(deep, c + w * r())] : [m(1, c), m(1, c + w), m(1 - deep, c + w * r())], r(), r()) } }
    }
    // The windows: two sashes each, and a slower way of breaking
    for (const h of HOLES) if (h.kind === 'window') for (const s of [-1, 1]) {
      if (r() < 0.25) continue
      const put = (u: number, v: number): [number, number, number] => { const a = s * h.half / 2 + (u - 0.5) * (h.half - 0.08), y = h.y + 0.06 + v * (h.tall - 0.12); return h.across === 'x' ? [h.x, y, h.z + a] : [h.x + a, y, h.z] }
      if (r() < 0.45) tri([put(0, 0), put(1, 0), put(1, 1), put(0, 1)], r(), r())
      else for (let t = 0; t < 5; t++) { const side = Math.floor(r() * 4), c = r() * 0.7, w = 0.18 + r() * 0.35, deep = 0.14 + r() * 0.4, m = c + w * r(); tri(side === 0 ? [put(c, 0), put(c + w, 0), put(m, deep)] : side === 1 ? [put(c, 1), put(c + w, 1), put(m, 1 - deep)] : side === 2 ? [put(0, c), put(0, c + w), put(deep, m)] : [put(1, c), put(1, c + w), put(1 - deep, m)], r(), r()) }
    }
    for (const p of PORTHOLES) { if (r() < 0.12) continue; const x = p.s * 9.57; tri(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [x, p.y + Math.cos(a) * 0.205, p.z + Math.sin(a) * 0.205] as const }), r(), r()) }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals()
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: skyWith(),
      vertexShader: 'varying vec3 vAt, vNor; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; vNor = normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`varying vec3 vAt, vNor; varying vec2 vUv; ${groundFog('liner')} ${STORM_SKY}
        void main() { vec3 way = normalize( vAt - cameraPosition ), n = normalize( vNor ); float glance = pow( 1.0 - abs( dot( way, n ) ), 4.0 ), salt = smoothstep( 0.3, 0.8, texture2D( uCloud, vUv * 1.3 ).r * 0.7 + texture2D( uCloud, vUv * 4.1 ).r * 0.4 );
          vec3 back = reflect( way, n ), colour = vec3( 0.022, 0.026, 0.027 ) * ( 0.4 + salt ) + stormSky( normalize( vec3( back.x, abs( back.y ), back.z ) ), 0.0 ) * glance + vec3( 0.5, 0.58, 0.68 ) * uFlash * ( 0.12 + 0.55 * salt );
          gl_FragColor = vec4( groundFog( colour, vAt, vec3( 0.0 ) ), 0.12 + 0.42 * salt + 0.4 * glance );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })
    return { shape, material }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} position={AT} raycast={nothing} renderOrder={6} />
}

/** What light there is up there, coming down four decks through the hole in the roof */
const BEAMS: Shaft[] = [[-2.6, -1.8, 1.7, 0.1], [-1.1, 1.4, 1.4, 0.075], [0.4, -3.2, 2, 0.1], [1.4, 0.3, 1.2, 0.07], [2.8, 2.4, 1.8, 0.085], [-3.4, 1.9, 1.3, 0.06], [0.2, 4, 1.6, 0.07]].map(([x, z, wide, power]) => ({ from: [LINER.x + x, DOME.foot + 1.6, LINER.z + DOME.z + z], way: LINER_BEAM, long: 14.5, wide, power }))
const MIST: Card[] = (() => {
  const r = dice(1115), out: Card[] = [], put = (x: number, y: number, z: number, wide: number, tall: number, power: number, colour: string, flat = false) => out.push({ at: [LINER.x + x, y, LINER.z + z], wide, tall, power, colour, flat })
  // Lying on the water in the stokehold, up between the boilers, and over the bottom steps
  for (let i = 0; i < 26; i++) put((r() - 0.5) * 14, 0.7 + r() * 1.1, 17 + r() * 22, 5 + r() * 3, 5 + r() * 3, 0.26, i % 3 ? '#33352f' : '#46453b', true)
  for (let i = 0; i < 16; i++) put((r() - 0.5) * 12, 2 + r() * 7, 17 + r() * 22, 5 + r() * 3, 3.4 + r() * 2, 0.1 + r() * 0.07, '#48463c')
  for (let i = 0; i < 12; i++) put((r() - 0.5) * 10, 9.3 + r() * 0.5, -5 + r() * 13, 4 + r() * 2.4, 4 + r() * 2.4, 0.2, '#3f463f', true)
  for (let i = 0; i < 8; i++) put((r() - 0.5) * 7, 8.7 + r() * 0.6, -21 + r() * 11, 4.4, 4.4, 0.18, '#3b443d', true)
  for (let i = 0; i < 7; i++) put((r() - 0.5) * 6, 13 + r() * 8, DOME.z + (r() - 0.5) * 6, 5, 4, 0.07, '#56606a')
  return out
})()

/** Sends every shader to the graphics card while nobody is watching, so the first look round is not a slideshow */
const ready = (gl: WebGLRenderer, root: Group, camera: Parameters<WebGLRenderer['compile']>[1]) => { try { gl.compile(root, camera) } catch { /* It will just have to happen later */ } }

/** THE SUNKEN LINER. Not quite sunk. Only drawn while somebody is aboard. */
export function Liner({ muted = false }: { muted?: boolean }) {
  const soft = useMemo(softSheet, []), root = useRef<Group>(null), eye = useMemo(() => new Vector3(), []), below = useRef<Group>(null), above = useRef<Group>(null), gl = useThree(s => s.gl), camera = useThree(s => s.camera), [warm, setWarm] = useState(false)
  useEffect(() => () => soft.dispose(), [soft])
  useEffect(() => { const gentle = window.matchMedia('(prefers-reduced-motion: reduce)'), tell = () => { storm.gentle = gentle.matches }; tell(); gentle.addEventListener('change', tell); return () => { gentle.removeEventListener('change', tell); calm() } }, [])
  useEffect(() => { if (warm) return; const wait = setTimeout(() => { if (root.current) ready(gl, root.current, camera); setWarm(true) }, 900); return () => clearTimeout(wait) }, [warm, gl, camera])
  useFrame(({ camera }, delta) => {
    camera.getWorldPosition(eye)
    if (!inLiner(eye.z)) { if (breath.flash.value) calm(); return }
    weather(Math.min(delta, 0.1), eye, muted)
    // Nobody can see the sky from the stokehold
    const zone = linerZone(eye.x, eye.y - 0.4, eye.z, 0.3), shut = !!zone && (zone === 'boiler' || zone === 'trunk' || zone === 'lock' || zone.startsWith('way-') || zone.startsWith('lobby'))
    if (above.current) above.current.visible = !shut || zone === 'trunk'
    if (below.current) below.current.visible = eye.y < DECK.boat + 2
  })
  return <group name="liner" ref={root}>
    <group ref={above}><StormSky /><Ocean /><Bolt /><Rain /></group>
    <Building place="liner" /><Props place="liner" /><Fittings /><Marks /><Panes /><Bulbs lamps={LINER_LAMPS} size={0.045} glow={0.8} /><SmokeBreak {...BREAKS.liner} />
    <group ref={below}><Flood /><Falls /></group>
    <Shafts shafts={BEAMS} colour="#93a5bd" stormy={5} /><Cards cards={MIST} map={soft} add={false} drift /><Dust place="liner" />
  </group>
}
