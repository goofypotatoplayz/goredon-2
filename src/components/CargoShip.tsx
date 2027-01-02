import { Hangings } from './Hangings'
import { ruined, RUINS } from '@/lib/ruin'
import { Statue } from './Statue'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Fog, InstancedBufferAttribute, MathUtils, Object3D, PlaneGeometry, ShaderMaterial, ShapeUtils, Vector2, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Texture } from 'three'
import { inFlesh, AREAS, areaAt, GROWN, PLASMA, LOBBY_STATUE, GARAGE_DOOR, SAFE_DOOR, SHAFT, WALLS, at } from '@/lib/cargoLayout'
import { buildFittings, DOORWAYS, HEAD, LAMPS, lampLevel, SILL } from '@/lib/cargoProps'
import { ceilingSheet, dice, floorSheet, HERE, mistSheet, planetSheet, planSheet, sheet as paint, SIGN_NAMES, signSheet, spaceSheet, wallSheet, wearSheet } from '@/lib/cargoTextures'
import { ATLAS, BODIES, drawStory, MARKS, STORY, type Placed } from '@/lib/cargoStory'
import { useBloodGround } from '@/lib/blood'
import { groundOf } from '@/lib/ground'
import { overhead, shine, treads } from '@/lib/wet'
import { pickTile, splatSheet } from './Blood'
import { CargoShaft } from './CargoShaft'
import { FleshRoom } from './FleshRoom'
import { MonsterTV } from './MonsterTV'
import { BREAKS } from '@/lib/breaks'
import { SmokeBreak } from './SmokeBreak'
import { houseLevel, NutHouse } from './NutHouse'
import { HOUSE_LAMPS, UP } from '@/lib/nuthouse'
import { nightShift } from '@/lib/nightShift'
import { gore } from '@/lib/fleshTone'

export const CARGO_FOG = { colour: '#2b322b', near: 0.5, far: 21 }
/** Lights that move to whichever lamps are closest. The number never changes, so surfaces never recompile. */
const LIGHTS = 4
const nothing = () => {}

/** Flat quads with positions, normals and texture coordinates, collected into one mesh */
export class Quads {
  position: number[] = []; normal: number[] = []; uv: number[] = []; index: number[] = []; colour: number[] = []
  /** Paint for everything added next */
  tint: number[] = [1, 1, 1]
  add(corners: number[][], normal: number[], uvs: number[][]) {
    const first = this.position.length / 3
    corners.forEach((c, i) => { this.position.push(...c); this.normal.push(...normal); this.uv.push(...uvs[i]); this.colour.push(...this.tint) })
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  polygon(outline: { x: number; z: number }[], y: number, up: 1 | -1, scale: number, hole: { x: number; z: number }[] = []) {
    const first = this.position.length / 3, points = [...outline, ...hole]
    points.forEach(p => { this.position.push(p.x, y, p.z); this.normal.push(0, up, 0); this.uv.push(p.x / scale, p.z / scale); this.colour.push(...this.tint) })
    for (const [a, b, c] of ShapeUtils.triangulateShape(outline.map(p => new Vector2(p.x, p.z)), hole.length ? [hole.map(p => new Vector2(p.x, p.z))] : [])) {
      const [p, q, r] = [points[a], points[b], points[c]], facing = (q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z)
      this.index.push(first + a, first + (facing * up > 0 ? b : c), first + (facing * up > 0 ? c : b))
    }
  }
  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 3)); g.setIndex(this.index)
    return g
  }
}

