import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AdditiveBlending, BatchedMesh, Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, FileLoader, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, NormalBlending, PlaneGeometry, PointLight, ShaderMaterial, Sphere, SphereGeometry, Texture, Vector3, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { propBox, propMatrix, sizeOf, standing, type Block, type Bore, type Lamp, type Plane, type Sheet, type Skin } from '@/lib/blocks'
import { dice } from '@/lib/cargoTextures'
import { cornerLight } from '@/lib/cornerLight'
import { flashAt, flashOn } from '@/lib/mallLook'
import { ARCADE_LAMPS } from '@/lib/arcade'
import { FLOORS, PARK, PARK_LAMPS, parkBlocks, parkPlanes, parkZone } from '@/lib/park'
import { ROOMS, roomAt, roomsSeen, type RoomId } from '@/lib/parkPlan'
import { LINER, LINER_LAMPS, linerBlocks, linerPlanes, linerZone, outdoors } from '@/lib/liner'
import { HALL, isWaiting, LAMPS, MALL, mallBlocks, mallPlanes, OPENINGS, shopAt, WAITING, waitingBlocks, waitingPlanes } from '@/lib/mall'
import { faceShape, layFaces, SHEETS } from '@/lib/mallFaces'
import { lookOut, newView, propSeen } from '@/lib/mallView'
import { beamOf, breath, EXPOSURE, FLASH, lightAt, lookLike, picture, placeAt, propLight, propsOf, scrap, surface, type Place, type Surface } from '@/lib/mallLook'
import { lampLevel, moonSheet, softSheet } from '@/lib/mallSheets'
import { SILO, SILO_LAMPS, siloBlocks, siloBores, siloPlanes, siloZone } from '@/lib/silo'

/** What the mall, the silo and the beach shop are all drawn with */
export const nothing = () => {}
export const MODELS: Record<Sheet, string> = { mall: '/models/mall-props.glb', beach: '/models/beach-props.glb', silo: '/models/silo-props.glb', liner: '/models/liner-props.glb' }
const BUILDINGS: Record<Place, readonly [readonly Block[], readonly Plane[], readonly Bore[]]> = { mall: [mallBlocks, mallPlanes, []], beach: [waitingBlocks, waitingPlanes, []], silo: [siloBlocks, siloPlanes, siloBores], liner: [linerBlocks, linerPlanes, []], park: [parkBlocks, parkPlanes, []], /** Puts itself together: src/components/Arcade.tsx */ arcade: [[], [], []], manor: [[], [], []], warzone: [[], [], []], laboratory: [[], [], []], stripmall: [[], [], []], wildwest: [[], [], []], sandbox: [[], [], []] }

/** Which room at the waterpark a piece of wall is in: whichever one it faces. Whatever is over the top of all of them, and only seen from high up, is nobody's. */
function roomOf(shape: BufferGeometry): RoomId | 'roofs' {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), v = new Vector3()
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); low.min(v); high.max(v) }
  v.addVectors(low, high).multiplyScalar(0.5); const id = roomAt(v.x + n.getX(0) * 0.3 - PARK.x, v.z + n.getZ(0) * 0.3 - PARK.z)
  return id !== 'old' && id !== 'hall' && low.y > ROOMS[id].high + 0.3 ? 'roofs' : id
}
/** Walls, floors, ceilings, steps: one mesh to each thing they are made of. At the waterpark, one for each room as well. */
export function Building({ place }: { place: Place }) {
  const root = useMemo(() => {
    const group = new Group(), sheet = SHEETS[place], [blocks, planes, bores] = BUILDINGS[place], piles = new Map<string, { skin: Skin; room?: RoomId | 'roofs'; shapes: BufferGeometry[] }>(), skins = new Map<Skin, ReturnType<typeof surface>>(), light = picture(`${place}-light`, false, false), colour = new Color()
    const flash = place === 'liner' ? picture('liner-flash', false, false) : undefined; if (flash) { flash.flipY = false; flash.generateMipmaps = false; flash.minFilter = LinearFilter }
    light.channel = 1; light.flipY = false; light.generateMipmaps = false; light.minFilter = LinearFilter
    for (const face of layFaces(blocks, planes, sheet, bores)) {
      const shape = faceShape(face, sheet), tint = new Float32Array(shape.getAttribute('position').count * 3)
      colour.set(face.tint); for (let i = 0; i < tint.length; i += 3) colour.toArray(tint, i)
      const room = place === 'park' ? roomOf(shape) : undefined, key = `${room ?? ''} ${face.skin}`, pile = piles.get(key)
      shape.setAttribute('color', new BufferAttribute(tint, 3)); if (pile) pile.shapes.push(shape); else piles.set(key, { skin: face.skin, room, shapes: [shape] })
    }
    for (const { skin, room, shapes } of piles.values()) { if (!skins.has(skin)) skins.set(skin, surface(skin, 'wall', place, { old: skin !== 'glass', lightMap: light, vertexColors: true, ...(flash && { flash }) })); const mesh = new Mesh(mergeGeometries(shapes), skins.get(skin)); if (room && room !== 'roofs') mesh.userData.rooms = [room]; shapes.forEach(s => s.dispose()); mesh.raycast = nothing; mesh.renderOrder = skin === 'glass' ? 6 : 0; mesh.name = skin; group.add(mesh) }
    return group
  }, [place])
  useEffect(() => () => scrap(root), [root])
  return <primitive object={root} />
}

