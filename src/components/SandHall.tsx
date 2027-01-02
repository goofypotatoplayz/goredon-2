import { ruin, RUINS } from '@/lib/ruin'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Fog, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial, RingGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3, type Texture } from 'three'
import planetSurface from '@/assets/planet-surface.png'
import { Cutter } from '@/lib/arcadeKit'
import { ceilingSheet, dice, floorSheet, spaceSheet, wallSheet } from '@/lib/cargoTextures'
import { softBlob } from '@/lib/contactShadow'
import { softSheet } from '@/lib/mallSheets'
import { levers, playYard, SANDBOX, SIREN } from '@/lib/sandbox'
import { BAY_DOOR, DAY, DISHES, GLOWS, HALL, hallLight, PANES, SIGNS } from '@/lib/sandHall'
import { SandPen, type SandSkin, type V } from '@/lib/sandKit'
import { lineSheet, paintSheet, signAt, signSheet } from '@/lib/sandSigns'
import type { Pen } from '@/lib/yard'
import { yardSheet } from '@/lib/yardSheets'
import { Cards, nothing, Shafts, type Card, type Shaft } from './MallParts'

/** The crew deck's own, or whatever everybody else's yards are made of */
const sheetOf = (skin: SandSkin): Texture | null => skin === 'wall' ? wallSheet() : skin === 'deck' ? floorSheet() : skin === 'over' ? ceilingSheet() : skin === 'worn' ? paintSheet() : skin === 'glow' ? null : yardSheet(skin).texture(true)
/** Some of those were drawn to be lit by something brighter than this */
const GAIN: Partial<Record<SandSkin, number>> = { wall: 2.1, deck: 2.7, over: 2.4, worn: 1.4, concrete: 1.1, planks: 1.15, plate: 1.9, bags: 1.1 }
/** Where it has been walked on, and where it has not been washed since */
const dirt = (x: number, z: number) => 0.84 + 0.1 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) * Math.sin(z * 0.27 + 1.3) + 0.07 * Math.sin(x * 1.13 + z * 0.7) * Math.sin(z * 0.9 - x * 0.4)
const out = new Color()
/** Works the light into the corners of something, and leaves it in its colour */
function lit(shape: BufferGeometry, gain: number, floor = false) {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), tint = shape.getAttribute('color') as BufferAttribute, facing: [number, number, number] = [0, 0, 0]
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); facing[0] = n.getX(i); facing[1] = n.getY(i); facing[2] = n.getZ(i); hallLight(playYard, x, y, z, facing, out, floor); const k = gain * (floor ? dirt(x, z) : y < 0.35 ? 0.75 + y * 0.7 : 1); tint.setXYZ(i, tint.getX(i) * out.r * k, tint.getY(i) * out.g * k, tint.getZ(i) * out.b * k) }
  shape.deleteAttribute('normal'); return shape
}
/** Something flat and see-through, laid over the top of everything: letters, spills, shadows */
const overlay = (map: Texture, more: ConstructorParameters<typeof MeshBasicMaterial>[0] = {}) => new MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...more })