/** Each room was painted by a different crew, out of whatever tins were cheap. It multiplies the bare steel underneath. */
const PAINT: Record<string, string> = {
  server: '#b2bebb', plasma: '#a2afb2', captain: '#c9a67e', gun: '#b7b68a', gym: '#b1c2a0', lobby: '#d7c497', dock: '#ce9a74', engine: '#c7926e', spawn: '#decc97', garage: '#c3cdbf', 'thruster-bay': '#c29a7d', thruster: '#bda687',
  'hall-west': '#afb89d', 'hall-gun': '#b7b68a', 'hall-captain': '#bda789', 'hall-spawn': '#d4c496', 'hall-lobby-north': '#ccbe9a', 'hall-server': '#aeb8b1', 'hall-gym-lobby': '#b1bb9b', flesh: '#7c2a26', 'hall-flesh': '#7c2a26',
}
/** Metres between one deck plate and the one it is laid over */
const PLY = 0.004
/** Shapes run into each other at every doorway, and two floors at one height flicker. Which sheet down each of them lies: nought is on top, and whatever comes first in the list gets it. */
export function layered(shapes: readonly { points: { x: number; z: number }[] }[]) {
  const boxes = shapes.map(({ points }) => ({ x0: Math.min(...points.map(p => p.x)), x1: Math.max(...points.map(p => p.x)), z0: Math.min(...points.map(p => p.z)), z1: Math.max(...points.map(p => p.z)) })), sheet: number[] = []
  boxes.forEach((b, i) => { const taken = sheet.filter((_, k) => { const o = boxes[k]; return b.x0 <= o.x1 && o.x0 <= b.x1 && b.z0 <= o.z1 && o.z0 <= b.z1 }); let n = 0; while (taken.includes(n)) n++; sheet.push(n) })
  return sheet
}
/** Out of whichever floor it is in, and any that are laid under that */
const HOLE = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => { const x = a * (SHAFT.hx + 0.05), z = b * (SHAFT.hz + 0.05), cos = Math.cos(SHAFT.yaw), sin = Math.sin(SHAFT.yaw); return { x: SHAFT.x + x * cos + z * sin, z: SHAFT.z - x * sin + z * cos } })
const insideOf = (points: readonly { x: number; z: number }[], p: { x: number; z: number }) => points.reduce((is, a, i) => { const b = points[(i + 1) % points.length]; return (a.z > p.z) !== (b.z > p.z) && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x ? !is : is }, false)
function buildShell() {
  const walls = new Quads(), floors = new Quads(), ceilings = new Quads(), glass = new Quads(), signs = new Quads()
  const paint = (id: string) => new Color(PAINT[id] ?? '#c9c4ae').toArray()
  const under = layered(AREAS)
  AREAS.forEach((a, i) => { floors.tint = ceilings.tint = new Color(PAINT[a.id] ?? '#c9c4ae').lerp(new Color('#ffffff'), 0.55).toArray(); floors.polygon(a.points, -under[i] * PLY, 1, 2, a.points.length && insideOf(a.points, SHAFT) ? HOLE : []); ceilings.polygon(a.points, a.height + under[i] * PLY, -1, 3) })
  for (const w of WALLS) {
    walls.tint = paint(w.area)
    // Counter-clockwise as seen from inside the room
    const flip = (w.b.x - w.a.x) * w.nz - (w.b.z - w.a.z) * w.nx < 0, a = flip ? w.b : w.a, b = flip ? w.a : w.b
    const face = (into: Quads, low: number, high: number, u0 = 0) => {
      const u1 = u0 + w.length / 3
      into.add([[a.x, low, a.z], [b.x, low, b.z], [b.x, high, b.z], [a.x, high, a.z]], [w.nx, 0, w.nz], [[u0, low / 3.2], [u1, low / 3.2], [u1, high / 3.2], [u0, high / 3.2]])
    }
    if (w.glass && !w.bottom) { face(walls, 0, SILL); face(walls, w.top - HEAD, w.top); face(glass, SILL, w.top - HEAD) }
    else face(walls, w.bottom, w.top, (a.x + a.z) / 3)
  }
  for (const d of DOORWAYS) {
    const row = SIGN_NAMES.indexOf(d.name), low = 1 - (row + 1) / SIGN_NAMES.length, high = 1 - row / SIGN_NAMES.length
    // Facing down the hallway, and again on the inside for whoever is leaving
    const x = d.x + d.nx * 0.155, z = d.z + d.nz * 0.155, half = 1, y = d.height - 0.38, sx = d.nz * half, sz = -d.nx * half
    signs.add([[x - sx, y - 0.15, z - sz], [x + sx, y - 0.15, z + sz], [x + sx, y + 0.15, z + sz], [x - sx, y + 0.15, z - sz]], [d.nx, 0, d.nz], [[0, low], [1, low], [1, high], [0, high]])
  }
  return { walls: walls.build(), floors: floors.build(), ceilings: ceilings.build(), glass: glass.build(), signs: signs.build() }
}