/** The most triangles that any one sheet of things at the waterpark is ever drawn with. From up on a walkway there are several rooms of them to be seen at once. */
const PLENTY = 46_000
/** How far off each thing is still worth drawing, by how big it is */
const worth = (size: number) => size > 1.4 ? 46 : size > 0.8 ? 34 : size > 0.45 ? 22 : 13
/** All two and a half thousand things lying about, for one draw. Whatever nobody could see is left out of it. */
export function Props({ place, sheet = place as Sheet }: { place: Place; /** Whose things they are, where a place has borrowed some of somebody else's */ sheet?: Sheet }) {
  const { scene } = useGLTF(MODELS[sheet], false, true)
  const made = useMemo(() => {
    const list = propsOf(place), light = propLight(place as Exclude<Place, 'warzone' | 'laboratory' | 'sandbox' | 'stripmall' | 'wildwest' | 'manor'>), shapes = new Map<string, Mesh>()
    scene.updateMatrixWorld(true); scene.traverse(o => { if (o instanceof Mesh) shapes.set(o.name || o.parent!.name, o) })
    const colour = picture(`${sheet}-colour`, true, false), rough = picture(`${sheet}-rough`, false, false), normal = picture(`${sheet}-normal`, false, false)
    for (const t of [colour, rough, normal]) t.flipY = false
    const material = lookLike({ kind: 'kept', place, map: colour, normalMap: normal, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 0.6, alphaTest: 0.42, side: DoubleSide, dusty: place !== 'beach' && place !== 'liner' && place !== 'park', sky: place === 'liner' }), struck = place === 'liner' ? flashOn() : null, four = new Vector4()
    const used = [...shapes].filter(([k]) => list.some(p => p.sheet === sheet && p.k === k)), batch = new BatchedMesh(list.filter(p => p.sheet === sheet).length, used.reduce((n, [, m]) => n + m.geometry.getAttribute('position').count, 0), used.reduce((n, [, m]) => n + m.geometry.index!.count, 0), material), ids = new Map(used.map(([k, m]) => [k, batch.addGeometry(m.geometry)] as const)), matrix = new Matrix4(), tint = new Color()
    const items = list.flatMap((p, i) => {
      const id = p.sheet === sheet ? ids.get(p.k) : undefined
      if (id === undefined) return []
      const at = batch.addInstance(id), b = sizeOf(p.sheet, p.k), size = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) * (p.size ?? 1)
      batch.setMatrixAt(at, propMatrix(p, matrix).multiply(shapes.get(p.k)!.matrixWorld)); batch.setColorAt(at, struck ? four.set(light[i * 3], light[i * 3 + 1], light[i * 3 + 2], struck[i]) : tint.setRGB(light[i * 3], light[i * 3 + 1], light[i * 3 + 2]))
      return [{ at, p, far: worth(size), size, costs: shapes.get(p.k)!.geometry.index!.count / 3, rank: 0, shown: true, zone: place === 'silo' ? siloZone(p.x, p.y + 0.3, p.z, 0.4) ?? 'shaft' : place === 'liner' ? linerZone(p.x, p.y + (p.k.startsWith('chand') ? -1 : 0.3), p.z, 0.4) ?? 'boat' : place === 'park' ? parkZone(p.x, p.y + 0.3, p.z) : '' }]
    })
    batch.perObjectFrustumCulled = false; batch.sortObjects = false; batch.frustumCulled = false; batch.raycast = nothing
    return { batch, items, material }
  }, [scene, place, sheet])
  // Let go of a moment later, and only if it really has gone: a batch that has been let go of cannot be used again
  const using = useRef<object | null>(null)
  useEffect(() => { using.current = made; return () => { using.current = null; setTimeout(() => { if (using.current !== made) { made.batch.dispose(); made.material.dispose() } }, 0) } }, [made])
  const wait = useRef(0), v = useMemo(() => ({ eye: new Vector3(), way: new Vector3(), view: newView() }), []), near = useMemo<typeof made.items>(() => [], [])
  useFrame(({ camera, gl }, delta) => {
    if (place === 'beach' || (wait.current -= delta) > 0) return
    wait.current = 0.12
    const lens = gl.xr.isPresenting ? gl.xr.getCamera() : camera
    lens.getWorldPosition(v.eye); lens.getWorldDirection(v.way)
    if (placeAt(v.eye.z) !== place) return
    const { eye, way, view } = v, flat = Math.hypot(way.x, way.z)
    if (place === 'silo') {
      const mine = siloZone(eye.x, eye.y - 0.4, eye.z, 0.3) ?? 'shaft'
      for (const item of made.items) {
        const { p } = item, dx = p.x - eye.x, dz = p.z - eye.z, dy = Math.abs(p.y - eye.y), d = Math.hypot(dx, dz), far = Math.hypot(d, dy), deep = item.zone === 'shaft'
        // Into a room from outside it only as far as its door lets anybody look, and never through the floor
        let show = far < item.far && (item.zone === mine || (deep || mine === 'shaft' ? dy < (deep && mine === 'shaft' ? 40 : 7) : dy < 3.5) && far < (item.size > 0.9 ? 26 : 13))
        if (show && d > 3.5 && flat > 0.5) show = (dx * way.x + dz * way.z) / d / flat > -0.25
        if (show !== item.shown) { item.shown = show; made.batch.setVisibleAt(item.at, show) }
      }
      return
    }
    if (place === 'liner') {
      const mine = linerZone(eye.x, eye.y - 0.4, eye.z, 0.3) ?? 'boat', out = outdoors(eye.x, eye.y - 0.4, eye.z)
      for (const item of made.items) {
        const { p } = item, dx = p.x - eye.x, dz = p.z - eye.z, dy = Math.abs(p.y - eye.y), d = Math.hypot(dx, dz), far = Math.hypot(d, dy), here = item.zone === mine
        // Down the stairwell from the skylight, along a deck from one end of it, and otherwise only through a doorway
        let show = far < item.far && (here || (item.zone === 'hall' || mine === 'hall' ? dy < (item.size > 0.8 ? 16 : 5) : dy < (out ? 6 : 3.6)) && far < (item.size > 0.9 ? 24 : 11))
        if (show && d > 3.5 && flat > 0.5) show = (dx * way.x + dz * way.z) / d / flat > -0.25
        if (show !== item.shown) { item.shown = show; made.batch.setVisibleAt(item.at, show) }
      }
      return
    }
    if (place === 'park') {
      const mine = parkZone(eye.x, eye.y - 0.4, eye.z), shut = (zone: string) => zone === 'hall' || zone === 'changing' || zone === 'shack' || zone === 'pumps', open = roomsSeen(eye.x - PARK.x, eye.z - PARK.z), main = open.has('old') || open.has('hall'), high = eye.y > 6 ? 1.2 : 1
      let sum = 0; near.length = 0
      for (const item of made.items) {
        const { p } = item, dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz), here = item.zone === mine
        // In through a door or a window from outside, only as far as anybody can make out
        let show = d < item.far * (here ? high : 0.8) && (item.zone in ROOMS && item.zone !== 'hall' ? open.has(item.zone as RoomId) : main) && (here || !shut(item.zone) && !shut(mine) || d < (item.size > 0.9 ? 22 : 10))
        // Whatever is a long way off only has to be there by the time a head has turned as far as it
        if (show && d > 3.5 && flat > 0.5) show = (dx * way.x + dz * way.z) / d / flat > (d > 14 ? 0.2 : -0.25)
        // Whatever is there already is let off a little, so that nothing at the edge of it comes and goes
        item.rank = show ? item.size / Math.max(1, d) * (item.shown ? 1.15 : 1) : 0; if (show) { sum += item.costs; near.push(item) }
      }
      // More than a headset wants to draw: the ones that look smallest go first
      if (sum > PLENTY) { near.sort((a, b) => a.rank - b.rank); for (const item of near) { if (sum <= PLENTY) break; sum -= item.costs; item.rank = 0 } }
      for (const item of made.items) { const show = item.rank > 0; if (show !== item.shown) { item.shown = show; made.batch.setVisibleAt(item.at, show) } }
      return
    }
    lookOut(eye, way, view)
    for (const item of made.items) {
      const show = propSeen(item, view)
      if (show !== item.shown) { item.shown = show; made.batch.setVisibleAt(item.at, show) }
    }
  })
  return <><primitive object={made.batch} />{sheet === (place as Sheet) || place === 'park' && sheet === 'mall' ? <Underfoot place={place} /> : null}</>
}