function build() {
  const root = new Group(), pen = new SandPen(), add = (name: string, shape: BufferGeometry, material: MeshBasicMaterial, order = 0) => { const mesh = new Mesh(shape, material); mesh.name = name; mesh.raycast = nothing; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; root.add(mesh); return mesh }
  for (const draw of playYard.drawings) draw(pen as unknown as Pen)
  for (const { skin, shape } of pen.build()) if (skin === 'glow') { shape.deleteAttribute('normal'); add(skin, shape, new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false })) } else add(skin, lit(shape, GAIN[skin] ?? 1, skin === 'deck'), ruin(new MeshBasicMaterial({ map: sheetOf(skin), vertexColors: true }), RUINS.sandbox))
  // Under anything that is stood on the floor
  const blobs = new Cutter<'blob'>({}); for (const s of playYard.solids) if (s.bottom < 0.1 && s.top > 0.16 && s.hx < 8 && s.hz < 8) { const w = s.hx * 2 + 0.75, d = s.hz * 2 + 0.75; blobs.stand(s.x, 0.008, s.z, s.yaw ?? 0).sheet('blob', [-w / 2, 0, d / 2], [w, 0, 0], [0, 0, -d], '#000000', [0.08, 0.92, 0.08, 0.92]) } const under = blobs.build()[0].shape; under.deleteAttribute('normal'); add('shade', under, overlay(softBlob(), { opacity: 0.72 }), 1)
  // The line. Up the wall at either end as well, in case anybody was wondering.
  const paint = new Cutter<'line'>({ line: 1 }), { half: H, line: z } = HALL, long = H * 2; paint.stand(0, 0, 0).sheet('line', [-H, 0.014, z + 0.8], [long, 0, 0], [0, 0, -1.6], '#ffffff', [0, long / 11.8, 0, 1], 0.85); const stripe = paint.build()[0].shape; add('line', lit(stripe, 1.9), overlay(lineSheet()), 2)
  const letters = new Cutter<'sign'>({}); for (const { id, at: [x, y, z], yaw = 0, wide, tall, flat, roll = 0 } of SIGNS) { letters.stand(x, y, z, yaw); if (flat) letters.sheet('sign', [-wide / 2, 0, tall / 2], [wide, 0, 0], [0, 0, -tall], '#ffffff', signAt(id), 1); else letters.tip([0, 0, roll]).sheet('sign', [-wide / 2, -tall / 2, 0.012], [wide, 0, 0], [0, tall, 0], '#ffffff', signAt(id), 1.2) } add('signs', lit(letters.build()[0].shape, 1.45), overlay(signSheet()), 3)
  // Glass, where there is still any
  const glass = new Cutter<'pane'>({}); glass.stand(0, 0, 0); for (const at of PANES.at) glass.sheet('pane', [-H + 0.06, PANES.y[0], at + PANES.half], [0, 0, -PANES.half * 2], [0, PANES.y[1] - PANES.y[0], 0], '#a5b3a6'); const [a, b] = BAY_DOOR.gap; glass.sheet('pane', [a, 0, -H + 0.36], [b - a, 0, 0], [0, BAY_DOOR.top, 0], '#a5b3a6'); const pane = glass.build()[0].shape; pane.deleteAttribute('normal'); add('glass', pane, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.07, depthWrite: false }), 4)
  return root
}

const SHAFT_WAY = new Vector3(...DAY.sun).negate(), DOWN = new Vector3(0, -1, 0), { x: CX, z: CZ } = SANDBOX
const SLANTS: readonly Shaft[] = PANES.at.flatMap(z => z === PANES.boarded ? [] : [-1.35, 1.35].map((o): Shaft => ({ from: [CX - HALL.half + 0.2, 5, CZ + z + o], way: SHAFT_WAY, long: 11, wide: 3.1, power: 0.15 })))
const POOLS: readonly Shaft[] = DISHES.flatMap(({ at: [x, y, z], dead }) => dead ? [] : [{ from: [CX + x, y, CZ + z] as [number, number, number], way: DOWN, long: y - 0.6, wide: 4.4, power: 0.15 }])
const HALOS: readonly Card[] = GLOWS.map(({ at: [x, y, z], size, colour, power }) => ({ at: [CX + x, y, CZ + z], wide: size, tall: size, colour, power }))
const NIGHT = new Color(...SIREN).multiplyScalar(1.5), PLAIN = new Color('#ffffff'), HAZE = new Color('#17130e'), SMOKE = new Color('#2a130c')
/** Bay 4 itself, standing still: one draw for each thing it is made of, and one for each thing painted on it */
export function SandHall() {
  const root = useMemo(build, []), soft = useMemo(softSheet, [])
  useEffect(() => () => { for (const m of root.children as Mesh<BufferGeometry, MeshBasicMaterial>[]) { if (m.name !== 'shade') m.material.map?.dispose(); m.material.dispose(); m.geometry.dispose() } }, [root]); useEffect(() => () => soft.dispose(), [soft])
  // The light in the walls was worked out for an ordinary day. The other sort goes over the top of it.
  useFrame(({ scene }, delta) => {
    const k = 1 - Math.exp(-2 * delta), { war } = levers.on; for (const m of root.children as Mesh<BufferGeometry, MeshBasicMaterial>[]) if (m.name !== 'shade' && m.name !== 'glass') m.material.color.lerp(war ? NIGHT : PLAIN, k)
    if (scene.fog instanceof Fog) { scene.fog.near = 26; scene.fog.far = 150; scene.fog.color.lerp(war ? SMOKE : HAZE, k) }
  })
  return <><primitive object={root} position={[SANDBOX.x, 0, SANDBOX.z]} /><Shafts shafts={SLANTS} colour="#c3d2e6" /><Shafts shafts={POOLS} colour="#ffcf94" /><Cards cards={HALOS} map={soft} add /></>
}

