import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, Mesh, Path, PlaneGeometry, Shape, ShaderMaterial, ShapeGeometry, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from '@/lib/cargoTextures'
import { airWith, groundFog, lightAt, lookLike, readyClouds, scrap, surface } from '@/lib/mallLook'
import type { Lamp } from '@/lib/blocks'
import { softSheet } from '@/lib/mallSheets'
import { BANKS, BASINS, HALL, LAGOON, LIGHTS, PARK, PARK_BEAM, PARK_LAMPS, POOL, TUBS, WATER } from '@/lib/park'
import { parkParts } from '@/lib/parkKit'
import { GLASSHOUSE, RESORT, ROOMS, roomsSeen, SKYLIGHTS, type RoomId } from '@/lib/parkPlan'
import { WINGS } from '@/lib/parkWings'
import { PARK_PLACED, parkMark, parkSheet } from '@/lib/parkSheets'
import { Building, Bulbs, Cards, Dust, NightSky, nothing, Props, Shafts, Traced, type Card, type Shaft } from './MallParts'
import { BREAKS } from '@/lib/breaks'
import { SmokeBreak } from './SmokeBreak'

const AT: [number, number, number] = [PARK.x, 0, PARK.z]
const tone = new Color()
/** Painted on the walls, and on boards wired to the rails */
function Signs() {
  const made = useMemo(() => {
    const quads = PARK_PLACED.map(m => {
      const quad = new PlaneGeometry(m.wide, m.tall, 3, 1), at = quad.getAttribute('position'), uv = quad.getAttribute('uv'), nor = quad.getAttribute('normal'), tint = new Float32Array(at.count * 3), [u0, u1, v0, v1] = parkMark(m.id), a = m.deg * Math.PI / 180, nx = Math.sin(a), nz = Math.cos(a), c = Math.cos(m.askew ?? 0), s = Math.sin(m.askew ?? 0)
      for (let i = 0; i < at.count; i++) {
        const u = at.getX(i) * c - at.getY(i) * s, v = at.getX(i) * s + at.getY(i) * c, x = m.x + nz * u - (m.lie ? nx * v : 0), y = m.y + (m.lie ? 0 : v), z = m.z - nx * u - (m.lie ? nz * v : 0)
        uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); at.setXYZ(i, x + PARK.x, y, z + PARK.z); nor.setXYZ(i, m.lie ? 0 : nx, m.lie ? 1 : 0, m.lie ? 0 : nz)
        lightAt(x + nx * 0.8 + PARK.x, Math.max(0.8, y - 0.3), z + nz * 0.8 + PARK.z, tone, 7).toArray(tint, i * 3)
      }
      quad.setAttribute('color', new BufferAttribute(tint, 3)); return quad
    }), shape = mergeGeometries(quads), map = parkSheet()
    quads.forEach(q => q.dispose())
    return { shape, map, material: lookLike({ kind: 'kept', place: 'park', map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.9 }) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.map.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} raycast={nothing} renderOrder={2} />
}

type Line = readonly (readonly [number, number])[]
type Flow = (x: number, z: number) => readonly [number, number]
/** Water knows which way it is going, and how much it slops about */
function flowing(shape: BufferGeometry, flow: Flow, still: number) { const at = shape.getAttribute('position'), way = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) way.set([...flow(at.getX(i), at.getZ(i)), still], i * 3); shape.setAttribute('aFlow', new BufferAttribute(way, 3)); shape.deleteAttribute('uv'); shape.deleteAttribute('normal'); return shape }
/** Everything inside a line, lying flat */
const sheetOf = (line: Line) => { const shape = new Shape(); line.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)); const flat = new ShapeGeometry(shape); flat.rotateX(-Math.PI / 2); return flat }
/** Everything between two lines that go round, for a river */
function strip(outer: Line, inner: Line) {
  // The river is a strip, so every bit of it knows which way it is going
  const n = outer.length, across = 4, at: number[] = [], way: number[] = [], index: number[] = []
  for (let i = 0; i <= n; i++) { const a = outer[i % n], b = inner[i % n], c = outer[(i + 1) % n], d = inner[(i + 1) % n], dx = c[0] + d[0] - a[0] - b[0], dz = c[1] + d[1] - a[1] - b[1], l = Math.hypot(dx, dz); for (let j = 0; j <= across; j++) { const t = j / across, k = 1 - (t * 2 - 1) ** 2 * 0.6; at.push(a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t); way.push(dx / l * k, dz / l * k, 0) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; index.push(a, a + 1, b, a + 1, b + 1, b) }
  const river = new BufferGeometry(); river.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); river.setAttribute('aFlow', new BufferAttribute(Float32Array.from(way), 3)); river.setIndex(index); return river
}
/** `lamps` are the ones that shine in it, a dozen at the most. `shut` is for water with nothing over it but a ceiling. */
function wetWith(lamps: readonly Lamp[], shut: boolean) {
  readyClouds()
  const near = [...lamps].sort((a, b) => b.power - a.power).slice(0, 12); while (near.length < 12) near.push({ ...PARK_LAMPS[0], power: 0 })
  return new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...airWith(), uLamp: { value: near.map(l => new Vector3(l.x, l.y, l.z)) }, uLit: { value: near.map(l => { const c = new Color(l.colour).multiplyScalar(l.power * 0.16); return new Vector3(c.r, c.g, c.b) }) }, uMoon: { value: PARK_BEAM.clone().negate() }, uDome: { value: new Vector3(PARK.x, HALL.dome.foot, PARK.z + HALL.dome.z) }, uHall: { value: new Vector3(HALL.dome.r, PARK.z + HALL.z1, PARK.z + HALL.z0) }, uShut: { value: shut ? 1 : 0 } },
    vertexShader: /* glsl */`attribute vec3 aFlow; varying vec3 vAt, vFlow; uniform float uTime; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; vFlow = aFlow; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`varying vec3 vAt, vFlow; uniform vec3 uLamp[${near.length}]; uniform vec3 uLit[${near.length}]; uniform vec3 uMoon, uDome; uniform vec3 uHall; uniform float uShut;
      ${groundFog('park')}
      // Carried along for a while, then let go and picked up again further back, twice over so nobody sees it happen
      float drift( vec2 p, vec2 flow, float scale ) { float t = uTime * 0.16, a = fract( t ), b = fract( t + 0.5 ); float x = texture2D( uCloud, ( p - flow * ( a - 0.5 ) * 7.0 ) * scale + 0.37 * floor( t ) ).r, y = texture2D( uCloud, ( p - flow * ( b - 0.5 ) * 7.0 ) * scale + 0.71 * floor( t + 0.5 ) ).r; return mix( x, y, abs( a * 2.0 - 1.0 ) ); }
      float lap( vec2 p ) { return drift( p, vFlow.xy, 0.24 ) + 0.5 * texture2D( uCloud, p * 0.71 - vFlow.xy * uTime * 0.35 + vec2( uTime * 0.012, - uTime * 0.016 ) ).r + vFlow.z * 0.55 * sin( p.y * 1.15 - uTime * 0.9 + sin( p.x * 0.31 ) * 1.4 ); }
      void main() {
        vec3 way = normalize( vAt - cameraPosition ); float e = 0.06, h = lap( vAt.xz ), under = step( cameraPosition.y, vAt.y ), hall = step( vAt.z, uHall.y ) * step( uHall.z, vAt.z ) * step( abs( vAt.x - uDome.x ), 21.4 );
        vec3 n = normalize( vec3( ( h - lap( vAt.xz + vec2( e, 0.0 ) ) ) * 0.13, e, ( h - lap( vAt.xz + vec2( 0.0, e ) ) ) * 0.13 ) );
        float glance = 0.025 + 0.975 * pow( 1.0 - abs( dot( way, n ) ), 5.0 ); vec3 back = reflect( way, n ); back.y = abs( back.y );
        vec3 night = mix( vec3( 0.02, 0.027, 0.04 ), vec3( 0.008, 0.012, 0.024 ), smoothstep( 0.0, 0.7, back.y ) ) * 1.7, seen = night;
        // Under a roof it is only the sky through the hole in it
        vec2 up = ( vAt + back * ( ( uDome.y - vAt.y ) / max( back.y, 0.03 ) ) - uDome ).xz; float hole = smoothstep( uHall.x + 0.4, uHall.x - 0.4, length( up ) ); seen = mix( seen, mix( vec3( 0.006, 0.0075, 0.0072 ), night * 1.7, hole ), hall ); seen = mix( seen, vec3( 0.006, 0.0075, 0.0072 ) + night * 0.4 * smoothstep( 0.55, 0.9, back.y ), uShut );
        seen += vec3( 0.72, 0.84, 1.0 ) * ( pow( max( 0.0, dot( back, uMoon ) ), 190.0 ) * 1.3 + pow( max( 0.0, dot( back, uMoon ) ), 14.0 ) * 0.035 ) * mix( 1.0, hole, hall ) * ( 1.0 - uShut * 0.9 );
        for ( int i = 0; i < ${near.length}; i ++ ) { vec3 to = uLamp[i] - vAt; float far = length( to ), on = max( 0.0, dot( back, to / far ) ); seen += uLit[i] * ( pow( on, 300.0 ) * 13.0 + pow( on, 20.0 ) * 0.3 ) / ( 1.0 + far * far * 0.022 ); }
        // Weed in rafts, with holes in them, and single leaves between
        float raft = smoothstep( 0.55, 0.64, drift( vAt.xz, vFlow.xy, 0.075 ) + 0.24 * drift( vAt.xz + 3.0, vFlow.xy, 0.5 ) - 0.1 ), leaf = smoothstep( 0.76, 0.8, drift( vAt.xz + 9.0, vFlow.xy, 1.35 ) ), grain = texture2D( uCloud, vAt.xz * 2.7 - vFlow.xy * uTime * 0.2 ).r;
        float light = mix( 1.0, 0.35 + 0.75 * smoothstep( 16.0, 5.0, length( vAt.xz - uDome.xz + vec2( 5.0, 4.0 ) ) ), hall ) * ( 1.0 - 0.35 * uShut );
        vec3 murk = vec3( 0.0065, 0.0155, 0.0105 ) * light, weed = mix( vec3( 0.014, 0.026, 0.0085 ), vec3( 0.034, 0.05, 0.016 ), grain ) * light, dead = vec3( 0.03, 0.02, 0.01 ) * light;
        float cover = raft * 0.92; vec3 colour = mix( murk + seen * ( glance + 0.035 ), weed + seen * 0.012, cover ); colour = mix( colour, dead + seen * 0.02, leaf * ( 1.0 - cover ) * 0.85 );
        float solid = clamp( 0.82 + glance + cover * 0.2 + leaf * 0.2, 0.0, 0.985 );
        // From below it is a bright skin with the weed black against it
        if ( under > 0.5 ) { colour = mix( vec3( 0.04, 0.085, 0.075 ) * light * ( 0.6 + 1.5 * pow( abs( way.y ), 3.0 ) ) * ( 0.7 + 0.6 * h ), vec3( 0.003, 0.007, 0.004 ), max( cover, leaf ) ); solid = 0.9; }
        gl_FragColor = vec4( groundFog( colour, vAt, vec3( 0.0 ) ), solid );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })
}
/** Green, and it has been for years. Weed and leaves on top of it, going round and round. */
function Water() {
  const made = useMemo(() => {
    readyClouds()
    const pieces: BufferGeometry[] = [], add = (shape: BufferGeometry, flow: Flow, still: number) => { pieces.push(flowing(shape, flow, still)) }
    pieces.push(strip(BANKS.outer, BANKS.inner))
    for (const b of [...BASINS, ...TUBS]) add(sheetOf(Array.from({ length: 32 }, (_, i): [number, number] => [b.x + Math.sin(i / 16 * Math.PI) * b.r, b.z + Math.cos(i / 16 * Math.PI) * b.r])), () => [0.03, 0.02], 0.3)
    add(sheetOf(LAGOON.line), (x, z) => [(z - 1) * 0.02, (49.4 - x) * 0.03], 0.35); add(sheetOf(POOL), () => [0, 0.05], 1)
    const shape = mergeGeometries(pieces); pieces.forEach(p => p.dispose())
    return { shape, material: wetWith(PARK_LAMPS.filter(l => !l.flicker && Math.abs(l.z - PARK.z) < 60 && l.y < 9 && l.x > PARK.x + PARK.west && l.x < PARK.x + PARK.east), false) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} position={[PARK.x, WATER, PARK.z]} raycast={nothing} renderOrder={4} />
}

/** And everywhere else there is any: one sheet of it to a room, drawn when somebody can see into that room */
function WingWater() {
  const root = useMemo(() => {
    const group = new Group()
    for (const room of new Set(WINGS.waters.map(w => w.room))) {
      const mine = WINGS.waters.filter(w => w.room === room), { x0, x1, z0, z1 } = ROOMS[room], shapes = mine.map(w => { const shape = w.inner ? strip(w.line, w.inner) : flowing(sheetOf(w.line), () => [0.02, 0.03], w.still); return shape.translate(0, w.level, 0) })
      const mesh = new Mesh(mergeGeometries(shapes), wetWith(WINGS.lamps.filter(l => !l.flicker && l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1).map(l => ({ ...l, x: l.x + PARK.x, z: l.z + PARK.z })), true)); shapes.forEach(g => g.dispose())
      mesh.userData.rooms = [room]; mesh.raycast = nothing; mesh.renderOrder = 4; mesh.name = 'water'; group.add(mesh)
    }
    return group
  }, [])
  useEffect(() => () => scrap(root), [root])
  return <primitive object={root} position={AT} />
}
/** Leaves out every room that nobody could see into from where they are. It has to be asked often enough that nobody gets through a door before the other side of it is there. */
function Rooms({ children }: { children: ReactNode }) {
  const root = useRef<Group>(null), wait = useRef(0), eye = useMemo(() => new Vector3(), []), way = useMemo(() => new Vector3(), []), open = useMemo(() => new Set<RoomId>(), [])
  // Everything behind every door is got ready while it loads, so that nobody waits on a threshold for a room to work out what it looks like
  const { gl, camera: lens, scene } = useThree(); useEffect(() => { if (root.current) gl.compile(root.current.parent ?? root.current, lens, scene) }, [gl, lens, scene])
  useFrame(({ camera }, delta) => {
    if (!root.current || (wait.current -= delta) > 0) return
    // Looking straight up or down, any of them could be in the corner of an eye
    wait.current = 0.07; camera.getWorldPosition(eye); camera.getWorldDirection(way); roomsSeen(eye.x - PARK.x, eye.z - PARK.z, open, Math.hypot(way.x, way.z) > 0.6 ? Math.atan2(way.x, -way.z) : undefined)
    root.current.traverse(o => { const rooms = o.userData.rooms as readonly RoomId[] | undefined; if (rooms) o.visible = rooms.some(id => open.has(id)) })
  })
  return <group ref={root}>{children}</group>
}

/** Woods, all the way round, a good way back from the wall. Nobody has cut them since. Most of what is seen of them is through a window. */
function Woods() {
  const made = useMemo(() => {
    const wide = 2048, tall = 256, canvas = document.createElement('canvas'); canvas.width = wide; canvas.height = tall
    const pen = canvas.getContext('2d')!, r = dice(3301); pen.fillStyle = pen.strokeStyle = '#ffffff'; pen.lineCap = 'round'
    const limb = (x: number, y: number, a: number, l: number, w: number, deep: number) => { const bx = x + Math.sin(a) * l, by = y - Math.cos(a) * l; for (const o of [-wide, 0, wide]) { pen.lineWidth = Math.max(0.6, w); pen.beginPath(); pen.moveTo(x + o, y); pen.quadraticCurveTo((x + bx) / 2 + (r() - 0.5) * l * 0.25 + o, (y + by) / 2, bx + o, by); pen.stroke() } if (deep) for (let i = 0; i < 2 + Math.floor(r() * 2); i++) limb(bx, by, a + (r() - 0.5) * 1.5, l * (0.55 + r() * 0.25), w * 0.6, deep - 1) }
    // Undergrowth first, then firs, then things that have died standing up
    for (let x = 0; x < wide; x += 3) { const h = 34 + 20 * Math.sin(x / 91) + 12 * Math.sin(x / 29 + 2) + r() * 22; pen.fillRect(x, tall - h, 4, h) }
    for (let i = 0; i < 120; i++) { const x = r() * wide, h = 70 + r() * 120, w = h * (0.15 + r() * 0.08); for (let k = 0; k < 14; k++) { const t = k / 14, y = tall - h + h * t; for (const o of [-wide, 0, wide]) { pen.beginPath(); pen.moveTo(x + o, y - h * 0.05); pen.lineTo(x + o + w * t * (0.8 + r() * 0.5) + 1, y + h * 0.075 + r() * 3); pen.lineTo(x + o - w * t * (0.8 + r() * 0.5) - 1, y + h * 0.075 + r() * 3); pen.fill() } } }
    for (let i = 0; i < 26; i++) limb(r() * wide, tall, (r() - 0.5) * 0.16, 44 + r() * 46, 4 + r() * 3, 4)
    const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.wrapS = 1000; map.repeat.x = 3; map.anisotropy = 4
    const belt = new CylinderGeometry(104, 104, 26, 60, 1, true), glow = new CylinderGeometry(108, 108, 56, 40, 6, true), shine = new Float32Array(glow.getAttribute('position').count * 4)
    // What a town a long way off does to the bottom of the sky, more to one side than the other
    { const at = glow.getAttribute('position'); for (let i = 0; i < at.count; i++) { const up = Math.max(0, (at.getY(i) + 28) / 56), a = Math.atan2(at.getX(i), at.getZ(i)), k = 0.75 + 0.35 * Math.cos(a - 2.3); shine.set([0.034 * k + 0.012, 0.043 * k + 0.014, 0.058 * k + 0.016, (1 - up) ** 1.5], i * 4) } glow.setAttribute('color', new BufferAttribute(shine, 4)) }
    // Whatever the ground is like out there, past the end of the paving
    const out = new Shape().absarc(0, 0, 230, 0, Math.PI * 2, false), hole = new Path(), { west, east, north, south } = RESORT; for (const [i, [x, z]] of ([[west, south], [east, south], [east, north], [west, north]] as const).entries()) if (i) hole.lineTo(x, -z); else hole.moveTo(x, -z); out.holes.push(hole)
    const floor = new ShapeGeometry(out, 40); floor.rotateX(-Math.PI / 2); const at = floor.getAttribute('position'), uv = floor.getAttribute('uv'), tint = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { uv.setXY(i, at.getX(i) / 3, at.getZ(i) / 3); tint.set([0.02, 0.028, 0.038], i * 3) } floor.setAttribute('color', new BufferAttribute(tint, 3))
    return { map, belt, glow, floor, soil: surface('screed', 'kept', 'park', { vertexColors: true, color: '#5a5f48' }) }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.belt.dispose(); made.glow.dispose(); made.floor.dispose(); made.soil.dispose() }, [made])
  // Too far off to get any nearer to, however far across the building anybody walks
  const far = useRef<Group>(null), eye = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => { camera.getWorldPosition(eye); far.current?.position.set(eye.x, 0, eye.z) })
  return <><group ref={far} position={AT}><mesh geometry={made.glow} position={[0, 27, 0]} raycast={nothing} renderOrder={-18.5}><meshBasicMaterial vertexColors transparent side={BackSide} depthWrite={false} fog={false} /></mesh><mesh geometry={made.belt} position={[0, 11, 0]} raycast={nothing} renderOrder={-18}><meshBasicMaterial map={made.map} color="#04070a" transparent side={BackSide} depthWrite={false} fog={false} /></mesh></group><mesh geometry={made.floor} material={made.soil} position={[PARK.x, -0.05, PARK.z]} raycast={nothing} /></>
}

/** The moon, through the hole in the dome */
const BEAMS: Shaft[] = [[-4.6, -5.4, 2.2, 0.07], [-1.6, -7.2, 1.7, 0.06], [1.2, -3.4, 2.6, 0.085], [4, -6.4, 1.6, 0.05], [5.8, -1.2, 2.2, 0.07], [2.2, 2, 1.8, 0.065], [7.4, 3.4, 2, 0.055]].map(([x, z, wide, power]) => ({ from: [PARK.x + x + 5, HALL.dome.foot + 5, PARK.z + HALL.dome.z + z + 5], way: PARK_BEAM, long: 17, wide, power: power * 1.7 }))
/** And in at the long lights over everything else */
const FALLS: Shaft[] = [[0, -6, 2.6], [0, 13, 2], [0, 34, 3], [1, -10, 2.4], [1, 5, 3], [1, 21, 2.2], [1, 42, 3], [2, -4, 3], [2, 11, 2.4], [2, 27, 2.8], [3, -2, 3], [3, 14, 2.4], [3, 32, 3], [3, 48, 2.4]].map(([k, z, wide], i) => ({ from: [PARK.x + LIGHTS.at[k] + 1.6, PARK.roof + 2, PARK.z + z + 1.3], way: PARK_BEAM, long: 29, wide, power: 0.05 + i % 3 * 0.016 }))
/** Lying about on the floor, and thicker over the water */
const MIST: Card[] = (() => {
  const r = dice(4417), out: Card[] = [], colour = (i: number) => i % 3 ? '#46535c' : '#5a6974'
  for (let i = 0; i < 40; i++) { const s = 8 + r() * 6; out.push({ at: [PARK.x + PARK.west + 5 + r() * 92, 0.2 + r() * 0.5, PARK.z - 25 + r() * 80], wide: s, tall: s, flat: true, colour: colour(i), power: 0.16 + r() * 0.08 }) }
  LAGOON.line.forEach(([x, z], i) => { if (i % 4 === 0) out.push({ at: [PARK.x + 49.4 + (x - 49.4) * 0.5, 0.02 + r() * 0.3, PARK.z + 1 + (z - 1) * 0.55], wide: 7, tall: 7, flat: true, colour: colour(i), power: 0.26 }) })
  BANKS.outer.forEach(([x, z], i) => { if (i % 4) return; const [a, b] = BANKS.inner[i]; out.push({ at: [PARK.x + (x + a) / 2, 0.02 + r() * 0.3, PARK.z + (z + b) / 2], wide: 6.4, tall: 6.4, flat: true, colour: colour(i), power: 0.32 }) })
  for (let i = 0; i < 16; i++) { const s = 6 + r() * 4; out.push({ at: [PARK.x - 13 + r() * 26, 0.05 + r() * 0.5, PARK.z - 54 + r() * 22], wide: s, tall: s, flat: true, colour: '#41524f', power: 0.24 }) }
  for (let i = 0; i < 12; i++) out.push({ at: [PARK.x - 34 + r() * 68, 1.1 + r() * 1.4, PARK.z - 24 + r() * 60], wide: 9 + r() * 5, tall: 3 + r() * 1.6, colour: '#50606b', power: 0.07 + r() * 0.04 })
  return out
})()

/** THE ABANDONED WATERPARK. Only drawn while somebody is in it. */
export function Park() {
  const soft = useMemo(softSheet, [])
  useEffect(() => () => soft.dispose(), [soft])
  return <group name="park">
    <NightSky place="park" /><Woods /><Rooms><Building place="park" /><Traced from={parkParts} place="park" at={AT} /><WingWater /></Rooms><Props place="park" sheet="mall" /><Props place="park" sheet="beach" /><Props place="park" sheet="silo" /><Signs /><Bulbs lamps={PARK_LAMPS} /><Water />
    <Shafts shafts={BEAMS} colour="#a9bfe2" /><Shafts shafts={FALLS} colour="#a9bfe2" /><Cards cards={MIST} map={soft} add={false} drift /><Dust place="park" /><SmokeBreak {...BREAKS.park} />
  </group>
}