/** The soft dark under everything that stands on something. Without it, whatever is too small for the baked light to notice looks as if it is floating. */
export function Underfoot({ place }: { place: Place }) {
  const { shape, material } = useMemo(() => {
    const stands = propsOf(place).filter(standing), flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shape = new InstancedBufferGeometry(), at = new Float32Array(stands.length * 4), size = new Float32Array(stands.length * 3)
    stands.forEach((p, i) => { const b = propBox(p), pad = 0.05 + Math.min(b.hx, b.hz) * 0.3; at.set([b.x, b.bottom + 0.008 + i % 5 * 0.0012, b.z, b.yaw ?? 0], i * 4); size.set([(b.hx + pad) * 2, ((b.round ? b.hx : b.hz) + pad) * 2, /weed|fern|nettle|shrub|twig|branch|palm|aroid/i.test(p.k) ? 0.34 : 0.6], i * 3) })
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); shape.setAttribute('aSize', new InstancedBufferAttribute(size, 3)); shape.instanceCount = stands.length
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: /* glsl */`attribute vec4 aAt; attribute vec3 aSize; varying vec2 vIn; varying float vDark;
        void main() { float far = distance( cameraPosition, aAt.xyz ); vDark = aSize.z * ( 1.0 - smoothstep( 11.0, 19.0, far ) ); vIn = position.xz * 2.0; if ( vDark < 0.01 ) { gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); return; }
          float c = cos( aAt.w ), s = sin( aAt.w ); vec2 p = position.xz * aSize.xy; gl_Position = projectionMatrix * viewMatrix * vec4( aAt.x + p.x * c + p.y * s, aAt.y, aAt.z - p.x * s + p.y * c, 1.0 ); }`,
      fragmentShader: /* glsl */`varying vec2 vIn; varying float vDark; void main() { vec2 q = vIn * vIn; float r = sqrt( sqrt( dot( q, q ) ) ); gl_FragColor = vec4( 0.004, 0.004, 0.005, vDark * ( 1.0 - smoothstep( 0.35, 1.0, r ) ) ); }` })
    return { shape, material }
  }, [place])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  return <mesh geometry={shape} material={material} frustumCulled={false} raycast={nothing} renderOrder={1} />
}