/** Stains on decks and walls, some of them smeared along by whatever was dragged */
function buildStains() {
  const random = dice(83), spots: { position: Vector3; normal: Vector3; size: number; stretch: number; turn: number }[] = []
  const floor = (x: number, z: number, size: number, stretch = 1, turn = random() * 6.3) => { if (areaAt(x, z) && Math.hypot(x - SHAFT.x, z - SHAFT.z) > 2.1 + size) spots.push({ position: new Vector3(x, 0.012 + spots.length % 60 * 0.0002, z), normal: new Vector3(0, 1, 0), size, stretch, turn }) }
  for (const a of AREAS) {
    if (GROWN.includes(a.id)) continue
    const xs = a.points.map(p => p.x), zs = a.points.map(p => p.z), low = Math.min(...xs), wide = Math.max(...xs) - low, top = Math.min(...zs), long = Math.max(...zs) - top
    const count = Math.max(3, Math.round(wide * long / (a.id === 'spawn' || a.id === 'garage' ? 14 : 5.5)))
    for (let i = 0; i < count; i++) {
      const x = low + random() * wide, z = top + random() * long, size = 0.25 + random() ** 2 * 1.15
      floor(x, z, size)
      if (random() < 0.4) for (let k = 0; k < 4; k++) floor(x + (random() - 0.5) * 2.4, z + (random() - 0.5) * 2.4, 0.1 + random() * 0.24)
    }
    if (!a.name) { // Drag marks down the hallway
      const along = long > wide, turn = along ? 0 : Math.PI / 2, reach = Math.min(5, (along ? long : wide) * 0.6)
      for (let k = 0, x = low + wide / 2 + (along ? random() * 0.8 - 0.4 : -reach / 2), z = top + long / 2 + (along ? -reach / 2 : random() * 0.8 - 0.4); k < reach / 0.45; k++, x += along ? (random() - 0.5) * 0.12 : 0.45, z += along ? 0.45 : (random() - 0.5) * 0.12) floor(x, z, 0.3 + random() * 0.12, 2.4, turn)
    }
  }
  // Under everyone who bled out here, and the way they were dragged
  for (const b of BODIES) { floor(b.x - Math.sin(b.yaw) * 0.5, b.z - Math.cos(b.yaw) * 0.5, 1.1); floor(b.x, b.z, 0.8); for (let k = 1; k < 5; k++) floor(b.x + Math.sin(b.yaw) * k * 0.55, b.z + Math.cos(b.yaw) * k * 0.55, 0.34, 1.9, b.yaw) }
  for (const w of WALLS) {
    if (w.bottom || w.glass || w.length < 1 || GROWN.includes(w.area)) continue
    for (let i = 0; i < Math.max(1, Math.round(w.length / 2.3)); i++) {
      if (random() < 0.25) continue
      const t = random(), size = 0.16 + random() ** 2 * 0.62, y = Math.max(size * 0.8, 0.3 + random() * 1.8), low = 0.014 + spots.length % 40 * 0.0003
      spots.push({ position: new Vector3(w.a.x + (w.b.x - w.a.x) * t + w.nx * low, y, w.a.z + (w.b.z - w.a.z) * t + w.nz * low), normal: new Vector3(w.nx, 0, w.nz), size, stretch: 1 + random() * 0.9, turn: 0 })
    }
  }
  return spots
}