/** What is outside. It is not going anywhere, and going by the chart table neither are they. */
export function Outside() {
  const made = useMemo(() => {
    const sky = new Group(), dust = spaceSheet(), marble = new TextureLoader().load(planetSurface), r = dice(23), at: number[] = [], tint: number[] = []; for (let i = 0; i < 1300; i++) { const y = r() * 1.4 - 0.4, a = r() * Math.PI * 2, d = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.35 + r() ** 3 * 0.65; at.push(Math.cos(a) * d * 90, y * 90, Math.sin(a) * d * 90); tint.push(k, k * 0.95, k * 0.86) }
    marble.colorSpace = SRGBColorSpace; const stars = new BufferGeometry(); stars.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); stars.setAttribute('color', new BufferAttribute(Float32Array.from(tint), 3)); const flat = { fog: false, toneMapped: false, depthWrite: false } as const
    const put = (o: Mesh | Points, order: number) => { o.renderOrder = order; o.raycast = nothing; o.frustumCulled = false; sky.add(o); return o }
    put(new Mesh(new SphereGeometry(95, 24, 14), new MeshBasicMaterial({ ...flat, map: dust, color: '#8a7c74', side: BackSide })), -30); put(new Points(stars, new PointsMaterial({ ...flat, vertexColors: true, size: 1.8, sizeAttenuation: false })), -29)
    // One for the door to be stuck open on, and two that go with the windows
    for (const [x, y, z, r, tint, ring] of [[-15.4, 6, -80, 8, '#cd9b7a', true], [-76, 13, 6, 9.5, '#8f6f86', false], [-70, 24, -34, 2.6, '#78a6a0', false]] as const) {
      const ball = put(new Mesh(new SphereGeometry(r, 26, 18), new MeshBasicMaterial({ ...flat, map: marble, color: tint })), -28); ball.position.set(x, y, z); ball.rotation.set(0.3, x, 0.2)
      if (ring) { const hoop = put(new Mesh(new RingGeometry(r * 1.4, r * 1.9, 48), new MeshBasicMaterial({ ...flat, color: '#c4b99a', side: DoubleSide, transparent: true, opacity: 0.4 })), -27); hoop.position.set(x, y, z); hoop.rotation.set(1.36, 0.24, 0) }
    }
    const sun = put(new Mesh(new SphereGeometry(2.4, 12, 8), new MeshBasicMaterial({ ...flat, color: '#fffaf0', blending: AdditiveBlending })), -27); sun.position.set(...(DAY.sun.map(v => v * 84) as unknown as V)); return { sky, dust, marble }
  }, [])
  useEffect(() => () => { made.dust.dispose(); made.marble.dispose(); for (const o of made.sky.children as Mesh<BufferGeometry, MeshBasicMaterial>[]) { o.geometry.dispose(); o.material.dispose() } }, [made])
  useFrame(({ camera }) => { camera.getWorldPosition(made.sky.position) })
  return <primitive object={made.sky} />
}