/** Things put together out of the same surfaces as the building, lit by whatever the light was where they stand */
export function Built({ from, place }: { from: () => { skin: Surface; shape: BufferGeometry }[]; place: Place }) {
  const root = useMemo(() => { const group = new Group(); for (const { skin, shape } of from()) { const mesh = new Mesh(shape, surface(skin, 'kept', place, { old: skin !== 'glass', vertexColors: true, ...(skin === 'glass' && { opacity: 0.6 }) })); mesh.raycast = nothing; if (skin === 'glass') mesh.renderOrder = 5; group.add(mesh) } return group }, [from, place])
  useEffect(() => () => scrap(root), [root])
  return <primitive object={root} />
}

/** Everything too thin or too bent to be part of the building. How the light falls on each corner of it was worked out beforehand (scripts/bake-mall.ts). */
/** One big piece of ironwork, cut up by where it is, so that whatever is behind somebody can be left out. All of the pieces still share the one set of corners. */
function cutUp(shape: BufferGeometry, across = 26): BufferGeometry[] {
  const at = shape.getAttribute('position'), index = shape.index, n = index ? index.count : at.count
  if (n < 9000) return [shape]
  const piles = new Map<string, number[]>()
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2], key = `${Math.floor((at.getX(a) + at.getX(b) + at.getX(c)) / 3 / across)} ${Math.floor((at.getZ(a) + at.getZ(b) + at.getZ(c)) / 3 / across)}`
    const pile = piles.get(key); if (pile) pile.push(a, b, c); else piles.set(key, [a, b, c])
  }
  const box = new Box3(), corner = new Vector3()
  return [...piles.values()].map(pile => {
    const piece = new BufferGeometry(); for (const [name, attribute] of Object.entries(shape.attributes)) piece.setAttribute(name, attribute)
    piece.setIndex(pile); box.makeEmpty(); for (const i of pile) box.expandByPoint(corner.fromBufferAttribute(at, i)); piece.boundingBox = box.clone(); piece.boundingSphere = box.getBoundingSphere(new Sphere()); return piece
  })
}
export function Traced({ from, place, at }: { from: () => { skin: Surface; shape: BufferGeometry; rooms?: readonly string[] }[]; place: Place; at: [number, number, number] }) {
  const { root, whole } = useMemo(() => {
    const group = new Group(), skins = new Map<Surface, ReturnType<typeof surface>>(), whole: BufferGeometry[] = []
    for (const { skin, shape, rooms } of from()) { if (!skins.has(skin)) skins.set(skin, surface(skin, 'traced', place, { old: skin !== 'glass', vertexColors: true, ...((skin === 'canvas' || skin === 'thatch') && { side: DoubleSide }) })); shape.setAttribute('aLight', new BufferAttribute(new Uint8Array(shape.getAttribute('position').count * 3).fill(24), 3, true)); whole.push(shape); for (const piece of place === 'park' ? cutUp(shape) : [shape]) { const mesh = new Mesh(piece, skins.get(skin)); if (rooms) mesh.userData.rooms = rooms; mesh.raycast = nothing; mesh.name = skin; if (skin === 'glass') mesh.renderOrder = 6; group.add(mesh) } }
    group.name = 'ironwork'
    return { root: group, whole }
  }, [from, place])
  useEffect(() => {
    let gone = false
    new FileLoader().setResponseType('arraybuffer').load(`/textures/btm/${place}-light.bin`, data => {
      const shapes = whole, light = cornerLight(new Uint8Array(data as ArrayBuffer), shapes.reduce((n, s) => n + s.getAttribute('position').count * 3, 0))
      if (gone || !light) return
      let start = 0
      for (const shape of shapes) { const lit = shape.getAttribute('aLight') as BufferAttribute; lit.array.set(light.subarray(start, start += lit.array.length)); lit.needsUpdate = true }
    }, undefined, () => {})
    return () => { gone = true }
  }, [whole, place])
  useEffect(() => () => scrap(root), [root])
  return <primitive object={root} position={at} />
}