export interface Stain { position: Vector3; normal: Vector3; size: number; stretch: number; turn: number }
/** Blood that was already here: gone dark, so what is spilled today stands out */
export function Stains({ spots, fresh = false }: { spots: Stain[]; fresh?: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const sheet = useMemo(splatSheet, [])
  const plane = useMemo(() => {
    const geometry = new PlaneGeometry(2, 2), random = dice(5)
    geometry.setAttribute('tile', new InstancedBufferAttribute(new Float32Array(spots.map(() => Math.floor(random() * 4))), 1))
    return geometry
  }, [spots])
  useLayoutEffect(() => {
    const dummy = new Object3D()
    spots.forEach((s, i) => {
      dummy.position.copy(s.position); dummy.scale.set(s.size, s.size * s.stretch, 1)
      if (s.normal.y) dummy.rotation.set(-Math.PI / 2, 0, s.turn); else dummy.rotation.set(0, Math.atan2(s.normal.x, s.normal.z), 0)
      dummy.updateMatrix(); mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  }, [spots])
  useEffect(() => () => { plane.dispose(); sheet.dispose() }, [plane, sheet])
  useFrame(() => shine(mesh.current?.material as MeshStandardMaterial | undefined, fresh ? 1 : 0.6))
  return <instancedMesh ref={mesh} name="cargo-stains" args={[plane, undefined, spots.length]} frustumCulled={false} raycast={nothing} renderOrder={1}>
    <meshStandardMaterial map={sheet} transparent depthWrite={false} envMap={overhead()} bumpMap={treads()} opacity={0.92} roughness={fresh ? 0.18 : 0.3} metalness={0.1} color={fresh ? gore('#8aa6ee') : gore('#46568c')} emissive={gore('#0a2f9e')} emissiveIntensity={fresh ? 0.07 : 0.012} polygonOffset polygonOffsetFactor={-2} onBeforeCompile={pickTile} customProgramCacheKey={() => 'wet-splat'} />
  </instancedMesh>
}

/** Everything written, taped, sprayed or clawed onto the ship, as one mesh */
export function Story({ marks }: { marks: readonly Placed[] }) {
  const map = useMemo(() => paint(ATLAS.width, ATLAS.height, drawStory, false, true), [])
  const geometry = useMemo(() => {
    const quads = new Quads()
    marks.forEach(({ mark, x, y, z, nx, nz, turn }, i) => {
      const { w, h } = MARKS[mark], at = ATLAS.places[mark], floor = !nx && !nz, off = 0.011 + i % 12 * 0.0004, cos = Math.cos(turn), sin = Math.sin(turn)
      const corner = (a: number, b: number) => {
        const across = (a * cos - b * sin) * 1, up = a * sin + b * cos
        // On the deck `turn` is a heading: up the drawing is towards it
        return floor ? [x + a * cos - b * sin, y + i % 12 * 0.0004, z - a * sin - b * cos] : [x + nz * across + nx * off, y + up, z - nx * across + nz * off]
      }
      const u0 = at.x / ATLAS.width, u1 = (at.x + at.w) / ATLAS.width, v1 = 1 - at.y / ATLAS.height, v0 = 1 - (at.y + at.h) / ATLAS.height
      quads.add([corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)], floor ? [0, 1, 0] : [nx, 0, nz], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
    })
    return quads.build()
  }, [marks])
  useEffect(() => () => { geometry.dispose(); map.dispose() }, [geometry, map])
  return <mesh geometry={geometry} name="story" raycast={nothing} renderOrder={1}><meshStandardMaterial map={map} transparent depthWrite={false} roughness={0.85} metalness={0} polygonOffset polygonOffsetFactor={-3} /></mesh>
}

/** Every lamp on the ship, on both decks: how bright, and how far off as far as anybody at `eye` is concerned. A floor in between is as good as a long way. */
const EVERY = [...LAMPS.map(l => ({ ...l, level: (t: number) => lampLevel(l, t) })), ...HOUSE_LAMPS.map((l, i) => ({ ...l, level: (t: number) => houseLevel(i, t) }))]
const offTo = (l: { x: number; y: number; z: number }, eye: Vector3) => Math.hypot(l.x - eye.x, l.z - eye.z) + (l.y > UP === eye.y > UP - 0.6 ? 0 : 6 + Math.abs(l.y - eye.y))
/** Lamp fittings, and a handful of real lights that follow the player from lamp to lamp */
function Lamps() {
  const strips = useRef<InstancedMesh>(null), lights = useRef<Array<PointLight | null>>([])
  const nearest = useRef<{ picked: number[]; next: number }>({ picked: [], next: 0 })
  const shade = useMemo(() => new Color(), []), eye = useMemo(() => new Vector3(), [])
  useLayoutEffect(() => {
    const dummy = new Object3D()
    LAMPS.forEach((l, i) => { dummy.position.set(l.x, l.y, l.z); dummy.rotation.y = l.yaw; dummy.scale.setScalar(l.y < 3 ? 0 : 1); dummy.updateMatrix(); strips.current!.setMatrixAt(i, dummy.matrix) })
    strips.current!.instanceMatrix.needsUpdate = true
  }, [])
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime
    camera.getWorldPosition(eye)
    LAMPS.forEach((l, i) => strips.current!.setColorAt(i, shade.set(l.colour).multiplyScalar(0.05 + lampLevel(l, t) * 1.25)))
    strips.current!.instanceColor!.needsUpdate = true
    if (t > nearest.current.next || t < nearest.current.next - 1) { nearest.current.next = t + 0.12; nearest.current.picked = pick(eye, t) }
    settle(eye, t, nearest.current.picked)
  })
  /** Whichever are closest, of the ones that are doing anything */
  const pick = (at: Vector3, t: number) => EVERY.map((l, i) => [offTo(l, at), i]).filter(([, i]) => EVERY[i].power && (i < LAMPS.length || EVERY[i].level(t) > 0.02)).sort((a, b) => a[0] - b[0]).slice(0, LIGHTS).map(([, i]) => i)
  const settle = (at: Vector3, t: number, picked: number[]) => lights.current.forEach((light, slot) => {
    if (!light) return
    const lamp = EVERY[picked[slot]]; if (!lamp) { light.intensity = 0; return }
    // Fades out with distance, so a light changing hands is never seen
    light.position.set(lamp.x, lamp.y - 0.35, lamp.z); light.color.set(lamp.colour); light.distance = lamp.reach
    light.intensity = lamp.power * lamp.level(t) * (1 - MathUtils.smoothstep(offTo(lamp, at), 7, 14))
  })
  useEffect(() => { const spot = new Vector3(); nightShift.light = at => { const t = performance.now() / 1000; spot.set(at.x, at.y, at.z); settle(spot, t, pick(spot, t)) }; return () => { nightShift.light = () => {} } })
  return <>
    <instancedMesh ref={strips} args={[undefined, undefined, LAMPS.length]} frustumCulled={false} raycast={nothing}>
      <boxGeometry args={[0.2, 0.05, 1.3]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
    {Array.from({ length: LIGHTS }, (_, i) => <pointLight key={i} ref={node => { lights.current[i] = node }} intensity={0} distance={10} decay={1.5} />)}
  </>
}

/** The glowing fuel, always turning over */
function Plasma() {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  useFrame(({ clock }) => { if (material.current) material.current.uniforms.time.value = clock.elapsedTime })
  return <mesh position={[PLASMA.x, 3.2, PLASMA.z]} raycast={nothing}>
    <cylinderGeometry args={[PLASMA.tank, PLASMA.tank, 4.9, 40, 1, true]} />
    <shaderMaterial ref={material} uniforms={uniforms} transparent depthWrite={false} side={DoubleSide} blending={AdditiveBlending}
      vertexShader="varying vec2 vUv; varying vec3 vNormalView; varying vec3 vView; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vNormalView = normalize(normalMatrix * normal); vView = normalize(-p.xyz); gl_Position = projectionMatrix * p; }"
      fragmentShader={`uniform float time; varying vec2 vUv; varying vec3 vNormalView; varying vec3 vView;
        float wave(vec2 p) { return sin(p.x * 3.0 + sin(p.y * 2.3 + time * 0.9) * 1.6 + time * 0.5) * sin(p.y * 2.7 - time * 1.3 + sin(p.x * 2.0 - time * 0.6) * 1.4); }
        void main() {
          vec2 p = vec2(vUv.x * 18.8496, vUv.y * 5.0);
          float n = wave(p) * 0.6 + wave(p * vec2(2.0, 2.3) + 4.0) * 0.4;
          float veins = smoothstep(0.2, 0.0, abs(n)), rim = pow(1.0 - abs(dot(vNormalView, vView)), 2.0);
          vec3 colour = mix(vec3(0.03, 0.30, 0.42), vec3(0.45, 0.95, 1.0), veins) + vec3(0.32, 0.12, 0.7) * smoothstep(0.1, 0.9, n);
          gl_FragColor = vec4(colour * (0.34 + rim * 0.7), 1.0);
        }`} />
  </mesh>
}

/** Two sheets of mist that drift around the player's knees and stop at the walls */
const FOG = new Color('#a3ad97'), STEAM = new Color('#6e1614')
function Mist() {
  const group = useRef<Group>(null)
  const [sheet, disc, layers] = useMemo(() => {
    const cloud = mistSheet()
    return [cloud, new CircleGeometry(10.5, 24), [0, 1].map(i => new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { cloud: { value: cloud }, tint: { value: new Color('#a3ad97') }, strength: { value: i ? 0.42 : 0.62 }, size: { value: i ? 8.5 : 12.2 }, drift: { value: new Vector2() } },
      // Worked out from where it is on the deck, not from the player: walking through it does not drag it along
      vertexShader: 'varying vec3 at; void main() { vec4 world = modelMatrix * vec4(position, 1.0); at = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }',
      fragmentShader: `uniform sampler2D cloud; uniform vec3 tint; uniform float strength, size; uniform vec2 drift; varying vec3 at;
        void main() {
          float away = distance(at.xz, cameraPosition.xz);
          // Gone at the rim, and thin right under your nose
          float shown = (1.0 - smoothstep(3.0, 10.3, away)) * mix(0.45, 1.0, smoothstep(0.2, 1.8, distance(at, cameraPosition)));
          gl_FragColor = vec4(tint, texture2D(cloud, at.xz / size + drift).a * strength * shown);
          #include <colorspace_fragment>
        }`,
    }))] as const
  }, [])
  useEffect(() => () => { disc.dispose(); sheet.dispose(); layers.forEach(l => l.dispose()) }, [disc, sheet, layers])
  const eye = useMemo(() => new Vector3(), [])
  useFrame(({ camera, clock }) => {
    camera.getWorldPosition(eye)
    group.current?.position.set(eye.x, 0, eye.z)
    // In the flesh room it is not mist. Best not to ask.
    const tint = inFlesh(eye.x, eye.z) ? STEAM : FOG
    layers.forEach(layer => layer.uniforms.tint.value.lerp(tint, 0.06))
    layers.forEach((layer, i) => { const drift = clock.elapsedTime * (i ? 0.03 : -0.02); layer.uniforms.drift.value.set(drift % 1, drift * 0.6 % 1) })
  })
  return <group ref={group}>{layers.map((layer, i) => <mesh key={i} geometry={disc} material={layer} position={[0, i ? 0.42 : 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing} renderOrder={3 + i} />)}</group>
}

function Space() {
  const sky = useRef<Group>(null), planet = useRef<Mesh>(null)
  const dust = useMemo(spaceSheet, []), marble = useMemo(planetSheet, [])
  const stars = useMemo(() => {
    const random = dice(19), geometry = new BufferGeometry(), places: number[] = [], colours: number[] = []
    for (let i = 0; i < 1700; i++) {
      const y = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - y * y), bright = 0.35 + random() ** 3 * 0.65
      places.push(Math.cos(a) * r * 112, y * 112, Math.sin(a) * r * 112); colours.push(bright * (0.8 + random() * 0.2), bright * 0.93, bright)
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3)); geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3))
    return geometry
  }, [])
  useEffect(() => () => { dust.dispose(); marble.dispose(); stars.dispose() }, [dust, marble, stars])
  useFrame(({ camera }, delta) => { if (sky.current) camera.getWorldPosition(sky.current.position); if (planet.current) planet.current.rotation.y += delta * 0.004 })
  return <group ref={sky}>
    <mesh raycast={nothing} renderOrder={-3}><sphereGeometry args={[118, 32, 20]} /><meshBasicMaterial map={dust} side={BackSide} fog={false} depthWrite={false} toneMapped={false} /></mesh>
    <points geometry={stars} raycast={nothing} renderOrder={-2}><pointsMaterial vertexColors size={1.7} sizeAttenuation={false} fog={false} depthWrite={false} toneMapped={false} /></points>
    <mesh ref={planet} position={[-88, -6, 34]} rotation={[0.3, 2.2, 0.2]} raycast={nothing} renderOrder={-1}><sphereGeometry args={[27, 40, 28]} /><meshBasicMaterial map={marble} fog={false} toneMapped={false} /></mesh>
    <mesh position={[74, 26, -60]} raycast={nothing} renderOrder={-1}><sphereGeometry args={[7, 24, 18]} /><meshBasicMaterial map={marble} color="#d08a6a" fog={false} toneMapped={false} /></mesh>
  </group>
}