// ---- Soft things: haze, glow, shafts of light --------------------------------------------------
export interface Card { at: [number, number, number]; wide: number; tall: number; colour: string; power: number; /** Lies flat instead of turning to face you */ flat?: boolean; lamp?: number }
/** Soft pictures in the air, all at once. Ones that face you, and ones that lie down. */
export function Cards({ cards, map, add, drift = false, lamps = LAMPS }: { cards: readonly Card[]; map: Texture; add: boolean; drift?: boolean; lamps?: readonly Lamp[] }) {
  const { shape, material } = useMemo(() => {
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), colour = new Color(), at = new Float32Array(cards.length * 4), size = new Float32Array(cards.length * 3), tint = new Float32Array(cards.length * 4)
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('uv', flat.getAttribute('uv')); shape.instanceCount = cards.length
    cards.forEach((c, i) => { at.set([...c.at, i * 1.7], i * 4); size.set([c.wide, c.tall, c.flat ? 1 : 0], i * 3); colour.set(c.colour); tint.set([colour.r, colour.g, colour.b, c.power], i * 4) })
    shape.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); shape.setAttribute('aSize', new InstancedBufferAttribute(size, 3)); shape.setAttribute('aTint', new InstancedBufferAttribute(tint, 4))
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: add ? AdditiveBlending : NormalBlending, defines: { ...(drift && { DRIFT: 1 }), ...(add && { ADD: 1 }) }, uniforms: { uMap: { value: map }, uTime: breath.time, uCloud: breath.cloud },
      vertexShader: /* glsl */`attribute vec4 aAt; attribute vec3 aSize; attribute vec4 aTint; varying vec2 vUv; varying vec4 vTint; varying vec3 vAt; uniform float uTime;
        void main() { vec3 at = aAt.xyz;
        #ifdef DRIFT
          at.x += sin( uTime * 0.05 + aAt.w ) * 2.2; at.z += cos( uTime * 0.041 + aAt.w * 1.3 ) * 2.2;
        #endif
          vec3 away = cameraPosition - at; float far = length( away ); vec3 right = normalize( vec3( away.z, 0.0, - away.x ) + 1e-5 ), up = aSize.z > 0.5 ? vec3( 0.0, 0.0, -1.0 ) : normalize( cross( away, right ) ); if ( aSize.z > 0.5 ) right = vec3( 1.0, 0.0, 0.0 );
          vec3 p = at + right * position.x * aSize.x + up * position.y * aSize.y; vUv = uv; vAt = p; vTint = aTint; vTint.a *= smoothstep( 0.25, 1.6, distance( p, cameraPosition ) ) * ( 1.0 - smoothstep( 26.0, 44.0, far ) );
          gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
      fragmentShader: /* glsl */`uniform sampler2D uMap; uniform sampler2D uCloud; uniform float uTime; varying vec2 vUv; varying vec4 vTint; varying vec3 vAt;
        void main() { float a = texture2D( uMap, vUv ).a * vTint.a;
        #ifdef DRIFT
          a *= texture2D( uCloud, vAt.xz * 0.11 + vec2( uTime * 0.009, uTime * 0.006 ) ).r * 1.7 * texture2D( uCloud, vAt.xz * 0.27 - vec2( uTime * 0.012, 0.0 ) ).r;
        #endif
        #ifdef ADD
          gl_FragColor = vec4( vTint.rgb * a, a );
        #else
          gl_FragColor = vec4( vTint.rgb, min( a, 0.8 ) );
        #endif
        #include <colorspace_fragment>
        }` })
    if (add) material.fragmentShader = material.fragmentShader.replace('#include <colorspace_fragment>', '')
    return { shape, material }
  }, [cards, map, add, drift])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  // The glow goes out with the lamp
  const failing = useMemo(() => cards.flatMap((c, i) => c.lamp !== undefined && lamps[c.lamp].flicker ? [[i, c.lamp, c.power] as const] : []), [cards, lamps])
  useFrame(({ clock }) => { if (!failing.length) return; const tint = shape.getAttribute('aTint') as InstancedBufferAttribute; for (const [i, lamp, power] of failing) tint.setW(i, power * lampLevel(lamps[lamp].flicker, lamp + 1, clock.elapsedTime)); tint.needsUpdate = true })
  return <mesh geometry={shape} material={material} frustumCulled={false} raycast={nothing} renderOrder={add ? 9 : 7} />
}
export interface Shaft { from: [number, number, number]; way: Vector3; long: number; wide: number; power: number }
/** Light with dust in it. Each one is a strip along the way the light is going, turned to face whoever is looking. */
export function Shafts({ shafts, colour, stormy = 0 }: { shafts: readonly Shaft[]; colour: string; /** How many times brighter lightning makes them */ stormy?: number }) {
  const { shape, material } = useMemo(() => {
    const at: number[] = [], way: number[] = [], side: number[] = [], index: number[] = []
    shafts.forEach((s, i) => { for (const t of [0, 1]) for (const e of [-1, 1]) { at.push(...s.from.map((v, k) => v + s.way.getComponent(k) * s.long * t)); way.push(s.way.x, s.way.y, s.way.z); side.push(e, t, s.wide, s.power) } index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2) })
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); shape.setAttribute('aWay', new BufferAttribute(Float32Array.from(way), 3)); shape.setAttribute('aSide', new BufferAttribute(Float32Array.from(side), 4)); shape.setIndex(index)
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: breath.time, uCloud: breath.cloud, uFlash: breath.flash, uColour: { value: new Color(colour) } },
      vertexShader: /* glsl */`attribute vec3 aWay; attribute vec4 aSide; varying vec4 vSide; varying float vNear;
        void main() { vec3 out_ = normalize( cross( aWay, cameraPosition - position ) ); vec3 p = position + out_ * aSide.x * aSide.z * 0.5; vSide = aSide; vNear = distance( p, cameraPosition ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
      fragmentShader: /* glsl */`uniform sampler2D uCloud; uniform float uTime, uFlash; uniform vec3 uColour; varying vec4 vSide; varying float vNear;
        void main() { float across = 1.0 - vSide.x * vSide.x, a = across * across * smoothstep( 0.0, 0.12, vSide.y ) * ( 1.0 - 0.75 * vSide.y ) * vSide.w * smoothstep( 0.4, 3.0, vNear );
          a *= 0.45 + 0.75 * texture2D( uCloud, vec2( vSide.x * 0.35 + vSide.z, vSide.y * 0.9 - uTime * 0.006 ) ).r; gl_FragColor = vec4( uColour * a * ( 1.0 + ${stormy.toFixed(2)} * uFlash ), 1.0 ); }` })
    return { shape, material }
  }, [shafts, colour, stormy])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  return <mesh geometry={shape} material={material} frustumCulled={false} raycast={nothing} renderOrder={8} />
}

/** Rooms at the waterpark with no way for the sky to get in */
const DARK = new Set<RoomId>(['staff', 'kitchen', 'sealife', 'plant'])
const NIGHT = 78 / 180 * Math.PI, SKY = 70
/** A real night, photographed a long way from anybody's lights */
export function NightSky({ place = 'mall' }: { place?: Place }) {
  const root = useRef<Group>(null), made = useMemo(() => {
    const shape = new SphereGeometry(SKY, 40, 14, 0, Math.PI * 2, 0, NIGHT), at = shape.getAttribute('position'), uv = shape.getAttribute('uv')
    for (let i = 0; i < at.count; i++) { const d = Math.acos(Math.min(1, at.getY(i) / SKY)) / NIGHT, a = Math.atan2(at.getX(i), at.getZ(i)); uv.setXY(i, 0.5 + 0.5 * d * Math.sin(a), 0.5 - 0.5 * d * Math.cos(a)) }
    return { shape, moon: moonSheet(), at: beamOf(place).clone().multiplyScalar(-SKY * 0.96) }
  }, [place])
  useEffect(() => () => { made.shape.dispose(); made.moon.dispose() }, [made])
  const face = useRef<Mesh>(null), eye = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => { camera.getWorldPosition(eye); if (!root.current) return; root.current.position.copy(eye); root.current.visible = place === 'park' ? parkZone(eye.x, eye.y, eye.z) !== 'changing' && [...roomsSeen(eye.x - PARK.x, eye.z - PARK.z)].some(id => !DARK.has(id)) : place === 'silo' ? Math.hypot(eye.x - SILO.x, eye.z - SILO.z) < SILO.r + 2 : Math.hypot(eye.x, eye.z) < 48; face.current?.lookAt(eye) })
  return <group ref={root}>
    <mesh geometry={made.shape} raycast={nothing} renderOrder={-20} frustumCulled={false}><meshBasicMaterial map={picture('night', true, false)} color="#b4bdd0" side={DoubleSide} depthWrite={false} depthTest={false} fog={false} /></mesh>
    <mesh ref={face} position={made.at} raycast={nothing} renderOrder={-19}><planeGeometry args={[17, 17]} /><meshBasicMaterial map={made.moon} color={[1.5, 1.5, 1.45]} blending={AdditiveBlending} depthWrite={false} depthTest={false} fog={false} /></mesh>
  </group>
}
const LIGHTS = 4
const WINDOWS = OPENINGS.map(o => o.wall === 'x' ? { x: WAITING.x - WAITING.hx + 0.5, y: 1.9, z: WAITING.z + (o.from + o.to) / 2 } : { x: WAITING.x + (o.from + o.to) / 2, y: 1.9, z: WAITING.z + WAITING.hz - 0.5 })
/** What lights people. The walls know their own light already; anybody walking about has to be told what it is like where they are. */
export function LivingLight() {
  const around = useRef<HemisphereLight>(null), lights = useRef<Array<PointLight | null>>([]), state = useRef({ holds: Array.from({ length: LIGHTS }, () => -1), power: new Float32Array(LIGHTS), wait: 0, sky: 0, place: 'beach' as Place }), v = useMemo(() => ({ head: new Vector3(), want: new Color('#111318'), now: new Color('#111318') }), []), failing = useMemo(() => [LAMPS, SILO_LAMPS, LINER_LAMPS, PARK_LAMPS, ARCADE_LAMPS].map(list => list.flatMap((l, i) => l.flicker || l.kind === 'spot' ? [i] : [])), [])
  useFrame(({ camera, clock }, delta) => {
    const s = state.current, { head, want, now } = v, t = breath.time.value = clock.elapsedTime
    camera.getWorldPosition(head)
    const place = placeAt(head.z), waiting = place === 'beach', afloat = place === 'liner', which = place === 'silo' ? 1 : afloat ? 2 : place === 'park' ? 3 : place === 'arcade' ? 4 : 0, lamps = [LAMPS, SILO_LAMPS, LINER_LAMPS, PARK_LAMPS, ARCADE_LAMPS][which]
    // The other map's lamps are numbered from the start as well
    if (place !== s.place) { s.place = place; s.holds.fill(-1); s.power.fill(0); s.wait = 0 }
    if ((s.wait -= delta) <= 0) {
      s.wait = 0.25
      lightAt(head.x, head.y - 0.8, head.z, want).multiplyScalar(EXPOSURE[place] * Math.PI); want.r += 0.035; want.g += 0.037; want.b += 0.042
      s.sky = afloat ? flashAt(head.x, head.y - 0.8, head.z) * FLASH * EXPOSURE.liner * Math.PI : 0
      if (!waiting) {
        const far = (i: number) => { const l = lamps[i]; return Math.hypot(l.x - head.x, (l.y - head.y) * 1.5, l.z - head.z) }, nearest = failing[which].filter(i => far(i) < 24).sort((a, b) => far(a) - far(b)).slice(0, LIGHTS)
        s.holds.forEach((held, i) => { if (held >= 0 && !nearest.includes(held)) s.holds[i] = -held - 2 })
        for (const lamp of nearest) if (!s.holds.includes(lamp)) { const free = s.holds.findIndex((held, i) => held < 0 && s.power[i] < 0.03); if (free >= 0) s.holds[free] = lamp }
      }
    }
    now.lerp(want, 1 - Math.exp(-5 * delta)); 
    // Brightest on the side the moon or the sun is, so people have a lit side and a dark one
    if (around.current) { const beam = beamOf(place); around.current.position.set(-beam.x, -beam.y, -beam.z); around.current.color.copy(now).multiplyScalar(1.05); around.current.groundColor.copy(now).multiplyScalar(0.22); if (s.sky) { const k = s.sky * breath.flash.value * 0.6; around.current.color.r += k * 0.8; around.current.color.g += k * 0.92; around.current.color.b += k * 1.12 } }
    lights.current.forEach((light, i) => {
      if (!light) return
      if (waiting) { const at = WINDOWS[i]; light.position.set(at.x, at.y, at.z); light.color.set('#ffe7c4'); light.distance = 8; light.intensity = 5; s.holds[i] = -1; s.power[i] = 0; return }
      const held = s.holds[i], lamp = held >= 0 ? held : -held - 2
      s.power[i] += ((held >= 0 ? 1 : 0) - s.power[i]) * (1 - Math.exp(-6 * delta))
      if (lamp < 0) { light.intensity = 0; return }
      const l = lamps[lamp]; light.position.set(l.x, l.y - 0.25, l.z); light.color.set(l.colour); light.distance = 15
      // The spots are in the walls already. This much of them is only for people and for him.
      light.intensity = s.power[i] * (l.flicker ? l.power * 2.4 * lampLevel(l.flicker, lamp + 1, t) : 5)
    })
  })
  return <><hemisphereLight ref={around} intensity={1} />{Array.from({ length: LIGHTS }, (_, i) => <pointLight key={i} ref={node => { lights.current[i] = node }} decay={1.8} intensity={0} />)}</>
}
/** Dust, where the light gets in */
export function Dust({ place }: { place: Place }) {
  const map = useMemo(softSheet, []), cards = useMemo(() => { const r = dice(19), beach = place === 'beach'; return Array.from({ length: beach ? 70 : place === 'silo' ? 340 : place === 'liner' ? 200 : place === 'park' ? 260 : 150 }, (_, i): Card => { const s = 0.012 + r() * 0.022; return { at: place === 'park' ? i < 150 ? [PARK.x + (r() - 0.5) * 24, 0.4 + r() * 11, PARK.z - 42 + (r() - 0.5) * 24] : [PARK.x + (r() - 0.5) * 30, 0.5 + r() * FLOORS[3], PARK.z + (r() - 0.5) * 30] : place === 'liner' ? i < 130 ? [LINER.x + (r() - 0.5) * 10, 9.5 + r() * 12, LINER.z + 1.5 + (r() - 0.5) * 10] : [LINER.x + (r() - 0.5) * 13, 17.4 + r() * 3, LINER.z + 13 + r() * 28] : place === 'silo' ? [SILO.x + (r() - 0.35) * 13, 0.6 + r() * 38, SILO.z + (r() - 0.5) * 17] : beach ? [WAITING.x - 6 + r() * 11, 0.3 + r() * 2.8, WAITING.z - 4 + r() * 9] : [(r() - 0.5) * 15, 0.3 + r() * 9, (r() - 0.5) * 15], wide: s, tall: s, colour: beach ? '#ffe9c4' : '#aebfdd', power: beach ? 0.7 : 0.5 } }) }, [place])
  useEffect(() => () => map.dispose(), [map])
  const root = useRef<Group>(null)
  useFrame(({ clock }) => { if (root.current) root.current.position.set(Math.sin(clock.elapsedTime * 0.13) * 0.5, Math.sin(clock.elapsedTime * 0.09) * 0.25, Math.cos(clock.elapsedTime * 0.11) * 0.5) })
  return <group ref={root}><Cards cards={cards} map={map} add /></group>
}