/** A curtain of light the robot will not cross */
function SafeShield({ door }: { door: { x: number; z: number; width: number } }) {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  useFrame(({ clock }) => { if (material.current) material.current.uniforms.time.value = clock.elapsedTime })
  return <mesh position={[door.x, 1.5, door.z]} raycast={nothing} renderOrder={6}>
    <planeGeometry args={[door.width - 0.4, 2.95]} />
    <shaderMaterial ref={material} uniforms={uniforms} transparent depthWrite={false} side={DoubleSide} blending={AdditiveBlending}
      vertexShader="varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
      fragmentShader={`uniform float time; varying vec2 vUv;
        void main() {
          float line = 0.5 + 0.5 * sin(vUv.y * 160.0 - time * 5.0), sweep = smoothstep(0.92, 1.0, sin(vUv.y * 6.0 - time * 1.4) * 0.5 + 0.5);
          float edge = pow(abs(vUv.x - 0.5) * 2.0, 6.0);
          gl_FragColor = vec4(vec3(0.85, 0.6, 0.16) * (0.05 + line * 0.035 + sweep * 0.12 + edge * 0.3), 1.0);
        }`} />
  </mesh>
}

function PlanBoard({ x, z, yaw, size }: { x: number; z: number; yaw: number; size: number }) {
  const map = useMemo(() => planSheet(yaw === 0 ? HERE : { x, z }), [x, z, yaw])
  useEffect(() => () => map.dispose(), [map])
  return <group position={[x, 1.35, z]} rotation={[0, yaw, 0]}>
    <mesh raycast={nothing}><boxGeometry args={[size * 0.625 + 0.1, size + 0.1, 0.05]} /><meshStandardMaterial color="#33322b" metalness={0.6} roughness={0.5} /></mesh>
    <mesh position={[0, 0, 0.03]} raycast={nothing}><planeGeometry args={[size * 0.625, size]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>
  </group>
}

/** The abandoned cargo ship: everything that does not move by itself. */
export function CargoShip() {
  const { scene } = useThree()
  const shell = useMemo(buildShell, []), fittings = useMemo(buildFittings, []), stains = useMemo(buildStains, [])
  const sheets = useMemo(() => ({ wall: wallSheet(), floor: floorSheet(), ceiling: ceilingSheet(), wear: wearSheet(), sign: signSheet() }), [])
  const signs = useRef<MeshBasicMaterial>(null)
  useBloodGround('cargo', groundOf('cargo'))
  useEffect(() => {
    const before = { background: scene.background, fog: scene.fog }
    scene.background = new Color('#04050a')
    scene.fog = new Fog(CARGO_FOG.colour, CARGO_FOG.near, CARGO_FOG.far)
    return () => { scene.background = before.background; scene.fog = before.fog }
  }, [scene])
  useEffect(() => () => {
    Object.values(shell).forEach(g => g.dispose()); Object.values(fittings).forEach(g => g.dispose()); Object.values(sheets).forEach((t: Texture) => t.dispose())
  }, [shell, fittings, sheets])
  const plan = at(680, 1636), lobbyPlan = at(851, 1190), tv = at(908, 980)
  return <group name="cargo-ship">
    <Space />
    <mesh geometry={shell.floors} name="cargo-floor" raycast={nothing}><meshStandardMaterial ref={ruined(RUINS.hold)} vertexColors map={sheets.floor} bumpMap={sheets.floor} bumpScale={1.2} roughness={0.5} metalness={0.45} /></mesh>
    <mesh geometry={shell.ceilings} raycast={nothing}><meshStandardMaterial ref={ruined(RUINS.hold)} vertexColors map={sheets.ceiling} roughness={0.85} metalness={0.25} /></mesh>
    <mesh geometry={shell.walls} raycast={nothing}><meshStandardMaterial ref={ruined(RUINS.hold)} vertexColors map={sheets.wall} bumpMap={sheets.wall} bumpScale={1.4} roughness={0.6} metalness={0.4} /></mesh>
    {/* The same walls from outside, seen through windows across the gap between rooms */}
    <mesh geometry={shell.walls} raycast={nothing}><meshBasicMaterial color="#10110d" side={BackSide} /></mesh>
    <mesh geometry={fittings.solid} name="cargo-fittings" raycast={nothing}><meshStandardMaterial ref={ruined(RUINS.hold)} map={sheets.wear} vertexColors roughness={0.55} metalness={0.45} /></mesh>
    <Hangings where="cargo" />
    <mesh geometry={fittings.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    <mesh geometry={shell.signs} raycast={nothing}><meshBasicMaterial ref={signs} map={sheets.sign} toneMapped={false} /></mesh>
    <mesh geometry={shell.glass} raycast={nothing} renderOrder={2}><meshBasicMaterial color="#6fb7d8" transparent opacity={0.055} depthWrite={false} fog={false} side={DoubleSide} /></mesh>
    <CargoShaft />
    <Stains spots={stains} />
    <Story marks={STORY} />
    <SmokeBreak {...BREAKS.cargo} />
    <NutHouse />
    <Lamps />
    <FleshRoom />
    <MonsterTV position={[tv.x, 2.75, tv.z + 0.35]} />
    <Plasma />
    <SafeShield door={SAFE_DOOR} /><SafeShield door={GARAGE_DOOR} />
    <Statue {...LOBBY_STATUE} />
    <Mist />
    <PlanBoard x={plan.x} z={plan.z + 0.05} yaw={0} size={1.75} />
    <PlanBoard x={lobbyPlan.x + 0.05} z={lobbyPlan.z} yaw={Math.PI / 2} size={1.6} />
  </group>
}