/** The glass in each lamp, and what little of a glow it gives the air */
export function Bulbs({ lamps, size = 0.075, glow = 1 }: { lamps: readonly Lamp[]; size?: number; glow?: number }) {
  const made = useMemo(() => {
    const parts: BufferGeometry[] = [], runs: { lamp: number; from: number; count: number; colour: Color }[] = []
    let from = 0
    lamps.forEach((l, i) => {
      const bulb = new SphereGeometry(size, 12, 8), n = bulb.getAttribute('position').count, tint = new Float32Array(n * 3), colour = new Color(l.colour).multiplyScalar(2.6 + l.power * 0.24)
      for (let k = 0; k < n; k++) colour.toArray(tint, k * 3)
      bulb.setAttribute('color', new BufferAttribute(tint, 3)); bulb.translate(l.x, l.y, l.z); parts.push(bulb); runs.push({ lamp: i, from, count: n, colour }); from += n
    })
    const shape = mergeGeometries(parts); parts.forEach(p => p.dispose())
    return { shape, runs: runs.filter(r => lamps[r.lamp].flicker), soft: softSheet(), glow: lamps.map((l, i): Card => ({ at: [l.x, l.y, l.z], wide: (1.2 + l.power * 0.1) * glow, tall: (1.2 + l.power * 0.1) * glow, colour: l.colour, power: 0.1 + l.power * 0.008, lamp: i })) }
  }, [lamps, size, glow])
  useEffect(() => () => { made.shape.dispose(); made.soft.dispose() }, [made])
  useFrame(({ clock }) => { const tint = made.shape.getAttribute('color') as BufferAttribute; for (const { lamp, from, count, colour } of made.runs) { const on = 0.02 + 0.98 * lampLevel(lamps[lamp].flicker, lamp + 1, clock.elapsedTime); for (let i = from; i < from + count; i++) tint.setXYZ(i, colour.r * on, colour.g * on, colour.b * on) } tint.needsUpdate = true })
  return <><mesh geometry={made.shape} raycast={nothing}><meshBasicMaterial vertexColors /></mesh><Cards cards={made.glow} map={made.soft} add lamps={lamps} /></>
}
